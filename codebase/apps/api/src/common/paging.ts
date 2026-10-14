import { PAGE_SIZE, type Page } from "@app/contracts";

/** Filters every list repository accepts. */
export interface ListParams {
  q?: string;
  page?: number;
}

export interface Pagination {
  skip: number;
  take: number;
  page: number;
  pageSize: number;
}

/** Turns a page number into Prisma's skip/take, clamped to something sane. */
export function paginationFor(
  params: ListParams,
  pageSize: number = PAGE_SIZE,
): Pagination {
  const page = Math.max(1, Math.trunc(params.page ?? 1));
  return { skip: (page - 1) * pageSize, take: pageSize, page, pageSize };
}

export function pageOf<T>(
  rows: T[],
  total: number,
  pagination: Pagination,
): Page<T> {
  return {
    rows,
    total,
    page: pagination.page,
    pageSize: pagination.pageSize,
  };
}

/**
 * A case-insensitive "contains" filter, or undefined when there is no query.
 *
 * Postgres `ILIKE` via Prisma's insensitive mode. The admin's mock does the
 * same comparison in JavaScript, which is why the two agree.
 */
export function contains(q: string | undefined) {
  const trimmed = q?.trim();
  return trimmed
    ? ({ contains: trimmed, mode: "insensitive" } as const)
    : undefined;
}
