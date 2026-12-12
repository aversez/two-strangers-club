import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMe, useErrorToast } from "@/hooks/use-club";
import { useI18n } from "@/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getIncidentRecord } from "@/lib/meetings.functions";
import { deliverFile } from "@/services/account";
import { fetchReviewRewards, updateSetting } from "@/services/platform";

export function MeetingControls() {
  const me = useMe(),
    { t } = useI18n(),
    cache = useQueryClient();
  const onError = useErrorToast();
  const current = useQuery({
    queryKey: ["admin", "meeting-rewards"],
    queryFn: fetchReviewRewards,
  });
  const save = useMutation({
    mutationFn: async (values: { written: number; video: number }) => {
      if (values.video <= values.written) throw new Error("MEETING_REWARDS");
      return updateSetting("meetings.rewards", values);
    },
    onError,
    onSuccess: () =>
      Promise.all([
        cache.invalidateQueries({ queryKey: ["admin", "meeting-rewards"] }),
        cache.invalidateQueries({ queryKey: ["meetings"] }),
      ]),
  });
  const lookup = useMutation({
    mutationFn: (data: { id: string; caseNumber: string }) =>
      getIncidentRecord({ data }),
    gcTime: 0,
    onError,
  });
  return (
    <section className="space-y-4 rounded-2xl border p-5">
      <h3 className="text-xl">{t("meet.history")}</h3>
      {current.data && (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const values = new FormData(e.currentTarget);
            save.mutate({
              written: Number(values.get("written")),
              video: Number(values.get("video")),
            });
          }}
        >
          {(["written", "video"] as const).map((mode) => (
            <label key={mode}>
              {t(mode === "video" ? "meet.videoPoints" : "meet.textPoints")}
              <Input
                type="number"
                name={mode}
                required
                min={1}
                max={10000}
                defaultValue={current.data[mode]}
              />
            </label>
          ))}
          <Button disabled={save.isPending}>{t("common.save")}</Button>
          {save.isSuccess && <span role="status">{t("common.saved")}</span>}
        </form>
      )}
      {current.error && <p role="alert">{t("common.error")}</p>}
      {me.isSuperAdmin && (
        <details
          onToggle={(e) => {
            if (!e.currentTarget.open) lookup.reset();
          }}
        >
          <summary className="cursor-pointer">{t("meet.case")}</summary>
          <p className="my-3 text-sm text-muted-foreground">
            {t("meet.audit")}
          </p>
          <form
            className="grid gap-3"
            onChange={() => lookup.reset()}
            onSubmit={(e) => {
              e.preventDefault();
              const fields = new FormData(e.currentTarget);
              lookup.mutate({
                id: String(fields.get("id")).trim(),
                caseNumber: String(fields.get("caseNumber")).trim(),
              });
            }}
          >
            <label>
              {t("meet.reference")}
              <Input required name="id" pattern="[a-f0-9]{32}" />
            </label>
            <label>
              {t("meet.caseNumber")}
              <Input required name="caseNumber" minLength={5} maxLength={100} />
            </label>
            <Button variant="outline" disabled={lookup.isPending}>
              {t("meet.lookup")}
            </Button>
          </form>
          {lookup.data && (
            <Button
              className="mt-3"
              onClick={() => {
                const result = lookup.data;
                if (result)
                  void deliverFile(
                    new Blob([JSON.stringify(result, null, 2)], {
                      type: "application/json",
                    }),
                    "meeting-" + result.reference + ".json",
                  );
              }}
            >
              {t("meet.download")}
            </Button>
          )}
        </details>
      )}
    </section>
  );
}
