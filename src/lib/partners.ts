import { z } from "zod";
export const services = [
  "club",
  "privateHome",
  "venue",
  "hotel",
  "rental",
  "airbnb",
  "travel",
  "transport",
  "security",
  "catering",
  "production",
  "other",
] as const;
export const proposal = z
  .object({
    name: z.string().trim().min(2).max(85),
    city: z.string().trim().min(2).max(70),
    kind: z.enum(services),
    source: z.enum(["suggestion", "business", "owner"]),
    capacity: z.number().int().min(1).max(100000),
    cents: z.number().int().min(0).max(100000000),
    unit: z.enum(["person", "night", "hour", "group"]),
    stars: z.number().int().min(3).max(5).nullable(),
    notes: z.string().trim().max(400),
    terms: z.literal(true),
  })
  .refine((x) => x.kind === "hotel" || x.stars === null);
export function commission(cents: number, bps: number) {
  const fee = Math.round((cents * bps) / 10000);
  return { fee, net: cents - fee };
}
export const stream = z.object({
  title: z.string().trim().min(2).max(90),
  video: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{11}$/),
  handle: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_.]{2,24}$/),
  start: z.string().datetime(),
  minutes: z.number().int().min(1).max(360),
  rights: z.literal(true),
});
export type Broadcast = z.infer<typeof stream>;
export function onAir(s: Broadcast, at: number) {
  const begin = Date.parse(s.start);
  return at >= begin && at < begin + s.minutes * 60000;
}
