import { actor } from "../../common/staff/staff-context.js";
import { soNumberSchema, statusAfter, statusLabel } from "@app/contracts";
import { changed, type Importer, type RowVerdict } from "../importer.js";
import { cleanText } from "../normalise.js";
import { queueNotification } from "../../notifications/queue.js";

interface OrderValues {
  reference: string;
  soNumber: string;
}

interface Loaded {
  existing: Map<string, { status: string; soNumber: string | null }>;
  /** SO numbers already in use, to the order holding them. */
  referenceBySoNumber: Map<string, string>;
}

/**
 * The Orders import: reference numbers only.
 *
 * **Items and prices can never be changed by import.** The spec says so and
 * the schema enforces it — order lines are a frozen copy with no update path.
 * This import touches the SO number and nothing else.
 *
 * The spec also says filling Picklist # and Invoice # moves an order to
 * Dispatched. Decision D6 removed picklist and invoice numbers from the
 * product entirely, so those columns do not exist and there is no import
 * route to Dispatched. Following the decision log, which supersedes the spec.
 *
 * Filling the SO on a Placed order acknowledges it, exactly as doing it by
 * hand would, and writes the same history entry.
 */
export const ordersImporter: Importer<OrderValues, Loaded> = {
  kind: "orders",

  columns: {
    reference: ["Order reference", "Reference", "Order"],
    soNumber: ["SO number", "SO", "SO #"],
  },

  required: ["reference", "soNumber"],

  template: {
    header: ["Order reference", "SO number"],
    examples: [
      ["AC-841108", "SO-55901"],
      ["AC-841205", "SO-55902"],
    ],
  },

  parse(values) {
    const reference = cleanText(values.reference).toUpperCase();
    const soNumber = cleanText(values.soNumber).toUpperCase();
    const label = [reference, soNumber].filter(Boolean).join(" · ") || "(blank row)";

    if (!reference) return { ok: false, reason: "Order reference is missing", label };

    const parsed = soNumberSchema.safeParse(soNumber);
    if (!parsed.success) {
      return {
        ok: false,
        reason: soNumber
          ? `"${soNumber}" is not an SO number`
          : "SO number is missing",
        label,
      };
    }

    return { ok: true, key: reference, label, values: { reference, soNumber } };
  },

  async load(prisma, rows) {
    const references = rows.map((row) => row.reference);
    const soNumbers = rows.map((row) => row.soNumber);

    const [orders, holders] = await Promise.all([
      prisma.order.findMany({
        where: { reference: { in: references } },
        select: { reference: true, status: true, soNumber: true },
      }),
      prisma.order.findMany({
        where: { soNumber: { in: soNumbers } },
        select: { reference: true, soNumber: true },
      }),
    ]);

    return {
      existing: new Map(orders.map((order) => [order.reference, order])),
      referenceBySoNumber: new Map(
        holders
          .filter((order) => order.soNumber)
          .map((order) => [order.soNumber!, order.reference]),
      ),
    };
  },

  diff(values, loaded): RowVerdict {
    const existing = loaded.existing.get(values.reference);

    // An import never creates an order: orders come from clients placing them.
    if (!existing) {
      return {
        verdict: "needsAttention",
        changes: [],
        reason: `Unknown order reference ${values.reference}`,
      };
    }

    const holder = loaded.referenceBySoNumber.get(values.soNumber);
    if (holder && holder !== values.reference) {
      return {
        verdict: "needsAttention",
        changes: [],
        reason: `SO number already used by order ${holder}`,
      };
    }

    const changes = changed("SO number", existing.soNumber, values.soNumber);

    // Filling the SO on a Placed order is an acknowledgement.
    const next =
      existing.status === "placed" ? statusAfter("placed") : null;

    if (next && changes.length > 0) {
      changes.push({
        field: "Status",
        from: statusLabel("placed"),
        to: statusLabel(next),
      });
    }

    return changes.length === 0
      ? { verdict: "unchanged", changes: [] }
      : { verdict: "updated", changes };
  },

  async apply(prisma, rows, staff) {
    for (const values of rows) {
      await prisma.$transaction(async (tx) => {
        const order = await tx.order.findUnique({
          where: { reference: values.reference },
          select: { id: true, clientId: true, status: true },
        });
        if (!order) return;

        const acknowledging = order.status === "placed";
        const next = acknowledging ? statusAfter("placed") : null;

        await tx.order.update({
          where: { id: order.id },
          data: {
            soNumber: values.soNumber,
            ...(next ? { status: next } : {}),
          },
        });

        await tx.orderEvent.create({
          data: {
            orderId: order.id,
            ...actor(staff),
            // An import that acknowledges an order tells the client exactly
            // as the button does. Filling in an SO number alone does not.
            ...(next
              ? queueNotification({
                  clientId: order.clientId,
                  reference: values.reference,
                  kind: "acknowledged",
                })
              : {}),
            // Was left to the default, which is `status`, so an import that
            // only filled the SO number read as a status change in history.
            kind: next ? "status" : "soNumber",
            action: next
              ? statusLabel(next)
              : `SO number set to ${values.soNumber}`,
          },
        });
      });
    }
  },
};
