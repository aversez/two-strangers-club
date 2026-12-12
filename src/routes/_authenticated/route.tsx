import {AdmissionGate} from "@/components/members/Invitations"
import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { meQuery } from "@/hooks/use-club";
import { supabase } from "@/integrations/supabase/client";

// Signed-in area. Runs in the browser only: the session lives in the browser, not on the server.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ context }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    const cached = context.queryClient.getQueryData(meQuery.queryKey);
    const me = cached && cached.userId === data.user.id ? cached : await context.queryClient.fetchQuery(meQuery);
    if (!me) throw redirect({ to: "/auth" });
    return { me };
  },
  component: ()=> <AdmissionGate><Outlet/></AdmissionGate>,
});
