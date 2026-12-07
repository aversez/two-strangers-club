export const LEGAL_SLUGS = ["impressum", "privacy", "terms", "guidelines", "membership-terms", "refunds", "event-terms", "media-consent", "cookies"] as const;
export type LegalSlug = (typeof LEGAL_SLUGS)[number];
export function isLegalSlug(value: string): value is LegalSlug {
  return (LEGAL_SLUGS as readonly string[]).includes(value);
}
