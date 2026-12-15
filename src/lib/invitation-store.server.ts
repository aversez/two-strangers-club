import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { maskRecipient } from "@/domain/invite-code";
import { z } from "zod";
const prefix = "admission.member.";
const pending = "admission.pending.";
const revoked = "admission.revoked.";
export const memberEmail=z.string().trim().email().max(254).toLowerCase();
export const invitationId=z.string().uuid();
const MAX_DAILY=10;
export async function digest(input: string) {
  const key = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!key) throw Error("UNAVAILABLE");
  const enc = new TextEncoder();
  const secret = await crypto.subtle.importKey(
    "raw",
    enc.encode(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return Array.from(
    new Uint8Array(
      await crypto.subtle.sign(
        "HMAC",
        secret,
        enc.encode("invite-v1:" + input),
      ),
    ),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
}
export async function canSponsor(id: string) {
  const [approved, blocked, member] = await Promise.all([
    db.rpc("is_approved", { _profile_id: id }),
    db
      .from("platform_settings")
      .select("key")
      .eq("key", "admission.block." + id)
      .maybeSingle(),
    db
      .from("platform_settings")
      .select("key")
      .eq("key", prefix + id)
      .maybeSingle(),
  ]);
  if (approved.error || !approved.data || member.error || blocked.error || blocked.data)
    return false;
  return (
    !!member.data ||
    (await db.rpc("has_role", { _user_id: id, _role: "super_admin" })).data ===
      true
  );
}

async function requireApproved(issuer:string) {
 const result=await db.rpc("is_approved",{_profile_id:issuer});
 if(result.error)throw Error("FAILED");
 if(result.data!==true)throw Error("FORBIDDEN");
}
// Single compare-and-swap quota row per sponsor. No client-controlled counters.
async function reserveDaily(issuer:string,now:number) {
 const key="admission.quota."+issuer;
 const day=new Date(now).toISOString().slice(0,10);
 for(let attempt=0;attempt<5;attempt++){
  const prior=await db.from("platform_settings").select("value").eq("key",key).maybeSingle();
  if(prior.error)throw Error("FAILED");
  const v=prior.data?.value as {day?:string;count?:number;version?:string}|undefined;
  const count=v?.day===day?v.count:0;
  if(count===undefined||!Number.isSafeInteger(count)||count<0)throw Error("FAILED");
  if(count>=MAX_DAILY)throw Error("LIMIT");
  const value={day,count:count+1,version:crypto.randomUUID()};
  if(!prior.data){
   const inserted=await db.from("platform_settings").insert({key,value,description:"Member invitation daily quota"});
   if(!inserted.error)return;
   if(inserted.error.code!=="23505")throw Error("FAILED");
  }else{
   if(typeof v?.version!=="string")throw Error("FAILED");
   const updated=await db.from("platform_settings").update({value}).eq("key",key).eq("value->>version",v.version).select("key").maybeSingle();
   if(updated.error)throw Error("FAILED");
   if(updated.data)return;
  }
 }
 throw Error("BUSY");
}
export async function createMemberInvitation(issuer:string,issuerEmail:string,recipient:string){
 const email=memberEmail.parse(recipient);
 if(!issuerEmail||issuerEmail.trim().toLowerCase()===email||!(await canSponsor(issuer)))throw Error("FORBIDDEN");
 const now=Date.now();await reserveDaily(issuer,now);
 const code=crypto.randomUUID().replaceAll("-","");
 const until=now+7*86400000;
 const id=crypto.randomUUID();
 const key=pending+await digest("code:"+code);
 const saved=await db.from("platform_settings").insert({key,value:{issuer,invitationId:id,recipientHint:maskRecipient(email),kind:"member",until,emailTag:await digest("email:"+email),vouchedAt:now},description:"Single use member invitation"});
 if(saved.error)throw Error("FAILED");
 return {code,until,id};
}
type Entry={issuer?:string;invitationId?:string;recipientHint?:string;kind?:string;iv?:string;gameFrom?:string;vouchedAt?:number;claimedAt?:number;until?:number;revokedAt?:number};
export async function invitationHistory(issuer:string){
 await requireApproved(issuer);
 const {data,error}=await db.from("platform_settings").select("key,value").eq("value->>issuer",issuer)
 .or("key.like.admission.pending.%,key.like.admission.member.%,key.like.admission.revoked.%")
 .order("value->>vouchedAt",{ascending:false}).limit(100);
 if(error)throw Error("FAILED");
 const now=Date.now();
 return Promise.all((data??[]).map(async row=>{
  const v=row.value as Entry;
  if(v.issuer!==issuer)throw Error("FORBIDDEN");
  const id=invitationId.safeParse(v.invitationId);
  const kind=v.kind==="game"||!!v.iv||!!v.gameFrom?"game" as const:"member" as const;
  const status=row.key.startsWith(revoked)?"revoked" as const:row.key.startsWith(prefix)?"claimed" as const:typeof v.until==="number"&&v.until>now?"pending" as const:"expired" as const;
  return {id:id.success?id.data:await digest("history:"+row.key),recipient:typeof v.recipientHint==="string"?v.recipientHint.slice(0,254):null,kind,created:typeof v.vouchedAt==="number"?v.vouchedAt:null,claimed:typeof v.claimedAt==="number"?v.claimedAt:null,until:typeof v.until==="number"?v.until:null,revokedAt:typeof v.revokedAt==="number"?v.revokedAt:null,status,canRevoke:status==="pending"&&kind==="member"&&id.success};
 }));
}
export async function revokeMemberInvitation(issuer:string,id:string){
 await requireApproved(issuer);
 invitationId.parse(id);
 const found=await db.from("platform_settings").select("key,value").like("key",pending+"%").eq("value->>issuer",issuer).eq("value->>invitationId",id).maybeSingle();
 if(found.error)throw Error("FAILED");
 const row=found.data,v=row?.value as Entry|undefined,now=Date.now();
 if(!row||!v||v.issuer!==issuer||v.invitationId!==id||v.kind!=="member"||v.iv||typeof v.until!=="number"||v.until<=now)throw Error("CLOSED");
 // Claim and revocation compete for the same old key. Only one can succeed.
 const moved=await db.from("platform_settings").update({key:revoked+id,value:{issuer,invitationId:id,kind:"member",recipientHint:v.recipientHint??null,vouchedAt:v.vouchedAt??null,until:v.until,revokedAt:now},description:"Revoked member invitation"}).eq("key",row.key).eq("value->>issuer",issuer).eq("value->>invitationId",id).select("key").maybeSingle();
 if(moved.error)throw Error("FAILED");
 if(!moved.data)throw Error("CLOSED");
 return true;
}
