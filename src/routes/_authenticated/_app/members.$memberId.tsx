import {ProfileMedia} from "@/components/members/ProfileMedia"
import { MeetingPass, ProfileReviews } from "@/components/members/Meetings";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Ban, Check, Flag, MessageCircle, MoreHorizontal, UserPlus, UserX } from "lucide-react";

import { DemoBadge, EmptyState, Tag } from "@/components/common/controls";
import { matchFor, MatchInsights, MatchReasons } from "@/components/members/match";
import { MemberPhoto } from "@/components/members/MemberAvatar";
import { BlockDialog, IntroDialog, ReportDialog } from "@/components/members/MemberDialogs";
import { MemberActions, memberSubtitle } from "@/components/members/MemberTile";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import type { OptionGroup } from "@/domain/catalog";
import { useMe, useMemberCard, useSettings } from "@/hooks/use-club";
import { useFollowing, useSetFollow, useStartConversation } from "@/hooks/use-social";
import { useI18n } from "@/i18n";
import type { TranslationKey } from "@/i18n/en";

export const Route = createFileRoute("/_authenticated/_app/members/$memberId")({
  head: () => ({ meta: [{ title: "Member — TWO STRANGERS" }] }),
  component: MemberPage,
});

function MemberPage() {
  const { memberId } = Route.useParams();
  const me = useMe();
  const { t, opt } = useI18n();
  const navigate = useNavigate();
  const { data: settings } = useSettings();
  const { data: card, isPending } = useMemberCard(memberId);
  const startConversation = useStartConversation();
  const following = useFollowing();
  const setFollow = useSetFollow();
  const isFollowing = (following.data ?? []).includes(memberId);

  if (isPending) {
    return (
      <div className="grid gap-8 lg:grid-cols-[2fr_3fr]">
        <Skeleton className="aspect-[4/5] rounded-3xl" />
        <div className="space-y-4">
          <Skeleton className="h-12 w-2/3" />
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-40" />
        </div>
      </div>
    );
  }
  if (!card) {
    return (
      <EmptyState
        icon={<UserX />}
        title={t("member.not_found_title")}
        text={t("member.not_found_text")}
        action={
          <Button asChild variant="outline" className="rounded-full">
            <Link to="/discover">{t("nav.discover")}</Link>
          </Button>
        }
      />
    );
  }

  const match = matchFor(me, card, settings);
  const groups: { label: TranslationKey; group: OptionGroup; items: string[] }[] = [
    { label: "onb.interests_label", group: "interests", items: card.interests },
    { label: "onb.values_label", group: "values", items: card.personal_values },
    { label: "onb.travel_label", group: "travel", items: card.travel_styles },
    { label: "onb.lifestyle_label", group: "lifestyle", items: card.lifestyle },
    { label: "onb.personality_label", group: "personality", items: card.personality },
    { label: "onb.languages", group: "language", items: card.languages },
  ];
  const facts = [card.profession, card.relationship_status ? opt("relationship", card.relationship_status) : null, card.country ? opt("country", card.country) : null].filter(Boolean);

  return (
    <div>
      <Link to="/discover" className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> {t("nav.discover")}
      </Link>
      <div className="grid gap-8 lg:grid-cols-[2fr_3fr] lg:gap-12">
        <div className="relative aspect-[4/5] overflow-hidden rounded-3xl bg-accent text-5xl lg:sticky lg:top-8 lg:self-start">
          <MemberPhoto name={card.display_name} path={card.avatar_url} eager />
          {card.is_demo && <DemoBadge className="absolute right-3 top-3" />}
        </div>

        <div className="min-w-0 space-y-8">
          <header>
            {match.percent !== null && <p className="eyebrow">{t("discover.match", { percent: match.percent })}</p>}
            <h1 className="mt-2 text-5xl sm:text-6xl">{card.display_name}</h1>
            <p className="mt-2 text-muted-foreground">
              {memberSubtitle(card, t)}
            </p>
            {facts.length > 0 && <p className="mt-1 text-sm text-muted-foreground">{facts.join(" · ")}</p>}
          </header>

          <div className="flex flex-wrap items-center gap-3">
            {card.connection_state === "none" && <IntroDialog card={card} trigger={<Button className="h-11 rounded-full px-7">{t("discover.connect")}</Button>} />}
            {card.connection_state === "pending_out" && <span className="rounded-full border px-4 py-2 text-sm">{t("discover.pending_out")}</span>}
            {card.connection_state === "pending_in" && (
              <Button asChild className="h-11 rounded-full px-7">
                <Link to="/connections">{t("member.respond")}</Link>
              </Button>
            )}
            {card.connection_state === "connected" && (
              <span className="flex items-center gap-2 rounded-full bg-champagne px-4 py-2 text-sm text-champagne-foreground">
                <Check className="size-4" /> {t("discover.connected")}
              </span>
            )}
            {(card.connection_state === "connected" || settings?.messageRequestsEnabled) && (
              <Button
                variant="outline"
                className="h-11 rounded-full px-6"
                disabled={startConversation.isPending}
                onClick={() => startConversation.mutate(card.id, { onSuccess: (conversationId) => void navigate({ to: "/messages", search: { c: conversationId } }) })}
              >
                <MessageCircle /> {card.connection_state === "connected" ? t("member.message") : t("member.message_request")}
              </Button>
            )}
            <Button variant={isFollowing ? "secondary" : "outline"} className="h-11 rounded-full px-6" aria-pressed={isFollowing} disabled={following.isPending || setFollow.isPending} onClick={() => setFollow.mutate({ targetId: card.id, follow: !isFollowing })}>
              {isFollowing ? <Check /> : <UserPlus />} {t(isFollowing ? "member.following" : "member.follow")}
            </Button>
            {me.isStaff&&<Button asChild variant="outline"><Link to="/admin" search={{member:card.id}}>{t("nav.admin")}</Link></Button>}<MemberActions card={card} onHidden={() => void navigate({ to: "/discover" })} />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label={t("nav.more")} className="rounded-full">
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <ReportDialog
                  targetId={card.id}
                  trigger={
                    <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                      <Flag /> {t("member.report")}
                    </DropdownMenuItem>
                  }
                />
                <BlockDialog
                  targetId={card.id}
                  onBlocked={() => void navigate({ to: "/discover" })}
                  trigger={
                    <DropdownMenuItem onSelect={(e) => e.preventDefault()} className="text-destructive focus:text-destructive">
                      <Ban /> {t("member.block")}
                    </DropdownMenuItem>
                  }
                />
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <ProfileMedia profile={card.id} photos={card.photos}/>
          {!card.is_demo && <MeetingPass key={card.id} profile={card.id} name={card.display_name} />}
          <ProfileReviews profile={card.id} />
          <section className="rounded-3xl border bg-card p-6">
            <h2 className="text-2xl">{t("discover.why_match")}</h2>
            <div className="mt-4">
              <MatchReasons reasons={match.reasons} />
            </div>
            <MatchInsights match={match} />
          </section>

          {card.bio && (
            <section>
              <h2 className="text-2xl">
                {t("member.about")} {card.display_name}
              </h2>
              <p className="mt-3 whitespace-pre-line leading-relaxed text-muted-foreground">{card.bio}</p>
            </section>
          )}

          <section>
            <h2 className="text-2xl">{t("member.open_to")}</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {card.intentions.map((slug) => (
                <Tag key={slug}>{opt("intentions", slug)}</Tag>
              ))}
            </div>
          </section>

          {groups
            .filter((g) => g.items.length > 0)
            .map(({ label, group, items }) => (
              <section key={label}>
                <h2 className="font-sans text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">{t(label)}</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {items.map((slug) => (
                    <Tag key={slug}>{opt(group, slug)}</Tag>
                  ))}
                </div>
              </section>
            ))}
        </div>
      </div>
    </div>
  );
}
