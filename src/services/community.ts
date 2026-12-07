import type { CommunitySpace, FeedPost, NewPost, PostComment, ReactionKind } from "@/domain/social";
import { supabase } from "@/integrations/supabase/client";
import { ServiceError, unwrap } from "@/lib/errors";
import { isValidPhoto } from "@/services/me";

const POST_MEDIA_BUCKET = "post-media";

export interface FeedFilter {
  communityId: string | null;
  saved: boolean;
}

export async function fetchFeed(filter: FeedFilter): Promise<FeedPost[]> {
  const args = { _saved: filter.saved, ...(filter.communityId ? { _community: filter.communityId } : {}) };
  return (unwrap(await supabase.rpc("feed_posts", args)) ?? []) as unknown as FeedPost[];
}

export async function fetchSpaces(): Promise<CommunitySpace[]> {
  const [spaces, memberships] = await Promise.all([
    supabase.from("communities").select("id, slug, name, description").order("sort_order"),
    supabase.from("community_memberships").select("community_id"),
  ]);
  const joined = new Set((unwrap(memberships) ?? []).map((row) => row.community_id));
  return (unwrap(spaces) ?? []).map((space) => ({ ...space, joined: joined.has(space.id) }));
}

export async function setSpaceMembership(entityId: string, communityId: string, joined: boolean): Promise<void> {
  if (joined) {
    const { error } = await supabase.from("community_memberships").insert({ community_id: communityId, profile_id: entityId });
    if (error && error.code !== "23505") throw new ServiceError(error.message);
    return;
  }
  unwrap(await supabase.from("community_memberships").delete().eq("community_id", communityId).eq("profile_id", entityId));
}

/** Uploads into the member's private folder and returns the storage path stored on the post. */
export async function uploadPostPhoto(userId: string, file: File): Promise<string> {
  if (!isValidPhoto(file)) throw new ServiceError("PHOTO_INVALID");
  const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${userId}/${crypto.randomUUID()}.${extension}`;
  const upload = await supabase.storage.from(POST_MEDIA_BUCKET).upload(path, file, { contentType: file.type, upsert: false });
  if (upload.error) throw new ServiceError(upload.error.message);
  return path;
}

export async function signedPostPhotoUrl(path: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from(POST_MEDIA_BUCKET).createSignedUrl(path, 60 * 60);
  return error ? null : data.signedUrl;
}

export async function createPost(entityId: string, post: NewPost): Promise<void> {
  unwrap(
    await supabase.from("posts").insert({
      author_profile_id: entityId,
      kind: post.kind,
      body: post.body.trim(),
      community_id: post.communityId,
      visibility: post.visibility,
      poll_options: post.kind === "poll" ? post.pollOptions : [],
      image_path: post.imagePath,
    }),
  );
}

export async function deletePost(post: Pick<FeedPost, "id" | "image_path">): Promise<void> {
  unwrap(await supabase.from("posts").delete().eq("id", post.id));
  if (post.image_path) await supabase.storage.from(POST_MEDIA_BUCKET).remove([post.image_path]);
}

export async function setReaction(entityId: string, postId: string, kind: ReactionKind | null): Promise<void> {
  if (kind === null) {
    unwrap(await supabase.from("post_reactions").delete().eq("post_id", postId).eq("profile_id", entityId));
    return;
  }
  unwrap(await supabase.from("post_reactions").upsert({ post_id: postId, profile_id: entityId, kind }, { onConflict: "post_id,profile_id" }));
}

export async function setSaved(entityId: string, postId: string, saved: boolean): Promise<void> {
  if (saved) {
    const { error } = await supabase.from("saved_posts").insert({ post_id: postId, profile_id: entityId });
    if (error && error.code !== "23505") throw new ServiceError(error.message);
    return;
  }
  unwrap(await supabase.from("saved_posts").delete().eq("post_id", postId).eq("profile_id", entityId));
}

/** One vote per member and poll: choosing the same option again withdraws it. */
export async function votePoll(entityId: string, postId: string, optionIndex: number | null): Promise<void> {
  unwrap(await supabase.from("poll_votes").delete().eq("post_id", postId).eq("profile_id", entityId));
  if (optionIndex === null) return;
  unwrap(await supabase.from("poll_votes").insert({ post_id: postId, profile_id: entityId, option_index: optionIndex }));
}

export async function fetchComments(postId: string): Promise<PostComment[]> {
  return (unwrap(await supabase.rpc("post_comments", { _post_id: postId })) ?? []) as unknown as PostComment[];
}

export async function addComment(entityId: string, postId: string, body: string, parentId: string | null): Promise<void> {
  unwrap(await supabase.from("comments").insert({ post_id: postId, author_profile_id: entityId, body: body.trim(), parent_id: parentId }));
}

export async function deleteComment(commentId: string): Promise<void> {
  unwrap(await supabase.from("comments").delete().eq("id", commentId));
}
