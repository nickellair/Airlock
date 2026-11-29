import { Card } from "@/components/ui/card";
import { canSetCreditLimits, requireSession } from "@/lib/auth/session";
import { getClient, listStaff } from "@/lib/data";
import { formatAed } from "@/lib/format";
import { notFound } from "next/navigation";
import { ClientDetailsForm } from "./_components/client-details-form";
import { CreditLimitForm } from "./_components/credit-limit-form";

/** Tab 1: the onboarding fields, editable, and under them the credit limit. */
export default async function ClientDetailsPage({
  params,
}: PageProps<"/clients/[clientId]">) {
  const { clientId } = await params;
  const [client, staff, session] = await Promise.all([
    getClient(clientId),
    listStaff(),
    requireSession(),
  ]);

  if (!client) notFound();

  const limit = client.creditLimitFils;

  return (
    <div className="space-y-6">
      <ClientDetailsForm
        clientId={client.id}
        defaults={{
          code: client.code,
          name: client.name,
          contactName: client.contactName,
          email: client.email,
          phone: client.phone,
          paymentTerms: client.paymentTerms,
          accountManagerId: client.accountManagerId ?? "",
        }}
        accountManagers={staff
          .filter((member) => member.status === "active")
          .map((member) => ({ id: member.id, name: member.name }))}
      />

      {/*
        Apart from the details form because it answers to a different gate
        (decision log, 27 Nov 2026 D7): Sales saves the details above and only
        reads this. The read-only version says who can change it, so nobody
        goes looking for a switch.
      */}
      <Card title="Credit limit" padded className="max-w-2xl">
        {canSetCreditLimits(session) ? (
          <CreditLimitForm
            clientId={client.id}
            defaultAed={limit === null ? "" : (limit / 100).toFixed(2)}
          />
        ) : (
          <div className="space-y-1">
            <p className="text-[15px] font-semibold text-ink">
              {limit === null ? "Not set" : formatAed(limit)}
            </p>
            <p className="text-xs text-muted">
              Shown on the client&apos;s Account tab. Only an Administrator can
              change it.
            </p>
          </div>
        )}
      </Card>
    </div>
  );
}
