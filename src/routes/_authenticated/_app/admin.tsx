import {TrialSettings} from "@/components/membership/Trials"
import {TeamAccess,HelpDesk} from "@/components/admin/Team"
import {getReferrals,manageReferrals} from "@/lib/invites.functions"
import {SafetyDesk} from "@/components/events/Safety"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";

import { DemoBadge, EmptyState, PageHeader } from "@/components/common/controls";
import { AdminConcierge } from "@/components/membership/AdminConcierge";
import { AdminMemberships } from "@/components/membership/AdminMemberships";
import { InfrastructurePanel } from "@/components/admin/InfrastructurePanel";
import { AdminPayments } from "@/components/membership/AdminPayments";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CONSENT_DOCUMENTS } from "@/domain/account";
import { APP_ROLES, MEMBERSHIP_STATUSES, type AppRole, type MembershipStatus } from "@/domain/catalog";
import type { AdminMember } from "@/domain/types";
import { settingsQuery, useMe } from "@/hooks/use-club";
import { useModerateReport, useModerationReports } from "@/hooks/use-social";
import { useI18n } from "@/i18n";
import type { TranslationKey } from "@/i18n/en";
import type { Json } from "@/integrations/supabase/types";
import { errorKey } from "@/lib/errors";
import type { MatchCategory } from "@/lib/matching";
import * as platform from "@/services/platform";

export const Route = createFileRoute("/_authenticated/_app/admin")({
  // Convenience only: every admin read and action is checked again by the database.
  validateSearch:(s:Record<string,unknown>):{member?:string}=>typeof s["member"]==="string"?{member:s["member"]}:{},
  beforeLoad: ({ context }) => {
    if (!context.me.isStaff && !context.me.isModerator && !context.me.roles.includes("support_agent")) throw redirect({ to: "/home" });
  },
  head: () => ({ meta: [{ title: "Command Center — TWO STRANGERS" }] }),
  component: AdminPage,
});

const ASSIGNABLE_ROLES = APP_ROLES.filter((role) => role !== "member");
const VERIFY_KIND: Record<string, TranslationKey> = { phone: "verify.phone", photo: "verify.photo", identity: "verify.identity", manual_review: "verify.approval" };
const WEIGHT_LABEL: Record<MatchCategory, TranslationKey> = {
  intentions: "onb.intentions_title",
  interests: "onb.interests_label",
  values: "onb.values_label",
  travel: "onb.travel_label",
  lifestyle: "onb.lifestyle_label",
  languages: "onb.languages",
  location: "opt.field.location",
};

function useAdminAction<T>(fn: (input: T) => Promise<void>, successKey: TranslationKey) {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      toast.success(t(successKey));
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["admin"] }), queryClient.invalidateQueries({ queryKey: ["settings"] }), queryClient.invalidateQueries({ queryKey: ["cards"] })]);
    },
    onError: (error) => toast.error(t(errorKey(error))),
  });
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-3xl border bg-card p-6">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-2 font-display text-5xl">{value}</p>
    </div>
  );
}

function SettingRow({ id, title, text, children }: { id: string; title: string; text?: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-6 py-4">
      <div className="min-w-0">
        <Label htmlFor={id} className="text-base">
          {title}
        </Label>
        {text && <p className="mt-0.5 text-sm text-muted-foreground">{text}</p>}
      </div>
      {children}
    </div>
  );
}

function NumberSetting({ id, value, onSave }: { id: string; value: number; onSave: (value: number) => void }) {
  const [draft, setDraft] = useState(String(value));
  return <Input id={id} type="number" min={0} className="w-24" value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={() => Number(draft) !== value && draft !== "" && onSave(Number(draft))} />;
}

function TextSetting({ id, value, onSave }: { id: string; value: string; onSave: (value: string) => void }) {
  const [draft, setDraft] = useState(value);
  const clean = draft.trim();
  return <Input id={id} maxLength={40} value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={() => clean !== value && clean !== "" && onSave(clean)} />;
}

function AdminPage() {
  const me = useMe();
  const { t, opt, formatDate } = useI18n();
  const target=Route.useSearch().member
  const [search, setSearch] = useState(target??"");

  // Moderators see the reports only; everything else is for administrators and is refused by the database otherwise.
  const tabs = me.isStaff ? (["overview", "infrastructure", "members", "verification", "memberships", "payments", "concierge", "support", "reports", "settings", "audit"] as const) : (me.isModerator?(me.roles.includes("support_agent")?["reports","support"] as const:["reports"] as const):["support"] as const);
  const [activeTab, setActiveTab] = useState<string>(target&&me.isStaff?"members":tabs[0]);
  const members = useQuery({ queryKey: ["admin", "members"], queryFn: platform.fetchAdminMembers, enabled: me.isStaff });
  const verification = useQuery({ queryKey: ["admin", "verification"], queryFn: platform.fetchVerificationQueue, enabled: me.isStaff });
  const reports = useModerationReports(me.isModerator);
  const moderate = useModerateReport();
  const audit = useQuery({ queryKey: ["admin", "audit"], queryFn: platform.fetchAuditLog, enabled: me.isStaff });
  const settings = useQuery(settingsQuery);

  const referrals=useQuery({queryKey:["admin","referrals"],queryFn:()=>getReferrals(),enabled:me.isStaff,refetchInterval:30000})
  const referral=(id:string)=>referrals.data?.members.find(r=>r.guest===id)
  const blocked=(id:string)=>!!referrals.data?.blocked.includes(id)
  const toggleInvite=useAdminAction((member:string)=>manageReferrals({data:{member,block:!blocked(member)}}).then(()=>{}),"common.saved")
  const setStatus = useAdminAction((input: { id: string; status: MembershipStatus }) => platform.setMemberStatus(input.id, input.status), "admin.status_updated");
  const setRole = useAdminAction((input: { userId: string; role: AppRole; grant: boolean }) => platform.setMemberRole(input.userId, input.role, input.grant), "admin.role_updated");
  const setVerification = useAdminAction((input: { id: string; status: "approved" | "rejected" }) => platform.setVerificationStatus(input.id, input.status, me.userId), "common.saved");
  const setSetting = useAdminAction((input: { key: string; value: NonNullable<Json> }) => platform.updateSetting(input.key, input.value), "admin.setting_saved");

  const all = members.data ?? [];
  const byId = new Map<string, AdminMember>(all.map((m) => [m.id, m]));
  const real = all.filter((m) => !m.is_demo);
  const query = search.trim().toLowerCase();
  const filtered = real.filter((m) => !query || m.id===query || m.display_name.toLowerCase().includes(query) || (m.email ?? "").toLowerCase().includes(query));
  const queue = (verification.data ?? []).filter((v) => v.kind!=="phone" && byId.get(v.profile_id)?.is_demo===false);
  const name = (id: string | null) => (id ? (byId.get(id)?.display_name ?? "—") : "—");
  const openReports = (reports.data ?? []).filter((r) => r.status === "open" || r.status === "reviewing");

  return (
    <div>
      <PageHeader title={t("admin.title")} subtitle={t("admin.subtitle")} />
      {me.isStaff&&<SafetyDesk mode="club"/>}<Tabs value={activeTab} onValueChange={setActiveTab}>
        <div className="-mx-5 overflow-x-auto px-5">
          <TabsList className="h-auto rounded-full p-1">
            {tabs.map((tab) => (
              <TabsTrigger key={tab} value={tab} className="rounded-full px-4 py-1.5">
                {t(`admin.tab_${tab}`)}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        {me.isStaff && <TabsContent value="infrastructure" className="mt-6"><InfrastructurePanel open={setActiveTab} /></TabsContent>}
        {(me.isStaff||me.roles.includes("support_agent"))&&<TabsContent value="support" className="mt-6"><HelpDesk team/></TabsContent>}
        <TabsContent value="overview" className="mt-6">{me.isStaff&&<TeamAccess/>}
          {members.isPending ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-32 rounded-3xl" />
              ))}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Stat label={t("admin.stat_members")} value={real.length} />
              <Stat label={t("admin.stat_approved")} value={real.filter((m) => m.status === "approved").length} />
              <Stat label={t("admin.stat_review")} value={real.filter((m) => m.status === "under_review" || m.status === "verification_pending").length} />
              <Stat label={t("admin.stat_suspended")} value={real.filter((m) => m.status === "suspended").length} />
              <Stat label={t("admin.stat_reports")} value={openReports.length} />
            </div>
          )}
        </TabsContent>

        <TabsContent value="members" className="mt-6 space-y-4">
          <Input aria-label={t("admin.search")} placeholder={t("admin.search")} className="h-11 max-w-sm rounded-full px-4" value={search} onChange={(e) => setSearch(e.target.value)} />
          {members.isPending ? (
            <Skeleton className="h-64 rounded-3xl" />
          ) : filtered.length === 0 ? (
            <EmptyState title={t("admin.members_empty")} />
          ) : (
            <div className="overflow-x-auto rounded-3xl border bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("admin.col_member")}</TableHead>
                    <TableHead>{t("admin.col_email")}</TableHead>
                    <TableHead>{t("admin.col_type")}</TableHead>
                    <TableHead>{t("admin.col_status")}</TableHead>
                    <TableHead>{t("admin.col_roles")}</TableHead>
                    <TableHead>{t("admin.col_joined")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((member) => (
                    <TableRow key={member.id}>
                      <TableCell className="font-medium">
                        <span className="flex items-center gap-2 whitespace-nowrap">
                          {member.display_name || "—"} {member.is_demo && <DemoBadge />}
                        </span>
                        {referrals.data&&<div className="text-xs">{referral(member.id)?.issuer?<p>{t("ref.by")} · {name(referral(member.id)?.issuer??null)}</p>:!referral(member.id)&&<p>{t("ref.missing")}</p>}
 {member.status==="approved"&&<Button size="sm" variant="ghost" disabled={toggleInvite.isPending} onClick={()=>toggleInvite.mutate(member.id)}>{t(blocked(member.id)?"ref.allow":"ref.block")}</Button>}</div>}
                        <span className="text-xs font-normal text-muted-foreground">{[member.age, member.city].filter(Boolean).join(" · ")}</span>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{member.email ?? "—"}</TableCell>
                      <TableCell>{t(member.account_type === "couple" ? "onb.couple" : "onb.individual")}</TableCell>
                      <TableCell>
                        <Select value={member.status} disabled={member.is_demo || setStatus.isPending} onValueChange={(status) => setStatus.mutate({ id: member.id, status: status as MembershipStatus })}>
                          <SelectTrigger aria-label={t("admin.col_status")} className="h-8 w-48">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {MEMBERSHIP_STATUSES.map((status) => (
                              <SelectItem disabled={status==="approved"&&!referral(member.id)} key={status} value={status}>
                                {opt("status", status)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        {member.is_demo ? (
                          "—"
                        ) : (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="outline" size="sm" disabled={!me.isSuperAdmin} title={me.isSuperAdmin ? undefined : t("admin.only_super")} className="max-w-44 justify-start truncate">
                                {member.roles.filter((r) => r !== "member").map((r) => opt("role", r)).join(", ") || opt("role", "member")}
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="start">
                              {ASSIGNABLE_ROLES.map((role) => (
                                <DropdownMenuCheckboxItem key={role} checked={member.roles.includes(role)} disabled={setRole.isPending||(member.id===me.userId&&role==="super_admin")} onCheckedChange={(grant) => {if(window.confirm(t("team.confirm")+" "+member.display_name+" · "+(grant?"+":"−")+" "+opt("role",role)+"?"))setRole.mutate({ userId: member.id, role, grant: grant === true })}}>
                                  {opt("role", role)}
                                </DropdownMenuCheckboxItem>
                              ))}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(member.created_at)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="verification" className="mt-6 space-y-3">
          {verification.isPending || members.isPending ? (
            <Skeleton className="h-40 rounded-3xl" />
          ) : queue.length === 0 ? (
            <EmptyState title={t("admin.verification_empty")} />
          ) : (
            queue.map((item) => (
              <article key={item.id} className="grid gap-3 rounded-2xl border bg-card px-5 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                <div className="min-w-0">
                  <p className="truncate font-medium"><Link className="underline" to="/members/$memberId" params={{memberId:item.profile_id}}>{name(item.profile_id)}</Link></p>
                  <p className="text-sm text-muted-foreground">
                    {t(VERIFY_KIND[item.kind] ?? "verify.approval")} · {formatDate(item.created_at)}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" className="rounded-full" disabled={setVerification.isPending} onClick={() => setVerification.mutate({ id: item.id, status: "approved" })}>
                    {t("admin.approve")}
                  </Button>
                  <Button size="sm" variant="outline" className="rounded-full" disabled={setVerification.isPending} onClick={() => setVerification.mutate({ id: item.id, status: "rejected" })}>
                    {t("admin.reject")}
                  </Button>
                </div>
              </article>
            ))
          )}
        </TabsContent>

        {me.isStaff && (
          <TabsContent value="memberships" className="mt-6">
            {me.isSuperAdmin && <TrialSettings/>}
            <AdminMemberships members={real} membersPending={members.isPending} />
          </TabsContent>
        )}

        {me.isStaff && (
          <TabsContent value="payments" className="mt-6">
            <AdminPayments members={all} />
          </TabsContent>
        )}

        {me.isStaff && (
          <TabsContent value="concierge" className="mt-6">
            <AdminConcierge />
          </TabsContent>
        )}

        <TabsContent value="reports" className="mt-6 space-y-3">
          {reports.isPending ? (
            <Skeleton className="h-40 rounded-3xl" />
          ) : (reports.data ?? []).length === 0 ? (
            <EmptyState title={t("admin.reports_empty")} />
          ) : (
            (reports.data ?? []).map((report) => {
              const isOpen = report.status === "open" || report.status === "reviewing";
              return (
                <article key={report.id} data-testid="report-card" className="grid gap-3 rounded-2xl border bg-card px-5 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  <div className="min-w-0">
                    <p className="font-medium">
                      {report.target_name ?? "—"} · {opt("report", report.reason)} · {t(`admin.content.${report.content_kind}`)}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {t("admin.reported_by", { name: report.reporter_name ?? "—" })} · {formatDate(report.created_at)} · {report.status}
                      {report.content_status === "removed" && ` · ${t("admin.content_removed")}`}
                    </p>
                    {report.content_snapshot && <blockquote className="mt-2 whitespace-pre-line break-words border-l-2 border-champagne/60 pl-3 text-sm">{report.content_snapshot}</blockquote>}
                    {report.details && <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{report.details}</p>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {report.content_status === "visible" && (
                      <Button size="sm" variant="destructive" className="rounded-full" disabled={moderate.isPending} onClick={() => moderate.mutate({ reportId: report.id, action: "remove_content" })}>
                        {t("admin.remove_content")}
                      </Button>
                    )}
                    {report.content_status === "removed" && (
                      <Button size="sm" variant="outline" className="rounded-full" disabled={moderate.isPending} onClick={() => moderate.mutate({ reportId: report.id, action: "restore_content" })}>
                        {t("admin.restore_content")}
                      </Button>
                    )}
                    {isOpen && (
                      <>
                        <Button size="sm" className="rounded-full" disabled={moderate.isPending} onClick={() => moderate.mutate({ reportId: report.id, action: "resolve" })}>
                          {t("admin.resolve")}
                        </Button>
                        <Button size="sm" variant="outline" className="rounded-full" disabled={moderate.isPending} onClick={() => moderate.mutate({ reportId: report.id, action: "dismiss" })}>
                          {t("admin.dismiss")}
                        </Button>
                      </>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </TabsContent>

        <TabsContent value="settings" className="mt-6">
          {!settings.data ? (
            <Skeleton className="h-64 rounded-3xl" />
          ) : (
            <div className="divide-y rounded-3xl border bg-card px-6 py-2">
              <SettingRow id="set-manual" title={t("admin.set_manual")} text={t("admin.set_manual_text")}>
                <Switch id="set-manual" checked={settings.data.manualApproval} disabled />
              </SettingRow>
              <SettingRow id="set-limit" title={t("admin.set_daily_limit")}>
                <NumberSetting id="set-limit" value={settings.data.dailyRequestLimit} onSave={(value) => setSetting.mutate({ key: platform.SETTING_KEYS.dailyRequestLimit, value })} />
              </SettingRow>
              <SettingRow id="set-intro" title={t("admin.set_intro_min")}>
                <NumberSetting id="set-intro" value={settings.data.introMinLength} onSave={(value) => setSetting.mutate({ key: platform.SETTING_KEYS.introMinLength, value })} />
              </SettingRow>
              <SettingRow id="set-posts" title={t("admin.set_post_limit")}>
                <NumberSetting id="set-posts" value={settings.data.dailyPostLimit} onSave={(value) => setSetting.mutate({ key: platform.SETTING_KEYS.dailyPostLimit, value })} />
              </SettingRow>
              <SettingRow id="set-messages" title={t("admin.set_message_limit")}>
                <NumberSetting id="set-messages" value={settings.data.messagesPerMinute} onSave={(value) => setSetting.mutate({ key: platform.SETTING_KEYS.messagesPerMinute, value })} />
              </SettingRow>
              <SettingRow id="set-msg-requests" title={t("admin.set_message_requests")} text={t("admin.set_message_requests_text")}>
                <Switch id="set-msg-requests" checked={settings.data.messageRequestsEnabled} onCheckedChange={(value) => setSetting.mutate({ key: platform.SETTING_KEYS.messageRequestsEnabled, value })} />
              </SettingRow>
              <SettingRow id="set-msg-request-limit" title={t("admin.set_message_request_limit")}>
                <NumberSetting id="set-msg-request-limit" value={settings.data.dailyMessageRequestLimit} onSave={(value) => setSetting.mutate({ key: platform.SETTING_KEYS.dailyMessageRequestLimit, value })} />
              </SettingRow>
              <SettingRow id="set-msg-request-messages" title={t("admin.set_request_message_limit")}>
                <NumberSetting id="set-msg-request-messages" value={settings.data.requestMessageLimit} onSave={(value) => setSetting.mutate({ key: platform.SETTING_KEYS.requestMessageLimit, value })} />
              </SettingRow>
              <SettingRow id="set-group-size" title={t("admin.set_group_size")}>
                <NumberSetting id="set-group-size" value={settings.data.groupMaxMembers} onSave={(value) => setSetting.mutate({ key: platform.SETTING_KEYS.groupMaxMembers, value })} />
              </SettingRow>
              <SettingRow id="set-voice-seconds" title={t("admin.set_voice_seconds")}>
                <NumberSetting id="set-voice-seconds" value={settings.data.voiceMaxSeconds} onSave={(value) => setSetting.mutate({ key: platform.SETTING_KEYS.voiceMaxSeconds, value })} />
              </SettingRow>
              <SettingRow id="set-mentions" title={t("admin.set_max_mentions")}>
                <NumberSetting id="set-mentions" value={settings.data.maxMentions} onSave={(value) => setSetting.mutate({ key: platform.SETTING_KEYS.maxMentions, value })} />
              </SettingRow>
              <SettingRow id="set-ai" title={t("admin.set_ai")} text={t("admin.set_ai_text")}>
                <Switch id="set-ai" checked={settings.data.aiRecommendationsEnabled} onCheckedChange={(value) => setSetting.mutate({ key: platform.SETTING_KEYS.aiRecommendationsEnabled, value })} />
              </SettingRow>
              <SettingRow id="set-ai-limit" title={t("admin.set_ai_limit")} text={t("admin.set_ai_limit_text")}>
                <NumberSetting id="set-ai-limit" value={settings.data.aiDailyRecommendationLimit} onSave={(value) => setSetting.mutate({ key: platform.SETTING_KEYS.aiDailyRecommendationLimit, value })} />
              </SettingRow>
              <SettingRow id="set-presence" title={t("admin.set_presence")} text={t("admin.set_presence_text")}>
                <Switch id="set-presence" checked={settings.data.presenceEnabled} onCheckedChange={(value) => setSetting.mutate({ key: platform.SETTING_KEYS.presenceEnabled, value })} />
              </SettingRow>
              <SettingRow id="set-discovery" title={t("admin.set_discovery_limit")} text={t("admin.set_discovery_limit_text")}>
                <NumberSetting id="set-discovery" value={settings.data.discoveryBaseLimit} onSave={(value) => setSetting.mutate({ key: platform.SETTING_KEYS.discoveryBaseLimit, value })} />
              </SettingRow>
              <SettingRow id="sosBefore" title={t("sos.before")}>
 <NumberSetting id="sosBefore" value={settings.data.sosBefore} onSave={value=>Number.isInteger(value)&&value>=1&&value<=1440?setSetting.mutate({key:platform.SETTING_KEYS.sosBefore,value}):toast.error(t("sos.range"))}/>
 </SettingRow>
 <SettingRow id="sosEvent" title={t("sos.event")}>
 <NumberSetting id="sosEvent" value={settings.data.sosEvent} onSave={value=>Number.isInteger(value)&&value>=1&&value<=1440?setSetting.mutate({key:platform.SETTING_KEYS.sosEvent,value}):toast.error(t("sos.range"))}/>
 </SettingRow>
 <SettingRow id="sosQr" title={t("sos.qr")}>
 <NumberSetting id="sosQr" value={settings.data.sosQr} onSave={value=>Number.isInteger(value)&&value>=1&&value<=1440?setSetting.mutate({key:platform.SETTING_KEYS.sosQr,value}):toast.error(t("sos.range"))}/>
 </SettingRow>
 <SettingRow id="set-presence-minutes" title={t("admin.set_presence_minutes")} text={t("admin.set_presence_minutes_text")}>
                <NumberSetting id="set-presence-minutes" value={settings.data.presenceDurationMinutes} onSave={(value) => setSetting.mutate({ key: platform.SETTING_KEYS.presenceDurationMinutes, value })} />
              </SettingRow>
              <SettingRow id="set-presence-checkins" title={t("admin.set_presence_checkins")}>
                <NumberSetting id="set-presence-checkins" value={settings.data.presenceDailyCheckinLimit} onSave={(value) => setSetting.mutate({ key: platform.SETTING_KEYS.presenceDailyCheckinLimit, value })} />
              </SettingRow>
              <SettingRow id="set-presence-invites" title={t("admin.set_presence_invites")}>
                <NumberSetting id="set-presence-invites" value={settings.data.presenceDailyInviteLimit} onSave={(value) => setSetting.mutate({ key: platform.SETTING_KEYS.presenceDailyInviteLimit, value })} />
              </SettingRow>
              <SettingRow id="set-concierge-open" title={t("admin.set_concierge_open")}>
                <NumberSetting id="set-concierge-open" value={settings.data.conciergeMaxOpen} onSave={(value) => setSetting.mutate({ key: platform.SETTING_KEYS.conciergeMaxOpen, value })} />
              </SettingRow>
              <div className="py-4">
                <p className="text-base font-medium">{t("admin.set_legal_versions")}</p>
                <p className="mt-0.5 text-sm text-muted-foreground">{t("admin.set_legal_versions_text")}</p>
                <div className="mt-4 grid gap-4 sm:grid-cols-3">
                  {CONSENT_DOCUMENTS.map((document) => (
                    <div key={document} className="space-y-1.5">
                      <Label htmlFor={`legal-${document}`} className="text-xs text-muted-foreground">
                        {t(`legal.${document}`)}
                      </Label>
                      <TextSetting
                        id={`legal-${document}`}
                        value={settings.data.legalVersions[document]}
                        onSave={(value) => setSetting.mutate({ key: platform.SETTING_KEYS.legalVersions, value: { ...settings.data.legalVersions, [document]: value } })}
                      />
                    </div>
                  ))}
                </div>
              </div>
              <div className="py-4">
                <p className="text-base font-medium">{t("admin.set_weights")}</p>
                <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                  {(Object.keys(settings.data.matchWeights) as MatchCategory[]).map((category) => (
                    <div key={category} className="space-y-1.5">
                      <Label htmlFor={`w-${category}`} className="text-xs text-muted-foreground">
                        {t(WEIGHT_LABEL[category])}
                      </Label>
                      <NumberSetting
                        id={`w-${category}`}
                        value={settings.data.matchWeights[category]}
                        onSave={(value) => setSetting.mutate({ key: platform.SETTING_KEYS.matchWeights, value: { ...settings.data.matchWeights, [category]: value } })}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </TabsContent>

        <TabsContent value="audit" className="mt-6">
          {audit.isPending ? (
            <Skeleton className="h-64 rounded-3xl" />
          ) : (audit.data ?? []).length === 0 ? (
            <EmptyState title={t("admin.audit_empty")} />
          ) : (
            <div className="overflow-x-auto rounded-3xl border bg-card">
              <Table>
                <TableBody>
                  {(audit.data ?? []).map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell className="whitespace-nowrap text-muted-foreground">{new Date(entry.created_at).toLocaleString()}</TableCell>
                      <TableCell className="font-medium">{entry.action}</TableCell>
                      <TableCell className="text-muted-foreground">{entry.entity}</TableCell>
                      <TableCell>{name(entry.actor_id)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
