import { randomUUID } from "node:crypto";
import type { Options } from "pino-http";

/**
 * How the API logs.
 *
 * 12-factor XI: logs are an event stream on stdout. No files, no rotation.
 * pino-pretty is development-only sugar; production emits plain JSON, which
 * is what Container Apps forwards to Log Analytics.
 *
 * This lives beside app.module.ts rather than inside it because the redaction
 * list below is a security control, and an untested one stops working the day
 * somebody reformats the array. See logger.spec.ts.
 */

/** What an inbound `x-request-id` must look like to be trusted and reused. */
export const SAFE_REQUEST_ID = /^[A-Za-z0-9._-]{1,128}$/;

/**
 * Headers that must never reach the log.
 *
 * pino-http's default serializer logs the entire header set, and the admin
 * forwards its session as a bearer token. Without this, every authenticated
 * request writes a working credential into Log Analytics and leaves it there
 * for the workspace's retention period.
 *
 * Redaction belongs here rather than at each call site because pino-http
 * serialises the headers itself, before any of our code sees the line.
 */
export const REDACTED_PATHS = [
  "req.headers.authorization",
  "req.headers.cookie",
  'res.headers["set-cookie"]',
];

export const pinoHttpOptions: Options = {
  level: process.env.LOG_LEVEL ?? "info",

  redact: {
    paths: REDACTED_PATHS,
    censor: "[redacted]",
  },

  /**
   * One id per request, echoed back as `x-request-id` and repeated in every
   * error response. It is what turns "it broke this afternoon" into a single
   * log line rather than a search across a time range.
   *
   * An id supplied by the caller is reused so one request can be followed
   * across services, but only when it looks like an id: an unvalidated header
   * would let a caller write newlines into the logs we are trying to keep
   * trustworthy.
   */
  genReqId: (req, res) => {
    const incoming = req.headers["x-request-id"];
    const id =
      typeof incoming === "string" && SAFE_REQUEST_ID.test(incoming)
        ? incoming
        : randomUUID();

    res.setHeader("x-request-id", id);
    return id;
  },

  transport:
    process.env.NODE_ENV === "production"
      ? undefined
      : { target: "pino-pretty", options: { singleLine: true } },
};
