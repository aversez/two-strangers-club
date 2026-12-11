import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const stripeStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const staff = await context.supabase.rpc("is_staff", {
      _user_id: context.userId,
    });
    if (staff.error || !staff.data) throw new Error("FORBIDDEN");
    const key = process.env["STRIPE_SECRET_KEY"] ?? "";
    const signingSecret = Boolean(
      process.env["STRIPE_WEBHOOK_SECRET"]?.startsWith("whsec_"),
    );
    if (!/^(sk|rk)_live_/.test(key))
      return { state: "missing", signingSecret } as const;
    try {
      const result = await fetch("https://api.stripe.com/v1/account", {
        headers: { Authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(6000),
      });
      if (!result.ok) return { state: "unverified", signingSecret } as const;
      const account = (await result.json()) as {
        id: string;
        charges_enabled: boolean;
      };
      return {
        state:
          account.id !== "acct_1SCzk7F6ndrqslzD"
            ? "wrong_account"
            : account.charges_enabled
              ? "connected"
              : "restricted",
        signingSecret,
      } as const;
    } catch {
      return { state: "unverified", signingSecret } as const;
    }
  });
