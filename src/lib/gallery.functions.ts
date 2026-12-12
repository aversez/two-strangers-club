import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";

export const gallery = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        profile: z.string().uuid(),
      })
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    // All rows in each group share author, status, demo flag and audience. Use the same viewer policy as feed_posts.
    const { data: rows, error } = await db
      .from("posts")
      .select("id,body,image_path,video_path,created_at,visibility")
      .eq("author_profile_id", data.profile)
      .eq("status", "visible")
      .eq("is_demo", false)
      .order("created_at", { ascending: false })
      .limit(1000);
    if (error) throw Error("UNAVAILABLE");
    const allowed = new Set<string>();
    await Promise.all(
      ["members", "connections"].map(async (visibility) => {
        const sample = rows.find((p) => p.visibility === visibility);
        if (!sample) return;
        const access = await context.supabase.rpc("can_view_post", {
          _post_id: sample.id,
        });
        if (access.error) throw Error("UNAVAILABLE");
        if (access.data) allowed.add(visibility);
      }),
    );
    return rows.filter((p) => allowed.has(p.visibility));
  });
export const setAudience = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        id: z.string().uuid(),
        visibility: z.enum(["members", "connections"]),
      })
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    const profile = await context.supabase.rpc("my_entity_id");
    if (!profile.data) throw Error("FORBIDDEN");
    const { error } = await db
      .from("posts")
      .update({ visibility: data.visibility })
      .eq("id", data.id)
      .eq("author_profile_id", profile.data)
      .eq("status", "visible")
      .eq("is_demo", false)
      .select("id")
      .single();
    if (error) throw Error("FORBIDDEN");
    return true;
  });
