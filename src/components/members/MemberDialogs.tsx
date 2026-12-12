import { useState, type ReactNode } from "react";
import { toast } from "sonner";

import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { REPORT_REASONS } from "@/domain/catalog";
import type { ReportableContent } from "@/domain/social";
import type { MemberCard } from "@/domain/types";
import { useBlockMember, useReportMember, useSendRequest, useSettings } from "@/hooks/use-club";
import { useReportContent } from "@/hooks/use-social";
import { useI18n } from "@/i18n";

export function IntroDialog({ card, trigger }: { card: MemberCard; trigger: ReactNode }) {
  const { t } = useI18n();
  const { data: settings } = useSettings();
  const send = useSendRequest();
  const [open, setOpen] = useState(false);
  const [why, setWhy] = useState("");
  const [inCommon, setInCommon] = useState("");
  const [lookingFor, setLookingFor] = useState("");
  const min = settings?.introMinLength ?? 20;

  const submit = () =>
    send.mutate(
      { to: card.id, why, inCommon, lookingFor },
      {
        onSuccess: () => {
          toast.success(t("member.intro_sent"));
          setOpen(false);
          setWhy("");
          setInCommon("");
          setLookingFor("");
        },
      },
    );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-3xl font-medium">{t("member.intro_title", { name: card.display_name })}</DialogTitle>
          <DialogDescription>{t("member.intro_text")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="intro-why">{t("member.intro_why")}</Label>
            <Textarea id="intro-why" rows={4} maxLength={600} value={why} onChange={(e) => setWhy(e.target.value)} />
            <p className="text-xs text-muted-foreground">
              {t("member.intro_why_hint", { min })} · {why.trim().length}/600
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="intro-common">
              {t("member.intro_common")} <span className="text-muted-foreground">({t("common.optional")})</span>
            </Label>
            <Textarea id="intro-common" rows={2} maxLength={400} value={inCommon} onChange={(e) => setInCommon(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="intro-looking">
              {t("member.intro_looking")} <span className="text-muted-foreground">({t("common.optional")})</span>
            </Label>
            <Textarea id="intro-looking" rows={2} maxLength={400} value={lookingFor} onChange={(e) => setLookingFor(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
            {t("common.cancel")}
          </Button>
          <Button type="button" className="rounded-full px-6" disabled={send.isPending || why.trim().length < min} onClick={submit}>
            {t("member.intro_send")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Reports a member, or one piece of their content when `content` is given. */
export function ReportDialog({ targetId, trigger, content, reference }: { reference?: string; targetId: string; trigger: ReactNode; content?: { kind: ReportableContent; id: string } }) {
  const { t, opt } = useI18n();
  const reportMember = useReportMember();
  const reportContent = useReportContent();
  const isPending = reportMember.isPending || reportContent.isPending;
  const title = t(content ? "community.report_title" : "member.report_title");
  const submit = () => {
    const onSuccess = () => {
      setOpen(false);
      setReason("");
      setDetails("");
    };
    if (content) reportContent.mutate({ kind: content.kind, contentId: content.id, reason, details }, { onSuccess });
    else reportMember.mutate({ targetId, reason, details: reference ? `[QR ${reference}] ${details}` : details }, { onSuccess });
  };
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-3xl font-medium">{title}</DialogTitle>
          <DialogDescription className="sr-only">{title}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="report-reason">{t("member.report_reason")}</Label>
            <Select value={reason} onValueChange={setReason}>
              <SelectTrigger id="report-reason" className="w-full">
                <SelectValue placeholder={t("common.select")} />
              </SelectTrigger>
              <SelectContent>
                {REPORT_REASONS.map((slug) => (
                  <SelectItem key={slug} value={slug}>
                    {opt("report", slug)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="report-details">{t("member.report_details")}</Label>
            {reference && <p className="break-all text-xs">{t("meet.reference")} · {reference}</p>}
            <Textarea id="report-details" rows={4} maxLength={reference ? 1950 : 2000} value={details} onChange={(e) => setDetails(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
            {t("common.cancel")}
          </Button>
          <Button type="button" disabled={!reason || isPending} onClick={submit}>
            {t("member.report_submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function BlockDialog({ targetId, trigger, onBlocked }: { targetId: string; trigger: ReactNode; onBlocked?: () => void }) {
  const { t } = useI18n();
  const block = useBlockMember();
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="font-display text-3xl font-medium">{t("member.block_title")}</AlertDialogTitle>
          <AlertDialogDescription>{t("member.block_text")}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
          <AlertDialogAction onClick={() => block.mutate(targetId, onBlocked ? { onSuccess: onBlocked } : {})}>{t("member.block")}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
