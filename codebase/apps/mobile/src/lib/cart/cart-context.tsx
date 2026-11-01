import { createContext, useContext, useMemo, useReducer, type ReactNode } from "react";
import { DEMO_CART, type CartLine, type ShopProduct } from "@/lib/data";
import { cartReducer, itemCountOf, quantityOf } from "./cart-state";

/**
 * The cart, bound to React.
 *
 * All the rules live in ./cart-state.ts; this only holds the state and hands
 * screens a stable set of actions. One provider at the root, because the cart
 * is read in four places that do not share a parent below it: the tab badge,
 * the floating order bar, the Shop rows and the Cart screen.
 *
 * Seeded from DEMO_CART so the app opens looking exactly as it did before
 * there was a cart, and in memory only: a reload is a clean slate, which
 * keeps repeat testing predictable. Persisting it is a later decision, not an
 * oversight.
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
}

const CartContext = createContext<CartValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  // Lazy initialiser, and a copy: the reducer never mutates, but seeding
  // straight from the fixture would hand every test run the same array.
  const [lines, dispatch] = useReducer(cartReducer, undefined, () => [...DEMO_CART]);

  const value = useMemo<CartValue>(
    () => ({
      lines,
      itemCount: itemCountOf(lines),
      quantityOf: (productId) => quantityOf(lines, productId),
      add: (product) => dispatch({ type: "add", product }),
      increase: (productId) => dispatch({ type: "increase", productId }),
      decrease: (productId) => dispatch({ type: "decrease", productId }),
      remove: (productId) => dispatch({ type: "remove", productId }),
      clear: () => dispatch({ type: "clear" }),
    }),
    [lines],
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
