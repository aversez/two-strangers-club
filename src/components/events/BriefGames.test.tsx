import { afterEach, it, expect, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { I18nProvider } from "@/i18n";
import { BriefGames } from "./BriefGames";
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
function click(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}
function open() {
  render(
    <I18nProvider>
      <BriefGames />
    </I18nProvider>,
  );
  click("Brief · Games");
  fireEvent.change(screen.getByRole("combobox", { name: "Rounds" }), {
    target: { value: "1" },
  });
}
it("excludes a veto and clears the preceding ballot", () => {
  open();
  click("Review rounds");
  click("Yes");
  click("Pass device");
  expect(screen.getByRole("button", { name: "Finish review" })).toBeDisabled();
  click("No");
  click("Finish review");
  expect(screen.getByText("No round was approved by everyone.")).toBeVisible();
});
it("requires permission, pauses video and releases object URLs on stop", () => {
  const release = vi.fn();
  vi.stubGlobal(
    "URL",
    Object.assign(class extends URL {}, {
      createObjectURL: () => "blob:test",
      revokeObjectURL: release,
    }),
  );
  const pause = vi
    .spyOn(HTMLMediaElement.prototype, "pause")
    .mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => {});
  open();
  fireEvent.change(screen.getByRole("spinbutton", { name: /Preparation/ }), { target: { value: "0" } });
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  fireEvent.change(document.querySelector("input[type=file]")!, {
    target: {
      files: [new File(["test"], "sample.webm", { type: "video/webm" })],
    },
  });
  expect(screen.getByRole("button", { name: "Review rounds" })).toBeDisabled();
  fireEvent.click(screen.getByLabelText(/I have permission/));
  click("Review rounds");
  click("Yes");
  click("Pass device");
  click("Yes");
  click("Finish review");
  click("Start");
  pause.mockClear();
  click("Yellow · Pause");
  expect(pause).toHaveBeenCalled();
  click("Resume");
  release.mockClear();
  click("Red · Stop");
  expect(release).toHaveBeenCalledWith("blob:test");
  expect(document.querySelector("video")).toBeNull();
  expect(screen.getByText("Shared score · 0")).toBeVisible();
});

it("runs preparation before the round, then advances the approved playlist without awarding automatic points", () => {
  open();
  fireEvent.change(screen.getByRole("combobox", { name: "Rounds" }), { target: { value: "2" } });
  fireEvent.change(screen.getByRole("spinbutton", { name: /Preparation/ }), { target: { value: "1" } });
  for (const input of screen.getAllByRole("spinbutton").slice(1)) fireEvent.change(input, { target: { value: "1" } });
  click("Review rounds");
  for (const button of screen.getAllByRole("button", { name: "Yes" })) fireEvent.click(button);
  click("Pass device");
  for (const button of screen.getAllByRole("button", { name: "Yes" })) fireEvent.click(button);
  click("Finish review");
  vi.useFakeTimers();
  click("Start");
  expect(screen.getByText("Preparation / Pregătire")).toBeVisible();
  act(() => vi.advanceTimersByTime(1100));
  expect(screen.queryByText("Preparation / Pregătire")).toBeNull();
  act(() => vi.advanceTimersByTime(1100));
  expect(screen.getByText("Preparation / Pregătire")).toBeVisible();
  expect(screen.getByText("Shared score · 0")).toBeVisible();
});
