import {LiveRoom} from "@/components/events/Partners"
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Crown, Mail, ScanLine, UserPlus } from "lucide-react";

import { CLUB_SECTIONS } from "@/components/layout/AppShell";
import { matchFor } from "@/components/members/match";
import { MemberAvatar } from "@/components/members/MemberAvatar";
import { MemberTile } from "@/components/members/MemberTile";
import { VerificationProgress } from "@/components/members/VerificationProgress";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useDiscoverCards, useMe, useRequests, useSettings } from "@/hooks/use-club";
import { useMyMembership } from "@/hooks/use-membership";
import { useI18n } from "@/i18n";

export const Route = createFileRoute("/_authenticated/_app/home")({
  head: () => ({ meta: [{ title: "Home — TWO STRANGERS" }] }),
  component: HomePage,
});

function HomePage() {
  const me = useMe();
  const membership = useMyMembership();
  const { t } = useI18n();
  const approved = me.status === "approved";
  const { data: settings } = useSettings();
  const cards = useDiscoverCards(approved);
  const requests = useRequests(me.entityId);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "home.greeting_morning" : hour < 18 ? "home.greeting_afternoon" : "home.greeting_evening";
  const recommended = (cards.data ?? [])
    .map((card) => ({ card, match: matchFor(me, card, settings) }))
    .sort((a, b) => (b.match.percent ?? -1) - (a.match.percent ?? -1))
    .slice(0, 3);
  const incoming = (requests.data ?? []).filter((r) => r.direction === "received" && (r.request.status === "pending" || r.request.status === "info_requested"));
  const profileIncomplete = !me.profile.avatar_url || !me.profile.bio;

  return (
    <div className="space-y-12">
      <header>
        <p className="eyebrow">{t("brand.tagline")}</p>
        <h1 className="mt-3 text-5xl sm:text-6xl">{t(greeting, { name: me.profile.display_name })}</h1>
        <p className="mt-3 text-muted-foreground">{t("home.subtitle")}</p>
      </header>{approved&&<div className="grid gap-2 sm:grid-cols-2"><Button asChild variant="outline" className="min-h-12 justify-start rounded-2xl"><Link to="/connections"><ScanLine className="size-5"/>{t("invite.addScan")}</Link></Button><Button asChild variant="outline" className="min-h-12 justify-start rounded-2xl"><Link to="/connections" search={{tab:"invitations"}}><UserPlus className="size-5"/>{t("invite.history")}</Link></Button></div>}{approved&&<LiveRoom/>}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="requests-title" className="rounded-3xl border bg-card p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 id="requests-title" className="text-2xl">
              {t("home.requests")}
            </h2>
            <Link to="/connections" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
              {t("home.see_all")} <ArrowRight className="size-3.5" />
            </Link>
          </div>
          {requests.isPending ? (
            <div className="mt-5 space-y-3">
              <Skeleton className="h-16 rounded-2xl" />
              <Skeleton className="h-16 rounded-2xl" />
            </div>
          ) : incoming.length === 0 ? (
            <p className="mt-5 flex items-center gap-3 text-sm text-muted-foreground">
              <Mail className="size-4 text-champagne" aria-hidden="true" /> {t("home.requests_empty")}
            </p>
          ) : (
            <ul className="mt-5 space-y-3">
              {incoming.slice(0, 3).map(({ request, other }) => (
                <li key={request.id}>
                  <Link to="/connections" className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 rounded-2xl border p-3 transition-colors hover:border-champagne">
                    <MemberAvatar name={other?.display_name ?? "·"} path={other?.avatar_url ?? null} />
                    <div className="min-w-0">
                      <p className="truncate font-medium">{other?.display_name}</p>
                      <p className="truncate text-sm text-muted-foreground">{request.why}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="membership-title" className="flex flex-col rounded-3xl bg-primary p-6 text-primary-foreground">
          <Crown className="size-5 text-champagne" aria-hidden="true" />
          <h2 id="membership-title" className="mt-4 text-sm uppercase tracking-[0.2em] opacity-70">
            {t("home.membership_title")}
          </h2>
          {membership.isPending ? <Skeleton className="mt-2 h-12 w-40 bg-primary-foreground/15" /> : <p className="mt-1 font-display text-5xl">{membership.data?.name ?? "—"}</p>}
          <p className="mt-auto pt-6 text-sm opacity-70">{t("home.membership_note")}</p>
          <Link to="/membership" className="mt-3 text-sm font-medium text-champagne underline-offset-4 hover:underline">
            {t("home.membership_view")}
          </Link>
        </section>
      </div>

      {profileIncomplete && (
        <section className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-3xl border border-champagne/50 bg-accent p-6">
          <div className="min-w-0">
            <h2 className="text-2xl">{t("home.complete_profile")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("home.complete_profile_text")}</p>
          </div>
          <Button asChild className="rounded-full px-6">
            <Link to="/profile">{t("nav.profile")}</Link>
          </Button>
        </section>
      )}

      <section aria-labelledby="recommended-title">
        <div className="mb-5 flex items-end justify-between gap-3">
          <h2 id="recommended-title" className="text-3xl">
            {t("home.recommended")}
          </h2>
          <Link to="/discover" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            {t("home.see_all")} <ArrowRight className="size-3.5" />
          </Link>
        </div>
        {!approved ? (
          <p className="rounded-3xl border border-dashed p-8 text-center text-sm text-muted-foreground">{t("discover.locked_text")}</p>
        ) : cards.isPending ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="aspect-[4/6] rounded-3xl" />
            ))}
          </div>
        ) : recommended.length === 0 ? (
          <p className="rounded-3xl border border-dashed p-8 text-center text-sm text-muted-foreground">{t("home.recommended_empty")}</p>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {recommended.map(({ card, match }) => (
              <MemberTile key={card.id} card={card} match={match} />
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <VerificationProgress me={me} />
        <section aria-labelledby="upcoming-title" className="rounded-3xl border bg-card p-6">
          <h2 id="upcoming-title" className="text-2xl">
            {t("club.sections")}
          </h2>
          <ul className="mt-5 grid grid-cols-2 gap-2">
            {CLUB_SECTIONS.map(({ section, label, icon: Icon }) => (
              <li key={section}>
                <Link to={`/${section}`} className="flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-sm transition-colors hover:border-champagne">
                  <Icon className="size-4 shrink-0 text-champagne" aria-hidden="true" />
                  <span className="truncate">{t(label)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
