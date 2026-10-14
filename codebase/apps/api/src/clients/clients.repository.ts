import { Injectable } from "@nestjs/common";
import type {
  ApprovedProductRow,
  ClientAccessRow,
  ClientSummary,
  Page,
} from "@app/contracts";
import { PrismaService } from "../prisma/prisma.service.js";
import {
  contains,
  pageOf,
  paginationFor,
  type ListParams,
} from "../common/paging.js";

export interface ClientListParams extends ListParams {
  status?: "active" | "inactive";
}

/**
 * Client reads for Acme staff. Replaces the admin's mock `lib/data/clients.ts`.
 *
 * Note this is the *staff* view: it crosses clients on purpose, which is why
 * it injects PrismaService rather than the scoped client. Customer-facing
 * reads use CLIENT_PRISMA — see src/common/scope.
 */
@Injectable()
export class ClientsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async list(params: ClientListParams): Promise<Page<ClientSummary>> {
    const pagination = paginationFor(params);
    const search = contains(params.q);

    const where = {
      ...(params.status ? { status: params.status } : {}),
      ...(search
        ? { OR: [{ name: search }, { code: search }, { email: search }] }
        : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.client.findMany({
        where,
        orderBy: { name: "asc" },
        skip: pagination.skip,
        take: pagination.take,
        include: {
          _count: {
            select: {
              approved: true,
              // Live branches only: a removed one is kept for history.
              addresses: { where: { removedAt: null } },
            },
          },
        },
      }),
      this.prisma.client.count({ where }),
    ]);

    const summaries: ClientSummary[] = rows.map((row) => ({
      id: row.id,
      code: row.code,
      name: row.name,
      contactName: row.contactName,
      email: row.email,
      status: row.status,
      approvedCount: row._count.approved,
      addressCount: row._count.addresses,
    }));

    return pageOf(summaries, total, pagination);
  }

  /**
   * A client's approved range — the most important table in the admin panel.
   *
   * `isCustomPrice` is computed rather than stored: it is simply whether this
   * client pays something other than the product's base price, and storing it
   * would be a second thing to keep in step.
   */
  async listApproved(
    clientId: string,
    params: ListParams,
  ): Promise<Page<ApprovedProductRow>> {
    const pagination = paginationFor(params);
    const search = contains(params.q);

    const where = {
      clientId,
      ...(search
        ? { product: { OR: [{ name: search }, { code: search }] } }
        : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.approvedProduct.findMany({
        where,
        orderBy: { product: { name: "asc" } },
        skip: pagination.skip,
        take: pagination.take,
        include: { product: true },
      }),
      this.prisma.approvedProduct.count({ where }),
    ]);

    const items: ApprovedProductRow[] = rows.map((row) => ({
      productId: row.productId,
      code: row.product.code,
      name: row.product.name,
      // The client's override wins when set: Acme's sheets sometimes use a
      // different packing or unit for a particular client.
      packing: row.packing ?? row.product.packing,
      unit: row.unit ?? row.product.unit,
      imageUrl: row.product.imageUrl ?? undefined,
      basePriceFils: row.product.basePriceFils,
      clientPriceFils: row.clientPriceFils,
      moq: row.moq ?? row.product.moq ?? undefined,
      isCustomPrice: row.clientPriceFils !== row.product.basePriceFils,
    }));

    return pageOf(items, total, pagination);
  }

  /** Which clients may order a product, and what each pays. */
  async listClientAccess(productId: string): Promise<ClientAccessRow[]> {
    const rows = await this.prisma.approvedProduct.findMany({
      where: { productId },
      orderBy: { client: { name: "asc" } },
      include: { client: { select: { id: true, name: true, code: true } } },
    });

    return rows.map((row) => ({
      clientId: row.client.id,
      clientName: row.client.name,
      clientCode: row.client.code,
      clientPriceFils: row.clientPriceFils,
    }));
  }

  async countActive(): Promise<number> {
    return this.prisma.client.count({ where: { status: "active" } });
  }
}
