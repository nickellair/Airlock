import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";

export const metadata = { title: "Sign in — airlock Admin" };

/**
 * Sign in: email, then a 6-digit code.
 *
 * UI ONLY. There is no authentication behind this yet, so the button simply
 * navigates into the console. The spec's real behaviour — a code that expires
 * in 10 minutes, resend after 30 seconds, a neutral message for unknown
 * emails, and no sign-up or password reset at all — belongs with the API.
 */
export default function SignInPage() {
  return (
    <div className="rounded-card border border-white/10 bg-card p-6 shadow-long">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">
        airlock
      </p>
      <h1 className="mt-1 font-display text-2xl font-bold text-ink">
        Sign in to Admin
      </h1>
      <p className="mt-1.5 text-sm text-muted">
        We&rsquo;ll email you a 6-digit code. Accounts are created by an
        administrator — there is no sign-up.
      </p>

      <form className="mt-6 space-y-4">
        <TextField
          label="Work email"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="sam@acmefoods.example"
          required
        />

        <Button variant="gold" className="w-full" formAction="/">
          Send code
        </Button>
      </form>
    </div>
  );
}
