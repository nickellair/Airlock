import { useMemo } from "react";
import { useToast } from "@/components/ui";
import { useFavouriteIds, useToggleFavourite } from "@/lib/data/queries";

const FAILED = "Couldn't update your favourites. Try again.";

/**
 * Favourites as the screens use them: a set to ask "is this one saved?", and
 * one stable function to flip it. A failed save says so in a toast, because
 * the heart has already gone back by the time anyone would look.
 */
export function useFavourites() {
  const toast = useToast();
  const { data: ids = [], isPending, isError, error, refetch } = useFavouriteIds();
  const favourites = useMemo(() => new Set(ids), [ids]);
  const toggle = useToggleFavourite(() => toast(FAILED));

  /** Set when the list could not be fetched, so a screen can say so. */
  const failure = isError ? { error, retry: refetch } : undefined;

  return { ids, favourites, toggle, isPending, failure };
}
