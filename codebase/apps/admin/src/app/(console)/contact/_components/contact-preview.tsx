import type { ContactPointKind } from "@app/contracts";
import {
  ClockIcon,
  MailIcon,
  MapPinIcon,
  PhoneIcon,
  WhatsAppIcon,
} from "@/components/icons";
import { cn } from "@/lib/utils/cn";

const KIND_ICON: Record<ContactPointKind, typeof PhoneIcon> = {
  phone: PhoneIcon,
  whatsapp: WhatsAppIcon,
  email: MailIcon,
};

export interface PreviewContact {
  heading: string;
  subheading: string;
  points: { kind: ContactPointKind; label: string; value: string }[];
  hours: string;
  office: string;
}

/**
 * The app's Contact Acme screen, drawn from the details being edited.
 *
 * It answers the one question the form cannot: what will a client see? So
 * it follows the app's own layout (green header, the green panel with the
 * heading, then one row per way to reach Acme, then hours and office) and its
 * light colours whatever theme the panel is in, because the app has one look.
 * Blank fields show as the app would show them: not at all.
 *
 * Decorative beside the editor, where the form is the accessible source of
 * truth; the only content on the read-only page, where it is not.
 */
export function ContactPreview({
  contact,
  decorative = false,
  className,
}: {
  contact: PreviewContact;
  decorative?: boolean;
  className?: string;
}) {
  const rows = [
    ...contact.points
      .filter((point) => point.label.trim() || point.value.trim())
      .map((point) => ({
        key: `${point.kind}-${point.label}-${point.value}`,
        Icon: KIND_ICON[point.kind],
        label: point.label.trim(),
        value: point.value.trim(),
      })),
    ...(contact.hours.trim()
      ? [{ key: "hours", Icon: ClockIcon, label: "Working hours", value: contact.hours.trim() }]
      : []),
    ...(contact.office.trim()
      ? [{ key: "office", Icon: MapPinIcon, label: "Office", value: contact.office.trim() }]
      : []),
  ];

  return (
    <figure
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : "Contact Acme, as the app shows it"}
      className={cn(
        "mx-auto w-full max-w-[320px] overflow-hidden rounded-sheet border border-border",
        "bg-[var(--acme-cream)] text-[var(--acme-ink)] shadow-sm",
        className,
      )}
    >
      <div className="bg-[var(--acme-green)] px-5 pb-4 pt-5">
        <p className="text-[11px] font-semibold text-[var(--acme-gold-soft)]">Profile</p>
        <p className="mt-1 font-serif text-[20px] font-bold text-[var(--acme-white)]">
          Contact Acme
        </p>
      </div>

      <div className="space-y-3 p-4">
        <div className="rounded-card bg-gradient-to-br from-[var(--acme-green)] to-[var(--acme-green-2)] px-4 py-3.5">
          <p className="font-serif text-[15px] font-bold text-[var(--acme-white)]">
            {contact.heading.trim() || "Heading"}
          </p>
          {contact.subheading.trim() && (
            <p className="mt-0.5 text-[11px] text-[var(--acme-gold-soft)]">
              {contact.subheading.trim()}
            </p>
          )}
        </div>

        {rows.length > 0 ? (
          <ul className="overflow-hidden rounded-card bg-[var(--acme-white)]">
            {rows.map((row, index) => (
              <li
                key={`${row.key}-${index}`}
                className={cn(
                  "flex items-center gap-3 px-3.5 py-3",
                  index > 0 && "border-t border-[var(--acme-warm-grey)]",
                )}
              >
                <span className="flex size-8 flex-none items-center justify-center rounded-icon bg-[var(--acme-warm-grey)] text-[var(--acme-green)]">
                  <row.Icon size={15} />
                </span>
                <span className="min-w-0">
                  <span className="block text-[10.5px] opacity-60">
                    {row.label || "Label"}
                  </span>
                  <span className="block truncate text-[12.5px] font-semibold">
                    {row.value || "Number or address"}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-card bg-[var(--acme-white)] px-4 py-6 text-center text-[12px] opacity-70">
            Acme hasn&apos;t added any ways to reach it yet.
          </p>
        )}
      </div>
    </figure>
  );
}
