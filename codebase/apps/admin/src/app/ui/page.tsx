import {
  BoxIcon,
  OrdersIcon,
  ShieldIcon,
  UsersIcon,
} from "@/components/icons";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ChipLink } from "@/components/ui/chip";
import { DataTable, type Column } from "@/components/ui/data-table";
import { DateText } from "@/components/ui/date-text";
import { EmptyState } from "@/components/ui/empty-state";
import { Eyebrow } from "@/components/ui/eyebrow";
import { Kbd } from "@/components/ui/kbd";
import { KpiCard } from "@/components/ui/kpi-card";
import { Money } from "@/components/ui/money";
import { Pagination } from "@/components/ui/pagination";
import { Stepper } from "@/components/ui/stepper";
import { Tabs } from "@/components/ui/tabs";
import { Thumb } from "@/components/ui/thumb";
import { DivisionBadge } from "@/components/domain/products/division-badge";
import { StatusPill } from "@/components/domain/orders/status-pill";
import { ORDER_STATUS_FLOW } from "@/lib/domain/order-status";

/**
 * A reference page for the design system, not part of the product.
 *
 * It exists so a styling change can be reviewed in one place instead of by
 * clicking through seven screens, and so every variant stays exercised.
 */
export const metadata = { title: "UI reference — airlock Admin" };

type Row = { id: string; name: string; priceFils: number; placedAt: string };

const ROWS: Row[] = [
  { id: "1", name: "Chicken Breast Boneless", priceFils: 17200, placedAt: "2026-06-16T09:12:00.000Z" },
  { id: "2", name: "Arborio Risotto Rice 1kg", priceFils: 4250, placedAt: "2026-06-17T11:40:00.000Z" },
];

const COLUMNS: Column<Row>[] = [
  { key: "name", header: "Product", cell: (row) => row.name },
  { key: "price", header: "Price", align: "right", cell: (row) => <Money fils={row.priceFils} locked /> },
  { key: "date", header: "Placed", align: "right", cell: (row) => <DateText iso={row.placedAt} /> },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <Eyebrow as="h2">{title}</Eyebrow>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export default function UiReferencePage() {
  return (
    <main id="main" className="mx-auto max-w-4xl px-6 py-14">
      <h1 className="font-display text-3xl font-bold text-ink">UI reference</h1>
      <p className="mt-1 text-sm text-muted">
        Every primitive, every variant. Not a product screen.
      </p>

      <Section title="Buttons">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="gold">Place order</Button>
          <Button variant="primary">Save changes</Button>
          <Button variant="secondary">Cancel</Button>
          <Button variant="ghost">Dismiss</Button>
          <Button variant="danger">Remove</Button>
          <Button variant="secondary" size="sm">Small</Button>
          <Button variant="primary" disabled>Disabled</Button>
        </div>
      </Section>

      <Section title="Status pills (all four, correct wording)">
        <div className="flex flex-wrap gap-2">
          {ORDER_STATUS_FLOW.map((step) => (
            <StatusPill key={step.id} status={step.id} />
          ))}
        </div>
      </Section>

      <Section title="Badges">
        <div className="flex flex-wrap gap-2">
          <Badge tone="neutral">Base</Badge>
          <Badge tone="green">Active</Badge>
          <Badge tone="done">Delivered</Badge>
          <Badge tone="gold">Custom</Badge>
          <Badge tone="violet">Administrator</Badge>
          <Badge tone="info">Operations</Badge>
          <Badge tone="warn">Scheduled</Badge>
          <Badge tone="danger">Inactive</Badge>
        </div>
      </Section>

      <Section title="Division badges (colour per division)">
        <div className="flex flex-wrap gap-2">
          <DivisionBadge division="Acme Frozen" />
          <DivisionBadge division="Acme Gourmet" />
          <DivisionBadge division="Acme Pantry" />
        </div>
      </Section>

      <Section title="KPI cards (tone names what is counted)">
        <div className="grid gap-4 sm:grid-cols-4">
          <KpiCard label="Orders today" value={12} icon={OrdersIcon} tone="info" />
          <KpiCard label="Waiting for acknowledgement" value={3} icon={ShieldIcon} tone="warn" href="/ui" hint="Opens filtered orders" />
          <KpiCard label="Active clients" value={2} icon={UsersIcon} tone="ok" />
          <KpiCard label="Total products" value={223} icon={BoxIcon} tone="gold" />
        </div>
      </Section>

      <Section title="Filter chips">
        <div className="flex flex-wrap gap-2">
          <ChipLink href="/ui" active count={14}>All</ChipLink>
          <ChipLink href="/ui" active={false} count={3}>Placed</ChipLink>
          <ChipLink href="/ui" active={false} count={8}>Delivered</ChipLink>
        </div>
      </Section>

      <Section title="Tabs">
        <Card>
          <Tabs
            label="Example sections"
            items={[
              { href: "/ui", label: "Details", active: true },
              { href: "/ui#a", label: "Addresses", count: 7, active: false },
              {
                href: "/ui#p",
                label: "Approved products",
                count: 195,
                active: false,
              },
            ]}
          />
          <p className="px-5 py-6 text-sm text-muted">Tab panel content.</p>
        </Card>
      </Section>

      <Section title="Table, money, dates, pagination">
        <Card title="Products" action={<Button size="sm">Export</Button>}>
          <DataTable
            caption="Example products"
            columns={COLUMNS}
            rows={ROWS}
            getRowKey={(row) => row.id}
            rowHref={() => "/ui"}
            empty={{ title: "No products match these filters." }}
          />
          <Pagination page={2} pageSize={50} total={231} hrefForPage={() => "/ui"} />
        </Card>
      </Section>

      <Section title="Empty state">
        <Card>
          <EmptyState
            title="No orders match these filters."
            hint="Try clearing the status filter or widening the date range."
            action={<Button size="sm">Clear filters</Button>}
          />
        </Card>
      </Section>

      <Section title="Stepper">
        <Card padded>
          <Stepper steps={["Business", "Account", "Delivery", "Review"]} current={2} />
        </Card>
      </Section>

      <Section title="Avatar, thumb, keyboard hint">
        <div className="flex items-center gap-4">
          <Avatar name="Copper Pot Kitchen" />
          <Avatar name="Sam Carter" size="sm" />
          <Thumb name="No photo yet" size={48} />
          <span className="text-sm text-muted">
            Search <Kbd>⌘K</Kbd>
          </span>
        </div>
      </Section>
    </main>
  );
}
