import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { z } from "zod";
const emailSchema = z.string().trim().email().max(254).toLowerCase();
const codeSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-f0-9]{32}$/);
const prefix = "admission.member.";
async function digest(input: string) {
  const key = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!key) throw Error("UNAVAILABLE");
  const enc = new TextEncoder();
  const secret = await crypto.subtle.importKey(
    "raw",
    enc.encode(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return Array.from(
    new Uint8Array(
      await crypto.subtle.sign(
        "HMAC",
        secret,
        enc.encode("invite-v1:" + input),
      ),
    ),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
}
async function canSponsor(id: string) {
  const [approved, blocked, member] = await Promise.all([
    db.rpc("is_approved", { _profile_id: id }),
    db
      .from("platform_settings")
      .select("key")
      .eq("key", "admission.block." + id)
      .maybeSingle(),
    db
      .from("platform_settings")
      .select("key")
      .eq("key", prefix + id)
      .maybeSingle(),
  ]);
  return !!approved.data && !!member.data && !blocked.error && !blocked.data;
}
export const createInvitation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ email: emailSchema, vouch: z.literal(true) }).parse(input),
  )
  .handler(async ({ context, data }) => {
    const issuer = context.userId;
    if (
      !(await canSponsor(issuer)) ||
      String(context.claims["email"]).toLowerCase() === data.email
    )
      throw Error("FORBIDDEN");
    const code = crypto.randomUUID().replaceAll("-", "");
    const until = Date.now() + 7 * 86400000;
    const key = "admission.pending." + (await digest("code:" + code));
    const { error } = await db
      .from("platform_settings")
      .insert({
        key,
        value: {
          issuer,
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
    | { issuer: string; until: number; emailTag: string; vouchedAt: number }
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
    // One atomic key change consumes the invitation and prevents two sponsors claiming the same guest.
    const claim = await db
      .from("platform_settings")
      .update({
        key,
        value: { guest, issuer, vouchedAt, claimedAt: Date.now() },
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
      ? await db
          .from("platform_settings")
          .upsert({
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
