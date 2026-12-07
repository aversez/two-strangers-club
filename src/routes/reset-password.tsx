import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Wordmark } from "@/components/brand/Wordmark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n } from "@/i18n";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Choose a new password — TWO STRANGERS" },
      { name: "description", content: "Choose a new password for your TWO STRANGERS account." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Choose a new password — TWO STRANGERS" },
      { property: "og:description", content: "Choose a new password for your TWO STRANGERS account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [state, setState] = useState<"checking" | "ready" | "invalid">("checking");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // The recovery link signs the visitor in with a short-lived recovery session.
    const isRecovery = window.location.hash.includes("type=recovery");
    void supabase.auth.getSession().then(({ data }) => setState(data.session || isRecovery ? "ready" : "invalid"));
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (password.length < 8) return void toast.error(t("auth.password_short"));
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return void toast.error(t("auth.invalid_link"));
    toast.success(t("auth.password_updated"));
    await navigate({ to: "/home" });
  };

  return (
    <div className="flex min-h-screen flex-col items-center bg-background px-5 py-8">
      <Link to="/">
        <Wordmark />
      </Link>
      <main className="flex w-full max-w-sm flex-1 flex-col justify-center">
        <h1 className="text-4xl">{t("auth.reset_title")}</h1>
        {state === "invalid" ? (
          <>
            <p role="alert" className="mt-4 text-sm text-muted-foreground">
              {t("auth.invalid_link")}
            </p>
            <Button asChild className="mt-6 rounded-full">
              <Link to="/auth" search={{ mode: "reset" }}>
                {t("auth.reset_send")}
              </Link>
            </Button>
          </>
        ) : (
          <form onSubmit={submit} className="mt-8 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="new-password">{t("auth.new_password")}</Label>
              <Input id="new-password" type="password" autoComplete="new-password" className="h-11" value={password} onChange={(e) => setPassword(e.target.value)} />
              <p className="text-xs text-muted-foreground">{t("auth.password_hint")}</p>
            </div>
            <Button type="submit" disabled={busy || state !== "ready"} className="h-11 w-full rounded-full">
              {t("auth.update_password")}
            </Button>
          </form>
        )}
      </main>
    </div>
  );
}
