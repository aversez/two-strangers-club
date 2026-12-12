import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { GroupProgress } from "@/components/events/GroupProgress";
vi.mock("@/i18n", () => ({ useI18n: () => ({ t: (key: string) => key }) }));
const event = {
  capacity: 12,
  seats_taken: 7,
  price_cents: 0,
  registration_deadline: "2099-01-01",
  summary: "Club · 60% · Trip",
  status: "published",
} as const;
describe("Group thresholds", () => {
  it("rounds up and waits below minimum", () => {
    const html = renderToStaticMarkup(<GroupProgress event={event} />);
    expect(html).toContain("club.forming");
    expect(html).toContain("8 (60%)");
  });
  it("accepts the minimum including a couple", () =>
    expect(
      renderToStaticMarkup(
        <GroupProgress event={{ ...event, seats_taken: 8 }} />,
      ),
    ).toContain("club.ready"));
  it("flags groups below threshold after closing", () =>
    expect(
      renderToStaticMarkup(
        <GroupProgress
          event={{ ...event, registration_deadline: "2001-01-01" }}
        />,
      ),
    ).toContain("club.adjust"));
  it("does not count pending paid seats", () =>
    expect(
      renderToStaticMarkup(
        <GroupProgress event={{ ...event, price_cents: 1000 }} />,
      ),
    ).toBe(""));
});
