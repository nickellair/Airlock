import { Alert, Linking } from "react-native";
import { CONTACT_POINT_KIND_LABELS, contactHref, type ContactPoint } from "@app/contracts";

/** What a contact point does when tapped, in words, for its accessibility label. */
export function contactAction(point: ContactPoint): string {
  switch (point.kind) {
    case "whatsapp":
      return `Chat on WhatsApp with ${point.label}`;
    case "phone":
      return `Call ${point.label}`;
    case "email":
      return `Email ${point.label}`;
  }
}

/**
 * Hand a contact point to the phone: the dialler, a WhatsApp chat or a new
 * email (decision log, 11 Dec 2026). The WhatsApp link is wa.me, which opens
 * the app when it is installed and WhatsApp's own page when it is not.
 *
 * When nothing can open the link (an emulator with no dialler, a phone with
 * no mail app) the client is told which, rather than the tap doing nothing.
 */
export async function openContact(point: ContactPoint): Promise<void> {
  try {
    await Linking.openURL(contactHref(point));
  } catch {
    const kind = CONTACT_POINT_KIND_LABELS[point.kind];
    Alert.alert(
      `Couldn't open ${kind}`,
      point.kind === "email"
        ? `Write to ${point.value} from your email app.`
        : `Try ${point.value} from your phone's ${kind === "WhatsApp" ? "WhatsApp" : "dialler"}.`,
    );
  }
}
