import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { scenarioInput } from "@/domain/scenario";
import { buildScenario } from "./recommendations.server";
export const generateScenario = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => scenarioInput.parse(input))
  .handler(({ context, data }) => buildScenario(context.supabase, data));
