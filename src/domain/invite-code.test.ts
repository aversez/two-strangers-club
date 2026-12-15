import {describe,it,expect} from "vitest";
import {parseInviteCode,parseProfileCode,invitationLink,maskRecipient} from "./invite-code";
const code="1234567890abcdef1234567890abcdef";
const uuid="10000000-0000-4000-8000-000000000001";
const origin="https://twostrangers.club";
describe("QR validation",()=>{
  it("accepts codes and official links, never foreign URLs",()=>{
    expect(parseInviteCode(code.toUpperCase())).toBe(code);
    expect(parseInviteCode(invitationLink(origin,code))).toBe(code);
    expect(parseInviteCode(invitationLink("https://evil.example",code))).toBeNull();
    expect(parseInviteCode("javascript:alert(1)")).toBeNull();
    expect(parseInviteCode(origin+"/members/"+uuid)).toBeNull();
  });
  it("keeps profile, event and invitation code types distinct",()=>{
    expect(parseProfileCode("TSP1."+uuid)).toBe(uuid);
    expect(parseProfileCode(origin+"/members/"+uuid)).toBe(uuid);
    expect(parseProfileCode("https://evil.example/members/"+uuid)).toBeNull();
    expect(parseProfileCode("TS-ABCDEF0123")).toBeNull();
    expect(parseProfileCode(code)).toBeNull();
    expect(parseInviteCode("TSP1."+uuid)).toBeNull();
  });
  it("minimizes the recipient hint",()=>expect(maskRecipient("monica@example.org")).toBe("mo***@example.org"));
});