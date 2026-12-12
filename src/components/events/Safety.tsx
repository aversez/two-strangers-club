import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { safetyDesk, raiseSOS } from "@/lib/host-tools.functions";
import { useMe } from "@/hooks/use-club";
import { useI18n } from "@/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

import { createContext, useContext, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getSafetyContexts } from "@/lib/host-tools.functions";
import { matchesShortcut, type SafetyContext } from "@/lib/safety";
const Safety = createContext<{
  options: SafetyContext[];
  show: (id?: string) => void;
  keyCombo: string;
  save: (key: string) => void;
}>({ options: [], show: () => {}, keyCombo: "", save: () => {} });
export function SafetyProvider({ children }: { children: ReactNode }) {
  const me = useMe(),
    cache = useQueryClient(),
    { t } = useI18n();
  const storage = "sos-shortcut:" + me.userId;
  const [keyCombo, change] = useState(""),
    [open, display] = useState(false),
    [selected, select] = useState(""),
    [message, set] = useState("");
  const [tick, update] = useState(0);
  useEffect(() => {
    try {
      change(localStorage.getItem(storage) ?? "");
    } catch {}
  }, [storage]);
  function save(value: string) {
    change(value);
    try {
      localStorage.setItem(storage, value);
    } catch {}
  }
  const q = useQuery({
    queryKey: ["sos-context", me.userId, me.entityId],
    queryFn: () => getSafetyContexts(),
    refetchInterval: 45000,
    refetchOnWindowFocus: "always",
    retry: 1,
    gcTime: 0,
  });
  useEffect(
    () =>
      cache.getQueryCache().subscribe((e) => {
        if (
          e.type === "updated" &&
          e.action.type === "invalidate" &&
          ["events", "presence", "meetings", "settings"].includes(
            String(e.query.queryKey[0]),
          )
        )
          void cache.invalidateQueries({ queryKey: ["sos-context"] });
      }),
    [cache],
  );
  const now = (q.data?.now ?? 0) + Math.max(0, Date.now() - q.dataUpdatedAt);
  const options = q.isError
    ? []
    : (q.data?.options ?? []).filter((o) => o.until > now);
  const expiry = Math.min(...options.map((o) => o.until));
  useEffect(() => {
    if (!Number.isFinite(expiry)) return;
    const timer = setTimeout(
      () => update((x) => x + 1),
      Math.min(86400000, Math.max(1, expiry - now + 1)),
    );
    return () => clearTimeout(timer);
  }, [expiry, now, tick]);
  const current = options.find((o) => o.id === selected);
  const send = useMutation({
    mutationFn: (host: boolean) =>
      raiseSOS({ data: { source: selected, host, message } }),
    retry: false,
    onError: () => void q.refetch(),
  });
  const first = options[0]?.id;
  function show(id?: string) {
    if (!send.isPending && !send.data) {
      select(id ?? first ?? "");
      set("");
      send.reset();
    }
    display(true);
  }
  useEffect(() => {
    if (!first || !keyCombo || open) return;
    function keyboard(e: KeyboardEvent) {
      if (
        !matchesShortcut(keyCombo, e) ||
        document.querySelector('[role="dialog"]')
      )
        return;
      e.preventDefault();
      show(first);
    }
    window.addEventListener("keydown", keyboard);
    return () => window.removeEventListener("keydown", keyboard);
  });
  return (
    <Safety.Provider value={{ options, show, keyCombo, save }}>
      {children}
      <Dialog open={open} onOpenChange={display}>
        <DialogContent>
          <DialogTitle>SOS</DialogTitle>
          <a
            href="tel:112"
            className="rounded-xl bg-red-700 p-3 text-center text-white"
          >
            {t("club.call")}
          </a>
          <p className="text-sm">{t("club.warn")}</p>
          {send.data ? (
            <>
              <p role="status">{t("club.logged")}</p>
              <SafetyDesk mode="member" id={send.data} />
              {first && (
                <Button
                  variant="outline"
                  onClick={() => {
                    send.reset();
                    select(first);
                    set("");
                  }}
                >
                  {t("club.newAlert")}
                </Button>
              )}
            </>
          ) : (
            <>
              {options.length > 0 && (
                <select
                  className="w-full rounded-xl border bg-background p-3"
                  aria-label={t("sos.context")}
                  disabled={send.isPending}
                  value={current?.id ?? ""}
                  onChange={(e) => {
                    select(e.target.value);
                    set("");
                  }}
                >
                  {!current && (
                    <option value="" disabled>
                      {t("sos.context")}
                    </option>
                  )}
                  {options.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.title || t(`sos.${o.kind}`)} · {o.id.slice(0, 5)}
                    </option>
                  ))}
                </select>
              )}
              {current ? (
                <>
                  <Input
                    value={message}
                    onChange={(e) => set(e.target.value)}
                    placeholder={t("club.where")}
                    aria-label={t("club.where")}
                    maxLength={250}
                  />
                  <Button
                    disabled={send.isPending}
                    onClick={() => send.mutate(false)}
                  >
                    {t("club.only")}
                  </Button>
                  {current.host && (
                    <Button
                      disabled={send.isPending}
                      variant="outline"
                      onClick={() => send.mutate(true)}
                    >
                      {t("club.both")}
                    </Button>
                  )}
                </>
              ) : (
                <p>{t("sos.inactive")}</p>
              )}
              {send.isError && <p role="alert">{t("club.failed")}</p>}
            </>
          )}
        </DialogContent>
      </Dialog>
    </Safety.Provider>
  );
}
export function SOS({ event }: { event?: string }) {
  const { options, show, keyCombo } = useContext(Safety);
  if (!options.some((o) => !event || o.id === event)) return null;
  return (
    <Button
      type="button"
      onClick={() => show(event)}
      title={keyCombo || "SOS"}
      variant="outline"
      className="min-h-11 rounded-full border-red-500/60 px-3 text-red-500"
    >
      SOS
    </Button>
  );
}
export function ShortcutSettings() {
  const { keyCombo, save } = useContext(Safety),
    { t } = useI18n();
  const [mod, , key] = keyCombo.split("+");
  return (
    <section className="space-y-3 rounded-3xl border bg-card p-5">
      <h2 className="text-xl">{t("sos.shortcut")}</h2>
      <p className="text-sm text-muted-foreground">{t("sos.hint")}</p>
      <div className="flex flex-wrap gap-2">
        <select
          aria-label={t("sos.mod")}
          className="rounded-lg border bg-background p-2"
          value={mod ?? ""}
          onChange={(e) =>
            save(
              e.target.value ? e.target.value + "+Shift+" + (key || "S") : "",
            )
          }
        >
          <option value="">{t("sos.off")}</option>
          {["Ctrl", "Alt", "Meta"].map((m) => (
            <option key={m} value={m}>
              {m} + Shift
            </option>
          ))}
        </select>
        {mod && (
          <select
            aria-label={t("sos.key")}
            className="rounded-lg border bg-background p-2"
            value={key}
            onChange={(e) => save(mod + "+Shift+" + e.target.value)}
          >
            {Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789").map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        )}
      </div>
    </section>
  );
}
export function SafetyDesk({
  mode,
  id,
}: {
  mode: "member" | "club" | "host";
  id?: string;
}) {
  const { t, opt, locale } = useI18n(),
    me = useMe();
  const query = useQuery({
    queryKey: ["safety", me.userId, mode, id],
    queryFn: () => safetyDesk({ data: { mode, id } }),
    refetchInterval: 5000,
    retry: false,
    gcTime: 0,
  });
  const topic = query.data?.topic,
    refetch = query.refetch;
  useEffect(() => {
    if (!topic) return;
    let last = 0;
    const channel = supabase
      .channel(topic)
      .on("broadcast", { event: "refresh" }, () => {
        if (Date.now() - last < 500) return;
        last = Date.now();
        void refetch();
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [topic, refetch]);
  const ack = useMutation({
    mutationFn: (ack: string) => safetyDesk({ data: { mode, id, ack } }),
    onSuccess: () => query.refetch(),
  });
  return (
    <section className="space-y-2 text-sm" aria-live="polite">
      {mode !== "member" && (
        <p className="font-semibold">SOS · {t("club.refresh")}</p>
      )}
      {(query.isError || ack.isError) && (
        <p role="alert">{t("common.error")}</p>
      )}
      {query.data?.alerts.map((a) => (
        <div
          key={a.id}
          className="space-y-2 rounded-xl border border-red-500 p-3 break-words"
        >
          <details open={mode === "member"}>
            <summary className="cursor-pointer font-semibold">
              SOS · {new Date(a.at).toLocaleString(locale)}
            </summary>
            <p>{a.place}</p>
            <p>{a.message}</p>
          </details>
          <p>
            {a.status === "open"
              ? t("club.wait")
              : a.status === "in_progress"
                ? t("club.acked")
                : t("club.finished")}
          </p>
          {a.reply && <p>{a.reply}</p>}
          {mode !== "member" && a.status === "open" && (
            <Button disabled={ack.isPending} onClick={() => ack.mutate(a.id)}>
              {t("club.ack")}
            </Button>
          )}
        </div>
      ))}
      {mode === "host" && (
        <details>
          <summary className="cursor-pointer">
            {t("club.orders")} · {query.data?.bookings.length ?? "…"}
          </summary>
          {query.data?.bookings.map((b) => (
            <div className="border-b py-2" key={b.ref}>
              #{b.ref} {b.name} · {b.seats} × {opt("booking_status", b.status)}{" "}
              {b.checked ? "✓ QR" : ""}
              <p>{new Date(b.at).toLocaleString(locale)}</p>
            </div>
          ))}
        </details>
      )}
    </section>
  );
}
