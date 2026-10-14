"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { clientCodeSchema } from "@app/contracts";
import { requireSession } from "@/lib/auth/session";
import { addClient } from "@/lib/data/clients.mutations";
import { actionError, type ActionState } from "@/lib/forms";

const addressSchema = z.object({
  label: z.string().trim().min(1, "Label is required"),
  line: z.string().trim().min(1, "Address line is required"),
  area: z.string().trim().default(""),
  siteContact: z.string().trim().default(""),
  phone: z.string().trim().default(""),
});

const onboardSchema = z.object({
  name: z.string().trim().min(1, "Company name is required"),
  code: clientCodeSchema,
  contactName: z.string().trim().default(""),
  email: z.string().trim().email("Enter a valid email address"),
  phone: z.string().trim().default(""),
  paymentTerms: z.string().trim().default(""),
  accountManagerId: z.string().trim().optional(),
  addresses: z.array(addressSchema).min(1, "Add at least one delivery address"),
});

/**
 * Create a client from the onboarding wizard.
 *
 * The wizard collects everything client-side and posts once, so this is a
 * single validation pass. A partially created client is never written.
 */
export async function onboardClientAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  if (!session.permissions.includes("manageClients")) {
    return actionError("You do not have permission to manage clients.");
  }

  const raw = formData.get("payload");
  if (typeof raw !== "string") {
    return actionError("Something went wrong. Reload and try again.");
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(raw);
  } catch {
    return actionError("Something went wrong. Reload and try again.");
  }

  const parsed = onboardSchema.safeParse(parsedJson);
  if (!parsed.success) {
    const errors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path.at(0) ?? "form");
      errors[key] = [...(errors[key] ?? []), issue.message];
    }
    return actionError("Check the highlighted fields.", errors);
  }

  const result = await addClient(parsed.data);

  if (!result.ok) {
    return actionError(
      result.reason === "code-taken"
        ? "Another client already uses that client code."
        : "Another client already uses that email address.",
    );
  }

  revalidatePath("/clients");
  revalidatePath("/", "layout");
  redirect(`/clients/${result.id}`);
}
