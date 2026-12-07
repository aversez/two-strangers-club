import type { ModerationAction, ModerationReport, ReportableContent } from "@/domain/social";
import { supabase } from "@/integrations/supabase/client";
import { unwrap } from "@/lib/errors";

export async function reportContent(kind: ReportableContent, contentId: string, reason: string, details: string): Promise<void> {
  unwrap(await supabase.rpc("report_content", { _kind: kind, _content_id: contentId, _reason: reason, _details: details }));
}

export async function fetchModerationReports(): Promise<ModerationReport[]> {
  return (unwrap(await supabase.rpc("moderation_reports")) ?? []) as unknown as ModerationReport[];
}

export async function moderateReport(reportId: string, action: ModerationAction): Promise<void> {
  unwrap(await supabase.rpc("moderate_report", { _report_id: reportId, _action: action }));
}
