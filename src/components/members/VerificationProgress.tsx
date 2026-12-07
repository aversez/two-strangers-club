import { Check, Circle, Clock } from "lucide-react";

import type { Me } from "@/domain/types";
import { useI18n } from "@/i18n";
import type { TranslationKey } from "@/i18n/en";
import { cn } from "@/lib/utils";

type StepState = "done" | "pending" | "review" | "unavailable";

export function VerificationProgress({ me }: { me: Me }) {
  const { t, opt } = useI18n();
  const kindState = (kind: string): StepState => {
    const row = me.verification.find((v) => v.kind === kind);
    if (row?.status === "approved" || row?.status === "not_required") return "done";
    if (row?.status === "submitted") return "review";
    // No external phone, photo or identity check is connected yet; staff can still approve a step by hand.
    return "unavailable";
  };
  const agreements = Boolean(me.privateDetails?.terms_accepted_at && me.privateDetails.privacy_accepted_at && me.privateDetails.guidelines_accepted_at);
  const steps: { label: TranslationKey; state: StepState }[] = [
    { label: "verify.email", state: me.emailConfirmed ? "done" : "pending" },
    { label: "verify.agreements", state: agreements ? "done" : "pending" },
    { label: "verify.phone", state: kindState("phone") },
    { label: "verify.photo", state: kindState("photo") },
    { label: "verify.identity", state: kindState("identity") },
    { label: "verify.approval", state: me.status === "approved" ? "done" : me.status === "under_review" ? "review" : "pending" },
  ];
  const stateLabel: Record<StepState, TranslationKey> = { done: "verify.done", pending: "verify.pending", review: "verify.in_review", unavailable: "verify.not_available" };
  const doneCount = steps.filter((s) => s.state === "done").length;

  return (
    <section aria-labelledby="verification-title" className="rounded-3xl border bg-card p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="verification-title" className="text-2xl">
          {t("verify.title")}
        </h2>
        <span className="text-sm text-muted-foreground">
          {doneCount}/{steps.length} · {opt("status", me.status)}
        </span>
      </div>
      <div className="mt-4 h-1 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={doneCount}>
        <div className="h-full bg-champagne transition-all" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
      </div>
      <ul className="mt-5 space-y-3">
        {steps.map((step) => (
          <li key={step.label} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 text-sm">
            <span className={cn("flex size-6 items-center justify-center rounded-full border [&_svg]:size-3.5", step.state === "done" && "border-champagne bg-champagne text-champagne-foreground")}>
              {step.state === "done" ? <Check /> : step.state === "review" ? <Clock /> : <Circle className="opacity-30" />}
            </span>
            <span className={cn(step.state !== "done" && "text-muted-foreground")}>{t(step.label)}</span>
            <span className="text-xs text-muted-foreground">{t(stateLabel[step.state])}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
