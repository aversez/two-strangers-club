import { z } from "zod";
import {supabaseAdmin as db} from "@/integrations/supabase/client.server";
import {createMemberInvitation,invitationHistory,revokeMemberInvitation,memberEmail,invitationId} from "./invitation-store.server";
const action=z.discriminatedUnion("action",[z.object({action:z.literal("list")}).strict(),z.object({action:z.literal("create"),email:memberEmail,vouch:z.literal(true)}).strict(),z.object({action:z.literal("revoke"),id:invitationId}).strict()]);
const json=(status:number,body:unknown)=>Response.json(body,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"}});
const fail=(status:number,error:string)=>json(status,{ok:false,error});
export async function limitedBody(request:Request,maxBytes=4096):Promise<unknown>{
 const reader=request.body?.getReader();
 if(!reader)throw Error("INVALID");
 const decoder=new TextDecoder();let size=0,text="";
 try{for(;;){const r=await reader.read();if(r.done)break;size+=r.value.byteLength;if(size>maxBytes){await reader.cancel();throw Error("INVALID");}text+=decoder.decode(r.value,{stream:true});}text+=decoder.decode();return JSON.parse(text);}finally{reader.releaseLock();}
}
export async function handleMobileInvitations(request:Request):Promise<Response>{
 // Off until staging access, policy and retention checks are complete.
 if(process.env["MOBILE_INVITATIONS_ENABLED"]!=="true")return fail(503,"UNAVAILABLE");
 if(request.method!=="POST")return fail(405,"METHOD");
 const token=request.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/)?.[1];
 if(!token||token.length>8192)return fail(401,"AUTH");
 if(!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return fail(415,"INVALID");
 let body:unknown;try{body=await limitedBody(request);}catch{return fail(400,"INVALID");}
 const parsed=action.safeParse(body);if(!parsed.success)return fail(400,"INVALID");
 try{
  const {data,error}=await db.auth.getUser(token);
  const user=data.user;if(error||!user?.email_confirmed_at||!user.email)return fail(401,"AUTH");
  const a=parsed.data;
  const result=a.action==="list"?await invitationHistory(user.id):a.action==="create"?await createMemberInvitation(user.id,user.email,a.email):await revokeMemberInvitation(user.id,a.id);
  return json(200,{ok:true,data:result});
 }catch(e){const code=e instanceof Error?e.message:"FAILED";if(code==="FORBIDDEN")return fail(403,"FORBIDDEN");if(code==="CLOSED")return fail(409,"CLOSED");if(code==="LIMIT")return fail(429,"LIMIT");return fail(503,"UNAVAILABLE");}
}
