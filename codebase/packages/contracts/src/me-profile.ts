import { z } from "zod";
import { filsSchema } from "./money.js";

/**
 * What a signed-in client may read about their own account: GET /me/profile.
 *
 * The sign-in response carries id, code, name and email and nothing else, and
 * is cached on the phone until the next sign-in. Anything Acme can change about
 * the account after that has to come from a read the app can repeat, which is
 * this one. It is the client's own commercial terms, so it is served under the
 * client scope like every other /me route, and it carries no client id.
 */
export const clientProfileSchema = z.object({
  /** Free text, e.g. "30 days from invoice". Empty when Acme has not set it. */
  paymentTerms: z.string().default(""),
  /** The Acme staff member who looks after the account, by display name. */
  accountManagerName: z.string().optional(),
  /**
   * The credit limit in fils, or null when Acme has not set one (decision log,
   * 27 Nov 2026 D7). Information for the client, not a rule the app applies.
   */
  creditLimitFils: filsSchema.nullable().default(null),
});
export type ClientProfile = z.infer<typeof clientProfileSchema>;
