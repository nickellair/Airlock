import Link from "next/link";
import { Suspense } from "react";
import { AuthCard } from "../_components/auth-card";
import { EmailForm } from "./_email-form";

export const metadata = { title: "Sign in — airlock Admin" };

/**
 * Step 1 of sign-in: the email address.
 *
 * Posting it asks the API for a code and moves to step 2. The reply is the
 * same whether or not the address has an account, which is deliberate: the
 * sign-in screen of a closed system must not be a way to find out who Acme
 * employs or who their clients are.
 *
 * `next` is carried through both steps so somebody who was sent a link to an
 * order lands on that order rather than the dashboard.
 */
export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <AuthCard
      title="Sign in"
      subtitle="Acme staff access to manage clients, products and orders."
    >
      <Suspense fallback={<EmailForm next="/" />}>
        <Form searchParams={searchParams} />
      </Suspense>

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

async function Form({
  searchParams,
}: {
  searchParams: PageProps<"/sign-in">["searchParams"];
}) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : "/";

  return <EmailForm next={next} />;
}
