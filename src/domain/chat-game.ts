import { z } from "zod";

const uuid = z.string().uuid();
const prompts = z.array(z.string().trim().min(1).max(160)).min(1).max(14);
const suggestedSeconds = z.array(z.number().int().min(30).max(3600)).min(1).max(14);
const response = z.object({ member: uuid, text: z.string().max(500), skipped: z.boolean() });
export const chatGameState = z.object({
  id: uuid,
  owner: uuid,
  players: z.array(uuid).min(2).max(32),
  accepted: z.array(uuid),
  resumeReady: z.array(uuid).optional(),
  prompts,
  suggestedSeconds: suggestedSeconds.optional(),
  rounds: z.array(z.array(response)).max(14),
  index: z.number().int().min(0).max(14),
  status: z.enum(["invited", "playing", "paused", "finished", "stopped"]),
  expires: z.number(),
  deadline: z.number().finite().nullable().optional(),
  remainingMs: z.number().finite().nonnegative().optional(),
});
export type ChatGame = z.infer<typeof chatGameState>;
const target = { conversation: uuid, id: uuid };
export const chatGameAction = z.discriminatedUnion("type", [
  z.object({ type: z.literal("get"), conversation: uuid }),
  z.object({ type: z.literal("create"), conversation: uuid, prompts, suggestedSeconds: suggestedSeconds.optional() }).refine(x => !x.suggestedSeconds || x.suggestedSeconds.length === x.prompts.length),
  z.object({ type: z.literal("accept"), ...target }),
  z.object({ type: z.literal("stop"), ...target }),
  z.object({ type: z.literal("pause"), ...target }),
  z.object({ type: z.literal("resume"), ...target }),
  z.object({ type: z.literal("answer"), ...target, round: z.number().int().min(0).max(13), text: z.string().trim().max(500), skipped: z.boolean() }),
]);
export type ChatGameAction = z.infer<typeof chatGameAction>;
export function newChatGame(id: string, owner: string, players: string[], questions: string[], now: number, durations?: number[]): ChatGame {
  if (!players.includes(owner) || new Set(players).size !== players.length) throw Error("FORBIDDEN");
  if (durations && durations.length !== questions.length) throw Error("INVALID");
  return chatGameState.parse({ id, owner, players, accepted: [owner], prompts: questions, suggestedSeconds:durations,
    rounds: questions.map(() => []), index: 0, status: "invited", expires: now + 86400000 });
}
// Timing is advisory: expiration never advances a round or forces an answer.
export function roundRemaining(game: ChatGame, now: number): number | null {
  if (game.status === "paused") return game.remainingMs ?? null;
  if (game.status !== "playing" || game.deadline == null) return null;
  return Math.max(0, Math.min((game.suggestedSeconds?.[game.index] ?? 3600)*1000,game.deadline-now));
}
function startRound(game: ChatGame, now: number, index=game.index) {
  const ms=game.suggestedSeconds?.[index];
  return {deadline:ms===undefined?null:now+ms*1000,remainingMs:undefined};
}
export function transition(game: ChatGame, member: string, input: Exclude<ChatGameAction, {type:"get"|"create"}>, now: number): ChatGame {
  if (!game.players.includes(member) || game.id !== input.id || game.expires <= now) throw Error("STALE");
  // Repeated pause withdraws an earlier resume vote without restarting the timer.
  if (input.type === "pause" && game.status === "paused") return { ...game, resumeReady: (game.resumeReady ?? []).filter(p => p !== member) };
  if (game.status === "finished" || game.status === "stopped") throw Error("FINISHED");
  if (input.type === "stop") return { ...game, status: "stopped", deadline:null, remainingMs:undefined };
  if (input.type === "accept" && game.status === "invited") {
    const accepted = [...new Set([...game.accepted, member])];
    const ready=accepted.length === game.players.length;
    return { ...game, accepted, status: ready ? "playing" : "invited", ...(ready?startRound(game,now):{}) };
  }
  if (input.type === "pause" && game.status === "playing") return { ...game, status: "paused", resumeReady: [], remainingMs:roundRemaining(game,now)??undefined,deadline:null };
  if (input.type === "resume" && game.status === "paused") {
    const resumeReady = [...new Set([...(game.resumeReady ?? []), member])];
    const ready = game.players.every(p => resumeReady.includes(p));
    return { ...game, resumeReady, status: ready ? "playing" : "paused", ...(ready?{deadline:game.remainingMs===undefined?null:now+game.remainingMs,remainingMs:undefined}:{}) };
  }
  if (input.type !== "answer" || game.status !== "playing" || input.round !== game.index) throw Error("STALE");
  if (!input.skipped && !input.text.trim()) throw Error("INVALID");
  const current = game.rounds[game.index]!;
  if (current.some((r) => r.member === member)) throw Error("ALREADY_ANSWERED");
  const answers = [...current, { member, text: input.skipped ? "" : input.text.trim(), skipped: input.skipped }];
  const rounds = game.rounds.map((r, i) => i === game.index ? answers : r);
  const index = game.index + (answers.length === game.players.length ? 1 : 0);
  const finished=index===game.prompts.length;
  return { ...game, rounds, index, status: finished ? "finished" : "playing", ...(finished?{deadline:null,remainingMs:undefined}:index!==game.index?startRound(game,now,index):{}) };
}
// Other players' text is not delivered until everyone has answered or skipped.
export function gameView(game: ChatGame, member: string): ChatGame {
  if (!game.players.includes(member)) throw Error("FORBIDDEN");
  return { ...game, rounds: game.rounds.map((r, i) => r.map((a) =>
    i < game.index || a.member === member ? a : { ...a, text: "", skipped: false })) };
}
