import { createFileRoute, Link } from "@tanstack/react-router";
import { Ban, Clock, Flag, Lock, MapPin, ShieldCheck, UsersRound } from "lucide-react";
import { useState, type ReactNode } from "react";

import { DemoBadge, EmptyState, PageHeader } from "@/components/common/controls";
import { MemberAvatar } from "@/components/members/MemberAvatar";
import { BlockDialog, ReportDialog } from "@/components/members/MemberDialogs";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { PLACE_KINDS, PRESENCE_AUDIENCES, type NearbyMember, type PlaceKind, type Presence, type PresenceAudience, type PresenceInvite } from "@/domain/presence";
import type { MemberCard } from "@/domain/types";
import { useMe, useSettings } from "@/hooks/use-club";
import { useEvent } from "@/hooks/use-events";
import { useMyPresence, useNearbyMembers, usePresenceInvites, useRespondPresenceInvite, useSendPresenceInvite, useSetPresenceSharing, useStartPresence, useStopPresence } from "@/hooks/use-presence";
import { useI18n } from "@/i18n";
import { durationParts, isPlaceValid, minutesLeft } from "@/lib/presence";
import { timeAgo } from "@/lib/time";

export const Route = createFileRoute("/_authenticated/_app/nearby")({
  // "event" starts a check-in at an experience the member has already checked in to.
  validateSearch: (search: Record<string, unknown>): { event?: string } => {
    const event = search["event"];
    return typeof event === "string" && /^[0-9a-f-]{36}$/i.test(event) ? { event } : {};
  },
  head: () => ({ meta: [{ title: "Check-in — TWO STRANGERS" }, { name: "robots", content: "noindex" }] }),
  component: NearbyPage,
});

function Row({ id, title, text, children }: { id: string; title: string; text?: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
      <div className="min-w-0">
        <Label htmlFor={id}>{title}</Label>
        {text && <p className="mt-0.5 text-sm text-muted-foreground">{text}</p>}
      </div>
      {children}
    </div>
  );
}

/** Who may see the member while they are open to meet, and whether the place name is shown. */
function SharingFields({ open, audience, showPlace, onChange, disabled = false }: { open: boolean; audience: PresenceAudience; showPlace: boolean; onChange: (next: { open: boolean; audience: PresenceAudience; showPlace: boolean }) => void; disabled?: boolean }) {
  const { t } = useI18n();
  return (
    <div className="space-y-4">
      <Row id="presence-open" title={t("near.open_label")} text={t("near.open_text")}>
        <Switch id="presence-open" checked={open} disabled={disabled} onCheckedChange={(checked) => onChange({ open: checked, audience, showPlace })} />
      </Row>
      {open && (
        <>
          <div className="space-y-1.5">
            <Label htmlFor="presence-audience">{t("near.audience_label")}</Label>
            <Select value={audience} disabled={disabled} onValueChange={(value) => onChange({ open, audience: value === "members" ? "members" : "connections", showPlace })}>
              <SelectTrigger id="presence-audience" className="w-full sm:max-w-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PRESENCE_AUDIENCES.map((value) => (
                  <SelectItem key={value} value={value}>
                    {t(`near.audience.${value}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Row id="presence-show-place" title={t("near.show_place_label")} text={t("near.show_place_text")}>
            <Switch id="presence-show-place" checked={showPlace} disabled={disabled} onCheckedChange={(checked) => onChange({ open, audience, showPlace: checked })} />
          </Row>
        </>
      )}
    </div>
  );
}

function StartForm({ eventId, defaultCity, durationMinutes }: { eventId: string | undefined; defaultCity: string; durationMinutes: number }) {
  const { t } = useI18n();
  const start = useStartPresence();
  const event = useEvent(eventId ?? "");
  const atEvent = eventId !== undefined && event.data?.checked_in_at != null ? event.data : null;
  const [placeName, setPlaceName] = useState("");
  const [placeKind, setPlaceKind] = useState<PlaceKind>("bar");
  const [city, setCity] = useState(defaultCity);
  const [sharing, setSharing] = useState<{ open: boolean; audience: PresenceAudience; showPlace: boolean }>({ open: false, audience: "connections", showPlace: false });
  const valid = atEvent !== null || isPlaceValid({ placeName, city });

  return (
    <form
      className="space-y-6 rounded-3xl border bg-card p-6"
      data-testid="presence-form"
      onSubmit={(submitEvent) => {
        submitEvent.preventDefault();
        if (!valid) return;
        start.mutate({ placeName: atEvent ? atEvent.title : placeName, placeKind: atEvent ? "event" : placeKind, city: atEvent ? atEvent.city : city, eventId: atEvent ? atEvent.id : null, ...sharing });
      }}
    >
      <div>
        <h2 className="text-2xl">{t("near.start_title")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("near.start_text", { minutes: durationMinutes })}</p>
      </div>
      {atEvent ? (
        <p className="rounded-2xl bg-accent/60 px-4 py-3 text-sm" data-testid="presence-event">
          {t("near.at_event", { title: atEvent.title, city: atEvent.city })}
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {eventId !== undefined && !event.isPending && <p className="text-sm text-muted-foreground sm:col-span-2">{t("near.event_needs_checkin")}</p>}
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="presence-place">{t("near.place_label")}</Label>
            <Input id="presence-place" value={placeName} maxLength={80} autoComplete="off" onChange={(changeEvent) => setPlaceName(changeEvent.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="presence-kind">{t("near.kind_label")}</Label>
            <Select value={placeKind} onValueChange={(value) => setPlaceKind(value as PlaceKind)}>
              <SelectTrigger id="presence-kind" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PLACE_KINDS.map((kind) => (
                  <SelectItem key={kind} value={kind}>
                    {t(`near.kind.${kind}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="presence-city">{t("near.city_label")}</Label>
            <Input id="presence-city" value={city} maxLength={80} onChange={(changeEvent) => setCity(changeEvent.target.value)} />
          </div>
        </div>
      )}
      <SharingFields {...sharing} onChange={setSharing} />
      <Button type="submit" className="h-11 rounded-full px-7" disabled={!valid || start.isPending}>
        <MapPin /> {t("near.start_action")}
      </Button>
    </form>
  );
}

function ActivePresence({ presence }: { presence: Presence }) {
  const { t } = useI18n();
  const setSharing = useSetPresenceSharing();
  const stop = useStopPresence();
  const left = durationParts(minutesLeft(presence.expires_at));
  return (
    <section aria-labelledby="presence-active" className="space-y-6 rounded-3xl bg-primary p-6 text-primary-foreground sm:p-8" data-testid="presence-active">
      <div>
        <p className="text-sm uppercase tracking-[0.2em] opacity-70">{t("near.active_label")}</p>
        <h2 id="presence-active" className="mt-1 font-display text-4xl">
          {presence.place_name}
        </h2>
        <p className="mt-2 text-sm opacity-80">
          {presence.city} · {t(`near.kind.${presence.place_kind}`)}
        </p>
        <p className="mt-3 flex items-center gap-1.5 text-sm opacity-80">
          <Clock className="size-4" aria-hidden="true" /> {left.hours > 0 ? t("near.ends_in_hours", { hours: left.hours, minutes: left.minutes }) : t("near.ends_in_minutes", { minutes: left.minutes })}
        </p>
      </div>
      <div className="rounded-2xl bg-background p-5 text-foreground">
        <SharingFields open={presence.open_to_meet} audience={presence.audience} showPlace={presence.show_place} disabled={setSharing.isPending} onChange={(next) => setSharing.mutate(next)} />
        {!presence.open_to_meet && <p className="mt-4 text-sm text-muted-foreground">{t("near.private_note")}</p>}
      </div>
      <Button type="button" variant="secondary" className="rounded-full" disabled={stop.isPending} onClick={() => stop.mutate(undefined)}>
        {t("near.stop_action")}
      </Button>
    </section>
  );
}

function SafetyActions({ card }: { card: MemberCard }) {
  const { t } = useI18n();
  return (
    <>
      <ReportDialog
        targetId={card.id}
        trigger={
          <Button type="button" variant="ghost" size="icon" aria-label={`${t("member.report")}: ${card.display_name}`}>
            <Flag />
          </Button>
        }
      />
      <BlockDialog
        targetId={card.id}
        trigger={
          <Button type="button" variant="ghost" size="icon" aria-label={`${t("member.block")}: ${card.display_name}`}>
            <Ban />
          </Button>
        }
      />
    </>
  );
}

function InviteDialog({ member }: { member: NearbyMember }) {
  const { t } = useI18n();
  const send = useSendPresenceInvite();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" size="sm" className="rounded-full">
          {t("near.invite_action")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("near.invite_title", { name: member.card.display_name })}</DialogTitle>
          <DialogDescription>{t("near.invite_text")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="invite-message">{t("near.invite_message")}</Label>
          <Textarea id="invite-message" rows={3} maxLength={200} value={message} onChange={(changeEvent) => setMessage(changeEvent.target.value)} />
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
            {t("common.cancel")}
          </Button>
          <Button type="button" className="rounded-full" disabled={send.isPending} onClick={() => send.mutate({ to: member.profile_id, message }, { onSuccess: () => setOpen(false) })}>
            {t("near.invite_send")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MemberLine({ card, detail, children, nicknameOnly = false }: { nicknameOnly?: boolean; card: MemberCard; detail: string; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 py-4 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
      <MemberAvatar name={card.display_name} path={nicknameOnly ? null : card.avatar_url} className="size-12" />
      <div className="min-w-0">
        <p className="flex items-center gap-2">
          {nicknameOnly ? <span className="truncate font-medium">{card.display_name}</span> : <Link to="/members/$memberId" params={{ memberId: card.id }} className="truncate font-medium hover:underline">
            {card.display_name}
          </Link>}
          {card.is_demo && <DemoBadge />}
        </p>
        <p className="truncate text-sm text-muted-foreground">{detail}</p>
      </div>
      <div className="col-span-2 flex flex-wrap items-center gap-1 sm:col-span-1 sm:justify-end">{children}</div>
    </li>
  );
}

function InviteLine({ invite }: { invite: PresenceInvite }) {
  const { t, locale } = useI18n();
  const respond = useRespondPresenceInvite();
  const card = invite.card;
  if (!card) return null;
  const where = invite.place_name ? `${invite.place_name}, ${invite.city}` : invite.city;
  const detail = [where, invite.message, timeAgo(invite.created_at, locale)].filter(Boolean).join(" · ");
  return (
    <MemberLine card={card} detail={detail} nicknameOnly={invite.direction === "received" && !invite.place_name}>
      {invite.direction === "received" && invite.status === "pending" ? (
        <>
          <Button type="button" size="sm" className="rounded-full" disabled={respond.isPending} onClick={() => respond.mutate({ inviteId: invite.id, accept: true })}>
            {t("near.invite_accept")}
          </Button>
          <Button type="button" size="sm" variant="outline" className="rounded-full" disabled={respond.isPending} onClick={() => respond.mutate({ inviteId: invite.id, accept: false })}>
            {t("near.invite_decline")}
          </Button>
        </>
      ) : (
        <span className="rounded-full border px-2.5 py-0.5 text-xs">{t(`near.invite_status.${invite.status}`)}</span>
      )}
      <SafetyActions card={card} />
    </MemberLine>
  );
}

function NearbyPage() {
  const me = useMe();
  const { t } = useI18n();
  const search = Route.useSearch();
  const settings = useSettings();
  const presence = useMyPresence();
  const open = presence.data?.open_to_meet === true;
  const nearby = useNearbyMembers(open);
  const invites = usePresenceInvites();
  const header = <PageHeader title={t("near.title")} subtitle={t("near.subtitle")} />;

  if (me.status !== "approved") {
    return (
      <div>
        {header}
        <EmptyState icon={<Lock />} title={t("discover.locked_title")} text={t("error.NOT_APPROVED")} />
      </div>
    );
  }
  if (settings.isPending || presence.isPending) {
    return (
      <div>
        {header}
        <Skeleton className="h-72 rounded-3xl" />
      </div>
    );
  }
  if (settings.data && !settings.data.presenceEnabled) {
    return (
      <div>
        {header}
        <EmptyState icon={<MapPin />} title={t("near.off_title")} text={t("near.off_text")} />
      </div>
    );
  }

  const received = (invites.data ?? []).filter((invite) => invite.direction === "received" && invite.status !== "declined" && invite.status !== "expired");
  const sent = (invites.data ?? []).filter((invite) => invite.direction === "sent");
  const invitedIds = new Set((invites.data ?? []).filter((invite) => invite.status === "pending" || invite.status === "accepted").map((invite) => invite.other_profile_id));

  return (
    <div className="space-y-8">
      {header}
      <aside className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-2xl border border-champagne/50 bg-accent px-5 py-4" data-testid="presence-privacy">
        <ShieldCheck className="mt-0.5 size-4 text-champagne" aria-hidden="true" />
        <p className="text-sm text-muted-foreground">{t("near.privacy_note")}</p>
      </aside>

      {presence.isError ? (
        <EmptyState icon={<MapPin />} title={t("common.error")} action={<Button onClick={() => void presence.refetch()}>{t("common.retry")}</Button>} />
      ) : presence.data ? (
        <ActivePresence key={presence.data.id} presence={presence.data} />
      ) : (
        <StartForm eventId={search.event} defaultCity={me.profile.city ?? ""} durationMinutes={settings.data?.presenceDurationMinutes ?? 120} />
      )}

      {received.length > 0 && (
        <section aria-labelledby="invites-received">
          <h2 id="invites-received" className="text-2xl">
            {t("near.received_title")}
          </h2>
          <ul className="mt-3 divide-y rounded-3xl border bg-card px-5" data-testid="invites-received">
            {received.map((invite) => (
              <InviteLine key={invite.id} invite={invite} />
            ))}
          </ul>
        </section>
      )}

      {open && (
        <section aria-labelledby="nearby-title">
          <h2 id="nearby-title" className="text-2xl">
            {t("near.members_title")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("near.members_text", { limit: settings.data?.presenceDailyInviteLimit ?? 10 })}</p>
          {nearby.isPending ? (
            <Skeleton className="mt-4 h-32 rounded-3xl" />
          ) : nearby.isError ? (
            <EmptyState title={t("common.error")} action={<Button onClick={() => void nearby.refetch()}>{t("common.retry")}</Button>} />
          ) : nearby.data.length === 0 ? (
            <div className="mt-4">
              <EmptyState icon={<UsersRound />} title={t("near.members_empty_title")} text={t("near.members_empty_text")} />
            </div>
          ) : (
            <ul className="mt-3 divide-y rounded-3xl border bg-card px-5" data-testid="nearby-members">
              {nearby.data.map((member) => (
                <MemberLine key={member.profile_id} card={member.card} nicknameOnly={!member.place_name} detail={member.same_event ? t("near.same_event") : member.place_name ? `${member.place_name}, ${member.city}` : t("near.nickname_only")}>
                  {invitedIds.has(member.profile_id) ? <span className="rounded-full border px-2.5 py-0.5 text-xs">{t("near.invited")}</span> : <InviteDialog member={member} />}
                  <SafetyActions card={member.card} />
                </MemberLine>
              ))}
            </ul>
          )}
        </section>
      )}

      {sent.length > 0 && (
        <section aria-labelledby="invites-sent">
          <h2 id="invites-sent" className="text-2xl">
            {t("near.sent_title")}
          </h2>
          <ul className="mt-3 divide-y rounded-3xl border bg-card px-5">
            {sent.map((invite) => (
              <InviteLine key={invite.id} invite={invite} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
