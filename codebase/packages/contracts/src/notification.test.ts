import { describe, expect, it } from "vitest";
import {
  notificationForStatus,
  notificationText,
  orderNotificationDataSchema,
  orderNotificationKindSchema,
  registerDeviceSchema,
} from "./notification.js";
import { ORDER_STATUS_FLOW } from "./order-status.js";

describe("order notifications", () => {
  it("sends one for every status an order can move to", () => {
    // The first status is reached by placing, not by moving.
    for (const step of ORDER_STATUS_FLOW.slice(1)) {
      expect(notificationForStatus(step.id, false)).not.toBeNull();
    }
    expect(notificationForStatus("placed", false)).toBeNull();
  });

  it("says the order changed, once, when an acknowledgement carries a revision", () => {
    expect(notificationForStatus("acknowledged", true)).toBe("revised");
    expect(notificationForStatus("acknowledged", false)).toBe("acknowledged");
    // A revision only rides on acknowledging, so it never changes the others.
    expect(notificationForStatus("delivered", true)).toBe("delivered");
  });

  it("has no notification for the removed Dispatched step", () => {
    expect(orderNotificationKindSchema.safeParse("dispatched").success).toBe(false);
  });

  it("names the order in every notification", () => {
    for (const kind of orderNotificationKindSchema.options) {
      const text = notificationText(kind, "AC-841205");
      expect(text.body).toContain("AC-841205");
      expect(text.title.length).toBeGreaterThan(0);
      expect(text.body).not.toContain("—");
    }
  });

  it("accepts only what the app itself would send", () => {
    expect(
      registerDeviceSchema.safeParse({
        token: "ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]",
        platform: "ios",
      }).success,
    ).toBe(true);
    expect(
      registerDeviceSchema.safeParse({ token: "fcm-raw-token", platform: "android" })
        .success,
    ).toBe(false);
    expect(
      registerDeviceSchema.safeParse({
        token: "ExponentPushToken[x]",
        platform: "web",
      }).success,
    ).toBe(false);
  });

  it("refuses a payload that does not name a real order", () => {
    expect(
      orderNotificationDataSchema.safeParse({ reference: "AC-841205", kind: "placed" })
        .success,
    ).toBe(true);
    expect(
      orderNotificationDataSchema.safeParse({ reference: "../account", kind: "placed" })
        .success,
    ).toBe(false);
  });
});
