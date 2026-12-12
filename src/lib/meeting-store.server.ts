import { supabaseAdmin as admin } from "@/integrations/supabase/client.server";
import { clipLimit, type Participant } from "./meeting-proof.server";

const bucket = "club-encounters-v1";
export type Receipt = {
  id: string;
  issuer: Participant;
  scanner: Participant;
  issuedAt: number;
  confirmedAt: number;
};
export type Feedback = {
  text: string;
  rating: number;
  clip: string | null;
  points: number;
  submittedAt: number;
  offer: boolean;
};

// Only the server can access this bucket. It has no client storage policies.
export async function openLedger(create = false) {
  const result = await admin.storage.getBucket(bucket);
  if (result.data?.public === false) return true;
  if (
    result.data ||
    !result.error ||
    !/not found|does not exist/i.test(result.error.message)
  )
    throw new Error("MEETING_UNAVAILABLE");
  if (!create) return false;
  await admin.storage.createBucket(bucket, {
    public: false,
    fileSizeLimit: clipLimit,
    allowedMimeTypes: [
      "application/json",
      "video/mp4",
      "video/webm",
      "video/quicktime",
    ],
  });
  const actual = await admin.storage.getBucket(bucket);
  if (actual.data?.public !== false) throw new Error("MEETING_UNAVAILABLE");
  return true;
}

const store = () => admin.storage.from(bucket);
async function files(folder: string) {
  const names: string[] = [];
  for (let offset = 0; ; offset += 100) {
    const page = await store().list(folder, {
      limit: 100,
      offset,
      sortBy: { column: "name", order: "asc" },
    });
    if (page.error) throw new Error("MEETING_UNAVAILABLE");
    names.push(...page.data.map((f) => f.name));
    if (page.data.length < 100) return names;
  }
}
async function load<T>(path: string): Promise<T> {
  const item = await store().download(path);
  if (item.error) throw new Error("MEETING_UNAVAILABLE");
  return JSON.parse(await item.data.text()) as T;
}

async function insert(path: string, value: unknown) {
  const result = await store().upload(
    path,
    new Blob([JSON.stringify(value)], { type: "application/json" }),
    { upsert: false, cacheControl: "0", contentType: "application/json" },
  );
  if (!result.error) return true;
  if (/already exists|duplicate/i.test(result.error.message)) return false;
  throw new Error("MEETING_UNAVAILABLE");
}
const marker = (user: string, id: string) =>
  "index/" + user + "/" + id + ".json";
const record = (id: string) => "receipts/" + id;

// A receipt becomes visible only after both private indexes exist. A failed
// attempt can be retried without creating a second meeting or reward.
export async function commitReceipt(receipt: Receipt) {
  const { id, issuer, scanner } = receipt;
  await Promise.all(
    [issuer.account, scanner.account].map((user) =>
      insert(marker(user, id), {}),
    ),
  );
  const path = record(id) + "/proof.json";
  if (await insert(path, receipt)) return receipt;
  const existing = await load<Receipt>(path);
  if (
    ![existing.issuer.account, existing.scanner.account].includes(
      scanner.account,
    ) ||
    ![existing.issuer.account, existing.scanner.account].includes(
      issuer.account,
    )
  )
    throw new Error("MEETING_INVALID");
  return existing;
}

export async function receiptForCase(id: string) {
  return load<Receipt>(record(id) + "/proof.json");
}

export function sides(receipt: Receipt, user: string) {
  if (receipt.issuer.account === user)
    return { self: receipt.issuer, other: receipt.scanner };
  if (receipt.scanner.account === user)
    return { self: receipt.scanner, other: receipt.issuer };
  throw new Error("MEETING_INVALID");
}

const feedbackFile = (account: string) => account + ".json";
export const accepted = (account: string) => account + ".accept";
export const withdrawn = (account: string) => account + ".withdraw";
export async function getRecord(id: string, user: string) {
  const folder = record(id);
  const names = await files(folder);
  if (!names.includes("proof.json")) return null;
  const receipt = await receiptForCase(id);
  const { self, other } = sides(receipt, user);
  const read = (account: string) =>
    names.includes(feedbackFile(account))
      ? load<Feedback>(folder + "/" + feedbackFile(account))
      : null;
  const [own, received] = await Promise.all([
    read(self.account),
    read(other.account),
  ]);
  return { receipt, self, other, names, own, received };
}
export type Meeting = NonNullable<Awaited<ReturnType<typeof getRecord>>>;

export async function allMeetings(user: string) {
  const ids = await files("index/" + user);
  const results: Meeting[] = [];
  for (let n = 0; n < ids.length; n += 6) {
    const page = await Promise.all(
      ids.slice(n, n + 6).map((name) => getRecord(name.slice(0, -5), user)),
    );
    for (const row of page) if (row) results.push(row);
  }
  return results.sort((a, b) => b.receipt.confirmedAt - a.receipt.confirmedAt);
}

export async function writeFeedback(
  row: Meeting,
  review: Omit<Feedback, "clip">,
  file: File | null,
) {
  if (row.own) return;
  const folder = record(row.receipt.id);
  let clip: string | null = null;
  if (file) {
    clip = "media/" + crypto.randomUUID() + ".video";
    const saved = await store().upload(clip, file, {
      contentType: file.type,
      cacheControl: "0",
      upsert: false,
    });
    if (saved.error) throw new Error("MEETING_VIDEO");
  }
  const stored = await insert(folder + "/" + feedbackFile(row.self.account), {
    ...review,
    clip,
  });
  if (!stored && clip) await store().remove([clip]);
}

export async function decidePublication(
  row: Meeting,
  action: "accept" | "withdraw" | "hide",
) {
  const author = action === "withdraw" ? row.self : row.other;
  const review = action === "withdraw" ? row.own : row.received;
  if (!review?.offer) throw new Error("MEETING_INVALID");
  if (action === "accept")
    await insert(
      "profiles/" + row.self.profile + "/" + row.receipt.id + ".json",
      { account: row.self.account },
    );
  const name =
    action === "accept" ? accepted(author.account) : withdrawn(author.account);
  await insert(record(row.receipt.id) + "/" + name, { at: Date.now() });
}

export async function signedClip(clip: string | null) {
  if (!clip) return null;
  const result = await store().createSignedUrl(clip, 300);
  if (result.error) throw new Error("MEETING_UNAVAILABLE");
  return result.data.signedUrl;
}

export async function eraseMeetings(user: string) {
  if (!(await openLedger())) return;
  for (const entry of await files("index/" + user)) {
    const id = entry.slice(0, -5);
    const folder = record(id);
    const names = await files(folder);
    const targets = names.map((name) => folder + "/" + name);
    for (const file of names.filter(
      (name) => name.endsWith(".json") && name !== "proof.json",
    )) {
      const feedback = await load<Feedback>(folder + "/" + file);
      if (feedback.clip) targets.push(feedback.clip);
    }
    if (names.includes("proof.json")) {
      const receipt = await receiptForCase(id);
      const { other } = sides(receipt, user);
      targets.push(
        marker(other.account, id),
        "profiles/" + receipt.issuer.profile + "/" + id + ".json",
        "profiles/" + receipt.scanner.profile + "/" + id + ".json",
      );
    }
    targets.push(marker(user, id));
    const result = await store().remove(targets);
    if (result.error) throw new Error("MEETING_UNAVAILABLE");
  }
}

export function canPublish(row: Meeting) {
  const author = row.other.account;
  return (
    !!row.received?.offer &&
    row.names.includes(accepted(author)) &&
    !row.names.includes(withdrawn(author))
  );
}

export async function publishedReviews(profile: string) {
  const folder = "profiles/" + profile;
  const entries = await files(folder);
  const published: Meeting[] = [];
  for (const file of entries) {
    const { account } = await load<{ account: string }>(folder + "/" + file);
    const item = await getRecord(file.slice(0, -5), account);
    if (item && item.self.profile === profile && canPublish(item))
      published.push(item);
  }
  return published.sort(
    (a, b) => b.receipt.confirmedAt - a.receipt.confirmedAt,
  );
}

export async function activeReceipts(
  account: string,
  now: number,
  minutes: number,
) {
  const index = await store().list("index/" + account, {
    limit: 10,
    sortBy: { column: "created_at", order: "desc" },
  });
  if (index.error) return [];
  const current = index.data.filter(
    (item) =>
      Date.parse(item.created_at ?? "") > now - minutes * 60000 &&
      /^[a-f0-9]{32}\.json$/.test(item.name),
  );
  const rows = await Promise.all(
    current.map((item) =>
      getRecord(item.name.slice(0, -5), account).catch(() => null),
    ),
  );
  return rows.flatMap((row) => (row && !row.own ? [row.receipt] : []));
}
