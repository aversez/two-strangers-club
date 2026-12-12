import { z } from "zod";

export const participant = z.object({
  account: z.string().uuid(),
  profile: z.string().uuid(),
});
export type Participant = z.infer<typeof participant>;
export const meetingId = z.string().regex(/^[a-f0-9]{32}$/);
export const rewardsSchema = z
  .object({
    written: z.number().int().min(1).max(9999),
    video: z.number().int().max(10000),
  })
  .refine((value) => value.video > value.written);
const encoder = new TextEncoder();
const purpose = encoder.encode("two-strangers/meeting/qr/v1");
const ttl = 120000;
const envelope = z.object({
  issuer: participant,
  recipient: z.string().uuid(),
  issuedAt: z.number().int(),
});

async function keyFor(secret: string) {
  if (!secret) throw new Error("MEETING_UNAVAILABLE");
  const material = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    "HKDF",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: purpose, info: purpose },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function makeProof(
  issuer: Participant,
  recipient: string,
  secret: string,
  now = Date.now(),
) {
  if (issuer.profile === recipient) throw new Error("MEETING_INVALID");
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = encoder.encode(
    JSON.stringify({ issuer, recipient, issuedAt: now }),
  );
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await keyFor(secret),
    bytes,
  );
  return {
    code:
      "TSM1." + btoa(String.fromCharCode(...iv, ...new Uint8Array(encrypted))),
    expires: now + ttl,
  };
}

export async function readProof(
  code: string,
  scanner: Participant,
  expected: string,
  secret: string,
  now = Date.now(),
) {
  try {
    if (!code.startsWith("TSM1.") || code.length > 600) throw new Error();
    const bytes = Uint8Array.from(atob(code.slice(5)), (ch) =>
      ch.charCodeAt(0),
    );
    const payload = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: bytes.slice(0, 12) },
      await keyFor(secret),
      bytes.slice(12),
    );
    const proof = envelope.parse(JSON.parse(new TextDecoder().decode(payload)));
    if (
      proof.issuedAt > now ||
      now - proof.issuedAt >= ttl ||
      proof.recipient !== scanner.profile ||
      proof.issuer.profile !== expected ||
      scanner.account === proof.issuer.account ||
      scanner.profile === expected
    )
      throw new Error();
    return proof;
  } catch {
    throw new Error("MEETING_INVALID");
  }
}

// One receipt per pair and UTC date, including simultaneous scans in opposite directions.
export async function receiptId(a: string, b: string, issuedAt: number) {
  const input = [
    new Date(issuedAt).toISOString().slice(0, 10),
    ...[a, b].sort(),
  ].join("/");
  const hash = await crypto.subtle.digest("SHA-256", encoder.encode(input));
  return Array.from(new Uint8Array(hash).slice(0, 16), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}

export const clipLimit = 10 * 1024 * 1024;
export async function verifyClip(file: File) {
  if (file.size < 1024 || file.size > clipLimit)
    throw new Error("MEETING_VIDEO");
  const header = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const mp4 =
    (file.type === "video/mp4" || file.type === "video/quicktime") &&
    String.fromCharCode(...header.slice(4, 8)) === "ftyp";
  const webm =
    file.type === "video/webm" &&
    header[0] === 0x1a &&
    header[1] === 0x45 &&
    header[2] === 0xdf &&
    header[3] === 0xa3;
  if (!mp4 && !webm) throw new Error("MEETING_VIDEO");
}
