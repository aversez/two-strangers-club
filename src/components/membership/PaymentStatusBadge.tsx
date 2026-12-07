import type { PaymentStatus } from "@/domain/membership";
import { useI18n } from "@/i18n";
import { cn } from "@/lib/utils";

const TONE: Record<PaymentStatus, string> = {
  initiated: "border-champagne/60 text-foreground",
  succeeded: "border-transparent bg-primary text-primary-foreground",
  failed: "border-destructive/50 text-destructive",
  cancelled: "border-border text-muted-foreground",
  refunded: "border-border text-muted-foreground",
};

/** The state of a payment, in words. */
export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const { t } = useI18n();
  return <span className={cn("inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap", TONE[status])}>{t(`pay.status.${status}`)}</span>;
}
