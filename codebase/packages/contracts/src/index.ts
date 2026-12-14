/**
 * The API contract shared by apps/api, apps/admin and apps/mobile.
 *
 * Rules for this package:
 *  - zod and nothing else. No React, no framework imports, no Node built-ins.
 *    It has to bundle under Metro for the mobile app.
 *  - Define a schema once here; validate with it at the API edge and infer
 *    types from it on both clients.
 *  - Money is integer fils everywhere. See money.ts.
 */
export * from "./money.js";
export * from "./ids.js";
export * from "./address.js";
export * from "./range-event.js";
export * from "./client.js";
export * from "./product.js";
export * from "./approved-product.js";
export * from "./staff.js";
export * from "./auth.js";
export * from "./order.js";
export * from "./order-status.js";
export * from "./erp.js";
export * from "./order-revision.js";
export * from "./order-rules.js";
export * from "./order-quantity.js";
export * from "./views.js";
export * from "./list-query.js";
export * from "./order-write.js";
export * from "./product-write.js";
export * from "./client-write.js";
export * from "./me-profile.js";
export * from "./acme-contact.js";
export * from "./search.js";
export * from "./staff-write.js";
export * from "./import.js";
export * from "./export.js";
export * from "./photo.js";
export * from "./assistant.js";
export * from "./notification.js";
