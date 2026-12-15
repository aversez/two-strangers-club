import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { scenarioInput } from "@/domain/scenario";
export const generateScenario = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => scenarioInput.parse(input))
  .handler(async () => ({ ok: false, code: "AI_DISABLED" } as const));
