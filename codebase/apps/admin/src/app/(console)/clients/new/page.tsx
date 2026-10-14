import { listStaff } from "@/lib/data";
import { OnboardWizard } from "./_steps/onboard-wizard";

export const metadata = { title: "Onboard client — airlock Admin" };

/**
 * Onboarding is its own route rather than a modal over the client list.
 *
 * A 4-step form with a dozen fields behind a dialog means no refresh safety,
 * no deep link, no browser Back, and Escape discarding everything typed. As a
 * route all four come free.
 */
export default async function OnboardClientPage() {
  const staff = await listStaff();

  return (
    <OnboardWizard
      accountManagers={staff
        .filter((member) => member.status === "active")
        .map((member) => ({ id: member.id, name: member.name }))}
    />
  );
}
