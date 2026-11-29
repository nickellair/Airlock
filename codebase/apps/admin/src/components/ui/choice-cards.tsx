import { Eyebrow } from "./eyebrow";
import { cn } from "@/lib/utils/cn";

export interface Choice<V extends string> {
  value: V;
  label: string;
  /** One line on what choosing this means. */
  description: string;
}

/**
 * A short list of options where each needs a sentence, not just a name.
 *
 * A `<select>` can show a name and nothing else, which is how the role picker
 * came to offer Sales and Operations with no way to tell them apart. These
 * are plain radio buttons dressed as cards: the whole card is the label, so
 * the hit area is the card, and the browser keeps the keyboard behaviour
 * (arrows move between options, space picks one).
 *
 * No client JavaScript. The selected look comes from `:has(:checked)` on the
 * label, so this works from a server component and posts through FormData
 * exactly as the select it replaces did. The account page's theme picker is
 * the same shape with a live preview on change; this is the still version.
 */
export function ChoiceCards<V extends string>({
  legend,
  name,
  choices,
  defaultValue,
  hint,
  error,
  disabled,
  className,
}: {
  legend: string;
  name: string;
  choices: readonly Choice<V>[];
  defaultValue?: V;
  hint?: string;
  error?: string;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <fieldset className={className}>
      <Eyebrow as="legend" className="mb-1.5">
        {legend}
      </Eyebrow>
      <div className="space-y-2">
        {choices.map((choice) => (
          <label
            key={choice.value}
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-control border border-border p-3",
              "transition-colors hover:border-border-strong",
              "has-[:checked]:border-gold has-[:checked]:bg-tint-gold/40",
              "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-green",
              "has-[:disabled]:cursor-default has-[:disabled]:opacity-60",
            )}
          >
            <input
              type="radio"
              name={name}
              value={choice.value}
              defaultChecked={choice.value === defaultValue}
              disabled={disabled}
              className="mt-0.5 accent-[var(--acme-green)] focus-visible:outline-none"
            />
            <span className="min-w-0">
              <span className="block text-[13.5px] font-semibold text-ink">
                {choice.label}
              </span>
              <span className="block text-xs leading-relaxed text-muted">
                {choice.description}
              </span>
            </span>
          </label>
        ))}
      </div>
      {hint && !error && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
      {error && (
        <p role="alert" className="mt-1.5 text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}
