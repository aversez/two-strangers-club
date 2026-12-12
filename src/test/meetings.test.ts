import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
import { webcrypto } from "node:crypto";
import { Blob as NodeBlob, File as NodeFile } from "node:buffer";
import {
  makeProof,
  readProof,
  receiptId,
  verifyClip,
} from "@/lib/meeting-proof.server";
import {
  issue,
  confirm,
  history,
  profileFeedback,
  review,
  publish,
  lookup,
} from "@/lib/meetings.server";
import { eraseMeetings } from "@/lib/meeting-store.server";

const fake = vi.hoisted(() => ({
  store: new Map<string, Blob>(),
  public: false,
  blocked: false,
  staff: false,
  audits: [] as unknown[],
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    storage: {
      getBucket: async () => ({ data: { public: fake.public } }),
      from: () => ({
        list: async (
          folder: string,
          { offset, limit }: { offset: number; limit: number },
        ) => ({
          data: [...fake.store.keys()]
            .filter((k) => k.startsWith(folder + "/"))
            .sort()
            .slice(offset, offset + limit)
            .map((k) => ({ name: k.slice(folder.length + 1) })),
        }),
        upload: async (path: string, file: Blob) => {
          if (fake.store.has(path))
            return { error: { message: "The resource already exists" } };
          fake.store.set(path, file);
          return { data: { path } };
        },
        download: async (path: string) => ({
          data: fake.store.get(path),
          error: !fake.store.has(path),
        }),
        remove: async (paths: string[]) => {
          paths.forEach((p) => fake.store.delete(p));
          return { error: null };
        },
        createSignedUrl: async () => ({ data: { signedUrl: "protected-url" } }),
      }),
    },
    rpc: async (name: string) => ({
      data:
        name === "has_role"
          ? fake.staff
          : name === "is_blocked_between"
            ? fake.blocked
            : true,
    }),
    from: (name: string) => ({
      select: () => ({
        eq: () => ({
          single: async () => ({ data: { value: { written: 10, video: 25 } } }),
          eq: () => ({ maybeSingle: async () => ({ data: null }) }),
        }),
      }),
      insert: async (item: unknown) => {
        if (name === "audit_logs") fake.audits.push(item);
        return { error: null };
      },
    }),
  },
}));
const alice = "10000000-0000-4000-8000-000000000001";
const bob = "20000000-0000-4000-8000-000000000002";
const cara = "30000000-0000-4000-8000-000000000003";
const person = (account: string) => ({ account, profile: account });
const context = (userId: string, approved = true) =>
  ({
    userId,
    supabase: {
      rpc: async (name: string, args: { _ids: string[] }) => ({
        data:
          name === "my_entity_id"
            ? userId
            : name === "is_approved"
              ? approved
              : fake.blocked
                ? []
                : args._ids.map((id) => ({
                    id,
                    display_name: "Member",
                    is_demo: false,
                  })),
      }),
    },
  }) as unknown as Parameters<typeof issue>[0];
const A = context(alice),
  B = context(bob),
  C = context(cara);
const meet = async () => confirm(B, alice, (await issue(A, bob)).code);
const feedback = {
  text: "An honest review",
  rating: 1,
  offer: false,
  file: null,
};
beforeEach(() => {
  vi.stubGlobal("crypto", webcrypto);
  vi.stubGlobal("Blob", NodeBlob);
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "local-test-secret");
  fake.public = false;
  fake.store.clear();
  fake.blocked = false;
  fake.staff = false;
  fake.audits.length = 0;
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("QR confirmation and reviews", () => {
  it("binds codes to both profiles and expires them at two minutes", async () => {
    const { code } = await makeProof(person(alice), bob, "test", 1000);
    expect(code).not.toContain(alice);
    await expect(
      readProof(code, person(bob), alice, "test", 120999),
    ).resolves.toMatchObject({ recipient: bob });
    await expect(
      readProof(code, person(cara), alice, "test", 1001),
    ).rejects.toThrow();
    await expect(
      readProof(code, person(bob), cara, "test", 1001),
    ).rejects.toThrow();
    await expect(
      readProof(code, person(bob), alice, "test", 121000),
    ).rejects.toThrow();
    await expect(
      readProof(code, person(bob), alice, "different", 1001),
    ).rejects.toThrow();
    await expect(makeProof(person(alice), alice, "test")).rejects.toThrow();
  });
  it("refuses a public bucket, blocked or unapproved members", async () => {
    fake.public = true;
    await expect(issue(A, bob)).rejects.toThrow("MEETING_UNAVAILABLE");
    fake.public = false;
    await expect(issue(context(alice, false), bob)).rejects.toThrow(
      "NOT_APPROVED",
    );
    const { code } = await issue(A, bob);
    fake.blocked = true;
    await expect(confirm(B, alice, code)).rejects.toThrow("MEETING_INVALID");
    expect(fake.store.size).toBe(0);
  });
  it("issues one reference per pair per UTC day and accepts retries", async () => {
    expect(await receiptId(alice, bob, 0)).toEqual(
      await receiptId(bob, alice, 0),
    );
    expect(await receiptId(alice, bob, 0)).not.toEqual(
      await receiptId(alice, bob, 86400000),
    );
    const code = (await issue(A, bob)).code;
    const [first, second] = await Promise.all([
      confirm(B, alice, code),
      confirm(B, alice, code),
    ]);
    expect(first).toEqual(second);
    expect((await history(A)).entries).toHaveLength(1);
    expect((await history(B)).entries).toHaveLength(1);
    await expect(issue(B, cara)).rejects.toThrow("MEETING_PENDING");
    await expect(review(C, { ...feedback, id: first })).rejects.toThrow();
  });
  it("keeps private feedback secret and counts the award once regardless of score", async () => {
    const id = await meet();
    await Promise.all([
      review(B, { ...feedback, id }),
      review(B, { ...feedback, id, rating: 5 }),
    ]);
    expect((await history(B)).total).toBe(10);
    expect((await history(A)).entries[0]?.incoming).toBeNull();
    await expect(publish(A, id, "accept")).rejects.toThrow();
    expect(await profileFeedback(C, alice)).toEqual([]);
    await expect(issue(B, cara)).resolves.toHaveProperty("code");
  });
  it("requires both permissions, honors blocks, supports revocation and cleanup", async () => {
    const id = await meet();
    await review(B, { ...feedback, id, offer: true });
    expect(await profileFeedback(C, alice)).toEqual([]);
    await publish(A, id, "accept");
    expect(await profileFeedback(C, alice)).toEqual([
      { rating: 1, text: feedback.text, video: null },
    ]);
    fake.blocked = true;
    await expect(profileFeedback(C, alice)).rejects.toThrow();
    fake.blocked = false;
    await publish(B, id, "withdraw");
    expect(await profileFeedback(C, alice)).toEqual([]);
    await eraseMeetings(alice);
    expect(fake.store.size).toBe(0);
  });
  it("rejects a fake video and only grants one video reward", async () => {
    const id = await meet();
    const file = new NodeFile([new Uint8Array(1500)], "fake.mp4", {
      type: "video/mp4",
    }) as unknown as File;
    await expect(verifyClip(file)).rejects.toThrow("MEETING_VIDEO");
    const clip = new NodeFile(
      ["0000ftypisom", new Uint8Array(2000)],
      "sample.mp4",
      { type: "video/mp4" },
    ) as unknown as File;
    await review(A, { ...feedback, id, file: clip });
    await review(A, { ...feedback, id });
    expect((await history(A)).total).toBe(25);
  });
  it("requires super-admin and logs a case lookup", async () => {
    const id = await meet();
    await expect(lookup(C, id, "case-123")).rejects.toThrow("FORBIDDEN");
    expect(fake.audits).toHaveLength(0);
    fake.staff = true;
    expect(await lookup(C, id, "case-123")).toMatchObject({
      issuer: person(alice),
      scanner: person(bob),
    });
    expect(fake.audits).toHaveLength(1);
  });
});
