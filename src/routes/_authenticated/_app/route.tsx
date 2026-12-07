import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { AppShell } from "@/components/layout/AppShell";

// Member area: requires a finished application. Access to member data itself is enforced by the database.
export const Route = createFileRoute("/_authenticated/_app")({
  beforeLoad: ({ context }) => {
    if (!context.me.onboardingCompletedAt) throw redirect({ to: "/onboarding" });
  },
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  component: () => (
    <AppShell>
      <Outlet />
    </AppShell>
  ),
});
