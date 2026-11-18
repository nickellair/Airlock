// @vitest-environment jsdom

import { Activity } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { Drawer } from "./overlay";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

/**
 * A modal dialog left open inside a hidden route keeps the whole page inert.
 * Next hides routes instead of unmounting them, so the overlay has to close
 * itself when it is hidden, and reopen when it is shown again.
 */
describe("Drawer", () => {
  const showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  });
  const close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  });

  beforeEach(() => {
    // jsdom does not implement the modal half of <dialog>.
    HTMLDialogElement.prototype.showModal = showModal;
    HTMLDialogElement.prototype.close = close;
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  const page = (mode: "visible" | "hidden") => (
    <Activity mode={mode}>
      <Drawer returnHref="/orders" title="Order">
        body
      </Drawer>
    </Activity>
  );

  it("opens as a modal when shown", () => {
    render(page("visible"));
    expect(showModal).toHaveBeenCalledTimes(1);
    expect(close).not.toHaveBeenCalled();
  });

  it("closes when its route is hidden, so the next page is not left inert", () => {
    const { rerender } = render(page("visible"));
    rerender(page("hidden"));
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("opens again when its route is shown again", () => {
    const { rerender } = render(page("visible"));
    rerender(page("hidden"));
    rerender(page("visible"));
    expect(showModal).toHaveBeenCalledTimes(2);
  });

  it("closes when it is unmounted", () => {
    const { unmount } = render(page("visible"));
    unmount();
    expect(close).toHaveBeenCalledTimes(1);
  });
});
