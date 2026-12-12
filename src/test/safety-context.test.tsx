import { describe, it, expect, vi, afterEach } from "vitest";
import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { I18nProvider } from "@/i18n";
import { SOS, SafetyProvider } from "@/components/events/Safety";
import {
  bookingUntil,
  recentUntil,
  minutes,
  matchesShortcut,
} from "@/lib/safety";
import { leaderboard } from "@/lib/live-contest";
const api = vi.hoisted(() => ({
  getSafetyContexts: vi.fn(),
  raiseSOS: vi.fn(),
  safetyDesk: vi.fn(),
}));
vi.mock("@/lib/host-tools.functions", () => api);
vi.mock("@/hooks/use-club", () => ({
  useMe: () => ({ userId: "self", entityId: "entity" }),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
});
const start = Date.parse("2027-01-09T16:00:00Z");
const event = {
  starts_at: new Date(start).toISOString(),
  ends_at: new Date(start + 7200000).toISOString(),
  is_demo: false,
  moderation_state: "visible",
  status: "published",
};
describe("contextual SOS", () => {
  it("activates only at the configured threshold and stops at the end", () => {
    expect(bookingUntil(event, start - 3600001, 60, 240, null)).toBe(0);
    expect(bookingUntil(event, start - 3600000, 60, 240, null)).toBe(
      start + 7200000,
    );
    expect(bookingUntil(event, start + 7200000, 60, 240, event.starts_at)).toBe(
      0,
    );
    expect(
      bookingUntil({ ...event, ends_at: null }, start, 60, 240, null),
    ).toBe(start + 14400000);
  });
  it("excludes cancelled, demo and removed events", () => {
    for (const patch of [
      { status: "cancelled" },
      { is_demo: true },
      { moderation_state: "removed" },
    ])
      expect(
        bookingUntil({ ...event, ...patch }, start, 60, 240, event.starts_at),
      ).toBe(0);
  });
  it("accepts a recorded early check-in", () =>
    expect(
      bookingUntil(
        event,
        start - 4000000,
        60,
        240,
        new Date(start - 5000000).toISOString(),
      ),
    ).toBeGreaterThan(start));
  it("expires QR contexts and rejects future receipts", () => {
    expect(recentUntil(start, start - 1, 120)).toBe(0);
    expect(recentUntil(start, start + 7200000, 120)).toBe(0);
    expect(recentUntil(start, start, 120)).toBe(start + 7200000);
    expect(minutes(0, 120)).toBe(120);
  });
  const press = { code: "KeyJ", shiftKey: true, altKey: true };
  it("requires the exact combination without key repeats", () => {
    expect(
      matchesShortcut("Alt+Shift+J", new KeyboardEvent("keydown", press)),
    ).toBe(true);
    for (const change of [
      { repeat: true },
      { ctrlKey: true },
      { shiftKey: false },
      { code: "KeyK" },
    ])
      expect(
        matchesShortcut(
          "Alt+Shift+J",
          new KeyboardEvent("keydown", { ...press, ...change }),
        ),
      ).toBe(false);
  });
  function mount(active: boolean) {
    localStorage.setItem("sos-shortcut:self", "Alt+Shift+J");
    api.getSafetyContexts.mockResolvedValue({
      now: start,
      options: active
        ? [
            {
              id: "one",
              kind: "event",
              title: "Test",
              host: true,
              until: start + 50000,
            },
          ]
        : [],
    });
    const client = new QueryClient();
    render(
      <QueryClientProvider client={client}>
        <I18nProvider>
          <SafetyProvider>
            <input aria-label="typing" />
            <SOS />
            <SOS event="other" />
          </SafetyProvider>
        </I18nProvider>
      </QueryClientProvider>,
    );
    return client;
  }
  it("hides buttons and ignores the shortcut without context", async () => {
    const client = mount(false);
    await waitFor(() => expect(client.isFetching()).toBe(0));
    fireEvent.keyDown(window, press);
    expect(screen.queryByText("SOS")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("ignores typing and opens one dialog without sending", async () => {
    mount(true);
    await screen.findByRole("button", { name: "SOS" });
    fireEvent.keyDown(screen.getByLabelText("typing"), press);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.keyDown(window, press);
    expect(await screen.findByRole("dialog")).toBeVisible();
    expect(api.raiseSOS).not.toHaveBeenCalled();
  });
});
describe("live contest simulation", () => {
  it("aggregates unique contributions within one hour and flags ties", () => {
    const a = { id: "1", handle: "@Ana", at: start, score: 10 };
    const result = leaderboard(
      [
        a,
        a,
        { ...a, id: "2", handle: "ana" },
        { ...a, id: "3", score: 20, handle: "Dan" },
        { ...a, id: "4", at: start + 3600000 },
        { ...a, id: "5", at: start - 1 },
      ],
      start,
      60,
    );
    expect(result).toEqual([
      { handle: "ana", score: 20, tied: true },
      { handle: "dan", score: 20, tied: true },
    ]);
  });
});
