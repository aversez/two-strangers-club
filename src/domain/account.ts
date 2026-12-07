export const CONSENT_DOCUMENTS = ["terms", "privacy", "guidelines"] as const;
export type ConsentDocument = (typeof CONSENT_DOCUMENTS)[number];

/** Version label of each legal text, set by the club team. */
export type LegalVersions = Record<ConsentDocument, string>;

export interface ConsentRecord {
  id: string;
  document: ConsentDocument;
  version: string;
  action: "accepted" | "withdrawn";
  created_at: string;
}

/** Typed by the member to confirm they want their account deleted. */
export const DELETE_CONFIRMATION = "DELETE";

export type AccountDeletionResult = { ok: true } | { ok: false; code: string };
