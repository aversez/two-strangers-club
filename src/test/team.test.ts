import { it, expect, vi, beforeEach } from "vitest";
import { helpdesk, moderateInline, ownerAccess } from "@/lib/team.functions";
import {
  contributionTier,
  filters,
  fits,
  setup,
  tierSetup,
} from "@/lib/experience-options";
import type { EventSummary } from "@/domain/events";
const state = vi.hoisted(() => ({
  roles: new Set<string>(),
  calls: [] as string[],
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({
  requireSupabaseAuth: {},
}));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let parse = (x: unknown) => x;
    const chain = {
      middleware: () => chain,
      validator: (f: typeof parse) => {
        parse = f;
        return chain;
      },
      handler:
        (f: (x: unknown) => unknown) =>
        ({ data }: { data?: unknown } = {}) =>
          f({
            context: {
              userId: "agent",
              supabase: {
                rpc: async (name: string, args?: { _role: string }) => ({
                  data:
                    name === "my_entity_id"
                      ? "entity"
                      : name === "is_approved" ||
                        state.roles.has(args?._role ?? name),
                }),
              },
            },
            data: parse(data),
          }),
    };
    return chain;
  },
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: (name: string) => {
      state.calls.push(name);
      const table = {
        select: (cols: string) => {
          state.calls.push(cols);
          return table;
        },
        eq: (k: string, v: string) => {
          state.calls.push(k + "=" + v);
          return table;
        },
        neq: () => table,
        order: () => table,
        limit: () => ({ data: [] }),
      };
      return table;
    },
  },
}));
beforeEach(() => {
  state.roles.clear();
  state.calls = [];
});
it("denies the queue to regular and moderator accounts before reading any tickets", async () => {
  state.roles.add("is_moderator");
  await expect(helpdesk({ data: { type: "queue" } })).rejects.toThrow(
    "FORBIDDEN",
  );
  expect(state.calls).toEqual([]);
});
it("limits support agents to open helpdesk tickets and excludes personal identifiers", async () => {
  state.roles.add("support_agent");
  await helpdesk({ data: { type: "queue" } });
  expect(state.calls).toEqual([
    "concierge_requests",
    "id,created_at,status,details,staff_reply",
    "subject=Club · Helpdesk",
    "status=open",
  ]);
  await expect(ownerAccess()).rejects.toThrow("FORBIDDEN");
  await expect(
    moderateInline({
      data: {
        kind: "post",
        id: "4ef02eb0-1354-4d11-95c9-94acda9b8e1d",
        reason: "review content",
      },
    }),
  ).rejects.toThrow("FORBIDDEN");
});
it("checks budget, transport, location and private format together", () => {
  const e = {
    city: "Frankfurt",
    area: null,
    category: "adventure",
    price_cents: 5000,
    my_price_cents: 4000,
  } as EventSummary;
  const s = setup.parse({
    transport: ["jet", "chauffeur"],
    level: "luxury",
    venue: "villa",
    private: true,
    estimate: 6000,
  });
  const f = {
    ...filters,
    category: "adventure",
    transport: "jet",
    area: "FRANK",
    max: "60",
    private: true,
  };
  expect(fits(e, s, f)).toBe(true);
  expect(fits(e, s, { ...f, max: "59.99" })).toBe(false);
  expect(fits(e, s, { ...f, transport: "coach" })).toBe(false);
  expect(fits(e, undefined, f)).toBe(false);
});
it("rejects inverted thresholds and uses net cents at the boundary", () => {
  expect(tierSetup.safeParse({ first: 200, second: 100 }).success).toBe(false);
  expect(
    [9999, 10000, 19999, 20000].map((c) =>
      contributionTier(c, { first: 100, second: 200 }),
    ),
  ).toEqual([0, 1, 1, 2]);
});
