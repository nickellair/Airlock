import { Suspense } from "react";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Eyebrow } from "@/components/ui/eyebrow";
import { RoleBadge } from "../users/_components/role-badge";
import { TableSkeleton } from "../_components/section-skeleton";
import { mySignIns, requireSession } from "@/lib/auth/session";
import { removePasswordAndReturn } from "./actions";
import { PasswordSection } from "./_components/password-section";
import { SignInHistory } from "./_components/sign-in-history";
import { ThemePicker } from "./_components/theme-picker";

export const metadata = { title: "My account — airlock Admin" };

/**
 * My account (spec §8), opened from the user card in the sidebar.
 *
 * Everything here is about the signed-in person and nothing takes an id, so
 * there is nothing to get wrong about whose account is being changed: the
 * API reads the subject from the session token.
 *
 * Name, email and role are read-only — "changed by an Administrator" — so
 * they are shown rather than offered as a form.
 */
export default function AccountPage({
  searchParams,
}: PageProps<"/account">) {
  return (
    <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr] lg:items-start">
      <div className="space-y-4">
        <Suspense fallback={<Card title="You"><div className="h-28" /></Card>}>
          <Profile />
        </Suspense>

        <Suspense fallback={<Card title="Password"><div className="h-40" /></Card>}>
          <Password />
        </Suspense>
      </div>

      <div className="space-y-4">
        <ThemePicker />

        <Suspense fallback={<TableSkeleton title="My sign-ins" rows={5} />}>
          <History />
        </Suspense>
      </div>

      <Suspense fallback={null}>
        <RemovalConfirm searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function RemovalConfirm({
  searchParams,
}: {
  searchParams: PageProps<"/account">["searchParams"];
}) {
  const params = await searchParams;
  if (params.confirm !== "password") return null;

  return (
    <ConfirmDialog
      title="Remove your password?"
      body="You will sign in with a 6-digit code instead, and we will email you about the change. Any other device you are signed in on is signed out. You can set a new password at any time."
      confirmLabel="Remove password"
      returnHref="/account"
      action={removePasswordAndReturn}
    />
  );
}

async function Profile() {
  const session = await requireSession();

  return (
    <Card title="You" padded>
      <dl className="grid gap-4 sm:grid-cols-3">
        <div>
          <Eyebrow as="span">Name</Eyebrow>
          <dd className="mt-1 text-[14px] font-semibold text-ink">
            {session.name}
          </dd>
        </div>
        <div>
          <Eyebrow as="span">Work email</Eyebrow>
          <dd className="mt-1 truncate text-[14px] text-ink">{session.email}</dd>
        </div>
        <div>
          <Eyebrow as="span">Role</Eyebrow>
          <dd className="mt-1">
            <RoleBadge role={session.role} />
          </dd>
        </div>
      </dl>

      <p className="mt-4 rounded-control bg-sunken px-3 py-2 text-xs text-muted">
        Your name, email and role are changed by an Administrator in Users.
      </p>
    </Card>
  );
}

async function Password() {
  const session = await requireSession();

  return <PasswordSection hasPassword={session.hasPassword} />;
}

async function History() {
  const records = await mySignIns();

  return <SignInHistory records={records} title="My sign-ins" />;
}
