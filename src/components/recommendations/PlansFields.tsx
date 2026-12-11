import type { ReactNode } from "react";

import { ChipSelect } from "@/components/common/controls";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { INTERESTS } from "@/domain/catalog";
import { EVENT_CATEGORIES } from "@/domain/events";
import { PLAN_LIMITS, PLAN_VISIBILITY, type MemberPlans, type PlanField, type PlanVisibility } from "@/domain/recommendations";
import { useI18n } from "@/i18n";
import type { TranslationKey } from "@/i18n/en";
import { isEventCategory } from "@/lib/recommendations";

interface GroupProps {
  field: PlanField;
  title: TranslationKey;
  hint: TranslationKey;
  filled: boolean;
  visibility: PlanVisibility;
  onVisibility: (level: PlanVisibility) => void;
  onClear: () => void;
  idPrefix: string;
  children: ReactNode;
}

/** One group of plans with its own "who can see this" and "clear" controls. */
function PlanGroup({ field, title, hint, filled, visibility, onVisibility, onClear, idPrefix, children }: GroupProps) {
  const { t, opt } = useI18n();
  const selectId = `${idPrefix}-${field}-visibility`;
  return (
    <fieldset className="min-w-0 space-y-3 rounded-2xl border p-4 sm:p-5">
      <legend className="px-1 text-base font-medium">{t(title)}</legend>
      <p className="text-sm text-muted-foreground">{t(hint)}</p>
      {children}
      <div className="grid gap-3 pt-1 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div className="space-y-1.5">
          <Label htmlFor={selectId} className="text-xs text-muted-foreground">
            {t("plans.visibility_label")}
          </Label>
          <Select value={visibility} onValueChange={(level) => onVisibility(level as PlanVisibility)}>
            <SelectTrigger id={selectId} className="h-10 sm:max-w-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PLAN_VISIBILITY.map((level) => (
                <SelectItem key={level} value={level}>
                  {opt("visibility", level)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button type="button" variant="ghost" size="sm" className="justify-self-start rounded-full text-muted-foreground sm:justify-self-end" disabled={!filled} onClick={onClear}>
          {t("plans.clear_field")}
        </Button>
      </div>
    </fieldset>
  );
}

/** The optional "interests and plans" fields. Controlled; the parent decides when to save. */
export function PlansFields({ value, onChange, idPrefix }: { value: MemberPlans; onChange: (next: MemberPlans) => void; idPrefix: string }) {
  const { t, opt } = useI18n();
  const set = (changes: Partial<MemberPlans>) => onChange({ ...value, ...changes });
  const setVisibility = (field: PlanField) => (level: PlanVisibility) => set({ visibility: { ...value.visibility, [field]: level } });
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-5">
      <PlanGroup field="activities" title="plans.activities_title" hint="plans.activities_hint" filled={value.activities.length > 0} visibility={value.visibility.activities} onVisibility={setVisibility("activities")} onClear={() => set({ activities: [] })} idPrefix={idPrefix}>
        <ChipSelect options={INTERESTS} value={value.activities} onChange={(next) => set({ activities: next.slice(0, PLAN_LIMITS.activities) })} label={(slug) => opt("interests", slug)} ariaLabel={t("plans.activities_title")} />
      </PlanGroup>

      <PlanGroup
        field="event_categories"
        title="plans.kinds_title"
        hint="plans.kinds_hint"
        filled={value.eventCategories.length > 0}
        visibility={value.visibility.event_categories}
        onVisibility={setVisibility("event_categories")}
        onClear={() => set({ eventCategories: [] })}
        idPrefix={idPrefix}
      >
        <ChipSelect
          options={EVENT_CATEGORIES}
          value={value.eventCategories}
          onChange={(next) => set({ eventCategories: next.filter(isEventCategory).slice(0, PLAN_LIMITS.eventCategories) })}
          label={(slug) => opt("event_category", slug)}
          ariaLabel={t("plans.kinds_title")}
        />
      </PlanGroup>

      <PlanGroup
        field="travel"
        title="plans.travel_title"
        hint="plans.travel_hint"
        filled={value.destinations.trim() !== "" || value.periodFrom !== null || value.periodTo !== null}
        visibility={value.visibility.travel}
        onVisibility={setVisibility("travel")}
        onClear={() => set({ destinations: "", periodFrom: null, periodTo: null })}
        idPrefix={idPrefix}
      >
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-destinations`}>{t("plans.destinations_label")}</Label>
          <Input id={`${idPrefix}-destinations`} className="h-11" maxLength={PLAN_LIMITS.destinations} placeholder={t("plans.destinations_placeholder")} value={value.destinations} onChange={(event) => set({ destinations: event.target.value })} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-from`}>{t("plans.period_from")}</Label>
            <Input id={`${idPrefix}-from`} type="date" className="h-11" min={today} {...(value.periodTo ? { max: value.periodTo } : {})} value={value.periodFrom ?? ""} onChange={(event) => set({ periodFrom: event.target.value || null })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-to`}>{t("plans.period_to")}</Label>
            <Input id={`${idPrefix}-to`} type="date" className="h-11" min={value.periodFrom ?? today} value={value.periodTo ?? ""} onChange={(event) => set({ periodTo: event.target.value || null })} />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">{t("plans.period_hint")}</p>
      </PlanGroup>

      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4 rounded-2xl border p-4 sm:p-5">
        <div className="min-w-0">
          <Label htmlFor={`${idPrefix}-local`} className="text-base font-medium">
            {t("plans.local_title")}
          </Label>
          <p className="mt-1 text-sm text-muted-foreground">{t("plans.local_hint")}</p>
        </div>
        <Switch id={`${idPrefix}-local`} checked={value.openToLocalInvites} onCheckedChange={(checked) => set({ openToLocalInvites: checked })} />
      </div>
    </div>
  );
}
