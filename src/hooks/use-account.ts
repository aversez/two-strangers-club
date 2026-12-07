import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";

import { DELETE_CONFIRMATION, type ConsentDocument } from "@/domain/account";
import { useErrorToast, useMe } from "@/hooks/use-club";
import { useI18n } from "@/i18n";
import { supabase } from "@/integrations/supabase/client";
import { deleteMyAccount } from "@/lib/account.functions";
import { ServiceError } from "@/lib/errors";
import * as account from "@/services/account";

const KEY = ["account"] as const;

export function useConsentHistory() {
  const me = useMe();
  return useQuery({ queryKey: [...KEY, "consents", me.userId], queryFn: () => account.fetchConsentHistory(me.userId) });
}

export function useAcceptDocuments() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const onError = useErrorToast();
  return useMutation({
    mutationFn: (documents: ConsentDocument[]) => account.acceptDocuments(documents),
    onSuccess: async () => {
      toast.success(t("data.consent_saved"));
      await queryClient.invalidateQueries({ queryKey: KEY });
    },
    onError,
  });
}

export function usePrepareExport() {
  const onError = useErrorToast();
  return useMutation({ mutationFn: account.exportMyData, onError });
}

/** Deletes the account for good, then leaves the signed-in area. */
export function useDeleteAccount() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const onError = useErrorToast();
  const remove = useServerFn(deleteMyAccount);
  return useMutation({
    mutationFn: async () => {
      const result = await remove({ data: { confirmation: DELETE_CONFIRMATION } });
      if (!result.ok) throw new ServiceError(result.code);
    },
    onSuccess: async () => {
      await queryClient.cancelQueries();
      // The account no longer exists, so only this device's copy of the session is cleared.
      await supabase.auth.signOut({ scope: "local" });
      queryClient.clear();
      toast.success(t("data.delete_done"));
      await navigate({ to: "/", replace: true });
    },
    onError,
  });
}
