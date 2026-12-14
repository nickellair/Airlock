import type { AcmeContact, AcmeContactSave } from "@app/contracts";
import { ApiError, api } from "@/lib/api/client";

export type ContactResult = { ok: true } | { ok: false; reason: "forbidden" | "invalid" };

/**
 * Replace Acme's contact details as one list. Administrator only; the API
 * checks too. A 400 here means the API disagreed with a check the action had
 * already passed, which is reported rather than rendered as the error page.
 */
export async function saveAcmeContact(input: AcmeContactSave): Promise<ContactResult> {
  try {
    await api.put<AcmeContact>("/contact", input);
    return { ok: true };
  } catch (error) {
    if (error instanceof ApiError && error.status === 403) return { ok: false, reason: "forbidden" };
    if (error instanceof ApiError && error.status === 400) return { ok: false, reason: "invalid" };
    throw error;
  }
}
