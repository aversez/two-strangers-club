import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { z } from "zod";
const draft = z.object({
  start: z.string().datetime(),
  minutes: z.number().int().min(1).max(240),
  prizes: z
    .array(z.enum(["Plus", "Premium", "Black"]))
    .min(1)
    .max(3),
  days: z.number().int().min(1).max(365),
  platform: z.string().trim().min(2).max(60),
});
export const liveDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => z.object({ save: draft.optional() }).parse(input))
  .handler(async ({ context, data }) => {
    if (
      !(await context.supabase.rpc("is_staff", { _user_id: context.userId }))
        .data
    )
      throw Error("FORBIDDEN");
    const key = "live.contest_draft";
    if (data.save) {
      const result = await db
        .from("platform_settings")
        .upsert({
          key,
          value: data.save,
          description: "Private live event draft",
        });
      if (result.error) throw Error("FAILED");
      return data.save;
    }
    const result = await db
      .from("platform_settings")
      .select("value")
      .eq("key", key)
      .maybeSingle();
    if (result.error) throw Error("FAILED");
    return result.data ? draft.parse(result.data.value) : null;
  });
