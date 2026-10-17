/**
 * The data seam.
 *
 * Screens import from here and nowhere else — nothing in app/ or components/
 * should reach into ./mock or ./fixtures. That is what makes swapping the mock
 * for the real NestJS API a change confined to this folder.
 *
 * Reads are async functions taking one serializable argument and returning
 * view models (see view-models.ts) built from @app/contracts types.
 * Writes live in the *.actions.ts files beside each route.
 */
export * from "./view-models";
export * from "./queries";
export * from "./orders";
export * from "./clients";
export * from "./products";
export * from "./staff";
export * from "./dashboard";
export * from "./search";
export * from "./transfer";
