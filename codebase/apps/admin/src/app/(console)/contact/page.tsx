import { Suspense } from "react";
import { Card } from "@/components/ui/card";
import { DateText } from "@/components/ui/date-text";
import { canEditAcmeContact, requireSession } from "@/lib/auth/session";
import { getAcmeContact } from "@/lib/data/contact";
import { ContactEditor } from "./_components/contact-editor";
import { ContactPreview } from "./_components/contact-preview";

export const metadata = { title: "Contact details, airlock Admin" };

/**
 * Acme's contact details, as the app's Contact Acme screen and the Acme Assistant
 * show them (decision log, 11 Dec 2026).
 *
 * Every staff member can open it, because the people answering Acme's phones
 * should know what clients have been told to call. Only an Administrator
 * gets the editor; everyone else sees the app's screen as it stands.
 */
export default function ContactPage() {
  return (
    // Its own boundary: the session and the details are uncached reads, and
    // one above a boundary stops the route prerendering.
    <Suspense
      fallback={
        <Card title="Contact details">
          <div className="h-64" />
        </Card>
      }
    >
      <ContactSection />
    </Suspense>
  );
}

async function ContactSection() {
  const [session, contact] = await Promise.all([requireSession(), getAcmeContact()]);
  const canEdit = canEditAcmeContact(session);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
        <p className="max-w-xl text-[13.5px] text-muted">
          What the app&apos;s Contact Acme screen and the Acme Assistant show Acme&apos;s clients. A
          change reaches the app the next time Contact Acme is opened.
        </p>
        {contact.updatedByName && contact.updatedAt && (
          <p className="text-xs text-muted">
            Last saved by {contact.updatedByName}, <DateText iso={contact.updatedAt} withTime />
          </p>
        )}
      </header>

      {canEdit ? (
        <ContactEditor saved={contact} />
      ) : (
        <div className="space-y-3">
          <ContactPreview contact={contact} />
          <p className="text-center text-xs text-muted">
            Only an Administrator can change these.
          </p>
        </div>
      )}
    </div>
  );
}
