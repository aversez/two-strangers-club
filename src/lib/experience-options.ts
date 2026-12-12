import { z } from "zod";
import type { EventSummary } from "@/domain/events";
export const levels = ["medium", "premium", "luxury"] as const;
export const transport = [
  "self",
  "coach",
  "rail",
  "chauffeur",
  "flight",
  "jet",
  "helicopter",
  "yacht",
] as const;
export const venues = [
  "publicVenue",
  "hotel",
  "club",
  "privateHome",
  "villa",
  "resort",
  "outdoors",
  "aboard",
] as const;
export const setup = z.object({
  level: z.enum(levels),
  venue: z.enum(venues),
  private: z.boolean(),
  transport: z.array(z.enum(transport)).min(1).max(8),
  estimate: z.number().int().min(0).max(100000000),
});
export type Setup = z.infer<typeof setup>;
export const filters = {
  category: "",
  area: "",
  venue: "",
  level: "",
  transport: "",
  max: "",
  private: false,
};
export function fits(e: EventSummary, s: Setup | undefined, f: typeof filters) {
  const price = Math.max(s?.estimate ?? 0, e.my_price_cents ?? e.price_cents);
  return (
    (!f.category || e.category === f.category) &&
    (!f.area ||
      [e.city, e.area]
        .join(" ")
        .toLowerCase()
        .includes(f.area.trim().toLowerCase())) &&
    (!f.level || f.level === s?.level) &&
    (!f.venue || f.venue === s?.venue) &&
    (!f.transport || !!s?.transport.some((m) => m === f.transport)) &&
    (!f.private || s?.private === true) &&
    (!f.max || price <= Math.round(Number(f.max) * 100))
  );
}
export const tierSetup = z
  .object({
    first: z.number().int().min(1).max(10000000),
    second: z.number().int().min(2).max(10000000),
  })
  .refine((v) => v.second > v.first);
export function contributionTier(
  cents: number,
  tiers: z.infer<typeof tierSetup>,
) {
  return cents >= tiers.second * 100 ? 2 : cents >= tiers.first * 100 ? 1 : 0;
}
