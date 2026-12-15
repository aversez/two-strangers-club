import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { Wordmark } from "@/components/brand/Wordmark";
import { LanguageSwitcher, ThemeToggle } from "@/components/common/controls";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

/** Public header. The account control follows the session: signed-in visitors get "Enter the club". */
export function PublicHeader({ overlay = false }: { overlay?: boolean }) {
  const { t } = useI18n();
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session)));
  }, []);

  return (
    <header className={cn("z-20 w-full", overlay ? "absolute inset-x-0 top-0 text-[oklch(0.96_0.012_85)]" : "border-b bg-background")}>
      <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-4 sm:px-8">
        <Link to="/" className="min-w-0" aria-label="TWO STRANGERS">
          <Wordmark className="max-sm:[&>span:last-child]:tracking-[0.2em]" />
        </Link>
        <nav className="flex items-center gap-1">
          <a href="/#trust" className="hidden rounded-full px-3 py-2 text-sm font-medium hover:underline md:block">{t("trust.nav")}</a>
          <LanguageSwitcher className="hover:bg-white/10 hover:text-inherit" />
          <ThemeToggle className="hover:bg-white/10 hover:text-inherit max-sm:hidden" />
          {signedIn ? (
            <Button asChild size="sm" className="ml-1 rounded-full bg-champagne px-5 text-champagne-foreground hover:bg-champagne/90">
              <Link to="/home">{t("nav.enter")}</Link>
            </Button>
          ) : (
            <Button asChild size="sm" variant="outline" className={cn("ml-1 rounded-full px-5", overlay && "border-white/40 bg-transparent text-inherit hover:bg-white/10 hover:text-inherit")}>
              <Link to="/auth">{t("nav.sign_in")}</Link>
            </Button>
          )}
        </nav>
      </div>
    </header>
  );
}

export function PublicFooter() {
  const { t } = useI18n();
  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <Wordmark />
        <nav className="flex flex-wrap gap-3" aria-label={t("landing.legal_title")}>
          <a href="/#trust" className="underline underline-offset-4">{t("trust.nav")}</a>
          <Link to="/legal/$slug" params={{slug:"impressum"}} className="underline underline-offset-4">{t("legal.impressum")}</Link>
          <Link to="/legal/$slug" params={{slug:"guidelines"}} className="underline underline-offset-4">{t("trust.legal")}</Link>
        </nav>
        <p>
          © {new Date().getFullYear()} TWO STRANGERS. {t("landing.footer_rights")} · AVERSEZ UG (haftungsbeschränkt)
        </p>
      </div>
    </footer>
  );
}
