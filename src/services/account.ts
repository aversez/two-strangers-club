import type { ConsentDocument, ConsentRecord } from "@/domain/account";
import { supabase } from "@/integrations/supabase/client";
import { exportMeetings } from "@/lib/meetings.functions";
import { unwrap } from "@/lib/errors";

/** The member's own consent history, newest first. */
export async function fetchConsentHistory(userId: string): Promise<ConsentRecord[]> {
  return (unwrap(await supabase.from("consent_records").select("id, document, version, action, created_at").eq("profile_id", userId).order("created_at", { ascending: false })) ?? []) as ConsentRecord[];
}

export async function acceptDocuments(documents: ConsentDocument[]): Promise<void> {
  unwrap(await supabase.rpc("accept_documents", { _documents: documents }));
}

/** Everything the club stores about the signed-in member, as one JSON document. */
export async function exportMyData(): Promise<Blob> {
  const data = unwrap(await supabase.rpc("export_my_data"));
  const meetings = await exportMeetings();
  const archive = data && typeof data === "object" && !Array.isArray(data) ? { ...data, meetings } : { data, meetings };
  return new Blob([JSON.stringify(archive, null, 2)], { type: "application/json" });
}

/** Saves a file made in the browser; on phones it opens the share sheet ("Save to Files"). Call from a click handler. */
export async function deliverFile(blob: Blob, filename: string): Promise<void> {
  const file = new File([blob], filename, { type: blob.type });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
