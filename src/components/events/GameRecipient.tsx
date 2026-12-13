import {
  AtSign,
  Check,
  Copy,
  Link2,
  Share2,
  Smartphone,
  UsersRound,
  Mail,
  Send,
  ArrowLeft,
} from "lucide-react";
import { InvitationSummary } from "./InvitationSummary";
export type InviteFlow = {
  preview: boolean;
  localMediaCount?: number;
  target: (value: "local" | "internal" | "external", selected: boolean) => void;
  back: () => void;
};
import { useState, useEffect, useRef } from "react";
import { QRCodeSVG } from "qrcode.react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useMe, useConnections } from "@/hooks/use-club";
import { usePlans } from "@/hooks/use-membership";
import { createInvitation, revokeGameInvite } from "@/lib/invites.functions";
import type { Proposal } from "@/domain/room";
import { useI18n } from "@/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Rounds = Proposal["rounds"];
function GuestForm({ rounds, ready }: { rounds: Rounds; ready: boolean }) {
  const { t, locale } = useI18n();
  const cache=useQueryClient();
  const me=useMe();
  const [email, setEmail] = useState("");
  const [vouch, setVouch] = useState(false);
  const [gift, setGift] = useState("");
  const plans = usePlans();
  const [copy, setCopy] = useState(false);
  const [failed, fail] = useState(false);
  const issue = useMutation({
    mutationFn: () =>
      createInvitation({
        data: {
          email: email.trim(),
          vouch: true,
          game: { rounds, ...(gift ? { giftPlan: gift } : {}) },
        },
      }),
    retry: false,
    onSuccess:()=>void cache.invalidateQueries({queryKey:["my-invitations",me.userId]}),
  });
  const revoke = useMutation({
    mutationFn: (code: string) => revokeGameInvite({ data: code }),
    retry: false,
    onSuccess: () => {
      issue.reset();
      void cache.invalidateQueries({queryKey:["my-invitations",me.userId]});
      setVouch(false);
      setCopy(false);
      fail(false);
      setGift("");
      setEmail("");
    },
  });
  const choices = plans.data?.filter(
    (p) =>
      p.is_active &&
      p.tier_rank > 0 &&
      p.audience === "individual" &&
      p.price_monthly_cents > 0,
  );
  const issued = issue.data;
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (issued) panel.current?.scrollIntoView?.({ block: "start" });
  }, [issued]);
  if (issued) {
    const link =
      window.location.origin + "/auth?mode=signup#invite=" + issued.code;
    return (
      <div ref={panel} className="invite-ready space-y-4 break-words">
        <h3 className="flex items-center gap-2 font-sans text-xl font-bold">
          <Link2 />
          {t("ui.ready")}
        </h3>
        <p className="font-semibold [overflow-wrap:anywhere]">{email}</p>
        <p role="status">
          {t("game.created")} {t("ref.share")}{" "}
          {new Date(issued.until).toLocaleString(locale, {
            dateStyle: "medium",
            timeStyle: "short",
          })}
        </p>
        <p className="text-sm">{t("invite.notSent")}</p>
        <div className="mx-auto w-fit rounded-xl bg-white p-3"><QRCodeSVG value={link} size={180} marginSize={4}/></div>
        <code className="block break-all select-all rounded-lg bg-muted p-2 text-xs">
          {link}
        </code>
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link + "\n" + issued.code);
                setCopy(true);
                fail(false);
              } catch {
                setCopy(false);
                fail(true);
              }
            }}
          >
            {copy ? <Check /> : <Copy />}
            {t(copy ? "sc.copied" : "ref.copy")}
          </Button>
          {typeof navigator.share === "function" && (
            <Button
              variant="outline"
              onClick={() =>
                void navigator
                  .share({
                    title: t("ui.invite"),
                    text: issued.code,
                    url: link,
                  })
                  .catch((e) => {
                    if (e?.name !== "AbortError") fail(true);
                  })
              }
            >
              <Share2 />
              {t("ui.share")}
            </Button>
          )}
          {failed && <p role="alert">{t("ui.copyFail")}</p>}
          <Button
            variant="ghost"
            disabled={revoke.isPending}
            onClick={() => revoke.mutate(issued.code)}
          >
            {t("game.revoke")}
          </Button>
        </div>
        {revoke.isError && <p role="alert">{t("game.revokeFail")}</p>}
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <label className="block font-semibold">
        <span className="mb-2 flex items-center gap-2">
          <AtSign size={16} />
          {t("auth.email")}
        </span>
        <Input
          type="email"
          autoComplete="off"
          disabled={issue.isPending}
          maxLength={254}
          aria-label={t("auth.email")}
          placeholder={t("auth.email")}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setVouch(false);
          }}
        />
      </label>

      <details className="text-sm">
        <summary className="cursor-pointer font-semibold">
          {t("ui.how")}
        </summary>
        <p className="pt-1">{t("game.guestHelp")}</p>
      </details>
      <label className="block pt-2 font-semibold">
        {t("game.gift")}
        <select
          disabled={issue.isPending}
          value={gift}
          onChange={(e) => setGift(e.target.value)}
          className="mt-1 w-full rounded-xl border bg-background p-2"
        >
          <option value="">{t("game.account")}</option>
          {choices?.map((p) => (
            <option value={p.id} key={p.id}>
              {p.name} ·{" "}
              {new Intl.NumberFormat(locale, {
                style: "currency",
                currency: "EUR",
              }).format(p.price_monthly_cents / 100)}
            </option>
          ))}
        </select>
      </label>
      {gift && (
        <p className="text-sm text-muted-foreground">{t("game.unpaid")}</p>
      )}
      <label className="invite-check">
        <input
          className="mt-1"
          type="checkbox"
          checked={vouch}
          onChange={(e) => setVouch(e.target.checked)}
        />
        {t("ref.pledge")}
      </label>
      <Button
        className="invite-submit"
        disabled={
          !ready ||
          issue.isPending ||
          !vouch ||
          !/^\S+@\S+\.\S+$/.test(email.trim()) ||
          (!!gift && !choices?.some((p) => p.id === gift))
        }
        onClick={() => {
          revoke.reset();
          issue.mutate();
        }}
      >
        <Link2 />
        {t(issue.isPending ? "common.loading" : "ref.create")}
      </Button>
      {issue.isError && <p role="alert">{t("ref.failed")}</p>}
    </div>
  );
}

export function GameRecipient({
  draft,
  busy,
  send,
  pending,
  flow,
  onCloseActive,
  refreshRooms,
}: {
  flow?: InviteFlow | undefined;
  draft: Rounds;
  busy: string[];
  send: (peer: string, rounds: Rounds, name: string) => void;
  pending: boolean;
  onCloseActive?: (peer: string) => void;
  refreshRooms?: () => void;
}) {
  const { t } = useI18n();
  const me = useMe();
  const members = useConnections(me.entityId);
  const [type, choose] = useState("local");
  const [peer, select] = useState("");
  const [consent, agree] = useState("");
  const [media, include] = useState("");
  const eligible = members.data?.filter(
    (m) => !m.is_demo,
  );
  const [search, setSearch] = useState("");
  const matching = eligible?.filter((m) => m.id === peer || m.display_name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  const videos =
    draft.map((x) => x.youtube ?? (x.ph ? "ph:" + x.ph : "")).join(",") +
    peer +
    type;
  const hasLinks = draft.some((r) => r.youtube || r.ph);
  const rounds = draft
    .filter((x) => x.title.trim())
    .map(({ title, seconds, youtube, ph }) => ({
      title: title.trim(),
      seconds,
      ...(ph && media === videos ? { ph } : {}),
      ...(youtube && media === videos ? { youtube } : {}),
    }));
  const signature = JSON.stringify([type, peer, rounds]);
  const ready =
    !!rounds.length &&
    consent === signature &&
    (!hasLinks || media === videos) &&
    !flow?.localMediaCount &&
    rounds.every(
      (r) => Number.isInteger(r.seconds) && r.seconds > 0 && r.seconds <= 86400,
    );
  const selected = eligible?.find((m) => m.id === peer);
  const active = Boolean(peer && busy.includes(peer));
  const review = flow?.preview ?? false;
  const editing = !flow || !review;
  const icons = { local: Smartphone, internal: UsersRound, external: Mail };
  useEffect(() => {
    if (type === "internal" && peer && members.data && !selected && !pending)
      flow?.target("internal", false);
  }, [type, peer, members.data, selected, pending, flow]);
  return (
    <section className="space-y-3">
      {editing && (
        <>
          <h3 className="font-sans text-base font-bold">
            {t("game.recipient")}
          </h3>
          <div className="invite-choice">
            {(["local", "internal", "external"] as const).map((item) => {
              const Icon = icons[item];
              return (
                <button
                  type="button"
                  key={item}
                  disabled={pending}
                  aria-pressed={type === item}
                  onClick={() => {
                    if (item === type) return;
                    choose(item);
                    agree("");
                    include("");
                    select("");
                    setSearch("");
                    flow?.target(item, item !== "internal");
                  }}
                >
                  <Icon size={20} />
                  {t(
                    item === "external" && flow
                      ? "ui.external"
                      : `game.${item}`,
                  )}
                </button>
              );
            })}
          </div>
          {type === "internal" && (
            <div className="space-y-2 rounded-xl border p-3">
              {members.isError ? (
                <p role="alert">{t("common.error")}</p>
              ) : !members.data ? (
                <p role="status">{t("common.loading")}</p>
              ) : eligible?.length === 0 ? (
                <p role="status">{t("room.connect")}</p>
              ) : (
                <>
                  {eligible && eligible.length > 5 && (
                    <Input value={search} onChange={(e) => setSearch(e.target.value)}
                      placeholder={t("room.peer")} aria-label={t("room.peer")} />
                  )}
                  <select
                    aria-label={t("nav.connections")}
                    value={peer}
                    disabled={pending}
                    onChange={(e) => {
                      select(e.target.value);
                      agree("");
                      include("");
                      flow?.target("internal", !!e.target.value);
                    }}
                    className="min-h-11 w-full rounded-xl border bg-background p-2 text-base"
                  >
                    <option value="">{t("room.peer")}</option>
                    {matching?.map((m) => (
                      <option key={m.id} value={m.id}>{m.display_name}{busy.includes(m.id) ? ` · ${t("room.active")}` : ""}</option>
                    ))}
                  </select>
                </>
              )}
              {(members.isError || members.data) && (
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" disabled={members.isFetching || pending}
                    onClick={() => { void members.refetch(); refreshRooms?.(); }}>{t("room.retry")}</Button>
                  {(members.isError || eligible?.length === 0) && <Button type="button" variant="outline" disabled={pending} onClick={() => {
                    choose("external"); select(""); agree(""); include(""); setSearch("");
                    flow?.target("external", true);
                  }}>{t("game.external")}</Button>}
                </div>
              )}
            </div>
          )}
        </>
      )}
      {type === "internal" && active && (
        <div className="space-y-2 rounded-xl border p-3" role="status">
          <p>{t("room.activeHint")}</p>
          {onCloseActive && <Button type="button" variant="outline" disabled={pending} onClick={() => {
            if (window.confirm(t("room.closeConfirm"))) onCloseActive(peer);
          }}>{t("room.withdraw")}</Button>}
        </div>
      )}
      {type !== "local" && (!flow || review) && (
        <>
          {flow && (
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                agree("");
                flow.back();
              }}
              className="inline-flex min-h-10 cursor-pointer items-center gap-2 font-semibold"
            >
              <ArrowLeft size={17} />
              {t("ui.edit")}
            </button>
          )}
          {!!flow?.localMediaCount && <p role="alert">{t("game.localOnly")}</p>}
          {hasLinks && (
            <label className="invite-check">
              <input
                type="checkbox"
                checked={media === videos}
                onChange={(e) => {
                  include(e.target.checked ? videos : "");
                  agree("");
                }}
              />
              {t("game.video")}
            </label>
          )}
          <InvitationSummary
            name={selected?.display_name ?? ""}
            rounds={rounds}
          />
          <p className="text-sm text-muted-foreground">
            {media !== videos ? t("ui.noMedia") + " · " : ""}
            {type === "internal" ? t("ui.delivery") : t("ui.guestInfo")}
          </p>
          {!rounds.length ? (
            <p>{t("game.empty")}</p>
          ) : (
            <label className="invite-check">
              <input
                type="checkbox"
                checked={consent === signature}
                onChange={(e) => agree(e.target.checked ? signature : "")}
              />
              {t("game.confirm")}
            </label>
          )}
          {type === "internal" ? (
            <>
              {!selected && <p role="alert">{t("room.connect")}</p>}
              <Button
                className="invite-submit"
                disabled={!ready || pending || !selected || active}
                onClick={() => {
                  if (selected) send(peer, rounds, selected.display_name);
                  agree("");
                }}
              >
                <Send />
                {pending
                  ? t("common.loading")
                  : t("room.send") + " · " + rounds.length}
              </Button>
            </>
          ) : (
            <GuestForm rounds={rounds} ready={ready} />
          )}
        </>
      )}
    </section>
  );
}
