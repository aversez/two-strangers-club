import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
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
  const [email, setEmail] = useState("");
  const [vouch, setVouch] = useState(false);
  const [gift, setGift] = useState("");
  const plans = usePlans();
  const [copy, setCopy] = useState(false);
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
  });
  const revoke = useMutation({
    mutationFn: (code: string) => revokeGameInvite({ data: code }),
    retry: false,
    onSuccess: () => {
      issue.reset();
      setVouch(false);
      setCopy(false);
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
  if (issued) {
    const link =
      window.location.origin + "/auth?mode=signup#invite=" + issued.code;
    return (
      <div className="space-y-2 break-words">
        <p role="status">
          {t("game.created")} {t("ref.share")}{" "}
          {new Date(issued.until).toLocaleString(locale)}
        </p>
        <code className="block break-all select-all rounded-lg bg-muted p-2 text-xs">
          {link}
        </code>
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link + "\n" + issued.code);
                setCopy(true);
              } catch {
                setCopy(false);
              }
            }}
          >
            {t(copy ? "sc.copied" : "ref.copy")}
          </Button>
          <Button
            variant="outline"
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
      <p>{t("game.guestHelp")}</p>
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
      <label className="block">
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
      <p className="text-xs text-muted-foreground">{t("game.unpaid")}</p>
      <label className="flex items-start gap-2">
        <input
          className="mt-1"
          type="checkbox"
          checked={vouch}
          onChange={(e) => setVouch(e.target.checked)}
        />
        {t("ref.pledge")}
      </label>
      <Button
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
        {t("ref.create")}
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
}: {
  draft: Rounds;
  busy: string[];
  send: (peer: string, rounds: Rounds) => void;
  pending: boolean;
}) {
  const { t } = useI18n();
  const me = useMe();
  const members = useConnections(me.entityId);
  const [type, choose] = useState("local");
  const [peer, select] = useState("");
  const [consent, agree] = useState("");
  const [media, include] = useState("");
  const eligible = members.data?.filter(
    (m) => !m.is_demo && !busy.includes(m.id),
  );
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
    rounds.every(
      (r) => Number.isInteger(r.seconds) && r.seconds > 0 && r.seconds <= 86400,
    );
  return (
    <section className="space-y-3 rounded-2xl border border-champagne/50 bg-card p-3">
      <h3 className="font-semibold">{t("game.recipient")}</h3>
      <div className="flex flex-wrap gap-1">
        {(["local", "internal", "external"] as const).map((item) => (
          <Button
            key={item}
            size="sm"
            disabled={pending}
            aria-pressed={type === item}
            variant={item === type ? "default" : "outline"}
            onClick={() => {
              choose(item);
              agree("");
              include("");
              select("");
            }}
          >
            {t(`game.${item}`)}
          </Button>
        ))}
      </div>
      {type !== "local" && (
        <>
          {type === "internal" &&
            (members.isError ? (
              <p>{t("common.error")}</p>
            ) : eligible?.length === 0 ? (
              <Link to="/connections" className="underline">
                {t("room.connect")}
              </Link>
            ) : (
              <select
                aria-label={t("nav.connections")}
                value={peer}
                disabled={pending}
                onChange={(e) => {
                  select(e.target.value);
                  agree("");
                  include("");
                }}
                className="w-full rounded-xl border bg-background p-2"
              >
                <option value="">{t("room.peer")}</option>
                {eligible?.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.display_name}
                  </option>
                ))}
              </select>
            ))}
          <p>{t("game.data", { n: rounds.length })}</p>
          {hasLinks && (
            <label className="flex items-start gap-2">
              <input
                className="mt-1"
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
          {rounds.length === 0 ? (
            <p>{t("game.empty")}</p>
          ) : (
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                className="mt-1"
                checked={consent === signature}
                onChange={(e) => agree(e.target.checked ? signature : "")}
              />
              {t("game.confirm")}
            </label>
          )}
          {type === "internal" ? (
            <Button
              disabled={
                !ready || pending || !eligible?.some((m) => m.id === peer)
              }
              onClick={() => {
                send(peer, rounds);
                agree("");
              }}
            >
              {t("room.send")} · {rounds.length}
            </Button>
          ) : (
            <GuestForm rounds={rounds} ready={ready} />
          )}
        </>
      )}
    </section>
  );
}
