import Link from "next/link";
import { TextField } from "@/components/ui/field";
import { AuthCard } from "../_components/auth-card";
import { AuthSubmit } from "../_components/auth-submit";

export const metadata = { title: "Sign in — airlock Admin" };

/**
 * Step 1 of sign-in: the email address.
 *
 * No authentication exists yet, so this posts straight to step 2 carrying the
 * address. What is deferred is only the *rules* — single-use codes, the
 * 10-minute expiry, the five-attempt lockout and the neutral reply for
 * unknown emails all belong to the API. The screens themselves are complete.
 */
export default function SignInPage() {
  return (
    <AuthCard
      title="Sign in"
      subtitle="Acme staff access to manage clients, products and orders."
    >
      <form action="/sign-in/code" className="mt-6 space-y-3.5">
        <TextField
          label="Work email"
          tone="on-dark"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="you@acmefoods.example"
          required
        />

        <AuthSubmit label="Send code" pendingLabel="Sending…" />
      </form>

      <p className="mt-5 text-center text-[12px] text-on-dark-muted">
        <Link
          href="/sign-in/password"
          className="font-semibold text-gold-soft underline-offset-4 hover:underline"
        >
          Use password instead
        </Link>
      </p>
    </AuthCard>
  );
}
