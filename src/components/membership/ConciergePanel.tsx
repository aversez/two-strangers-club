import { ConciergeBell } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useMyConciergeRequests, useSubmitConciergeRequest } from "@/hooks/use-membership";
import { useI18n } from "@/i18n";

/** Concierge requests for plans that include them: send a request, follow its status, read the team's answer. */
export function ConciergePanel({ maxOpen }: { maxOpen: number }) {
  const { t, formatDate } = useI18n();
  const requests = useMyConciergeRequests(true);
  const submit = useSubmitConciergeRequest();
  const [subject, setSubject] = useState("");
  const [details, setDetails] = useState("");
  const rows = requests.data ?? [];
  const openCount = rows.filter((row) => row.status === "open" || row.status === "in_progress").length;
  const atLimit = openCount >= maxOpen;
  const valid = subject.trim().length >= 3 && details.trim().length >= 10;

  return (
    <section aria-labelledby="concierge-title" className="mt-6 rounded-3xl border bg-card p-6" data-testid="concierge">
      <h2 id="concierge-title" className="flex items-center gap-2 text-xl">
        <ConciergeBell className="size-5 text-champagne" aria-hidden="true" /> {t("concierge.title")}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">{t("concierge.text")}</p>

      <form
        className="mt-5 space-y-4"
        onSubmit={(submitEvent) => {
          submitEvent.preventDefault();
          if (!valid || atLimit) return;
          submit.mutate(
            { subject, details },
            {
              onSuccess: () => {
                setSubject("");
                setDetails("");
              },
            },
          );
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="concierge-subject">{t("concierge.subject")}</Label>
          <Input id="concierge-subject" value={subject} maxLength={120} onChange={(changeEvent) => setSubject(changeEvent.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="concierge-details">{t("concierge.details")}</Label>
          <Textarea id="concierge-details" rows={4} value={details} maxLength={2000} onChange={(changeEvent) => setDetails(changeEvent.target.value)} />
        </div>
        {atLimit && <p className="text-sm text-muted-foreground">{t("error.CONCIERGE_LIMIT")}</p>}
        <Button type="submit" className="rounded-full" disabled={!valid || atLimit || submit.isPending}>
          {t("concierge.send")}
        </Button>
      </form>

      <h3 className="mt-8 text-sm font-medium">{t("concierge.mine")}</h3>
      {requests.isPending ? (
        <Skeleton className="mt-3 h-20 rounded-2xl" />
      ) : rows.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">{t("concierge.empty")}</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {rows.map((row) => (
            <li key={row.id} className="rounded-2xl border px-4 py-3">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                <p className="truncate font-medium">{row.subject}</p>
                <span className="rounded-full border px-2.5 py-0.5 text-xs">{t(`concierge.status.${row.status}`)}</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{formatDate(row.created_at)}</p>
              <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{row.details}</p>
              {row.staff_reply && (
                <blockquote className="mt-3 whitespace-pre-line border-l-2 border-champagne/60 pl-3 text-sm">
                  <span className="block text-xs text-muted-foreground">{t("concierge.reply")}</span>
                  {row.staff_reply}
                </blockquote>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
