import { it, expect, vi, afterEach } from "vitest";
import { buildScenario } from "./recommendations.server";
import type { ScenarioInput } from "@/domain/scenario";
const ops = vi.hoisted(() => ({ release: vi.fn(), gateway: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { from: () => ({ delete: () => ({ eq: ops.release }) }) },
}));
vi.mock("@lovable.dev/ai-gateway", () => ({
  streamResponse: ops.gateway,
  PaymentRequiredError: class extends Error {},
  RateLimitError: class extends Error {},
  GatewayError: class extends Error {},
}));
const request: ScenarioInput = {
  consent: true,
  details: "Hiking",
  count: 1,
  locale: "ro",
  style: "mystery",
  mode: "group",
  people: 4,
  provider: "venice",
};
const rpc = vi.fn().mockResolvedValue({ data: "run" });
const client = { rpc } as unknown as Parameters<typeof buildScenario>[0];
afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
it("avoids a paid request when Venice has no key", async () => {
  vi.stubEnv("VENICE_API_KEY", "");
  expect(await buildScenario(client, request)).toEqual({
    ok: false,
    code: "VENICE_MISSING",
  });
  expect(rpc).not.toHaveBeenCalled();
});
it("sends one scoped request and parses a provider response", async () => {
  vi.stubEnv("VENICE_API_KEY", "test");
  const http = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      choices: [{ message: { content: '{"rounds":["Urmați harta"]}' } }],
    }),
  });
  vi.stubGlobal("fetch", http);
  expect(await buildScenario(client, request)).toEqual({
    ok: true,
    rounds: ["Urmați harta"],
  });
  expect(http).toHaveBeenCalledOnce();
  expect(rpc).toHaveBeenCalledWith("claim_ai_recommendation");
  expect(ops.release).not.toHaveBeenCalled();
});
it("releases the claim on a provider failure", async () => {
  vi.stubEnv("VENICE_API_KEY", "test");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
  expect((await buildScenario(client, request)).ok).toBe(false);
  expect(ops.release).toHaveBeenCalledWith("id", "run");
});
it("uses the club gateway only when selected", async () => {
  ops.gateway.mockResolvedValue([
    {
      type: "response.output_text.delta",
      delta: '{"rounds":["Spune o poveste"]}',
    },
  ]);
  expect(await buildScenario(client, { ...request, provider: "club" })).toEqual(
    { ok: true, rounds: ["Spune o poveste"] },
  );
});
