"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FormStatus } from "@/components/ui/form-status";
import { Stepper } from "@/components/ui/stepper";
import { IDLE } from "@/lib/forms";
import { onboardClientAction } from "../../actions";
import { AccountStep } from "./account-step";
import { BusinessStep } from "./business-step";
import { DeliveryStep } from "./delivery-step";
import { ReviewStep } from "./review-step";
import { EMPTY_DRAFT, STEPS, type ClientDraft } from "./wizard-types";

/**
 * The four-step onboarding wizard.
 *
 * The draft is held in client state and posted once, at the end, as JSON. That
 * is deliberate: a half-finished client is never written, and the server does
 * one validation pass over the whole thing rather than four partial ones.
 *
 * The trade-off is that a refresh loses the draft. Acceptable for a form
 * someone fills in one sitting, and the same as the prototype. If Acme asks for
 * resumable onboarding, the draft would need to live somewhere server-side.
 */
function CreateButton() {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" variant="gold" disabled={pending}>
      {pending ? "Creating…" : "Create client"}
    </Button>
  );
}

export function OnboardWizard({
  accountManagers,
}: {
  accountManagers: readonly { id: string; name: string }[];
}) {
  const [state, formAction] = useActionState(onboardClientAction, IDLE);
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<ClientDraft>(EMPTY_DRAFT);

  const errors = state.status === "error" ? state.fieldErrors : undefined;
  const isLast = step === STEPS.length - 1;

  function onChange(patch: Partial<ClientDraft>) {
    setDraft((current) => ({ ...current, ...patch }));
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Card padded>
        <Stepper steps={STEPS} current={step} />

        <div className="mt-6">
          {step === 0 && (
            <BusinessStep draft={draft} onChange={onChange} errors={errors} />
          )}
          {step === 1 && (
            <AccountStep
              draft={draft}
              onChange={onChange}
              accountManagers={accountManagers}
            />
          )}
          {step === 2 && (
            <DeliveryStep draft={draft} onChange={onChange} errors={errors} />
          )}
          {step === 3 && (
            <ReviewStep draft={draft} accountManagers={accountManagers} />
          )}
        </div>

        <div className="mt-7 flex items-center justify-between gap-3 border-t border-border pt-5">
          {step === 0 ? (
            <ButtonLink href="/clients" variant="secondary">
              Cancel
            </ButtonLink>
          ) : (
            <Button
              type="button"
              variant="secondary"
              onClick={() => setStep((current) => current - 1)}
            >
              Back
            </Button>
          )}

          <div className="flex items-center gap-3">
            <FormStatus state={state} />

            {isLast ? (
              <form action={formAction}>
                {/* One field: the whole draft, validated server side. */}
                <input
                  type="hidden"
                  name="payload"
                  value={JSON.stringify(draft)}
                />
                <CreateButton />
              </form>
            ) : (
              <Button
                type="button"
                variant="primary"
                onClick={() => setStep((current) => current + 1)}
              >
                Continue
              </Button>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
