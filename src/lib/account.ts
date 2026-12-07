import { CONSENT_DOCUMENTS, type ConsentDocument, type ConsentRecord, type LegalVersions } from "@/domain/account";

/** The newest acceptance of each document. Records must be ordered newest first. */
export function latestConsents(records: readonly ConsentRecord[]): Partial<Record<ConsentDocument, ConsentRecord>> {
  const latest: Partial<Record<ConsentDocument, ConsentRecord>> = {};
  for (const record of records) {
    if (record.action === "accepted" && !latest[record.document]) latest[record.document] = record;
  }
  return latest;
}

/** Documents whose current version the member has not accepted yet. Mirrors `accept_documents`. */
export function outdatedConsents(records: readonly ConsentRecord[], versions: LegalVersions): ConsentDocument[] {
  const latest = latestConsents(records);
  return CONSENT_DOCUMENTS.filter((document) => latest[document]?.version !== versions[document]);
}

export function parseLegalVersions(value: unknown): LegalVersions {
  const source = typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  const read = (document: ConsentDocument): string => {
    const version = source[document];
    return typeof version === "string" && version.trim() !== "" ? version : "draft-1";
  };
  return { terms: read("terms"), privacy: read("privacy"), guidelines: read("guidelines") };
}
