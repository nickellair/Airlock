import { Suspense } from "react";
import { PlusIcon } from "@/components/icons";
import { ButtonLink } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Toolbar } from "@/components/ui/toolbar";
import { requireSession } from "@/lib/auth/session";
import { getStaff } from "@/lib/data/staff";
import { ExportMenu } from "@/components/domain/transfer/export-menu";
import { TableSkeleton } from "../_components/section-skeleton";
import { removeStaffPasswordAction, setStaffStatusAction } from "./actions";
import { AddUserDialog } from "./_components/add-user-dialog";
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
    <div>
      <Toolbar>
        <p className="max-w-lg text-[13px] text-muted">
          People who can sign in to the admin panel. Accounts are created here —
          nobody can sign themselves up.
        </p>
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

      <Suspense fallback={<TableSkeleton title="" rows={3} />}>
        <UserTable />
      </Suspense>

      <Suspense fallback={null}>
        <Overlays searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Overlays({
  searchParams,
}: {
  searchParams: PageProps<"/users">["searchParams"];
}) {
  const params = await searchParams;
  const user = typeof params.user === "string" ? params.user : undefined;
  const confirm = typeof params.confirm === "string" ? params.confirm : undefined;

  if (user === "new") return <AddUserDialog />;
  if (!user) return null;

  const session = await requireSession();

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
   */
  if (confirm === "remove-password") {
    const member = await getStaff(user);
    if (!member || !member.hasPassword) return null;

    return (
      <ConfirmDialog
        title="Remove this password?"
        body={`${member.name} will sign in with an emailed code instead, and we will email them about the change. They can set a new password themselves in My account.`}
        confirmLabel="Remove password"
        returnHref={`/users?user=${user}`}
        action={removeStaffPasswordAction}
        hidden={{ staffId: user }}
      />
    );
  }

  return <UserPanel staffId={user} session={session} />;
}
