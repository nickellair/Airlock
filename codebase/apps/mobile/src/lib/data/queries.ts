import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Address, Order, PlaceOrderInput } from "@app/contracts";
import { apiRequest } from "@/lib/api/client";
import { readSessionClient } from "@/lib/auth/session";
import { usesApi } from "@/lib/config";
import {
  ADDRESSES,
  CLIENT,
  getApprovedProducts,
  getOrder,
  getOrders,
  type ShopProduct,
} from "@/lib/data";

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
 * nothing is pushed, so revisiting the screen is the only moment there is to
 * catch up, and it has to actually ask.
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
      ? { refetchOnMount: "always" as const }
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
      ? { refetchOnMount: "always" as const }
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
