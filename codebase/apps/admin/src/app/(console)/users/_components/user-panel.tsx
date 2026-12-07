import { Suspense } from "react";
import { MAY_MANAGE_PASSWORDS } from "@app/contracts";
import { ButtonLink } from "@/components/ui/button";
import { Drawer } from "@/components/ui/overlay";
import { getStaff, listStaffDivisions, listStaffSignIns } from "@/lib/data/staff";
import type { Session } from "@/lib/auth/session";
import { SignInHistory } from "../../account/_components/sign-in-history";
import { SignInPanel } from "./sign-in-panel";
import { UserForm } from "./user-form";

/**
 * One staff account.
 *
 * A password is shown but never set here: it is optional, admin-panel only,
 * and normally chosen by its owner in My account. An Administrator can
 * remove one, or reset it to one they type twice (decision log, 26 Nov 2026).
 *
 * The sign-in history is behind its own Suspense boundary: it is the one
 * read on this panel that grows without bound, and the form above it should
 * not wait on it.
 */
/**
 * What a password removal or reset posted from this panel did, carried back
 * in the URL by `removeStaffPasswordAction` (why it did nothing) and
 * `resetStaffPasswordAction` (that it worked): both end in a redirect and
 * have nowhere else to answer. Anything it does not name is ignored.
 */
const PASSWORD_NOTICE: Record<string, (name: string) => string> = {
  "own-password": () => "Your own password is managed from My account.",
  "no-password": (name) =>
    `${name} has no password to remove. They already sign in with a code.`,
  "not-allowed": () =>
    "Only an Administrator with Manage Users can remove a password.",
  "password-reset": (name) =>
    `Password reset. ${name} has been signed out everywhere and emailed about it.`,
};

export async function UserPanel({
  staffId,
  session,
  notice,
}: {
  staffId: string;
  session: Session;
  /** A `PASSWORD_NOTICE` key from the URL, when a removal did nothing. */
  notice?: string;
}) {
  const [member, divisions] = await Promise.all([
    getStaff(staffId),
    listStaffDivisions(),
  ]);

  if (!member) {
    return (
      <Drawer title="User not found" returnHref="/users">
        <p className="text-sm text-muted">
          That account does not exist. It may have been removed.
        </p>
      </Drawer>
    );
  }

  const isSelf = member.id === session.id;

  return (
    <Drawer
      title={member.name}
      subtitle={member.email}
      returnHref="/users"
      footer={
        <div className="flex w-full items-center justify-between gap-3">
          <span className="text-xs text-muted">
            {member.status === "active" ? "Active" : "Inactive"}
          </span>

          {member.status === "active" ? (
            isSelf ? (
              // The spec forbids deactivating yourself. Say why rather than
              // showing a button that fails.
              <span className="text-xs text-muted">
                You cannot deactivate your own account
              </span>
            ) : (
              <ButtonLink
                href={`/users?user=${member.id}&confirm=deactivate`}
                variant="danger"
                size="sm"
              >
                Deactivate
              </ButtonLink>
            )
          ) : (
            <ButtonLink
              href={`/users?user=${member.id}&confirm=activate`}
              variant="secondary"
              size="sm"
            >
              Activate
            </ButtonLink>
          )}
        </div>
      }
    >
      <div className="space-y-5">
        <UserForm
          staffId={member.id}
          name={member.name}
          email={member.email}
          role={member.role}
          permissions={member.permissions}
          access={member.divisions}
          divisions={divisions}
        />

        <SignInPanel
          staffId={member.id}
          hasPassword={member.hasPassword}
          invitedAt={member.invitedAt}
          lastSignInAt={member.lastSignInAt}
          // Never your own from here: My account changes or removes it and
          // keeps the session you are using, and the API refuses it here.
          mayManagePassword={MAY_MANAGE_PASSWORDS.has(session.role) && !isSelf}
          isSelf={isSelf}
          notice={notice ? PASSWORD_NOTICE[notice]?.(member.name) : undefined}
        />

        <Suspense fallback={<div className="h-24" />}>
          <History staffId={member.id} />
        </Suspense>
      </div>
    </Drawer>
  );
}

async function History({ staffId }: { staffId: string }) {
  const records = await listStaffSignIns(staffId);

  return <SignInHistory records={records} title="Sign-in history" />;
}
