// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * What the mocked router reports. A soft navigation in this app is a new value
 * here followed by a re-render, which is what the real hook does too.
 */
let pathname = "/orders";

vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

/*
 * Neither of these has anything to do with the heading, and both reach for a
 * router and a Server Action that would then need mocking themselves.
 */
vi.mock("@/components/domain/command-palette/command-palette", () => ({
  CommandPalette: () => null,
}));
vi.mock("./account-menu", () => ({ AccountMenu: () => null }));

import { TopBar, titleFor } from "./top-bar";

/**
 * The top bar's heading is the only `h1` on a console page.
 *
 * It was once resolved on the server, in the console layout, from a path that
 * middleware attached to the request. That was written as a fix and shipped a
 * regression: a layout does not re-render on navigation, so the title stuck at
 * whatever page was loaded first and every soft navigation after it lied.
 * Opening Clients from Orders left the heading reading "Orders".
 *
 * The first case is the guard. It moves the path under an already mounted top
 * bar, which is all a soft navigation is, and insists the heading follows.
 */
describe("the top bar heading", () => {
  beforeEach(() => {
    pathname = "/orders";
  });

  afterEach(cleanup);

  const props = { name: "Acme Admin", role: "Administrator", onSignOut: vi.fn() };

  function heading() {
    return screen.getByRole("heading", { level: 1 }).textContent;
  }

  it("follows a navigation rather than keeping the first page's title", () => {
    const { rerender } = render(<TopBar {...props} />);
    expect(heading()).toBe("Orders");

    pathname = "/clients/cl-1/addresses";
    rerender(<TopBar {...props} />);

    expect(heading()).toBe("Clients");
  });

  it("is in the markup on the first render, before any navigation", () => {
    pathname = "/docs/mobile/getting-started";
    render(<TopBar {...props} />);

    expect(heading()).toBe("Docs");
  });

  it("names each section from its path prefix", () => {
    expect(titleFor("/orders/ORD-1")).toBe("Orders");
    expect(titleFor("/clients")).toBe("Clients");
    expect(titleFor("/products")).toBe("Products");
    expect(titleFor("/users")).toBe("Users");
    expect(titleFor("/contact")).toBe("Contact details");
    expect(titleFor("/account")).toBe("Account");
    expect(titleFor("/docs")).toBe("Docs");
  });

  it("falls back to the dashboard for a path with no entry", () => {
    expect(titleFor("/")).toBe("Dashboard");
    expect(titleFor("/something-added-later")).toBe("Dashboard");
  });
});
