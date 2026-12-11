import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n";
import { unwrap } from "@/lib/errors";

export function ReportHostedEvent({ id }: { id: string }) {
  const { t } = useI18n();
  const report = useMutation({
    mutationFn: async (details: string) =>
      unwrap(
        await supabase.rpc("report_event", {
          _event_id: id,
          _reason: "other",
          _details: details,
        }),
      ),
  });
  return (
    <details className="mt-4">
      <summary>{t("community.report_title")}</summary>
      {report.isSuccess ? (
        <p role="status">{t("common.saved")}</p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            report.mutate(String(new FormData(e.currentTarget).get("reason")));
          }}
        >
          <label>
            {t("member.report_reason")}
            <textarea
              required
              name="reason"
              maxLength={2000}
              className="block w-full rounded border p-2"
            />
          </label>
          <Button disabled={report.isPending}>{t("concierge.send")}</Button>
          {report.error && <p role="alert">{t("common.error")}</p>}
        </form>
      )}
    </details>
  );
}
