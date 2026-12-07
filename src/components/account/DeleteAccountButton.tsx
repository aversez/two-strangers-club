import { Trash2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DELETE_CONFIRMATION } from "@/domain/account";
import { useDeleteAccount } from "@/hooks/use-account";
import { useMe } from "@/hooks/use-club";
import { useI18n } from "@/i18n";

/** "Delete my account" with its typed confirmation. Works for every signed-in person, also before the application is finished. */
export function DeleteAccountButton({ variant = "destructive" }: { variant?: "destructive" | "outline" }) {
  const me = useMe();
  const { t } = useI18n();
  const remove = useDeleteAccount();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const ownsCouple = me.couple !== null && me.couple.primary_profile_id === me.userId;

  return (
    <>
      <Button type="button" variant={variant} className="rounded-full" onClick={() => setOpen(true)}>
        <Trash2 /> {t("data.delete_button")}
      </Button>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (remove.isPending) return;
          setOpen(next);
          setTyped("");
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("data.delete_confirm_title")}</DialogTitle>
            <DialogDescription>{t("data.delete_confirm_text")}</DialogDescription>
          </DialogHeader>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
            <li>{t("data.delete_point_content")}</li>
            <li>{t("data.delete_point_bookings")}</li>
            <li>{t("data.delete_point_payments")}</li>
            {ownsCouple && <li className="text-destructive">{t("data.delete_point_couple")}</li>}
          </ul>
          <div className="space-y-1.5">
            <Label htmlFor="delete-confirm">{t("data.delete_type", { word: DELETE_CONFIRMATION })}</Label>
            <Input id="delete-confirm" autoComplete="off" autoCapitalize="characters" value={typed} onChange={(changeEvent) => setTyped(changeEvent.target.value)} />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" disabled={remove.isPending} onClick={() => setOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="button" variant="destructive" className="rounded-full" disabled={typed.trim() !== DELETE_CONFIRMATION || remove.isPending} onClick={() => remove.mutate()}>
              {t("data.delete_confirm_button")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
