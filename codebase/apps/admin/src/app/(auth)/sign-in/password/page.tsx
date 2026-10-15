import Link from "next/link";
import { TextField } from "@/components/ui/field";
import { AuthCard } from "../../_components/auth-card";
import { AuthSubmit } from "../../_components/auth-submit";

export const metadata = { title: "Sign in with a password — airlock Admin" };

/**
 * The optional password branch.
 *
 * A password is admin-panel only and only works for staff who set one in My
 * account; everyone else signs in with a code. There is deliberately no
 * "forgot password" flow — the code is the recovery path.
 */
export default function PasswordSignInPage() {
  return (
    <AuthCard
      title="Sign in"
      subtitle="With your email and password."
    >
      <form action="/" className="mt-6 space-y-3.5">
        <TextField
          label="Work email"
          tone="on-dark"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="you@acmefoods.example"
          required
        />
        <TextField
          label="Password"
          tone="on-dark"
          type="password"
          name="password"
          autoComplete="current-password"
          placeholder="••••••••"
          required
        />

        <AuthSubmit label="Sign in" pendingLabel="Signing in…" />
      </form>

      <p className="mt-5 text-center text-[12px] text-on-dark-muted">
        Haven&rsquo;t set a password?{" "}
        <Link
          href="/sign-in"
          className="font-semibold text-gold-soft underline-offset-4 hover:underline"
        >
          Sign in with a code
        </Link>
      </p>
    </AuthCard>
  );
}
