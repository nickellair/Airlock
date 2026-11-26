import { Suspense } from "react";
import { MAY_MANAGE_PASSWORDS } from "@app/contracts";
import { PlusIcon } from "@/components/icons";
import { ButtonLink } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Toolbar } from "@/components/ui/toolbar";
import { EmptyState } from "@/components/ui/empty-state";
import { unlessRefused } from "@/lib/api/client";
import { can, requireSession, type Session } from "@/lib/auth/session";
import { getStaff, listStaff } from "@/lib/data/staff";
import { ExportMenu } from "@/components/domain/transfer/export-menu";
import { TableSkeleton } from "../_components/section-skeleton";
import { removeStaffPasswordAction, setStaffStatusAction } from "./actions";
import { AddUserDialog } from "./_components/add-user-dialog";
import { ResetPasswordDialog } from "./_components/reset-password-dialog";
import { UserPanel } from "./_components/user-panel";
import { UserTable } from "./_components/user-table";

/**
 * Acme staff: who can sign in, and what each of them may do.
 *
 * Both exports the spec lists are here: the staff list, and the sign-in
 * history across everybody. The per-person history is on the user panel.
 */
export default function UsersPage({ searchParams }: PageProps<"/users">) {
  return (
    // Its own boundary: the switch check reads the session, and an uncached
    // read above one stops the route prerendering.
    <Suspense fallback={<TableSkeleton title="" rows={3} />}>
      <Gated searchParams={searchParams} />
    </Suspense>
  );
}

/**
 * The screen is Manage Users only. The sidebar no longer offers it to anyone
 * else, but a typed or bookmarked URL still arrives here, and the API's 403
 * would otherwise surface as the error page rather than a sentence.
 *
 * The list is read beside the session rather than after it, as it was before
 * the gate existed, so the gate costs no round trip. The API refuses the list
 * to exactly the people the gate turns away, so a refused list and a missing
 * switch are one answer, given once.
 */
async function Gated({
  searchParams,
}: {
  searchParams: PageProps<"/users">["searchParams"];
}) {
  const [session, staff] = await Promise.all([
    requireSession(),
    unlessRefused(listStaff()),
  ]);

  if (!can(session, "manageUsers") || staff === null) {
    return (
      <EmptyState
        title="You do not have access to Users."
        hint="Managing staff accounts needs the Manage Users switch. Ask an Administrator if you need it."
      />
    );
  }

  return (
    <div>
      <Toolbar className="justify-end">
        <div className="flex flex-wrap items-center gap-2">
          {/* The spec gives Users an export but no import: an account is
              created here, deliberately, one at a time. */}
          <ExportMenu
            kind="users"
            extra={[{ kind: "signIns", label: "Sign-in history" }]}
          />

          <ButtonLink href="/users?user=new" variant="primary">
            <PlusIcon size={15} />
            Add user
          </ButtonLink>
        </div>
      </Toolbar>

      <UserTable staff={staff} />

      <Suspense fallback={null}>
        <Overlays searchParams={searchParams} session={session} />
      </Suspense>
    </div>
  );
}

async function Overlays({
  searchParams,
  session,
}: {
  searchParams: PageProps<"/users">["searchParams"];
  session: Session;
}) {
  const params = await searchParams;
  const user = typeof params.user === "string" ? params.user : undefined;
  const confirm = typeof params.confirm === "string" ? params.confirm : undefined;
  const notice = typeof params.notice === "string" ? params.notice : undefined;

  if (user === "new") return <AddUserDialog />;
  if (!user) return null;

  if (confirm === "deactivate" || confirm === "activate") {
    const member = await getStaff(user);
    if (!member) return null;

    const deactivating = confirm === "deactivate";

    return (
      <ConfirmDialog
        title={deactivating ? "Deactivate this user?" : "Activate this user?"}
        body={
          deactivating
            ? `${member.name} will no longer be able to sign in. Their history and the orders they handled are kept.`
            : `${member.name} will be able to sign in again with an emailed code.`
        }
        confirmLabel={deactivating ? "Deactivate" : "Activate"}
        tone={deactivating ? "danger" : "primary"}
        returnHref={`/users?user=${user}`}
        action={setStaffStatusAction}
        hidden={{
          staffId: user,
          status: deactivating ? "inactive" : "active",
        }}
      />
    );
  }

  /**
   * The spec's "If set, an Administrator can Remove password (the person
   * then signs in with a code)." Confirmed because it changes how somebody
   * gets into their account, and they are not the one doing it.
   *
   * Only a colleague's, and only one that is set. A page left open or a
   * bookmark can still ask for anything else, and that lands on the panel,
   * where the password row shows what is true now.
   */
  if (confirm === "remove-password") {
    const member = await getStaff(user);

    if (member?.hasPassword && member.id !== session.id) {
      return (
        <ConfirmDialog
          title="Remove this password?"
          body={`${member.name} is signed out everywhere and will sign in with an emailed code instead. We will email them about the change, and they can set a new password themselves in My account.`}
          confirmLabel="Remove password"
          returnHref={`/users?user=${user}`}
          action={removeStaffPasswordAction}
          hidden={{ staffId: user }}
        />
      );
    }
  }

  /**
   * Acme's reset: an Administrator types the new password twice (decision log,
   * 26 Nov 2026). Offered whether or not one is set, never on your own, and
   * only to an Administrator. The API enforces all three; this only decides
   * whether a stale link opens the dialog or lands on the panel.
   */
  if (confirm === "reset-password" && MAY_MANAGE_PASSWORDS.has(session.role)) {
    const member = await getStaff(user);

    if (member && member.id !== session.id) {
      return <ResetPasswordDialog staffId={member.id} name={member.name} />;
    }
  }

  return <UserPanel staffId={user} session={session} notice={notice} />;
}
