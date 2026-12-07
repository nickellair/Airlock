// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CopyButton } from "./copy-button";

/**
 * The two cases that matter are the two the user can tell apart: the value
 * reached the clipboard, or it did not.
 *
 * The failure case is the one worth a test. `navigator.clipboard` is absent on
 * an insecure origin and can be denied outright, and a control that ticks
 * anyway is worse than one that does nothing, because the whole point is to
 * be able to trust the value is on the clipboard without checking.
 */
describe("CopyButton", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function stubClipboard(writeText: () => Promise<void>) {
    vi.stubGlobal("navigator", { clipboard: { writeText } });
  }

  it("writes the value and confirms it", async () => {
    const writeText = vi.fn(async () => {});
    stubClipboard(writeText);

    render(<CopyButton value="AC-841108" label="reference" />);
    await userEvent.click(screen.getByRole("button", { name: "Copy reference" }));

    expect(writeText).toHaveBeenCalledWith("AC-841108");
    expect(await screen.findByText("reference copied")).toBeDefined();
  });

  it("keeps its name while it confirms, so the control does not rename itself", async () => {
    stubClipboard(async () => {});

    render(<CopyButton value="GLC-B-0001" label="client code" />);
    const button = screen.getByRole("button", { name: "Copy client code" });
    await userEvent.click(button);

    expect(screen.getByRole("button", { name: "Copy client code" })).toBe(button);
  });

  it("confirms nothing when the clipboard refuses", async () => {
    stubClipboard(async () => {
      throw new Error("Write permission denied.");
    });

    render(<CopyButton value="BAKE0003" label="product code" />);
    await userEvent.click(
      screen.getByRole("button", { name: "Copy product code" }),
    );

    expect(screen.queryByText("product code copied")).toBeNull();
  });
});
