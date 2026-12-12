import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { partners, broadcast } from "@/lib/partners.functions";
import { commission, services, proposal, type Broadcast } from "@/lib/partners";
import { useMe } from "@/hooks/use-club";
import { useEvents } from "@/hooks/use-events";
import { useFeed } from "@/hooks/use-social";
import { useI18n } from "@/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PostComposer } from "@/components/community/PostComposer";
import { PostCard } from "@/components/community/PostCard";

const field = "block w-full rounded-lg border bg-background p-2";
type Action = NonNullable<Parameters<typeof partners>[0]>["data"];
export function PartnerDesk({ admin = false }: { admin?: boolean }) {
  const me = useMe(),
    { t, locale } = useI18n(),
    qc = useQueryClient();
  const [kind, choose] = useState("club");
  const queryKey = ["partners", me.userId, admin];
  const list = useQuery({
    queryKey,
    queryFn: () => partners({ data: { type: admin ? "admin" : "mine" } }),
    enabled: me.status === "approved",
    refetchInterval: 60000,
  });
  const action = useMutation({
    mutationFn: (data: Action) => partners({ data }),
    onSuccess: (rows) => {
      qc.setQueryData(queryKey, rows);
      void qc.invalidateQueries({ queryKey: ["membership", "concierge"] });
    },
  });
  if (me.status !== "approved") return null;
  const money = (c: number) =>
    new Intl.NumberFormat(locale, {
      style: "currency",
      currency: "EUR",
    }).format(c / 100);
  return (
    <details className="mb-5 rounded-2xl border bg-card p-5 text-sm">
      <summary className="cursor-pointer text-lg">
        {t(admin ? "biz.desk" : "biz.title")} · {list.data?.length ?? 0}
      </summary>
      <p className="my-4 text-muted-foreground">{t("biz.hint")}</p>
      {!admin && (
        <form
          className="grid gap-3 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget,
              f = new FormData(form);
            const parsed = proposal.safeParse({
              ...Object.fromEntries(f),
              capacity: Number(f.get("capacity")),
              cents: Math.round(Number(f.get("price")) * 100),
              stars: f.get("stars") ? Number(f.get("stars")) : null,
              terms: f.has("terms"),
            });
            if (!parsed.success) {
              form.reportValidity();
              return;
            }
            action.mutate(
              { type: "submit", item: parsed.data },
              {
                onSuccess: () => {
                  form.reset();
                  choose("club");
                },
              },
            );
          }}
        >
          <label>
            {t("biz.role")}
            <select name="source" className={field}>
              {(["suggestion", "owner", "business"] as const).map((s) => (
                <option key={s} value={s}>
                  {t(`biz.${s}`)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("biz.service")}
            <select
              className={field}
              name="kind"
              value={kind}
              onChange={(e) => choose(e.target.value)}
            >
              {services.map((s) => (
                <option key={s} value={s}>
                  {t(`biz.${s}`)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("biz.name")}
            <Input name="name" required minLength={2} maxLength={85} />
          </label>
          <label>
            {t("biz.city")}
            <Input name="city" required minLength={2} maxLength={70} />
          </label>
          <label>
            {t("biz.capacity")}
            <Input
              type="number"
              min={1}
              max={100000}
              required
              name="capacity"
            />
          </label>
          {kind === "hotel" && (
            <label>
              {t("biz.hotel")}
              <select className={field} name="stars">
                {[3, 4, 5].map((x) => (
                  <option key={x} value={x}>
                    {x} ★
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            {t("biz.price")}
            <Input
              name="price"
              type="number"
              min={0}
              step="0.01"
              max={1000000}
            />
          </label>
          <label>
            {t("biz.unit")}
            <select name="unit" className={field}>
              {(["person", "night", "hour", "group"] as const).map((s) => (
                <option value={s} key={s}>
                  {t(`biz.${s}`)}
                </option>
              ))}
            </select>
          </label>
          <textarea
            name="notes"
            maxLength={400}
            className={field + " sm:col-span-2"}
            aria-label={t("biz.notes")}
            placeholder={t("biz.notes")}
          />
          <label className="sm:col-span-2">
            <input name="terms" type="checkbox" required /> {t("biz.terms")}
          </label>
          <Button disabled={action.isPending}>{t("biz.submit")}</Button>
        </form>
      )}
      {(list.isError || action.isError) && (
        <p role="alert">{t("common.error")}</p>
      )}
      {action.isSuccess && <p role="status">{t("common.saved")}</p>}
      {list.data?.map(({ id, profile, item, status, reply }) => (
        <article key={id} className="mt-4 space-y-2 break-words border-t pt-4">
          <strong>
            {item.name} · {item.city} · {t(`biz.${item.kind}`)}{" "}
            {item.stars && item.stars + " ★"}
          </strong>
          <p>
            {t(`biz.${item.source}`)} · {t("biz.capacity")} {item.capacity} ·{" "}
            {item.cents
              ? money(item.cents) + " / " + t(`biz.${item.unit}`)
              : "—"}
          </p>
          <p>{item.notes}</p>
          <p>
            {t(("concierge.status." + status) as "concierge.status.open")} ·{" "}
            {reply}
          </p>
          {admin && (
            <>
              <small>{profile}</small>
              {item.cents > 0 && <Estimate amount={item.cents} />}
              {profile !== me.entityId && (
                <form
                  className="space-y-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    action.mutate({
                      type: "review",
                      id,
                      reply: String(f.get("reply")),
                      verified: f.has("verified"),
                      status: f.has("verified")
                        ? "answered"
                        : f.has("close")
                          ? "closed"
                          : "in_progress",
                    });
                  }}
                >
                  <Input
                    name="reply"
                    required
                    minLength={2}
                    maxLength={500}
                    placeholder={t("biz.reply")}
                    aria-label={t("biz.reply")}
                  />
                  <label className="block">
                    <input type="checkbox" name="verified" /> {t("biz.review")}
                  </label>
                  <label className="block">
                    <input type="checkbox" name="close" />{" "}
                    {t("concierge.status.closed")}
                  </label>
                  <Button disabled={action.isPending}>
                    {t("biz.respond")}
                  </Button>
                </form>
              )}
            </>
          )}
        </article>
      ))}
    </details>
  );
}
function Estimate({ amount }: { amount: number }) {
  const { t } = useI18n();
  const [pct, set] = useState(10),
    v = commission(amount, Math.round(pct * 100));
  return (
    <label className="block">
      {t("biz.sim")}{" "}
      <input
        className="w-16 rounded border bg-background p-1"
        type="number"
        value={pct}
        min={0}
        max={100}
        onChange={(e) =>
          set(Math.max(0, Math.min(100, Number(e.target.value))))
        }
      />
      % · Club {(v.fee / 100).toFixed(2)} € · {t("biz.partner")}{" "}
      {(v.net / 100).toFixed(2)} €
    </label>
  );
}
export function CommunityPlanner({ admin = false }: { admin?: boolean }) {
  const { t } = useI18n(),
    me = useMe(),
    feed = useFeed(
      { communityId: null, saved: false, following: false },
      me.status === "approved",
    );
  const polls = feed.data
    ?.filter(
      (p) =>
        p.kind === "poll" &&
        !p.author_is_demo &&
        p.visibility === "members" &&
        p.body.startsWith("#ClubTravel "),
    )
    .slice(0, 6);
  if (me.status !== "approved") return null;
  return (
    <details className="mb-5 space-y-3 rounded-2xl border p-5">
      <summary className="cursor-pointer">
        {t("biz.poll")} · {polls?.length ?? 0}
      </summary>
      {admin && <Demand />}
      <PostComposer travelPoll spaces={[]} spaceLabel={(s) => s.name} />
      {polls?.map((post) => (
        <PostCard key={post.id} post={post} spaceName={null} />
      ))}
    </details>
  );
}
function Demand() {
  const { t } = useI18n(),
    events = useEvents();
  const upcoming = (events.data ?? [])
    .filter(
      (e) =>
        !e.is_demo &&
        e.status === "published" &&
        Date.parse(e.starts_at) > Date.now(),
    )
    .sort((a, b) => b.seats_taken / b.capacity - a.seats_taken / a.capacity);
  return (
    <div className="space-y-1">
      <strong>{t("biz.demand")}</strong>
      {upcoming.map((e) => (
        <p key={e.id}>
          {e.city} · {e.title} · {e.seats_taken}/{e.capacity} (
          {Math.floor((100 * e.seats_taken) / e.capacity)}%)
        </p>
      ))}
    </div>
  );
}
export function LiveRoom({ admin = false }: { admin?: boolean }) {
  const { t, locale } = useI18n(),
    me = useMe(),
    qc = useQueryClient();
  const [play, set] = useState("");
  const live = useQuery({
    queryKey: ["broadcast", me.userId, admin],
    queryFn: () => broadcast({ data: { admin } }),
    enabled: me.status === "approved",
    refetchInterval: 30000,
  });
  const update = useMutation({
    mutationFn: (save: Broadcast | null) =>
      broadcast({ data: { admin: true, save } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["broadcast"] }),
  });
  const v = live.data;
  if (!admin && !v) return null;
  return (
    <section className="space-y-3 rounded-2xl border p-5">
      {v && (
        <>
          <h2 className="text-xl">
            {v.title} · {new Date(v.start).toLocaleString(locale)}
          </h2>
          {play === v.video ? (
            <iframe
              className="aspect-video w-full rounded-xl"
              src={"https://www.youtube-nocookie.com/embed/" + v.video}
              title={v.title}
              allowFullScreen
            />
          ) : (
            <Button onClick={() => set(v.video)}>{t("biz.load")}</Button>
          )}
          <a
            className="ml-3 underline"
            href={"https://www.tiktok.com/@" + v.handle + "/live"}
            target="_blank"
            rel="noopener noreferrer"
          >
            TikTok LIVE ↗
          </a>
        </>
      )}
      {admin && (
        <details>
          <summary className="cursor-pointer">{t("biz.live")}</summary>
          <form
            className="mt-3 grid gap-3 text-sm"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              update.mutate({
                title: String(f.get("title")),
                video: String(f.get("video")),
                handle: String(f.get("handle")),
                start: new Date(String(f.get("start"))).toISOString(),
                minutes: Number(f.get("minutes")),
                rights: true,
              });
            }}
          >
            <label>
              {t("biz.name")}
              <Input required name="title" minLength={2} maxLength={90} />
            </label>
            <label>
              YouTube Live ID
              <Input required name="video" minLength={11} maxLength={11} />
            </label>
            <label>
              TikTok @<Input required name="handle" maxLength={24} />
            </label>
            <label>
              {t("live.start")}
              <Input name="start" type="datetime-local" required />
            </label>
            <label>
              {t("live.minutes")}
              <Input
                name="minutes"
                type="number"
                min={1}
                max={360}
                defaultValue={60}
                required
              />
            </label>
            <label>
              <input required type="checkbox" /> {t("biz.rights")}
            </label>
            <Button disabled={update.isPending}>{t("common.save")}</Button>
            {v && (
              <Button
                type="button"
                variant="outline"
                disabled={update.isPending}
                onClick={() => update.mutate(null)}
              >
                {t("biz.stop")}
              </Button>
            )}
            {update.isError
              ? t("common.error")
              : update.isSuccess
                ? t("common.saved")
                : null}
          </form>
        </details>
      )}
    </section>
  );
}
