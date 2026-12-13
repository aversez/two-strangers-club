import {ClubGuide} from "./ClubGuide"
import {SOS,SafetyProvider} from "@/components/events/Safety"
import {usePlanSync} from "@/hooks/use-membership"
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { Bell, BookHeart, CalendarHeart, Compass, Crown, Gem, Home, LogOut, MapPin, Menu, MessageCircle, Plane, ShieldCheck, Sparkles, Ticket, UserRound, Users, UsersRound, Wallet, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";

import { Wordmark } from "@/components/brand/Wordmark";
import { LanguageSwitcher, ThemeToggle } from "@/components/common/controls";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { UpcomingSection } from "@/domain/catalog";
import { useMe } from "@/hooks/use-club";
import { usePushDispatch } from "@/hooks/use-push";
import { useConversations, useInboxRealtime, useNotifications } from "@/hooks/use-social";
import { useI18n } from "@/i18n";
import type { TranslationKey } from "@/i18n/en";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { disablePush } from "@/services/push";

const itemClass = "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground [&_svg]:size-[1.05rem] [&.active]:bg-accent [&.active]:text-foreground";

const LIVE = [
  { to: "/home", label: "nav.home", icon: Home },
  { to: "/discover", label: "nav.discover", icon: Compass },
  { to: "/for-you", label: "nav.for_you", icon: Sparkles },
  { to: "/connections", label: "nav.connections", icon: Users },
  { to: "/community", label: "nav.community", icon: UsersRound },
  { to: "/experiences", label: "nav.experiences", icon: CalendarHeart },
  { to: "/nearby", label: "nav.nearby", icon: MapPin },
  { to: "/messages", label: "nav.messages", icon: MessageCircle },
  { to: "/notifications", label: "nav.notifications", icon: Bell },
  { to: "/membership", label: "nav.membership", icon: Crown },
  { to: "/profile", label: "nav.profile", icon: UserRound },
] as const;

/** Unread counts shown next to Messages and Notifications. */
function useUnreadCounts(): { messages: number; notifications: number } {
  const conversations = useConversations();
  const notifications = useNotifications();
  return {
    messages: (conversations.data ?? []).reduce((sum, conversation) => sum + conversation.unread_count, 0),
    notifications: (notifications.data ?? []).filter((item) => item.read_at === null).length,
  };
}

function CountBadge({ count, className }: { count: number; className?: string }) {
  if (count <= 0) return null;
  return <span className={cn("rounded-full bg-champagne px-1.5 py-0.5 text-[0.6875rem] font-bold leading-none text-champagne-foreground", className)}>{count > 99 ? "99+" : count}</span>;
}

export const CLUB_SECTIONS: { section: UpcomingSection; label: TranslationKey; icon: LucideIcon }[] = [
  { section: "journeys", label: "nav.journeys", icon: Plane },
  { section: "memories", label: "nav.memories", icon: BookHeart },
  { section: "privileges", label: "nav.privileges", icon: Gem },
  { section: "wallet", label: "nav.wallet", icon: Wallet },
];

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const me = useMe();
  const { t } = useI18n();
  const unread = useUnreadCounts();
  return (
    <nav className="flex flex-col gap-0.5">
      {LIVE.map(({ to, label, icon: Icon }) => (
        <Link key={to} to={to} className={itemClass} activeProps={{ className: "active" }} {...(onNavigate ? { onClick: onNavigate } : {})}>
          <Icon /> {t(label)}
          <CountBadge count={to === "/messages" ? unread.messages : to === "/notifications" ? unread.notifications : 0} className="ml-auto" />
        </Link>
      ))}
      <p className="mt-5 px-3 pb-1 text-[0.625rem] font-semibold uppercase tracking-[0.2em] text-muted-foreground/70">{t("club.sections")}</p>
      {CLUB_SECTIONS.map(({ section, label, icon: Icon }) => (
        <Link key={section} to={`/${section}`} className={itemClass} activeProps={{ className: "active" }} {...(onNavigate ? { onClick: onNavigate } : {})}>
          <Icon /> {t(label)}
        </Link>
      ))}
      {me.isEventManager && (
        <Link to="/events-desk" className={cn(itemClass, "mt-5")} activeProps={{ className: "active" }} {...(onNavigate ? { onClick: onNavigate } : {})}>
          <Ticket /> {t("nav.events_desk")}
        </Link>
      )}
      {(me.isStaff || me.isModerator || me.roles.includes("support_agent")) && (
        <Link to="/admin" className={cn(itemClass, !me.isEventManager && "mt-5")} activeProps={{ className: "active" }} {...(onNavigate ? { onClick: onNavigate } : {})}>
          <ShieldCheck /> {t("nav.admin")}
        </Link>
      )}
    </nav>
  );
}

function useSignOut() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    // The device must stop receiving this member's notifications before the session ends.
    await disablePush().catch(() => undefined);
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  };
}

function ShellFooter() {
  const { t } = useI18n();
  const signOut = useSignOut();
  return (
    <div className="flex items-center justify-between gap-1 border-t pt-3">
      <div className="flex items-center">
        <LanguageSwitcher />
        <ThemeToggle />
      </div>
      <Button type="button" variant="ghost" size="sm" onClick={signOut}>
        <LogOut /> {t("common.sign_out")}
      </Button>
    </div>
  );
}

const BOTTOM = [
  { to: "/home", label: "nav.home", icon: Home },
  { to: "/discover", label: "nav.discover", icon: Compass },
  { to: "/experiences", label: "nav.experiences", icon: CalendarHeart },
  { to: "/messages", label: "nav.messages", icon: MessageCircle },
  { to: "/profile", label: "nav.profile", icon: UserRound },
] as const;

function EmergencyCall() {
  const { locale } = useI18n();
  const label = { ro: "Urgență · apelează 112", de: "Notruf 112 anrufen", en: "Emergency · call 112" }[locale];
  return <a href="tel:112" aria-label={label} title={label} className="inline-flex min-h-11 items-center rounded-full border border-destructive/50 px-3 text-sm font-semibold text-foreground">112</a>;
}

export function AppShell({ children }: { children: ReactNode }) {
  const me = useMe();
  const { t } = useI18n();
  const [menuOpen, setMenuOpen] = useState(false);
  const unread = useUnreadCounts();
  usePlanSync();
  useInboxRealtime();
  usePushDispatch();
  const banner: TranslationKey | null = me.status === "approved" ? null : me.status === "rejected" ? "status.banner_rejected" : me.status === "suspended" ? "status.banner_suspended" : "status.banner_review";

  return (
    <SafetyProvider key={me.userId}><div className="club-shell min-h-screen bg-background lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
      <aside className="club-rail sticky top-0 hidden h-screen flex-col gap-8 overflow-y-auto border-r bg-sidebar px-4 py-6 lg:flex">
        <Link to="/home" className="px-3">
          <Wordmark />
        </Link>
        <div className="flex-1">
          <NavList />
        </div>
        <ShellFooter />
      </aside>

      <div className="min-w-0">
        <header className="club-bar sticky top-0 z-30 flex flex-wrap items-center justify-between border-b bg-background/90 px-4 py-2 backdrop-blur-md lg:hidden">
          <Link to="/home">
            <Wordmark />
          </Link>
          <div className="flex items-center">
            {me.isSuperAdmin&&<Link to="/admin" aria-label={t("nav.admin")} className="inline-flex min-h-12 min-w-12 items-center justify-center text-champagne"><ShieldCheck className="size-5"/></Link>}<SOS/><EmergencyCall />
            <NotificationBell />
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <Button type="button" variant="ghost" size="icon" className="min-h-12 min-w-12" aria-label={t("nav.more")}>
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="flex w-[19rem] flex-col gap-6 overflow-y-auto p-5">
              <SheetHeader className="p-0 text-left">
                <SheetTitle className="font-display text-2xl">{t("nav.more")}</SheetTitle>
                <SheetDescription className="sr-only">{t("brand.slogan")}</SheetDescription>
              </SheetHeader>
              <div className="flex-1">
                <NavList onNavigate={() => setMenuOpen(false)} />
              </div>
              <ShellFooter />
            </SheetContent>
          </Sheet>
          </div>
        </header>

        <div className="sticky top-0 z-30 hidden items-center gap-2 justify-end border-b bg-background/90 px-8 py-2 backdrop-blur-md lg:flex">
          {me.isSuperAdmin&&<Link to="/admin" aria-label={t("nav.admin")} className="p-2 text-champagne"><ShieldCheck className="size-5"/></Link>}<SOS/><EmergencyCall />
            <NotificationBell />
        </div>

        {banner && (
          <div role="status" className="border-b border-champagne/40 bg-accent px-5 py-3 text-center text-sm">
            {t(banner)}
          </div>
        )}
        <main className="mx-auto w-full max-w-6xl px-4 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-5 sm:px-8 lg:pb-16 lg:pt-9"><ClubGuide key={me.userId}/>{children}</main>
      </div>

      <nav aria-label="Primary" className="club-dock fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
        {BOTTOM.map((item) => {
          const Icon = item.icon;
          const className = "flex min-h-14 flex-col items-center justify-center gap-1 px-1 py-2 text-[0.6875rem] font-medium text-muted-foreground [&.active]:text-foreground [&_svg]:size-5 [&.active_svg]:text-champagne";
          return (
            <Link key={item.label} to={item.to} className={cn(className, "relative")} activeProps={{ className: "active" }}>
              <Icon /> {t(item.label)}
              {item.to === "/messages" && <CountBadge count={unread.messages} className="absolute right-[calc(50%-1.5rem)] top-1.5" />}
            </Link>
          );
        })}
      </nav>
    </div></SafetyProvider>
  );
}
