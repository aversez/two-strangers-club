import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { action } from "@/domain/room";
import { rooms } from "./room.server";
export const briefRequests = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => action.parse(input))
  .handler(({ context, data }) => rooms(context, data));
