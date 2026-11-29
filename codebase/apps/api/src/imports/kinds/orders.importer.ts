import { actor } from "../../common/staff/staff-context.js";
import {
  REFERENCE_NUMBERS,
  REFERENCE_NUMBER_KEYS,
  statusAfter,
  statusLabel,
  type ReferenceNumberKey,
} from "@app/contracts";
import { changed, type Importer, type RowVerdict } from "../importer.js";
import { cleanText } from "../normalise.js";
import { queueNotification } from "../../notifications/queue.js";

interface OrderValues {
  reference: string;
  soNumber: string;
  shipmentNumber?: string;
  invoiceNumber?: string;
}

type Held = Record<ReferenceNumberKey, string | null>;

interface Loaded {
  existing: Map<string, { status: string } & Held>;
  /** Reference numbers already in use, by key, to the order holding each. */
  holders: Record<ReferenceNumberKey, Map<string, string>>;
}

/**
 * The Orders import: reference numbers only.
 *
 * **Items and prices can never be changed by import.** The spec says so and
 * the schema enforces it: order lines are a frozen copy with no update path.
 * This import touches Acme's three reference numbers and nothing else.
 *
 * Filling the SO on a Placed order acknowledges it, exactly as doing it by
 * hand would, and writes the same history entry. The shipment and invoice
 * numbers (27 Nov 2026) are corrections only: an import never dispatches or
 * delivers an order, because those steps are Acme confirming what physically
 * happened and a spreadsheet cannot confirm that.
 */
export const ordersImporter: Importer<OrderValues, Loaded> = {
  kind: "orders",

  columns: {
    reference: ["Order reference", "Reference", "Order"],
    soNumber: ["SO number", "SO", "SO #"],
    shipmentNumber: ["Shipment number", "Shipment", "Shipment #"],
    invoiceNumber: ["Invoice number", "Invoice", "Invoice #"],
  },

  required: ["reference", "soNumber"],

  template: {
    header: ["Order reference", "SO number", "Shipment number", "Invoice number"],
    examples: [
      ["AC-841108", "SO-55901", "", ""],
      ["AC-841205", "SO-55902", "1042233", "2026118804"],
    ],
  },

  parse(values) {
    const reference = cleanText(values.reference).toUpperCase();
    const soNumber = cleanText(values.soNumber).toUpperCase();
    const label = [reference, soNumber].filter(Boolean).join(" · ") || "(blank row)";

    if (!reference) return { ok: false, reason: "Order reference is missing", label };

    const parsed = REFERENCE_NUMBERS.soNumber.schema.safeParse(soNumber);
    if (!parsed.success) {
      return {
        ok: false,
        reason: soNumber
          ? `"${soNumber}" is not an SO number`
          : "SO number is missing",
        label,
      };
    }

    const result: OrderValues = { reference, soNumber };

    // Optional, and only checked when present: a blank cell means "leave it".
    for (const key of ["shipmentNumber", "invoiceNumber"] as const) {
      const text = cleanText(values[key]);
      if (!text) continue;

      if (!REFERENCE_NUMBERS[key].schema.safeParse(text).success) {
        return {
          ok: false,
          reason: `"${text}" is not a ${REFERENCE_NUMBERS[key].label.toLowerCase()}`,
          label,
        };
      }
      result[key] = text;
    }

    return { ok: true, key: reference, label, values: result };
  },

  async load(prisma, rows) {
    const references = rows.map((row) => row.reference);
    const select = {
      reference: true,
      status: true,
      soNumber: true,
      shipmentNumber: true,
      invoiceNumber: true,
    } as const;

    const [orders, ...held] = await Promise.all([
      prisma.order.findMany({ where: { reference: { in: references } }, select }),
      ...REFERENCE_NUMBER_KEYS.map((key) =>
        prisma.order.findMany({
          where: { [key]: { in: rows.map((row) => row[key]).filter(Boolean) } },
          select,
        }),
      ),
    ]);

    return {
      existing: new Map(orders.map((order) => [order.reference, order])),
      holders: Object.fromEntries(
        REFERENCE_NUMBER_KEYS.map((key, index) => [
          key,
          new Map(
            (held[index] ?? [])
              .filter((order) => order[key])
              .map((order) => [order[key]!, order.reference]),
          ),
        ]),
      ) as Loaded["holders"],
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

    for (const key of REFERENCE_NUMBER_KEYS) {
      const value = values[key];
      if (!value) continue;
      const holder = loaded.holders[key].get(value);
      if (holder && holder !== values.reference) {
        return {
          verdict: "needsAttention",
          changes: [],
          reason: `${REFERENCE_NUMBERS[key].label} already used by order ${holder}`,
        };
      }
    }

    const changes = REFERENCE_NUMBER_KEYS.flatMap((key) =>
      values[key]
        ? changed(REFERENCE_NUMBERS[key].label, existing[key], values[key])
        : [],
    );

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
          select: {
            id: true,
            clientId: true,
            status: true,
            soNumber: true,
            shipmentNumber: true,
            invoiceNumber: true,
          },
        });
        if (!order) return;

        const acknowledging = order.status === "placed";
        const next = acknowledging ? statusAfter("placed") : null;
        const corrected = REFERENCE_NUMBER_KEYS.filter(
          (key) => values[key] && values[key] !== order[key],
        );

        await tx.order.update({
          where: { id: order.id },
          data: {
            ...Object.fromEntries(corrected.map((key) => [key, values[key]])),
            ...(next ? { status: next } : {}),
          },
        });

        if (next) {
          await tx.orderEvent.create({
            data: {
              orderId: order.id,
              ...actor(staff),
              // An import that acknowledges an order tells the client exactly
              // as the button does. Filling in a number alone does not.
              ...queueNotification({
                clientId: order.clientId,
                reference: values.reference,
                kind: "acknowledged",
              }),
              kind: "status",
              action: statusLabel(next),
            },
          });
        }

        // Every number corrected gets its own entry, as it does from the
        // panel, except the SO number on the acknowledgement above, which
        // the acknowledgement itself records.
        for (const key of corrected) {
          if (next && key === "soNumber") continue;
          await tx.orderEvent.create({
            data: {
              orderId: order.id,
              ...actor(staff),
              kind: key,
              action: `${REFERENCE_NUMBERS[key].label} set to ${values[key]}`,
            },
          });
        }
      });
    }
  },
};
