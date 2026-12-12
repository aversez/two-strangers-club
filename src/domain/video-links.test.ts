import { afterEach, it, expect, vi } from "vitest";
import { readLinks, readPageTitle } from "./video-links";
import { clipTitle, batch, source, remoteList, videoName } from "./playlist";
import { publicVideo } from "@/lib/public-video.server";
import { steps } from "./room";
afterEach(() => vi.unstubAllGlobals());
const html = `<ul id="playlistVideos">
<li><a href="/view_video.php?viewkey=test123"><img></a>
<a title="A &amp; B" href="/view_video.php?viewkey=test123">A</a></li>
<li><a href="/view_video.php?viewkey=test456"><strong>Final</strong></a></li>
<li><a href="https://attacker.example/view_video.php?viewkey=test999">bad</a></li>
</ul><aside><a href="/view_video.php?viewkey=test777">Extra</a></aside>`;
it("uses the ordered public playlist, skips duplicate thumbnails and unrelated links", () => {
  expect(source("https://de.pornhub.com/playlist/12345?ref=123")).toEqual({
    kind: "phList",
    value: "12345",
  });
  expect(readLinks(html, "playlist")).toEqual([
    { kind: "ph", value: "test123", label: "A & B" },
    { kind: "ph", value: "test456", label: "Final" },
  ]);
  expect(readLinks("<p>Sign in</p>", "playlist")).toEqual([]);
  expect(
    readPageTitle('<meta property="og:title" content="First title - Pornhub">'),
  ).toBe("First title");
});
it("only accepts public video IDs from clipboard markup", () => {
  expect(
    readLinks(
      '<script>window.x=1</script><a href="https://www.pornhub.com/view_video.php?viewkey=test234&tracking=x">First</a><a href="https://www.youtube.com/watch?v=abcde123456&list=PLabcdefghij">Second</a>',
      "clipboard",
    ),
  ).toEqual([
    { kind: "ph", value: "test234", label: "First" },
    { kind: "youtube", value: "abcde123456", label: "Second" },
  ]);
  expect(
    steps.safeParse([
      { title: "Round", seconds: 20, ph: "12345", youtube: "abcdefghijk" },
    ]).success,
  ).toBe(false);
});
it("constructs the playlist URL server-side, refusing credentials, redirects and arbitrary URLs", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValue(
      new Response(html, { headers: { "Content-Type": "text/html" } }),
    );
  vi.stubGlobal("fetch", fetch);
  expect(await publicVideo("phList", "12?evil")).toEqual([]);
  expect(fetch).not.toHaveBeenCalled();
  expect(await publicVideo("phList", "1234")).toHaveLength(2);
  expect(fetch).toHaveBeenCalledWith(
    "https://www.pornhub.com/playlist/1234",
    expect.objectContaining({ credentials: "omit", redirect: "error" }),
  );
});
it("keeps M3U labels, including commas and relative filenames", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValue(
      new Response(
        "#EXTM3U\n#EXTINF:30,First, title\n./clip.mp4\nnext_video.webm",
      ),
    );
  vi.stubGlobal("fetch", fetch);
  const links = await remoteList("https://video.example/lists/one.m3u");
  expect(links.map(clipTitle)).toEqual(["First, title", "next video"]);
  expect(links[0]?.value).toBe("https://video.example/lists/clip.mp4");
  expect(
    clipTitle(batch("https://cdn.example/Title_Mix.mp4?token=private")[0]!),
  ).toBe("Title Mix");
});
it("limits YouTube titles and retains fallback on blocked requests", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(Response.json({ title: "Title ".repeat(30) }))
      .mockRejectedValueOnce(Error("offline")),
  );
  expect(await videoName("abc12345678")).toHaveLength(100);
  expect(await videoName("abc12345678")).toBe("");
});
