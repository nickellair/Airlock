// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { Walkthrough } from "./walkthrough";

/**
 * The tour's last stop points at Users, and the sidebar only offers Users to
 * someone with the Manage Users switch. The stop has to follow the link, or
 * the tour ends by pointing at nothing and describing a screen that would
 * answer "You do not have access".
 *
 * jsdom has a localStorage, and a fresh one has not seen the tour, so the
 * tour opens on render with no setup.
 */
describe("the walkthrough", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(cleanup);

  it("walks someone who may manage users through all four stops", () => {
    render(<Walkthrough showUsers />);

    expect(screen.getByText(/step 1 of 4/i)).toBeTruthy();
  });

  it("leaves the Users stop out for everyone else", () => {
    render(<Walkthrough showUsers={false} />);

    expect(screen.getByText(/step 1 of 3/i)).toBeTruthy();
  });

  it("leaves the Clients stop out without Manage Clients", () => {
    render(<Walkthrough showUsers={false} showClients={false} />);

    expect(screen.getByText(/step 1 of 2/i)).toBeTruthy();
  });
});
