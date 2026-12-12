import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import type { BookingDecision, EventInput } from "@/domain/events";
import { useErrorToast } from "@/hooks/use-club";
import { NOTIFIES } from "@/hooks/use-push";
import { useI18n } from "@/i18n";
import * as events from "@/services/events";

const KEY = ["events"] as const;

export function useEvents() {
  return useQuery({ queryKey: [...KEY, "list"], refetchInterval:30000,queryFn: events.fetchEvents });
}

export function useEvent(eventId: string) {
  return useQuery({ queryKey: [...KEY, "detail", eventId], refetchInterval:15000,queryFn: () => events.fetchEvent(eventId), enabled: eventId !== "", retry: false });
}

export function useMyBookings(enabled: boolean) {
  return useQuery({ queryKey: [...KEY, "mine"], queryFn: events.fetchMyBookings, enabled });
}

function useEventsMutation<TInput, TResult>(mutationFn: (input: TInput) => Promise<TResult>, onDone: (result: TResult) => void, notifies = false) {
  const queryClient = useQueryClient();
  const onError = useErrorToast();
  return useMutation({
    ...(notifies ? { meta: NOTIFIES } : {}),
    mutationFn,
    onSuccess: async (result) => {
      onDone(result);
      await queryClient.invalidateQueries({ queryKey: KEY });
    },
    onError,
  });
}

export function useBookEvent(eventId: string) {
  const { t } = useI18n();
  return useEventsMutation(
    (note: string) => events.bookEvent(eventId, note),
    (status) => {
      if (status === "confirmed" || status === "applied" || status === "waitlisted" || status === "awaiting_payment") toast.success(t(`exp.toast.${status}`));
    },
  );
}

export function useCancelBooking() {
  const { t } = useI18n();
  return useEventsMutation(events.cancelBooking, () => toast.success(t("exp.toast.cancelled")), true);
}

// ---------- Events team ----------

export function useAdminEvents() {
  return useQuery({ queryKey: [...KEY, "admin"], queryFn: events.fetchAdminEvents });
}

export function useEventBookings(eventId: string) {
  return useQuery({ queryKey: [...KEY, "admin-bookings", eventId], queryFn: () => events.fetchEventBookings(eventId) });
}

export function useSaveEvent() {
  const { t } = useI18n();
  return useEventsMutation((input: { eventId: string | null; event: EventInput }) => events.saveEvent(input.eventId, input.event), () => toast.success(t("desk.saved")), true);
}

export function useDecideBooking() {
  const { t } = useI18n();
  return useEventsMutation((input: { bookingId: string; action: BookingDecision }) => events.decideBooking(input.bookingId, input.action), () => toast.success(t("desk.decided")), true);
}

export function useCheckIn(eventId: string) {
  const { t } = useI18n();
  return useEventsMutation(
    (input: { ticketCode: string; undo: boolean }) => events.checkIn(eventId, input.ticketCode, input.undo).then((result) => ({ ...result, undo: input.undo })),
    (result) => {
      if (result.undo) toast.success(t("desk.checkin_undone", { name: result.name }));
      else if (result.already) toast.info(t("desk.already_checked_in", { name: result.name }));
      else toast.success(t("desk.checked_in_toast", { name: result.name, seats: result.seats }));
    },
  );
}

export function useRenewCheckinCode() {
  const { t } = useI18n();
  return useEventsMutation(events.renewCheckinCode, () => toast.success(t("desk.code_renewed")));
}

export function useSelfCheckIn(eventId: string) {
  const { t } = useI18n();
  return useEventsMutation(
    (code: string) => events.selfCheckIn(eventId, code),
    (result) => toast.success(t(result === "already" ? "exp.checkin.already" : "exp.checkin.done")),
  );
}
