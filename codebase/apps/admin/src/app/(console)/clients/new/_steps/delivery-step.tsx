"use client";

import { PlusIcon, TrashIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Eyebrow } from "@/components/ui/eyebrow";
import { TextField } from "@/components/ui/field";
import {
  EMPTY_ADDRESS,
  type AddressDraft,
  type ClientDraft,
} from "./wizard-types";

/**
 * Step 3: one or more delivery addresses.
 *
 * A client can have many branches — the fixtures have one with seven — and an
 * order is tied to exactly one of them.
 */
export function DeliveryStep({
  draft,
  onChange,
  errors,
}: {
  draft: ClientDraft;
  onChange: (patch: Partial<ClientDraft>) => void;
  errors: Record<string, string[]> | undefined;
}) {
  function patchAddress(index: number, patch: Partial<AddressDraft>) {
    onChange({
      addresses: draft.addresses.map((address, current) =>
        current === index ? { ...address, ...patch } : address,
      ),
    });
  }

  return (
    <div className="space-y-5">
      {errors?.addresses && (
        <p role="alert" className="text-xs font-medium text-danger">
          {errors.addresses.at(0)}
        </p>
      )}

      {draft.addresses.map((address, index) => (
        <fieldset
          key={index}
          className="rounded-card border border-border bg-card p-4"
        >
          <div className="mb-3 flex items-center justify-between">
            <Eyebrow as="legend">Address {index + 1}</Eyebrow>
            {draft.addresses.length > 1 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  onChange({
                    addresses: draft.addresses.filter(
                      (_, current) => current !== index,
                    ),
                  })
                }
                aria-label={`Remove address ${index + 1}`}
              >
                <TrashIcon size={14} />
              </Button>
            )}
          </div>

          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField
                label="Label"
                value={address.label}
                onChange={(event) =>
                  patchAddress(index, { label: event.target.value })
                }
                placeholder="Karama"
                required
              />
              <TextField
                label="Area"
                value={address.area}
                onChange={(event) =>
                  patchAddress(index, { area: event.target.value })
                }
                placeholder="Karama, Dubai"
              />
            </div>
            <TextField
              label="Address line"
              value={address.line}
              onChange={(event) =>
                patchAddress(index, { line: event.target.value })
              }
              required
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField
                label="Site contact"
                value={address.siteContact}
                onChange={(event) =>
                  patchAddress(index, { siteContact: event.target.value })
                }
              />
              <TextField
                label="Phone"
                value={address.phone}
                onChange={(event) =>
                  patchAddress(index, { phone: event.target.value })
                }
              />
            </div>
          </div>
        </fieldset>
      ))}

      <Button
        type="button"
        variant="secondary"
        onClick={() =>
          onChange({ addresses: [...draft.addresses, { ...EMPTY_ADDRESS }] })
        }
      >
        <PlusIcon size={15} />
        Add another address
      </Button>
    </div>
  );
}
