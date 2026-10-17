import Link from "next/link";
import { Suspense } from "react";
import { AuthCard } from "../../_components/auth-card";
import { CodeEntry } from "./_code-entry";
import { ResendCode } from "./_resend";

export const metadata = { title: "Enter your code — airlock Admin" };

/**
 * Step 2 of sign-in: the 6-digit code.
 *
 * This screen has no prototype design — it comes from the spec, which
 * supersedes the proposal's password-only flow — so it follows step 1's
 * treatment: the same glass panel, type scale and gold accents.
 *
 * Reading the email out of the URL is request-time work, so the panel's
 * frame stays in the prerendered shell and only the address streams in. The
 * address is not a secret: it is the one the person just typed, and the code
 * that goes with it only exists in their inbox.
 */
export default function CodePage({ searchParams }: PageProps<"/sign-in/code">) {
  return (
    <Suspense
      fallback={
        <AuthCard
          title="Enter your code"
          subtitle="We sent a 6-digit code to your work email."
        >
          <div className="mt-6 h-12" />
        </AuthCard>
      }
    >
      <Panel searchParams={searchParams} />
    </Suspense>
  );
}

async function Panel({
  searchParams,
}: {
  searchParams: PageProps<"/sign-in/code">["searchParams"];
}) {
  const params = await searchParams;
  const email = typeof params.email === "string" ? params.email : "";
  const next = typeof params.next === "string" ? params.next : "/";

  return (
    <AuthCard
      title="Enter your code"
      subtitle={
        email ? (
          <>
            We sent a 6-digit code to{" "}
            <span className="font-semibold text-on-dark">{email}</span>
          </>
        ) : (
          <>We sent a 6-digit code to your work email.</>
        )
      }
    >
      <CodeEntry email={email} next={next} />

      <div className="mt-5 flex items-center justify-between gap-3 text-[12px] text-on-dark-muted">
        <ResendCode email={email} />
        <Link
          href="/sign-in"
          className="font-semibold text-gold-soft underline-offset-4 hover:underline"
        >
          Use a different email
        </Link>
      </div>
    </AuthCard>
  );
}
