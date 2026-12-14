import type { PrismaClient } from "../../generated/prisma/client.js";
import type { Scope } from "./client-scope.js";
import { ForbiddenScopeError } from "./scope.errors.js";

/**
 * A Prisma client that can only see one client's rows.
 *
 * The product's hardest guarantee is that "one client can never see another
 * client's anything". We enforce that here rather than with Postgres
 * row-level security, which means this file is load-bearing and has three
 * properties worth understanding before changing it:
 *
 *  1. **It fails closed.** A model that is not classified below throws. Adding
 *     a table tomorrow and forgetting to classify it produces a loud error in
 *     development rather than a silent leak in production.
 *  2. **`where` is merged, never replaced.** A caller's filter is wrapped in
 *     `AND` with the scope filter, so a caller cannot widen it.
 *  3. **Client scope is read-only.** Nothing a client owns is writable
 *     through this client: Acme sets prices and addresses. The two writes a
 *     client's request does cause, placing an order and recording an
 *     assistant turn, each go through a service on the unscoped client that
 *     takes the client id from the scope and never from the request.
 *     Registering a phone and marking a favourite work the same way. Add
 *     any further write the same deliberate way; do not loosen this.
 *
 * The exhaustiveness test in test/scope.e2e-spec.ts reads the Prisma schema and
 * fails if a model with a client relation is missing from these lists. That
 * test is what keeps the application-layer choice honest; do not delete it.
 */

/** How a model reaches the client that owns it. */
type ScopePath =
  /** The model *is* the client: filter on its own id. */
  | { via: "self" }
  /** The model has a clientId column. */
  | { via: "column" }
  /** The model reaches a client through a relation, e.g. order.clientId. */
  | { via: "relation"; relation: "order" | "address" };

const CLIENT_OWNED: Record<string, ScopePath> = {
  Client: { via: "self" },
  Order: { via: "column" },
  Address: { via: "column" },
  ApprovedProduct: { via: "column" },
  // The range's history belongs to the client the same way the range does.
  // Nothing in client scope reads it today; classified so the rule stays
  // absolute, and so a client could only ever see their own.
  ApprovedProductEvent: { via: "column" },
  OrderLine: { via: "relation", relation: "order" },
  OrderEvent: { via: "relation", relation: "order" },
  AddressVersion: { via: "relation", relation: "address" },

  /**
   * What a client and the Acme Assistant said to each other.
   *
   * Classified as theirs, so the rule stays absolute: anything that can
   * reach a client is scoped. Nothing in client scope reads it. The record is
   * for review, no route returns it, and it is written by AssistantTurnStore
   * on the unscoped client, the same way an order is placed.
   */
  AssistantTurn: { via: "column" },

  /**
   * Order push notifications: the phones a client has signed in on, and the
   * queue of what each order step sends them.
   *
   * Classified as theirs like every table with a client on it. Nothing in
   * client scope reads either. A phone registering itself is a client-caused
   * write, the third sanctioned one, and goes through DevicesService on the
   * unscoped client with the client and session taken from the request's
   * scope, never from the body.
   */
  ClientDevice: { via: "column" },
  OrderNotification: { via: "column" },
  /**
   * The products a client has marked as favourites. Read in client scope by
   * MeRepository. Marking and unmarking one is a client-caused write, the
   * fourth sanctioned one, and goes through FavouritesService on the
   * unscoped client with the client taken from the scope.
   */
  ClientFavourite: { via: "column" },

  /**
   * The auth tables.
   *
   * Classified rather than exempted, because the rule the exhaustiveness
   * test enforces — anything that can reach a client is scoped — is the one
   * worth keeping absolute. Membership here makes these read-only *and*
   * filtered to the caller's own rows in client scope, which is what the
   * customer app would need if it ever grows "my sign-in history" or "sign
   * out everywhere".
   *
   * In practice nothing in client scope touches them today: every sign-in,
   * session lookup and history read goes through AuthService on the
   * unscoped client, because it has to serve staff and clients from one
   * place and it resolves a token before it knows which it is holding.
   *
   * Rows for staff carry a null clientId, so they are invisible to a
   * client-scoped query by construction rather than by remembering to say so.
   */
  Session: { via: "column" },
  SignInCode: { via: "column" },
  SignInEvent: { via: "column" },
};

/**
 * Readable unscoped, never written.
 *
 * Product, because the client's own approved range is what gates which of
 * these they can actually order. A client may legitimately look at a
 * product's name and packing; what they must never see is another client's
 * price, which lives on ApprovedProduct and is scoped.
 *
 * AcmeContact and ContactPoint, because Acme's contact details are the same for
 * every client (decision log, 11 Dec 2026 D1).
 */
const CLIENT_READABLE = new Set(["Product", "AcmeContact", "ContactPoint"]);

/**
 * Never reachable in client scope.
 *
 * ImportRun holds whole spreadsheets of other clients' prices in its preview
 * column, so it is the clearest possible example of a table a client-scoped
 * query must never touch.
 */
const STAFF_ONLY = new Set(["Staff", "ImportRun"]);

/** Exported so the exhaustiveness test can assert the classification is total. */
export const SCOPE_CLASSIFICATION = {
  owned: Object.keys(CLIENT_OWNED),
  readable: [...CLIENT_READABLE],
  staffOnly: [...STAFF_ONLY],
} as const;

/**
 * Reads that accept a general `where`, so a scope filter can be merged in.
 *
 * findUnique is deliberately absent: its `where` accepts only unique fields,
 * so a scope filter cannot be merged into it. Client-scoped code must use
 * findFirst instead, and the error message says so.
 */
const SCOPED_READS = new Set([
  "findMany",
  "findFirst",
  "findFirstOrThrow",
  "count",
  "aggregate",
  "groupBy",
]);

function scopeFilter(path: ScopePath, clientId: string): object {
  switch (path.via) {
    case "self":
      return { id: clientId };
    case "column":
      return { clientId };
    case "relation":
      return { [path.relation]: { clientId } };
  }
}

export function scopedPrisma(
  base: PrismaClient,
  scope: Extract<Scope, { kind: "client" }>,
) {
  return base.$extends({
    name: "client-scope",
    query: {
      $allModels: {
        $allOperations({ model, operation, args, query }) {
          const path = CLIENT_OWNED[model];

          if (path) {
            if (!SCOPED_READS.has(operation)) {
              throw new ForbiddenScopeError(
                model,
                operation,
                operation.startsWith("findUnique")
                  ? "findUnique cannot carry a scope filter — use findFirst"
                  : "client scope is read-only",
              );
            }

            const scoped = scopeFilter(path, scope.clientId);
            const callerWhere = (args as { where?: object }).where;

            return query({
              ...(args as object),
              // AND, so a caller's filter narrows and can never widen.
              where: callerWhere
                ? { AND: [callerWhere, scoped] }
                : scoped,
            } as typeof args);
          }

          if (CLIENT_READABLE.has(model)) {
            if (!SCOPED_READS.has(operation) && !operation.startsWith("findUnique")) {
              throw new ForbiddenScopeError(model, operation, "read-only model");
            }
            return query(args);
          }

          // Unclassified, or staff-only. Fail closed.
          throw new ForbiddenScopeError(
            model,
            operation,
            STAFF_ONLY.has(model)
              ? "staff-only model"
              : "model is not classified for client scope",
          );
        },
      },
    },
  });
}

export type ScopedPrismaClient = ReturnType<typeof scopedPrisma>;
