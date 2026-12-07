import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Compass, Lock, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { EmptyState, PageHeader } from "@/components/common/controls";
import { matchFor } from "@/components/members/match";
import { MemberTile } from "@/components/members/MemberTile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { INTENTIONS } from "@/domain/catalog";
import type { AccountType } from "@/domain/types";
import { useDiscoverCards, useMe, useSettings } from "@/hooks/use-club";
import { useI18n } from "@/i18n";
import { errorKey } from "@/lib/errors";
import { updatePreferences } from "@/services/me";

const ALL = "all";

export const Route = createFileRoute("/_authenticated/_app/discover")({
  validateSearch: (search: Record<string, unknown>): { intention?: string } => {
    const intention = search["intention"];
    return typeof intention === "string" && (INTENTIONS as readonly string[]).includes(intention) ? { intention } : {};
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
  const cards = useDiscoverCards(approved);

  const ranked = (cards.data ?? [])
    .filter((card) => !search.intention || card.intentions.includes(search.intention))
    .map((card) => ({ card, match: matchFor(me, card, settings) }))
    .sort((a, b) => (b.match.percent ?? -1) - (a.match.percent ?? -1));

  return (
    <div>
      <PageHeader title={t("discover.title")} subtitle={t("discover.subtitle")} action={approved ? <PreferencesSheet /> : undefined} />
      {!approved ? (
        <EmptyState icon={<Lock />} title={t("discover.locked_title")} text={t("discover.locked_text")} />
      ) : (
        <>
          <div className="mb-6 max-w-xs">
            <Select value={search.intention ?? ALL} onValueChange={(value) => void navigate({ to: ".", search: value === ALL ? {} : { intention: value } })}>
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
