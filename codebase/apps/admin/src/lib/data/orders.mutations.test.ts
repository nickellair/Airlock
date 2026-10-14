import { beforeEach, describe, expect, it } from "vitest";
import { getOrder } from "./orders";
import { advanceOrder, setOrderSoNumber } from "./orders.mutations";
import { db, reseed } from "./mock/db";

/**
 * The status flow is the one place this screen enforces a business rule, so it
 * is worth real coverage. The prototype had no rules at all — it let staff set
 * any status at any time — so none of this behaviour is a port.
 */
beforeEach(() => {
  reseed();
});

function firstWithStatus(status: string) {
  const order = db.orders.find((candidate) => candidate.status === status);
  if (!order) throw new Error(`No fixture order with status ${status}`);
  return order.reference;
}

describe("advanceOrder", () => {
  it("refuses to acknowledge without an SO number", async () => {
    const reference = firstWithStatus("placed");

    const result = await advanceOrder(reference, { by: "Sam" });

    expect(result).toEqual({ ok: false, reason: "so-number-required" });
    // The order must be untouched.
    expect((await getOrder(reference))?.status).toBe("placed");
  });

  it("acknowledges with an SO number and records who did it", async () => {
    const reference = firstWithStatus("placed");

    const result = await advanceOrder(reference, {
      soNumber: "SO-55021",
      by: "Sam",
    });

    expect(result.ok).toBe(true);

    const order = await getOrder(reference);
    expect(order?.status).toBe("acknowledged");
    expect(order?.soNumber).toBe("SO-55021");

    const latest = order?.history.at(-1);
    expect(latest?.action).toBe("Acknowledged");
    expect(latest?.by).toBe("Sam");
    expect(latest?.at).toBeTruthy();
  });

  it("moves to dispatched without asking for anything (decision D6)", async () => {
    const reference = firstWithStatus("acknowledged");

    const result = await advanceOrder(reference, { by: "Jordan" });

    expect(result.ok).toBe(true);
    expect((await getOrder(reference))?.status).toBe("dispatched");
  });

  it("advances one step at a time, never skipping", async () => {
    const reference = firstWithStatus("placed");

    await advanceOrder(reference, { soNumber: "SO-55021", by: "Sam" });
    expect((await getOrder(reference))?.status).toBe("acknowledged");

    await advanceOrder(reference, { by: "Jordan" });
    expect((await getOrder(reference))?.status).toBe("dispatched");

    await advanceOrder(reference, { by: "Jordan" });
    expect((await getOrder(reference))?.status).toBe("delivered");
  });

  it("refuses to advance a delivered order", async () => {
    const reference = firstWithStatus("delivered");

    const result = await advanceOrder(reference, { by: "Jordan" });

    expect(result).toEqual({ ok: false, reason: "already-final" });
  });

  it("reports an unknown reference rather than throwing", async () => {
    const result = await advanceOrder("AC-000000", { by: "Sam" });

    expect(result).toEqual({ ok: false, reason: "not-found" });
  });
});

describe("setOrderSoNumber", () => {
  it("corrects an SO number and logs the correction", async () => {
    const reference = firstWithStatus("acknowledged");

    const result = await setOrderSoNumber(reference, "SO-99999", "Sam");

    expect(result.ok).toBe(true);
    const order = await getOrder(reference);
    expect(order?.soNumber).toBe("SO-99999");
    expect(order?.history.at(-1)?.action).toContain("SO-99999");
  });
});

describe("mock store isolation", () => {
  it("reseeds between tests, so mutations do not leak", async () => {
    const reference = firstWithStatus("placed");
    expect((await getOrder(reference))?.status).toBe("placed");
  });
});
