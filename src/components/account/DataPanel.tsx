import { Link } from "@tanstack/react-router";
import { Download, FileCheck2, TriangleAlert } from "lucide-react";

import { DeleteAccountButton } from "@/components/account/DeleteAccountButton";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CONSENT_DOCUMENTS } from "@/domain/account";
import { useAcceptDocuments, useConsentHistory, usePrepareExport } from "@/hooks/use-account";
import { useSettings } from "@/hooks/use-club";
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
  const { t } = useI18n();
  return (
    <Section id="data-delete" title={t("data.delete_title")} text={t("data.delete_text")}>
      <DeleteAccountButton />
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
