import { Link } from "@tanstack/react-router";
import { Download, FileCheck2, Trash2, TriangleAlert } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { CONSENT_DOCUMENTS, DELETE_CONFIRMATION } from "@/domain/account";
import { useAcceptDocuments, useConsentHistory, useDeleteAccount, usePrepareExport } from "@/hooks/use-account";
import { useMe, useSettings } from "@/hooks/use-club";
import { useI18n } from "@/i18n";
import { latestConsents, outdatedConsents } from "@/lib/account";
import { deliverFile } from "@/services/account";

function Section({ id, title, text, children }: { id: string; title: string; text: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="rounded-3xl border bg-card p-6 sm:p-8">
      <h2 id={id} className="text-2xl">
        {title}
      </h2>
      <p className="mt-1 mb-5 text-sm text-muted-foreground">{text}</p>
      {children}
    </section>
  );
}

/** What the member agreed to and in which version. */
function ConsentSection() {
  const { t, formatDate } = useI18n();
  const history = useConsentHistory();
  const settings = useSettings();
  const accept = useAcceptDocuments();

  if (history.isPending || !settings.data) return <Skeleton className="h-48 rounded-3xl" />;
  if (history.isError) return null;
  const versions = settings.data.legalVersions;
  const latest = latestConsents(history.data);
  const outdated = outdatedConsents(history.data, versions);

  return (
    <Section id="data-consent" title={t("data.consent_title")} text={t("data.consent_text")}>
      <ul className="divide-y">
        {CONSENT_DOCUMENTS.map((document) => {
          const record = latest[document];
          const isOutdated = outdated.includes(document);
          return (
            <li key={document} data-testid={`consent-${document}`} className="grid gap-1 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-4">
              <div className="min-w-0">
                <Link to="/legal/$slug" params={{ slug: document }} className="font-medium underline-offset-4 hover:underline">
                  {t(`legal.${document}`)}
                </Link>
                <p className="text-sm text-muted-foreground">{record ? t("data.consent_accepted", { version: record.version, date: formatDate(record.created_at) }) : t("data.consent_none")}</p>
              </div>
              {isOutdated && <span className="justify-self-start rounded-full border border-champagne/60 px-2.5 py-0.5 text-xs font-medium">{t("data.consent_new_version", { version: versions[document] })}</span>}
            </li>
          );
        })}
      </ul>
      {outdated.length > 0 && (
        <Button type="button" className="mt-5 rounded-full" disabled={accept.isPending} onClick={() => accept.mutate(outdated)}>
          <FileCheck2 /> {t("data.consent_accept")}
        </Button>
      )}
      <p className="mt-5 grid grid-cols-[auto_minmax(0,1fr)] gap-2 text-xs text-muted-foreground">
        <TriangleAlert className="mt-0.5 size-3.5" aria-hidden="true" /> {t("legal.banner")}
      </p>
    </Section>
  );
}

/** A copy of everything stored about the member: prepared first, then saved with a second press. */
function ExportSection() {
  const { t } = useI18n();
  const prepare = usePrepareExport();
  const filename = `two-strangers-data-${new Date().toISOString().slice(0, 10)}.json`;

  return (
    <Section id="data-export" title={t("data.export_title")} text={t("data.export_text")}>
      {prepare.data ? (
        <Button type="button" className="rounded-full" onClick={() => void deliverFile(prepare.data, filename)}>
          <Download /> {t("data.export_download")}
        </Button>
      ) : (
        <Button type="button" variant="outline" className="rounded-full" disabled={prepare.isPending} onClick={() => prepare.mutate()}>
          {t(prepare.isPending ? "common.loading" : "data.export_prepare")}
        </Button>
      )}
    </Section>
  );
}

function DeleteSection() {
  const me = useMe();
  const { t } = useI18n();
  const remove = useDeleteAccount();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const ownsCouple = me.couple !== null && me.couple.primary_profile_id === me.userId;

  return (
    <Section id="data-delete" title={t("data.delete_title")} text={t("data.delete_text")}>
      <Button type="button" variant="destructive" className="rounded-full" onClick={() => setOpen(true)}>
        <Trash2 /> {t("data.delete_button")}
      </Button>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (remove.isPending) return;
          setOpen(next);
          setTyped("");
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("data.delete_confirm_title")}</DialogTitle>
            <DialogDescription>{t("data.delete_confirm_text")}</DialogDescription>
          </DialogHeader>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
            <li>{t("data.delete_point_content")}</li>
            <li>{t("data.delete_point_bookings")}</li>
            <li>{t("data.delete_point_payments")}</li>
            {ownsCouple && <li className="text-destructive">{t("data.delete_point_couple")}</li>}
          </ul>
          <div className="space-y-1.5">
            <Label htmlFor="delete-confirm">{t("data.delete_type", { word: DELETE_CONFIRMATION })}</Label>
            <Input id="delete-confirm" autoComplete="off" autoCapitalize="characters" value={typed} onChange={(changeEvent) => setTyped(changeEvent.target.value)} />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" disabled={remove.isPending} onClick={() => setOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="button" variant="destructive" className="rounded-full" disabled={typed.trim() !== DELETE_CONFIRMATION || remove.isPending} onClick={() => remove.mutate()}>
              {t("data.delete_confirm_button")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Section>
  );
}

/** Account tab: consent history, personal data export and account deletion. */
export function DataPanel() {
  return (
    <>
      <ConsentSection />
      <ExportSection />
      <DeleteSection />
    </>
  );
}
