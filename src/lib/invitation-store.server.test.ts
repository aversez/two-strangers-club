import { webcrypto } from "node:crypto";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
type Row={key:string;value:Record<string,unknown>;description?:string};
const mock=vi.hoisted(()=>({rows:new Map<string,Row>(),approved:new Set<string>(),beforeUpdate:undefined as undefined|(()=>void)}));
vi.mock("@/integrations/supabase/client.server",()=>{
 const valueAt=(r:Row,key:string)=>key.startsWith("value->>")?r.value[key.slice(8)]:r.key;
 class Query {
  checks:((r:Row)=>boolean)[]=[];
  patch:Partial<Row>|undefined;
  select(){return this;}
  eq(key:string,value:unknown){this.checks.push(r=>valueAt(r,key)===value);return this;}
  like(_key:string,prefix:string){this.checks.push(r=>r.key.startsWith(prefix.slice(0,-1)));return this;}
  or(){this.checks.push(r=>/^admission\.(pending|member|revoked)\./.test(r.key));return this;}
  order(){return this;}
  limit(){return this;}
  update(patch:Partial<Row>){this.patch=patch;return this;}
  async insert(row:Row){if(mock.rows.has(row.key))return {error:{code:"23505"}};mock.rows.set(row.key,structuredClone(row));return {error:null};}
  execute(){if(this.patch&&mock.beforeUpdate){const before=mock.beforeUpdate;mock.beforeUpdate=undefined;before();}
   const found=[...mock.rows.values()].filter(r=>this.checks.every(fn=>fn(r)));
   if(this.patch)for(const r of found){mock.rows.delete(r.key);const changed={...r,...this.patch};mock.rows.set(changed.key,changed);}
   return found;
  }
  async maybeSingle(){return {data:this.execute()[0]??null,error:null};}
  then<T>(resolve:(value:{data:Row[];error:null})=>T){return Promise.resolve({data:this.execute(),error:null}).then(resolve);}
 }
 return {supabaseAdmin:{from:()=>new Query(),rpc:async(name:string,args:{_profile_id?:string})=>({data:name==="is_approved"&&mock.approved.has(args._profile_id??""),error:null})}};
});
import {createMemberInvitation,digest,invitationHistory,revokeMemberInvitation} from "./invitation-store.server";
const sponsor="10000000-0000-4000-8000-000000000001",other="10000000-0000-4000-8000-000000000002";
const register=(id:string)=>{mock.approved.add(id);mock.rows.set("admission.member."+id,{key:"admission.member."+id,value:{guest:id,issuer:"founder"}});};
beforeEach(()=>{mock.rows.clear();mock.approved.clear();mock.beforeUpdate=undefined;vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY","synthetic-test-secret");vi.stubGlobal("crypto",webcrypto);register(sponsor);register(other);});
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
describe("member invitation store (synthetic database)",()=>{
 it("binds the email and returns only minimized owner history, with a stable ID",async()=>{const r=await createMemberInvitation(sponsor,"owner@example.test"," Guest@Example.test ");const key="admission.pending."+await digest("code:"+r.code);const row=mock.rows.get(key)!;expect(row.value["emailTag"]).toBe(await digest("email:guest@example.test"));expect(row.value["invitationId"]).toBe(r.id);expect(JSON.stringify(row)).not.toContain(r.code);const history=await invitationHistory(sponsor);expect(history).toHaveLength(1);expect(history[0]).toMatchObject({id:r.id,recipient:"gu***@example.test",status:"pending",canRevoke:true});expect(JSON.stringify(history)).not.toContain(row.value["emailTag"]);expect(await invitationHistory(other)).toEqual([]);});
 it("prevents self invites, non-sponsors and quota overflow",async()=>{await expect(createMemberInvitation(sponsor,"owner@example.test","owner@example.test")).rejects.toThrow("FORBIDDEN");await expect(createMemberInvitation("missing","owner@example.test","guest@example.test")).rejects.toThrow("FORBIDDEN");for(let i=0;i<10;i++)await createMemberInvitation(sponsor,"owner@example.test",i+"@example.test");await expect(createMemberInvitation(sponsor,"owner@example.test","last@example.test")).rejects.toThrow("LIMIT");});
 it("revokes only an owned pending invitation, scrubs credential hash and preserves history",async()=>{const r=await createMemberInvitation(sponsor,"owner@example.test","guest@example.test");await expect(revokeMemberInvitation(other,r.id)).rejects.toThrow("CLOSED");expect(await revokeMemberInvitation(sponsor,r.id)).toBe(true);expect(mock.rows.has("admission.pending."+await digest("code:"+r.code))).toBe(false);const saved=mock.rows.get("admission.revoked."+r.id)!;expect(saved.value["emailTag"]).toBeUndefined();expect((await invitationHistory(sponsor))[0]).toMatchObject({id:r.id,status:"revoked",canRevoke:false});await expect(revokeMemberInvitation(sponsor,r.id)).rejects.toThrow("CLOSED");});
 it("does not overwrite a claim that wins the race",async()=>{const r=await createMemberInvitation(sponsor,"owner@example.test","guest@example.test");const pending="admission.pending."+await digest("code:"+r.code);const claimed="admission.member.10000000-0000-4000-8000-000000000003";mock.beforeUpdate=()=>{const row=mock.rows.get(pending)!;mock.rows.delete(pending);mock.rows.set(claimed,{key:claimed,value:{...row.value,claimedAt:Date.now()}});};await expect(revokeMemberInvitation(sponsor,r.id)).rejects.toThrow("CLOSED");expect(mock.rows.has(claimed)).toBe(true);expect((await invitationHistory(sponsor))[0]).toMatchObject({id:r.id,status:"claimed",canRevoke:false});});
});
