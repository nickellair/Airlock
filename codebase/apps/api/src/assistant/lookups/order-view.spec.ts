import { describe, expect, it } from "vitest";
import type { Order } from "@app/contracts";
import { toAssistantOrder } from "./order-view.js";

/**
 * An order as the assistant may describe it.
 *
 * The part worth pinning is the revision. Acme can reduce an order while
 * acknowledging it, and when a client asks "what changed?" the answer has to
 * be the record Acme confirmed, read back as it was stored, and nothing when
 * the order was never changed.
 */
const order = (history: Order["history"]): Order => ({
  reference: "AC-841205",
  status: "acknowledged",
  clientId: "c1",
  addressId: "a1",
  address: {
    id: "a1",
    label: "Karama",
    line: "Shop 4",
    area: "",
    siteContact: "",
    phone: "",
  },
  lines: [
    {
      productId: "p1",
      name: "Whole Chicken",
      code: "PC-WHL",
      brand: "",
      packing: "10 x 1kg",
      unit: "carton",
      quantity: 3,
      unitPriceFils: 11_800,
    },
  ],
  placedAt: "2026-06-16T08:00:00.000Z",
  soNumber: "AC-G-LSO/55021",
  history,
});

const revision = {
  lines: [
    {
      code: "PC-WHL",
      name: "Whole Chicken",
      unit: "carton",
      change: "reduced" as const,
      quantityBefore: 5,
      quantityAfter: 3,
    },
    {
      code: "PC-WNG",
      name: "Chicken Wings",
      unit: "carton",
      change: "withdrawn" as const,
      quantityBefore: 2,
      quantityAfter: 0,
    },
  ],
  subtotalFilsBefore: 77_000,
  totalFilsBefore: 80_850,
  subtotalFilsAfter: 35_400,
  totalFilsAfter: 37_170,
};

describe("toAssistantOrder", () => {
  it("carries the status, the SO number and the address label", () => {
    const view = toAssistantOrder(order([]));
    expect(view.order).toMatchObject({
      reference: "AC-841205",
      status: "acknowledged",
      soNumber: "AC-G-LSO/55021",
      addressLabel: "Karama",
    });
  });

  it("adds the totals up the way every other screen does", () => {
    // 3 x 118.00 = 354.00, plus 5% VAT.
    expect(toAssistantOrder(order([])).order.totals).toEqual({
      subtotalFils: 35_400,
      vatFils: 1_770,
      totalFils: 37_170,
    });
  });

  it("reports what Acme changed, exactly as it was recorded", () => {
    const view = toAssistantOrder(
      order([
        { at: "2026-06-16T08:00:00.000Z", by: "Client", action: "Placed", kind: "placed" },
        {
          at: "2026-06-16T10:00:00.000Z",
          by: "Acme Admin",
          action: "Acknowledged with changes",
          kind: "revised",
          revision,
        },
      ]),
    );
    expect(view.revision).toEqual(revision);
  });

  it("reports no change for an order that was never revised", () => {
    const view = toAssistantOrder(
      order([
        { at: "2026-06-16T08:00:00.000Z", by: "Client", action: "Placed", kind: "placed" },
        { at: "2026-06-16T10:00:00.000Z", by: "Acme Admin", action: "Acknowledged", kind: "status" },
      ]),
    );
    expect(view.revision).toBeUndefined();
  });
});
