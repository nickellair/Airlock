import type { AcmeContact } from "@app/contracts";
import { api } from "@/lib/api/client";

/**
 * Acme's contact details, as the app's Contact Acme screen and the assistant
 * show them. Any staff member may read them.
 */
export async function getAcmeContact(): Promise<AcmeContact> {
  return api.get("/contact");
}
