import { Injectable, NotFoundException } from "@nestjs/common";
import type { ProductInput, ProductStatus } from "@app/contracts";
import { PrismaService } from "../prisma/prisma.service.js";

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
    const product = await this.prisma.product.create({
      data: { ...input, status: "active" },
      select: { id: true },
    });

    return product;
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

    return this.prisma.product.update({
      where: { id: productId },
      data: input,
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
  async archive(productId: string): Promise<{ id: string; unapproved: number }> {
    await this.require(productId);

    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.approvedProduct.deleteMany({
        where: { productId },
      });

      await tx.product.update({
        where: { id: productId },
        data: { archivedAt: new Date(), status: "inactive" },
      });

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
