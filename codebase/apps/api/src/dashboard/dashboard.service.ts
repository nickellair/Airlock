import { Injectable } from "@nestjs/common";
import type { DashboardSummary, OrderListItem } from "@app/contracts";
import { PrismaService } from "../prisma/prisma.service.js";
import { businessDayRange } from "../common/business-day.js";
import { ClientsRepository } from "../clients/clients.repository.js";
import { ProductsRepository } from "../catalogue/products.repository.js";
import { OrdersRepository } from "../orders/orders.repository.js";
import type { DivisionScope } from "../common/staff/division-access.js";

/**
 * The dashboard's numbers.
 *
 * The day counts take `now` as an argument rather than reading the clock, so
 * a test can ask what the dashboard said on a particular morning in Dubai.
 * The admin used to compute these by pulling every order into JavaScript and
 * comparing calendar dates; here the Dubai window becomes an instant range
 * that the `placedAt` index answers directly.
 */
@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersRepository,
    private readonly clients: ClientsRepository,
    private readonly products: ProductsRepository,
  ) {}

  async summary(now: Date): Promise<DashboardSummary> {
    const today = businessDayRange(now, 1);
    const week = businessDayRange(now, 7);

    const [ordersToday, ordersThisWeek, awaiting, activeClients, totalProducts] =
      await Promise.all([
        this.prisma.order.count({
          where: { placedAt: { gte: today.from, lt: today.to } },
        }),
        this.prisma.order.count({
          where: { placedAt: { gte: week.from, lt: week.to } },
        }),
        this.orders.countAwaitingAcknowledgement(),
        this.clients.countActive(),
        // "Total products" is the whole catalogue, not just the active half.
        this.prisma.product.count({ where: { archivedAt: null } }),
      ]);

    return {
      ordersToday,
      ordersThisWeek,
      awaitingAcknowledgement: awaiting,
      activeClients,
      totalProducts,
    };
  }

  /** The newest orders, which is simply the first page of the order book. */
  async recentOrders(limit: number): Promise<OrderListItem[]> {
    const { rows } = await this.orders.list({ page: 1 });

    return rows.slice(0, limit);
  }

  async catalogue(within: DivisionScope = {}) {
    return this.products.snapshot(within);
  }
}
