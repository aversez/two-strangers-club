import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ENTITLEMENT_KEYS, PLAN_LIMIT_KEYS, type EntitlementKey, type Entitlements, type MembershipPlan, type PlanInput, type PlanLimitKey, type PlanLimits } from "@/domain/membership";
import type { AccountType } from "@/domain/types";
import { useSavePlan } from "@/hooks/use-membership";
import { LOCALE_NAMES, LOCALES, useI18n, type Locale } from "@/i18n";
import { parseBenefitLines, planGaps } from "@/lib/membership";

/** Numbers stay as the text the inputs hold; benefits are one line each. Converted on save. */
interface PlanForm {
  slug: string;
  audience: AccountType;
  rank: string;
  name: string;
  monthly: string;
  yearly: string;
  points: string;
  is_active: boolean;
  /** Empty text means "use the club-wide setting". */
  limits: Record<PlanLimitKey, string>;
  rights: Record<EntitlementKey, boolean>;
  tagline: Record<Locale, string>;
  benefits: Record<Locale, string>;
}

const formSchema = z.object({
  slug: z.string().regex(/^[a-z][a-z0-9_]{1,40}$/),
  rank: z.coerce.number().int().min(0).max(20),
  name: z.string().trim().min(2).max(40),
  monthly: z.coerce.number().min(0).max(100000),
  yearly: z.coerce.number().min(0).max(1000000),
  points: z.coerce.number().int().min(0).max(1000000),
});

function initialForm(plan: MembershipPlan | null): PlanForm {
  const perLocale = (read: (locale: Locale) => string): Record<Locale, string> => ({ en: read("en"), de: read("de"), ro: read("ro") });
  return {
    slug: plan?.slug ?? "",
    audience: plan?.audience ?? "individual",
    rank: plan ? String(plan.tier_rank) : "",
    name: plan?.name ?? "",
    monthly: plan ? String(plan.price_monthly_cents / 100) : "0",
    yearly: plan ? String(plan.price_yearly_cents / 100) : "0",
    points: plan ? String(plan.monthly_points) : "0",
    // A new plan starts as a draft; it is offered once it is complete.
    is_active: plan?.is_active ?? false,
    limits: {
      "connections.daily_request_limit": plan?.limits["connections.daily_request_limit"]?.toString() ?? "",
      "messages.daily_request_limit": plan?.limits["messages.daily_request_limit"]?.toString() ?? "",
      "ai.daily_recommendation_limit": plan?.limits["ai.daily_recommendation_limit"]?.toString() ?? "",
    },
    rights: Object.fromEntries(ENTITLEMENT_KEYS.map((key) => [key, plan?.entitlements[key] === true])) as Record<EntitlementKey, boolean>,
    tagline: perLocale((locale) => plan?.tagline[locale] ?? ""),
    benefits: perLocale((locale) => (plan?.benefits[locale] ?? []).join("\n")),
  };
}

/** Create or edit a membership plan. `plan` is null for a new one. */
export function PlanEditorDialog({ plan, onClose }: { plan: MembershipPlan | null; onClose: () => void }) {
  const { t } = useI18n();
  const [form, setForm] = useState<PlanForm>(() => initialForm(plan));
  const save = useSavePlan();
  const isBase = plan?.tier_rank === 0;
  const set = <K extends keyof PlanForm>(key: K, value: PlanForm[K]) => setForm((current) => ({ ...current, [key]: value }));
  const text = (key: "slug" | "rank" | "name" | "monthly" | "yearly" | "points") => ({
    id: `plan-${key}`,
    value: form[key],
    onChange: (changeEvent: { target: { value: string } }) => set(key, changeEvent.target.value),
  });

  const submit = () => {
    const parsed = formSchema.safeParse(form);
    if (!parsed.success || (!plan && parsed.data.rank < 1)) {
      toast.error(t("error.PLAN_INVALID"));
      return;
    }
    const limits: PlanLimits = {};
    for (const key of PLAN_LIMIT_KEYS) {
      const raw = form.limits[key].trim();
      if (raw === "") continue;
      const value = Number(raw);
      if (!Number.isInteger(value) || value < 0 || value > 1000) {
        toast.error(t("error.PLAN_INVALID"));
        return;
      }
      limits[key] = value;
    }
    const entitlements: Entitlements = {};
    for (const key of ENTITLEMENT_KEYS) if (form.rights[key]) entitlements[key] = true;
    const benefits = { en: parseBenefitLines(form.benefits.en), de: parseBenefitLines(form.benefits.de), ro: parseBenefitLines(form.benefits.ro) };
    const rank = plan?.tier_rank ?? parsed.data.rank;
    if (form.is_active && planGaps({ tier_rank: rank, price_monthly_cents: Math.round(parsed.data.monthly * 100), benefits }).length > 0) {
      toast.error(t("error.PLAN_INCOMPLETE"));
      return;
    }
    const input: PlanInput = {
      slug: parsed.data.slug,
      audience: form.audience,
      tier_rank: parsed.data.rank,
      name: parsed.data.name,
      tagline: { en: form.tagline.en.trim(), de: form.tagline.de.trim(), ro: form.tagline.ro.trim() },
      benefits,
      limits,
      entitlements,
      price_monthly_cents: Math.round(parsed.data.monthly * 100),
      price_yearly_cents: Math.round(parsed.data.yearly * 100),
      monthly_points: parsed.data.points,
      is_active: form.is_active,
    };
    save.mutate({ planId: plan?.id ?? null, plan: input }, { onSuccess: onClose });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{plan ? `${t("madm.edit_plan")}: ${plan.name}` : t("madm.new_plan")}</DialogTitle>
          <DialogDescription>{isBase ? t("madm.base_hint") : t("madm.plans_text")}</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="plan-name">{t("madm.field_name")}</Label>
            <Input {...text("name")} maxLength={40} />
          </div>
          {!plan && (
            <>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="plan-slug">{t("madm.field_slug")}</Label>
                <Input {...text("slug")} maxLength={40} autoCapitalize="none" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="plan-audience">{t("madm.field_audience")}</Label>
                <Select value={form.audience} onValueChange={(value) => set("audience", value === "couple" ? "couple" : "individual")}>
                  <SelectTrigger id="plan-audience" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="individual">{t("onb.individual")}</SelectItem>
                    <SelectItem value="couple">{t("onb.couple")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="plan-rank">{t("madm.field_rank")}</Label>
                <Input {...text("rank")} type="number" min={1} max={20} inputMode="numeric" />
              </div>
            </>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="plan-monthly">{t("madm.field_monthly")}</Label>
            <Input {...text("monthly")} type="number" min={0} step="0.01" inputMode="decimal" disabled={isBase} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="plan-yearly">{t("madm.field_yearly")}</Label>
            <Input {...text("yearly")} type="number" min={0} step="0.01" inputMode="decimal" disabled={isBase} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="plan-points">{t("madm.field_points")}</Label>
            <Input {...text("points")} type="number" min={0} inputMode="numeric" />
          </div>
          <div className="flex items-center justify-between gap-3 rounded-xl border px-4 py-3">
            <Label htmlFor="plan-active">{t("madm.field_active")}</Label>
            <Switch id="plan-active" checked={form.is_active} disabled={isBase} onCheckedChange={(checked) => set("is_active", checked)} />
          </div>
          <p className="text-xs text-muted-foreground sm:col-span-2">{t("madm.price_hint")}</p>
          {PLAN_LIMIT_KEYS.map((key) => (
            <div key={key} className="space-y-1.5">
              <Label htmlFor={`plan-limit-${key}`}>{t(`mem.limit.${key}`)}</Label>
              <Input
                id={`plan-limit-${key}`}
                type="number"
                min={0}
                max={1000}
                inputMode="numeric"
                placeholder={t("madm.limit_default")}
                value={form.limits[key]}
                onChange={(changeEvent) => set("limits", { ...form.limits, [key]: changeEvent.target.value })}
              />
            </div>
          ))}
          <p className="text-xs text-muted-foreground sm:col-span-2">{t("madm.limits_hint")}</p>
          <fieldset className="space-y-2 sm:col-span-2">
            <legend className="text-sm font-medium">{t("madm.rights_title")}</legend>
            <p className="text-xs text-muted-foreground">{t("madm.rights_hint")}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {ENTITLEMENT_KEYS.map((key) => (
                <div key={key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border px-4 py-2.5">
                  <Label htmlFor={`plan-right-${key}`} className="font-normal">
                    {t(`right.${key}`)}
                  </Label>
                  <Switch id={`plan-right-${key}`} checked={form.rights[key]} onCheckedChange={(checked) => set("rights", { ...form.rights, [key]: checked })} />
                </div>
              ))}
            </div>
          </fieldset>
        </div>

        <Tabs defaultValue="en" className="mt-2">
          <TabsList aria-label={t("madm.field_language")}>
            {LOCALES.map((locale) => (
              <TabsTrigger key={locale} value={locale}>
                {LOCALE_NAMES[locale]}
              </TabsTrigger>
            ))}
          </TabsList>
          {LOCALES.map((locale) => (
            <TabsContent key={locale} value={locale} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor={`plan-tagline-${locale}`}>{t("madm.field_tagline")}</Label>
                <Input id={`plan-tagline-${locale}`} maxLength={120} value={form.tagline[locale]} onChange={(changeEvent) => set("tagline", { ...form.tagline, [locale]: changeEvent.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`plan-benefits-${locale}`}>{t("madm.field_benefits")}</Label>
                <Textarea id={`plan-benefits-${locale}`} rows={8} value={form.benefits[locale]} onChange={(changeEvent) => set("benefits", { ...form.benefits, [locale]: changeEvent.target.value })} />
              </div>
            </TabsContent>
          ))}
        </Tabs>

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="button" className="rounded-full" disabled={save.isPending} onClick={submit}>
            {t("common.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
