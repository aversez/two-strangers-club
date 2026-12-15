import { useEffect, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useI18n } from "@/i18n";
import { useMe } from "@/hooks/use-club";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { admission, createInvitation, myInvitations, revokeInvitation } from "@/lib/invites.functions";
import { QRCodeSVG } from "qrcode.react";
import { Copy, QrCode, ScanLine, Share2, UserPlus } from "lucide-react";
import { TicketScanner } from "@/components/events/TicketScanner";
import { invitationLink, parseInviteCode, parseProfileCode } from "@/domain/invite-code";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

const revokeCopy={en:{revoke:"Revoke invitation",confirm:"Confirm revocation",cancel:"Cancel",revoked:"Revoked",note:"Revocation disables an unused link; claimed invitations cannot be revoked."},de:{revoke:"Einladung widerrufen",confirm:"Widerruf bestätigen",cancel:"Abbrechen",revoked:"Widerrufen",note:"Ein ungenutzter Link wird ungültig; angenommene Einladungen können nicht widerrufen werden."},ro:{revoke:"Revocă invitația",confirm:"Confirmă revocarea",cancel:"Anulează",revoked:"Revocată",note:"Revocarea invalidează linkul neutilizat; invitațiile revendicate nu pot fi revocate."}};
export function InviteHistory({onRevoked}:{onRevoked?:()=>void}={}) {
  const {t,locale}=useI18n();
  const me=useMe(),cache=useQueryClient(),c=revokeCopy[locale];
  const [confirm,setConfirm]=useState<string|null>(null);
  const revoke=useMutation({mutationFn:(id:string)=>revokeInvitation({data:id}),onSuccess:()=>{setConfirm(null);onRevoked?.();void cache.invalidateQueries({queryKey:["my-invitations",me.userId]});}});
  const history=useQuery({queryKey:["my-invitations",me.userId],queryFn:()=>myInvitations(),retry:false,staleTime:15000});
  const date=(v:number|null)=>v===null?"—":new Date(v).toLocaleDateString(locale,{day:"numeric",month:"short",year:"numeric"});
  return <section className="space-y-3 rounded-2xl border bg-card p-4">
    <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">{t("invite.history")}</h3><Button type="button" className="min-h-12" variant="outline" onClick={()=>void history.refetch()} disabled={history.isFetching}>{t("common.retry")}</Button></div>
    <p className="text-xs text-muted-foreground">{t("invite.historyNote")} {c.note}</p>
    {revoke.isError&&<p role="alert">{t("ref.failed")}</p>}
    {history.isPending?<p role="status">{t("common.loading")}</p>:history.isError?<p role="alert">{t("ref.failed")}</p>:!history.data.length?<p className="text-sm text-muted-foreground">{t("invite.empty")}</p>:
      <ul className="divide-y">{history.data.map(i=><li key={i.id} className="flex flex-wrap items-start justify-between gap-2 py-3"><div className="min-w-0 flex-1"><p className="break-all font-medium">{i.recipient??t("invite.legacy")}</p><p className="text-xs text-muted-foreground">{t(i.kind==="game"?"invite.game":"invite.member")} · {date(i.created)}</p><p className="text-xs text-muted-foreground">{i.revokedAt?c.revoked+" · "+date(i.revokedAt):i.claimed?t("invite.claimedOn",{date:date(i.claimed)}):i.until?t("invite.expiresOn",{date:date(i.until)}):""}</p></div><span className="rounded-full border px-3 py-1 text-xs">{i.status==="revoked"?c.revoked:t(i.status==="claimed"?"invite.claimed":i.status==="expired"?"invite.expired":"invite.created")}</span>{i.canRevoke&&<div className="flex w-full flex-wrap gap-2">{confirm===i.id?<><Button type="button" className="min-h-12" variant="destructive" disabled={revoke.isPending} onClick={()=>revoke.mutate(i.id)}>{c.confirm}</Button><Button type="button" className="min-h-12" variant="outline" disabled={revoke.isPending} onClick={()=>setConfirm(null)}>{c.cancel}</Button></>:<Button type="button" variant="outline" className="min-h-12" disabled={revoke.isPending} onClick={()=>{revoke.reset();setConfirm(i.id);}}>{c.revoke}</Button>}</div>}</li>)}</ul>}
  </section>;
}
export function ConnectionCodes() {
  const me=useMe(),{t}=useI18n();
  const [input,setInput]=useState(""),[target,setTarget]=useState<string|null>(null),[invalid,setInvalid]=useState(false);
  const own=me.entityId;
  const inspect=(raw:string)=>{const id=parseProfileCode(raw,window.location.origin);setInvalid(!id||id===own);setTarget(id&&id!==own?id:null);};
  return <details className="rounded-2xl border bg-card p-4">
    <summary className="flex min-h-12 cursor-pointer items-center gap-2 font-semibold"><ScanLine className="size-5"/>{t("invite.addScan")}</summary>
    <div className="mt-3 space-y-3">
      <p className="text-sm text-muted-foreground">{t("invite.profileNote")}</p>
      <TicketScanner kind="profile" onTicket={code=>inspect("TSP1."+code)}/>
      <form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();inspect(input);}}>
        <Input className="min-h-12 flex-1" value={input} onChange={e=>{setInput(e.target.value);setTarget(null);setInvalid(false);}} placeholder={t("invite.profileCode")} aria-label={t("invite.profileCode")}/>
        <Button className="min-h-12" disabled={!input.trim()}>{t("invite.preview")}</Button>
      </form>
      {invalid&&<p role="alert" className="text-sm">{t("invite.wrongProfile")}</p>}
      {target&&<Button asChild className="min-h-12 w-full"><Link to="/members/$memberId" params={{memberId:target}}>{t("invite.preview")}</Link></Button>}
      {own&&<details className="rounded-xl border p-3"><summary className="flex min-h-12 cursor-pointer items-center gap-2"><QrCode className="size-5"/>{t("invite.myQR")}</summary>
        <div className="mx-auto my-3 w-fit rounded-xl bg-white p-3"><QRCodeSVG value={"TSP1."+own} size={180} marginSize={4}/></div>
        <p className="break-all text-center text-xs text-muted-foreground">{"TSP1."+own}</p>
      </details>}
    </div>
  </details>;
}
export function Invitations({expanded=false,history=true}:{expanded?:boolean;history?:boolean}={}) {
  const {t,locale}=useI18n(),me=useMe(),cache=useQueryClient();
  const [email,setEmail]=useState(""),[vouch,accept]=useState(false),[recipient,setRecipient]=useState(""),[feedback,setFeedback]=useState("");
  const issue=useMutation({
    mutationFn:(address:string)=>createInvitation({data:{email:address,vouch:true}}),
    onSuccess:(_,address)=>{setRecipient(address);setEmail("");accept(false);setFeedback("");void cache.invalidateQueries({queryKey:["my-invitations",me.userId]});},
  });
  const link=issue.data&&typeof window!=="undefined"?invitationLink(window.location.origin,issue.data.code):"";
  const copy=async()=>{try{await navigator.clipboard.writeText(link);setFeedback(t("invite.copied"));}catch{setFeedback(t("invite.copyFailed"));}};
  return <details open={expanded||undefined} className="rounded-2xl border bg-card p-4">
    <summary className="flex min-h-12 cursor-pointer items-center gap-2 font-semibold"><UserPlus className="size-5"/>{t("ref.invite")}</summary>
    <form className="mt-3 space-y-3 text-sm" onSubmit={e=>{e.preventDefault();if(vouch)issue.mutate(email.trim());}}>
      <label className="block">{t("auth.email")}<Input className="mt-1 min-h-12" required type="email" autoComplete="email" value={email} onChange={e=>{setEmail(e.target.value);issue.reset();setFeedback("");}} disabled={issue.isPending}/></label>
      <label className="flex min-h-12 items-start gap-3"><input className="mt-1 size-5 shrink-0" type="checkbox" required checked={vouch} onChange={e=>accept(e.target.checked)}/>{t("ref.pledge")}</label>
      <Button className="min-h-12 w-full" disabled={!vouch||issue.isPending}>{t("ref.create")}</Button>
      {issue.isError&&<p role="alert">{t("ref.failed")}</p>}
      {issue.data&&link&&<div className="space-y-3 rounded-xl border p-3">
        <p className="break-all font-semibold">{recipient}</p>
        <p role="status">{t("invite.notSent")} {t("ref.share")} {new Date(issue.data.until).toLocaleString(locale)}</p>
        <div className="mx-auto w-fit rounded-xl bg-white p-3"><QRCodeSVG value={link} size={180} marginSize={4}/></div>
        <code className="block select-all break-all rounded-lg bg-muted p-2 text-xs">{issue.data.code}</code>
        <div className="grid gap-2 sm:grid-cols-2"><Button type="button" variant="outline" className="min-h-12" onClick={()=>void copy()}><Copy className="size-4"/>{t("ref.copy")}</Button>
        {typeof navigator.share==="function"&&<Button type="button" className="min-h-12" onClick={async()=>{try{await navigator.share({title:t("ref.invite"),url:link});setFeedback(t("invite.shareOpened"));}catch(e){if(!(e instanceof DOMException&&e.name==="AbortError"))setFeedback(t("invite.copyFailed"));}}}><Share2 className="size-4"/>{t("invite.share")}</Button>}</div>
        {feedback&&<p role="status">{feedback}</p>}
      </div>}
    </form>
    {history&&<div className="mt-4"><InviteHistory onRevoked={()=>{issue.reset();setFeedback("");}}/></div>}
  </details>;
}
export function AdmissionGate({ children }: { children: ReactNode }) {
  const me = useMe(),
    { t } = useI18n();
  const [code, set] = useState("");
  useEffect(() => {
    try {
      set(sessionStorage.getItem("ts-member-invite") ?? "");
    } catch {
      /* Enter manually. */
    }
  }, []);
  const check = useQuery({
    queryKey: ["admission", me.userId],
    queryFn: () => admission({ data: {} }),
    staleTime: 60000,
    retry: 1,
    enabled: !me.isStaff,
  });
  const claim = useMutation({
    mutationFn: () => admission({ data: { code: parseInviteCode(code,window.location.origin)??code } }),
    onSuccess: (ok) => {
      if (ok) {
        try {
          sessionStorage.removeItem("ts-member-invite");
        } catch {
          /* Storage unavailable. */
        }
        void check.refetch();
      }
    },
  });
  if (me.isStaff || check.data) return <>{children}</>;
  if (check.isPending) return <p className="p-6">…</p>;
  return (
    <main className="mx-auto max-w-md space-y-4 p-6">
      <h1 className="text-3xl">{t("ref.title")}</h1>
      <p>{t("ref.intro")}</p>
      <Input
        placeholder={t("ref.code")}
        aria-label={t("ref.code")}
        value={code}
        onChange={(e) => set(e.target.value)}
      />
      <TicketScanner kind="invite" onTicket={set}/>
      <Button
        className="min-h-12 w-full"
        disabled={claim.isPending || !code.trim()}
        onClick={() => claim.mutate()}
      >
        {t("ref.use")}
      </Button>
      {(claim.isError || claim.data === false) && (
        <p role="alert">{t("ref.invalid")}</p>
      )}
      {check.isError && (
        <Button onClick={() => check.refetch()}>{t("common.retry")}</Button>
      )}
      <Button
        variant="outline"
        onClick={async () => {
          await supabase.auth.signOut();
          location.assign("/auth");
        }}
      >
        {t("ref.exit")}
      </Button>
    </main>
  );
}
