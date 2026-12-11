import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { Check, Copy, User, Users } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { DeleteAccountButton } from "@/components/account/DeleteAccountButton";
import { PlansPanel } from "@/components/recommendations/PlansPanel";
import { Wordmark } from "@/components/brand/Wordmark";
import { LanguageSwitcher } from "@/components/common/controls";
import { AboutFields, draftFromProfile, draftToUpdate, IntentionsField, PreferenceFields, StoryField, type ProfileDraft } from "@/components/members/ProfileFields";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { LegalSlug } from "@/domain/legal";
import type { CoupleRow } from "@/domain/types";
import { meQuery, useMe } from "@/hooks/use-club";
import { useI18n } from "@/i18n";
import type { TranslationKey } from "@/i18n/en";
import { errorKey } from "@/lib/errors";
import { ageOn } from "@/lib/matching";
import { cn } from "@/lib/utils";
import { completeOnboarding, createCouple, joinCouple, updateProfile } from "@/services/me";

export const Route = createFileRoute("/_authenticated/onboarding")({
  beforeLoad: ({ context }) => {
    if (context.me.onboardingCompletedAt) throw redirect({ to: "/home" });
  },
  head: () => ({ meta: [{ title: "Your application — TWO STRANGERS" }, { name: "robots", content: "noindex" }] }),
  component: OnboardingPage,
});

const TOTAL_STEPS = 6;
type CoupleMode = "new" | "join";

function ChoiceCard({ active, onClick, icon, title, text }: { active: boolean; onClick: () => void; icon: React.ReactNode; title: string; text: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn("cursor-pointer rounded-3xl border bg-card p-6 text-left transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring", active ? "border-champagne ring-1 ring-champagne" : "hover:border-champagne/60")}
    >
      <span className="flex size-10 items-center justify-center rounded-full bg-accent text-champagne [&_svg]:size-5">{icon}</span>
      <span className="mt-4 block font-display text-2xl">{title}</span>
      <span className="mt-1 block text-sm text-muted-foreground">{text}</span>
    </button>
  );
}

function OnboardingPage() {
  const me = useMe();
  const { t } = useI18n();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<TranslationKey | null>(null);
  const [draft, setDraft] = useState<ProfileDraft>(() => draftFromProfile(me.profile));
  const [accountType, setAccountType] = useState<"individual" | "couple">(me.couple ? "couple" : me.profile.account_type);
  const [couple, setCouple] = useState<CoupleRow | null>(me.couple);
  const [coupleMode, setCoupleMode] = useState<CoupleMode>("new");
  const [coupleName, setCoupleName] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState(me.privateDetails?.date_of_birth ?? "");
  const [consents, setConsents] = useState({ terms: false, privacy: false, guidelines: false });

  const patch = (changes: Partial<ProfileDraft>) => setDraft((current) => ({ ...current, ...changes }));

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (cause) {
      setError(errorKey(cause));
    } finally {
      setBusy(false);
    }
  };

  const saveAndNext = () =>
    run(async () => {
      await updateProfile(me.userId, draftToUpdate(draft));
      setStep((current) => current + 1);
    });

  const next = () => {
    if (step === 1) {
      return run(async () => {
        if (accountType === "couple" && !couple) {
          setCouple(coupleMode === "new" ? await createCouple(coupleName) : await joinCouple(inviteCode));
          return; // show the invitation code / linked confirmation before moving on
        }
        if (accountType === "individual" && me.profile.account_type !== "individual" && !couple) await updateProfile(me.userId, { account_type: "individual" });
        setStep(2);
      });
    }
    if (step === 2) {
      if (!draft.display_name.trim()) return setError("onb.name_required");
      if (!dateOfBirth) return setError("onb.dob_required");
      if (ageOn(dateOfBirth) < 18) return setError("onb.must_be_adult");
      return saveAndNext();
    }
    if (step === 3 && draft.intentions.length === 0) return setError("onb.intention_required");
    if (step < TOTAL_STEPS) return saveAndNext();
    return run(async () => {
      const status = await completeOnboarding(dateOfBirth, consents);
      await queryClient.fetchQuery({ ...meQuery, staleTime: 0 });
      toast.success(t(status === "approved" ? "onb.done_approved" : "onb.done_review"));
      await navigate({ to: "/home" });
    });
  };

  const titles: Record<number, [TranslationKey, TranslationKey]> = {
    1: ["onb.account_title", "onb.account_text"],
    2: ["onb.about_title", "onb.about_text"],
    3: ["onb.intentions_title", "onb.intentions_text"],
    4: ["onb.interests_title", "onb.interests_text"],
    5: ["onb.story_title", "onb.story_text"],
    6: ["onb.consent_title", "onb.consent_text"],
  };
  const [titleKey, textKey] = titles[step] ?? titles[1]!;
  const consentRows: { key: keyof typeof consents; label: TranslationKey; slug: LegalSlug }[] = [
    { key: "terms", label: "onb.accept_terms", slug: "terms" },
    { key: "privacy", label: "onb.accept_privacy", slug: "privacy" },
    { key: "guidelines", label: "onb.accept_guidelines", slug: "guidelines" },
  ];
  const canContinue = step === 1 ? accountType === "individual" || Boolean(couple) || (coupleMode === "new" ? coupleName.trim().length > 0 : inviteCode.trim().length > 0) : step === 6 ? consents.terms && consents.privacy && consents.guidelines : true;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="mx-auto flex w-full max-w-2xl items-center justify-between px-5 py-5">
        <Wordmark />
        <LanguageSwitcher />
      </header>
      <main className="mx-auto w-full max-w-2xl flex-1 px-5 pb-16">
        <div className="flex gap-1.5" role="progressbar" aria-valuemin={1} aria-valuemax={TOTAL_STEPS} aria-valuenow={step}>
          {Array.from({ length: TOTAL_STEPS }, (_, index) => (
            <span key={index} className={cn("h-1 flex-1 rounded-full", index < step ? "bg-champagne" : "bg-secondary")} />
          ))}
        </div>
        <p className="eyebrow mt-8">{t("onb.step", { current: step, total: TOTAL_STEPS })}</p>
        <h1 className="mt-3 text-4xl sm:text-5xl">{t(titleKey)}</h1>
        <p className="mt-3 text-muted-foreground">{t(textKey)}</p>

        <div key={step} className="rise-in mt-9">
          {step === 1 && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <ChoiceCard active={accountType === "individual"} onClick={() => !couple && setAccountType("individual")} icon={<User />} title={t("onb.individual")} text={t("onb.individual_text")} />
                <ChoiceCard active={accountType === "couple"} onClick={() => setAccountType("couple")} icon={<Users />} title={t("onb.couple")} text={t("onb.couple_text")} />
              </div>
              {accountType === "couple" && !couple && (
                <div className="space-y-4 rounded-3xl border bg-card p-6">
                  <div className="flex flex-wrap gap-2">
                    {(["new", "join"] as const).map((mode) => (
                      <Button key={mode} type="button" size="sm" variant={coupleMode === mode ? "default" : "outline"} className="rounded-full" onClick={() => setCoupleMode(mode)}>
                        {t(mode === "new" ? "onb.couple_new" : "onb.couple_join")}
                      </Button>
                    ))}
                  </div>
                  {coupleMode === "new" ? (
                    <div className="space-y-1.5">
                      <Label htmlFor="couple-name">{t("onb.couple_name")}</Label>
                      <Input id="couple-name" className="h-11" maxLength={80} value={coupleName} onChange={(e) => setCoupleName(e.target.value)} />
                      <p className="text-xs text-muted-foreground">{t("onb.couple_name_hint")}</p>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <Label htmlFor="invite-code">{t("onb.couple_code")}</Label>
                      <Input id="invite-code" className="h-11 uppercase tracking-widest" maxLength={12} value={inviteCode} onChange={(e) => setInviteCode(e.target.value)} />
                    </div>
                  )}
                </div>
              )}
              {couple && (
                <div className="rounded-3xl border border-champagne/60 bg-accent p-6">
                  {couple.status === "active" ? (
                    <p className="flex items-center gap-2 text-sm">
                      <Check className="size-4 text-champagne" /> {t("onb.couple_linked")} — {couple.display_name}
                    </p>
                  ) : (
                    <>
                      <h2 className="text-2xl">{t("onb.couple_invite_title")}</h2>
                      <p className="mt-1 text-sm text-muted-foreground">{t("onb.couple_invite_text")}</p>
                      <div className="mt-4 flex items-center gap-3">
                        <code data-testid="invite-code" className="rounded-xl bg-background px-4 py-2 font-mono text-lg tracking-[0.3em]">
                          {couple.invite_code}
                        </code>
                        <Button type="button" variant="outline" size="icon" aria-label="Copy" onClick={() => void navigator.clipboard.writeText(couple.invite_code).then(() => toast.success(couple.invite_code))}>
                          <Copy />
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
          {step === 2 && (
            <div className="space-y-5">
              <AboutFields draft={draft} onChange={patch} />
              <div className="space-y-1.5">
                <Label htmlFor="dob">{t("onb.dob")}</Label>
                <Input id="dob" type="date" className="h-11 sm:max-w-xs" value={dateOfBirth} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setDateOfBirth(e.target.value)} />
                <p className="text-xs text-muted-foreground">{t("onb.dob_hint")}</p>
              </div>
            </div>
          )}
          {step === 3 && <IntentionsField draft={draft} onChange={patch} />}
          {step === 4 && (
            <div className="space-y-8">
              <PreferenceFields draft={draft} onChange={patch} />
              <section aria-labelledby="onb-plans" className="space-y-4 border-t pt-8">
                <h2 id="onb-plans" className="text-2xl">
                  {t("plans.title")}
                </h2>
                <p className="text-sm text-muted-foreground">{t("plans.onboarding_text")}</p>
                <PlansPanel idPrefix="onb-plans" />
              </section>
            </div>
          )}
          {step === 5 && <StoryField draft={draft} onChange={patch} />}
          {step === 6 && (
            <ul className="space-y-4">
              {consentRows.map(({ key, label, slug }) => (
                <li key={key} className="flex items-start gap-3 rounded-2xl border bg-card p-4">
                  <Checkbox id={`consent-${key}`} checked={consents[key]} onCheckedChange={(value) => setConsents((current) => ({ ...current, [key]: value === true }))} className="mt-0.5" />
                  <div className="min-w-0 text-sm">
                    <Label htmlFor={`consent-${key}`} className="leading-snug">
                      {t(label)}
                    </Label>
                    <Link to="/legal/$slug" params={{ slug }} target="_blank" className="mt-1 block text-xs text-muted-foreground underline underline-offset-4">
                      {t(`legal.${slug}`)}
                    </Link>
                  </div>
                </li>
              ))}
              <li className="text-xs text-muted-foreground">{t("auth.adult_notice")}</li>
            </ul>
          )}
        </div>

        {error && (
          <p role="alert" className="mt-6 rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {t(error)}
          </p>
        )}
        <div className="mt-10 flex items-center justify-between gap-3">
          <Button type="button" variant="ghost" className="rounded-full" disabled={step === 1 || busy} onClick={() => (setError(null), setStep((current) => current - 1))}>
            {t("common.back")}
          </Button>
          <Button type="button" className="h-11 rounded-full px-8" disabled={busy || !canContinue} onClick={next}>
            {step === TOTAL_STEPS ? t("onb.finish") : step === 1 && accountType === "couple" && !couple ? t(coupleMode === "new" ? "onb.couple_create" : "onb.couple_join_btn") : t("common.continue")}
          </Button>
        </div>
        <section aria-label={t("data.delete_title")} className="mt-16 grid gap-3 border-t pt-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <p className="text-sm text-muted-foreground">{t("onb.leave_text")}</p>
          <DeleteAccountButton variant="outline" />
        </section>
      </main>
    </div>
  );
}
