import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { supabaseAdmin as admin } from "@/integrations/supabase/client.server";
import {
  makeProof,
  readProof,
  receiptId,
  rewardsSchema,
  verifyClip,
  type Participant,
} from "./meeting-proof.server";
import {
  openLedger,
  commitReceipt,
  getRecord,
  allMeetings,
  writeFeedback,
  decidePublication,
  accepted,
  withdrawn,
  signedClip,
  publishedReviews,
  receiptForCase,
  type Meeting,
  type Feedback,
} from "./meeting-store.server";

type Context = { supabase: SupabaseClient<Database>; userId: string };
const secret = () => process.env["SUPABASE_SERVICE_ROLE_KEY"] ?? "";

async function actor(ctx: Context) {
  const [id, approved] = await Promise.all([
    ctx.supabase.rpc("my_entity_id"),
    ctx.supabase.rpc("is_approved", { _profile_id: ctx.userId }),
  ]);
  if (!id.data || !approved.data) throw new Error("NOT_APPROVED");
  return { account: ctx.userId, profile: id.data };
}

async function visible(ctx: Context, profile: string) {
  const member = await ctx.supabase.rpc("member_cards", { _ids: [profile] });
  if (member.error || !member.data[0] || member.data[0].is_demo)
    throw new Error("MEETING_INVALID");
  return member.data[0];
}

async function eligible(p: Participant) {
  const approved = await admin.rpc("is_approved", { _profile_id: p.account });
  if (!approved.data) return false;
  const couple = await admin
    .from("couples")
    .select("primary_profile_id")
    .eq("partner_profile_id", p.account)
    .eq("status", "active")
    .maybeSingle();
  return (
    !couple.error &&
    (couple.data?.primary_profile_id ?? p.account) === p.profile
  );
}
async function blocked(a: string, b: string) {
  const result = await admin.rpc("is_blocked_between", { _a: a, _b: b });
  if (result.error) throw new Error("MEETING_UNAVAILABLE");
  return result.data;
}

export async function rewardSettings() {
  const result = await admin
    .from("platform_settings")
    .select("value")
    .eq("key", "meetings.rewards")
    .single();
  return rewardsSchema.parse(result.data?.value);
}

async function checkPending(account: string, except?: string) {
  const meetings = await allMeetings(account);
  if (meetings.some((row) => row.receipt.id !== except && !row.own))
    throw new Error("MEETING_PENDING");
}

export async function issue(ctx: Context, target: string) {
  const me = await actor(ctx);
  await visible(ctx, target);
  await openLedger(true);
  await checkPending(me.account);
  return makeProof(me, target, secret());
}

export async function confirm(ctx: Context, target: string, code: string) {
  const scanner = await actor(ctx);
  const proof = await readProof(code, scanner, target, secret());
  await visible(ctx, target);
  if (!(await eligible(proof.issuer))) throw new Error("MEETING_INVALID");
  const id = await receiptId(
    proof.issuer.account,
    scanner.account,
    proof.issuedAt,
  );
  await openLedger(true);
  await Promise.all([
    checkPending(scanner.account, id),
    checkPending(proof.issuer.account, id),
  ]);
  const result = await commitReceipt({
    id,
    issuer: proof.issuer,
    scanner,
    issuedAt: proof.issuedAt,
    confirmedAt: Date.now(),
  });
  return result.id;
}

async function ownMeeting(ctx: Context, id: string) {
  const me = await actor(ctx);
  if (!(await openLedger())) throw new Error("MEETING_INVALID");
  const row = await getRecord(id, me.account);
  if (!row) throw new Error("MEETING_INVALID");
  return row;
}

export async function review(
  ctx: Context,
  input: {
    id: string;
    text: string;
    rating: number;
    offer: boolean;
    file: File | null;
  },
) {
  const row = await ownMeeting(ctx, input.id);
  if (row.own) return row.own.points;
  const settings = await rewardSettings();
  if (input.file) await verifyClip(input.file);
  if (input.offer) await visible(ctx, row.other.profile);
  const points = input.file ? settings.video : settings.written;
  await writeFeedback(
    row,
    {
      submittedAt: Date.now(),
      text: input.text,
      rating: input.rating,
      points,
      offer: input.offer,
    },
    input.file,
  );
  return (await ownMeeting(ctx, input.id)).own!.points;
}

export async function publish(
  ctx: Context,
  id: string,
  action: "accept" | "withdraw" | "hide",
) {
  const row = await ownMeeting(ctx, id);
  if (action === "accept") {
    const me = await actor(ctx);
    if (
      me.profile !== row.self.profile ||
      row.names.includes(withdrawn(row.other.account))
    )
      throw new Error("MEETING_INVALID");
    await visible(ctx, row.other.profile);
  }
  await decidePublication(row, action);
}

async function display(review: Feedback) {
  return {
    rating: review.rating,
    text: review.text,
    video: await signedClip(review.clip),
  };
}

export async function profileFeedback(ctx: Context, profile: string) {
  const me = await actor(ctx);
  if (me.profile !== profile) await visible(ctx, profile);
  if (!(await openLedger())) return [];
  const reviews = await publishedReviews(profile);
  const results = [];
  for (const item of reviews) {
    if (
      !item.received ||
      !(await eligible(item.other)) ||
      !(await eligible(item.self))
    )
      continue;
    if (
      (await blocked(profile, item.other.profile)) ||
      (await blocked(me.profile, item.other.profile))
    )
      continue;
    results.push(await display(item.received));
  }
  return results;
}

async function historyRow(row: Meeting, name: string | null) {
  const offered =
    row.received?.offer && !row.names.includes(withdrawn(row.other.account));
  return {
    id: row.receipt.id,
    at: row.receipt.confirmedAt,
    name,
    peer: name ? row.other.profile : null,
    own: row.own
      ? {
          ...(await display(row.own)),
          points: row.own.points,
          offered:
            row.own.offer && !row.names.includes(withdrawn(row.self.account)),
        }
      : null,
    incoming:
      name && offered && row.received
        ? {
            ...(await display(row.received)),
            published: row.names.includes(accepted(row.other.account)),
          }
        : null,
  };
}

export async function history(ctx: Context) {
  await actor(ctx);
  const settings = await rewardSettings();
  const rows = (await openLedger()) ? await allMeetings(ctx.userId) : [];
  const ids = Array.from(new Set(rows.map((r) => r.other.profile)));
  const names = new Map<string, string>();
  for (let i = 0; i < ids.length; i += 100) {
    const cards = await ctx.supabase.rpc("member_cards", {
      _ids: ids.slice(i, i + 100),
    });
    if (cards.error) throw new Error("MEETING_UNAVAILABLE");
    for (const card of cards.data) names.set(card.id, card.display_name);
  }
  const entries = await Promise.all(
    rows.map((row) => historyRow(row, names.get(row.other.profile) ?? null)),
  );
  return {
    settings,
    entries,
    total: rows.reduce((total, row) => total + (row.own?.points ?? 0), 0),
  };
}

export async function exportRecords(ctx: Context) {
  if (!(await openLedger())) return [];
  const rows = await allMeetings(ctx.userId);
  return Promise.all(
    rows.map(async (row) => ({
      reference: row.receipt.id,
      confirmedAt: row.receipt.confirmedAt,
      feedback: row.own
        ? {
            ...(await display(row.own)),
            points: row.own.points,
            submittedAt: row.own.submittedAt,
            offered:
              row.own.offer && !row.names.includes(withdrawn(row.self.account)),
          }
        : null,
    })),
  );
}

export async function lookup(ctx: Context, id: string, caseNumber: string) {
  const permission = await admin.rpc("has_role", {
    _user_id: ctx.userId,
    _role: "super_admin",
  });
  if (!permission.data) throw new Error("FORBIDDEN");
  const audit = await admin.from("audit_logs").insert({
    actor_id: ctx.userId,
    entity: "meeting",
    entity_id: id,
    action: "meeting_reference_lookup",
    details: { caseNumber },
  });
  if (audit.error || !(await openLedger()))
    throw new Error("MEETING_UNAVAILABLE");
  const record = await receiptForCase(id);
  return {
    reference: id,
    caseNumber,
    issuedAt: new Date(record.issuedAt).toISOString(),
    confirmedAt: new Date(record.confirmedAt).toISOString(),
    issuer: record.issuer,
    scanner: record.scanner,
  };
}
