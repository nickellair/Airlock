import { EmptyState, GreenButton } from "@/components/ui";
import { ApiError, FALLBACK_MESSAGE } from "@/lib/api/failure";

/**
 * A list that could not load, said as that, with the way forward.
 *
 * Kept apart from each screen's empty state on purpose. Shop used to fall
 * through to its zero-results message when the catalogue failed to load, so
 * a dropped connection read as `No products match ""`: a claim about the
 * client's range that was not true, and no hint that trying again would help.
 *
 * The reason is the API client's own message ("Can't reach Acme right now.
 * Check your connection." when offline), which says what happened and what
 * to do, so it is shown rather than restated.
 */
export function LoadFailure({
  title,
  error,
  onRetry,
}: {
  title: string;
  error: unknown;
  onRetry: () => void;
}) {
  return (
    <EmptyState
      title={title}
      body={error instanceof ApiError ? error.message : FALLBACK_MESSAGE}
      action={<GreenButton label="Try again" onPress={onRetry} />}
    />
  );
}
