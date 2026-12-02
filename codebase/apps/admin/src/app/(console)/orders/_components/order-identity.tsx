import { nameAddress } from "@/lib/domain/address";
import { DateText } from "@/components/ui/date-text";

/**
 * Who an order is for and where it goes, under its reference in the order
 * panel and the next-step dialog.
 *
 * This used to be one line, "C-GLC-E-0037 · GCE0037-01 · 18 Nov 2026": three
 * values of the same weight with nothing to say which was which, two of them
 * codes that look alike. Staff read the client code as the address and the
 * other way round. Each value now has its name beside it, one per line, with
 * the names in a shared column so the values line up and can be scanned down.
 *
 * The address lines use Acme's own words. An address whose label is its code
 * (every address imported from Acme's ship-to list) shows one line, "Ship-to
 * code". One an Administrator has labelled shows "Address" with the label,
 * then its ship-to code beneath, the same order the order book uses.
 */
export function OrderIdentity({
  reference,
  clientCode,
  address,
  placedAt,
}: {
  /** Given only where the title is not already the reference, as in a dialog. */
  reference?: string;
  clientCode?: string;
  address: { label: string; code?: string };
  placedAt: string;
}) {
  const naming = nameAddress(address);

  return (
    <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
      {reference && <Row term="Order">{reference}</Row>}
      {clientCode && <Row term="Client">{clientCode}</Row>}
      {naming.headingIsCode ? (
        <Row term="Ship-to code">{naming.heading}</Row>
      ) : (
        <>
          <Row term="Address">{naming.heading}</Row>
          {naming.code && <Row term="Ship-to code">{naming.code}</Row>}
        </>
      )}
      <Row term="Placed" quiet>
        <DateText iso={placedAt} />
      </Row>
    </dl>
  );
}

function Row({
  term,
  quiet = false,
  children,
}: {
  term: string;
  /** For a value that is not a code to look for, so it stays out of the way. */
  quiet?: boolean;
  children: React.ReactNode;
}) {
  return (
    <>
      <dt className="text-muted">{term}</dt>
      <dd className={quiet ? "text-muted" : "font-semibold text-ink"}>{children}</dd>
    </>
  );
}
