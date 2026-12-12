import { ImagePlus, Plus, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { MentionSuggestions, useMentionInput } from "@/components/community/Mentions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { POST_KINDS, type CommunitySpace, type PostKind, type PostVisibility } from "@/domain/social";
import { useCreatePost } from "@/hooks/use-social";
import { useI18n } from "@/i18n";
import { isValidVideo, VIDEO_TYPES } from "@/services/community";
import { isValidPhoto } from "@/services/me";

const NO_SPACE = "none";
const MAX_POLL_OPTIONS = 6;

export function PostComposer({ spaces, spaceLabel, travelPoll=false }: { travelPoll?:boolean; spaces: CommunitySpace[]; spaceLabel: (space: CommunitySpace) => string }) {
  const { t, opt } = useI18n();
  const create = useCreatePost();
  const fileInput = useRef<HTMLInputElement>(null);
  const [body, setBody] = useState("");
  const [kind, setKind] = useState<PostKind>(travelPoll?"poll":"text");
  const [spaceId, setSpaceId] = useState(NO_SPACE);
  const [visibility, setVisibility] = useState<PostVisibility>("members");
  const [options, setOptions] = useState(["", ""]);
  const [photo, setPhoto] = useState<File | null>(null);
  const [video, setVideo] = useState<File | null>(null);
  const mentions = useMentionInput(body, setBody);

  const photoPreview = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);
  useEffect(() => () => void (photoPreview && URL.revokeObjectURL(photoPreview)), [photoPreview]);
  const videoPreview = useMemo(() => (video ? URL.createObjectURL(video) : null), [video]);
  useEffect(() => () => void (videoPreview && URL.revokeObjectURL(videoPreview)), [videoPreview]);

  const pollOptions = options.map((option) => option.trim()).filter(Boolean);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!body.trim()) return;
    if (kind === "poll" && pollOptions.length < 2) return void toast.error(t("community.poll_needs_options"));
    create.mutate(
      { post: { kind, body:travelPoll?"#ClubTravel "+body:body, communityId: spaceId === NO_SPACE ? null : spaceId, visibility, pollOptions, mentionIds: mentions.mentionIds() }, photo, video },
      {
        onSuccess: () => {
          setBody("");
          setKind(travelPoll?"poll":"text");
          setOptions(["", ""]);
          setPhoto(null);
          setVideo(null);
          mentions.reset();
        },
      },
    );
  };

  /** One attachment per post: choosing a photo replaces a video and the other way round. */
  const pickMedia = (file: File | undefined) => {
    if (!file) return;
    if (file.type.startsWith("video/")) {
      if (!isValidVideo(file)) return void toast.error(t("error.VIDEO_INVALID"));
      setVideo(file);
      setPhoto(null);
      return;
    }
    if (!isValidPhoto(file)) return void toast.error(t("error.PHOTO_INVALID"));
    setPhoto(file);
    setVideo(null);
  };

  return (
    <form onSubmit={submit} className="rounded-3xl border bg-card p-6" aria-label={t("community.compose_label")}>
      <Label htmlFor="post-body" className="sr-only">
        {t("community.compose_label")}
      </Label>
      <Textarea id="post-body" rows={3} maxLength={travelPoll?2988:3000} value={body} placeholder={t("community.compose_placeholder")} onChange={(event) => {
          setBody(event.target.value);
          mentions.track(event.target.value, event.target.selectionStart);
        }} className="resize-none border-0 bg-transparent p-0 text-base shadow-none focus-visible:ring-0" />

      <MentionSuggestions suggestions={mentions.suggestions} onPick={mentions.pick} />

      {kind === "poll" && (
        <div className="mt-4 space-y-2">
          {options.map((option, index) => (
            <Input
              key={index}
              value={option}
              maxLength={80}
              aria-label={t("community.poll_option", { n: index + 1 })}
              placeholder={t("community.poll_option", { n: index + 1 })}
              onChange={(event) => setOptions((current) => current.map((value, i) => (i === index ? event.target.value : value)))}
            />
          ))}
          {options.length < MAX_POLL_OPTIONS && (
            <Button type="button" variant="ghost" size="sm" onClick={() => setOptions((current) => [...current, ""])}>
              <Plus /> {t("community.add_option")}
            </Button>
          )}
        </div>
      )}

      {photo && photoPreview && (
        <div className="relative mt-4 w-fit">
          <img src={photoPreview} alt={photo.name} data-testid="post-photo-preview" className="max-h-64 rounded-2xl object-cover" />
          <Button type="button" variant="secondary" size="icon" className="absolute right-2 top-2 size-8 rounded-full" aria-label={t("community.remove_photo")} onClick={() => setPhoto(null)}>
            <X />
          </Button>
        </div>
      )}

      {video && videoPreview && (
        <div className="relative mt-4 w-fit">
          <video src={videoPreview} controls muted playsInline data-testid="post-video-preview" className="max-h-64 rounded-2xl" />
          <Button type="button" variant="secondary" size="icon" className="absolute right-2 top-2 size-8 rounded-full" aria-label={t("community.remove_video")} onClick={() => setVideo(null)}>
            <X />
          </Button>
        </div>
      )}

      <div className="mt-5 grid gap-3 border-t pt-5 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="post-kind" className="text-xs text-muted-foreground">
            {t("community.kind")}
          </Label>
          <Select disabled={travelPoll} value={kind} onValueChange={(value) => setKind(value as PostKind)}>
            <SelectTrigger id="post-kind" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {POST_KINDS.map((slug) => (
                <SelectItem key={slug} value={slug}>
                  {opt("post_kind", slug)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="post-space" className="text-xs text-muted-foreground">
            {t("community.space")}
          </Label>
          <Select value={spaceId} onValueChange={setSpaceId}>
            <SelectTrigger id="post-space" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_SPACE}>{t("community.space_none")}</SelectItem>
              {spaces.map((space) => (
                <SelectItem key={space.id} value={space.id}>
                  {spaceLabel(space)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="post-visibility" className="text-xs text-muted-foreground">
            {t("community.visibility")}
          </Label>
          <Select disabled={travelPoll} value={visibility} onValueChange={(value) => setVisibility(value as PostVisibility)}>
            <SelectTrigger id="post-visibility" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="members">{t("community.vis_members")}</SelectItem>
              <SelectItem value="connections">{t("community.vis_connections")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3">
        <input ref={fileInput} type="file" accept={["image/jpeg", "image/png", "image/webp", ...VIDEO_TYPES].join(",")} className="sr-only" tabIndex={-1} aria-hidden="true" data-testid="post-photo-input" onChange={(event) => {
          pickMedia(event.target.files?.[0]);
          event.target.value = "";
        }} />
        <Button type="button" variant="ghost" size="sm" className="rounded-full" onClick={() => fileInput.current?.click()}>
          <ImagePlus /> {t("community.add_media")}
        </Button>
        <Button type="submit" className="rounded-full px-6" disabled={!body.trim() || create.isPending}>
          {create.isPending ? t("common.loading") : t("community.publish")}
        </Button>
      </div>
    </form>
  );
}
