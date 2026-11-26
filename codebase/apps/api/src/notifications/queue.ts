import type { OrderNotificationKind } from "@app/contracts";

/**
 * The nested write that queues an order step's notification.
 *
 * Spread into the `data` of the OrderEvent the step creates, so the event and
 * its notification are one statement in one transaction: a step that commits
 * always has its notification, and a step that rolls back never sends one.
 * The unique index on the event is what stops a step announcing itself twice.
 *
 * Nothing here sends. NotificationDispatcher works the queue.
 */
export function queueNotification(input: {
  clientId: string;
  reference: string;
  kind: OrderNotificationKind;
}) {
  return {
    notification: {
      create: {
        clientId: input.clientId,
        reference: input.reference,
        kind: input.kind,
      },
    },
  };
}
