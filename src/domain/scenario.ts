import { z } from "zod";
import { GAME_STYLES, GAME_MODES } from "./catalog";
export const scenarioInput = z
  .object({
    locale: z.enum(["ro", "de", "en"]),
    style: z.enum(GAME_STYLES),
    mode: z.enum(GAME_MODES),
    people: z.number().int().min(1).max(32),
    count: z.number().int().min(1).max(14),
    details: z
      .string()
      .trim()
      .max(400)
      .refine((x) => !/(?:https?:\/\/|www\.|\S+@\S+\.\S+)/i.test(x)),
    consent: z.literal(true),
    provider: z.enum(["club", "venice"]),
  })
  .strict();
export function parseScenario(text: string, n: number) {
  const result = JSON.parse(
    text
      .trim()
      .replace(/^\x60{3}(?:json)?\s*/i, "")
      .replace(/\x60{3}$/, ""),
  );
  return z
    .object({
      rounds: z
        .array(
          z
            .string()
            .trim()
            .min(3)
            .max(100)
            .refine((s) => !/(?:https?:|www\.|[<>])/i.test(s)),
        )
        .length(n),
    })
    .strict()
    .parse(result).rounds;
}
export type ScenarioInput = z.infer<typeof scenarioInput>;

export function browserRounds(input: string, count: number) {
  const text = input.trim();
  if (!text || text.length > 6000) throw Error("INVALID");
  if (/^(?:\{|\x60{3})/.test(text)) return parseScenario(text, count);
  const rounds = text
    .split(/\r?\n/)
    .map((x) => x.trim().replace(/^(?:\d+[.)]|[-*•])\s+/, ""))
    .filter(Boolean);
  return parseScenario(JSON.stringify({ rounds }), count);
}
