import { Suspense } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Drawer } from "@/components/ui/overlay";
import { getStaff, listStaffSignIns } from "@/lib/data/staff";
import type { Session } from "@/lib/auth/session";
import { SignInHistory } from "../../account/_components/sign-in-history";
import { SignInPanel } from "./sign-in-panel";
import { UserForm } from "./user-form";

/**
 * One staff account.
 *
 * A password is shown but never set here: it is optional, admin-panel only,
 * and chosen by its owner in My account. An Administrator can remove one,
 * which is the recovery path the spec gives instead of a reset flow.
 *
 * The sign-in history is behind its own Suspense boundary: it is the one
 * read on this panel that grows without bound, and the form above it should
 * not wait on it.
 */
export async function UserPanel({
  staffId,
  session,
}: {
  staffId: string;
  session: Session;
}) {
  const member = await getStaff(staffId);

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
        />

        <SignInPanel
          staffId={member.id}
          hasPassword={member.hasPassword}
          invitedAt={member.invitedAt}
          lastSignInAt={member.lastSignInAt}
          mayRemovePassword={session.role === "Administrator"}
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
