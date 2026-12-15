import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {z} from "zod";
const mocks=vi.hoisted(()=>({getUser:vi.fn(),list:vi.fn(),create:vi.fn(),revoke:vi.fn()}));
vi.mock("@/integrations/supabase/client.server",()=>({supabaseAdmin:{auth:{getUser:mocks.getUser}}}));
vi.mock("./invitation-store.server",()=>({invitationHistory:mocks.list,createMemberInvitation:mocks.create,revokeMemberInvitation:mocks.revoke,memberEmail:z.string().trim().email().max(254).toLowerCase(),invitationId:z.string().uuid()}));
import {handleMobileInvitations} from "./mobile-invitations.server";
const id="10000000-0000-4000-8000-000000000001";
const record="10000000-0000-4000-8000-000000000002";
const url="https://twostrangers.club/api/mobile/v1/invitations";
function req(body:unknown,token="synthetic.jwt.token"){return new Request(url,{method:"POST",headers:{authorization:"Bearer "+token,"content-type":"application/json"},body:JSON.stringify(body)});}
beforeEach(()=>{vi.clearAllMocks();vi.stubEnv("MOBILE_INVITATIONS_ENABLED","true");mocks.getUser.mockResolvedValue({data:{user:{id,email:"sponsor@example.test",email_confirmed_at:"2026-01-01"}},error:null});mocks.list.mockResolvedValue([]);mocks.create.mockResolvedValue({id:record,code:"1234567890abcdef1234567890abcdef",until:1000});mocks.revoke.mockResolvedValue(true);});
afterEach(()=>vi.unstubAllEnvs());
describe("mobile invitation boundary",()=>{
 it("is disabled by default and does not contact auth or storage",async()=>{vi.stubEnv("MOBILE_INVITATIONS_ENABLED","");const r=await handleMobileInvitations(req({action:"list"}));expect(r.status).toBe(503);expect(mocks.getUser).not.toHaveBeenCalled();expect(mocks.list).not.toHaveBeenCalled();});
 it("requires a bearer token, POST, bounded JSON and exact action shapes",async()=>{for(const r of [new Request(url),req({action:"list"},""),req({action:"list",issuer:id}),req({action:"create",email:"test@example.test",vouch:false}),req({action:"create",email:"a".repeat(5000)+"@example.test",vouch:true})])expect((await handleMobileInvitations(r)).status).toBeGreaterThanOrEqual(400);expect(mocks.getUser).not.toHaveBeenCalled();});
 it("rejects unverified and invalid users",async()=>{mocks.getUser.mockResolvedValueOnce({data:{user:null},error:Error("unauth")}).mockResolvedValueOnce({data:{user:{id,email:"sponsor@example.test"}},error:null});expect((await handleMobileInvitations(req({action:"list"}))).status).toBe(401);expect((await handleMobileInvitations(req({action:"list"}))).status).toBe(401);expect(mocks.list).not.toHaveBeenCalled();});
 it("derives the issuer exclusively from verified auth; never trusts client user IDs",async()=>{const r=await handleMobileInvitations(req({action:"create",email:" Guest@Example.test ",vouch:true}));expect(r.status).toBe(200);expect(r.headers.get("cache-control")).toBe("no-store");expect(mocks.getUser).toHaveBeenCalledWith("synthetic.jwt.token");expect(mocks.create).toHaveBeenCalledWith(id,"sponsor@example.test","guest@example.test");expect(await r.json()).toMatchObject({ok:true,data:{id:record}});});
 it("lists and revokes only for the verified issuer",async()=>{expect((await handleMobileInvitations(req({action:"list"}))).status).toBe(200);expect(mocks.list).toHaveBeenCalledWith(id);expect((await handleMobileInvitations(req({action:"revoke",id:record}))).status).toBe(200);expect(mocks.revoke).toHaveBeenCalledWith(id,record);});
 it("maps errors without leaking database messages",async()=>{for(const [code,status] of [["FORBIDDEN",403],["LIMIT",429],["CLOSED",409],["internal database detail",503]] as const){mocks.list.mockRejectedValueOnce(Error(code));const r=await handleMobileInvitations(req({action:"list"}));expect(r.status).toBe(status);expect(await r.text()).not.toContain("internal database detail");}});
});
