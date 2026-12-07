import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 44 28" aria-hidden="true" className={cn("h-5 w-auto text-champagne", className)} fill="none" stroke="currentColor" strokeWidth="1.6">
      <circle cx="15" cy="14" r="12" />
      <circle cx="29" cy="14" r="12" />
    </svg>
  );
}

export function Wordmark({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <BrandMark />
      {!compact && <span className="font-sans text-[0.8rem] font-semibold tracking-[0.32em] whitespace-nowrap">TWO STRANGERS</span>}
      {compact && <span className="sr-only">TWO STRANGERS</span>}
    </span>
  );
}
