"use client";

import { useFormStatus } from "react-dom";
import { ArrowRightIcon } from "@/components/icons";
import { cn } from "@/lib/utils/cn";

/**
 * The gold call to action, with its arrow in a dark square on the right.
 *
 * Deliberately not the shared `Button`: this shape is specific to sign-in —
 * label left, icon tile right — and forcing it into the general button's
 * variants would make that component worse for every other screen.
 */
export function AuthSubmit({
  label,
  pendingLabel,
  disabled,
}: {
  label: string;
  pendingLabel: string;
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  const busy = pending || disabled;

  return (
    <button
      type="submit"
      disabled={busy}
      className={cn(
        "group mt-2 flex w-full items-center justify-between rounded-control",
        "bg-gradient-to-br from-gold to-gold-mid py-3.5 pl-6 pr-3",
        "text-[14px] font-bold text-on-gold shadow-gold",
        "transition-[filter,transform] active:translate-y-px",
        "disabled:cursor-not-allowed disabled:opacity-70",
      )}
    >
      {pending ? pendingLabel : label}
      <span
        aria-hidden="true"
        className="grid size-9 place-items-center rounded-icon bg-on-gold/90 text-gold transition-transform group-active:translate-x-0.5"
      >
        <ArrowRightIcon size={17} />
      </span>
    </button>
  );
}
