import * as SecureStore from "expo-secure-store";
import { acmeContactSchema, type AcmeContact } from "@app/contracts";

const SAVED_CONTACT_KEY = "acme.contact.saved";

/**
 * The last contact details this phone received from the API.
 *
 * Contact Acme is where every "ask Acme" path in the app ends, including the
 * assistant's notice when the API is down. So the screen must never be empty
 * because the network is: it falls back to this copy, and to the details
 * built into the app when there is no copy yet.
 *
 * SecureStore because it is the only store already in the build, so this
 * ships over the air. The details are the same for every client and are not
 * secret, so signing out keeps them.
 */
export async function saveAcmeContact(contact: AcmeContact): Promise<void> {
  try {
    await SecureStore.setItemAsync(SAVED_CONTACT_KEY, JSON.stringify(contact));
  } catch {
    // A copy that fails to save only means the built-in details are used
    // offline. Not worth interrupting the screen that just loaded.
  }
}

export async function readSavedAcmeContact(): Promise<AcmeContact | null> {
  try {
    const raw = await SecureStore.getItemAsync(SAVED_CONTACT_KEY);
    if (!raw) return null;
    const parsed = acmeContactSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
