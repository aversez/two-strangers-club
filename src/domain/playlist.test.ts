import { describe, it, expect } from "vitest";
import { merge, source, batch } from "./playlist";
import { scenarioInput, parseScenario } from "./scenario";
describe("game media", () => {
  it("distinguishes videos and public lists", () => {
    expect(source("https://youtu.be/abcDEF01_23?t=42")).toEqual({
      kind: "youtube",
      value: "abcDEF01_23",
    });
    expect(source("https://www.youtube.com/shorts/abcDEF01_23").kind).toBe(
      "youtube",
    );
    expect(
      source("https://www.youtube.com/watch?v=abcDEF01_23&list=PLabcdefghij")
        .kind,
    ).toBe("playlist");
    expect(source("https://youtube.com/playlist?list=PLabcdefghij").value).toBe(
      "PLabcdefghij",
    );
  });
  it("accepts a simple M3U but not an adaptive stream or arbitrary web page", () => {
    expect(
      batch(
        "#EXTM3U\n#EXTINF:30,Video\nhttps://videos.example/a.mp4?abc=1\r\nhttps://videos.example/b.webm",
      ).map((x) => x.kind),
    ).toEqual(["direct", "direct"]);
    for (const url of [
      "#EXT-X-STREAM-INF\nhttps://videos.example/one.mp4",
      "http://media.example/video.mp4",
      "https://user:pass@media.example/top.mp4",
      "https://127.0.0.1/key.webm",
      "https://example.com/info",
      "javascript:alert(1)",
      "https://youtube.com.evil.example/watch?v=abcDEF01_23",
    ])
      expect(() => batch(url)).toThrow();
  });
  it("preserves established titles and fills empty slots in selection order", () => {
    const first = new File(["a"], "one.mp4"),
      second = new File(["b"], "two.mp4");
    const link = source("https://videos.example/a.mp4");
    const setup = [
      { title: "one", seconds: 10 },
      { title: "two", seconds: 9, file: link },
      { title: "", seconds: 1 },
    ];
    const result = merge(setup, [first, second], 1);
    expect(result.map((r) => r.file)).toEqual([first, link, second]);
    expect(result.map((r) => r.title)).toEqual(["one", "two", ""]);
    expect(() => merge(result, Array(12).fill(first), 1)).toThrow();
  });
});
describe("scenario privacy", () => {
  it("accepts only settings and explicit consent", () => {
    const request = {
      locale: "ro",
      people: 2,
      mode: "duo",
      style: "mystery",
      provider: "club",
      count: 3,
      consent: true,
      details: "O seară la munte",
    };
    expect(scenarioInput.safeParse(request).success).toBe(true);
    for (const extra of [
      { consent: false },
      { file: "private" },
      { profile: "x" },
      { details: "https://test.example/private.mp4" },
      { count: 15 },
    ])
      expect(scenarioInput.safeParse({ ...request, ...extra }).success).toBe(
        false,
      );
  });
  it("requires the requested number of short, editable rounds", () => {
    const raw = JSON.stringify({
      rounds: ["Alege un indiciu", "Schimbă rolul"],
    });
    expect(parseScenario(raw, 2)).toHaveLength(2);
    expect(() => parseScenario(raw, 3)).toThrow();
    expect(() => parseScenario('{"rounds":["<script>"]}', 1)).toThrow();
  });
});
