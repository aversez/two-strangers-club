import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import type { AiOutcome } from "@/domain/recommendations";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { buildAiRecommendations } from "@/lib/recommendations.server";

/** Prepares AI suggestions for the signed-in member from their saved notes. Counts against their daily limit. */
export const requestAiRecommendations = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ locale: z.enum(["en", "de", "ro"]) }).parse(input))
  .handler(async ({ context, data }): Promise<AiOutcome> => buildAiRecommendations(context.supabase, data.locale));
