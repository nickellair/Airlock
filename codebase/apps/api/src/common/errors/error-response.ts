/**
 * The one shape every failure comes back in.
 *
 * `code` is for clients to branch on and is stable; `message` is for a human
 * reading a log or a toast and may be reworded freely. `issues` is present
 * only when a request failed validation, and names the offending fields so a
 * form can mark them without parsing prose.
 */
export interface ErrorIssue {
  /** Dotted path into the request, e.g. "lines.0.quantity". */
  path: string;
  message: string;
}

export interface ErrorResponse {
  error: {
    code: ErrorCode;
    message: string;
    issues?: ErrorIssue[];
    /**
     * The id of the request that failed, echoed from the `x-request-id`
     * response header. A 500 says only "Something went wrong" on purpose, so
     * this is the one thing a user can quote that finds the log line.
     */
    requestId?: string;
  };
}

export type ErrorCode =
  | "invalid_request"
  | "unauthenticated"
  | "forbidden"
  | "not_found"
  | "conflict"
  | "internal";

/** The code a bare HttpException maps to when it carries none of its own. */
export function codeForStatus(status: number): ErrorCode {
  switch (status) {
    case 400:
      return "invalid_request";
    case 401:
      return "unauthenticated";
    case 403:
      return "forbidden";
    case 404:
      return "not_found";
    case 409:
      return "conflict";
    default:
      return "internal";
  }
}
