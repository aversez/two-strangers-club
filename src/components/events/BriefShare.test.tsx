import { action } from "@/domain/room";
import { it, expect, vi, afterEach } from "vitest";
import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BriefShare } from "./BriefShare";
import { ClubGuide } from "@/components/layout/ClubGuide";
import { I18nProvider } from "@/i18n";
import { briefRequests } from "@/lib/room.functions";
const model = vi.hoisted(() => ({ plan: "plan1", received: false, noConnections: false, refresh: vi.fn() }));
vi.mock("@/hooks/use-club", () => ({
  useMe: () => ({ userId: "user", status: "approved", entityId: "me" }),
  useSettings: () => ({}),
  useConnections: () => ({
    refetch: model.refresh,
    data: model.noConnections ? [] : [
      {
        id: "ab011330-f33e-4e56-8aba-e1588e5bb987",
        display_name: "Test connection",
      },
    ],
  }),
}));
vi.mock("@/hooks/use-membership", () => ({
  useMyMembership: () => ({ data: { plan_id: model.plan, name: "Plus" } }),
  useMyEntitlements: () => ({ data: [] }),
  usePlans: () => ({ data: [] }),
}));
vi.mock("@tanstack/react-router", () => ({ Link: "a" }));
vi.mock("@/lib/room.functions", () => ({
  briefRequests: vi.fn(async () =>
    model.received
      ? [
          {
            id: "ec2185b0-6c8c-4368-bb08-2620f710ff3d",
            peer: "ab011330-f33e-4e56-8aba-e1588e5bb987",
            from: "ab011330-f33e-4e56-8aba-e1588e5bb987",
            to: "me",
            name: "Test connection",
            expires: Date.now() + 1e6,
            answer: null,
            rounds: [{ title: "Test round", seconds: 120 }],
          },
        ]
      : [],
  ),
}));
function view() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <I18nProvider>
        <ClubGuide />
        <BriefShare />
      </I18nProvider>
    </QueryClientProvider>,
  );
}
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  localStorage.clear();
  model.received = false;
  model.plan = "plan1";
  model.noConnections = false;
});
it("lets a member choose 3 rounds and sends only the selected titles and times", async () => {
  view();
  fireEvent.click(screen.getByText("Send Brief"));
  fireEvent.change(screen.getByRole("combobox"), {
    target: { value: "ab011330-f33e-4e56-8aba-e1588e5bb987" },
  });
  fireEvent.click(screen.getByText("3 Rounds"));
  fireEvent.click(screen.getByText("Send · 3"));
  await waitFor(() =>
    expect(
      vi
        .mocked(briefRequests)
        .mock.calls.map(([x]) => action.parse(x?.data))
        .some(
          (x) =>
            x.type === "send" &&
            x.peer === "ab011330-f33e-4e56-8aba-e1588e5bb987" &&
            x.rounds.length === 3,
        ),
    ).toBe(true),
  );
});
it("requires a decision before replying on a second device", async () => {
  model.received = true;
  view();
  fireEvent.click(await screen.findByText(/Brief received/));
  const send = screen.getByText("Send choices");
  expect(send).toBeDisabled();
  fireEvent.click(screen.getByText("Discuss"));
  fireEvent.click(send);
  await waitFor(() =>
    expect(
      vi
        .mocked(briefRequests)
        .mock.calls.map(([x]) => action.parse(x?.data))
        .some((x) => x.type === "reply" && x.answer[0] === "talk"),
    ).toBe(true),
  );
});
it("introduces the club once and reopens benefits on a change of membership", () => {
  view();
  expect(screen.getByText("Start with your profile")).toBeVisible();
  fireEvent.click(screen.getByText("Dismiss tour"));
  cleanup();
  view();
  expect(screen.queryByText("Start with your profile")).toBeNull();
  cleanup();
  model.plan = "plan2";
  view();
  expect(screen.getByText("Your plan · Plus")).toBeVisible();
});

import { GameRecipient } from "./GameRecipient";
import { createInvitation } from "@/lib/invites.functions";
vi.mock("@/lib/invites.functions", () => ({
  createInvitation: vi.fn(async () => ({
    code: "abcd".repeat(8),
    until: Date.now() + 10000,
  })),
  revokeGameInvite: vi.fn(),
}));
function recipient() {
  const send = vi.fn();
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <I18nProvider>
        <GameRecipient
          busy={[]}
          draft={[
            { title: "Film", seconds: 20, youtube: "abcdef12345" },
            { title: "", seconds: 60 },
          ]}
          pending={false}
          send={send}
        />
      </I18nProvider>
    </QueryClientProvider>,
  );
  return send;
}
it("sends named rounds only and asks before attaching a YouTube id", () => {
  const send = recipient();
  fireEvent.click(screen.getByText("Connection"));
  fireEvent.change(screen.getByRole("combobox"), {
    target: { value: "ab011330-f33e-4e56-8aba-e1588e5bb987" },
  });
  const button = screen.getByText("Send Brief · 1");
  expect(button).toBeDisabled();
  fireEvent.click(screen.getByLabelText(/I reviewed/));
  expect(button).toBeDisabled();
  expect(send).not.toHaveBeenCalled();
  fireEvent.click(screen.getByLabelText(/I have permission to share/));
  expect(button).toBeDisabled();
  fireEvent.click(screen.getByLabelText(/I reviewed/));
  fireEvent.click(button);
  expect(send.mock.calls[0]?.[1]).toEqual([
    { title: "Film", seconds: 20, youtube: "abcdef12345" },
  ]);
});
it("creates an external invitation only with a pledge and valid email, without a charge", async () => {
  recipient();
  fireEvent.click(screen.getByText("External guest"));
  const button = screen.getAllByRole("button").at(-1)!;
  expect(button).toBeDisabled();
  fireEvent.change(screen.getByRole("textbox"), {
    target: { value: "guest@example.org" },
  });
  for (const box of screen.getAllByRole("checkbox"))
    fireEvent.click(box);
  fireEvent.click(button);
  await screen.findByText(/#invite=/);
  expect(createInvitation).toHaveBeenCalledWith({
    data: {
      email: "guest@example.org",
      vouch: true,
      game: { rounds: [{ title: "Film", seconds: 20, youtube: "abcdef12345" }] },
    },
  });
});

import { BriefGames } from "./BriefGames";
it("keeps local review separate from an invitation, previews the selected recipient and confirms delivery", async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <I18nProvider>
        <BriefGames
          share={(draft, flow) => <BriefShare draft={draft} flow={flow} />}
        />
      </I18nProvider>
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByText("Brief · Games"));
  fireEvent.click(screen.getByText("Connection"));
  expect(screen.queryByText("Review rounds")).toBeNull();
  fireEvent.change(screen.getByRole("combobox", { name: "Connections" }), {
    target: { value: "ab011330-f33e-4e56-8aba-e1588e5bb987" },
  });
  expect(screen.getByText("Preview invitation · 0")).toBeDisabled();
  const editor = screen.getAllByLabelText("Round activity")[0]!;
  fireEvent.change(editor, { target: { value: "My dance" } });
  fireEvent.click(screen.getByText("Preview invitation · 1"));
  expect(screen.getByText("For Test connection")).toBeVisible();
  expect(screen.getByText("Send Brief · 1")).toBeDisabled();
  fireEvent.click(screen.getByText("Edit game"));
  expect(editor).toHaveValue("My dance");
  fireEvent.click(screen.getByText("Preview invitation · 1"));
  fireEvent.click(screen.getByLabelText(/I reviewed/));
  fireEvent.click(screen.getByText("Send Brief · 1"));
  expect(await screen.findByText("Invitation sent")).toBeVisible();
  expect(
    vi
      .mocked(briefRequests)
      .mock.calls.filter(([x]) => action.parse(x?.data).type === "send"),
  ).toHaveLength(1);
});

it("keeps the custom game intact when there is no eligible connection", async () => {
  model.noConnections = true;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <I18nProvider>
        <BriefGames share={(draft, flow) => <BriefShare draft={draft} flow={flow} />} />
      </I18nProvider>
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByText("Brief · Games"));
  const editor = screen.getAllByLabelText("Round activity")[0]!;
  fireEvent.change(editor, { target: { value: "My custom round" } });
  fireEvent.click(screen.getByText("Connection"));
  expect(screen.queryByText("No available connection.", { exact: false })).toBeVisible();
  expect(screen.queryByRole("link")).toBeNull();
  fireEvent.click(screen.getByText("Retry"));
  expect(model.refresh).toHaveBeenCalled();
  fireEvent.click(screen.getByText("External guest"));
  expect(editor).toHaveValue("My custom round");
  fireEvent.click(screen.getByText("Preview invitation · 1"));
  // Scope the assertion to the rendered invitation; the editor remains mounted to preserve its draft.
  expect(screen.getByText("My custom round", { selector: ".invite-summary li span" })).toBeVisible();
  expect(screen.getByRole("textbox", { name: "Email" })).toBeVisible();
});

it("keeps a connection with an active game visible and blocks duplicate sending", () => {
  const send = vi.fn();
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <I18nProvider>
        <GameRecipient busy={["ab011330-f33e-4e56-8aba-e1588e5bb987"]}
          draft={[{ title: "Selected activity", seconds: 20 }]} pending={false} send={send} />
      </I18nProvider>
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByText("Connection"));
  expect(screen.getByRole("option", { name: /Test connection/ })).toBeVisible();
  fireEvent.change(screen.getByRole("combobox"), {
    target: { value: "ab011330-f33e-4e56-8aba-e1588e5bb987" },
  });
  fireEvent.click(screen.getByLabelText(/I reviewed/));
  expect(screen.getByText("Send Brief · 1")).toBeDisabled();
  expect(send).not.toHaveBeenCalled();
});
