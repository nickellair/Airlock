// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

import { AccountMenu } from "./account-menu";

/**
 * Signing out is a form submit, and the menu it lives in is conditionally
 * rendered. That combination has one way to go wrong, and it did: a click
 * handler on the menu container closed the menu, React unmounted the form
 * before the submit event was dispatched, and the Server Action never ran.
 * The button looked like it worked.
 *
 * jsdom cannot reproduce that directly — `userEvent.click` dispatches click
 * and submit in the same task, so the action fires either way and a test
 * asserting "the action was called" passes against the broken code. It did.
 *
 * So this pins the mechanism instead: after clicking Sign out, the form must
 * still be mounted. That is the thing that was false.
 */
describe("the account menu", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  async function openMenu() {
    const onSignOut = vi.fn();
    render(
      <AccountMenu name="Acme Admin" role="Administrator" onSignOut={onSignOut} />,
    );
    await userEvent.click(
      screen.getByRole("button", { name: /account: acme admin/i }),
    );
    return onSignOut;
  }

  it("keeps the sign-out form mounted while the action runs", async () => {
    const onSignOut = await openMenu();
    const signOut = screen.getByRole("menuitem", { name: /sign out/i });

    await userEvent.click(signOut);

    // Closing the menu here is what cancelled the submit in the browser.
    // The redirect unmounts everything soon enough on its own.
    expect(signOut.isConnected).toBe(true);
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  it("closes when something that is not a submit is chosen", async () => {
    await openMenu();

    await userEvent.click(
      screen.getByRole("menuitem", { name: /walkthrough/i }),
    );

    expect(screen.queryByRole("menuitem", { name: /sign out/i })).toBeNull();
  });

  it("offers the docs", async () => {
    await openMenu();

    expect(
      screen.getByRole("menuitem", { name: /^docs$/i }).getAttribute("href"),
    ).toBe("/docs");
  });

  it("points at the account page", async () => {
    await openMenu();

    expect(
      screen.getByRole("menuitem", { name: /^account$/i }).getAttribute("href"),
    ).toBe("/account");
  });
});
