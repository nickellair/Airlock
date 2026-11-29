import { actor } from "../common/staff/staff-context.js";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  REFERENCE_NUMBERS,
  REFERENCE_NUMBER_KEYS,
  VAT_RATE,
  meetsMinimumOrderValue,
  minimumQuantity,
  notificationForStatus,
  orderTotals,
  shortfallToMinimumFils,
  statusAfter,
  statusStep,
  type AdvanceOrderInput,
  type OrderRevision,
  type PlaceOrderInput,
  type ReferenceNumberKey,
  type ReferenceNumbers,
  type ReviseOrderInput,
  type SetReferenceNumbersInput,
} from "@app/contracts";
import { uniqueConstraintFields } from "../common/errors/prisma-error.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { queueNotification } from "../notifications/queue.js";
import type { StaffContext } from "../common/staff/staff-context.js";

/** Everything an order line freezes, resolved before anything is written. */
interface ResolvedLine {
  productId: string;
  code: string;
  name: string;
  brand: string;
  packing: string;
  unit: string;
  imageUrl: string | null;
  quantity: number;
  unitPriceFils: number;
}

/** A standing line, as `advance` reads it when planning a revision. */
interface RevisableLine {
  id: string;
  position: number;
  code: string;
  name: string;
  unit: string;
  quantity: number;
  unitPriceFils: number;
}

interface PlannedChange {
  lineId: string;
  kind: "reduced" | "withdrawn";
  quantityAfter: number;
}

interface RevisionPlan {
  changes: PlannedChange[];
  detail: OrderRevision;
  totals: { subtotalFils: number; vatFils: number; totalFils: number };
}

/**
 * Work out what a requested revision implies, and refuse it if it is not one.
 *
 * Pure, and separate from the transaction for that reason: every rule below is
 * a property of the request and the order as read, so they are all decidable
 * before anything is written, and all of them answer with a 400 rather than a
 * half-applied revision.
 *
 * Four rules, each with a reason:
 *
 *  1. **Only while placed.** Revising is part of acknowledging an order Acme
 *     cannot fill, not a standing power to edit. Once the customer has been
 *     told the order is accepted, changing it again needs a conversation this
 *     product does not model.
 *  2. **Only downwards.** An increase would raise what the customer owes
 *     without their consent, which is a new offer rather than information.
 *  3. **No line twice.** Two instructions for one line have no defined
 *     meaning, and silently taking the last would be a quantity nobody chose.
 *  4. **Something has to survive.** orderSchema requires at least one line and
 *     there is no cancelled status, so an emptied order has nowhere to go.
 */
function planRevision(
  order: {
    status: string;
    subtotalFils: number;
    totalFils: number;
    lines: RevisableLine[];
  },
  input: ReviseOrderInput,
): RevisionPlan {
  if (order.status !== "placed") {
    throw new ConflictException({
      code: "conflict",
      message:
        "An order can only be changed while it is being acknowledged. This one has already moved on.",
    });
  }

  const byPosition = new Map(order.lines.map((line) => [line.position, line]));
  const seen = new Set<number>();
  const changes: PlannedChange[] = [];
  const detailLines: OrderRevision["lines"] = [];
  /** Position to final quantity, starting from what is there now. */
  const finalQuantities = new Map(
    order.lines.map((line) => [line.position, line.quantity]),
  );

  for (const requested of input.lines) {
    const line = byPosition.get(requested.position);

    if (!line) {
      throw new BadRequestException({
        code: "invalid_request",
        message: `This order has no line ${requested.position} left to change.`,
      });
    }

    if (seen.has(requested.position)) {
      throw new BadRequestException({
        code: "invalid_request",
        message: `${line.name} was given two different quantities.`,
      });
    }
    seen.add(requested.position);

    if (requested.quantity >= line.quantity) {
      throw new BadRequestException({
        code: "invalid_request",
        message: `${line.name} can only be reduced. It is already ${line.quantity} ${line.unit}.`,
      });
    }

    const withdrawn = requested.quantity === 0;

    changes.push({
      lineId: line.id,
      kind: withdrawn ? "withdrawn" : "reduced",
      quantityAfter: requested.quantity,
    });

    detailLines.push({
      code: line.code,
      name: line.name,
      unit: line.unit,
      change: withdrawn ? "withdrawn" : "reduced",
      quantityBefore: line.quantity,
      quantityAfter: requested.quantity,
    });

    finalQuantities.set(requested.position, requested.quantity);
  }

  const survivors = order.lines
    .map((line) => ({
      quantity: finalQuantities.get(line.position) ?? line.quantity,
      unitPriceFils: line.unitPriceFils,
    }))
    .filter((line) => line.quantity > 0);

  if (survivors.length === 0) {
    throw new BadRequestException({
      code: "invalid_request",
      message:
        "An order cannot be emptied. Leave at least one item, or call the client to agree what happens to this order.",
    });
  }

  const totals = orderTotals(survivors);

  return {
    changes,
    totals,
    detail: {
      lines: detailLines,
      subtotalFilsBefore: order.subtotalFils,
      totalFilsBefore: order.totalFils,
      subtotalFilsAfter: totals.subtotalFils,
      totalFilsAfter: totals.totalFils,
    },
  };
}

/**
 * The only place an order is written.
 *
 * Reads live in OrdersRepository; this is deliberately separate because the
 * invariants that matter — frozen lines, stored totals, forward-only status —
 * are all properties of the write path, and having one writer is what makes
 * them provable.
 */
@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Move an order to the next status in the flow.
   *
   * The target status is derived, never supplied: the caller says "advance"
   * and the server computes where that goes, so a stale page cannot skip a
   * step. The prototype allowed any status at any time; this does not.
   *
   * Race-safe by compare-and-swap. The UPDATE carries the status we read in
   * its WHERE clause, so a second concurrent call matches zero rows and is
   * rejected rather than writing a second event for a move that already
   * happened. A double-clicked button is a real bug the mock could not have.
   */
  async advance(
    reference: string,
    staff: StaffContext,
    input: AdvanceOrderInput,
  ): Promise<{ status: string } & ReferenceNumbers> {
    const order = await this.prisma.order.findUnique({
      where: { reference },
      select: {
        id: true,
        clientId: true,
        status: true,
        subtotalFils: true,
        totalFils: true,
        // Only the lines still standing, in the order a revision names them.
        lines: {
          where: { withdrawnAt: null },
          orderBy: { position: "asc" },
          select: {
            id: true,
            position: true,
            code: true,
            name: true,
            unit: true,
            quantity: true,
            unitPriceFils: true,
          },
        },
      },
    });

    if (!order) {
      throw new NotFoundException({
        code: "not_found",
        message: `No order with reference ${reference}.`,
      });
    }

    const step = statusStep(order.status);
    const next = statusAfter(order.status);

    if (!step.next || !next) {
      throw new ConflictException({
        code: "conflict",
        message: `This order is already ${step.label} and cannot go further.`,
      });
    }

    /**
     * Planned before the transaction opens, because every input to it is
     * immutable under the compare-and-swap below: this service is the only
     * writer of an order, and the one concurrent change that could invalidate
     * the plan is another advance, which the swap already rejects.
     *
     * Planned before the reference numbers are checked, too: a revision sent
     * for an order that is past Placed is refused for that reason, which is
     * the more useful thing to say than that a number is missing.
     */
    const plan = input.revision
      ? planRevision(order, input.revision)
      : null;

    /**
     * Each step names the reference numbers it needs (REFERENCE_NUMBERS), and
     * only those are written: a number the step did not ask for is ignored
     * even if sent, so a stale form cannot overwrite one typed at an earlier
     * step. Corrections go through setReferenceNumbers.
     */
    const missing = step.next.asks.filter((key) => !input[key]);
    if (missing.length > 0) {
      const labels = missing.map((key) => REFERENCE_NUMBERS[key].label).join(" and ");
      throw new BadRequestException({
        code: "invalid_request",
        message: `${labels} is required before this order can be ${statusStep(next).label.toLowerCase()}.`,
      });
    }
    const typed = pickReferenceNumbers(input, step.next.asks);

    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.order.updateMany({
        // The second predicate is the compare-and-swap. A concurrent caller
        // blocks on the row lock, then re-reads and matches nothing.
        where: { id: order.id, status: order.status },
        data: {
          status: next,
          ...typed,
          // Written in the same statement as the status, and not optional:
          // Order_totals_consistent rejects any row where the three disagree.
          ...(plan ? plan.totals : {}),
        },
      }).catch(rethrowReferenceNumberCollision);

      if (count === 0) {
        throw new ConflictException({
          code: "conflict",
          message: "Someone else moved this order. Reload and try again.",
        });
      }

      if (plan) {
        // Sequential rather than Promise.all: these share a transaction, and
        // the interactive client serialises them anyway.
        for (const change of plan.changes) {
          await tx.orderLine.update({
            where: { id: change.lineId },
            data:
              change.kind === "withdrawn"
                ? { withdrawnAt: new Date() }
                : { quantity: change.quantityAfter },
          });
        }
      }

      // The notification this step sends rides on its history entry, in this
      // transaction: if the move rolls back, so does the push.
      const notifies = notificationForStatus(next, plan !== null);

      await tx.orderEvent.create({
        data: {
          orderId: order.id,
          ...actor(staff),
          ...(notifies
            ? queueNotification({ clientId: order.clientId, reference, kind: notifies })
            : {}),
          ...(plan
            ? {
                kind: "revised" as const,
                action: `${statusStep(next).label} with changes`,
                detail: plan.detail,
              }
            : { kind: "status" as const, action: statusStep(next).label }),
        },
      });

      return { status: next, ...typed };
    });
  }

  /**
   * Correct reference numbers at any time, which Acme allows (27 Nov 2026 D3).
   *
   * Separate from `advance` because it is not a transition: it does not move
   * the order and it is valid on an order that has already been delivered.
   * One history entry per number that actually changed, each with its own
   * kind, so the timeline can say which number moved rather than "something
   * was corrected".
   */
  async setReferenceNumbers(
    reference: string,
    staff: StaffContext,
    input: SetReferenceNumbersInput,
  ): Promise<ReferenceNumbers> {
    const order = await this.prisma.order.findUnique({
      where: { reference },
      select: { id: true, soNumber: true, shipmentNumber: true, invoiceNumber: true },
    });

    if (!order) {
      throw new NotFoundException({
        code: "not_found",
        message: `No order with reference ${reference}.`,
      });
    }

    const changed = REFERENCE_NUMBER_KEYS.filter(
      (key) => input[key] !== undefined && input[key] !== order[key],
    );
    const after: ReferenceNumbers = Object.fromEntries(
      REFERENCE_NUMBER_KEYS.map((key) => [key, input[key] ?? order[key] ?? undefined]),
    );

    if (changed.length === 0) return after;

    await this.prisma.$transaction(async (tx) => {
      await tx.order
        .update({
          where: { id: order.id },
          data: pickReferenceNumbers(input, changed),
        })
        .catch(rethrowReferenceNumberCollision);

      for (const key of changed) {
        await tx.orderEvent.create({
          data: {
            orderId: order.id,
            ...actor(staff),
            kind: key,
            action: `${REFERENCE_NUMBERS[key].label} set to ${input[key]}`,
          },
        });
      }
    });

    return after;
  }

  /**
   * Place an order for a client.
   *
   * Reached over HTTP by POST /me/orders, which is the one write a customer
   * may make: placing an order is a client action, so the route belongs to the
   * customer-facing API and could not exist until a request could prove which
   * client it is.
   *
   * `clientId` is an argument rather than part of the input for that same
   * reason — it comes from the request scope, never from the body.
   *
   * Prices are never taken from the caller. Every line is priced from the
   * client's approved range and the product's own fields are copied onto the
   * line, so the order stops depending on the catalogue the moment it exists.
   */
  async place(
    clientId: string,
    input: PlaceOrderInput,
  ): Promise<{ reference: string }> {
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
      select: { id: true, name: true, status: true },
    });

    if (!client) {
      throw new NotFoundException({
        code: "not_found",
        message: "No such client.",
      });
    }

    if (client.status !== "active") {
      throw new ConflictException({
        code: "conflict",
        message: "This account is inactive and cannot place orders.",
      });
    }

    const addressVersionId = await this.currentAddressVersion(
      clientId,
      input.addressId,
    );
    const lines = await this.resolveLines(clientId, input);
    const totals = orderTotals(lines);

    if (!meetsMinimumOrderValue(totals)) {
      const shortfall = shortfallToMinimumFils(totals);
      throw new BadRequestException({
        code: "invalid_request",
        message: `Add AED ${(shortfall / 100).toFixed(2)} more to place your order.`,
      });
    }

    return this.insert({
      clientId,
      clientName: client.name,
      addressId: input.addressId,
      addressVersionId,
      lines,
      totals,
    });
  }

  /** The branch must be this client's, and must not have been removed. */
  private async currentAddressVersion(
    clientId: string,
    addressId: string,
  ): Promise<string> {
    const address = await this.prisma.address.findFirst({
      where: { id: addressId, clientId, removedAt: null },
      select: {
        versions: { orderBy: { version: "desc" }, take: 1, select: { id: true } },
      },
    });

    const version = address?.versions.at(0);

    if (!version) {
      throw new BadRequestException({
        code: "invalid_request",
        message: "That delivery address is not available for this account.",
      });
    }

    return version.id;
  }

  /**
   * Turn `{ productId, quantity }` into the frozen copy that gets stored.
   *
   * A product the client is not approved for is refused rather than priced
   * from the catalogue: the approved range is what a client may order, and
   * falling back to the base price would quietly sell at the wrong price.
   */
  private async resolveLines(
    clientId: string,
    input: PlaceOrderInput,
  ): Promise<ResolvedLine[]> {
    const productIds = input.lines.map((line) => line.productId);

    if (new Set(productIds).size !== productIds.length) {
      throw new BadRequestException({
        code: "invalid_request",
        message: "The same product appears more than once.",
      });
    }

    const approved = await this.prisma.approvedProduct.findMany({
      where: { clientId, productId: { in: productIds } },
      include: { product: true },
    });

    const byProductId = new Map(approved.map((row) => [row.productId, row]));

    return input.lines.map((line) => {
      const row = byProductId.get(line.productId);

      if (!row || row.product.archivedAt || row.product.status !== "active") {
        throw new BadRequestException({
          code: "invalid_request",
          message: "One of these products is no longer available to order.",
        });
      }

      const moq = minimumQuantity(row.moq, row.product.moq);

      if (line.quantity < moq) {
        throw new BadRequestException({
          code: "invalid_request",
          message: `${row.product.name} has a minimum order of ${moq}.`,
        });
      }

      return {
        productId: row.productId,
        code: row.product.code,
        name: row.product.name,
        brand: row.product.brand,
        // The client's own packing and unit win when Acme has set them.
        packing: row.packing ?? row.product.packing,
        unit: row.unit ?? row.product.unit,
        imageUrl: row.product.imageUrl,
        quantity: line.quantity,
        unitPriceFils: row.clientPriceFils,
      };
    });
  }

  /**
   * Write the order, retrying if two placements picked the same reference.
   *
   * References are "max + 1" rather than a sequence, which is a race: two
   * concurrent placements can read the same maximum. The unique index is the
   * actual guarantee and the retry is what turns a collision into a new
   * number. A Postgres sequence replaces both when placement ships.
   */
  private async insert(order: {
    clientId: string;
    clientName: string;
    addressId: string;
    addressVersionId: string;
    lines: ResolvedLine[];
    totals: { subtotalFils: number; vatFils: number; totalFils: number };
  }): Promise<{ reference: string }> {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const reference = await this.nextReference();

      try {
        await this.prisma.order.create({
          data: {
            reference,
            clientId: order.clientId,
            addressId: order.addressId,
            addressVersionId: order.addressVersionId,
            subtotalFils: order.totals.subtotalFils,
            vatFils: order.totals.vatFils,
            totalFils: order.totals.totalFils,
            vatRateBps: Math.round(VAT_RATE * 10_000),
            lines: {
              create: order.lines.map((line, position) => ({
                position,
                ...line,
              })),
            },
            events: {
              // The client has no Staff row, so byStaffId stays null and the
              // name is frozen: "Placed by Copper Pot Kitchen".
              create: [
                {
                  kind: "placed",
                  byName: order.clientName,
                  action: "Placed",
                  // "We have your order", to every phone on the account,
                  // the one that placed it included: a kitchen's other
                  // phones learn of it, and this one gets the reference.
                  ...queueNotification({
                    clientId: order.clientId,
                    reference,
                    kind: "placed",
                  }),
                },
              ],
            },
          },
        });

        return { reference };
      } catch (error) {
        if (!isReferenceCollision(error)) throw error;
      }
    }

    throw new ConflictException({
      code: "conflict",
      message: "Could not allocate an order reference. Try again.",
    });
  }

  /** AC-841301 -> AC-841302. Six digits, per orderReferenceSchema. */
  private async nextReference(): Promise<string> {
    const latest = await this.prisma.order.findFirst({
      orderBy: { reference: "desc" },
      select: { reference: true },
    });

    const current = Number(latest?.reference.slice(3) ?? 0);

    return `AC-${String(current + 1).padStart(6, "0")}`;
  }
}

function isReferenceCollision(error: unknown): boolean {
  return uniqueConstraintFields(error)?.includes("reference") ?? false;
}

/** Just the named keys, and only those that were given. */
function pickReferenceNumbers(
  input: ReferenceNumbers,
  keys: readonly ReferenceNumberKey[],
): Partial<Record<ReferenceNumberKey, string>> {
  return Object.fromEntries(
    keys.filter((key) => input[key]).map((key) => [key, input[key]]),
  );
}

/**
 * Each of Acme's three numbers is unique across orders. Typing one another
 * order already holds is a mistake worth naming, not a 500.
 */
function rethrowReferenceNumberCollision(error: unknown): never {
  const fields = uniqueConstraintFields(error);
  const key = REFERENCE_NUMBER_KEYS.find((candidate) => fields?.includes(candidate));

  if (key) {
    throw new ConflictException({
      code: "conflict",
      message: `That ${REFERENCE_NUMBERS[key].label} is already on another order.`,
    });
  }

  throw error;
}
