import { z } from "zod";
import { orderReferenceSchema } from "./ids.js";
import type { OrderStatus } from "./order.js";

/**
 * Push notifications for an order's life.
 *
 * Decided 26 Nov 2026 (wiki/decision-log/2026-11-26-order-push-notifications.md):
 * one notification per step, to every phone signed in to the client's
 * account. The wording lives here, beside the statuses it describes, so the
 * API that sends it and the app that receives it cannot disagree about what a
 * notification is.
 */

/**
 * Which step a notification announces.
 *
 * `revised` is an acknowledgement that carried a revision. It replaces the
 * `acknowledged` notification for that step rather than adding a second one,
 * because the client should hear one thing: the order changed.
 */
export const orderNotificationKindSchema = z.enum([
  "placed",
  "acknowledged",
  "revised",
  "dispatched",
  "delivered",
]);
export type OrderNotificationKind = z.infer<typeof orderNotificationKindSchema>;

/**
 * The notification a status move sends, or null for one that sends nothing.
 *
 * `placed` is never reached by a move, only by placing the order, so asking
 * for it here is a mistake and answers null.
 */
export function notificationForStatus(
  status: OrderStatus,
  revised: boolean,
): OrderNotificationKind | null {
  if (status === "acknowledged") return revised ? "revised" : "acknowledged";
  if (status === "dispatched") return "dispatched";
  if (status === "delivered") return "delivered";
  return null;
}

export interface NotificationText {
  title: string;
  body: string;
}

/**
 * What the phone shows. Short enough for a lock screen, and naming the
 * reference every time, because a kitchen with several orders open needs to
 * know which one moved without opening the app.
 */
export function notificationText(
  kind: OrderNotificationKind,
  reference: string,
): NotificationText {
  switch (kind) {
    case "placed":
      return {
        title: "Order received",
        body: `We have your order ${reference}. Acme will confirm it shortly.`,
      };
    case "acknowledged":
      return {
        title: "Order confirmed",
        body: `Acme has confirmed your order ${reference}.`,
      };
    case "revised":
      return {
        title: "Your order changed",
        body: `Acme changed your order ${reference}. Tap to see what is different.`,
      };
    case "dispatched":
      return {
        title: "On its way",
        body: `Your order ${reference} is on its way.`,
      };
    case "delivered":
      return {
        title: "Delivered",
        body: `Your order ${reference} has been delivered.`,
      };
  }
}

/**
 * What rides along with a notification, for the app to act on when it is
 * tapped: which order to open. Parsed on the phone, because a notification's
 * payload arrives as untyped JSON from outside the app.
 */
export const orderNotificationDataSchema = z.object({
  reference: orderReferenceSchema,
  kind: orderNotificationKindSchema,
});
export type OrderNotificationData = z.infer<typeof orderNotificationDataSchema>;

export const pushPlatformSchema = z.enum(["android", "ios"]);
export type PushPlatform = z.infer<typeof pushPlatformSchema>;

/**
 * An Expo push token: `ExponentPushToken[...]`, or the older
 * `ExpoPushToken[...]`. Anything else is not something this app produced.
 */
export const expoPushTokenSchema = z
  .string()
  .max(200)
  .regex(/^Expo(nent)?PushToken\[[^\]]+\]$/, "Not an Expo push token");

/**
 * Registering this phone for notifications, under the session it signed in
 * with. One token per session: signing out removes it.
 */
export const registerDeviceSchema = z.object({
  token: expoPushTokenSchema,
  platform: pushPlatformSchema,
});
export type RegisterDeviceInput = z.infer<typeof registerDeviceSchema>;
