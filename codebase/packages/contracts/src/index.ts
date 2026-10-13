/**
 * The API contract shared by apps/api, apps/admin and apps/mobile.
 *
 * Rules for this package:
 *  - zod and nothing else. No React, no framework imports, no Node built-ins.
 *    It has to bundle under Metro for the mobile app.
 *  - Define a schema once here; validate with it at the API edge and infer
 *    types from it on both clients.
 */
export * from "./order.js";
