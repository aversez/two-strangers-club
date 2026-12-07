import { ConciergeBell } from "lucide-react";
import { useState } from "react";

import { EmptyState } from "@/components/common/controls";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { CONCIERGE_STATUSES, type AdminConciergeRequest, type ConciergeStatus } from "@/domain/membership";
import { useAdminConciergeRequests, useAnswerConciergeRequest } from "@/hooks/use-membership";
import { useI18n } from "@/i18n";

function RequestCard({ request }: { request: AdminConciergeRequest }) {
  const { t, formatDate } = useI18n();
  const answer = useAnswerConciergeRequest();
  const [status, setStatus] = useState<ConciergeStatus>(request.status);
  const [reply, setReply] = useState(request.staff_reply ?? "");
  const changed = status !== request.status || reply.trim() !== (request.staff_reply ?? "");

  return (
    <article className="rounded-2xl border bg-card px-5 py-4" data-testid="concierge-request">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium">{request.subject}</p>
          <p className="text-sm text-muted-foreground">
            {request.member_name ?? "—"} · {formatDate(request.created_at)}
          </p>
        </div>
        <span className="rounded-full border px-2.5 py-0.5 text-xs">{t(`concierge.status.${request.status}`)}</span>
      </div>
      <p className="mt-3 whitespace-pre-line text-sm">{request.details}</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-[12rem_minmax(0,1fr)]">
        <div className="space-y-1.5">
          <Label htmlFor={`concierge-status-${request.id}`}>{t("concierge.admin_status")}</Label>
          <Select value={status} onValueChange={(value) => setStatus(value as ConciergeStatus)}>
            <SelectTrigger id={`concierge-status-${request.id}`} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CONCIERGE_STATUSES.map((value) => (
                <SelectItem key={value} value={value}>
                  {t(`concierge.status.${value}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`concierge-reply-${request.id}`}>{t("concierge.admin_reply")}</Label>
          <Textarea id={`concierge-reply-${request.id}`} rows={2} maxLength={2000} value={reply} onChange={(changeEvent) => setReply(changeEvent.target.value)} />
        </div>
      </div>
      <Button type="button" size="sm" className="mt-3 rounded-full" disabled={!changed || answer.isPending} onClick={() => answer.mutate({ id: request.id, status, reply })}>
        {t("common.save")}
      </Button>
    </article>
  );
}

/** Command Center: concierge requests from members whose plan includes them. */
export function AdminConcierge() {
  const { t } = useI18n();
  const requests = useAdminConciergeRequests(true);
  if (requests.isPending) return <Skeleton className="h-40 rounded-3xl" />;
  if (requests.isError) return <EmptyState icon={<ConciergeBell />} title={t("common.error")} />;
  if (requests.data.length === 0) return <EmptyState icon={<ConciergeBell />} title={t("concierge.admin_empty")} text={t("concierge.admin_empty_text")} />;
  return (
    <div className="space-y-3">
      {requests.data.map((request) => (
        <RequestCard key={`${request.id}:${request.updated_at}`} request={request} />
      ))}
    </div>
  );
}
