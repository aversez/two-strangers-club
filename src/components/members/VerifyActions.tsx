import { useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { verifyStep, smsReady } from "@/lib/verify.functions";
import { useI18n } from "@/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Me } from "@/domain/types";

export function VerifyActions({ me }: { me: Me }) {
  const { t } = useI18n(),
    qc = useQueryClient();
  const [phone, setPhone] = useState(""),
    [code, setCode] = useState(""),
    [sent, setSent] = useState(false);
  const ready = useQuery({
    queryKey: ["sms-ready"],
    queryFn: () => smsReady(),
  });
  const show = (kind: string) =>
    !me.verification.some(
      (v) =>
        v.kind === kind &&
        ["approved", "submitted", "not_required"].includes(v.status),
    );
  const request = useMutation({
    mutationFn: (data: NonNullable<Parameters<typeof verifyStep>[0]>["data"]) =>
      verifyStep({ data }),
    onSuccess: async (result) => {
      if (result === "sent") {
        setSent(true);
        setCode("");
      }
      if (result === "ok") await qc.invalidateQueries({ queryKey: ["me"] });
    },
  });
  if (me.status !== "approved" || !me.emailConfirmed) return null;
  return (
    <div className="mt-4 space-y-3 text-sm">
      {show("phone") &&
        (ready.data ? (
          <form
            className="space-y-2 border-t pt-3"
            onSubmit={(e) => {
              e.preventDefault();
              request.mutate({
                kind: "phone",
                phone,
                ...(sent ? { code } : {}),
              });
            }}
          >
            <Input
              required
              type="tel"
              autoComplete="tel"
              placeholder="+49…"
              aria-label={t("verify.phone")}
              pattern="[+][1-9][0-9]{7,14}"
              value={phone}
              disabled={request.isPending}
              onChange={(e) => {
                setPhone(e.target.value.replace(/[\s()-]/g, ""));
                setSent(false);
                setCode("");
              }}
            />
            {sent && (
              <Input
                required
                pattern="[0-9]{4,10}"
                autoComplete="one-time-code"
                inputMode="numeric"
                placeholder={t("club.code")}
                aria-label={t("club.code")}
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            )}
            <Button disabled={request.isPending}>
              {t(sent ? "club.check" : "club.send")}
            </Button>
            {sent && (
              <Button
                type="button"
                variant="ghost"
                disabled={request.isPending}
                onClick={() => request.mutate({ kind: "phone", phone })}
              >
                {t("club.send")}
              </Button>
            )}
          </form>
        ) : (
          ready.isFetched && <p>{t("club.offline")}</p>
        ))}
      {(["photo", "identity"] as const).map(
        (kind) =>
          show(kind) && (
            <div key={kind} className="space-y-2 border-t pt-3">
              <p>{t(kind === "photo" ? "club.photoInfo" : "club.idInfo")}</p>
              <Button
                variant="outline"
                disabled={request.isPending}
                onClick={() => request.mutate({ kind })}
              >
                {t(kind === "photo" ? "club.photoBtn" : "club.idBtn")}
              </Button>
            </div>
          ),
      )}
      <p role="status">
        {request.isError
          ? t("common.error")
          : request.data
            ? t(("club." + request.data) as "club.ok")
            : ""}
      </p>
    </div>
  );
}
