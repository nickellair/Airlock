import {
  REFERENCE_NUMBER_KEYS,
  hasReached,
  nextStep,
  orderTotals,
  statusLabel,
  statusSetBy,
} from "@app/contracts";
import { nameAddress } from "@/lib/domain/address";
import { revisableLines } from "@/lib/domain/revisable-lines";
import { StatusPill } from "@/components/domain/orders/status-pill";
import { CopyIcon } from "@/components/icons";
import { ButtonLink } from "@/components/ui/button";
import { Eyebrow } from "@/components/ui/eyebrow";
import { DateText } from "@/components/ui/date-text";
import { Money } from "@/components/ui/money";
import { Drawer } from "@/components/ui/overlay";
import { Thumb } from "@/components/ui/thumb";
import { can } from "@/lib/auth/session";
import type { Session } from "@/lib/auth/session";
import { getOrder, type OrderQuery } from "@/lib/data";
import { getProduct } from "@/lib/data/products";
import { VAT_RATE } from "@app/contracts";
import { NextStepForm } from "./next-step-form";
import { OrderIdentity } from "./order-identity";
import { ordersHref } from "./order-urls";
import { ReferenceNumberRow } from "./reference-number-row";

/**
 * The order panel, in the six parts the spec lists: header, next step,
 * reference numbers, delivery address, items, history.
 *
 * Rendered on the server inside a client Drawer shell, so the items and
 * totals cost no client JavaScript.
 */
function Section({
  title,
  action,
  children,
}: {
  title: string;
  /**
   * One small control on the header's right, for something that acts on the
   * whole section rather than on a line in it. Items uses it for Copy for
   * ERP. One, because a header is a label; two controls would make it a bar.
   */
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="border-t border-border px-5 py-4 first:border-t-0">
      {action ? (
        <div className="flex items-center justify-between gap-3">
          <Eyebrow as="h3">{title}</Eyebrow>
          {action}
        </div>
      ) : (
        <Eyebrow as="h3">{title}</Eyebrow>
      )}
      <div className="mt-2.5">{children}</div>
    </section>
  );
}

export async function OrderPanel({
  reference,
  query,
  session,
}: {
  reference: string;
  query: OrderQuery;
  session: Session;
}) {
  const order = await getOrder(reference);

  if (!order) {
    return (
      <Drawer title="Order not found" returnHref={ordersHref(query)}>
        <p className="text-sm text-muted">
          {reference} does not exist. It may have been removed.
        </p>
      </Drawer>
    );
  }

  const address = nameAddress(order.address);
  const totals = orderTotals(order.lines);
  // Each line froze its own photo when the order was placed. The product is
  // read only for a line from before that, and a refusal is just no photo:
  // the read needs Manage Products and, since 7 Dec 2026, access to the
  // product's division, and neither is needed to work an order.
  const photos = await Promise.all(
    order.lines.map(async (line) =>
      line.imageUrl ?? (await getProduct(line.productId))?.imageUrl,
    ),
  );
  const canUpdate = can(session, "updateOrderStatus");

  /**
   * Which of Acme's numbers to list: those the order has reached, plus the one
   * the next step is about to ask for, so staff can see what comes next. A
   * number two steps away is left out; a Placed order listing an empty
   * invoice number would be noise.
   *
   * An empty row says which of two things it is. A number still to come
   * names the status that brings it ("Added when delivered"), so the gap
   * reads as expected. A number the order has passed without one (an order
   * delivered before invoice numbers existed) reads "Not recorded", beside
   * the Add button that fills it.
   */
  const upcoming = nextStep(order.status)?.asks ?? [];
  const referenceRows = REFERENCE_NUMBER_KEYS.flatMap((key) => {
    const setAt = statusSetBy(key);
    const reached = setAt !== null && hasReached(order.status, setAt);
    if (!reached && !order[key] && !upcoming.includes(key)) return [];
    return [
      {
        key,
        value: order[key],
        emptyText:
          reached || setAt === null
            ? "Not recorded"
            : `Added when ${statusLabel(setAt).toLowerCase()}`,
        canEdit: canUpdate && (reached || Boolean(order[key])),
      },
    ];
  });

  return (
    <Drawer
      title={order.reference}
      subtitle={
        <OrderIdentity
          clientCode={order.clientCode}
          address={order.address}
          placedAt={order.placedAt}
        />
      }
      returnHref={ordersHref(query)}
      className="p-0"
    >
      <div className="-mx-5 -my-4">
        <Section title="Status">
          <div className="mb-3">
            <StatusPill status={order.status} />
          </div>
          <NextStepForm
            reference={order.reference}
            status={order.status}
            canUpdate={canUpdate}
            lines={revisableLines(order)}
          />
        </Section>

        <Section title="Reference numbers">
          <dl className="space-y-1.5 text-[13px]">
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Order</dt>
              <dd className="font-semibold text-ink">{order.reference}</dd>
            </div>
            {referenceRows.map((row) => (
              <ReferenceNumberRow
                key={row.key}
                reference={order.reference}
                field={row.key}
                value={row.value}
                emptyText={row.emptyText}
                canEdit={row.canEdit}
              />
            ))}
          </dl>
        </Section>

        <Section title="Delivery address">
          <p className="text-[13px] font-semibold text-ink">
            {address.heading}
            {address.headingIsCode && (
              <span className="ml-1.5 text-xs font-normal text-muted">
                ship-to code
              </span>
            )}
          </p>
          {address.code && <p className="text-xs text-muted">Code {address.code}</p>}
          <p className="mt-0.5 text-[13px] text-muted">{order.address.line}</p>
          {order.address.area && (
            <p className="text-[13px] text-muted">{order.address.area}</p>
          )}
          {order.address.siteContact && (
            <p className="mt-1.5 text-xs text-muted">
              {order.address.siteContact}
              {order.address.phone ? ` · ${order.address.phone}` : ""}
            </p>
          )}
        </Section>

        <Section
          title={`Items (${order.lines.length})`}
          action={
            /*
              Acme retypes these lines into their ERP (decision log, 27 Nov 2026
              D6). A ghost link rather than a button with weight: the gold
              button above is the one action on this panel, and this is a
              convenience beside a list. The -my-1 keeps the header's height
              what it was without the control.
            */
            <ButtonLink
              href={ordersHref(query, { order: order.reference, copy: true })}
              variant="ghost"
              size="sm"
              className="-my-1 -mr-2"
            >
              <CopyIcon size={13} />
              Copy Order Details
            </ButtonLink>
          }
        >
          <ul className="space-y-3">
            {order.lines.map((line, index) => (
              <li key={line.productId} className="flex items-start gap-3">
                <Thumb src={photos[index]} name={line.name} size={38} />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold leading-snug text-ink">
                    {line.name}
                  </p>
                  {/* Code first, which is the order the wiki lists an item
                      in: photo, name, code, qty x price. It also left-aligns
                      the codes down the list, so a column of them can be
                      scanned without reading each line. */}
                  <p className="mt-0.5 text-xs text-muted">
                    {line.code ? `${line.code} · ` : ""}
                    {line.quantity} × <Money fils={line.unitPriceFils} />
                    {line.packing ? ` · ${line.packing}` : ""}
                  </p>
                </div>
                <Money
                  fils={line.quantity * line.unitPriceFils}
                  className="text-[13px] font-semibold"
                />
              </li>
            ))}
          </ul>

          <dl className="mt-4 space-y-1.5 border-t border-border pt-3 text-[13px]">
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Subtotal</dt>
              <dd>
                <Money fils={totals.subtotalFils} />
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">VAT ({Math.round(VAT_RATE * 100)}%)</dt>
              <dd>
                <Money fils={totals.vatFils} />
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-t border-dashed border-border pt-2 text-[15px] font-bold">
              {/* Always "estimated": Acme's invoice is the final bill. */}
              <dt>Estimated total</dt>
              <dd>
                <Money fils={totals.totalFils} />
              </dd>
            </div>
          </dl>
        </Section>

        <Section title="History">
          <ol className="space-y-2.5">
            {order.history.map((event) => (
              <li key={`${event.action}-${event.at}`} className="text-[13px]">
                <span className="font-semibold text-ink">{event.action}</span>
                <span className="text-muted">
                  {" "}
                  by {event.by} · <DateText iso={event.at} withTime />
                </span>

                {/*
                  The before and after, which is what "every change, who made
                  it and when" has always promised and until now could not
                  deliver: `action` is one line of prose with no room for it.
                */}
                {event.revision && (
                  <ul className="mt-1.5 space-y-1 border-l border-border pl-3 text-xs text-muted">
                    {event.revision.lines.map((line) => (
                      <li key={line.code}>
                        <span className="text-ink">{line.name}</span>
                        {line.change === "withdrawn"
                          ? ` withdrawn, was ${line.quantityBefore} ${line.unit}`
                          : ` was ${line.quantityBefore}, now ${line.quantityAfter} ${line.unit}`}
                      </li>
                    ))}
                    <li>
                      Estimated total <Money fils={event.revision.totalFilsBefore} /> to{" "}
                      <Money fils={event.revision.totalFilsAfter} />
                    </li>
                  </ul>
                )}
              </li>
            ))}
          </ol>
        </Section>
      </div>
    </Drawer>
  );
}
