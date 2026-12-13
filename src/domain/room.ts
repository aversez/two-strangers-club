import { z } from "zod";
const storedSteps = z
  .array(
    z
      .object({
        ph: z
          .string()
          .regex(/^[A-Za-z0-9_-]{5,40}$/)
          .optional(),
        youtube: z
          .string()
          .regex(/^[A-Za-z0-9_-]{11}$/)
          .optional(),
        title: z.string().trim().min(1).max(100),
        seconds: z.number().int().min(1).max(86400),
      })
      .refine((r) => !(r.ph && r.youtube)),
  )
  .min(1)
  .max(14);
// Legacy stored invitations can still be closed, but new invitations cannot carry blocked media.
export const steps = storedSteps.refine((rounds) => rounds.every((round) => !round.ph));
const uuid = z.string().uuid();
const votes = z
  .array(z.enum(["yes", "no", "talk"]))
  .min(1)
  .max(14);
export const proposal = z.object({
  id: uuid,
  from: uuid,
  to: uuid,
  expires: z.number(),
  rounds: storedSteps,
  gift: z.object({ id: uuid, name: z.string().max(120) }).optional(),
  answer: votes.nullable(),
});
export type Proposal = z.infer<typeof proposal>;
export const action = z.discriminatedUnion("type", [
  z.object({ type: z.literal("list") }),
  z.object({ type: z.literal("send"), peer: uuid, rounds: steps }),
  z.object({
    type: z.literal("guestReply"),
    peer: uuid,
    id: uuid,
    answer: votes,
  }),
  z.object({ type: z.literal("guestClose"), peer: uuid, id: uuid }),
  z.object({ type: z.literal("reply"), peer: uuid, id: uuid, answer: votes }),
  z.object({ type: z.literal("close"), peer: uuid, id: uuid }),
]);
export function respond(
  room: Proposal,
  me: string,
  id: string,
  answer: NonNullable<Proposal["answer"]>,
  now: number,
): Proposal {
  if (
    room.id !== id ||
    room.expires <= now ||
    room.to !== me ||
    room.answer ||
    room.rounds.length !== answer.length
  )
    throw Error("INVALID");
  return { ...room, answer };
}
export const durations = [
  660, 905, 256, 473, 509, 559, 753, 622, 1318, 579, 524, 939, 609, 910,
];
export function deal(cents: number, percent: number) {
  if (
    !Number.isSafeInteger(cents) ||
    cents <= 0 ||
    !Number.isInteger(percent) ||
    percent < 0 ||
    percent > 80
  )
    throw Error("INVALID");
  return Math.ceil((cents * (100 - percent)) / 100);
}
