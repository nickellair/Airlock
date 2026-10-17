import Link from "next/link";
import { Suspense } from "react";
import { AuthCard } from "../../_components/auth-card";
import { PasswordForm } from "./_password-form";

export const metadata = { title: "Sign in with a password — airlock Admin" };

/**
 * The optional password branch.
 *
 * A password is admin-panel only and only works for staff who set one in My
 * account; everyone else is told so and sent back to the code. There is
 * deliberately no "forgot password" flow — the code *is* the recovery path,
 * which is also why a password can be removed but never reset.
 */
export default function PasswordSignInPage({
  searchParams,
}: PageProps<"/sign-in/password">) {
  return (
    <AuthCard title="Sign in" subtitle="With your email and password.">
      <Suspense fallback={<PasswordForm next="/" />}>
        <Form searchParams={searchParams} />
      </Suspense>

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

async function Form({
  searchParams,
}: {
  searchParams: PageProps<"/sign-in/password">["searchParams"];
}) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : "/";

  return <PasswordForm next={next} />;
}
