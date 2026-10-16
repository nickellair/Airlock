import { DEFAULT_PERMISSIONS, type Permission, type Role } from "@app/contracts";
import { api } from "@/lib/api/client";
import { asResult } from "@/lib/api/result";

/** Staff account writes. Accounts are deactivated, never deleted. */
export type StaffResult =
  | { ok: true; id: string }
  | { ok: false; reason: "not-found" | "email-taken" | "cannot-deactivate-self" };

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

/** Re-exported so existing callers keep one import site. */
export { DEFAULT_PERMISSIONS };
