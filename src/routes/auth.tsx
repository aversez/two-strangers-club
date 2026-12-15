import {preflightInvitation} from "@/lib/invites.functions"
import { TicketScanner } from "@/components/events/TicketScanner";
import { parseInviteCode } from "@/domain/invite-code";
import { zodResolver } from "@hookform/resolvers/zod";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { MailCheck } from "lucide-react";
import { useEffect,useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Wordmark } from "@/components/brand/Wordmark";
import { LanguageSwitcher } from "@/components/common/controls";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import heroImage from "@/assets/hero.jpg";
import { useI18n } from "@/i18n";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";

type AuthMode = "signin" | "signup" | "reset";

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): { mode?: AuthMode } => {
    const mode = search["mode"];
    return mode === "signup" || mode === "reset" || mode === "signin" ? { mode } : {};
  },
  // Not a gate: only sends already signed-in members onward. Runs in the browser, where the session lives.
  beforeLoad: async () => {
    if (typeof window === "undefined") return;
    const { data } = await supabase.auth.getSession();
    if (data.session) throw redirect({ to: "/home" });
  },
  head: () => ({
    meta: [
      { title: "Sign in or apply — TWO STRANGERS" },
      { name: "description", content: "Sign in to TWO STRANGERS or apply for membership. A private club for verified adults." },
      { property: "og:title", content: "Sign in or apply — TWO STRANGERS" },
      { property: "og:description", content: "Sign in to TWO STRANGERS or apply for membership." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const credentialsSchema = z.object({ email: z.string().trim().email(), password: z.string().min(8).max(72) });
const emailSchema = z.object({ email: z.string().trim().email(), password: z.string().optional() });
type Credentials = { email: string; password?: string | undefined };

function GoogleLogo() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" className="!size-[18px]">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

function AuthPage() {
  const { t } = useI18n();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const mode: AuthMode = search.mode ?? "signin";
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code,setCode]=useState("")
  useEffect(()=>{
    const invite=window.location.hash.match(/^#invite=([a-f0-9]{32})$/)?.[1];
    if(mode==="signup"&&invite){
      setCode(invite);
      window.history.replaceState(window.history.state,"",location.pathname+location.search);
    }
  },[mode]);
  const [resetSent, setResetSent] = useState(false);
  const form = useForm<Credentials>({ resolver: zodResolver(mode === "reset" ? emailSchema : credentialsSchema), defaultValues: { email: "", password: "" } });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async ({ email, password }) => {
    if (mode === "reset") {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
      if (error) return void toast.error(t("common.error"));
      setResetSent(true);
      return;
    }
    if (mode === "signup") {
      if(!await preflightInvitation({data:{email,code:parseInviteCode(code,window.location.origin)??code}}).catch(()=>false))return void toast.error(t("ref.invalid"))
      const { data, error } = await supabase.auth.signUp({ email, password: password ?? "", options: { emailRedirectTo: `${window.location.origin}/auth` } });
      if (error) return void toast.error(error.message);
      try {sessionStorage.setItem("ts-member-invite",parseInviteCode(code,window.location.origin)??code.trim())} catch { /* The original code still works manually. */ }
      if (data.session) return void navigate({ to: "/home" });
      setSentTo(email);
      return;
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password: password ?? "" });
    if (error) return void toast.error(t("auth.invalid_credentials"));
    await navigate({ to: "/home" });
  });

  const signInWithGoogle = async () => {
    const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: `${window.location.origin}/auth` });
    if (result.error) return void toast.error(t("common.error"));
    if (result.redirected) return;
    await navigate({ to: "/home" });
  };

  const title = mode === "signup" ? t("auth.title_signup") : mode === "reset" ? t("auth.reset_title") : t("auth.title_signin");
  const subtitle = mode === "signup" ? t("auth.subtitle_signup") : mode === "reset" ? t("auth.reset_text") : t("auth.subtitle_signin");

  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-2">
      <aside className="relative isolate hidden flex-col justify-between p-12 text-[oklch(0.96_0.012_85)] lg:flex">
        <img src={heroImage} alt="" width={1792} height={1008} className="absolute inset-0 -z-20 size-full object-cover" />
        <div className="absolute inset-0 -z-10 bg-[oklch(0.14_0.006_60/0.6)]" />
        <Link to="/">
          <Wordmark />
        </Link>
        <p className="max-w-sm font-display text-4xl leading-tight">{t("brand.slogan")}</p>
      </aside>
      <main className="flex flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Link to="/" className="lg:invisible">
            <Wordmark />
          </Link>
          <LanguageSwitcher />
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          {sentTo ? (
            <div className="text-center">
              <MailCheck className="mx-auto size-8 text-champagne" aria-hidden="true" />
              <h1 className="mt-5 text-4xl">{t("auth.check_email_title")}</h1>
              <p className="mt-3 text-sm text-muted-foreground">{t("auth.check_email_text", { email: sentTo })}</p>
              <Button asChild variant="outline" className="mt-8 rounded-full">
                <Link to="/auth">{t("auth.submit_signin")}</Link>
              </Button>
            </div>
          ) : (
            <>
              <h1 className="text-4xl sm:text-5xl">{title}</h1>
              <p className="mt-3 text-sm text-muted-foreground">{subtitle}</p>
              {mode === "signin" && (
                <>
                  <Button
                    type="button"
                    onClick={signInWithGoogle}
                    className="mt-8 h-11 w-full gap-2.5 rounded-full border border-[#747775] bg-[#FFFFFF] px-3 text-sm font-medium text-[#1F1F1F] shadow-none hover:bg-[#F2F2F2] dark:border-[#8E918F] dark:bg-[#131314] dark:text-[#E3E3E3] dark:hover:bg-[#1f1f20]"
                  >
                    <GoogleLogo />
                    {t("auth.google")}
                  </Button>
                  <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-widest text-muted-foreground">
                    <span className="h-px flex-1 bg-border" />
                    {t("auth.or")}
                    <span className="h-px flex-1 bg-border" />
                  </div>
                </>
              )}
              {resetSent ? (
                <p role="status" className="mt-8 rounded-2xl bg-accent p-4 text-sm">
                  {t("auth.reset_sent")}
                </p>
              ) : (
                <form onSubmit={onSubmit} noValidate className={mode === "reset" ? "mt-8 space-y-4" : "space-y-4"}>
                  <div className="space-y-1.5">
                    {mode==="signup"&&<><Label htmlFor="invite-code">{t("ref.code")}</Label><Input autoComplete="off" id="invite-code" value={code} onChange={e=>setCode(e.target.value)}/><TicketScanner kind="invite" onTicket={setCode}/></>}<Label htmlFor="email">{t("auth.email")}</Label>
                    <Input id="email" type="email" autoComplete="email" className="h-11" aria-invalid={Boolean(errors.email)} {...form.register("email")} />
                    {errors.email && <p className="text-xs text-destructive">{t("auth.email_invalid")}</p>}
                  </div>
                  {mode !== "reset" && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="password">{t("auth.password")}</Label>
                        {mode === "signin" && (
                          <Link to="/auth" search={{ mode: "reset" }} className="text-xs text-muted-foreground underline-offset-4 hover:underline">
                            {t("auth.forgot")}
                          </Link>
                        )}
                      </div>
                      <Input id="password" type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} className="h-11" aria-invalid={Boolean(errors.password)} {...form.register("password")} />
                      {errors.password ? <p className="text-xs text-destructive">{t("auth.password_short")}</p> : mode === "signup" && <p className="text-xs text-muted-foreground">{t("auth.password_hint")}</p>}
                    </div>
                  )}
                  <Button type="submit" disabled={isSubmitting} className="h-11 w-full rounded-full">
                    {mode === "signup" ? t("auth.submit_signup") : mode === "reset" ? t("auth.reset_send") : t("auth.submit_signin")}
                  </Button>
                </form>
              )}
              <div className="mt-6 text-center text-sm">
                {mode === "signin" ? (
                  <Link to="/auth" search={{ mode: "signup" }} className="underline-offset-4 hover:underline">
                    {t("auth.switch_to_signup")}
                  </Link>
                ) : (
                  <Link to="/auth" className="underline-offset-4 hover:underline">
                    {t("auth.switch_to_signin")}
                  </Link>
                )}
              </div>
              <p className="mt-8 text-center text-xs text-muted-foreground">
                {t("auth.adult_notice")} {t("auth.more_methods")}
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
