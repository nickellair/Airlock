import { createContext, useContext, useMemo, useReducer, type ReactNode } from "react";
import { DEMO_CART, type CartLine, type ShopProduct } from "@/lib/data";
import { usesApi } from "@/lib/config";
import {
  cartReducer,
  itemCountOf,
  quantityOf,
  type ProposedLine,
} from "./cart-state";

/**
 * The cart, bound to React.
 *
 * All the rules live in ./cart-state.ts; this only holds the state and hands
 * screens a stable set of actions. One provider at the root, because the cart
 * is read in four places that do not share a parent below it: the tab badge,
 * the floating order bar, the Shop rows and the Cart screen.
 *
 * Under the demo it is seeded from DEMO_CART, so the app opens looking
 * exactly as it did before there was a cart. Against the API it starts empty.
 * That is not a preference: the fixture lines carry the prototype's ids, which
 * are product codes rather than ids the server ever issued, so a seeded basket
 * could only ever be refused at placement.
 *
 * In memory either way: a reload is a clean slate, which keeps repeat testing
 * predictable. Persisting it is a later decision, not an oversight.
 */
interface CartValue {
  lines: CartLine[];
  /** Units across every line, for the tab badge. */
  itemCount: number;
  /** The quantity of one product, or zero. Drives the + ADD to stepper swap. */
  quantityOf: (productId: string) => number;
  add: (product: ShopProduct) => void;
  increase: (productId: string) => void;
  decrease: (productId: string) => void;
  remove: (productId: string) => void;
  clear: () => void;
  /** Takes in an Acme Assistant proposal. Only ever adds or raises. */
  applyProposal: (lines: readonly ProposedLine[]) => void;
}

const CartContext = createContext<CartValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  // Lazy initialiser, and a copy: the reducer never mutates, but seeding
  // straight from the fixture would hand every test run the same array.
  const [lines, dispatch] = useReducer(cartReducer, undefined, () =>
    usesApi ? [] : [...DEMO_CART],
  );

  /**
   * The actions, built once and never rebuilt.
   *
   * This is load bearing, not tidiness. `dispatch` is stable, so nothing here
   * depends on `lines`, and keeping these out of the value's useMemo means a
   * screen can hand them straight to a memoised list row. Rebuilt per render,
   * they changed identity on every cart tap, which broke memoisation for
   * every mounted row at once.
   */
  const actions = useMemo(
    () => ({
      add: (product: ShopProduct) => dispatch({ type: "add", product }),
      increase: (productId: string) => dispatch({ type: "increase", productId }),
      decrease: (productId: string) => dispatch({ type: "decrease", productId }),
      remove: (productId: string) => dispatch({ type: "remove", productId }),
      clear: () => dispatch({ type: "clear" }),
      applyProposal: (proposed: readonly ProposedLine[]) =>
        dispatch({ type: "merge", lines: proposed }),
    }),
    [],
  );

  const value = useMemo<CartValue>(
    () => ({
      lines,
      itemCount: itemCountOf(lines),
      quantityOf: (productId) => quantityOf(lines, productId),
      ...actions,
    }),
    [lines, actions],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartValue {
  const value = useContext(CartContext);

  if (!value) {
    throw new Error(
      "useCart was called outside CartProvider. The provider is mounted in src/app/_layout.tsx.",
    );
  }

  return value;
}
