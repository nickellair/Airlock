import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Eyebrow } from "@/components/ui/eyebrow";
import { Drawer } from "@/components/ui/overlay";
import { getStaff } from "@/lib/data/staff";
import type { Session } from "@/lib/auth/session";
import { UserForm } from "./user-form";

/**
 * One staff account.
 *
 * Password is shown but not settable here: the spec makes a password optional
 * and admin-panel-only, and there is no authentication behind this app yet.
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

        <div className="border-t border-border pt-4">
          <Eyebrow>Sign in</Eyebrow>
          <div className="mt-2 flex items-center gap-2">
            <Badge tone={member.hasPassword ? "green" : "neutral"}>
              {member.hasPassword ? "Password set" : "Code only"}
            </Badge>
          </div>
          <p className="mt-2 text-xs text-muted">
            Everyone signs in with an emailed code. A password is optional and
            only works in the admin panel.
          </p>
        </div>
      </div>
    </Drawer>
  );
}
