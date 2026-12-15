// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

import { Sidebar } from "./sidebar";

const COUNTS = { awaiting: 0, clients: 0, products: 0 };

/**
 * The Administration group is the one part of the nav that depends on who
 * is signed in: Users is a 403 for anyone without the Manage Users switch,
 * so the link goes with the switch. Contact details stays for everyone,
 * read-only for all but an Administrator (decision log, 11 Dec 2026). That decision arrives as one boolean,
 * which an inverted condition or a dropped prop would silently flip for
 * every Administrator while everything else stayed green.
 */
describe("the sidebar", () => {
  afterEach(cleanup);

  it("offers Users to someone who may manage them", () => {
    render(<Sidebar counts={COUNTS} showUsers />);

    expect(
      screen.getByRole("link", { name: /^users$/i }).getAttribute("href"),
    ).toBe("/users");
    expect(screen.getByRole("heading", { name: /administration/i })).toBeTruthy();
  });

  it("hides Users from everyone else, and keeps Contact details", () => {
    render(<Sidebar counts={COUNTS} showUsers={false} />);

    expect(screen.queryByRole("link", { name: /^users$/i })).toBeNull();
    expect(
      screen.getByRole("link", { name: /^contact details$/i }).getAttribute("href"),
    ).toBe("/contact");
    // The rest of the nav is not what the switch is about.
    expect(screen.getByRole("link", { name: /^clients/i })).toBeTruthy();
  });

  it("offers Products only to someone who may see the catalogue", () => {
    render(<Sidebar counts={COUNTS} showUsers={false} showProducts={false} />);
    expect(screen.queryByRole("link", { name: /^products/i })).toBeNull();
    cleanup();

    render(<Sidebar counts={COUNTS} showUsers={false} showProducts />);
    expect(
      screen.getByRole("link", { name: /^products/i }).getAttribute("href"),
    ).toBe("/products");
  });

  // 15 Dec 2026: a default Operations account has no Manage Clients.
  it("offers Clients only to someone who may manage them", () => {
    render(<Sidebar counts={COUNTS} showUsers={false} showClients={false} />);
    expect(screen.queryByRole("link", { name: /^clients/i })).toBeNull();
    cleanup();

    render(
      <Sidebar counts={COUNTS} showUsers={false} showClients={false} showProducts={false} />,
    );
    // A group with nothing in it does not leave its heading behind.
    expect(screen.queryByRole("heading", { name: /catalogue & clients/i })).toBeNull();
  });
});
