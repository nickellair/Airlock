/**
 * The error envelope the API returns, mirrored here.
 *
 * Deliberately a copy of the API's own types rather than an import: the admin
 * is a client of an HTTP contract, not of the API's source tree, and these
 * four strings are the contract. If they ever diverge, the mismatch should
 * show up as a type error here rather than being hidden by a shared file.
 */
export type ErrorCode =
  | "invalid_request"
  | "unauthenticated"
  | "forbidden"
  | "not_found"
  | "conflict"
  | "internal";

export interface ErrorIssue {
  path: string;
  message: string;
}
