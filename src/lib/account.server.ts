import { eraseMeetings } from "./meeting-store.server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const PAGE = 1000;

/** Removes every file in one storage folder. */
async function emptyFolder(bucket: string, folder: string): Promise<void> {
  for (;;) {
    const listed = await supabaseAdmin.storage.from(bucket).list(folder, { limit: PAGE });
    if (listed.error) throw new Error(listed.error.message);
    const paths = listed.data.filter((entry) => entry.id !== null).map((entry) => `${folder}/${entry.name}`);
    if (paths.length === 0) return;
    const removed = await supabaseAdmin.storage.from(bucket).remove(paths);
    if (removed.error) throw new Error(removed.error.message);
    if (listed.data.length < PAGE) return;
  }
}

/**
 * Deletes a member's uploaded files and then their sign-in account; the database removes
 * everything that belongs to the profile with it. Call only for the verified caller.
 */
export async function removeAccount(userId: string, conversationIds: string[]): Promise<void> {
  await eraseMeetings(userId);
  await emptyFolder("profile-photos", userId);
  await emptyFolder("post-media", userId);
  for (const conversationId of conversationIds) await emptyFolder("chat-media", `${conversationId}/${userId}`);
  const deleted = await supabaseAdmin.auth.admin.deleteUser(userId);
  if (deleted.error) throw new Error(deleted.error.message);
}
