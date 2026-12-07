import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { DELETE_CONFIRMATION, type AccountDeletionResult } from "@/domain/account";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { removeAccount } from "@/lib/account.server";

const UUID = /^[0-9a-f-]{36}$/i;

/** Permanently deletes the signed-in member's account. The database decides whether it may go (the last owner may not). */
export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ confirmation: z.literal(DELETE_CONFIRMATION) }).parse(input))
  .handler(async ({ context }): Promise<AccountDeletionResult> => {
    const prepared = await context.supabase.rpc("prepare_account_deletion");
    if (prepared.error) return { ok: false, code: prepared.error.message };
    const listed = (prepared.data as { conversation_ids?: unknown } | null)?.conversation_ids;
    const conversationIds = Array.isArray(listed) ? listed.filter((id): id is string => typeof id === "string" && UUID.test(id)) : [];
    await removeAccount(context.userId, conversationIds);
    return { ok: true };
  });
