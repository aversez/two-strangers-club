import { describe, expect, it } from "vitest";

import { pushContent } from "@/lib/push-content";

const conversation = "11111111-2222-4333-8444-555555555555";

describe("push notification content", () => {
  it("names the sender but never includes the message text", () => {
    const push = pushContent({ type: "message", actor_profile_id: "a", entity_id: conversation }, "Anna", "en");
    expect(push).toEqual({ title: "TWO STRANGERS", body: "Anna sent you a message", path: `/messages?c=${conversation}` });
  });

  it("uses the recipient's language and falls back to English", () => {
    expect(pushContent({ type: "mention", actor_profile_id: "a", entity_id: null }, "Anna", "de")?.body).toBe("Anna hat dich erwähnt");
    expect(pushContent({ type: "mention", actor_profile_id: "a", entity_id: null }, "Anna", "xx")?.body).toBe("Anna mentioned you");
  });

  it("leads to the place the notification is about", () => {
    expect(pushContent({ type: "connection_request", actor_profile_id: "a", entity_id: null }, "Anna", "en")?.path).toBe("/connections?tab=received");
    expect(pushContent({ type: "new_follower", actor_profile_id: conversation, entity_id: null }, "Anna", "en")?.path).toBe(`/members/${conversation}`);
    expect(pushContent({ type: "message", actor_profile_id: "a", entity_id: "https://evil.example" }, "Anna", "en")?.path).toBe("/messages");
  });

  it("leads booking news to the experience without naming it", () => {
    expect(pushContent({ type: "booking_confirmed", actor_profile_id: null, entity_id: conversation }, null, "en")).toEqual({ title: "TWO STRANGERS", body: "Your place is confirmed", path: `/experiences/${conversation}` });
  });

  it("sends nothing for unknown notification types", () => {
    expect(pushContent({ type: "something_else", actor_profile_id: null, entity_id: null }, null, "en")).toBeNull();
  });
});
