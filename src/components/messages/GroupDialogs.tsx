import { useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent, type ReactNode } from "react";

import { DemoBadge } from "@/components/common/controls";
import { MemberAvatar } from "@/components/members/MemberAvatar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import type { ConversationSummary } from "@/domain/social";
import type { MemberCard } from "@/domain/types";
import { useConnections, useMe, useSettings } from "@/hooks/use-club";
import { useAddGroupMembers, useConversationMembers, useCreateGroup, useLeaveConversation } from "@/hooks/use-social";
import { useI18n } from "@/i18n";

const MIN_OTHER_MEMBERS = 2;

function ConnectionPicker({ cards, selected, onToggle, idPrefix }: { cards: MemberCard[]; selected: string[]; onToggle: (id: string) => void; idPrefix: string }) {
  return (
    <ul className="max-h-64 space-y-1 overflow-y-auto">
      {cards.map((card) => (
        <li key={card.id}>
          <Label htmlFor={`${idPrefix}-${card.id}`} className="grid cursor-pointer grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-3 rounded-xl px-2 py-2 font-normal hover:bg-accent">
            <Checkbox id={`${idPrefix}-${card.id}`} checked={selected.includes(card.id)} onCheckedChange={() => onToggle(card.id)} />
            <MemberAvatar name={card.display_name} path={card.avatar_url} className="size-8" />
            <span className="truncate">{card.display_name}</span>
          </Label>
        </li>
      ))}
    </ul>
  );
}

function useSelection() {
  const [selected, setSelected] = useState<string[]>([]);
  const toggle = (id: string) => setSelected((current) => (current.includes(id) ? current.filter((other) => other !== id) : [...current, id]));
  return { selected, toggle, clear: () => setSelected([]) };
}

export function NewGroupDialog({ trigger }: { trigger: ReactNode }) {
  const me = useMe();
  const { t } = useI18n();
  const navigate = useNavigate();
  const { data: settings } = useSettings();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const { selected, toggle, clear } = useSelection();
  const connections = useConnections(me.entityId);
  const create = useCreateGroup();
  const cards = connections.data ?? [];
  const maxOthers = (settings?.groupMaxMembers ?? 12) - 1;
  const valid = title.trim().length > 0 && selected.length >= MIN_OTHER_MEMBERS && selected.length <= maxOthers;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!valid) return;
    create.mutate(
      { title: title.trim(), memberIds: selected },
      {
        onSuccess: (conversationId) => {
          setOpen(false);
          setTitle("");
          clear();
          void navigate({ to: "/messages", search: { c: conversationId } });
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} className="space-y-5">
          <DialogHeader>
            <DialogTitle>{t("messages.group_new")}</DialogTitle>
            <DialogDescription>{t("messages.group_new_text", { max: maxOthers + 1 })}</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="group-title">{t("messages.group_name")}</Label>
            <Input id="group-title" value={title} maxLength={60} onChange={(event) => setTitle(event.target.value)} />
          </div>
          <div className="space-y-1.5">
            <p className="text-sm font-medium">{t("messages.group_pick")}</p>
            {connections.isPending ? (
              <Skeleton className="h-24 rounded-2xl" />
            ) : cards.length < MIN_OTHER_MEMBERS ? (
              <p className="text-sm text-muted-foreground">{t("messages.group_need_connections")}</p>
            ) : (
              <ConnectionPicker cards={cards} selected={selected} onToggle={toggle} idPrefix="new-group" />
            )}
          </div>
          <DialogFooter>
            <Button type="submit" className="rounded-full px-6" disabled={!valid || create.isPending}>
              {t("messages.group_create")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Who is in a group; its owner can add connections, anyone can leave. */
export function GroupMembersDialog({ conversation, trigger }: { conversation: ConversationSummary; trigger: ReactNode }) {
  const me = useMe();
  const { t } = useI18n();
  const navigate = useNavigate();
  const { data: settings } = useSettings();
  const [open, setOpen] = useState(false);
  const members = useConversationMembers(conversation.id, open);
  const connections = useConnections(me.entityId);
  const add = useAddGroupMembers(conversation.id);
  const leave = useLeaveConversation(conversation.id);
  const { selected, toggle, clear } = useSelection();
  const list = members.data ?? [];
  const candidates = (connections.data ?? []).filter((card) => !list.some((member) => member.id === card.id));
  const room = (settings?.groupMaxMembers ?? 12) - list.length;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{conversation.title}</DialogTitle>
          <DialogDescription>{t("messages.group_members", { count: conversation.member_count })}</DialogDescription>
        </DialogHeader>
        {members.isPending ? (
          <Skeleton className="h-32 rounded-2xl" />
        ) : (
          <ul className="max-h-56 space-y-1 overflow-y-auto" data-testid="group-members">
            {list.map((member) => (
              <li key={member.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-2 py-2">
                <MemberAvatar name={member.name} path={member.avatar} className="size-8" />
                <span className="flex min-w-0 items-center gap-2">
                  <span className="truncate">{member.id === me.entityId ? t("messages.you") : member.name}</span>
                  {member.is_demo && <DemoBadge />}
                </span>
                {member.is_owner && <span className="text-xs text-muted-foreground">{t("messages.group_owner")}</span>}
              </li>
            ))}
          </ul>
        )}
        {conversation.is_owner && !members.isPending && candidates.length > 0 && room > 0 && (
          <div className="space-y-2 border-t pt-4">
            <p className="text-sm font-medium">{t("messages.group_add")}</p>
            <ConnectionPicker cards={candidates} selected={selected} onToggle={toggle} idPrefix="add-group" />
            <Button type="button" variant="outline" className="rounded-full" disabled={selected.length === 0 || selected.length > room || add.isPending} onClick={() => add.mutate(selected, { onSuccess: clear })}>
              {t("messages.group_add_confirm")}
            </Button>
          </div>
        )}
        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            className="rounded-full text-destructive hover:text-destructive"
            disabled={leave.isPending}
            onClick={() =>
              leave.mutate(undefined, {
                onSuccess: () => {
                  setOpen(false);
                  void navigate({ to: "/messages" });
                },
              })
            }
          >
            {t("messages.group_leave")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
