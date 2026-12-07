"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  ALWAYS_EVERY_DIVISION,
  divisionSchema,
  permissionSchema,
  resetPasswordSchema,
  roleSchema,
} from "@app/contracts";
import { requireSession } from "@/lib/auth/session";
import {
  addStaff,
  removeStaffPassword,
  resendInvitation,
  resetStaffPassword,
  setStaffStatus,
  updateStaff,
} from "@/lib/data/staff.mutations";
import { actionError, actionSuccess, type ActionState } from "@/lib/forms";

const detailsSchema = z.object({
  staffId: z.string().min(1),
  name: z.string().trim().min(1, "Name is required"),
  email: z.string().trim().email("Enter a valid work email"),
  role: roleSchema,
});

const newStaffSchema = detailsSchema.omit({ staffId: true });

async function requireManageUsers() {
  const session = await requireSession();
  if (!session.permissions.includes("manageUsers")) {
    return null;
  }
  return session;
}

function fieldErrors(error: z.ZodError): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = String(issue.path.at(0) ?? "form");
    errors[key] = [...(errors[key] ?? []), issue.message];
  }
  return errors;
}

/** Save a staff member's details, role and permission switches. */
export async function saveStaffAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await requireManageUsers())) {
    return actionError("You do not have permission to manage users.");
  }

  const parsed = detailsSchema.safeParse({
    staffId: formData.get("staffId"),
    name: formData.get("name"),
    email: formData.get("email"),
    role: formData.get("role"),
  });

  if (!parsed.success) {
    return actionError("Check the highlighted fields.", fieldErrors(parsed.error));
  }

  // Several checkboxes share the name, so read all of them.
  const permissions = permissionSchema
    .array()
    .catch([])
    .parse(formData.getAll("permissions"));

  // Division access: the All divisions switch, or the named ones. Ignored
  // for an Administrator, who always has every division.
  const named = divisionSchema
    .array()
    .catch([])
    .parse(formData.getAll("divisions"));
  const divisions =
    ALWAYS_EVERY_DIVISION.has(parsed.data.role) || formData.get("allDivisions") === "on"
      ? null
      : named;

  if (divisions !== null && divisions.length === 0) {
    return actionError("Check the highlighted fields.", {
      divisions: ["Choose at least one division, or turn on All divisions."],
    });
  }

  const result = await updateStaff(parsed.data.staffId, {
    ...parsed.data,
    permissions,
    divisions,
  });

  if (!result.ok) {
    return actionError(
      result.reason === "email-taken"
        ? "Another user already has that email address."
        : "That user no longer exists.",
    );
  }

  revalidatePath("/users");
  return actionSuccess("Saved");
}

/** Invite a new staff member. No password is ever set here. */
export async function addStaffAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await requireManageUsers())) {
    return actionError("You do not have permission to manage users.");
  }

  const parsed = newStaffSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    role: formData.get("role"),
  });

  if (!parsed.success) {
    return actionError("Check the highlighted fields.", fieldErrors(parsed.error));
  }

  const result = await addStaff(parsed.data);

  if (!result.ok) {
    return actionError("Another user already has that email address.");
  }

  revalidatePath("/users");
  redirect(`/users?user=${result.id}`);
}

/**
 * Activate or deactivate. Deactivation is confirmed in the UI first, and the
 * API re-checks the self-deactivation rule against whoever the request is
 * acting as, so a stale page cannot get past it.
 */
export async function setStaffStatusAction(formData: FormData): Promise<void> {
  const session = await requireManageUsers();
  if (!session) return;

  const staffId = String(formData.get("staffId") ?? "");
  const status = formData.get("status") === "inactive" ? "inactive" : "active";

  await setStaffStatus(staffId, status);

  revalidatePath("/users");
  redirect(`/users?user=${staffId}`);
}

/**
 * "Resend invitation" (spec §7).
 *
 * The API carries no throttle on this one, deliberately: the invitation is
 * not a credential and Acme genuinely does need to send it again when it has
 * been filed in a spam folder.
 */
export async function resendInvitationAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await requireManageUsers())) {
    return actionError("You do not have permission to manage users.");
  }

  const staffId = String(formData.get("staffId") ?? "");
  const result = await resendInvitation(staffId);

  if (!result.ok) {
    return actionError(
      result.reason === "not-found"
        ? "That account no longer exists, or is deactivated."
        : "We could not send the invitation just now.",
    );
  }

  revalidatePath("/users");

  return actionSuccess("Invitation sent");
}

/**
 * An Administrator removes somebody's password.
 *
 * A redirect-style action for the confirm dialog, which posts a plain form,
 * so the outcome travels in the URL: when nothing was removed, the panel is
 * reopened with a notice saying why, above a password row that now shows
 * what is true. Every such case is a page that was already out of date when
 * the button was pressed.
 *
 * Whose password it is, this decides itself, because the API answers 409 for
 * "your own" and for "there is none" alike. The role check stays the API's.
 */
export async function removeStaffPasswordAction(
  formData: FormData,
): Promise<void> {
  const session = await requireManageUsers();
  const staffId = String(formData.get("staffId") ?? "");

  let notice: string | undefined;
  if (!session) {
    notice = "not-allowed";
  } else if (staffId === session.id) {
    notice = "own-password";
  } else {
    const result = await removeStaffPassword(staffId);
    if (!result.ok) notice = result.reason;
  }

  revalidatePath("/users");
  redirect(
    notice ? `/users?user=${staffId}&notice=${notice}` : `/users?user=${staffId}`,
  );
}

const RESET_REFUSED = {
  "own-password": "Change your own password from My account.",
  "not-allowed": "Only an Administrator with Manage Users can reset a password.",
  "not-found": "That user no longer exists.",
  "invalid-password": "Check the highlighted fields.",
} as const;

function resetRefusal(reason: string): string {
  return reason in RESET_REFUSED
    ? RESET_REFUSED[reason as keyof typeof RESET_REFUSED]
    : "That did not work. Try again.";
}

/**
 * An Administrator resets somebody's password to one they typed twice.
 *
 * A form in a dialog rather than a confirm, so it answers through
 * `useActionState` and errors land under the field they belong to. On
 * success the panel reopens with a notice, as removal does.
 */
export async function resetStaffPasswordAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireManageUsers();
  if (!session) return actionError(RESET_REFUSED["not-allowed"]);

  const staffId = String(formData.get("staffId") ?? "");
  if (staffId === session.id) return actionError(RESET_REFUSED["own-password"]);

  const parsed = resetPasswordSchema.safeParse({
    password: formData.get("password"),
    confirm: formData.get("confirm"),
  });
  if (!parsed.success) {
    return actionError("Check the highlighted fields.", fieldErrors(parsed.error));
  }

  const result = await resetStaffPassword(staffId, parsed.data);
  if (!result.ok) {
    return actionError(resetRefusal(result.reason));
  }

  revalidatePath("/users");
  redirect(`/users?user=${staffId}&notice=password-reset`);
}
