"use server";

import { revalidatePath } from "next/cache";
import { acmeContactInputSchema } from "@app/contracts";
import { canEditAcmeContact, requireSession } from "@/lib/auth/session";
import { saveAcmeContact } from "@/lib/data/contact.mutations";
import { actionError, actionSuccess, type ActionState } from "@/lib/forms";

/**
 * Save Acme's contact details (decision log, 11 Dec 2026). Administrator only,
 * checked here as well as hidden in the UI, and again by the API.
 *
 * The editor posts the whole draft as one JSON field, because the list is
 * reordered and edited as a whole and the API replaces it as a whole. Each
 * problem comes back keyed by its path, such as `points.1.value`, so the
 * editor can show it under the field that caused it.
 */
export async function saveContactAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  if (!canEditAcmeContact(session)) {
    return actionError("Only an Administrator can change Acme's contact details.");
  }

  let draft: unknown;
  try {
    draft = JSON.parse(String(formData.get("contact") ?? ""));
  } catch {
    return actionError("The form could not be read. Reload the page and try again.");
  }

  const parsed = acmeContactInputSchema.safeParse(draft);
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".") || "form";
      (fieldErrors[key] ??= []).push(issue.message);
    }
    const count = Object.keys(fieldErrors).length;
    return actionError(
      count === 1 ? "Check the highlighted field." : "Check the highlighted fields.",
      fieldErrors,
    );
  }

  const result = await saveAcmeContact(parsed.data);
  if (!result.ok) {
    return actionError(
      result.reason === "forbidden"
        ? "Only an Administrator can change Acme's contact details."
        : "The details were not saved. Check each number is in international format.",
    );
  }

  revalidatePath("/contact");
  return actionSuccess("Saved. Clients see the change the next time they open Contact Acme.");
}
