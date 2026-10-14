/**
 * Who a request is acting as.
 *
 * Produced only by the auth layer, never constructed by hand in a feature
 * module. Until the auth phase lands there is no real session, so the only
 * producer is a test or a development stub.
 */
export type Scope =
  | { readonly kind: "client"; readonly clientId: string }
  | { readonly kind: "staff"; readonly staffId: string };

export function isClientScope(
  scope: Scope,
): scope is Extract<Scope, { kind: "client" }> {
  return scope.kind === "client";
}
