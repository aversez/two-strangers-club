import { useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { gallery, setAudience } from "@/lib/gallery.functions";
import { MemberPhoto } from "./MemberAvatar";
import { useMe } from "@/hooks/use-club";
import { usePostPhotoUrl } from "@/hooks/use-social";
import { PostComposer } from "@/components/community/PostComposer";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n";

function Media({ path, video }: { path: string; video: boolean }) {
  const url = usePostPhotoUrl(path);
  if (!url) return <div className="aspect-square bg-muted" />;
  return video ? (
    <video
      controls
      playsInline
      preload="metadata"
      className="max-h-[65vh] w-full rounded-xl bg-black"
      src={url}
    />
  ) : (
    <img className="w-full rounded-xl" loading="lazy" src={url} alt="" />
  );
}
export function ProfileMedia({
  profile,
  photos,
  own = false,
}: {
  profile: string;
  photos: string[] | null;
  own?: boolean;
}) {
  const { t, locale } = useI18n(),
    me = useMe(),
    qc = useQueryClient();
  const [tab, choose] = useState<"gallery" | "reels" | "posts">("gallery"),
    [filter, set] = useState(""),
    [oldest, sort] = useState(false),
    [limit, more] = useState(12);
  const query = useQuery({
    queryKey: ["feed", "profile", me.userId, profile],
    queryFn: () => gallery({ data: { profile } }),
    gcTime: 0,
  });
  const change = useMutation({
    mutationFn: (data: { id: string; visibility: "members" | "connections" }) =>
      setAudience({ data }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["feed"] }),
  });
  const items = (query.data ?? []).filter(
    (p) =>
      (tab === "posts" || (tab === "gallery" ? p.image_path : p.video_path)) &&
      p.body.toLowerCase().includes(filter.trim().toLowerCase()),
  );
  if (oldest) items.reverse();
  const images = tab === "gallery" && !filter.trim() ? (photos ?? []) : [];
  return (
    <section className="space-y-4 rounded-3xl border bg-card p-5">
      <div className="flex flex-wrap gap-2">
        {(["gallery", "reels", "posts"] as const).map((key) => (
          <Button
            key={key}
            className="rounded-full"
            variant={key === tab ? "default" : "outline"}
            aria-pressed={key === tab}
            onClick={() => {
              choose(key);
              more(12);
            }}
          >
            {t(`club.${key}`)}
          </Button>
        ))}
      </div>
      {own && (
        <details>
          <summary className="cursor-pointer text-sm text-champagne">
            + {t("club.publish")}
          </summary>
          <PostComposer spaces={[]} spaceLabel={(s) => s.name} />
        </details>
      )}
      <div className="flex gap-2">
        <Input
          type="search"
          value={filter}
          onChange={(e) => set(e.target.value)}
          placeholder={t("club.search")}
          aria-label={t("club.search")}
        />
        <Button variant="outline" onClick={() => sort(!oldest)}>
          {t(oldest ? "club.old" : "club.recent")}
        </Button>
      </div>
      {(query.isError || change.isError) && (
        <p role="alert">{t("common.error")}</p>
      )}
      {query.isSuccess && !items.length && !images.length && (
        <p className="text-sm text-muted-foreground">{t("club.empty")}</p>
      )}
      <div className={tab === "posts" ? "space-y-4" : "grid grid-cols-2 gap-3"}>
        {images.map((path) => (
          <MemberPhoto
            key={path}
            name=""
            path={path}
            className="aspect-square w-full rounded-xl object-cover"
          />
        ))}
        {items.slice(0, limit).map((p) => (
          <article
            key={p.id}
            className="min-w-0 space-y-2 border-b pb-3 text-sm"
          >
            {(p.image_path || p.video_path) && (
              <Media
                path={(p.video_path || p.image_path)!}
                video={!!p.video_path}
              />
            )}
            <p className="whitespace-pre-wrap break-words">{p.body}</p>
            <small>{new Date(p.created_at).toLocaleDateString(locale)}</small>
            {own && (
              <select
                className="block w-full rounded-md border bg-background p-2 text-xs"
                aria-label={t("community.visibility")}
                value={p.visibility}
                disabled={change.isPending}
                onChange={(e) =>
                  change.mutate({
                    id: p.id,
                    visibility: e.target.value as "members" | "connections",
                  })
                }
              >
                <option value="members">{t("community.vis_members")}</option>
                <option value="connections">
                  {t("community.vis_connections")}
                </option>
              </select>
            )}
          </article>
        ))}
      </div>
      {items.length > limit && (
        <Button onClick={() => more(limit + 12)}>{t("club.more")}</Button>
      )}
    </section>
  );
}
