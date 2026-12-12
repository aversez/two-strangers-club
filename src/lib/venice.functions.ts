import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { checkVenice } from "./venice.server";

export const testVenice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const role = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "super_admin",
    });
    if (role.error || !role.data) throw new Error("FORBIDDEN");
    try {
      return await checkVenice();
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      return /^(VENICE_[A-Z0-9_]+|NETWORK_BLOCKED)$/.test(code)
        ? code
        : "CONNECTION_FAILED";
    }
  });
