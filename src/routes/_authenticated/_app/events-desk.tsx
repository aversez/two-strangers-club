import {OptionEditor} from "@/components/events/Options"
import {GroupProgress} from "@/components/events/GroupProgress"
import { createFileRoute, redirect } from "@tanstack/react-router";
import { CalendarPlus, Plus } from "lucide-react";
import { useState } from "react";

import { DemoBadge, EmptyState, PageHeader } from "@/components/common/controls";
import { EventEditorDialog } from "@/components/events/EventEditorDialog";
import { EventGuestsDialog } from "@/components/events/EventGuestsDialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { AdminEvent } from "@/domain/events";
import { useAdminEvents } from "@/hooks/use-events";
import { useI18n } from "@/i18n";
import { eventDateTime } from "@/lib/events";

export const Route = createFileRoute("/_authenticated/_app/events-desk")({
  // Convenience only: every read and action here is checked again by the database.
  beforeLoad: ({ context }) => {
    if (!context.me.isEventManager) throw redirect({ to: "/home" });
  },
  head: () => ({ meta: [{ title: "Events desk — TWO STRANGERS" }, { name: "robots", content: "noindex" }] }),
  component: EventsDeskPage,
});

type Open = { kind: "new" } | { kind: "edit"; id: string } | { kind: "guests"; id: string } | null;

function EventsDeskPage() {
  const { t, opt, locale } = useI18n();
  const events = useAdminEvents();
  const [open, setOpen] = useState<Open>(null);
  const all = (events.data ?? []).filter(e=>!e.is_demo);
  // Looked up from the fresh list so an open dialog always shows current numbers.
  const selected: AdminEvent | null = open && open.kind !== "new" ? (all.find((event) => event.id === open.id) ?? null) : null;

  return (
    <div>
      <PageHeader
        title={t("desk.title")}
        subtitle={t("desk.subtitle")}
        action={
          <Button type="button" className="rounded-full" onClick={() => setOpen({ kind: "new" })}>
            <Plus /> {t("desk.new")}
          </Button>
        }
      />

      {events.isPending ? (
        <Skeleton className="h-64 rounded-3xl" />
      ) : events.isError ? (
        <EmptyState icon={<CalendarPlus />} title={t("common.error")} />
      ) : all.length === 0 ? (
        <EmptyState icon={<CalendarPlus />} title={t("desk.empty_title")} text={t("desk.empty_text")} />
      ) : (
        <div className="overflow-x-auto rounded-3xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("desk.col_event")}</TableHead>
                <TableHead>{t("desk.col_date")}</TableHead>
                <TableHead>{t("desk.col_status")}</TableHead>
                <TableHead className="text-right">{t("desk.col_booked")}</TableHead>
                <TableHead className="text-right">{t("desk.col_applied")}</TableHead>
                <TableHead className="text-right">{t("desk.col_waitlist")}</TableHead>
                <TableHead className="text-right">{t("desk.col_checked_in")}</TableHead>
                <TableHead className="text-right">{t("desk.col_actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {all.map((event) => (
                <TableRow key={event.id}>
                  <TableCell>
                    <span className="flex items-center gap-2 font-medium">
                      {event.title} {event.is_demo && <DemoBadge />}
                    </span>
                    <span className="text-sm text-muted-foreground">{event.city}</span><OptionEditor id={event.id}/>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{eventDateTime(event.starts_at, locale)}</TableCell>
                  <TableCell>{opt("event_status", event.status)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {event.seats_taken} / {event.capacity}<GroupProgress event={event}/>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{event.applied_count}</TableCell>
                  <TableCell className="text-right tabular-nums">{event.waitlist_count}</TableCell>
                  <TableCell className="text-right tabular-nums">{event.checked_in_count}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-2">
                      <Button type="button" size="sm" variant="outline" aria-label={`${t("desk.guests")}: ${event.title}`} onClick={() => setOpen({ kind: "guests", id: event.id })}>
                        {t("desk.guests")}
                      </Button>
                      <Button type="button" size="sm" variant="ghost" aria-label={`${t("desk.edit")}: ${event.title}`} onClick={() => setOpen({ kind: "edit", id: event.id })}>
                        {t("desk.edit")}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {open?.kind === "new" && <EventEditorDialog event={null} onClose={() => setOpen(null)} />}
      {open?.kind === "edit" && selected && <EventEditorDialog event={selected} onClose={() => setOpen(null)} />}
      {open?.kind === "guests" && selected && <EventGuestsDialog event={selected} onClose={() => setOpen(null)} />}
    </div>
  );
}
