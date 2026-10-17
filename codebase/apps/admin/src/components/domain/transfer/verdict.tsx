import type { ImportCounts, ImportVerdict } from "@app/contracts";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils/cn";

/**
 * The four groups a previewed row falls into.
 *
 * The spec names them with coloured dots — 🟢 New, 🔵 Updated, ⚪ No change,
 * 🟠 Needs attention — so they are tokens here rather than emoji: the same
 * four colours already exist as tints, and an emoji renders differently on
 * every machine Acme opens this on.
 */
export const VERDICTS = [
  { key: "new", label: "New", tone: "green", hint: "will be added" },
  { key: "updated", label: "Updated", tone: "info", hint: "already exists" },
  { key: "unchanged", label: "No change", tone: "neutral", hint: "will be skipped" },
  {
    key: "needsAttention",
    label: "Needs attention",
    tone: "warn",
    hint: "these rows are skipped",
  },
] as const satisfies readonly {
  key: keyof ImportCounts;
  label: string;
  tone: "green" | "info" | "neutral" | "warn";
  hint: string;
}[];

const BY_KEY = Object.fromEntries(
  VERDICTS.map((verdict) => [verdict.key, verdict]),
) as Record<ImportVerdict, (typeof VERDICTS)[number]>;

export function VerdictBadge({ verdict }: { verdict: ImportVerdict }) {
  const meta = BY_KEY[verdict];
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

/** The dot on its own, for a dense row where the label would be noise. */
export function VerdictDot({ verdict }: { verdict: ImportVerdict }) {
  const DOT: Record<ImportVerdict, string> = {
    new: "bg-ok",
    updated: "bg-info",
    unchanged: "bg-border-strong",
    needsAttention: "bg-warn",
  };

  return (
    <span
      className={cn("inline-block size-2 shrink-0 rounded-full", DOT[verdict])}
      aria-hidden
    />
  );
}

/**
 * "Added 120 · Updated 34 · Skipped 3", as four tappable counts.
 *
 * Selecting one filters the table below. A group with nothing in it is still
 * shown, greyed: "No change: 0" is information, and a row of buttons that
 * changes width as you re-upload is hard to aim at.
 */
export function CountStrip({
  counts,
  selected,
  onSelect,
}: {
  counts: ImportCounts;
  selected: keyof ImportCounts | "all";
  onSelect: (group: keyof ImportCounts | "all") => void;
}) {
  const total = VERDICTS.reduce((sum, verdict) => sum + counts[verdict.key], 0);

  return (
    <div className="flex flex-wrap gap-2">
      <GroupButton
        label="All rows"
        count={total}
        active={selected === "all"}
        onClick={() => onSelect("all")}
      />
      {VERDICTS.map((verdict) => (
        <GroupButton
          key={verdict.key}
          label={verdict.label}
          count={counts[verdict.key]}
          tone={verdict.tone}
          active={selected === verdict.key}
          onClick={() => onSelect(verdict.key)}
        />
      ))}
    </div>
  );
}

const ACTIVE_RING: Record<string, string> = {
  green: "border-ok",
  info: "border-info",
  neutral: "border-border-strong",
  warn: "border-warn",
  none: "border-ink",
};

function GroupButton({
  label,
  count,
  tone = "none",
  active,
  onClick,
}: {
  label: string;
  count: number;
  tone?: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      disabled={count === 0 && !active}
      className={cn(
        "rounded-control border px-3 py-1.5 text-left transition-colors",
        "disabled:cursor-default disabled:opacity-45",
        active
          ? cn("bg-sunken", ACTIVE_RING[tone])
          : "border-border hover:border-border-strong",
      )}
    >
      <span className="block text-[15px] font-bold tabular-nums text-ink">
        {count}
      </span>
      <span className="block text-[11px] font-semibold text-muted">{label}</span>
    </button>
  );
}
