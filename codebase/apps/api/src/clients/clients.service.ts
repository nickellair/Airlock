import type { Tx } from "../prisma/tx.js";
import { changedBy } from "../common/staff/staff-context.js";
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type {
  AddApprovedInput,
  AddressInput,
  ApprovedPriceInput,
  ClientDetailsInput,
  ClientStatus,
  NewClientInput,
} from "@app/contracts";
import { PrismaService } from "../prisma/prisma.service.js";
import { appendRangeEvents, rangeDiff } from "./range-events.js";
import type { StaffContext } from "../common/staff/staff-context.js";

/** The Prisma client inside a transaction, which is all these helpers need. */

/**
 * Client, branch and pricing writes.
 *
 * Clients are never deleted — `Order.clientId` is `Restrict`, so a stray
 * delete fails loudly rather than orphaning the ledger. Branches are soft
 * deleted and keep every version they have ever had. Approved-range rows are
 * the one thing here that is hard deleted, because removal is a deliberate
 * on-screen act with no history requirement, and a tombstone would poison the
 * composite key that both the "already approved" check and the import key on.
 */
@Injectable()
export class ClientsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Onboard a client with its first branches.
   *
   * Each branch gets version 1 of its history in the same transaction, so
   * there is no moment at which an address exists without the record of how
   * it came to.
   */
  async create(
    input: NewClientInput,
    staff: StaffContext,
  ): Promise<{ id: string }> {
    const { addresses, ...details } = input;

    return this.prisma.$transaction(async (tx) => {
      const client = await tx.client.create({
        data: { ...details, status: "active" },
        select: { id: true },
      });

      for (const address of addresses) {
        const row = await tx.address.create({
          data: { ...address, clientId: client.id },
          select: { id: true },
        });

        await this.appendVersion(tx, row.id, address, "created", staff);
      }

      return client;
    });
  }

  async update(
    clientId: string,
    input: ClientDetailsInput,
  ): Promise<{ id: string }> {
    await this.require(clientId);

    return this.prisma.client.update({
      where: { id: clientId },
      data: input,
      select: { id: true },
    });
  }

  /**
   * Set or clear the credit limit. Not audited: client details have no
   * history yet (audit layer entry, D3), and the 27 Nov 2026 entry accepts
   * that for now rather than building the first piece of it here.
   */
  async setCreditLimit(
    clientId: string,
    creditLimitFils: number | null,
  ): Promise<{ id: string; creditLimitFils: number | null }> {
    await this.require(clientId);

    return this.prisma.client.update({
      where: { id: clientId },
      data: { creditLimitFils },
      select: { id: true, creditLimitFils: true },
    });
  }

  /** Deactivating stops a client signing in. Their orders stay where they are. */
  async setStatus(
    clientId: string,
    status: ClientStatus,
  ): Promise<{ id: string; status: ClientStatus }> {
    await this.require(clientId);

    const client = await this.prisma.client.update({
      where: { id: clientId },
      data: { status },
      select: { id: true, status: true },
    });

    return { id: client.id, status: client.status };
  }

  // --- branches ------------------------------------------------------------
  // Decision D3: Administrator only. The controller enforces that; these
  // assume it has passed.

  /**
   * Add a branch, or bring a removed one back.
   *
   * The revive is not a convenience, it is forced by two rules that both have
   * to hold: `@@unique([clientId, label])` means a removed "Karama" blocks a
   * new one, and the Delivery-addresses import matches on client code plus
   * label and never deletes anything — so a re-imported branch has to land on
   * the same row with its history intact. Inserting a second row would break
   * both. A revive appends a fresh `created` version rather than editing the
   * removal away, so the history reads as what actually happened.
   */
  async addAddress(
    clientId: string,
    input: AddressInput,
    staff: StaffContext,
  ): Promise<{ id: string; revived: boolean }> {
    await this.require(clientId);

    const existing = await this.prisma.address.findUnique({
      where: { clientId_label: { clientId, label: input.label } },
      select: { id: true, removedAt: true },
    });

    if (existing && !existing.removedAt) {
      throw new ConflictException({
        code: "conflict",
        message: `This client already has an address called "${input.label}".`,
      });
    }

    return this.prisma.$transaction(async (tx) => {
      const address = existing
        ? await tx.address.update({
            where: { id: existing.id },
            data: { ...input, code: input.code || null, removedAt: null },
            select: { id: true },
          })
        : await tx.address.create({
            data: { ...input, code: input.code || null, clientId },
            select: { id: true },
          });

      await this.appendVersion(tx, address.id, input, "created", staff);

      return { id: address.id, revived: Boolean(existing) };
    });
  }

  /**
   * Correct a branch.
   *
   * Orders already delivered to it do not move: each one points at the exact
   * AddressVersion it froze, and this writes a new version rather than
   * changing an old one.
   */
  async updateAddress(
    clientId: string,
    addressId: string,
    input: AddressInput,
    staff: StaffContext,
  ): Promise<{ id: string }> {
    await this.requireAddress(clientId, addressId);

    // (clientId, label) is unique and the addresses import matches on it, so a
    // rename can collide. Without this the collision surfaces as a raw unique
    // violation; `addAddress` has always answered the same situation with a
    // sentence, and an edit should not answer it worse than an add.
    const clash = await this.prisma.address.findUnique({
      where: { clientId_label: { clientId, label: input.label } },
      select: { id: true, removedAt: true },
    });

    if (clash && clash.id !== addressId) {
      throw new ConflictException({
        code: "conflict",
        message: clash.removedAt
          ? `This client has a removed address called "${input.label}". The label stays reserved so a re-import still finds it, so pick another.`
          : `This client already has an address called "${input.label}".`,
      });
    }

    return this.prisma.$transaction(async (tx) => {
      const address = await tx.address.update({
        where: { id: addressId },
        // A blank code clears the column rather than leaving the old one in
        // place: the PATCH takes a whole address, not a patch of one.
        data: { ...input, code: input.code || null },
        select: { id: true },
      });

      await this.appendVersion(tx, addressId, input, "updated", staff);

      return address;
    });
  }

  /** Soft delete, closed off with a final `removed` version. */
  async removeAddress(
    clientId: string,
    addressId: string,
    staff: StaffContext,
  ): Promise<{ id: string }> {
    const address = await this.requireAddress(clientId, addressId);

    return this.prisma.$transaction(async (tx) => {
      await tx.address.update({
        where: { id: addressId },
        data: { removedAt: new Date() },
      });

      // The final version repeats the values as they stood, so the history is
      // readable on its own without reaching back to the previous row.
      await this.appendVersion(tx, addressId, address, "removed", staff);

      return { id: addressId };
    });
  }

  // --- approved range ------------------------------------------------------

  /**
   * The price this client pays. Past orders keep the price they froze.
   *
   * The row is read before it is written so the entry can say what the price
   * was. A save that changed nothing writes no entry: the history lists
   * decisions, not clicks.
   */
  async setApprovedPrice(
    clientId: string,
    productId: string,
    input: ApprovedPriceInput,
    staff: StaffContext,
  ): Promise<{ clientId: string; productId: string }> {
    const existing = await this.prisma.approvedProduct.findUnique({
      where: { clientId_productId: { clientId, productId } },
      select: {
        clientPriceFils: true,
        moq: true,
        packing: true,
        unit: true,
        product: { select: { code: true, name: true } },
      },
    });

    if (!existing) {
      throw new NotFoundException({
        code: "not_found",
        message: "That product is not in this client's range.",
      });
    }

    const next = {
      clientPriceFils: input.clientPriceFils,
      moq: input.moq ?? null,
      packing: input.packing ?? null,
      unit: input.unit ?? null,
    };
    const detail = rangeDiff(existing, next);

    await this.prisma.$transaction(async (tx) => {
      await tx.approvedProduct.update({
        where: { clientId_productId: { clientId, productId } },
        data: next,
      });

      if (detail.length > 0) {
        await appendRangeEvents(tx, staff, [
          {
            clientId,
            product: { id: productId, ...existing.product },
            change: "priced",
            detail,
          },
        ]);
      }
    });

    return { clientId, productId };
  }

  /**
   * Add products to a client's range, skipping ones they already have.
   *
   * Skipping rather than failing is what the screen needs: staff tick a list
   * and some of it may already be approved, and the useful outcome is "they
   * now have all of these" rather than an error naming one. `skipDuplicates`
   * makes that one statement instead of a read-then-write race.
   */
  async addApproved(
    clientId: string,
    input: AddApprovedInput,
    staff: StaffContext,
  ): Promise<{ added: number }> {
    await this.require(clientId);

    const productIds = [...new Set(input.items.map((item) => item.productId))];
    const products = await this.prisma.product.findMany({
      where: { id: { in: productIds }, archivedAt: null },
      select: { id: true, code: true, name: true },
    });

    if (products.length !== productIds.length) {
      throw new ConflictException({
        code: "conflict",
        message: "One of those products is archived or does not exist.",
      });
    }

    const byId = new Map(products.map((product) => [product.id, product]));

    const inserted = await this.prisma.$transaction(async (tx) => {
      // Returns exactly the rows it inserted, so the entries name only the
      // products that actually entered the range. A product already there,
      // or listed twice in the request, is skipped by the database and
      // never reaches the history: no pre-read, and no race between it and
      // the write.
      const rows = await tx.approvedProduct.createManyAndReturn({
        data: input.items.map((item) => ({
          clientId,
          productId: item.productId,
          clientPriceFils: item.clientPriceFils,
          moq: item.moq ?? null,
          packing: item.packing ?? null,
          unit: item.unit ?? null,
        })),
        skipDuplicates: true,
        select: {
          productId: true,
          clientPriceFils: true,
          moq: true,
          packing: true,
          unit: true,
        },
      });

      await appendRangeEvents(
        tx,
        staff,
        rows.map((row) => ({
          clientId,
          product: byId.get(row.productId)!,
          change: "approved" as const,
          detail: rangeDiff(null, row),
        })),
      );

      return rows;
    });

    return { added: inserted.length };
  }

  /**
   * Take a product out of a client's range.
   *
   * Still a hard delete: the composite primary key leaves no room for a
   * tombstone. The history is what makes that safe now. The entry written
   * here freezes the product's name and code and the price it had, so the
   * removal reads on its own after the row is gone.
   */
  async removeApproved(
    clientId: string,
    productId: string,
    staff: StaffContext,
  ): Promise<{ removed: boolean }> {
    const existing = await this.prisma.approvedProduct.findUnique({
      where: { clientId_productId: { clientId, productId } },
      select: {
        clientPriceFils: true,
        moq: true,
        packing: true,
        unit: true,
        product: { select: { code: true, name: true } },
      },
    });

    if (!existing) return { removed: false };

    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.approvedProduct.deleteMany({
        where: { clientId, productId },
      });

      if (count > 0) {
        await appendRangeEvents(tx, staff, [
          {
            clientId,
            product: { id: productId, ...existing.product },
            change: "removed",
            detail: rangeDiff(existing, null),
          },
        ]);
      }
    });

    return { removed: true };
  }

  // --- helpers -------------------------------------------------------------

  /**
   * Append the next version of an address.
   *
   * Dense and 1-based per address. Two concurrent edits can read the same
   * maximum, and `@@unique([addressId, version])` then rejects the loser with
   * a 409 — which is the right answer for two people editing one branch at
   * the same moment.
   */
  private async appendVersion(
    tx: Tx,
    addressId: string,
    values: AddressInput,
    change: "created" | "updated" | "removed",
    staff: StaffContext,
  ): Promise<void> {
    const latest = await tx.addressVersion.findFirst({
      where: { addressId },
      orderBy: { version: "desc" },
      select: { version: true },
    });

    await tx.addressVersion.create({
      data: {
        addressId,
        version: (latest?.version ?? 0) + 1,
        change,
        label: values.label,
        // Empty means "this address has no code", which is a value worth
        // storing as null rather than as "".
        code: values.code || null,
        line: values.line,
        area: values.area,
        siteContact: values.siteContact,
        phone: values.phone,
        ...changedBy(staff),
      },
    });
  }

  private async require(clientId: string): Promise<void> {
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
      select: { id: true },
    });

    if (!client) {
      throw new NotFoundException({
        code: "not_found",
        message: "No such client.",
      });
    }
  }

  private async requireAddress(
    clientId: string,
    addressId: string,
  ): Promise<AddressInput> {
    const address = await this.prisma.address.findFirst({
      where: { id: addressId, clientId, removedAt: null },
      select: {
        label: true,
        code: true,
        line: true,
        area: true,
        siteContact: true,
        phone: true,
      },
    });

    if (!address) {
      throw new NotFoundException({
        code: "not_found",
        message: "No such address for this client.",
      });
    }

    // The column is nullable and the contract's field is optional, which are
    // the same fact told two ways. Destructured rather than spread over,
    // because spreading keeps `string | null` in the type.
    const { code, ...rest } = address;
    return { ...rest, ...(code ? { code } : {}) };
  }
}
