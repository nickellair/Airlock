import type { Staff } from "@app/contracts";
import { api, maybe } from "@/lib/api/client";
import type { StaffRow } from "./view-models";

/** Acme's own staff accounts. */
export async function listStaff(): Promise<StaffRow[]> {
  return api.get("/staff");
}

export async function getStaff(staffId: string): Promise<Staff | null> {
  return maybe(api.get<Staff>(`/staff/${staffId}`));
}

/**
 * Who this request is acting as.
 *
 * The API answers from its own development stand-in for authentication today,
 * and from a verified session once that exists. Either way the admin asks
 * rather than deciding.
 */
export async function getActingStaff(): Promise<Staff | null> {
  return maybe(api.get<Staff>("/staff/me"));
}
