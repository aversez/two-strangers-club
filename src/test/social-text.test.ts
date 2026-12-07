import { describe, expect, it } from "vitest";

import { activeMentionQuery, formatDuration, insertMention, mentionIdsIn, mentionSegments } from "@/lib/social-text";

const anna = { id: "a", name: "Anna" };
const annaMaria = { id: "am", name: "Anna Maria" };

describe("mentions", () => {
  it("links only the members the server confirmed", () => {
    expect(mentionSegments("Dinner with @Anna and @Ben?", [anna])).toEqual([{ text: "Dinner with " }, { text: "@Anna", mentionId: "a" }, { text: " and @Ben?" }]);
  });

  it("prefers the longest matching name", () => {
    expect(mentionSegments("@Anna Maria!", [anna, annaMaria])).toEqual([{ text: "@Anna Maria", mentionId: "am" }, { text: "!" }]);
  });

  it("finds the query typed after an @ at a word start", () => {
    expect(activeMentionQuery("Hi @An", 6)).toEqual({ start: 3, query: "An" });
    expect(activeMentionQuery("mail@example", 12)).toBeNull();
    expect(activeMentionQuery("no mention", 5)).toBeNull();
  });

  it("inserts the chosen name in place of the query", () => {
    expect(insertMention("Hi @An there", 3, 6, "Anna")).toEqual({ text: "Hi @Anna  there", caret: 9 });
  });

  it("notifies only members still named in the text, up to the limit", () => {
    expect(mentionIdsIn("Hello @Anna", [anna, { id: "b", name: "Ben" }], 10)).toEqual(["a"]);
    expect(mentionIdsIn("@Anna @Ben", [anna, { id: "b", name: "Ben" }], 1)).toEqual(["a"]);
  });
});

describe("voice message length", () => {
  it("shows minutes and seconds", () => {
    expect(formatDuration(5)).toBe("0:05");
    expect(formatDuration(75)).toBe("1:15");
  });
});
