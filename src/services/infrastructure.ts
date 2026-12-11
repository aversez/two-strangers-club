import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { unwrap } from "@/lib/errors";

export interface Infrastructure {
  scheduler: null | {
    active: boolean;
    schedule: string;
    last_status: string | null;
    last_run: string | null;
  };
  plans: number;
  payments_pending: number;
  locations_due: number;
}
const client: SupabaseClient = supabase;
export async function infrastructure(): Promise<Infrastructure> {
  return unwrap(await client.rpc("club_admin_infrastructure"));
}
export async function configureSchedule(active: boolean, minutes: number) {
  unwrap(
    await client.rpc("club_admin_schedule_locations", {
      _active: active,
      _minutes: minutes,
    }),
  );
}
