import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { Compass, Filter, Lock, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ChipSelect, EmptyState, PageHeader } from "@/components/common/controls";
import { matchFor } from "@/components/members/match";
import { MemberTile } from "@/components/members/MemberTile";
import { SuggestedStrip } from "@/components/recommendations/Suggested";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { INTENTIONS, INTERESTS, LANGUAGES } from "@/domain/catalog";
import type { AccountType } from "@/domain/types";
import { useDiscoverCards, useMe, useSettings } from "@/hooks/use-club";
import { useMyEntitlements } from "@/hooks/use-membership";
import { useI18n } from "@/i18n";
import { activeFilterCount, applyAdvancedFilters, type AdvancedFilters } from "@/lib/discovery";
import { hasRight } from "@/lib/membership";
import { errorKey } from "@/lib/errors";
import { updatePreferences } from "@/services/me";

const ALL = "all";

/** Filters live in the address so a filtered view can be reloaded and shared. Lists are comma-separated slugs. */
interface DiscoverSearch {
  intention?: string;
  interests?: string;
  lang?: string;
  city?: string;
  min?: number;
}

function slugList(value: unknown, allowed: readonly string[]): string | undefined {
  if (typeof value !== "string") return undefined;
  const slugs = value.split(",").filter((slug) => allowed.includes(slug));
  return slugs.length > 0 ? slugs.join(",") : undefined;
}

const MIN_MATCH_STEPS = [0, 40, 60, 80] as const;

export const Route = createFileRoute("/_authenticated/_app/discover")({
  validateSearch: (search: Record<string, unknown>): DiscoverSearch => {
    const result: DiscoverSearch = {};
    const intention = search["intention"];
    if (typeof intention === "string" && (INTENTIONS as readonly string[]).includes(intention)) result.intention = intention;
    const interests = slugList(search["interests"], INTERESTS);
    if (interests) result.interests = interests;
    const lang = slugList(search["lang"], LANGUAGES);
    if (lang) result.lang = lang;
    const city = search["city"];
    if (typeof city === "string" && city.trim()) result.city = city.trim().slice(0, 60);
    const min = Number(search["min"]);
    if (Number.isFinite(min) && min > 0) result.min = Math.min(100, Math.round(min));
    return result;
  },
  head: () => ({ meta: [{ title: "Discover — TWO STRANGERS" }] }),
  component: DiscoverPage,
});

function PreferencesSheet() {
  const me = useMe();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const prefs = me.preferences;
  const [open, setOpen] = useState(false);
  const [minAge, setMinAge] = useState(prefs?.min_age ?? 18);
  const [maxAge, setMaxAge] = useState(prefs?.max_age ?? 99);
  const [types, setTypes] = useState<AccountType[]>(prefs?.account_types ?? ["individual", "couple"]);
  const [sameCountry, setSameCountry] = useState(prefs?.same_country_only ?? false);
  const [busy, setBusy] = useState(false);

  const toggleType = (type: AccountType, on: boolean) => setTypes((current) => (on ? [...new Set([...current, type])] : current.filter((x) => x !== type)));
  const save = async () => {
    setBusy(true);
    try {
      const min = Math.max(18, Math.min(minAge, maxAge));
      const max = Math.min(120, Math.max(minAge, maxAge));
      await updatePreferences(me.entityId, { min_age: min, max_age: max, account_types: types, same_country_only: sameCountry });
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["me"] }), queryClient.invalidateQueries({ queryKey: ["cards"] })]);
      toast.success(t("discover.prefs_saved"));
      setOpen(false);
    } catch (cause) {
      toast.error(t(errorKey(cause)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button type="button" variant="outline" className="rounded-full">
          <SlidersHorizontal /> {t("discover.preferences")}
        </Button>
      </SheetTrigger>
      <SheetContent className="flex flex-col gap-6 p-6">
        <SheetHeader className="p-0 text-left">
          <SheetTitle className="font-display text-3xl font-medium">{t("discover.preferences")}</SheetTitle>
          <SheetDescription>{t("discover.subtitle")}</SheetDescription>
        </SheetHeader>
        <div className="flex-1 space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="min-age">{t("discover.min_age")}</Label>
              <Input id="min-age" type="number" min={18} max={120} value={minAge} onChange={(e) => setMinAge(Number(e.target.value))} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="max-age">{t("discover.max_age")}</Label>
              <Input id="max-age" type="number" min={18} max={120} value={maxAge} onChange={(e) => setMaxAge(Number(e.target.value))} />
            </div>
          </div>
          {(
            [
              ["show-individuals", t("discover.show_individuals"), types.includes("individual"), (on: boolean) => toggleType("individual", on)],
              ["show-couples", t("discover.show_couples"), types.includes("couple"), (on: boolean) => toggleType("couple", on)],
              ["same-country", t("discover.same_country"), sameCountry, setSameCountry],
            ] as const
          ).map(([id, label, checked, onChange]) => (
            <div key={id} className="flex items-center justify-between gap-4">
              <Label htmlFor={id}>{label}</Label>
              <Switch id={id} checked={checked} onCheckedChange={onChange} />
            </div>
          ))}
        </div>
        <SheetFooter className="p-0">
          <Button type="button" className="h-11 w-full rounded-full" disabled={busy || types.length === 0} onClick={save}>
            {t("common.save")}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

function DiscoverPage() {
  const me = useMe();
  const { t, opt } = useI18n();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const approved = me.status === "approved";
  const { data: settings } = useSettings();
  const [nickname,setNickname]=useState("")
  const cards = useDiscoverCards(approved);

  const rights = useMyEntitlements();
  const canFilter = hasRight(rights.data, "discovery.advanced_filters");
  const [filtersOpen, setFiltersOpen] = useState(false);
  // Filters from the address apply only while the plan includes them.
  const filters: AdvancedFilters = canFilter
    ? { interests: search.interests?.split(",") ?? [], languages: search.lang?.split(",") ?? [], city: search.city ?? "", minMatch: search.min ?? 0 }
    : { interests: [], languages: [], city: "", minMatch: 0 };
  const setFilters = (next: AdvancedFilters) => {
    const updated: DiscoverSearch = {};
    if (search.intention) updated.intention = search.intention;
    if (next.interests.length > 0) updated.interests = next.interests.join(",");
    if (next.languages.length > 0) updated.lang = next.languages.join(",");
    if (next.city.trim()) updated.city = next.city;
    if (next.minMatch > 0) updated.min = next.minMatch;
    void navigate({ to: ".", search: updated, replace: true });
  };
  const baseLimit = settings?.discoveryBaseLimit ?? 0;
  const limited = baseLimit > 0 && rights.data !== undefined && !hasRight(rights.data, "discovery.extended");

  const ranked = applyAdvancedFilters(
    (cards.data ?? []).filter(card=>!card.is_demo&&card.display_name.toLowerCase().includes(nickname.trim().toLowerCase())).filter((card) => !search.intention || card.intentions.includes(search.intention)).map((card) => ({ card, match: matchFor(me, card, settings) })),
    filters,
  ).sort((a, b) => (b.match.percent ?? -1) - (a.match.percent ?? -1));

  return (
    <div>
      <PageHeader title={t("discover.title")} subtitle={t("discover.subtitle")} action={approved ? <PreferencesSheet /> : undefined} />
      {!approved ? (
        <EmptyState icon={<Lock />} title={t("discover.locked_title")} text={t("discover.locked_text")} />
      ) : (
        <>
          <SuggestedStrip kind="members" /><Input className="mb-4 rounded-full" type="search" value={nickname} onChange={e=>setNickname(e.target.value)} aria-label={t("club.name")} placeholder={t("club.name")}/>
          <div className="mb-6 flex flex-wrap items-center gap-3">
            <div className="w-full max-w-xs">
            <Select
              value={search.intention ?? ALL}
              onValueChange={(value) =>
                void navigate({
                  to: ".",
                  search: (previous) => {
                    const { intention: _intention, ...rest } = previous;
                    return value === ALL ? rest : { ...rest, intention: value };
                  },
                })
              }
            >
              <SelectTrigger aria-label={t("discover.all_intentions")} className="h-10 w-full rounded-full px-4">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{t("discover.all_intentions")}</SelectItem>
                {INTENTIONS.map((slug) => (
                  <SelectItem key={slug} value={slug}>
                    {opt("intentions", slug)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            </div>
            {rights.data !== undefined && (
              <Button type="button" variant="outline" className="rounded-full" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((open) => !open)}>
                {canFilter ? <Filter /> : <Lock />} {t("discover.advanced")}
                {activeFilterCount(filters) > 0 && ` (${activeFilterCount(filters)})`}
              </Button>
            )}
          </div>
          {filtersOpen &&
            (canFilter ? (
              <section aria-label={t("discover.advanced")} className="mb-6 space-y-5 rounded-3xl border bg-card p-6" data-testid="advanced-filters">
                <div className="space-y-2">
                  <p className="text-sm font-medium">{t("onb.interests_label")}</p>
                  <ChipSelect options={INTERESTS} value={filters.interests} onChange={(interests) => setFilters({ ...filters, interests })} label={(slug) => opt("interests", slug)} ariaLabel={t("onb.interests_label")} />
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-medium">{t("onb.languages")}</p>
                  <ChipSelect options={LANGUAGES} value={filters.languages} onChange={(languages) => setFilters({ ...filters, languages })} label={(slug) => opt("language", slug)} ariaLabel={t("onb.languages")} />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="filter-city">{t("discover.filter_city")}</Label>
                    <Input id="filter-city" value={filters.city} maxLength={60} onChange={(e) => setFilters({ ...filters, city: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="filter-min">{t("discover.filter_min_match")}</Label>
                    <Select value={String(filters.minMatch)} onValueChange={(value) => setFilters({ ...filters, minMatch: Number(value) })}>
                      <SelectTrigger id="filter-min" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {MIN_MATCH_STEPS.map((step) => (
                          <SelectItem key={step} value={String(step)}>
                            {step === 0 ? t("discover.filter_any") : t("discover.filter_at_least", { percent: step })}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-muted-foreground">{t("discover.filter_note")}</p>
                  <Button type="button" variant="ghost" size="sm" disabled={activeFilterCount(filters) === 0} onClick={() => setFilters({ interests: [], languages: [], city: "", minMatch: 0 })}>
                    {t("discover.filter_clear")}
                  </Button>
                </div>
              </section>
            ) : (
              <p className="mb-6 rounded-2xl border border-dashed px-5 py-4 text-sm text-muted-foreground" data-testid="advanced-filters-locked">
                {t("discover.advanced_locked")}{" "}
                <Link to="/membership" className="underline underline-offset-4 hover:text-foreground">
                  {t("nav.membership")}
                </Link>
              </p>
            ))}
          {limited && (
            <p className="mb-6 rounded-2xl bg-accent/60 px-5 py-3 text-sm text-muted-foreground" data-testid="discovery-limited">
              {t("discover.limited", { count: baseLimit })}{" "}
              <Link to="/membership" className="underline underline-offset-4 hover:text-foreground">
                {t("nav.membership")}
              </Link>
            </p>
          )}
          {cards.isPending ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="aspect-[4/6] rounded-3xl" />
              ))}
            </div>
          ) : cards.isError ? (
            <EmptyState title={t("common.error")} action={<Button onClick={() => void cards.refetch()}>{t("common.retry")}</Button>} />
          ) : ranked.length === 0 ? (
            <EmptyState icon={<Compass />} title={t("discover.empty_title")} text={t("discover.empty_text")} />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {ranked.map(({ card, match }) => (
                <MemberTile key={card.id} card={card} match={match} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
