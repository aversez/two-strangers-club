import { describe, expect, it } from "vitest";

import { bookingOption, formatPrice, placesLeft } from "@/lib/events";

const now = new Date("2027-01-10T12:00:00Z").getTime();
const base = { status: "published", starts_at: "2027-01-20T19:00:00Z", registration_deadline: null, audience: "everyone", booking_mode: "instant", capacity: 8, seats_taken: 3, plan_lock: null } as const;

describe("booking an experience", () => {
  it("lets a member book while places are free", () => {
    expect(bookingOption(base, "individual", now)).toBe("book");
    expect(placesLeft(base)).toBe(5);
  });

  it("offers the waiting list when the experience is full", () => {
    expect(bookingOption({ ...base, seats_taken: 8 }, "individual", now)).toBe("waitlist");
  });

  it("counts a couple as two places", () => {
    expect(bookingOption({ ...base, seats_taken: 7 }, "individual", now)).toBe("book");
    expect(bookingOption({ ...base, seats_taken: 7 }, "couple", now)).toBe("waitlist");
  });

  it("asks for an application when places are given after approval", () => {
    expect(bookingOption({ ...base, booking_mode: "approval", seats_taken: 8 }, "individual", now)).toBe("apply");
  });

  it("closes booking after the deadline or the start", () => {
    expect(bookingOption({ ...base, registration_deadline: "2027-01-09T00:00:00Z" }, "individual", now)).toBe("closed");
    expect(bookingOption({ ...base, starts_at: "2027-01-10T11:00:00Z" }, "individual", now)).toBe("closed");
  });

  it("keeps couples-only and individuals-only experiences to their audience", () => {
    expect(bookingOption({ ...base, audience: "couples" }, "individual", now)).toBe("couples_only");
    expect(bookingOption({ ...base, audience: "couples" }, "couple", now)).toBe("book");
    expect(bookingOption({ ...base, audience: "individuals" }, "couple", now)).toBe("individuals_only");
  });

  it("offers nothing for a cancelled experience", () => {
    expect(bookingOption({ ...base, status: "cancelled" }, "individual", now)).toBe("cancelled");
  });

  it("shows prices in euros", () => {
    expect(formatPrice(9500, "en")).toBe("€95");
    expect(formatPrice(1990, "en")).toBe("€19.90");
  });
});
