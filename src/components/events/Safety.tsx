import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { safetyDesk, raiseSOS } from "@/lib/host-tools.functions";
import { useMe } from "@/hooks/use-club";
import { useI18n } from "@/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogTrigger,
  DialogTitle,
} from "@/components/ui/dialog";

export function SOS({
  event,
  host = false,
}: {
  event?: string;
  host?: boolean;
}) {
  const { t } = useI18n();
  const [message, set] = useState("");
  const send = useMutation({
    mutationFn: (share: boolean) =>
      raiseSOS({ data: { event, host: share, message } }),
    retry: false,
  });
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" className="rounded-full border-red-500/60">
          SOS · {event ? t("club.help") : "Club"}
        </Button>
      </DialogTrigger>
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
            <Button
              variant="outline"
              onClick={() => {
                send.reset();
                set("");
              }}
            >
              {t("club.newAlert")}
            </Button>
          </>
        ) : (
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
            {host && (
              <Button
                disabled={send.isPending}
                variant="outline"
                onClick={() => send.mutate(true)}
              >
                {t("club.both")}
              </Button>
            )}
            {send.isError && <p role="alert">{t("club.failed")}</p>}
          </>
        )}
      </DialogContent>
    </Dialog>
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
          <strong>SOS · {new Date(a.at).toLocaleString(locale)}</strong>
          <p>{a.place}</p>
          <p>{a.message}</p>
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
