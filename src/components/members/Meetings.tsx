import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { QRCodeSVG } from "qrcode.react";
import { QrCode, ShieldCheck, Video } from "lucide-react";
import { TicketScanner } from "@/components/events/TicketScanner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ReportDialog } from "./MemberDialogs";
import { useI18n } from "@/i18n";
import {
  useMeetings,
  useMemberReviews,
  useCheckIn,
  useSubmitFeedback,
  usePublication,
} from "@/hooks/use-meetings";
import type { getMeetings } from "@/lib/meetings.functions";

type Entry = Awaited<ReturnType<typeof getMeetings>>["entries"][number];

export function MeetingPass({
  profile,
  name,
}: {
  profile: string;
  name: string;
}) {
  const { t } = useI18n();
  const { generate, confirm } = useCheckIn(profile);
  const [scanned, setScanned] = useState("");
  const [expired, setExpired] = useState(false);
  const history = useMeetings();
  const pending = history.data?.entries.find((row) => !row.own);
  const { refetch } = history;
  const proof = generate.data;
  const today = new Date().toISOString().slice(0, 10);
  const completed = history.data?.entries.some(
    (row) =>
      row.peer === profile &&
      new Date(row.at).toISOString().slice(0, 10) === today,
  );
  useEffect(() => {
    if (!proof || expired || pending || scanned) return;

    const expiry = window.setTimeout(
      () => setExpired(true),
      Math.max(0, proof.expires - Date.now()),
    );
    const timer = window.setInterval(() => {
      if (Date.now() < proof.expires) void refetch();
    }, 6000);
    return () => {
      window.clearTimeout(expiry);
      window.clearInterval(timer);
    };
  }, [proof, refetch, expired, pending, scanned]);
  return (
    <section className="space-y-3 rounded-3xl border bg-card p-5">
      <h2 className="flex items-center gap-2 text-xl">
        <QrCode className="size-5" />
        {t("meet.title")}
      </h2>
      {history.isError ? (
        <p role="alert">{t("common.error")}</p>
      ) : pending || confirm.isSuccess || completed ? (
        <Link to="/memories" className="block underline">
          {t(pending ? "meet.pending" : "meet.recorded")}
        </Link>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {t("meet.consent", { name })}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={generate.isPending || !history.data}
              onClick={() => {
                setScanned("");
                setExpired(false);
                generate.mutate();
              }}
            >
              {t("meet.issue")}
            </Button>
            <TicketScanner meeting onTicket={setScanned} />
          </div>
          {proof &&
            !scanned &&
            (expired ? (
              <p>{t("meet.expired")}</p>
            ) : (
              <div className="w-fit rounded-xl bg-white p-3">
                <QRCodeSVG size={208} value={proof.code} />
              </div>
            ))}
          {scanned && (
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={confirm.isPending}
                onClick={() => confirm.mutate(scanned)}
              >
                {t("meet.confirm", { name })}
              </Button>
              <Button variant="outline" onClick={() => setScanned("")}>
                {t("common.cancel")}
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function ReviewContent({
  review,
}: {
  review: { rating: number; text: string; video: string | null };
}) {
  const { t } = useI18n();
  return (
    <div className="space-y-2">
      <p className="font-medium">
        {t("meet.rating")} · {review.rating}/5
      </p>
      {review.text && (
        <p className="whitespace-pre-line break-words">{review.text}</p>
      )}
      {review.video && (
        <video
          className="max-h-80 w-full rounded-xl bg-black"
          controls
          playsInline
          preload="none"
          src={review.video}
          aria-label={t("meet.video")}
        />
      )}
    </div>
  );
}

export function ProfileReviews({ profile }: { profile: string }) {
  const { t } = useI18n();
  const reviews = useMemberReviews(profile);
  if (!reviews.data?.length) return null;
  return (
    <section className="space-y-3">
      <h2 className="text-2xl">{t("meet.published")}</h2>
      {reviews.data.map((review, i) => (
        <article className="rounded-2xl border p-4" key={i}>
          <ReviewContent review={review} />
        </article>
      ))}
    </section>
  );
}

function ReviewForm({
  entry,
  written,
  video,
}: {
  entry: Entry;
  written: number;
  video: number;
}) {
  const { t } = useI18n();
  const submit = useSubmitFeedback();
  const [hasVideo, setHasVideo] = useState(false);
  const [invalid, setInvalid] = useState(false);
  return (
    <form
      className="space-y-4 rounded-2xl bg-accent/40 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        form.set("id", entry.id);
        submit.mutate(form);
      }}
    >
      <p>{t("meet.reward", { written, video })}</p>
      <fieldset>
        <legend>{t("meet.rating")}</legend>
        <div className="mt-2 flex gap-2">
          {[1, 2, 3, 4, 5].map((score) => (
            <label
              key={score}
              className="flex size-11 cursor-pointer items-center justify-center rounded-full border has-checked:bg-primary has-checked:text-primary-foreground focus-within:ring"
            >
              <input
                className="sr-only"
                type="radio"
                name="rating"
                value={score}
                required
              />
              {score}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block">
        {t("meet.written")}
        <Textarea
          name="text"
          required={!hasVideo}
          minLength={hasVideo ? 0 : 10}
          maxLength={1000}
        />
      </label>
      <label className="block">
        <span className="flex items-center gap-2">
          <Video className="size-4" />
          {t("meet.video")}
        </span>
        <input
          type="file"
          name="video"
          accept="video/mp4,video/webm,video/quicktime"
          className="mt-2 w-full text-sm"
          onChange={(e) => {
            const file = e.target.files?.[0];
            setHasVideo(!!file);
            setInvalid(!!file && (file.size > 10485760 || file.size < 1024));
          }}
        />
      </label>
      {invalid && <p role="alert">{t("error.MEETING_VIDEO")}</p>}
      {entry.peer && (
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" name="offer" value="yes" />
          {t("meet.offer")}
        </label>
      )}
      <Button disabled={invalid || submit.isPending}>{t("meet.submit")}</Button>
    </form>
  );
}

function MeetingRow({
  entry,
  written,
  video,
}: {
  entry: Entry;
  written: number;
  video: number;
}) {
  const { t, locale } = useI18n();
  const decision = usePublication(entry.id);
  return (
    <li className="space-y-4 py-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-xl">{entry.name ?? t("meet.unavailable")}</h3>
          <time className="text-sm text-muted-foreground">
            {new Date(entry.at).toLocaleString(locale)}
          </time>
        </div>
        {entry.peer && (
          <ReportDialog
            reference={entry.id}
            targetId={entry.peer}
            trigger={
              <Button variant="outline" size="sm">
                {t("member.report")}
              </Button>
            }
          />
        )}
      </div>
      <p className="select-all break-all text-xs text-muted-foreground">
        {t("meet.reference")} · {entry.id}
      </p>
      {entry.own ? (
        <details>
          <summary className="cursor-pointer">
            {t("meet.earned", { points: entry.own.points })}
          </summary>
          <ReviewContent review={entry.own} />
          {entry.own.offered && (
            <Button
              variant="outline"
              disabled={decision.isPending}
              onClick={() => decision.mutate("withdraw")}
            >
              {t("meet.withdraw")}
            </Button>
          )}
        </details>
      ) : (
        <ReviewForm entry={entry} written={written} video={video} />
      )}
      {entry.incoming && (
        <div className="space-y-3 rounded-xl border p-4">
          <h4>{t("meet.incoming")}</h4>
          <ReviewContent review={entry.incoming} />
          <div className="flex flex-wrap gap-2">
            {!entry.incoming.published && (
              <Button
                disabled={decision.isPending}
                onClick={() => decision.mutate("accept")}
              >
                {t("meet.publish")}
              </Button>
            )}
            <Button
              variant="outline"
              disabled={decision.isPending}
              onClick={() => decision.mutate("hide")}
            >
              {t("meet.hide")}
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

export function MeetingHistory() {
  const { t } = useI18n();
  const history = useMeetings();
  return (
    <section className="mb-8 rounded-3xl border bg-card p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-2xl">
          <ShieldCheck className="size-5" />
          {t("meet.history")}
        </h2>
        {history.data && (
          <span className="text-sm">
            {t("meet.points", { points: history.data.total })}
          </span>
        )}
      </div>
      {history.isPending ? (
        <p>{t("common.loading")}</p>
      ) : history.isError ? (
        <Button onClick={() => void history.refetch()}>
          {t("common.retry")}
        </Button>
      ) : history.data.entries.length ? (
        <ul className="divide-y">
          {history.data.entries.map((entry) => (
            <MeetingRow
              entry={entry}
              key={entry.id}
              {...history.data.settings}
            />
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">{t("meet.empty")}</p>
      )}
    </section>
  );
}

export function MeetingBalance() {
  const { t } = useI18n();
  const history = useMeetings();
  if (!history.data) return null;
  return (
    <Link
      to="/memories"
      className="mb-6 flex items-center justify-between rounded-2xl border bg-card p-5"
    >
      <strong>{t("meet.points", { points: history.data.total })}</strong>
      <span className="text-sm underline">{t("meet.history")}</span>
    </Link>
  );
}
