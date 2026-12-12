import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { publicVideo } from "./public-video.server";
export const publicVideoLinks = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) =>
    z
      .object({
        kind: z.enum(["ph", "phList"]),
        id: z.string().regex(/^[A-Za-z0-9_-]{1,40}$/),
      })
      .strict()
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const approved = await context.supabase.rpc("is_approved", {
      _profile_id: context.userId,
    });
    if (approved.error || !approved.data) throw Error("FORBIDDEN");
    return publicVideo(data.kind, data.id);
  });
