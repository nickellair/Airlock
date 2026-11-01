import Constants from "expo-constants";

/**
 * Build-time configuration, read once.
 *
 * app.config.ts puts these on `extra` rather than reading process.env here,
 * because React Native has no runtime environment: see the comment at the top
 * of that file. Reading them in one module means one place to look when a
 * build turns out to be pointing at the wrong API.
 */
const extra = Constants.expoConfig?.extra ?? {};

/** Where the NestJS API lives. Never a secret: a bundle is public. */
export const apiUrl: string =
  typeof extra.apiUrl === "string" ? extra.apiUrl : "http://localhost:3001";

/**
 * Which AuthClient the app signs in with.
 *
 * "dev" accepts any six digits without touching the network, which is what
 * the demo runs on. "api" talks to the real endpoints.
 *
 * The default is "dev" on purpose. A missing or misspelt variable then leaves
 * the demo working, rather than leaving sign-in silently dependent on an API
 * nobody remembered to start. Opting in to the network is the deliberate act.
 */
export const authMode: "dev" | "api" = extra.authMode === "api" ? "api" : "dev";

/**
 * Whether the app talks to the API at all, for data as well as sign-in.
 *
 * Derived from authMode rather than given a variable of its own, because the
 * two cannot sensibly disagree: without a real session there is no token, so
 * every client endpoint would answer 401. One switch, one answer.
 */
export const usesApi = authMode === "api";
