import {createClient} from "@supabase/supabase-js";
import type {Database} from "@/integrations/supabase/types";
import {chatGameAction} from "@/domain/chat-game";
import {playChatGame} from "./chat-game.server";
import {limitedBody} from "./mobile-invitations.server";
const response=(status:number,body:unknown)=>Response.json(body,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"}});
const fail=(status:number,error:string)=>response(status,{ok:false,error});
export async function handleMobileChatGame(request:Request):Promise<Response>{
 if(process.env["MOBILE_CHAT_GAMES_ENABLED"]!=="true")return fail(503,"UNAVAILABLE");
 if(request.method!=="POST")return fail(405,"METHOD");
 const token=request.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/)?.[1];
 if(!token||token.length>8192)return fail(401,"AUTH");
 if(!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return fail(415,"INVALID");
 let body:unknown;try{body=await limitedBody(request,16384);}catch{return fail(400,"INVALID");}
 const parsed=chatGameAction.safeParse(body);if(!parsed.success)return fail(400,"INVALID");
 try{
  const url=process.env["SUPABASE_URL"],key=process.env["SUPABASE_PUBLISHABLE_KEY"];
  if(!url||!key)return fail(503,"UNAVAILABLE");
  const supabase=createClient<Database>(url,key,{global:{headers:{Authorization:"Bearer "+token}},auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const {data,error}=await supabase.auth.getUser(token);
  if(error||!data.user?.email_confirmed_at)return fail(401,"AUTH");
  const result=await playChatGame({supabase,userId:data.user.id},parsed.data);
  return response(200,{ok:true,data:result});
 }catch(e){const code=e instanceof Error?e.message:"FAILED";if(code==="FORBIDDEN")return fail(403,"FORBIDDEN");if(["STALE","FINISHED","EXISTS","ALREADY_ANSWERED"].includes(code))return fail(409,"STALE");if(code==="INVALID")return fail(400,"INVALID");return fail(503,"UNAVAILABLE");}
}
