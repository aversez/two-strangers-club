import { seal, read } from "./room.server";
import { steps, type Proposal } from "@/domain/room";
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { z } from "zod";
import { maskRecipient } from "@/domain/invite-code";
import { digest, canSponsor, createMemberInvitation, invitationHistory, revokeMemberInvitation, invitationId } from "./invitation-store.server";
const emailSchema = z.string().trim().email().max(254).toLowerCase();
const codeSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-f0-9]{32}$/);
const prefix = "admission.member.";
export const createInvitation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        email: emailSchema,
        vouch: z.literal(true),
        game: z
          .object({ rounds: steps, giftPlan: z.string().uuid().optional() })
          .optional(),
      })
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    const issuer = context.userId;
    if (!data.game) return createMemberInvitation(issuer, String(context.claims["email"] ?? ""), data.email);
    if (
      !(await canSponsor(issuer)) ||
      String(context.claims["email"]).toLowerCase() === data.email
    )
      throw Error("FORBIDDEN");
    const code = crypto.randomUUID().replaceAll("-", "");
    const until = Date.now() + 7 * 86400000;
    const key = "admission.pending." + (await digest("code:" + code));
    let encrypted;
    if (data.game) {
      const actor = await context.supabase.rpc("my_entity_id");
      if (!actor.data) throw Error("FORBIDDEN");
      let gift: Proposal["gift"];
      if (data.game.giftPlan) {
        const plan = await context.supabase
          .from("membership_plans")
          .select("id,name")
          .eq("id", data.game.giftPlan)
          .eq("is_active", true)
          .eq("audience", "individual")
          .gt("tier_rank", 0)
          .gt("price_monthly_cents", 0)
          .single();
        if (!plan.data || plan.data.name.length > 120) throw Error("INVALID");
        gift = { id: plan.data.id, name: plan.data.name };
      }
      encrypted = await seal(key, {
        id: crypto.randomUUID(),
        from: actor.data,
        to: crypto.randomUUID(),
        expires: until,
        rounds: data.game.rounds,
        answer: null,
        ...(gift ? { gift } : {}),
      });
    }
    const { error } = await db.from("platform_settings").insert({
      key,
      value: {
        issuer,
        recipientHint: maskRecipient(data.email),
        kind: data.game ? "game" : "member",
        ...encrypted,
        until,
        emailTag: await digest("email:" + data.email),
        vouchedAt: Date.now(),
      },
      description: "Single use member invitation",
    });
    if (error) throw Error("FAILED");
    return { code, until };
  });
async function lookup(code: string, email: string) {
  const key = "admission.pending." + (await digest("code:" + code));
  const { data } = await db
    .from("platform_settings")
    .select("value")
    .eq("key", key)
    .maybeSingle();
  const value = data?.value as
    | {
        issuer: string;
        until: number;
        emailTag: string;
        vouchedAt: number;
        recipientHint?: string;
        invitationId?: string;
        kind?: "game" | "member";
        iv?: string;
        payload?: string;
      }
    | undefined;
  if (
    !value ||
    value.until <= Date.now() ||
    value.emailTag !== (await digest("email:" + email)) ||
    !(await canSponsor(value.issuer))
  )
    return null;
  return { key, value };
}
export const preflightInvitation = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({ email: emailSchema, code: codeSchema }).parse(input),
  )
  .handler(async ({ data }) => !!(await lookup(data.code, data.email)));
export const admission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ code: codeSchema.optional() }).parse(input),
  )
  .handler(async ({ context, data }) => {
    const guest = context.userId,
      key = prefix + guest;
    const member = await db
      .from("platform_settings")
      .select("key")
      .eq("key", key)
      .maybeSingle();
    if (member.error) throw Error("FAILED");
    if (member.data) return true;
    if (!data.code) return false;
    const {
      data: { user },
    } = await db.auth.admin.getUserById(guest);
    if (!user?.email_confirmed_at || !user.email) return false;
    const entry = await lookup(data.code, user.email.trim().toLowerCase());
    if (!entry || entry.value.issuer === guest) return false;
    const { issuer, vouchedAt } = entry.value;
    let game;
    if (entry.value.iv) {
      const { room } = await read(entry.key, entry.value);
      if (room.from === guest || room.expires <= Date.now()) return false;
      game = {
        gameFrom: room.from,
        ...(await seal(key, {
          ...room,
          to: guest,
          expires: Date.now() + 7 * 86400000,
        })),
      };
    }
    // One atomic key change consumes the invitation and prevents two sponsors claiming the same guest.
    const claim = await db
      .from("platform_settings")
      .update({
        key,
        value: { guest, issuer, vouchedAt, claimedAt: Date.now(), ...(entry.value.invitationId ? {invitationId:entry.value.invitationId} : {}), ...(entry.value.recipientHint ? {recipientHint:entry.value.recipientHint} : {}), kind:entry.value.kind ?? (game ? "game" : "member"), ...game },
        description: "Member referral",
      })
      .eq("key", entry.key)
      .select("key")
      .single();
    return !!claim.data;
  });
export const manageReferrals = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ member: z.string().uuid(), block: z.boolean() }).parse(input),
  )
  .handler(async ({ context, data }) => {
    if (
      !(await context.supabase.rpc("is_staff", { _user_id: context.userId }))
        .data
    )
      throw Error("FORBIDDEN");
    const key = "admission.block." + data.member;
    const result = data.block
      ? await db.from("platform_settings").upsert({
          key,
          value: { by: context.userId, at: Date.now() },
          description: "Invitations suspended",
        })
      : await db.from("platform_settings").delete().eq("key", key);
    if (result.error) throw Error("FAILED");
    return true;
  });
export const getReferrals = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    if (
      !(await context.supabase.rpc("is_staff", { _user_id: context.userId }))
        .data
    )
      throw Error("FORBIDDEN");
    const { data, error } = await db
      .from("platform_settings")
      .select("key,value")
      .or("key.like.admission.member.%,key.like.admission.block.%");
    if (error) throw Error("FAILED");
    return {
      members: data
        .filter((x) => x.key.startsWith(prefix))
        .map((x) => ({
          guest: x.key.slice(prefix.length),
          issuer: (x.value as { issuer?: string }).issuer ?? null,
        })),
      blocked: data
        .filter((x) => x.key.startsWith("admission.block."))
        .map((x) => x.key.slice(16)),
    };
  });

export const revokeGameInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => codeSchema.parse(input))
  .handler(async ({ context, data }) => {
    const key = "admission.pending." + (await digest("code:" + data));
    const deleted = await db
      .from("platform_settings")
      .delete()
      .eq("key", key)
      .eq("value->>issuer", context.userId)
      .not("value->>iv", "is", null)
      .select("key")
      .single();
    if (!deleted.data) throw Error("INVALID");
    return true;
  });

/** Owner-scoped, minimized history. Never expose invitation secrets or email hashes. */
export const myInvitations=createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).handler(({context})=>invitationHistory(context.userId));
export const revokeInvitation=createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator(input=>invitationId.parse(input)).handler(({context,data})=>revokeMemberInvitation(context.userId,data));
