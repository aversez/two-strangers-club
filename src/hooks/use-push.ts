import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect } from "react";

import { dispatchPush } from "@/lib/push.functions";
import * as push from "@/services/push";

const DISPATCH_DELAY_MS = 400;

/** Mutations that make the database create notifications for other members carry this meta. */
export const NOTIFIES = { notifies: true } as const;

/** Push state of this device, with actions to switch it on and off. */
export function usePushDevice() {
  const queryClient = useQueryClient();
  const status = useQuery({ queryKey: ["push-status"], queryFn: () => push.pushStatus(), staleTime: Infinity });
  const enable = useMutation({ mutationFn: push.enablePush, onSuccess: (result) => queryClient.setQueryData(["push-status"], result) });
  const disable = useMutation({ mutationFn: push.disablePush, onSuccess: () => queryClient.setQueryData(["push-status"], push.pushStatus()) });
  return { status: status.data ?? null, enable, disable };
}

/** Delivers push notifications after the member's own actions and keeps this device registered. Mount once. */
export function usePushDispatch() {
  const queryClient = useQueryClient();
  const dispatch = useServerFn(dispatchPush);

  useEffect(() => {
    void push.refreshPush().catch(() => undefined);
  }, []);

  useEffect(() => {
    let timer: number | null = null;
    const unsubscribe = queryClient.getMutationCache().subscribe((event) => {
      if (event.type !== "updated" || event.action.type !== "success" || event.mutation.meta?.["notifies"] !== true) return;
      if (timer !== null) window.clearTimeout(timer);
      // Push is best effort: the in-app notification already exists.
      timer = window.setTimeout(() => void dispatch().catch(() => undefined), DISPATCH_DELAY_MS);
    });
    return () => {
      unsubscribe();
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [dispatch, queryClient]);
}
