/**
 * Thrown when client-scoped code touches something the scope does not cover.
 *
 * This is deliberately an internal error, not a 403: reaching it means a
 * developer wired something up wrong, not that a client asked for something
 * they are not allowed. It should be impossible in a correct build, and loud
 * when it happens.
 */
export class ForbiddenScopeError extends Error {
  constructor(
    readonly model: string,
    readonly operation: string,
    reason: string,
  ) {
    super(
      `Blocked ${model}.${operation} in client scope: ${reason}. ` +
        `See apps/api/src/common/scope/scoped-prisma.ts.`,
    );
    this.name = "ForbiddenScopeError";
  }
}
