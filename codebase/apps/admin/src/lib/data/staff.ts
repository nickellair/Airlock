import type { SignInRecord, Staff } from "@app/contracts";
import { api, maybe } from "@/lib/api/client";
import type { StaffRow } from "./view-models";

/** Acme's own staff accounts. */
export async function listStaff(): Promise<StaffRow[]> {
  return api.get("/staff");
}

/**
 * Every division in the catalogue, for the division access switches. Not
 * the products list's own division tabs, which only show the divisions the
 * person looking may open.
 */
export async function listStaffDivisions(): Promise<string[]> {
  return api.get("/staff/divisions");
}

export async function getStaff(staffId: string): Promise<Staff | null> {
  return maybe(api.get<Staff>(`/staff/${staffId}`));
}

/**
 * Who this request is acting as.
 *
 * Answered by the API from the verified session, so the admin asks rather
 * than deciding. See lib/auth/session.ts, which prefers `/auth/me` because
 * it also answers for a client.
 */
export async function getActingStaff(): Promise<Staff | null> {
  return maybe(api.get<Staff>("/staff/me"));
}

/**
 * One person's sign-in history: the spec's Users → Sign-in history.
 *
 * Behind Manage Users at the API, which is why this is only called from the
 * user panel and not from anywhere a colleague's whereabouts would be
 * incidental.
 */
export async function listStaffSignIns(staffId: string): Promise<SignInRecord[]> {
  return api.get<SignInRecord[]>(`/staff/${staffId}/sign-ins`);
}
