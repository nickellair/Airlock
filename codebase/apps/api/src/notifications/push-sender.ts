/**
 * Where push notifications go.
 *
 * A port with adapters chosen at boot, like MailSender and PhotoStorage:
 * Expo's push service today, and Azure Notification Hubs or Firebase
 * directly tomorrow if the product ever needs them, as one new class. See
 * wiki/engineering/notifications-hld.md for why Expo was chosen.
 */
export interface PushMessage {
  /** `ExponentPushToken[...]`. */
  to: string;
  title: string;
  body: string;
  /** Read by the app when the notification is tapped. */
  data: Record<string, string>;
}

/**
 * What the push service said about one message, in the order sent.
 *
 * `ticketId` means it was accepted for delivery, not that it arrived: Expo
 * hands it on to Firebase or Apple and reports the outcome later as a
 * receipt. `error` is the service's own code, e.g. `DeviceNotRegistered`.
 */
export type PushTicket =
  | { ok: true; ticketId: string }
  | { ok: false; error: string; message: string };

/** The delivery outcome for one ticket, fetched some minutes after sending. */
export type PushReceipt = { ok: true } | { ok: false; error: string; message: string };

/** The phone uninstalled the app or turned the token off. Stop sending to it. */
export const DEVICE_NOT_REGISTERED = "DeviceNotRegistered";

export abstract class PushSender {
  /**
   * Hand messages to the push service. Resolves with one ticket per message.
   * Throws when the service could not be reached or refused the request as a
   * whole, which is worth retrying.
   */
  abstract send(messages: readonly PushMessage[]): Promise<PushTicket[]>;

  /** Receipts for tickets. A ticket missing from the map is not ready yet. */
  abstract receipts(ticketIds: readonly string[]): Promise<Map<string, PushReceipt>>;
}
