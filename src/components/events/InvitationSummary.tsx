import { Clock3, Layers3, Video, CircleCheck, Send } from "lucide-react";
import type { Proposal } from "@/domain/room";
import { useI18n } from "@/i18n";
import { displayTime } from "@/domain/brief";
import { DialogClose } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

type Rounds = Proposal["rounds"];
export function RoundStats({ rounds }: { rounds: Rounds }) {
  const { t } = useI18n();
  const seconds = rounds.reduce((sum, r) => sum + r.seconds, 0);
  const clips = rounds.filter((r) => r.youtube || r.ph).length;
  return (
    <div className="round-stats">
      <span>
        <Layers3 />
        {t("brief.rounds")} · {rounds.length}
      </span>
      <span>
        <Clock3 />
        {seconds >= 60
          ? t("ui.minutes", { n: Math.ceil(seconds / 60) })
          : displayTime(seconds * 1000)}
      </span>
      {!!clips && (
        <span>
          <Video />
          {clips}
        </span>
      )}
    </div>
  );
}
export function InvitationSummary({
  rounds,
  name,
}: {
  rounds: Rounds;
  name: string;
}) {
  const { t } = useI18n();
  return (
    <div className="invite-summary">
      <div className="invite-band">
        <span className="invite-insignia">
          <Send size={20} />
        </span>
        <div className="min-w-0">
          <p className="invite-kicker">{t("ui.invite")}</p>
          <h3>{name ? t("ui.for", { name }) : t("game.external")}</h3>
          <RoundStats rounds={rounds} />
        </div>
      </div>
      <ol>
        {rounds.map((r, i) => (
          <li key={i}>
            <span className="invite-index">
              {String(i + 1).padStart(2, "0")}
            </span>
            <span className="min-w-0 [overflow-wrap:anywhere]">
              {r.title}
              {(r.youtube || r.ph) && (
                <small className="mt-1 flex items-center gap-1 text-muted-foreground">
                  <Video size={14} />
                  {r.youtube ? "YouTube" : t("pl.error")}
                </small>
              )}
            </span>
            <span className="ml-auto self-start text-sm tabular-nums text-muted-foreground">
              {displayTime(r.seconds * 1000)}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
export function SentReceipt({
  name,
  rounds,
}: {
  name: string;
  rounds: Rounds;
}) {
  const { t } = useI18n();
  return (
    <div
      role="status"
      className="mx-auto flex min-h-0 w-full flex-col items-center gap-4 overflow-y-auto px-1 py-5 text-center"
    >
      <CircleCheck size={52} className="shrink-0 text-success" />
      <h3 className="font-sans text-2xl font-bold">{t("ui.sent")}</h3>
      <div className="invite-band w-full text-left">
        <span className="invite-insignia">
          <Send size={22} />
        </span>
        <div className="min-w-0">
          <span className="invite-kicker">{t("ui.to")}</span>
          <h3>{name}</h3>
          <RoundStats rounds={rounds} />
        </div>
      </div>
      <p>{t("ui.sentNote")}</p>
      <DialogClose asChild>
        <Button className="w-full">{t("ui.done")}</Button>
      </DialogClose>
    </div>
  );
}
