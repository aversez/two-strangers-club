import { createFileRoute } from "@tanstack/react-router";
import { Lock, UsersRound } from "lucide-react";
import { useState } from "react";

import { EmptyState, PageHeader } from "@/components/common/controls";
import { PostCard } from "@/components/community/PostCard";
import { PostComposer } from "@/components/community/PostComposer";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { CommunitySpace } from "@/domain/social";
import { useMe } from "@/hooks/use-club";
import { useFeed, useSpaces, useToggleSpace } from "@/hooks/use-social";
import { useI18n } from "@/i18n";
import { en, type TranslationKey } from "@/i18n/en";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/_app/community")({
  head: () => ({ meta: [{ title: "Community — TWO STRANGERS" }, { name: "robots", content: "noindex" }] }),
  component: CommunityPage,
});

type Filter = { kind: "all" } | { kind: "saved" } | { kind: "following" } | { kind: "space"; id: string };

function CommunityPage() {
  const me = useMe();
  const { t } = useI18n();
  const approved = me.status === "approved";
  const [filter, setFilter] = useState<Filter>({ kind: "all" });
  const spaces = useSpaces(approved);
  const feed = useFeed({ communityId: filter.kind === "space" ? filter.id : null, saved: filter.kind === "saved", following: filter.kind === "following" }, approved);
  const toggleSpace = useToggleSpace();

  /** Built-in spaces are translated; spaces added later show the name stored with them. */
  const spaceText = (space: CommunitySpace, part: "name" | "text") => {
    const key = `space.${space.slug}.${part}`;
    return key in en ? t(key as TranslationKey) : part === "name" ? space.name : space.description;
  };

  if (!approved) {
    return (
      <div>
        <PageHeader title={t("community.title")} subtitle={t("community.subtitle")} />
        <EmptyState icon={<Lock />} title={t("community.locked_title")} text={t("community.locked_text")} />
      </div>
    );
  }

  const chip = (active: boolean) => cn("shrink-0 rounded-full border px-4 py-1.5 text-sm transition-colors hover:border-champagne", active ? "border-foreground bg-foreground text-background" : "text-muted-foreground");
  const allSpaces = spaces.data ?? [];

  return (
    <div>
      <PageHeader title={t("community.title")} subtitle={t("community.subtitle")} />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-5">
          <PostComposer spaces={allSpaces} spaceLabel={(space) => spaceText(space, "name")} />

          <div role="group" aria-label={t("community.filter_label")} className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
            <button type="button" aria-pressed={filter.kind === "all"} className={chip(filter.kind === "all")} onClick={() => setFilter({ kind: "all" })}>
              {t("community.filter_all")}
            </button>
            <button type="button" aria-pressed={filter.kind === "saved"} className={chip(filter.kind === "saved")} onClick={() => setFilter({ kind: "saved" })}>
              {t("community.filter_saved")}
            </button>
            <button type="button" aria-pressed={filter.kind === "following"} className={chip(filter.kind === "following")} onClick={() => setFilter({ kind: "following" })}>
              {t("community.filter_following")}
            </button>
            {allSpaces.map((space) => {
              const active = filter.kind === "space" && filter.id === space.id;
              return (
                <button key={space.id} type="button" aria-pressed={active} className={chip(active)} onClick={() => setFilter({ kind: "space", id: space.id })}>
                  {spaceText(space, "name")}
                </button>
              );
            })}
          </div>

          {feed.isPending ? (
            <div className="space-y-5">
              <Skeleton className="h-44 rounded-3xl" />
              <Skeleton className="h-44 rounded-3xl" />
            </div>
          ) : feed.isError ? (
            <EmptyState title={t("common.error")} action={<Button onClick={() => void feed.refetch()}>{t("common.retry")}</Button>} />
          ) : feed.data.length === 0 ? (
            <EmptyState icon={<UsersRound />} title={t("community.empty_title")} text={t(filter.kind === "following" ? "community.empty_following" : "community.empty_text")} />
          ) : (
            feed.data.map((post) => {
              const space = allSpaces.find((item) => item.id === post.community_id);
              return <PostCard key={post.id} post={post} spaceName={space ? spaceText(space, "name") : post.community_name} />;
            })
          )}
        </div>

        <aside aria-labelledby="spaces-title" className="h-fit rounded-3xl border bg-card p-6">
          <h2 id="spaces-title" className="text-2xl">
            {t("community.spaces")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("community.spaces_text")}</p>
          {spaces.isPending ? (
            <Skeleton className="mt-5 h-48 rounded-2xl" />
          ) : (
            <ul className="mt-5 space-y-4">
              {allSpaces.map((space) => (
                <li key={space.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{spaceText(space, "name")}</p>
                    <p className="text-xs text-muted-foreground">{spaceText(space, "text")}</p>
                  </div>
                  <Button type="button" size="sm" variant={space.joined ? "ghost" : "outline"} className="rounded-full" disabled={toggleSpace.isPending} onClick={() => toggleSpace.mutate({ communityId: space.id, joined: !space.joined })}>
                    {t(space.joined ? "community.leave" : "community.join")}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
