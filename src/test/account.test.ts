import { describe, expect, it } from "vitest";

import type { ConsentRecord } from "@/domain/account";
import { latestConsents, outdatedConsents, parseLegalVersions } from "@/lib/account";

const record = (document: ConsentRecord["document"], version: string, created_at: string): ConsentRecord => ({ id: `${document}-${version}`, document, version, action: "accepted", created_at });

describe("consent versions", () => {
  // newest first, as the service returns them
  const history = [record("terms", "2", "2026-03-01T00:00:00Z"), record("terms", "1", "2026-01-01T00:00:00Z"), record("privacy", "1", "2026-01-01T00:00:00Z")];

  it("takes the newest acceptance of each document", () => {
    expect(latestConsents(history).terms?.version).toBe("2");
    expect(latestConsents(history).guidelines).toBeUndefined();
  });

  it("asks again when a text has a new version or was never accepted", () => {
    expect(outdatedConsents(history, { terms: "2", privacy: "2", guidelines: "1" })).toEqual(["privacy", "guidelines"]);
    expect(outdatedConsents(history, { terms: "2", privacy: "1", guidelines: "1" })).toEqual(["guidelines"]);
  });

  it("falls back to the first draft label when no version is set", () => {
    expect(parseLegalVersions(null)).toEqual({ terms: "draft-1", privacy: "draft-1", guidelines: "draft-1" });
    expect(parseLegalVersions({ terms: "2026-05" }).terms).toBe("2026-05");
  });
});
