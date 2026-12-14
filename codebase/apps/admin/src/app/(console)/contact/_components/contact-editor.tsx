"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import {
  CONTACT_LABEL_MAX,
  CONTACT_POINT_KIND_LABELS,
  MAX_CONTACT_POINTS,
  contactHref,
  contactPointKindSchema,
  type ContactPointKind,
  type AcmeContact,
} from "@app/contracts";
import { ChevronDownIcon, ChevronUpIcon, PlusIcon, TrashIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Select, TextField } from "@/components/ui/field";
import { FormStatus } from "@/components/ui/form-status";
import { IDLE } from "@/lib/forms";
import { saveContactAction } from "../actions";
import { ContactPreview } from "./contact-preview";

interface DraftPoint {
  /** Local only, so a row keeps its identity, and its focus, when moved. */
  key: number;
  kind: ContactPointKind;
  label: string;
  value: string;
}

interface Draft {
  heading: string;
  subheading: string;
  points: DraftPoint[];
  hours: string;
  office: string;
}

const VALUE_HINT: Record<ContactPointKind, { placeholder: string; inputMode: "tel" | "email" }> = {
  phone: { placeholder: "+971 4 555 0101", inputMode: "tel" },
  whatsapp: { placeholder: "+971 50 555 0100", inputMode: "tel" },
  email: { placeholder: "orders@acmefoods.example", inputMode: "email" },
};

let nextKey = 0;

function toDraft(contact: AcmeContact): Draft {
  return {
    heading: contact.heading,
    subheading: contact.subheading,
    hours: contact.hours,
    office: contact.office,
    points: contact.points.map((point) => ({ ...point, key: nextKey++ })),
  };
}

/** What the API is sent, and what "unchanged" is measured against. */
function toInput(draft: Omit<Draft, "points"> & { points: Omit<DraftPoint, "key">[] }) {
  return {
    heading: draft.heading,
    subheading: draft.subheading,
    points: draft.points.map(({ kind, label, value }) => ({ kind, label, value })),
    hours: draft.hours,
    office: draft.office,
  };
}

function SaveButton({ unchanged }: { unchanged: boolean }) {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" variant="primary" disabled={pending || unchanged}>
      {pending ? "Saving…" : "Save changes"}
    </Button>
  );
}

/**
 * Acme's contact details, for an Administrator (decision log, 11 Dec 2026).
 *
 * One draft drives both the form and the preview beside it, so every
 * keystroke shows what a client will see before anything is saved. The list
 * is saved whole, the way the API stores it, from a single JSON field.
 *
 * Rows move with Up and Down buttons rather than drag and drop: the list is
 * short, a button works from the keyboard and with a screen reader, and it
 * is a large target where a drag handle is a small one.
 *
 * A WhatsApp row offers "Test in WhatsApp", which opens the same wa.me link
 * the app will. A wrong digit sends Acme's clients to a stranger, and this is
 * the one place to find that out before they do.
 */
export function ContactEditor({ saved }: { saved: AcmeContact }) {
  const [state, formAction] = useActionState(saveContactAction, IDLE);
  const [baseline, setBaseline] = useState(saved);
  const [draft, setDraft] = useState(() => toDraft(saved));

  // After a save the page re-renders with what the API stored, which may be
  // tidier than what was typed (spaces collapsed, an email lowercased). Take
  // it as the new draft, so the form shows exactly what clients now see.
  if (saved !== baseline) {
    setBaseline(saved);
    setDraft(toDraft(saved));
  }

  const errors = state.status === "error" ? state.fieldErrors : undefined;
  const errorFor = (path: string) => errors?.[path]?.at(0);
  const input = toInput(draft);
  const unchanged = JSON.stringify(input) === JSON.stringify(toInput(baseline));

  const set = (patch: Partial<Draft>) => setDraft((current) => ({ ...current, ...patch }));
  const patchPoint = (index: number, patch: Partial<DraftPoint>) =>
    setDraft((current) => ({
      ...current,
      points: current.points.map((point, i) => (i === index ? { ...point, ...patch } : point)),
    }));
  const move = (index: number, by: -1 | 1) =>
    setDraft((current) => {
      const points = [...current.points];
      const [point] = points.splice(index, 1);
      if (point) points.splice(index + by, 0, point);
      return { ...current, points };
    });
  const remove = (index: number) =>
    setDraft((current) => ({
      ...current,
      points: current.points.filter((_, i) => i !== index),
    }));
  const add = () =>
    setDraft((current) => ({
      ...current,
      points: [...current.points, { key: nextKey++, kind: "whatsapp", label: "", value: "" }],
    }));

  const full = draft.points.length >= MAX_CONTACT_POINTS;

  return (
    <form
      action={formAction}
      className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start"
    >
      <input type="hidden" name="contact" value={JSON.stringify(input)} />

      <div className="space-y-4">
        <Card title="Top of the screen" padded>
          <div className="space-y-4">
            <TextField
              label="Heading"
              value={draft.heading}
              onChange={(event) => set({ heading: event.target.value })}
              error={errorFor("heading")}
              required
            />
            <TextField
              label="Subheading"
              value={draft.subheading}
              onChange={(event) => set({ subheading: event.target.value })}
              hint="Optional. Left empty, the app shows the heading alone."
              error={errorFor("subheading")}
            />
          </div>
        </Card>

        <Card title="Ways to reach Acme" padded>
          <p className="mb-4 text-[13px] text-muted">
            Listed in this order in the app. Write numbers in international format, starting
            with +971, so WhatsApp and the phone can open them.
          </p>

          {draft.points.length === 0 ? (
            <p className="rounded-control border border-dashed border-border px-4 py-8 text-center text-[13px] text-muted">
              No ways to reach Acme yet. Clients will see only the working hours and office.
            </p>
          ) : (
            <ol className="space-y-3">
              {draft.points.map((point, index) => {
                const name = point.label.trim() || `row ${index + 1}`;
                const valueError = errorFor(`points.${index}.value`);
                const labelError = errorFor(`points.${index}.label`);
                const testable =
                  point.kind === "whatsapp" && point.value.replace(/\D/g, "").length >= 8;

                return (
                  <li
                    key={point.key}
                    className="rounded-control border border-border bg-sunken/50 p-3.5"
                  >
                    <div className="grid gap-3 sm:grid-cols-[9rem_minmax(0,1fr)_minmax(0,1.3fr)]">
                      <div>
                        <Label htmlFor={`kind-${point.key}`}>Type</Label>
                        <Select
                          id={`kind-${point.key}`}
                          value={point.kind}
                          onChange={(event) =>
                            patchPoint(index, {
                              kind: contactPointKindSchema.parse(event.target.value),
                            })
                          }
                        >
                          {contactPointKindSchema.options.map((kind) => (
                            <option key={kind} value={kind}>
                              {CONTACT_POINT_KIND_LABELS[kind]}
                            </option>
                          ))}
                        </Select>
                      </div>

                      <div>
                        <Label htmlFor={`label-${point.key}`}>Label</Label>
                        <Input
                          id={`label-${point.key}`}
                          value={point.label}
                          maxLength={CONTACT_LABEL_MAX}
                          placeholder="Orders desk"
                          onChange={(event) => patchPoint(index, { label: event.target.value })}
                          aria-invalid={labelError ? true : undefined}
                          aria-describedby={labelError ? `label-${point.key}-error` : undefined}
                        />
                        {labelError && (
                          <p id={`label-${point.key}-error`} className="mt-1.5 text-xs font-medium text-danger">
                            {labelError}
                          </p>
                        )}
                      </div>

                      <div>
                        <Label htmlFor={`value-${point.key}`}>
                          {point.kind === "email" ? "Address" : "Number"}
                        </Label>
                        <Input
                          id={`value-${point.key}`}
                          value={point.value}
                          placeholder={VALUE_HINT[point.kind].placeholder}
                          inputMode={VALUE_HINT[point.kind].inputMode}
                          autoComplete="off"
                          onChange={(event) => patchPoint(index, { value: event.target.value })}
                          aria-invalid={valueError ? true : undefined}
                          aria-describedby={valueError ? `value-${point.key}-error` : undefined}
                        />
                        {valueError && (
                          <p id={`value-${point.key}-error`} className="mt-1.5 text-xs font-medium text-danger">
                            {valueError}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center justify-end gap-1">
                      {testable && (
                        <a
                          href={contactHref(point)}
                          target="_blank"
                          rel="noreferrer"
                          className="mr-auto rounded-control px-2 py-1.5 text-xs font-semibold text-green underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-focus"
                        >
                          Test in WhatsApp
                        </a>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="size-8 p-0"
                        onClick={() => move(index, -1)}
                        disabled={index === 0}
                        aria-label={`Move ${name} up`}
                      >
                        <ChevronUpIcon size={16} />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="size-8 p-0"
                        onClick={() => move(index, 1)}
                        disabled={index === draft.points.length - 1}
                        aria-label={`Move ${name} down`}
                      >
                        <ChevronDownIcon size={16} />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="size-8 p-0 text-danger"
                        onClick={() => remove(index)}
                        aria-label={`Remove ${name}`}
                      >
                        <TrashIcon size={15} />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}

          <div className="mt-4 flex items-center gap-3">
            <Button type="button" variant="secondary" size="sm" onClick={add} disabled={full}>
              <PlusIcon size={14} />
              Add a way to reach Acme
            </Button>
            {full && (
              <p className="text-xs text-muted">
                Up to {MAX_CONTACT_POINTS}. Remove one to add another.
              </p>
            )}
          </div>
        </Card>

        <Card title="Hours and office" padded>
          <div className="space-y-4">
            <TextField
              label="Working hours"
              value={draft.hours}
              placeholder="Sunday to Friday, 8:00 AM to 6:00 PM"
              onChange={(event) => set({ hours: event.target.value })}
              hint="Optional. The assistant shows these under Acme's numbers."
              error={errorFor("hours")}
            />
            <TextField
              label="Office"
              value={draft.office}
              placeholder="Dubai Investment Park, Dubai, UAE"
              onChange={(event) => set({ office: event.target.value })}
              hint="Optional."
              error={errorFor("office")}
            />
          </div>
        </Card>

        <div className="flex flex-wrap items-center gap-3">
          <SaveButton unchanged={unchanged} />
          {!unchanged && state.status !== "error" && (
            <p className="text-xs text-muted">Not saved yet. Clients see the old details until you save.</p>
          )}
          <FormStatus state={unchanged || state.status === "error" ? state : IDLE} />
        </div>
      </div>

      <div className="lg:sticky lg:top-4">
        <p className="mb-2 text-center text-xs font-semibold text-muted">In the app</p>
        <ContactPreview contact={draft} decorative />
      </div>
    </form>
  );
}
