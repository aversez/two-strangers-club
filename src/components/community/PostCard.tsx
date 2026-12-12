import {InlineAction} from "@/components/admin/Team"
import { Link } from "@tanstack/react-router";
import { Bookmark, Heart, Lightbulb, MessageCircle, MoreHorizontal, Sparkles, ThumbsUp, type LucideIcon } from "lucide-react";
import { useState, type FormEvent } from "react";

import { DemoBadge } from "@/components/common/controls";
import { MentionSuggestions, MentionText, useMentionInput } from "@/components/community/Mentions";
import { MemberAvatar } from "@/components/members/MemberAvatar";
import { ReportDialog } from "@/components/members/MemberDialogs";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { REACTION_KINDS, type FeedPost, type PostComment, type ReactionKind } from "@/domain/social";
import { useAddComment, useComments, useDeleteComment, useDeletePost, usePostPhotoUrl, useReact, useSavePost, useVotePoll } from "@/hooks/use-social";
import { useI18n } from "@/i18n";
import { timeAgo } from "@/lib/time";
import { cn } from "@/lib/utils";

const REACTION_ICON: Record<ReactionKind, LucideIcon> = { like: ThumbsUp, love: Heart, inspiring: Sparkles, curious: Lightbulb };

function AuthorLink({ id, name, isMine }: { id: string; name: string; isMine: boolean }) {
  const className = "truncate font-medium hover:underline";
  return isMine ? (
    <Link to="/profile" className={className}>
      {name}
    </Link>
  ) : (
    <Link to="/members/$memberId" params={{ memberId: id }} className={className}>
      {name}
    </Link>
  );
}

function Poll({ post }: { post: FeedPost }) {
  const { t } = useI18n();
  const vote = useVotePoll();
  const total = post.poll_counts.reduce((sum, count) => sum + count, 0);
  return (
    <div className="mt-4 space-y-2">
      {post.poll_options.map((option, index) => {
        const count = post.poll_counts[index] ?? 0;
        const share = total === 0 ? 0 : Math.round((count / total) * 100);
        const mine = post.my_vote === index;
        return (
          <button
            key={option}
            type="button"
            aria-pressed={mine}
            disabled={vote.isPending}
            onClick={() => vote.mutate({ postId: post.id, optionIndex: mine ? null : index })}
            className={cn("relative block w-full overflow-hidden rounded-xl border px-4 py-2.5 text-left text-sm transition-colors hover:border-champagne", mine && "border-champagne")}
          >
            <span aria-hidden="true" className="absolute inset-y-0 left-0 bg-accent" style={{ width: `${share}%` }} />
            <span className="relative grid grid-cols-[minmax(0,1fr)_auto] gap-3">
              <span className="min-w-0">{option}</span>
              <span className="tabular-nums text-muted-foreground">{share}%</span>
            </span>
          </button>
        );
      })}
      <p className="text-xs text-muted-foreground">{t("community.votes", { count: total })}</p>
    </div>
  );
}

function CommentRow({ comment, onReply, isReply }: { comment: PostComment; onReply: (comment: PostComment) => void; isReply: boolean }) {
  const { t, locale } = useI18n();
  const remove = useDeleteComment();
  return (
    <li className={cn("grid grid-cols-[auto_minmax(0,1fr)] gap-3", isReply && "ml-11")}>
      <MemberAvatar name={comment.author_name} path={comment.author_avatar} className="size-8" />
      <div className="min-w-0">
        <div className="rounded-2xl bg-accent/60 px-4 py-2.5">
          <p className="flex items-center gap-2 text-sm">
            <AuthorLink id={comment.author_id} name={comment.author_name} isMine={comment.is_mine} />
            {comment.author_is_demo && <DemoBadge />}
          </p>
          <MentionText body={comment.body} mentions={comment.mentions} className="mt-0.5 whitespace-pre-line break-words text-sm" />
        </div>
        <div className="mt-1 flex items-center gap-3 px-2 text-xs text-muted-foreground">
          <span>{timeAgo(comment.created_at, locale)}</span>
          <button type="button" className="font-medium hover:text-foreground" onClick={() => onReply(comment)}>
            {t("community.reply")}
          </button>
          {!comment.is_mine&&<InlineAction kind="comment" id={comment.id}/>}{comment.is_mine ? (
            <button type="button" className="font-medium hover:text-foreground" disabled={remove.isPending} onClick={() => remove.mutate(comment.id)}>
              {t("community.delete")}
            </button>
          ) : (
            <ReportDialog
              targetId={comment.author_id}
              content={{ kind: "comment", id: comment.id }}
              trigger={
                <button type="button" className="font-medium hover:text-foreground">
                  {t("member.report")}
                </button>
              }
            />
          )}
        </div>
      </div>
    </li>
  );
}

function Comments({ post }: { post: FeedPost }) {
  const { t } = useI18n();
  const comments = useComments(post.id, true);
  const add = useAddComment();
  const [body, setBody] = useState("");
  const [replyTo, setReplyTo] = useState<PostComment | null>(null);
  const mentions = useMentionInput(body, setBody);
  const all = comments.data ?? [];
  const roots = all.filter((comment) => comment.parent_id === null || !all.some((other) => other.id === comment.parent_id));
  const inputId = `comment-${post.id}`;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!body.trim()) return;
    // Replies stay one level deep: answering a reply attaches to the same parent.
    const parentId = replyTo ? (replyTo.parent_id ?? replyTo.id) : null;
    add.mutate(
      { postId: post.id, body, parentId, mentionIds: mentions.mentionIds() },
      {
        onSuccess: () => {
          setBody("");
          setReplyTo(null);
          mentions.reset();
        },
      },
    );
  };

  return (
    <div className="mt-5 border-t pt-5">
      {comments.isPending ? (
        <Skeleton className="h-16 rounded-2xl" />
      ) : all.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("community.no_comments")}</p>
      ) : (
        <ul className="space-y-4">
          {roots.map((root) => (
            <li key={root.id} className="list-none">
              <ul className="space-y-3">
                <CommentRow comment={root} onReply={setReplyTo} isReply={false} />
                {all
                  .filter((comment) => comment.parent_id === root.id)
                  .map((reply) => (
                    <CommentRow key={reply.id} comment={reply} onReply={setReplyTo} isReply />
                  ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={submit} className="mt-5">
        {replyTo && (
          <p className="mb-2 flex items-center gap-3 text-xs text-muted-foreground">
            {t("community.replying_to", { name: replyTo.author_name })}
            <button type="button" className="font-medium hover:text-foreground" onClick={() => setReplyTo(null)}>
              {t("common.cancel")}
            </button>
          </p>
        )}
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
          <label htmlFor={inputId} className="sr-only">
            {t("community.comment_placeholder")}
          </label>
          <Input id={inputId} value={body} maxLength={1000} placeholder={t("community.comment_placeholder")} onChange={(event) => {
              setBody(event.target.value);
              mentions.track(event.target.value, event.target.selectionStart);
            }}
            className="rounded-full"
          />
          <Button type="submit" className="rounded-full" disabled={!body.trim() || add.isPending}>
            {t("common.send")}
          </Button>
        </div>
        <MentionSuggestions suggestions={mentions.suggestions} onPick={mentions.pick} />
      </form>
    </div>
  );
}

export function PostCard({ post, spaceName }: { post: FeedPost; spaceName: string | null }) {
  const { t, opt, locale } = useI18n();
  const react = useReact();
  const save = useSavePost();
  const remove = useDeletePost();
  const photoUrl = usePostPhotoUrl(post.image_path);
  const videoUrl = usePostPhotoUrl(post.video_path);
  const [showComments, setShowComments] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const ReactionIcon = post.my_reaction ? REACTION_ICON[post.my_reaction] : ThumbsUp;
  const meta = [opt("post_kind", post.kind), spaceName, post.visibility === "connections" ? t("community.connections_only") : null, timeAgo(post.created_at, locale)].filter(Boolean).join(" · ");

  return (
    <article data-testid="post-card" className="rounded-3xl border bg-card p-6">
      <header className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
        <MemberAvatar name={post.author_name} path={post.author_avatar} />
        <div className="min-w-0">
          <p className="flex items-center gap-2">
            <AuthorLink id={post.author_id} name={post.author_name} isMine={post.is_mine} />
            {post.author_is_demo && <DemoBadge />}
          </p>
          <p className="truncate text-xs text-muted-foreground">{meta}</p>
        </div>
        {!post.is_mine&&<InlineAction kind="post" id={post.id}/>}{post.is_mine ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="ghost" size="icon" aria-label={t("community.post_options")}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => setConfirmDelete(true)}>{t("community.delete")}</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <ReportDialog
            targetId={post.author_id}
            content={{ kind: "post", id: post.id }}
            trigger={
              <Button type="button" variant="ghost" size="sm" className="text-muted-foreground">
                {t("member.report")}
              </Button>
            }
          />
        )}
      </header>

      <MentionText body={post.body} mentions={post.mentions} className="mt-4 whitespace-pre-line break-words text-[0.95rem] leading-relaxed" />
      {post.image_path &&
        (photoUrl ? (
          <img src={photoUrl} alt={t("community.photo_alt", { name: post.author_name })} loading="lazy" className="mt-4 max-h-[32rem] w-full rounded-2xl object-cover" />
        ) : (
          <Skeleton className="mt-4 aspect-[4/3] w-full rounded-2xl" />
        ))}
      {post.video_path &&
        (videoUrl ? (
          <video src={videoUrl} controls playsInline preload="metadata" aria-label={t("community.video_alt", { name: post.author_name })} data-testid="post-video" className="mt-4 max-h-[32rem] w-full rounded-2xl bg-black" />
        ) : (
          <Skeleton className="mt-4 aspect-video w-full rounded-2xl" />
        ))}
      {post.kind === "poll" && post.poll_options.length > 0 && <Poll post={post} />}

      <footer className="mt-5 flex flex-wrap items-center gap-1">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="ghost" size="sm" className={cn("rounded-full", post.my_reaction && "text-champagne")} aria-label={post.my_reaction ? opt("reaction", post.my_reaction) : t("community.react")}>
              <ReactionIcon /> <span className="tabular-nums">{post.reaction_count}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {REACTION_KINDS.map((kind) => {
              const Icon = REACTION_ICON[kind];
              return (
                <DropdownMenuItem key={kind} onSelect={() => react.mutate({ postId: post.id, kind })}>
                  <Icon /> {opt("reaction", kind)}
                </DropdownMenuItem>
              );
            })}
            {post.my_reaction && <DropdownMenuItem onSelect={() => react.mutate({ postId: post.id, kind: null })}>{t("community.remove_reaction")}</DropdownMenuItem>}
          </DropdownMenuContent>
        </DropdownMenu>
        <Button type="button" variant="ghost" size="sm" className="rounded-full" aria-expanded={showComments} onClick={() => setShowComments((open) => !open)}>
          <MessageCircle /> {t("community.comments", { count: post.comment_count })}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={cn("ml-auto rounded-full", post.saved && "text-champagne")}
          aria-pressed={post.saved}
          aria-label={t(post.saved ? "community.unsave" : "community.save")}
          disabled={save.isPending}
          onClick={() => save.mutate({ postId: post.id, saved: !post.saved })}
        >
          <Bookmark className={cn(post.saved && "fill-current")} />
        </Button>
      </footer>

      {showComments && <Comments post={post} />}

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("community.delete_title")}</AlertDialogTitle>
            <AlertDialogDescription>{t("community.delete_text")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={() => remove.mutate(post)}>{t("community.delete")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </article>
  );
}
