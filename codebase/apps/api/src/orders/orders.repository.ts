import { Injectable } from "@nestjs/common";
import {
  STATUSES_AWAITING_ACTION,
  orderStatusSchema,
  type Order,
  type OrderListItem,
  type OrderStatus,
  type Page,
} from "@app/contracts";
import { PrismaService } from "../prisma/prisma.service.js";
import { toHistory } from "./order-history.js";
import {
  contains,
  pageOf,
  paginationFor,
  type ListParams,
} from "../common/paging.js";

export interface OrderListParams extends ListParams {
  status?: OrderStatus;
  clientId?: string;
}

/**
 * The order book, for Acme staff.
 *
 * Replaces the admin's mock `lib/data/orders.ts`. Newest first, which is what
 * the spec asks for and what the mock did.
 *
 * Searchable by order reference, any of Acme's three reference numbers, or
 * client name.
 */
@Injectable()
export class OrdersRepository {
  constructor(private readonly prisma: PrismaService) {}

  async list(params: OrderListParams): Promise<Page<OrderListItem>> {
    const pagination = paginationFor(params);
    const search = contains(params.q);

    const where = {
      ...(params.status ? { status: params.status } : {}),
      ...(params.clientId ? { clientId: params.clientId } : {}),
      ...(search
        ? {
            OR: [
              { reference: search },
              { soNumber: search },
              { shipmentNumber: search },
              { invoiceNumber: search },
              { client: { name: search } },
            ],
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        orderBy: { placedAt: "desc" },
        skip: pagination.skip,
        take: pagination.take,
        include: {
          client: { select: { id: true, name: true, code: true } },
          addressVersion: { select: { label: true, code: true } },
          _count: { select: { lines: true } },
        },
      }),
      this.prisma.order.count({ where }),
    ]);

    const items: OrderListItem[] = rows.map((row) => ({
      reference: row.reference,
      status: row.status,
      clientId: row.client.id,
      clientName: row.client.name,
      clientCode: row.client.code,
      // What the order was actually delivered to, from the frozen snapshot.
      branchLabel: row.addressVersion.label,
      ...(row.addressVersion.code
        ? { addressCode: row.addressVersion.code }
        : {}),
      placedAt: row.placedAt.toISOString(),
      itemCount: row._count.lines,
      // Stored at placement by orderTotals(); a test asserts they agree.
      estimatedTotalFils: row.totalFils,
      soNumber: row.soNumber ?? undefined,
      shipmentNumber: row.shipmentNumber ?? undefined,
      invoiceNumber: row.invoiceNumber ?? undefined,
    }));

    return pageOf(items, total, pagination);
  }

  /**
   * One order, in the full contract shape.
   *
   * The address is rebuilt from the frozen AddressVersion, so editing or
   * removing the branch cannot change what this returns.
   */
  async get(reference: string): Promise<Order | null> {
    const row = await this.prisma.order.findFirst({
      where: { reference },
      include: {
        // Withdrawn lines are absent from the order, not struck through: the
        // revision on its history is what says one was there.
        lines: { where: { withdrawnAt: null }, orderBy: { position: "asc" } },
        events: { orderBy: { at: "asc" } },
        addressVersion: true,
        // Only the code. The panel identifies the client by it, and a whole
        // client row here would be a second copy of data the order book
        // already holds.
        client: { select: { code: true } },
      },
    });

    if (!row) return null;

    return {
      reference: row.reference,
      status: row.status,
      clientId: row.clientId,
      clientCode: row.client.code,
      addressId: row.addressId ?? row.addressVersion.addressId,
      address: {
        id: row.addressVersion.addressId,
        label: row.addressVersion.label,
        ...(row.addressVersion.code ? { code: row.addressVersion.code } : {}),
        line: row.addressVersion.line,
        area: row.addressVersion.area,
        siteContact: row.addressVersion.siteContact,
        phone: row.addressVersion.phone,
      },
      lines: row.lines.map((line) => ({
        productId: line.productId ?? "",
        position: line.position,
        code: line.code,
        name: line.name,
        brand: line.brand,
        packing: line.packing,
        unit: line.unit,
        imageUrl: line.imageUrl ?? undefined,
        quantity: line.quantity,
        unitPriceFils: line.unitPriceFils,
      })),
      placedAt: row.placedAt.toISOString(),
      soNumber: row.soNumber ?? undefined,
      shipmentNumber: row.shipmentNumber ?? undefined,
      invoiceNumber: row.invoiceNumber ?? undefined,
      history: toHistory(row.events),
    };
  }

  /** Totals per status, for the order book's filter chips. */
  async countByStatus(): Promise<{
    total: number;
    byStatus: Record<OrderStatus, number>;
  }> {
    const grouped = await this.prisma.order.groupBy({
      by: ["status"],
      _count: true,
    });

    const byStatus = Object.fromEntries(
      orderStatusSchema.options.map((status) => [status, 0]),
    ) as Record<OrderStatus, number>;

    let total = 0;
    for (const row of grouped) {
      byStatus[row.status] = row._count;
      total += row._count;
    }

    return { total, byStatus };
  }

  /**
   * The sidebar badge. Reads the statuses that are waiting on Acme from
   * @app/contracts rather than hardcoding "placed", so decision D7 stays a
   * single-array edit.
   */
  async countAwaitingAcknowledgement(): Promise<number> {
    return this.prisma.order.count({
      where: { status: STATUSES_AWAITING_ACTION.at(0) },
    });
  }
}
