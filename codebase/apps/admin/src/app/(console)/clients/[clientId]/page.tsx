import { getClient, listStaff } from "@/lib/data";
import { notFound } from "next/navigation";
import { ClientDetailsForm } from "./_components/client-details-form";

/** Tab 1: the onboarding fields, editable. */
export default async function ClientDetailsPage({
  params,
}: PageProps<"/clients/[clientId]">) {
  const { clientId } = await params;
  const [client, staff] = await Promise.all([getClient(clientId), listStaff()]);

  if (!client) notFound();

  return (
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
  );
}
