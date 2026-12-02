"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { REFERENCE_NUMBERS, type OrderStatus } from "@app/contracts";
import { EditIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { FormStatus } from "@/components/ui/form-status";
import { IDLE } from "@/lib/forms";
import { nextStep } from "@/lib/domain/order-status";
import { advanceOrderStatusAction } from "../actions";
import { ReviseLines, type RevisableLine } from "./revise-lines";

/**
 * The one action available on an order, derived from its status.
 *
 * The prototype let staff set any status at any time and told the user so
 * ("Freely editable anytime — no transition rules"). Here the flow decides:
 * Placed offers "Acknowledge order" and asks for the SO number, Acknowledged
 * offers "Mark as dispatched" and asks for a shipment number, Dispatched
 * offers "Mark as delivered" and asks for an invoice number, and Delivered
 * offers nothing (decision log, 27 Nov 2026). The fields are rendered from
 * what the step asks for, so a change to the flow is a change in one place.
 *
 * Acknowledging can also carry a revision, when Acme cannot ship the order as
 * placed. It is the same form and the same submit on purpose: two steps would
 * leave a window in which the client's app shows an order still waiting for Acme
 * whose contents had quietly changed. The whole interaction lives here rather
 * than in the Items section below, so staff never edit in one place and submit
 * in another, and so the Items list keeps reading as the order as placed until
 * the change is actually made.
 */
function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" variant="gold" disabled={pending} className="w-full">
      {pending ? "Saving…" : label}
    </Button>
  );
}

export function NextStepForm({
  reference,
  status,
  canUpdate,
  lines,
  returnHref,
}: {
  reference: string;
  status: OrderStatus;
  canUpdate: boolean;
  lines: readonly RevisableLine[];
  /**
   * Where to go once the step is saved. The order panel leaves it unset and
   * stays open showing the new status; the next-step dialog sets it to the
   * book, because a dialog that stays open after its one job is done is a
   * dialog the user now has to close.
   */
  returnHref?: string;
}) {
  const [state, formAction] = useActionState(advanceOrderStatusAction, IDLE);
  const [revising, setRevising] = useState(false);
  /** Position to its new quantity. Only lines staff actually changed. */
  const [staged, setStaged] = useState<ReadonlyMap<number, number>>(new Map());

  /**
   * A saved step re-renders this form with the order's new status, but React
   * keeps its state, so the staged quantities outlived the acknowledgement:
   * the button still read "Acknowledge with 1 change" on an Acknowledged
   * order, and would have posted that revision with the next step, which the
   * server refuses past Placed. Edits belong to one status, so a new status
   * drops them. Reset during render rather than remounting with a key, which
   * would also wipe the "saved" message the action just returned.
   */
  const [editedAt, setEditedAt] = useState(status);
  if (editedAt !== status) {
    setEditedAt(status);
    setRevising(false);
    setStaged(new Map());
  }

  const step = nextStep(status);

  if (!step) {
    return (
      <p className="text-sm text-muted">
        This order is delivered. There is nothing left to do.
      </p>
    );
  }

  if (!canUpdate) {
    return (
      <p className="text-sm text-muted">
        You do not have permission to update order status.
      </p>
    );
  }

  const fieldErrors = state.status === "error" ? state.fieldErrors : undefined;

  /**
   * Only while placed, which is the one transition that is also a decision
   * about what Acme can supply. After that the client has been told the order is
   * accepted, and changing it again needs a conversation this product does not
   * model. The server refuses it too.
   */
  const canRevise = status === "placed" && lines.length > 0;
  const changes = [...staged.entries()].map(([position, quantity]) => ({
    position,
    quantity,
  }));

  function setStagedQuantity(position: number, quantity: number | undefined) {
    setStaged((current) => {
      const next = new Map(current);
      if (quantity === undefined) next.delete(position);
      else next.set(position, quantity);
      return next;
    });
  }

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="reference" value={reference} />
      {returnHref && <input type="hidden" name="returnTo" value={returnHref} />}

      {step.asks.map((key) => {
        const field = REFERENCE_NUMBERS[key];
        return (
          <TextField
            key={key}
            label={field.label}
            name={key}
            placeholder={field.placeholder}
            hint={field.hint}
            error={fieldErrors?.[key]?.at(0)}
            inputMode={field.numeric ? "numeric" : undefined}
            autoComplete="off"
            required
          />
        );
      })}

      {canRevise &&
        (revising ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[13px] font-semibold text-ink">
                Quantities Acme will supply
              </p>
              {/*
                Says what pressing it costs. With nothing changed it only
                closes the editor; with something staged it throws that away.
              */}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="-mr-2"
                onClick={() => {
                  setRevising(false);
                  setStaged(new Map());
                }}
              >
                {changes.length > 0 ? "Discard changes" : "Close"}
              </Button>
            </div>

            <p className="text-xs text-muted">
              Type a lower number to supply less of an item, or 0 to take it
              off the order. Quantities can only go down.
            </p>

            <ReviseLines
              lines={lines}
              staged={staged}
              onSet={setStagedQuantity}
            />
          </div>
        ) : (
          /*
            Named for what it does. It used to read "Some items are
            unavailable", a statement about the warehouse in the dress of a
            link, and staff looking for where to change a quantity walked
            past it.

            An outlined button, so it is plainly a control, and still second
            to the gold one that acknowledges: most orders are filled as
            placed, and only one button on this panel should carry weight.
            The line under it says when to reach for it.
          */
          <div className="space-y-1.5">
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              onClick={() => setRevising(true)}
            >
              <EditIcon size={15} />
              Change quantities
            </Button>
            <p className="text-center text-xs text-muted">
              For items Acme cannot supply in full.
            </p>
          </div>
        ))}

      {/*
        Serialised rather than one field per line, because the action takes it
        as a single value and zod parses the whole shape at the edge. Absent
        when nothing is staged, so an untouched order sends no revision at all
        and takes exactly the path it did before this feature.
      */}
      {changes.length > 0 && (
        <input
          type="hidden"
          name="revision"
          value={JSON.stringify({ lines: changes })}
        />
      )}

      <SubmitButton
        label={
          changes.length > 0
            ? `Acknowledge with ${changes.length} ${changes.length === 1 ? "change" : "changes"}`
            : step.label
        }
      />
      <FormStatus state={state} />
    </form>
  );
}
