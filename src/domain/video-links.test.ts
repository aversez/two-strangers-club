import { afterEach, it, expect, vi } from "vitest";
import { batch, source, remoteList, videoName } from "./playlist";
import { publicVideo } from "@/lib/public-video.server";
import { steps } from "./room";
import { INTENTIONS, GAME_STYLES } from "./catalog";
afterEach(() => vi.unstubAllGlobals());
it("preserves dating and romantic non-explicit games", () => {
  expect(INTENTIONS).toContain("dating");
  expect(GAME_STYLES).toContain("romance");
});
it("rejects prohibited and arbitrary video sources", () => {
  for (const url of ["https://www.pornhub.com/playlist/12345", "https://cdn.example/video.mp4", "https://example.com/watch"]) {
    expect(() => source(url)).toThrow();
    expect(() => source(url, false, true)).toThrow();
  }
  expect(steps.safeParse([{ title:"Round",seconds:20,ph:"12345" }]).success).toBe(false);
  expect(steps.safeParse([{ title:"Round",seconds:20,youtube:"abcdefghijk" }]).success).toBe(true);
});
it("never contacts a legacy explicit media provider or arbitrary playlist URL", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch",fetch);
  expect(await publicVideo("phList","1234")).toEqual([]);
  await expect(remoteList("https://example.com/playlist.m3u")).rejects.toThrow();
  expect(fetch).not.toHaveBeenCalled();
});
it("keeps labels and order in local YouTube lists", () => {
  expect(batch("#EXTM3U\n#EXTINF:30,First, title\nhttps://youtu.be/abc12345678\nhttps://youtu.be/abcDEF01_23")).toEqual([
    {kind:"youtube",value:"abc12345678",label:"First, title"},
    {kind:"youtube",value:"abcDEF01_23"},
  ]);
});
it("limits YouTube titles and retains fallback on blocked requests", async () => {
  vi.stubGlobal("fetch",vi.fn().mockResolvedValueOnce(Response.json({title:"Title ".repeat(30)})).mockRejectedValueOnce(Error("offline")));
  expect(await videoName("abc12345678")).toHaveLength(100);
  expect(await videoName("abc12345678")).toBe("");
});
