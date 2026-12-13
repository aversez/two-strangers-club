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
    // Do not assume that the legal operator owns a different company's account.
    const expectedAccount = process.env["STRIPE_EXPECTED_ACCOUNT_ID"] ?? "";
    if (!/^(sk|rk)_live_/.test(key) || !/^acct_[A-Za-z0-9]+$/.test(expectedAccount))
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
          account.id !== expectedAccount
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
