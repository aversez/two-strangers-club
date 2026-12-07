import { ChipSelect } from "@/components/common/controls";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { COUNTRIES, GENDERS, INTENTIONS, INTERESTS, LANGUAGES, LIFESTYLE, PERSONALITY, PERSONAL_VALUES, RELATIONSHIP_STATUSES, TRAVEL_STYLES, type OptionGroup } from "@/domain/catalog";
import type { ProfileRow } from "@/domain/types";
import { useI18n } from "@/i18n";

export type ProfileDraft = Pick<
  ProfileRow,
  "display_name" | "gender" | "city" | "country" | "languages" | "profession" | "bio" | "relationship_status" | "personality" | "interests" | "lifestyle" | "travel_styles" | "personal_values" | "intentions"
>;

export function draftFromProfile(profile: ProfileRow): ProfileDraft {
  const { display_name, gender, city, country, languages, profession, bio, relationship_status, personality, interests, lifestyle, travel_styles, personal_values, intentions } = profile;
  return { display_name, gender, city, country, languages, profession, bio, relationship_status, personality, interests, lifestyle, travel_styles, personal_values, intentions };
}

interface FieldsProps {
  draft: ProfileDraft;
  onChange: (patch: Partial<ProfileDraft>) => void;
}

function OptionSelect({ id, group, options, value, onChange }: { id: string; group: OptionGroup; options: readonly string[]; value: string | null; onChange: (value: string) => void }) {
  const { t, opt } = useI18n();
  return (
    <Select value={value ?? ""} onValueChange={onChange}>
      <SelectTrigger id={id} className="h-11 w-full">
        <SelectValue placeholder={t("common.select")} />
      </SelectTrigger>
      <SelectContent>
        {options.map((slug) => (
          <SelectItem key={slug} value={slug}>
            {opt(group, slug)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function AboutFields({ draft, onChange }: FieldsProps) {
  const { t, opt } = useI18n();
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor="display_name">{t("onb.display_name")}</Label>
        <Input id="display_name" className="h-11" maxLength={60} value={draft.display_name} onChange={(e) => onChange({ display_name: e.target.value })} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="gender">{t("onb.gender")}</Label>
        <OptionSelect id="gender" group="gender" options={GENDERS} value={draft.gender} onChange={(gender) => onChange({ gender })} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="relationship">{t("onb.relationship")}</Label>
        <OptionSelect id="relationship" group="relationship" options={RELATIONSHIP_STATUSES} value={draft.relationship_status} onChange={(relationship_status) => onChange({ relationship_status })} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="city">{t("onb.city")}</Label>
        <Input id="city" className="h-11" maxLength={80} value={draft.city ?? ""} onChange={(e) => onChange({ city: e.target.value })} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="country">{t("onb.country")}</Label>
        <OptionSelect id="country" group="country" options={COUNTRIES} value={draft.country} onChange={(country) => onChange({ country })} />
      </div>
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor="profession">{t("onb.profession")}</Label>
        <Input id="profession" className="h-11" maxLength={80} value={draft.profession ?? ""} onChange={(e) => onChange({ profession: e.target.value })} />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label>{t("onb.languages")}</Label>
        <ChipSelect ariaLabel={t("onb.languages")} options={LANGUAGES} value={draft.languages} onChange={(languages) => onChange({ languages })} label={(s) => opt("language", s)} />
      </div>
    </div>
  );
}

export function IntentionsField({ draft, onChange }: FieldsProps) {
  const { t, opt } = useI18n();
  return <ChipSelect ariaLabel={t("onb.intentions_title")} options={INTENTIONS} value={draft.intentions} onChange={(intentions) => onChange({ intentions })} label={(s) => opt("intentions", s)} />;
}

export function PreferenceFields({ draft, onChange }: FieldsProps) {
  const { t, opt } = useI18n();
  const groups = [
    { key: "interests", label: t("onb.interests_label"), options: INTERESTS, group: "interests" },
    { key: "personal_values", label: t("onb.values_label"), options: PERSONAL_VALUES, group: "values" },
    { key: "travel_styles", label: t("onb.travel_label"), options: TRAVEL_STYLES, group: "travel" },
    { key: "lifestyle", label: t("onb.lifestyle_label"), options: LIFESTYLE, group: "lifestyle" },
    { key: "personality", label: t("onb.personality_label"), options: PERSONALITY, group: "personality" },
  ] as const;
  return (
    <div className="space-y-7">
      {groups.map(({ key, label, options, group }) => (
        <div key={key} className="space-y-2.5">
          <Label>{label}</Label>
          <ChipSelect ariaLabel={label} options={options} value={draft[key]} onChange={(next) => onChange({ [key]: next })} label={(s) => opt(group, s)} />
        </div>
      ))}
    </div>
  );
}

export function StoryField({ draft, onChange }: FieldsProps) {
  const { t } = useI18n();
  return (
    <div className="space-y-1.5">
      <Label htmlFor="bio">{t("onb.bio")}</Label>
      <Textarea id="bio" rows={6} maxLength={1200} placeholder={t("onb.bio_placeholder")} value={draft.bio ?? ""} onChange={(e) => onChange({ bio: e.target.value })} />
    </div>
  );
}

/** Normalises free-text fields before saving: trims and stores empty strings as null. */
export function draftToUpdate(draft: ProfileDraft) {
  const clean = (value: string | null) => (value && value.trim() ? value.trim() : null);
  return { ...draft, display_name: draft.display_name.trim(), city: clean(draft.city), profession: clean(draft.profession), bio: clean(draft.bio) };
}
