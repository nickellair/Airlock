import { useCallback } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  assistantTurnSchema,
  type Address,
  type AssistantTurn,
  type AssistantTurnRequest,
  type ClientProfile,
  type AcmeContact,
  type Order,
  type PlaceOrderInput,
} from "@app/contracts";
import { apiRequest } from "@/lib/api/client";
import { ApiError } from "@/lib/api/failure";
import { readSessionClient } from "@/lib/auth/session";
import { usesApi } from "@/lib/config";
import {
  ADDRESSES,
  CLIENT,
  ACME_CONTACT,
  PROFILE,
  getApprovedProducts,
  getFavourites,
  getOrder,
  getOrders,
  type ShopProduct,
} from "@/lib/data";
import { fakeAssistantTurn } from "@/lib/data/assistant-fake";
import { readSavedAcmeContact, saveAcmeContact } from "@/lib/contact/saved-contact";

/**
 * Every read and write the screens do, as hooks.
 *
 * The same adapter idea as sign-in, one level up: under the demo these answer
 * from the fixtures with no network, and against the API they answer from
 * /me/*. Screens call the same hook either way and never learn which.
 *
 * Fixtures are handed over as `initialData` rather than returned from the
 * query function alone. That matters: with initial data there is no pending
 * tick, so the demo renders its content on the first frame exactly as it did
 * before any of this existed, instead of flashing a skeleton at a cache that
 * was never empty.
 */

const FIXTURE_STALE_TIME = Infinity;

export function useProducts() {
  return useQuery({
    queryKey: ["products"],
    queryFn: () => apiRequest<ShopProduct[]>("/me/products"),
    ...(usesApi
      ? {}
      : { initialData: getApprovedProducts(), staleTime: FIXTURE_STALE_TIME }),
  });
}

/**
 * Who is signed in.
 *
 * The one hook here with no endpoint behind it, because the API has none:
 * `/me` serves products, addresses and orders. A client's own name, code and
 * email come back once, in the sign-in response, and auth-client.ts puts them
 * in secure storage, so this reads from there.
 *
 * Written in the same shape as the others on purpose. If `GET /me/profile`
 * ever exists, and it is what payment terms and the account manager are
 * waiting on, it replaces the body of this function and no screen changes.
 */
export function useSessionClient() {
  return useQuery({
    queryKey: ["session-client"],
    queryFn: () => readSessionClient(),
    ...(usesApi
      ? {}
      : {
          initialData: {
            id: CLIENT.id,
            code: CLIENT.code,
            name: CLIENT.name,
            email: CLIENT.email,
          },
          staleTime: FIXTURE_STALE_TIME,
        }),
  });
}

/**
 * The client's own terms: payment terms, account manager and credit limit.
 *
 * The read the Account tab waited on. Unlike the sign-in response it can be
 * asked again, so a limit Acme changes today shows today rather than after the
 * next sign-in. Cleared with everything else on sign-out.
 */
export function useProfile() {
  return useQuery({
    queryKey: ["profile"],
    queryFn: () => apiRequest<ClientProfile>("/me/profile"),
    ...(usesApi ? {} : { initialData: PROFILE, staleTime: FIXTURE_STALE_TIME }),
  });
}

/**
 * Acme's contact details, as an Administrator set them in the admin panel
 * (decision log, 11 Dec 2026). Read again whenever Contact Acme opens, so a
 * changed number shows without an app update.
 *
 * Never empty because of the network. Contact Acme is where the assistant sends
 * a client when the API is down, so a failed read falls back to the last
 * details this phone received, and to the built-in ones before any arrived.
 * `isOutOfDate` says the details shown may not be the latest.
 */
export function useAcmeContact() {
  const live = useQuery({
    queryKey: ["acme-contact"],
    queryFn: async () => {
      const contact = await apiRequest<AcmeContact>("/me/contact");
      void saveAcmeContact(contact);
      return contact;
    },
    ...(usesApi ? {} : { initialData: ACME_CONTACT, staleTime: FIXTURE_STALE_TIME }),
  });

  const failed = live.isError && live.data === undefined;
  const saved = useQuery({
    queryKey: ["acme-contact", "saved"],
    queryFn: readSavedAcmeContact,
    enabled: failed,
    staleTime: Infinity,
    retry: false,
  });

  const data: AcmeContact | undefined =
    live.data ?? (failed && saved.isFetched ? (saved.data ?? ACME_CONTACT) : undefined);

  return {
    data,
    isPending: data === undefined,
    isOutOfDate: live.isError,
    isRefetching: live.isFetching,
    refetch: live.refetch,
  };
}

const FAVOURITES = ["favourites"] as const;

/**
 * The ids of the client's favourite products, most recently marked first.
 *
 * Ids rather than products: the products themselves, priced for this client,
 * are already in useProducts(), and a favourite that has left the range is
 * kept here but has nothing to show there. Intersecting the two is what keeps
 * it off screen until it comes back.
 */
export function useFavouriteIds() {
  return useQuery({
    queryKey: FAVOURITES,
    queryFn: () => apiRequest<string[]>("/me/favourites"),
    ...(usesApi
      ? {}
      : { initialData: getFavourites(), staleTime: FIXTURE_STALE_TIME }),
  });
}

/**
 * Marking and unmarking a favourite, shown at once and saved behind it.
 *
 * Optimistic because the heart is the whole of the feedback: a heart that
 * fills a second after the tap reads as a missed tap, and gets tapped again.
 * A failure puts the list back as it was and calls `onError`, so the screen
 * can say so.
 *
 * The returned function takes the product id and decides add or remove from
 * the cache at the moment of the tap. Its identity never changes, which is
 * what lets ProductRow stay memoised: see the note there.
 *
 * Under the demo nothing is sent; the change lives in the cache until the app
 * closes, which is as long as any demo change lives.
 */
export function useToggleFavourite(onError?: () => void): (productId: string) => void {
  const queryClient = useQueryClient();

  const { mutate } = useMutation({
    mutationKey: FAVOURITES,
    mutationFn: async ({ productId, favourite }: { productId: string; favourite: boolean }) => {
      if (!usesApi) return;

      await apiRequest<void>(`/me/favourites/${encodeURIComponent(productId)}`, {
        method: favourite ? "PUT" : "DELETE",
      });
    },
    onMutate: async ({ productId, favourite }) => {
      await queryClient.cancelQueries({ queryKey: FAVOURITES });
      const previous = queryClient.getQueryData<string[]>(FAVOURITES);

      queryClient.setQueryData<string[]>(FAVOURITES, (ids = []) => {
        const rest = ids.filter((id) => id !== productId);
        return favourite ? [productId, ...rest] : rest;
      });

      return { previous };
    },
    onError: (_error, _input, context) => {
      if (context?.previous) queryClient.setQueryData(FAVOURITES, context.previous);
      onError?.();
    },
    onSettled: () => {
      // Once the last of a burst of taps has landed, ask the server what it
      // holds. Asking after each one would let an early answer overwrite a
      // later tap that is still on its way.
      if (usesApi && queryClient.isMutating({ mutationKey: FAVOURITES }) === 1) {
        void queryClient.invalidateQueries({ queryKey: FAVOURITES });
      }
    },
  });

  return useCallback(
    (productId: string) => {
      const ids = queryClient.getQueryData<string[]>(FAVOURITES) ?? [];
      mutate({ productId, favourite: !ids.includes(productId) });
    },
    [queryClient, mutate],
  );
}

export function useAddresses() {
  return useQuery({
    queryKey: ["addresses"],
    queryFn: () => apiRequest<Address[]>("/me/addresses"),
    ...(usesApi ? {} : { initialData: ADDRESSES, staleTime: FIXTURE_STALE_TIME }),
  });
}

/**
 * `refetchOnMount: "always"` on both order hooks, and not as a tuning choice.
 *
 * An order is the one thing here that Acme can change after the client has seen
 * it: they can reduce a quantity or withdraw a line while acknowledging it.
 * The default 30 second staleTime means a client who opens the app, looks at
 * their orders and comes back to the tab can be shown a cached order that Acme
 * has since changed, with no indication of it. Nothing in this app polls and
 * the push that announces a change (lib/notifications.ts) can be refused or
 * missed, so revisiting the screen, or returning to the app, has to actually
 * ask. `refetchOnWindowFocus: "always"` covers the return; the root layout
 * wires focus to AppState so it fires at all.
 *
 * Products and addresses keep the default. Acme changing a price does not alter
 * an order already placed, so staleness there costs a client nothing.
 *
 * Inside the `usesApi` branch, not above it. In fixture mode there is nothing
 * to refetch from and the guarantee is that the demo touches no network at
 * all, so an unconditional "always" here would fire a request at whatever
 * EXPO_PUBLIC_API_URL happens to point at every time the Orders screen
 * mounted, and fail offline for no benefit.
 */
export function useOrders() {
  return useQuery({
    queryKey: ["orders"],
    queryFn: () => apiRequest<Order[]>("/me/orders"),
    ...(usesApi
      ? { refetchOnMount: "always" as const, refetchOnWindowFocus: "always" as const }
      : { initialData: getOrders(), staleTime: FIXTURE_STALE_TIME }),
  });
}

export function useOrder(reference: string) {
  const fixture = getOrder(reference);

  return useQuery({
    queryKey: ["orders", reference],
    queryFn: () => apiRequest<Order>(`/me/orders/${reference}`),
    enabled: reference !== "",
    // A reference with no fixture is the designed "not found" state, so there
    // is deliberately no initialData for it and the screen renders empty.
    ...(usesApi
      ? { refetchOnMount: "always" as const, refetchOnWindowFocus: "always" as const }
      : fixture
        ? { initialData: fixture, staleTime: FIXTURE_STALE_TIME }
        : {}),
  });
}

/**
 * Placing the cart as an order.
 *
 * The body carries product ids and quantities only. Prices are not sent and
 * would be ignored: OrdersService.place reads every price from the client's
 * approved range, because a price arriving from a device is a price a device
 * can change.
 *
 * On success the orders list is invalidated so the new order is there when
 * the client looks, rather than after a pull to refresh nobody thinks to do.
 */
export function usePlaceOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: PlaceOrderInput): Promise<{ reference: string }> => {
      if (!usesApi) {
        // The demo has no server to give it one, and the Order placed screen
        // falls back to the reference the design was drawn with.
        return { reference: "" };
      }

      return apiRequest<{ reference: string }>("/me/orders", {
        method: "POST",
        body: input,
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["orders"] }),
  });
}

/**
 * How long the app waits for the Acme Assistant before giving up.
 *
 * The server gives a turn twenty seconds and answers "unavailable" itself
 * when that runs out, so this is a margin over that for the network, not a
 * second deadline on the model. Reaching it means the answer was lost on the
 * way back, which is why the app says "No answer came back" and not "Not
 * sent": the message may well have arrived.
 */
export const ASSISTANT_TIMEOUT_MS = 25_000;

const MALFORMED = "That reply couldn't be shown. Try again.";

/**
 * One message to the Acme Assistant.
 *
 * Every reply is checked against the contract before a screen sees it. A
 * reply that does not parse is refused whole: its cards carry prices and
 * quantities, and a card the app cannot read is one it must not show.
 *
 * `signal` lets the caller abandon a reply, as signing out does.
 */
export async function askAssistant(
  request: AssistantTurnRequest,
  signal?: AbortSignal,
): Promise<AssistantTurn> {
  if (!usesApi) return fakeAssistantTurn(request);

  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, ASSISTANT_TIMEOUT_MS);
  signal?.addEventListener("abort", abort);

  try {
    const raw = await apiRequest<unknown>("/me/assistant/turns", {
      method: "POST",
      body: request,
      signal: controller.signal,
    });
    const parsed = assistantTurnSchema.safeParse(raw);

    if (!parsed.success) throw new ApiError(MALFORMED, "malformed");
    return parsed.data;
  } catch (error) {
    // A body that is not JSON at all fails inside apiRequest's parse.
    if (error instanceof SyntaxError) throw new ApiError(MALFORMED, "malformed");
    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}
