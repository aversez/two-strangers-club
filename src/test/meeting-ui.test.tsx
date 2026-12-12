import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { I18nProvider } from "@/i18n";
import { MeetingHistory, MeetingPass } from "@/components/members/Meetings";

const actions = vi.hoisted(() => ({
  save: vi.fn(),
  confirm: vi.fn(),
  entries: [] as unknown[],
}));
vi.mock("@/hooks/use-meetings", () => ({
  useMeetings: () => ({
    data: {
      entries: actions.entries,
      settings: { written: 10, video: 25 },
      total: 0,
    },
  }),
  useCheckIn: () => ({ generate: {}, confirm: { mutate: actions.confirm } }),
  useSubmitFeedback: () => ({ mutate: actions.save }),
  usePublication: () => ({}),
}));
vi.mock("@/components/events/TicketScanner", () => ({
  TicketScanner: ({ onTicket }: { onTicket: (s: string) => void }) => (
    <button onClick={() => onTicket("scanned")}>Read code</button>
  ),
}));
vi.mock("@/components/members/MemberDialogs", () => ({
  ReportDialog: () => null,
}));
afterEach(() => {
  cleanup();
  actions.entries = [];
  vi.clearAllMocks();
});
describe("Meeting privacy controls", () => {
  it("requires a deliberate confirmation after the camera reads a code", () => {
    render(
      <I18nProvider>
        <MeetingPass name="Sky" profile="peer" />
      </I18nProvider>,
    );
    fireEvent.click(screen.getByText("Read code"));
    expect(actions.confirm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Confirm with Sky"));
    expect(actions.confirm).toHaveBeenCalledWith("scanned");
  });
  it("saves text privately by default and includes the meeting reference", () => {
    actions.entries = [
      {
        id: "receipt",
        at: Date.now(),
        peer: "peer",
        name: "Sky",
        own: null,
        incoming: null,
      },
    ];
    render(
      <I18nProvider>
        <MeetingHistory />
      </I18nProvider>,
    );
    expect(screen.getByRole("checkbox")).not.toBeChecked();
    fireEvent.click(screen.getByRole("radio", { name: "2" }));
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "A private experience" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save review" }));
    const submitted = actions.save.mock.calls[0]?.[0] as FormData;
    expect(submitted.get("id")).toBe("receipt");
    expect(submitted.get("rating")).toBe("2");
    expect(submitted.get("offer")).toBeNull();
  });
});
