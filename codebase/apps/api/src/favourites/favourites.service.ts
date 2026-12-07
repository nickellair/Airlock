import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service.js";

/**
 * Marking and unmarking a client's favourite products.
 *
 * A client-caused write, so it runs on the unscoped client like placing an
 * order or registering a phone: client scope is read-only by design. The
 * client id is always an argument taken from the request's scope, never from
 * the path or a body.
 *
 * Both writes are idempotent. Marking twice keeps one row, and unmarking
 * something that was never marked succeeds, so a phone retrying a request it
 * lost the answer to cannot end up in a different state from one that did not.
 */
@Injectable()
export class FavouritesService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Mark a product. Only one in the client's approved range, the same rows
   * /me/products serves: anything else is not found, exactly as if it did
   * not exist, so this cannot be used to learn which product ids are real.
   */
  async mark(clientId: string, productId: string): Promise<void> {
    const approved = await this.prisma.approvedProduct.findFirst({
      where: { clientId, productId },
      select: { productId: true },
    });

    if (!approved) {
      throw new NotFoundException({
        code: "not_found",
        message: "That product is not in your range.",
      });
    }

    await this.prisma.clientFavourite.upsert({
      where: { clientId_productId: { clientId, productId } },
      create: { clientId, productId },
      update: {},
    });
  }

  /** Unmark a product. Kept rows are only ever this client's. */
  async unmark(clientId: string, productId: string): Promise<void> {
    await this.prisma.clientFavourite.deleteMany({ where: { clientId, productId } });
  }
}
