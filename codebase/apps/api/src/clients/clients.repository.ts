import { Injectable } from "@nestjs/common";
import { rangeEventDetailSchema, statedMinimum } from "@app/contracts";
import type {
  AddressVersion,
  ApprovedProductEvent,
  ApprovedProductRow,
  Client,
  ClientAccessRow,
  ClientStatus,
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

/** Smaller than a table page: each entry is three lines, not one. */
const RANGE_HISTORY_PAGE = 50;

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
      moq: statedMinimum(row.moq, row.product.moq),
      isCustomPrice: row.clientPriceFils !== row.product.basePriceFils,
      division: row.product.division,
    }));

    return pageOf(items, total, pagination);
  }

  /**
   * One client with its live branches, for the detail screen.
   *
   * Removed branches are left out. An order delivered to one still shows it,
   * because that copy is frozen on the order's AddressVersion rather than
   * read back through here.
   *
   * Ordered by creation so the branches stay in the order Acme listed them —
   * "Karama" first for Copper Pot Kitchen, not alphabetical.
   */
  async get(clientId: string): Promise<Client | null> {
    const row = await this.prisma.client.findUnique({
      where: { id: clientId },
      include: {
        addresses: {
          where: { removedAt: null },
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        },
      },
    });

    if (!row) return null;

    return {
      id: row.id,
      code: row.code,
      name: row.name,
      contactName: row.contactName,
      email: row.email,
      phone: row.phone,
      paymentTerms: row.paymentTerms,
      creditLimitFils: row.creditLimitFils,
      ...(row.accountManagerId
        ? { accountManagerId: row.accountManagerId }
        : {}),
      status: row.status as ClientStatus,
      addresses: row.addresses.map((address) => ({
        id: address.id,
        label: address.label,
        // Absent where Acme has given none, so it is left off the object rather
        // than carried as an empty string the UI would have to test for.
        ...(address.code ? { code: address.code } : {}),
        line: address.line,
        area: address.area,
        siteContact: address.siteContact,
        phone: address.phone,
      })),
    };
  }

  /** Which clients may order a product, and what each pays. */
  /**
   * Every version of one address, newest first.
   *
   * Scoped by clientId as well as addressId, so a guessed address id from
   * another client reads back as nothing rather than as somebody else's
   * history.
   */
  async addressHistory(
    clientId: string,
    addressId: string,
  ): Promise<AddressVersion[]> {
    const rows = await this.prisma.addressVersion.findMany({
      where: { addressId, address: { clientId } },
      orderBy: { version: "desc" },
    });

    return rows.map((row) => ({
      version: row.version,
      change: row.change,
      label: row.label,
      ...(row.code ? { code: row.code } : {}),
      line: row.line,
      area: row.area,
      siteContact: row.siteContact,
      phone: row.phone,
      changedAt: row.changedAt.toISOString(),
      changedByName: row.changedByName,
    }));
  }

  /**
   * Every change to one client's range, newest first, a page at a time.
   *
   * Paged rather than capped: one price-sheet import can write hundreds of
   * entries, and the removal from last week has to stay reachable behind
   * them. A malformed detail drops to an empty list rather than failing the
   * whole page, like an order's revision.
   */
  async rangeHistory(
    clientId: string,
    params: { productId?: string; page?: number },
  ): Promise<Page<ApprovedProductEvent>> {
    const pagination = paginationFor({ page: params.page }, RANGE_HISTORY_PAGE);
    const where = {
      clientId,
      ...(params.productId ? { productId: params.productId } : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.approvedProductEvent.findMany({
        where,
        orderBy: { at: "desc" },
        skip: pagination.skip,
        take: pagination.take,
      }),
      this.prisma.approvedProductEvent.count({ where }),
    ]);

    const events = rows.map((row) => {
      const detail = rangeEventDetailSchema.safeParse(row.detail);
      return {
        id: row.id,
        at: row.at.toISOString(),
        change: row.change,
        ...(row.productId ? { productId: row.productId } : {}),
        productCode: row.productCode,
        productName: row.productName,
        by: row.byName,
        device: row.device,
        ...(row.importRunId ? { importRunId: row.importRunId } : {}),
        detail: detail.success ? detail.data : [],
      };
    });

    return pageOf(events, total, pagination);
  }

  /**
   * The divisions these products are filed under, for checking division
   * access before a change to a client's range. An id that matches no
   * product contributes nothing; the write itself reports it.
   */
  async divisionsOf(productIds: readonly string[]): Promise<string[]> {
    const rows = await this.prisma.product.findMany({
      where: { id: { in: [...productIds] } },
      distinct: ["division"],
      select: { division: true },
    });

    return rows.map((row) => row.division);
  }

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
