"use client";

import { useId } from "react";
import { cn } from "@/lib/utils/cn";

/**
 * Labelled form controls.
 *
 * Each field owns its own label and input. An earlier version took a render
 * prop for the control, which was more composable but could not be used from a
 * server component — functions cannot cross the server/client boundary — and
 * would have forced every form in the app to be a client component. Owning the
 * control keeps forms on the server, where they belong.
 *
 * For a bespoke layout (an inline price cell, say) use the bare `Input` /
 * `Select` exports with your own `Label`.
 *
 * These replace the input class constant the prototype redeclared in four
 * files, the field-label markup it repeated five times, and the placeholder-
 * as-label pattern in its address form, which screen readers do not announce.
 */

const controlClass = cn(
  "w-full rounded-control border border-border bg-sunken px-3.5 py-2.5",
  "text-[13.5px] text-ink placeholder:text-muted",
  "transition-colors focus:border-green focus:bg-card",
  "disabled:opacity-60 aria-invalid:border-danger",
);

const labelClass =
  "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.18em] text-muted";

export function Label({
  className,
  children,
  ...props
}: React.ComponentProps<"label">) {
  return (
    <label className={cn(labelClass, className)} {...props}>
      {children}
    </label>
  );
}

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return <input className={cn(controlClass, className)} {...props} />;
}

export function TextArea({
  className,
  ...props
}: React.ComponentProps<"textarea">) {
  return (
    <textarea className={cn(controlClass, "min-h-24", className)} {...props} />
  );
}

export function Select({
  className,
  ...props
}: React.ComponentProps<"select">) {
  return <select className={cn(controlClass, className)} {...props} />;
}

interface FieldChrome {
  label: string;
  hint?: string;
  /** Shown instead of the hint, and marks the control invalid. */
  error?: string;
}

/** Shared label / hint / error wrapper for the field components below. */
function useFieldChrome({ label, hint, error }: FieldChrome) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;

  return {
    id,
    describedBy: [hintId, errorId].filter(Boolean).join(" ") || undefined,
    invalid: error ? true : undefined,
    renderLabel: (required?: boolean) => (
      <Label htmlFor={id}>
        {label}
        {required && (
          <>
            <span aria-hidden="true" className="ml-0.5 text-danger">
              *
            </span>
            <span className="sr-only"> (required)</span>
          </>
        )}
      </Label>
    ),
    renderMessages: () => (
      <>
        {hint && !error && (
          <p id={hintId} className="mt-1 text-xs text-muted">
            {hint}
          </p>
        )}
        {error && (
          <p
            id={errorId}
            role="alert"
            className="mt-1 text-xs font-medium text-danger"
          >
            {error}
          </p>
        )}
      </>
    ),
  };
}

export function TextField({
  label,
  hint,
  error,
  className,
  ...props
}: React.ComponentProps<"input"> & FieldChrome) {
  const chrome = useFieldChrome({ label, hint, error });

  return (
    <div className={className}>
      {chrome.renderLabel(props.required)}
      <Input
        id={chrome.id}
        aria-describedby={chrome.describedBy}
        aria-invalid={chrome.invalid}
        {...props}
      />
      {chrome.renderMessages()}
    </div>
  );
}

export function TextAreaField({
  label,
  hint,
  error,
  className,
  ...props
}: React.ComponentProps<"textarea"> & FieldChrome) {
  const chrome = useFieldChrome({ label, hint, error });

  return (
    <div className={className}>
      {chrome.renderLabel(props.required)}
      <TextArea
        id={chrome.id}
        aria-describedby={chrome.describedBy}
        aria-invalid={chrome.invalid}
        {...props}
      />
      {chrome.renderMessages()}
    </div>
  );
}

export function SelectField({
  label,
  hint,
  error,
  className,
  children,
  ...props
}: React.ComponentProps<"select"> & FieldChrome) {
  const chrome = useFieldChrome({ label, hint, error });

  return (
    <div className={className}>
      {chrome.renderLabel(props.required)}
      <Select
        id={chrome.id}
        aria-describedby={chrome.describedBy}
        aria-invalid={chrome.invalid}
        {...props}
      >
        {children}
      </Select>
      {chrome.renderMessages()}
    </div>
  );
}

/**
 * A real checkbox styled as a switch, for the six staff permission switches.
 * Native input, so keyboard support and form submission come for free — a div
 * with role="switch" would need both reimplemented.
 */
export function Switch({
  label,
  className,
  ...props
}: React.ComponentProps<"input"> & { label: string }) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-center justify-between gap-4 py-2",
        className,
      )}
    >
      <span className="text-[13px] text-ink">{label}</span>
      <input type="checkbox" className="peer sr-only" {...props} />
      <span
        aria-hidden="true"
        className={cn(
          "relative h-5 w-9 flex-none rounded-full bg-border transition-colors",
          "peer-checked:bg-green",
          "peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus",
          "after:absolute after:left-0.5 after:top-0.5 after:size-4 after:rounded-full",
          "after:bg-card after:transition-transform after:content-['']",
          "peer-checked:after:translate-x-4",
        )}
      />
    </label>
  );
}
