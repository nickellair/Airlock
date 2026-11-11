import type { PrismaService } from "./prisma.service.js";

/**
 * The client handed to an interactive `$transaction`. Derived once, here,
 * because the expression tracks Prisma's overloads and has moved between
 * majors; a second copy in another module is a second place to update.
 */
export type Tx = Parameters<Parameters<PrismaService["$transaction"]>[0]>[0];
