import { Injectable } from "@nestjs/common";
import type { RegisterDeviceInput } from "@app/contracts";
import { PrismaService } from "../prisma/prisma.service.js";

/**
 * Phones registering for order notifications.
 *
 * The third write a client's request is allowed to cause, after placing an
 * order and the assistant's record of a turn. It runs on the unscoped client
 * because client scope is read-only, and it takes the client and the session
 * from the request's scope, never from the body: the body carries only the
 * token and the platform.
 */
@Injectable()
export class DevicesService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * This session's phone, and its token.
   *
   * A token moves rather than duplicates. A phone that signs in to a second
   * account takes its token with it, so it stops receiving the first
   * account's orders, and a session that gets a new token replaces its old
   * one rather than collecting them.
   */
  async register(
    clientId: string,
    sessionId: string,
    input: RegisterDeviceInput,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.clientDevice.deleteMany({
        where: { sessionId, token: { not: input.token } },
      });
      await tx.clientDevice.upsert({
        where: { token: input.token },
        create: { clientId, sessionId, ...input },
        update: { clientId, sessionId, platform: input.platform },
      });
    });
  }

  /** The phone said it no longer wants them, e.g. permission was taken away. */
  async unregister(sessionId: string): Promise<void> {
    await this.prisma.clientDevice.deleteMany({ where: { sessionId } });
  }
}
