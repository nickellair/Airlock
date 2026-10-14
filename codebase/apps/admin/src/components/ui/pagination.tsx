import { ArrowLeftIcon, ArrowRightIcon } from "@/components/icons";
import { ButtonLink } from "./button";

/**
 * Page links, not client state — the page number lives in the URL like every
 * other filter, so the table stays a server component with no JavaScript.
 *
 * Chosen over virtualising long tables: the catalogue is a few hundred rows,
 * and paginating keeps the table a plain accessible <table> that Cmd+F can
 * still search.
 */
export function Pagination({
  page,
  pageSize,
  total,
  hrefForPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  hrefForPage: (page: number) => string;
}) {
  const lastPage = Math.max(1, Math.ceil(total / pageSize));
  if (lastPage === 1) return null;

  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <nav
      aria-label="Pagination"
      className="flex items-center justify-between gap-4 border-t border-border px-5 py-3"
    >
      <p className="text-xs text-muted" aria-live="polite">
        {from}–{to} of {total}
      </p>

      <div className="flex items-center gap-2">
        {page > 1 && (
          <ButtonLink href={hrefForPage(page - 1)} size="sm" aria-label="Previous page">
            <ArrowLeftIcon size={14} />
            Previous
          </ButtonLink>
        )}
        {page < lastPage && (
          <ButtonLink href={hrefForPage(page + 1)} size="sm" aria-label="Next page">
            Next
            <ArrowRightIcon size={14} />
          </ButtonLink>
        )}
      </div>
    </nav>
  );
}
