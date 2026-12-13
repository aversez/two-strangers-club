import { describe, expect, it } from "vitest";
import { LEGAL_SLUGS } from "./legal";
import { legalDraft, LEGAL_DRAFT_READY, operator } from "./legal-draft.de";

describe("legal review package", () => {
  it("provides individual draft content for every existing legal route", () => {
    for (const slug of LEGAL_SLUGS) {
      expect(legalDraft[slug].length).toBeGreaterThan(0);
      expect(legalDraft[slug].every((s) => s.heading.length > 0 && s.paragraphs.every((p) => p.length > 0))).toBe(true);
    }
  });
  it("does not mark an unverified operator or draft texts as approved", () => {
    expect(operator.registeredNameConfirmed).toBe(false);
    expect(LEGAL_DRAFT_READY).toBe(false);
    expect(operator.intendedName).toBe("Two Strangers UG (haftungsbeschränkt)");
  });
});
