import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";

function credentials() {
  const account = process.env["TWILIO_ACCOUNT_SID"],
    token = process.env["TWILIO_AUTH_TOKEN"],
    service = process.env["TWILIO_VERIFY_SERVICE_SID"];
  return account && token && service && /^VA[a-f0-9]{32}$/i.test(service)
    ? { account, token, service }
    : null;
}
export const smsReady = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => Boolean(credentials()));
export const verifyStep = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .discriminatedUnion("kind", [
        z.object({ kind: z.enum(["photo", "identity"]) }),
        z.object({
          kind: z.literal("phone"),
          phone: z.string().regex(/^\+[1-9]\d{7,14}$/),
          code: z
            .string()
            .regex(/^\d{4,10}$/)
            .optional(),
        }),
      ])
      .parse(input),
  )
  .handler(async ({ data, context: { userId } }) => {
    const { data: user } = await db.auth.admin.getUserById(userId);
    if (!user?.user?.email_confirmed_at) return "error";
    const { data: member } = await db
      .from("member_status")
      .select("status")
      .eq("profile_id", userId)
      .single();
    if (member?.status !== "approved") return "error";
    const key = { profile_id: userId, kind: data.kind };
    const { data: row, error } = await db
      .from("verification_requests")
      .select("id,status,note,updated_at")
      .match(key)
      .maybeSingle();
    if (error || row?.status === "approved" || row?.status === "submitted")
      return "error";
    async function save(status: string, note: string | null) {
      const payload = { ...key, status, note, reviewed_by: null };
      const result = await (
        row
          ? db
              .from("verification_requests")
              .update(payload)
              .eq("id", row.id)
              .eq("updated_at", row.updated_at)
          : db.from("verification_requests").insert(payload)
      )
        .select("id,updated_at")
        .single();
      return result.data;
    }
    if (data.kind !== "phone") {
      if (data.kind === "photo") {
        const { data: p } = await db
          .from("profiles")
          .select("avatar_url")
          .eq("id", userId)
          .single();
        if (!p?.avatar_url?.startsWith(userId + "/")) return "photo";
      }
      return (await save("submitted", null)) ? "ok" : "error";
    }
    const config = credentials();
    if (!config) return "offline";
    const { account, token, service } = config;
    const hmac = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(token),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const digest = btoa(
      String.fromCharCode(
        ...new Uint8Array(
          await crypto.subtle.sign(
            "HMAC",
            hmac,
            new TextEncoder().encode(userId + ":" + data.phone),
          ),
        ),
      ),
    );
    const [marker, hash, sid, day, count] = row?.note?.split("|") ?? [];
    const today = new Date().toISOString().slice(0, 10);
    const sends = day === today ? Number(count) : 0;
    const age = Date.now() - Date.parse(row?.updated_at ?? "");
    if (data.code) {
      if (marker !== "sms" || hash !== digest || !sid || age > 600000)
        return "invalid";
    } else if (marker === "sms" && (age < 60000 || sends >= 5)) return "limit";
    const lock = data.code
      ? row
      : await save("pending", ["sms", digest, "", today, sends + 1].join("|"));
    if (!lock) return "error";
    const params = new URLSearchParams();
    if (data.code) {
      params.set("VerificationSid", sid!);
      params.set("Code", data.code);
    } else {
      params.set("To", data.phone);
      params.set("Channel", "sms");
    }
    const response = await fetch(
      "https://verify.twilio.com/v2/Services/" +
        service +
        (data.code ? "/VerificationCheck" : "/Verifications"),
      {
        method: "POST",
        headers: { Authorization: "Basic " + btoa(account + ":" + token) },
        body: params,
        signal: AbortSignal.timeout(12000),
      },
    );
    if (!response.ok)
      return response.status === 429
        ? "limit"
        : data.code
          ? "invalid"
          : "error";
    const body = (await response.json()) as {
      status: string;
      sid: string;
      to: string;
    };
    if (
      body.to !== data.phone ||
      !body.sid ||
      (data.code
        ? body.status !== "approved" || body.sid !== sid
        : body.status !== "pending")
    )
      return "invalid";
    const result = await db
      .from("verification_requests")
      .update(
        data.code
          ? { status: "approved", note: "sms|" + digest }
          : { note: ["sms", digest, body.sid, today, sends + 1].join("|") },
      )
      .eq("id", lock.id)
      .eq("updated_at", lock.updated_at)
      .select("id")
      .single();
    return result.error ? "error" : data.code ? "ok" : "sent";
  });
