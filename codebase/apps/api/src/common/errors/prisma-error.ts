/**
 * Reading a unique-constraint violation back into field names.
 *
 * Prisma's documented shape for P2002 is `meta.target: string[]`, but the
 * `@prisma/adapter-pg` driver adapter does not populate it. It reports the
 * Postgres constraint instead, under
 * `meta.driverAdapterError.cause.constraint.index`, so anything reading
 * `meta.target` silently sees nothing and every conflict looks the same.
 *
 * Both shapes are handled here rather than at each call site, because the
 * failure mode is quiet: the code still compiles, the branch just never runs.
 */
interface AdapterCause {
  constraint?: { index?: string };
  table?: string;
}

interface PrismaErrorShape {
  code?: string;
  meta?: {
    target?: unknown;
    driverAdapterError?: { cause?: AdapterCause };
  };
}

/**
 * The columns a unique violation was on, or null if this is not one.
 *
 * An empty array means "it was a unique violation but the fields could not be
 * read" — a caller should treat that as a conflict it cannot describe, not as
 * no conflict.
 */
export function uniqueConstraintFields(error: unknown): string[] | null {
  const prismaError = error as PrismaErrorShape | null;

  if (prismaError?.code !== "P2002") return null;

  const target = prismaError.meta?.target;
  if (Array.isArray(target)) return target.map(String);
  if (typeof target === "string") return [target];

  const cause = prismaError.meta?.driverAdapterError?.cause;
  const index = cause?.constraint?.index;

  if (!index) return [];

  // "Product_code_key" -> ["code"]; "Address_clientId_label_key" ->
  // ["clientId", "label"]. Safe because every column in this schema is
  // camelCase and so contains no underscore of its own.
  const withoutTable = cause?.table
    ? index.replace(new RegExp(`^${cause.table}_`), "")
    : index;

  return withoutTable.replace(/_key$/, "").split("_").filter(Boolean);
}
