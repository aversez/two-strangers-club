import { describe, it, expect, vi } from "vitest";
import { action, deal, durations, respond, type Proposal } from "./room";
import { read, seal } from "@/lib/room.server";
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {} }));
const room: Proposal = {
  id: crypto.randomUUID(),
  to: crypto.randomUUID(),
  from: crypto.randomUUID(),
  rounds: [
    { title: "A", seconds: 12 },
    { title: "B", seconds: 11 },
  ],
  expires: 1000,
  answer: null,
};
describe("Brief", () => {
  it("has fourteen original timers", () => {
    expect(durations.length).toBe(14);
    expect(durations.reduce((a, b) => a + b)).toBe(9616);
  });
  it("only the recipient can answer the current invitation once", () => {
    const attempt = (p: Proposal, me = room.to, id = room.id, now = 1) =>
      respond(p, me, id, ["yes", "talk"], now);
    const done = attempt(room);
    expect(done.answer).toEqual(["yes", "talk"]);
    for (const f of [
      () => attempt(done),
      () => attempt(room, room.from),
      () => attempt(room, "other"),
      () => attempt(room, room.to, "stale"),
      () => attempt(room, room.to, room.id, 1000),
      () => respond(room, room.to, room.id, ["yes"], 1),
    ])
      expect(f).toThrow();
  });
  it("strips files and refuses empty rounds", () => {
    const item = {
      type: "send",
      peer: room.to,
      rounds: [{ title: " test ", seconds: 60, file: "private" }],
    };
    expect(action.parse(item)).toEqual({
      ...item,
      rounds: [{ title: "test", seconds: 60 }],
    });
    expect(action.safeParse({ ...item, rounds: [] }).success).toBe(false);
  });
  it("encrypts each proposal for its own connection", async () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "unit-test");
    try {
      const record = await seal("pair1", room);
      expect(JSON.stringify(record)).not.toContain(room.to);
      expect((await read("pair1", record)).room).toEqual(room);
      await expect(read("pair2", record)).rejects.toThrow();
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
describe("offers", () => {
  it("never rounds above the discount ceiling", () => {
    expect(deal(1990, 80)).toBe(398);
    expect(deal(1592, 80)).toBe(319);
    expect(deal(4990, 50)).toBe(2495);
    expect(deal(9990, 50)).toBe(4995);
    for (const pct of [-1, 81, 1.9, 100])
      expect(() => deal(100, pct)).toThrow();
  });
});
