/** A keyboard key, e.g. the ⌘K hint in the search trigger. */
export function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="rounded-[6px] border border-border bg-sunken px-1.5 py-0.5 font-sans text-[10.5px] font-semibold text-muted">
      {children}
    </kbd>
  );
}
