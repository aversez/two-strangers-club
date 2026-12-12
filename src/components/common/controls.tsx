import { Check, Globe, Moon, Sun } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { LOCALES, LOCALE_NAMES, useI18n } from "@/i18n";
import { cn } from "@/lib/utils";

export function ThemeToggle({ className }: { className?: string }) {
  const { t } = useI18n();
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.classList.contains("dark")), []);
  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    window.localStorage.setItem("ts-theme", next ? "dark" : "light");
  };
  return (
    <Button type="button" variant="ghost" size="icon" onClick={toggle} aria-label={t("common.theme")} className={className}>
      {dark ? <Sun /> : <Moon />}
    </Button>
  );
}

export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, setLocale, t } = useI18n();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="sm" aria-label={t("common.language")} className={cn("gap-1.5 uppercase tracking-widest", className)}>
          <Globe />
          {locale}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {LOCALES.map((code) => (
          <DropdownMenuItem key={code} onSelect={() => setLocale(code)} className="justify-between gap-6">
            {LOCALE_NAMES[code]}
            {code === locale && <Check className="size-4" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function EmptyState({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-3xl border border-dashed bg-card/50 px-6 py-14 text-center">
      {icon && <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-accent text-champagne [&_svg]:size-5">{icon}</div>}
      <h3 className="text-2xl">{title}</h3>
      {text && <p className="mt-2 max-w-sm text-sm text-muted-foreground">{text}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function DemoBadge({ className }: { className?: string }) {
  const { t } = useI18n();
  return (
    <span title={t("common.demo_hint")} className={cn("rounded-full border border-champagne/50 bg-background/80 px-2 py-0.5 text-[0.625rem] font-semibold uppercase tracking-widest text-champagne backdrop-blur-sm", className)}>
      {t("common.demo")}
    </span>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0 flex-[1_1_18rem]">
        <h1 className="font-sans text-3xl font-bold tracking-[-0.045em] sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-2 text-sm text-muted-foreground sm:text-base">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  );
}

interface ChipSelectProps {
  options: readonly string[];
  value: string[];
  onChange: (next: string[]) => void;
  label: (slug: string) => string;
  ariaLabel: string;
  single?: boolean;
}

/** Multi-select (or single-select) pill group; each pill is a toggle button. */
export function ChipSelect({ options, value, onChange, label, ariaLabel, single = false }: ChipSelectProps) {
  const toggle = (slug: string) => {
    if (single) return onChange(value.includes(slug) ? [] : [slug]);
    onChange(value.includes(slug) ? value.filter((v) => v !== slug) : [...value, slug]);
  };
  return (
    <div role="group" aria-label={ariaLabel} className="flex flex-wrap gap-2">
      {options.map((slug) => {
        const active = value.includes(slug);
        return (
          <button
            key={slug}
            type="button"
            aria-pressed={active}
            onClick={() => toggle(slug)}
            className={cn(
              "cursor-pointer rounded-full border px-3.5 py-1.5 text-sm transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
              active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:border-champagne",
            )}
          >
            {label(slug)}
          </button>
        );
      })}
    </div>
  );
}

export function Tag({ children }: { children: ReactNode }) {
  return <span className="rounded-full bg-secondary px-3 py-1 text-xs text-secondary-foreground">{children}</span>;
}
