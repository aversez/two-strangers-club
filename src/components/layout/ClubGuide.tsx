import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Compass } from "lucide-react";
import { useMe, useSettings } from "@/hooks/use-club";
import {
  useMyMembership,
  useMyEntitlements,
  usePlans,
} from "@/hooks/use-membership";
import { useI18n } from "@/i18n";
import { Button } from "@/components/ui/button";
import { localized, workingRights } from "@/lib/membership";
import { RoomNotice } from "@/components/events/BriefShare";
const pages = {
  profile: "/profile",
  rules: "/community",
  friends: "/connections",
  game: "/experiences",
  safety: "/profile",
  plan: "/membership",
  perks: "/membership",
  travel: "/journeys",
} as const;
type Topic = keyof typeof pages;
const all: Topic[] = [
  "profile",
  "rules",
  "friends",
  "game",
  "safety",
  "plan",
  "perks",
  "travel",
];
const changed: Topic[] = ["plan", "perks", "game", "travel"];
export function ClubGuide() {
  const { t, locale } = useI18n();
  const me = useMe(),
    mine = useMyMembership(),
    rights = useMyEntitlements(),
    plans = usePlans(),
    settings = useSettings();
  const [route, setRoute] = useState<Topic[]>([]);
  const [step, move] = useState(0);
  const id = mine.data?.plan_id;
  const key = "ts:guide:v1:" + me.userId;
  useEffect(() => {
    if (!id) return;
    try {
      const prev = localStorage.getItem(key);
      if (prev === id) return;
      setRoute(prev ? changed : all);
      move(0);
    } catch {
      setRoute(all);
      move(0);
    }
  }, [id, key]);
  function finish() {
    if (id)
      try {
        localStorage.setItem(key, id);
      } catch {
        /* private browsing */
      }
    setRoute([]);
  }
  const current = plans.data?.find((p) => p.id === id);
  const topic = route[step];
  const benefits = current ? localized(current.benefits, locale, []) : [];
  const features = current
    ? workingRights(current, {
        discoveryBaseLimit: settings.data?.discoveryBaseLimit ?? 0,
      }).filter((k) => rights.data?.includes(k))
    : [];
  return (
    <>
      <RoomNotice />
      {!topic ? (
        <button
          className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          onClick={() => {
            move(0);
            setRoute(all);
          }}
        >
          <Compass className="size-4" />
          {t("walk.guide")}
        </button>
      ) : (
        <section
          className="mb-6 space-y-3 rounded-3xl border border-champagne/40 bg-card p-5 sm:p-6"
          aria-label={t("walk.guide")}
        >
          <div className="flex items-center justify-between gap-2 text-sm">
            <span>
              {t("walk.guide")} · {step + 1}/{route.length}
            </span>
            <button className="underline" onClick={finish}>
              {t("walk.skip")}
            </button>
          </div>
          <div className="flex gap-1">
            {route.map((k, i) => (
              <div
                key={k}
                className={
                  "h-1 flex-1 rounded-full " +
                  (i <= step ? "bg-champagne" : "bg-muted")
                }
              />
            ))}
          </div>
          <div aria-live="polite" className="max-w-2xl space-y-2">
            <h2 className="font-display text-3xl">
              {t(`walk.${topic}`)}
              {topic === "plan" && mine.data ? " · " + mine.data.name : ""}
            </h2>
            <p className="text-sm leading-relaxed">{t(`walk.${topic}Text`)}</p>
            {topic === "plan" && (
              <ul className="list-inside list-disc space-y-1 text-sm">
                {benefits.slice(0, 3).map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
                {features.slice(0, 4).map((k) => (
                  <li key={k}>{t(`right.${k}`)}</li>
                ))}
              </ul>
            )}
            <Link
              className="inline-block text-sm underline underline-offset-4"
              to={pages[topic]}
              onClick={finish}
            >
              {t("walk.open")} →
            </Link>
          </div>
          <div className="flex justify-between gap-2">
            <Button
              variant="outline"
              disabled={!step}
              onClick={() => move(step - 1)}
            >
              {t("common.back")}
            </Button>
            <Button
              onClick={() =>
                step + 1 === route.length ? finish() : move(step + 1)
              }
            >
              {t(step + 1 === route.length ? "walk.done" : "walk.next")}
            </Button>
          </div>
        </section>
      )}
    </>
  );
}
