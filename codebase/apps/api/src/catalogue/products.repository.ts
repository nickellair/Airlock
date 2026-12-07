import { Injectable } from "@nestjs/common";
import type { Division, Page, ProductRow } from "@app/contracts";
import { PrismaService } from "../prisma/prisma.service.js";
import type { DivisionScope } from "../common/staff/division-access.js";
import {
  contains,
  pageOf,
  paginationFor,
  type ListParams,
} from "../common/paging.js";

export interface ProductListParams extends ListParams {
  division?: string;
  category?: string;
  status?: "active" | "inactive";
  /** A client id. Products already in that client's range are left out. */
  notApprovedFor?: string;
  /** The divisions the reader may see. See division-access.ts. */
  within?: DivisionScope;
}

/**
 * Catalogue reads for Acme staff.
 *
 * These replace the admin app's mock `lib/data/products.ts`, and a parity test
 * asserts they return the same rows for the same seeded data.
 *
 * Ordering is by product code, which is the order the admin's mock produced
 * (its fixtures are code-sorted), so the two are comparable row by row.
 */
@Injectable()
export class ProductsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async list(params: ProductListParams): Promise<Page<ProductRow>> {
    const pagination = paginationFor(params);
    const search = contains(params.q);

    const where = {
      archivedAt: null,
      ...(params.division ? { division: params.division } : {}),
      ...(params.category ? { category: params.category } : {}),
      ...(params.status ? { status: params.status } : {}),
      ...(search ? { OR: [{ name: search }, { code: search }] } : {}),
      ...(params.notApprovedFor
        ? { approved: { none: { clientId: params.notApprovedFor } } }
        : {}),
      // AND rather than a spread, so it cannot collide with the division
      // filter above: a tab the reader may not open simply comes back empty.
      ...(params.within?.division ? { AND: [params.within] } : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        orderBy: { code: "asc" },
        skip: pagination.skip,
        take: pagination.take,
        // One subquery rather than a second round trip, which is why
        // clientCount is not a stored column.
        include: { _count: { select: { approved: true } } },
      }),
      this.prisma.product.count({ where }),
    ]);

    return pageOf(rows.map(toProductRow), total, pagination);
  }

  async get(productId: string): Promise<ProductRow | null> {
    const row = await this.prisma.product.findFirst({
      where: { id: productId },
      include: { _count: { select: { approved: true } } },
    });

    return row ? toProductRow(row) : null;
  }

  /** Division tab counts, in the order the admin renders them. */
  async countByDivision(
    within: DivisionScope = {},
  ): Promise<{ division: string; count: number }[]> {
    const grouped = await this.prisma.product.groupBy({
      by: ["division"],
      where: { archivedAt: null, ...within },
      _count: true,
      orderBy: { division: "asc" },
    });

    return grouped.map((row) => ({
      division: row.division,
      count: row._count,
    }));
  }

  /** Distinct categories, optionally within one division. */
  async listCategories(division?: string, within: DivisionScope = {}): Promise<string[]> {
    const rows = await this.prisma.product.findMany({
      where: {
        archivedAt: null,
        ...(division ? { division } : {}),
        ...(within.division ? { AND: [within] } : {}),
      },
      distinct: ["category"],
      select: { category: true },
      orderBy: { category: "asc" },
    });

    return rows.map((row) => row.category);
  }

  /** The dashboard's catalogue snapshot: total and active per division. */
  async snapshot(
    within: DivisionScope = {},
  ): Promise<{ division: string; total: number; active: number }[]> {
    const grouped = await this.prisma.product.groupBy({
      by: ["division", "status"],
      where: { archivedAt: null, ...within },
      _count: true,
    });

    const byDivision = new Map<string, { total: number; active: number }>();
    for (const row of grouped) {
      const entry = byDivision.get(row.division) ?? { total: 0, active: 0 };
      entry.total += row._count;
      if (row.status === "active") entry.active += row._count;
      byDivision.set(row.division, entry);
    }

    return [...byDivision.entries()]
      .map(([division, entry]) => ({ division, ...entry }))
      .sort((a, b) => a.division.localeCompare(b.division));
  }
}

interface ProductWithCount {
  id: string;
  code: string;
  name: string;
  division: string;
  category: string;
  packing: string;
  unit: string;
  basePriceFils: number;
  imageUrl: string | null;
  status: "active" | "inactive";
  _count: { approved: number };
}

function toProductRow(row: ProductWithCount): ProductRow {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    // The column is text because division names contain spaces; the contract's
    // zod enum validates it at the edge.
    division: row.division as Division,
    category: row.category,
    packing: row.packing,
    unit: row.unit,
    basePriceFils: row.basePriceFils,
    imageUrl: row.imageUrl ?? undefined,
    status: row.status,
    clientCount: row._count.approved,
  };
}
