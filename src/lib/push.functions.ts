import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { dispatchPendingPush, type PushDispatchResult } from "@/lib/push.server";

/** Pushes the notifications caused by the signed-in member's latest actions to the recipients' devices. */
export const dispatchPush = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<PushDispatchResult> => {
    const entity = await context.supabase.rpc("my_entity_id");
    if (entity.error || !entity.data) return { configured: true, sent: 0 };
    return dispatchPendingPush(entity.data);
  });
