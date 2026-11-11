import { Injectable, NotFoundException } from "@nestjs/common";
import type { ProductInput, ProductStatus } from "@app/contracts";
import { PrismaService } from "../prisma/prisma.service.js";
import type { StaffContext } from "../common/staff/staff-context.js";
import { appendRangeEvents, rangeDiff } from "../clients/range-events.js";

/** Collapse the whitespace a copy-paste leaves behind. */
function tidy(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

/**
 * Catalogue writes.
 *
 * There is no delete. A product is hidden with `status`, or archived, and
 * both keep the row — "past orders keep their copy of the product" is only
 * true because nothing here removes one.
 *
 * Unique code collisions are not checked before writing: the unique index
 * already answers that question, and checking first would be a race between
 * the check and the insert. P2002 becomes a 409 in ApiExceptionFilter.
 */
@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: ProductInput): Promise<{ id: string }> {
    const division = await this.normaliseDivision(input.division);

    return this.prisma.product.create({
      data: { ...input, division, status: input.status ?? "active" },
      select: { id: true },
    });
  }

  /**
   * The spelling a division is already stored under, if it is stored at all.
   *
   * Divisions are free text, which is what lets Acme add one without a deploy.
   * The cost is that "acme gourmet", "Acme  Gourmet" and "Acme Gourmet " would each
   * found a new division and split the catalogue three ways, with nothing to
   * show for it but a confusing set of tabs.
   *
   * So: tidy the whitespace, then look for a case-insensitive match among the
   * divisions that exist and defer to it. A genuinely new name passes through
   * tidied and is created by the write itself. This is a convergence rule, not
   * a validation one — nothing is ever rejected.
   */
  private async normaliseDivision(division: string): Promise<string> {
    const wanted = tidy(division);

    const existing = await this.prisma.product.findMany({
      where: { archivedAt: null },
      distinct: ["division"],
      select: { division: true },
    });

    const match = existing.find(
      (row) => row.division.toLowerCase() === wanted.toLowerCase(),
    );

    return match?.division ?? wanted;
  }

  /**
   * Correct a product's details.
   *
   * Changing the price here does not touch any client's agreed price, and
   * does not touch any past order: approved rows carry their own
   * `clientPriceFils`, and order lines carry a frozen copy.
   */
  async update(productId: string, input: ProductInput): Promise<{ id: string }> {
    await this.require(productId);
    const division = await this.normaliseDivision(input.division);

    return this.prisma.product.update({
      where: { id: productId },
      data: { ...input, division },
      select: { id: true },
    });
  }

  /** Inactive hides a product from clients. It stays in approved ranges. */
  async setStatus(
    productId: string,
    status: ProductStatus,
  ): Promise<{ id: string; status: ProductStatus }> {
    await this.require(productId);

    const product = await this.prisma.product.update({
      where: { id: productId },
      data: { status },
      select: { id: true, status: true },
    });

    return { id: product.id, status: product.status };
  }

  /**
   * Take a product out of the catalogue for good.
   *
   * Archiving also removes it from every client's approved range, in the same
   * transaction. An archived product that stayed approved would still be
   * orderable, and `place()` would then have to decide what an archived
   * product costs — a question with no good answer. Removing the approved rows
   * makes the catalogue and what clients can order agree by construction.
   *
   * Past orders are untouched: their lines hold a frozen copy, and the link
   * back to the product is `SetNull`, never a cascade.
   */
  async archive(
    productId: string,
    staff: StaffContext,
  ): Promise<{ id: string; unapproved: number }> {
    await this.require(productId);
    const product = await this.prisma.product.findUniqueOrThrow({
      where: { id: productId },
      select: { code: true, name: true },
    });

    return this.prisma.$transaction(async (tx) => {
      // Read before delete: every client this leaves gets an entry saying so,
      // with the price they had. Before this, the count went back in the HTTP
      // response and was then gone for good.
      const leaving = await tx.approvedProduct.findMany({
        where: { productId },
        select: {
          clientId: true,
          clientPriceFils: true,
          moq: true,
          packing: true,
          unit: true,
        },
      });

      const { count } = await tx.approvedProduct.deleteMany({
        where: { productId },
      });

      await tx.product.update({
        where: { id: productId },
        data: { archivedAt: new Date(), status: "inactive" },
      });

      await appendRangeEvents(
        tx,
        staff,
        leaving.map((row) => ({
          clientId: row.clientId,
          product: { id: productId, ...product },
          change: "archived" as const,
          detail: rangeDiff(row, null),
        })),
      );

      return { id: productId, unapproved: count };
    });
  }

  private async require(productId: string): Promise<void> {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, archivedAt: null },
      select: { id: true },
    });

    if (!product) {
      throw new NotFoundException({
        code: "not_found",
        message: "No such product.",
      });
    }
  }
}
