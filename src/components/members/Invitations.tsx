import { useEffect, useState, type ReactNode } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useI18n } from "@/i18n";
import { useMe } from "@/hooks/use-club";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { admission, createInvitation } from "@/lib/invites.functions";
import { supabase } from "@/integrations/supabase/client";

export function Invitations() {
  const { t, locale } = useI18n();
  const [email, set] = useState(""),
    [vouch, accept] = useState(false);
  const issue = useMutation({
    mutationFn: () => createInvitation({ data: { email, vouch: true } }),
    onSuccess: () => {
      set("");
      accept(false);
    },
  });
  return (
    <details className="rounded-3xl border bg-card p-5">
      <summary className="cursor-pointer font-medium">
        {t("ref.invite")}
      </summary>
      <form
        className="mt-4 space-y-3 text-sm"
        onSubmit={(e) => {
          e.preventDefault();
          if (vouch) issue.mutate();
        }}
      >
        <Input
          required
          type="email"
          placeholder={t("auth.email")}
          aria-label={t("auth.email")}
          value={email}
          onChange={(e) => {
            set(e.target.value);
            issue.reset();
          }}
          disabled={issue.isPending}
        />
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            required
            checked={vouch}
            onChange={(e) => accept(e.target.checked)}
          />
          {t("ref.pledge")}
        </label>
        <Button disabled={!vouch || issue.isPending}>{t("ref.create")}</Button>
        {issue.isError && <p role="alert">{t("ref.failed")}</p>}
        {issue.data && (
          <div role="status">
            <p>
              {t("ref.share")}{" "}
              {new Date(issue.data.until).toLocaleString(locale)}
            </p>
            <code className="block break-all select-all rounded-xl bg-muted p-3">
              {issue.data.code}
            </code>
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                navigator.clipboard.writeText(
                  window.location.origin +
                    "/auth?mode=signup\n" +
                    issue.data.code,
                )
              }
            >
              {t("ref.copy")}
            </Button>
          </div>
        )}
      </form>
    </details>
  );
}
export function AdmissionGate({ children }: { children: ReactNode }) {
  const me = useMe(),
    { t } = useI18n();
  const [code, set] = useState("");
  useEffect(() => {
    try {
      set(sessionStorage.getItem("ts-member-invite") ?? "");
    } catch {
      /* Enter manually. */
    }
  }, []);
  const check = useQuery({
    queryKey: ["admission", me.userId],
    queryFn: () => admission({ data: {} }),
    staleTime: 60000,
    retry: 1,
    enabled: !me.isStaff,
  });
  const claim = useMutation({
    mutationFn: () => admission({ data: { code } }),
    onSuccess: (ok) => {
      if (ok) {
        try {
          sessionStorage.removeItem("ts-member-invite");
        } catch {
          /* Storage unavailable. */
        }
        void check.refetch();
      }
    },
  });
  if (me.isStaff || check.data) return <>{children}</>;
  if (check.isPending) return <p className="p-6">…</p>;
  return (
    <main className="mx-auto max-w-md space-y-4 p-6">
      <h1 className="text-3xl">{t("ref.title")}</h1>
      <p>{t("ref.intro")}</p>
      <Input
        placeholder={t("ref.code")}
        aria-label={t("ref.code")}
        value={code}
        onChange={(e) => set(e.target.value)}
      />
      <Button
        disabled={claim.isPending || !code.trim()}
        onClick={() => claim.mutate()}
      >
        {t("ref.use")}
      </Button>
      {(claim.isError || claim.data === false) && (
        <p role="alert">{t("ref.invalid")}</p>
      )}
      {check.isError && (
        <Button onClick={() => check.refetch()}>{t("common.retry")}</Button>
      )}
      <Button
        variant="outline"
        onClick={async () => {
          await supabase.auth.signOut();
          location.assign("/auth");
        }}
      >
        {t("ref.exit")}
      </Button>
    </main>
  );
}
