import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  VAT_RATE,
  meetsMinimumOrderValue,
  orderTotals,
  shortfallToMinimumFils,
  statusAfter,
  statusStep,
  type PlaceOrderInput,
} from "@app/contracts";
import { PrismaService } from "../prisma/prisma.service.js";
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
    input: { soNumber?: string },
  ): Promise<{ status: string; soNumber?: string }> {
    const order = await this.prisma.order.findUnique({
      where: { reference },
      select: { id: true, status: true },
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

    if (step.next.asks.includes("soNumber") && !input.soNumber) {
      throw new BadRequestException({
        code: "invalid_request",
        message: "An SO number is required to acknowledge an order.",
      });
    }

    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.order.updateMany({
        // The second predicate is the compare-and-swap. A concurrent caller
        // blocks on the row lock, then re-reads and matches nothing.
        where: { id: order.id, status: order.status },
        data: {
          status: next,
          ...(input.soNumber ? { soNumber: input.soNumber } : {}),
        },
      });

      if (count === 0) {
        throw new ConflictException({
          code: "conflict",
          message: "Someone else moved this order. Reload and try again.",
        });
      }

      await tx.orderEvent.create({
        data: {
          orderId: order.id,
          byStaffId: staff.staffId,
          byName: staff.name,
          action: statusStep(next).label,
        },
      });

      return { status: next, soNumber: input.soNumber };
    });
  }

  /**
   * Correct an SO number at any time, which the spec explicitly allows.
   *
   * Separate from `advance` because it is not a transition: it does not move
   * the order and it is valid on an order that has already been delivered.
   */
  async setSoNumber(
    reference: string,
    staff: StaffContext,
    soNumber: string,
  ): Promise<{ soNumber: string }> {
    const order = await this.prisma.order.findUnique({
      where: { reference },
      select: { id: true },
    });

    if (!order) {
      throw new NotFoundException({
        code: "not_found",
        message: `No order with reference ${reference}.`,
      });
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: order.id },
        data: { soNumber },
      });

      await tx.orderEvent.create({
        data: {
          orderId: order.id,
          byStaffId: staff.staffId,
          byName: staff.name,
          action: `SO number set to ${soNumber}`,
        },
      });
    });

    return { soNumber };
  }

  /**
   * Place an order for a client.
   *
   * NOT REACHABLE OVER HTTP YET, and that is the point: placing an order is a
   * client action, so the route belongs to the customer-facing API and cannot
   * exist until a request can prove which client it is. The service is built
   * now because the money invariants need a real writer to test against.
   *
   * `clientId` is an argument rather than part of the input for the same
   * reason — it will come from the request scope, never from the body.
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
        message: "That delivery branch is not available for this account.",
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

      // A per-client MOQ wins over the product's, the way the price does.
      const moq = row.moq ?? row.product.moq;

      if (moq && line.quantity < moq) {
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
              create: [{ byName: order.clientName, action: "Placed" }],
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
  const target = (error as { code?: string; meta?: { target?: unknown } } | null)
    ?.meta?.target;

  return (
    (error as { code?: string } | null)?.code === "P2002" &&
    Array.isArray(target) &&
    target.includes("reference")
  );
}
