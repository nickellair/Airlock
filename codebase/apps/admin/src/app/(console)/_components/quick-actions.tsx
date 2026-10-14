import { OrdersIcon, PlusIcon } from "@/components/icons";
import { Card } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { countAwaitingAcknowledgement } from "@/lib/data";

/**
 * The three shortcuts the spec puts on the dashboard.
 *
 * "Acknowledge orders" is a link into the order book pre-filtered to Placed —
 * which works because filters live in the URL.
 *
 * Only one gold button per screen, per the look-and-feel rules: it goes to
 * whichever action is actually waiting on someone.
 */
export async function QuickActions() {
  const awaiting = await countAwaitingAcknowledgement();

  return (
    <Card title="Quick actions">
      <div className="flex flex-col gap-2 p-5">
        <ButtonLink
          href="/orders?status=placed"
          variant={awaiting > 0 ? "gold" : "secondary"}
        >
          <OrdersIcon size={15} />
          {awaiting > 0
            ? `Acknowledge ${awaiting} ${awaiting === 1 ? "order" : "orders"}`
            : "Nothing waiting"}
        </ButtonLink>

        <ButtonLink href="/clients/new" variant="secondary">
          <PlusIcon size={15} />
          Onboard client
        </ButtonLink>

        <ButtonLink href="/products?new=1" variant="secondary">
          <PlusIcon size={15} />
          Add product
        </ButtonLink>
      </div>
    </Card>
  );
}
