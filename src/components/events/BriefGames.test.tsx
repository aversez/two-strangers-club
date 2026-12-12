import { afterEach, it, expect, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { I18nProvider } from "@/i18n";
import { BriefGames } from "./BriefGames";
afterEach(() => {
  cleanup();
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
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
  const pause = vi
    .spyOn(HTMLMediaElement.prototype, "pause")
    .mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => {});
  open();
  fireEvent.change(
    document.querySelector("input[type=file]:not([multiple])")!,
    {
      target: {
        files: [new File(["test"], "sample.webm", { type: "video/webm" })],
      },
    },
  );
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
