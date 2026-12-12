import {HelpDesk} from "@/components/admin/Team"
import {Invitations} from "@/components/members/Invitations"
import {ShortcutSettings} from "@/components/events/Safety"
import {ProfileMedia} from "@/components/members/ProfileMedia"
import { ProfileReviews } from "@/components/members/Meetings";
import { DataPanel } from "@/components/account/DataPanel";
import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Camera } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/common/controls";
import { MemberAvatar } from "@/components/members/MemberAvatar";
import { PlansPanel } from "@/components/recommendations/PlansPanel";
import { AboutFields, draftFromProfile, draftToUpdate, IntentionsField, PreferenceFields, StoryField, type ProfileDraft } from "@/components/members/ProfileFields";
import { VerificationProgress } from "@/components/members/VerificationProgress";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { VISIBILITY_FIELDS, VISIBILITY_LEVELS, type VisibilityLevel } from "@/domain/catalog";
import type { FieldVisibility } from "@/domain/types";
import { useMe } from "@/hooks/use-club";
import { useI18n } from "@/i18n";
import type { TranslationKey } from "@/i18n/en";
import { errorKey } from "@/lib/errors";
import { isValidPhoto, updateCouple, updateProfile, uploadAvatar } from "@/services/me";

export const Route = createFileRoute("/_authenticated/_app/profile")({
  head: () => ({ meta: [{ title: "Your profile — TWO STRANGERS" }] }),
  component: ProfilePage,
});

function Panel({ title, text, children }: { title?: string; text?: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl border bg-card p-4 sm:p-8">
      {title && <h2 className="text-2xl">{title}</h2>}
      {text && <p className="mt-1 text-sm text-muted-foreground">{text}</p>}
      <div className={title ? "mt-6" : ""}>{children}</div>
    </section>
  );
}

function useSaver() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const save = async (action: () => Promise<unknown>, successKey: TranslationKey = "common.saved") => {
    setBusy(true);
    try {
      await action();
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["me"] }), queryClient.invalidateQueries({ queryKey: ["cards"] })]);
      toast.success(t(successKey));
    } catch (cause) {
      toast.error(t(errorKey(cause)));
    } finally {
      setBusy(false);
    }
  };
  return { busy, save };
}

function VisibilitySelect({ id, value, onChange }: { id: string; value: VisibilityLevel; onChange: (value: VisibilityLevel) => void }) {
  const { opt } = useI18n();
  return (
    <Select value={value} onValueChange={(next) => onChange(next as VisibilityLevel)}>
      <SelectTrigger id={id} className="w-full sm:w-64">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {VISIBILITY_LEVELS.map((level) => (
          <SelectItem key={level} value={level}>
            {opt("visibility", level)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function ProfilePage() {
  const me = useMe();
  const { t, opt } = useI18n();
  const { busy, save } = useSaver();
  const fileInput = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<ProfileDraft>(() => draftFromProfile(me.profile));
  const [visibility, setVisibility] = useState<VisibilityLevel>(me.profile.visibility);
  const [fieldVisibility, setFieldVisibility] = useState<FieldVisibility>(() => (me.profile.field_visibility ?? {}) as FieldVisibility);
  const [allowMessageRequests, setAllowMessageRequests] = useState(me.profile.allow_message_requests);
  const [coupleName, setCoupleName] = useState(me.couple?.display_name ?? "");
  const [coupleBio, setCoupleBio] = useState(me.couple?.bio ?? "");
  const patch = (changes: Partial<ProfileDraft>) => setDraft((current) => ({ ...current, ...changes }));
  // Only non-sensitive, useful fields are included. Optional identity attributes never affect completion.
  const completion = [
    Boolean(me.profile.display_name?.trim()),
    Boolean(me.profile.avatar_url),
    Boolean(me.profile.city?.trim() && me.profile.country),
    Boolean(me.profile.languages?.length),
    Boolean(me.profile.intentions?.length),
    Boolean(me.profile.interests?.length),
    Boolean(me.profile.bio?.trim()),
  ];
  const completeCount = completion.filter(Boolean).length;
  const completionPercent = Math.round(100 * completeCount / completion.length);

  const onPhoto = (file: File | undefined) => {
    if (!file) return;
    if (!isValidPhoto(file)) return void toast.error(t("profile.photo_invalid"));
    void save(() => uploadAvatar(me.userId, file), "profile.photo_uploaded");
  };
  const saveProfile = () => {
    if (!draft.display_name.trim()) return void toast.error(t("onb.name_required"));
    if (draft.intentions.length === 0) return void toast.error(t("onb.intention_required"));
    void save(() => updateProfile(me.userId, draftToUpdate(draft)));
  };

  return (
    <div>
      <PageHeader title={t("profile.title")} subtitle={t("profile.subtitle")} />
      <section className="mb-5 rounded-3xl border bg-card p-4 sm:p-6" aria-label="Profile overview">
        <div className="flex items-center justify-between gap-3">
          <span className="min-w-0 truncate font-medium">{me.profile.display_name}</span>
          <span className="text-sm tabular-nums">{completionPercent}%</span>
        </div>
        <progress value={completeCount} max={completion.length} aria-label="Profile completion" className="mt-3 h-2 w-full accent-current" />
        <p className="mt-1 text-xs text-muted-foreground">{completeCount} / {completion.length} · {t("profile.title")}</p>
      </section>
      <Tabs defaultValue="profile">
        <div className="-mx-5 overflow-x-auto px-5">
          <TabsList className="h-auto rounded-full p-1">
            {(["profile", "privacy", ...(me.couple ? ["couple"] : []), "account"] as const).map((tab) => (
              <TabsTrigger key={tab} value={tab} className="min-h-11 rounded-full px-4 py-2">
                {t(`profile.tab_${tab}` as TranslationKey)}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="profile" className="mt-6 space-y-6">{me.status==="approved"&&<Invitations/>}
          <Panel>
            <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-5">
              <MemberAvatar name={me.profile.display_name} path={me.profile.avatar_url} className="size-24 text-[0.9rem]" />
              <div className="min-w-0">
                <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" aria-label={t("profile.photo_change")} onChange={(e) => (onPhoto(e.target.files?.[0]), (e.target.value = ""))} />
                <Button type="button" variant="outline" className="rounded-full" disabled={busy} onClick={() => fileInput.current?.click()}>
                  <Camera /> {t("profile.photo_change")}
                </Button>
                <p className="mt-2 text-xs text-muted-foreground">{t("profile.photo_hint")}</p>
              </div>
            </div>
          </Panel>
          <Panel title={t("onb.about_title")}>
            <AboutFields draft={draft} onChange={patch} />
          </Panel>
          <Panel title={t("onb.intentions_title")} text={t("onb.intentions_text")}>
            <IntentionsField draft={draft} onChange={patch} />
          </Panel>
          <Panel title={t("onb.interests_title")}>
            <PreferenceFields draft={draft} onChange={patch} />
          </Panel>
          <Panel title={t("onb.story_title")}>
            <StoryField draft={draft} onChange={patch} />
          </Panel>
          <div className="sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] z-10 flex justify-end lg:bottom-6">
            <Button type="button" className="h-11 rounded-full px-8 shadow-soft" disabled={busy} onClick={saveProfile}>
              {t("common.save")}
            </Button>
          </div>
          <Panel title={t("plans.title")} text={t("plans.text")}>
            <PlansPanel idPrefix="profile-plans" showForYouLink />
          </Panel>
          {me.status === "approved" && <><ProfileMedia own profile={me.entityId} photos={me.profile.photos}/><ProfileReviews profile={me.entityId} /></>}
        </TabsContent>

        <TabsContent value="privacy" className="mt-6 space-y-6">
          <Panel title={t("profile.visibility_title")}>
            <Label htmlFor="visibility" className="sr-only">
              {t("profile.visibility_title")}
            </Label>
            <VisibilitySelect id="visibility" value={visibility} onChange={setVisibility} />
          </Panel>
          <Panel title={t("profile.field_title")} text={t("profile.field_text")}>
            <ul className="divide-y">
              {VISIBILITY_FIELDS.map((field) => (
                <li key={field} className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  <Label htmlFor={`fv-${field}`}>{opt("field", field)}</Label>
                  <VisibilitySelect id={`fv-${field}`} value={fieldVisibility[field] ?? "members"} onChange={(level) => setFieldVisibility((current) => ({ ...current, [field]: level }))} />
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title={t("profile.contact_title")} text={t("profile.contact_text")}>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
              <Label htmlFor="allow-message-requests" className="font-normal">
                {t("profile.allow_message_requests")}
              </Label>
              <Switch id="allow-message-requests" checked={allowMessageRequests} onCheckedChange={setAllowMessageRequests} />
            </div>
          </Panel>
          <div className="flex justify-end">
            <Button type="button" className="h-11 rounded-full px-8" disabled={busy} onClick={() => void save(() => updateProfile(me.userId, { visibility, field_visibility: fieldVisibility, allow_message_requests: allowMessageRequests }))}>
              {t("common.save")}
            </Button>
          </div>
        </TabsContent>

        {me.couple && (
          <TabsContent value="couple" className="mt-6 space-y-6">
            <Panel title={me.couple.display_name} text={t("profile.couple_text")}>
              {me.couple.status === "active" ? (
                <p className="mb-6 text-sm text-muted-foreground">{t("profile.couple_partner", { name: me.partnerName ?? "—" })}</p>
              ) : (
                <p className="mb-6 text-sm">
                  {t("profile.couple_pending")} <code className="ml-1 rounded-lg bg-accent px-2 py-1 font-mono tracking-widest">{me.couple.invite_code}</code>
                </p>
              )}
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <Label htmlFor="couple-name">{t("profile.couple_shared_name")}</Label>
                  <Input id="couple-name" className="h-11" maxLength={80} value={coupleName} onChange={(e) => setCoupleName(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="couple-bio">{t("profile.couple_shared_bio")}</Label>
                  <Textarea id="couple-bio" rows={5} maxLength={1200} value={coupleBio} onChange={(e) => setCoupleBio(e.target.value)} />
                </div>
                <Button type="button" className="rounded-full px-6" disabled={busy || !coupleName.trim()} onClick={() => void save(() => updateCouple(me.couple!.id, { display_name: coupleName.trim(), bio: coupleBio.trim() || null }))}>
                  {t("common.save")}
                </Button>
              </div>
            </Panel>
          </TabsContent>
        )}

        <TabsContent value="account" className="mt-6 space-y-6">
          <Panel>
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">{t("profile.account_email")}</dt>
                <dd className="mt-1 truncate font-medium">{me.email}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t("profile.account_status")}</dt>
                <dd className="mt-1 font-medium">{opt("status", me.status)}</dd>
              </div>
            </dl>
          </Panel>
          <HelpDesk/><ShortcutSettings/><VerificationProgress me={me} />
          <DataPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}
