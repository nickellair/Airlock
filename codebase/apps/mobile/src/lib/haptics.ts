import * as Haptics from "expo-haptics";

/**
 * Haptics, kept behind one module so the policy lives in one place.
 *
 * wiki/product/03-customer-app.md asks for "a slight press effect, plus a
 * gentle buzz on + ADD and on Place order" — those two actions only. A phone
 * that buzzes on every tap feels broken, not premium.
 *
 * Every call is fire-and-forget: a haptic failing (a simulator, a device with
 * the Taptic Engine disabled) must never interrupt a tap.
 */

/** Adding an item. The lighter of the two. */
export function tapAdd(): void {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
}

/** Placing the order. The one consequential action in the app. */
export function tapPlaceOrder(): void {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
}
