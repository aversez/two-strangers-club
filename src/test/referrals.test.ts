import { webcrypto } from "node:crypto";
import { afterEach, beforeEach, it, expect, vi } from "vitest";
import {
  createInvitation,
  admission,
  preflightInvitation,
} from "@/lib/invites.functions";
const state = vi.hoisted(() => ({
  rows: new Map<string, unknown>(),
  id: "issuer",
  email: "issuer@example.org",
  verified: true,
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({
  requireSupabaseAuth: {},
}));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let parse: (x: unknown) => unknown;
    const chain = {
      middleware: () => chain,
      inputValidator: (f: typeof parse) => {
        parse = f;
        return chain;
      },
      handler:
        (f: (x: unknown) => unknown) =>
        ({ data }: { data: unknown }) =>
          f({
            context: {
              userId: state.id,
              claims: { email: state.email },
              supabase: { rpc: async () => ({ data: state.id }) },
            },
            data: parse(data),
          }),
    };
    return chain;
  },
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    rpc: async () => ({ data: true }),
    auth: {
      admin: {
        getUserById: async () => ({
          data: {
            user: { email: state.email, email_confirmed_at: state.verified },
          },
        }),
      },
    },
    from: () => {
      let key = "",
        update: { key: string; value: unknown };
      const table = {
        select: () => table,
        eq: (_: string, k: string) => {
          key = k;
          return table;
        },
        maybeSingle: async () => ({
          data: state.rows.has(key)
            ? { key, value: state.rows.get(key) }
            : null,
        }),
        insert: async (row: typeof update) => {
          state.rows.set(row.key, row.value);
          return {};
        },
        update: (row: typeof update) => {
          update = row;
          return table;
        },
        single: async () => {
          if (!state.rows.has(key) || state.rows.has(update.key))
            return { data: null };
          state.rows.delete(key);
          state.rows.set(update.key, update.value);
          return { data: { key: update.key } };
        },
      };
      return table;
    },
  },
}));
const email = "guest@example.org";
beforeEach(() => {
  state.rows.clear();
  state.rows.set("admission.member.issuer", {});
  state.id = "issuer";
  state.email = "issuer@example.org";
  state.verified = true;
  vi.stubGlobal("crypto", webcrypto);
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "unit-test");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});
async function issue() {
  return createInvitation({ data: { email, vouch: true } });
}
it("requires the invited address, verified session and records one sponsor", async () => {
  const { code } = await issue();
  expect(
    await preflightInvitation({ data: { code, email: "other@example.org" } }),
  ).toBe(false);
  expect(await preflightInvitation({ data: { code, email } })).toBe(true);
  state.id = "guest";
  state.email = email;
  state.verified = false;
  expect(await admission({ data: { code } })).toBe(false);
  state.verified = true;
  expect(await admission({ data: { code } })).toBe(true);
  expect(state.rows.get("admission.member.guest")).toMatchObject({
    issuer: "issuer",
    guest: "guest",
  });
  expect(await preflightInvitation({ data: { code, email } })).toBe(false);
});
it("rejects expired invitations", async () => {
  const { code, until } = await issue();
  vi.spyOn(Date, "now").mockReturnValue(until);
  expect(await preflightInvitation({ data: { code, email } })).toBe(false);
});
it("suspension blocks new and outstanding invitations", async () => {
  const { code } = await issue();
  state.rows.set("admission.block.issuer", {});
  expect(await preflightInvitation({ data: { code, email } })).toBe(false);
  await expect(issue()).rejects.toThrow("FORBIDDEN");
});

import { read } from "@/lib/room.server";
it("rebinds an encrypted guest game to a single verified account without a paid entitlement", async () => {
  const issuer = crypto.randomUUID(),
    guest = crypto.randomUUID();
  state.id = issuer;
  state.rows.set("admission.member." + issuer, {});
  const rounds = [
    { title: "Private round", seconds: 41, youtube: "abc12345678" },
  ];
  const { code } = await createInvitation({
    data: { email, vouch: true, game: { rounds } },
  });
  expect(JSON.stringify([...state.rows])).not.toContain("Private round");
  state.id = guest;
  state.email = "wrong@example.org";
  expect(await admission({ data: { code } })).toBe(false);
  state.email = email;
  expect(await admission({ data: { code } })).toBe(true);
  const key = "admission.member." + guest;
  const record = state.rows.get(key);
  expect(record).toMatchObject({ guest, issuer, gameFrom: issuer });
  expect(JSON.stringify(record)).not.toContain("abc12345678");
  const { room } = await read(key, record);
  expect(room).toMatchObject({ from: issuer, to: guest, rounds, answer: null });
  expect(room.gift).toBeUndefined();
  state.id = crypto.randomUUID();
  expect(await admission({ data: { code } })).toBe(false);
  await expect(read("admission.member." + state.id, record)).rejects.toThrow();
});
