import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { BOOKING_MODES, EVENT_AUDIENCES, EVENT_CATEGORIES, EVENT_STATUSES, type AdminEvent, type BookingMode, type EventAudience, type EventCategory, type EventInput, type EventStatus } from "@/domain/events";
import { useSaveEvent } from "@/hooks/use-events";
import { useI18n } from "@/i18n";
import type { OptionGroup } from "@/domain/catalog";
import { fromLocalInput, toLocalInput } from "@/lib/events";

/** The form keeps numbers and dates as the text the inputs hold; they are converted on save. */
type EventForm = Omit<EventInput, "capacity" | "price_cents" | "member_discount_percent" | "self_checkin_before_minutes" | "self_checkin_after_minutes"> & {
  capacity: string;
  price: string;
  discount: string;
  checkin_before: string;
  checkin_after: string;
};

const formSchema = z.object({
  title: z.string().trim().min(3).max(120),
  city: z.string().trim().min(1).max(80),
  starts_at: z.string().min(1),
  capacity: z.coerce.number().int().min(1).max(5000),
  price: z.coerce.number().min(0).max(100000),
  discount: z.coerce.number().int().min(0).max(90),
  checkin_before: z.coerce.number().int().min(0).max(1440),
  checkin_after: z.coerce.number().int().min(0).max(1440),
});

function initialForm(event: AdminEvent | null): EventForm {
  return {
    title: event?.title ?? "",
    summary: event?.summary ?? "",
    description: event?.description ?? "",
    category: event?.category ?? "private_dinner",
    is_signature: event?.is_signature ?? false,
    cover_image: event?.cover_image ?? "",
    city: event?.city ?? "",
    area: event?.area ?? "",
    starts_at: toLocalInput(event?.starts_at ?? null),
    ends_at: toLocalInput(event?.ends_at ?? null),
    registration_deadline: toLocalInput(event?.registration_deadline ?? null),
    capacity: event ? String(event.capacity) : "",
    price: event ? String(event.price_cents / 100) : "0",
    audience: event?.audience ?? "everyone",
    booking_mode: event?.booking_mode ?? "instant",
    requirements: event?.requirements ?? "",
    includes: event?.includes ?? "",
    cancellation_policy: event?.cancellation_policy ?? "",
    organizer_name: event?.organizer_name ?? "TWO STRANGERS",
    address: event?.address ?? "",
    arrival_notes: event?.arrival_notes ?? "",
    status: event?.status ?? "draft",
    discount: event ? String(event.member_discount_percent) : "0",
    early_access_until: toLocalInput(event?.early_access_until ?? null),
    is_exclusive: event?.is_exclusive ?? false,
    self_checkin: event ? event.checkin_code !== null : false,
    checkin_before: event ? String(event.self_checkin_before_minutes) : "60",
    checkin_after: event ? String(event.self_checkin_after_minutes) : "180",
  };
}

function Field({ id, label, children, wide = false }: { id: string; label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "space-y-1.5 sm:col-span-2" : "space-y-1.5"}>
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

function OptionSelect<T extends string>({ id, group, options, value, onChange }: { id: string; group: OptionGroup; options: readonly T[]; value: T; onChange: (value: T) => void }) {
  const { opt } = useI18n();
  return (
    <Select value={value} onValueChange={(next) => onChange(next as T)}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option} value={option}>
            {opt(group, option)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Create or edit an experience. `event` is null for a new one. */
export function EventEditorDialog({ event, onClose }: { event: AdminEvent | null; onClose: () => void }) {
  const { t } = useI18n();
  const [form, setForm] = useState<EventForm>(() => initialForm(event));
  const save = useSaveEvent();
  const set = <K extends keyof EventForm>(key: K, value: EventForm[K]) => setForm((current) => ({ ...current, [key]: value }));
  const text = (key: "title" | "summary" | "cover_image" | "city" | "area" | "organizer_name" | "capacity" | "price" | "starts_at" | "ends_at" | "registration_deadline" | "discount" | "early_access_until" | "checkin_before" | "checkin_after") => ({
    id: `event-${key}`,
    value: form[key],
    onChange: (changeEvent: { target: { value: string } }) => set(key, changeEvent.target.value),
  });
  const area = (key: "description" | "requirements" | "includes" | "cancellation_policy" | "address" | "arrival_notes") => ({
    id: `event-${key}`,
    value: form[key],
    onChange: (changeEvent: { target: { value: string } }) => set(key, changeEvent.target.value),
  });

  const submit = () => {
    const parsed = formSchema.safeParse(form);
    if (!parsed.success) {
      toast.error(t("error.EVENT_INVALID"));
      return;
    }
    const { capacity: _capacity, price: _price, discount: _discount, checkin_before: _before, checkin_after: _after, ...rest } = form;
    const input: EventInput = {
      ...rest,
      capacity: parsed.data.capacity,
      price_cents: Math.round(parsed.data.price * 100),
      starts_at: fromLocalInput(form.starts_at),
      ends_at: fromLocalInput(form.ends_at),
      registration_deadline: fromLocalInput(form.registration_deadline),
      early_access_until: fromLocalInput(form.early_access_until),
      member_discount_percent: parsed.data.discount,
      self_checkin_before_minutes: parsed.data.checkin_before,
      self_checkin_after_minutes: parsed.data.checkin_after,
    };
    save.mutate({ eventId: event?.id ?? null, event: input }, { onSuccess: onClose });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t(event ? "desk.form_edit_title" : "desk.form_new_title")}</DialogTitle>
          <DialogDescription>{t("desk.form_text")}</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(submitEvent) => {
            submitEvent.preventDefault();
            submit();
          }}
        >
          <Field id="event-title" label={t("desk.form.title")} wide>
            <Input {...text("title")} maxLength={120} required />
          </Field>
          <Field id="event-summary" label={t("desk.form.summary")} wide>
            <Input {...text("summary")} maxLength={240} />
          </Field>
          <Field id="event-description" label={t("desk.form.description")} wide>
            <Textarea {...area("description")} rows={4} maxLength={6000} />
          </Field>
          <Field id="event-category" label={t("desk.form.category")}>
            <OptionSelect<EventCategory> id="event-category" group="event_category" options={EVENT_CATEGORIES} value={form.category} onChange={(value) => set("category", value)} />
          </Field>
          <Field id="event-audience" label={t("desk.form.audience")}>
            <OptionSelect<EventAudience> id="event-audience" group="audience" options={EVENT_AUDIENCES} value={form.audience} onChange={(value) => set("audience", value)} />
          </Field>
          <Field id="event-city" label={t("desk.form.city")}>
            <Input {...text("city")} maxLength={80} required />
          </Field>
          <Field id="event-area" label={t("desk.form.area")}>
            <Input {...text("area")} maxLength={80} />
          </Field>
          <Field id="event-starts_at" label={t("desk.form.starts")}>
            <Input {...text("starts_at")} type="datetime-local" required />
          </Field>
          <Field id="event-ends_at" label={t("desk.form.ends")}>
            <Input {...text("ends_at")} type="datetime-local" />
          </Field>
          <Field id="event-registration_deadline" label={t("desk.form.deadline")}>
            <Input {...text("registration_deadline")} type="datetime-local" />
          </Field>
          <Field id="event-capacity" label={t("desk.form.capacity")}>
            <Input {...text("capacity")} type="number" min={1} max={5000} required />
          </Field>
          <Field id="event-price" label={t("desk.form.price")}>
            <Input {...text("price")} type="number" min={0} step="0.01" />
          </Field>
          <Field id="event-mode" label={t("desk.form.mode")}>
            <OptionSelect<BookingMode> id="event-mode" group="booking_mode" options={BOOKING_MODES} value={form.booking_mode} onChange={(value) => set("booking_mode", value)} />
          </Field>
          <Field id="event-organizer_name" label={t("desk.form.organizer")}>
            <Input {...text("organizer_name")} maxLength={80} />
          </Field>
          <Field id="event-cover_image" label={t("desk.form.cover")}>
            <Input {...text("cover_image")} inputMode="url" />
          </Field>
          <Field id="event-includes" label={t("desk.form.includes")} wide>
            <Textarea {...area("includes")} rows={2} />
          </Field>
          <Field id="event-requirements" label={t("desk.form.requirements")} wide>
            <Textarea {...area("requirements")} rows={2} />
          </Field>
          <Field id="event-cancellation_policy" label={t("desk.form.cancellation")} wide>
            <Textarea {...area("cancellation_policy")} rows={2} />
          </Field>
          <Field id="event-address" label={t("desk.form.address")} wide>
            <Textarea {...area("address")} rows={2} />
          </Field>
          <Field id="event-arrival_notes" label={t("desk.form.arrival")} wide>
            <Textarea {...area("arrival_notes")} rows={2} />
          </Field>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <Label htmlFor="event-signature">{t("desk.form.signature")}</Label>
            <Switch id="event-signature" checked={form.is_signature} onCheckedChange={(checked) => set("is_signature", checked)} />
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <Label htmlFor="event-exclusive">{t("desk.form.exclusive")}</Label>
            <Switch id="event-exclusive" checked={form.is_exclusive} onCheckedChange={(checked) => set("is_exclusive", checked)} />
          </div>
          <Field id="event-discount" label={t("desk.form.discount")}>
            <Input {...text("discount")} type="number" min={0} max={90} inputMode="numeric" />
          </Field>
          <Field id="event-early_access_until" label={t("desk.form.early_access")}>
            <Input {...text("early_access_until")} type="datetime-local" />
          </Field>
          <p className="text-xs text-muted-foreground sm:col-span-2">{t("desk.form.plan_hint")}</p>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:col-span-2">
            <Label htmlFor="event-self-checkin">{t("desk.form.self_checkin")}</Label>
            <Switch id="event-self-checkin" checked={form.self_checkin} onCheckedChange={(checked) => set("self_checkin", checked)} />
          </div>
          {form.self_checkin && (
            <>
              <Field id="event-checkin_before" label={t("desk.form.checkin_before")}>
                <Input {...text("checkin_before")} type="number" min={0} max={1440} inputMode="numeric" />
              </Field>
              <Field id="event-checkin_after" label={t("desk.form.checkin_after")}>
                <Input {...text("checkin_after")} type="number" min={0} max={1440} inputMode="numeric" />
              </Field>
            </>
          )}
          <Field id="event-status" label={t("desk.form.status")}>
            <OptionSelect<EventStatus> id="event-status" group="event_status" options={EVENT_STATUSES} value={form.status} onChange={(value) => set("status", value)} />
          </Field>
          {form.status === "cancelled" && event?.status !== "cancelled" && <p className="text-sm text-destructive sm:col-span-2">{t("desk.form.cancel_warning")}</p>}
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {t("common.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
