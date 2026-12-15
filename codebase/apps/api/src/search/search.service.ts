import { Injectable } from "@nestjs/common";
import {
  SEARCH_LIMIT_PER_GROUP,
  orderTotals,
  type SearchHit,
} from "@app/contracts";
import { PrismaService } from "../prisma/prisma.service.js";
import { contains } from "../common/paging.js";
import type { DivisionScope } from "../common/staff/division-access.js";

/**
 * The command palette's one query.
 *
 * Three queries rather than a union, because each group has its own columns
 * and its own subtitle, and a union would have to flatten them into strings in
 * SQL. Each is capped so one noisy group cannot crowd out the others, and all
 * three run together.
 */
@Injectable()
export class SearchService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * `within` limits the product group to the divisions the reader works with.
   * `withClients` false leaves the client group empty, for staff whose every
   * client hit would open a page that refuses them.
   */
  async everything(
    query: string,
    within: DivisionScope = {},
    withClients = true,
  ): Promise<SearchHit[]> {
    const search = contains(query);

    if (!search) return [];

    const [clients, orders, products] = await Promise.all([
      this.prisma.client.findMany({
        where: withClients
          ? { OR: [{ name: search }, { code: search }, { email: search }] }
          : { id: { in: [] } },
        orderBy: { name: "asc" },
        take: SEARCH_LIMIT_PER_GROUP,
        select: { id: true, name: true, code: true },
      }),
      this.prisma.order.findMany({
        where: {
          OR: [
            { reference: search },
            { soNumber: search },
          ],
        },
        orderBy: { placedAt: "desc" },
        take: SEARCH_LIMIT_PER_GROUP,
        select: {
          reference: true,
          client: { select: { name: true } },
          lines: {
            // A withdrawn line is not part of the order any more, so it must
            // not be part of the total shown beside it.
            where: { withdrawnAt: null },
            select: { quantity: true, unitPriceFils: true },
          },
        },
      }),
      this.prisma.product.findMany({
        where: {
          archivedAt: null,
          ...within,
          OR: [{ name: search }, { code: search }],
        },
        orderBy: { name: "asc" },
        take: SEARCH_LIMIT_PER_GROUP,
        select: { id: true, name: true, code: true, division: true },
      }),
    ]);

    return [
      ...clients.map(
        (client): SearchHit => ({
          group: "Clients",
          id: client.id,
          title: client.name,
          subtitle: client.code,
        }),
      ),
      ...orders.map((order): SearchHit => {
        // Recomputed rather than read from the stored total, so the palette
        // cannot drift from what the order panel shows.
        const { totalFils } = orderTotals(order.lines);

        return {
          group: "Orders",
          id: order.reference,
          title: order.reference,
          subtitle: `${order.client.name} · ${(totalFils / 100).toFixed(2)} AED`,
        };
      }),
      ...products.map(
        (product): SearchHit => ({
          group: "Products",
          id: product.id,
          title: product.name,
          subtitle: `${product.code} · ${product.division}`,
        }),
      ),
    ];
  }
}
