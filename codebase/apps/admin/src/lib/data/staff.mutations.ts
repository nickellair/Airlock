import { DEFAULT_PERMISSIONS, type Permission, type Role } from "@app/contracts";
import { api } from "@/lib/api/client";
import { asResult } from "@/lib/api/result";

/** Staff account writes. Accounts are deactivated, never deleted. */
export type StaffResult =
  | { ok: true; id: string }
  | {
      ok: false;
      reason:
        | "not-found"
        | "email-taken"
        | "cannot-deactivate-self"
        | "not-allowed"
        | "no-password";
    };

export async function addStaff(input: {
  name: string;
  email: string;
  role: Role;
}): Promise<StaffResult> {
  return asResult(api.post<{ id: string }>("/staff", input), {
    409: "email-taken",
  });
}

export async function updateStaff(
  staffId: string,
  input: {
    name: string;
    email: string;
    role: Role;
    permissions: Permission[];
  },
): Promise<StaffResult> {
  return asResult(
    api.patch<{ id: string }>(`/staff/${staffId}`, input),
    { 404: "not-found", 409: "email-taken" },
    staffId,
  );
}

/**
 * Activate or deactivate a staff member.
 *
 * Nobody may deactivate themselves. The API decides who "themselves" is from
 * the request rather than taking it as an argument, which is why this no
 * longer needs the acting staff id passed in.
 */
export async function setStaffStatus(
  staffId: string,
  status: "active" | "inactive",
): Promise<StaffResult> {
  return asResult(
    api.patch<{ id: string }>(`/staff/${staffId}/status`, { status }),
    { 404: "not-found", 409: "cannot-deactivate-self" },
    staffId,
  );
}

/**
 * Send the invitation again (spec §7, "Resend invitation").
 *
 * It carries nothing that signs anybody in — the email tells you which
 * address to use and the code flow does the rest — so sending it twice is
 * harmless.
 */
export async function resendInvitation(staffId: string): Promise<StaffResult> {
  return asResult(
    api.post<{ id: string }>(`/staff/${staffId}/invitation`),
    { 404: "not-found", 409: "not-found" },
    staffId,
  );
}

/**
 * Remove somebody's password, leaving the code as their way in.
 *
 * Administrator only, enforced by the API. It is also the only recovery path
 * for a forgotten password, since the spec gives us no reset flow.
 */
export async function removeStaffPassword(staffId: string): Promise<StaffResult> {
  return asResult(
    api.delete<{ id: string }>(`/staff/${staffId}/password`),
    { 404: "not-found", 403: "not-allowed", 409: "no-password" },
    staffId,
  );
}

/** Re-exported so existing callers keep one import site. */
export { DEFAULT_PERMISSIONS };
