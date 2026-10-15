import { BrandMark } from "@/components/ui/brand-mark";

/**
 * The sign-in shell.
 *
 * A layered green gradient with a soft gold bloom above the card — the design
 * rules are explicit that a dark screen is "a subtle green gradient with a
 * soft glow, not flat colour". Both come from globals.css so the values stay
 * tokens rather than inline hexes.
 */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="acme-dark-bg relative grid min-h-dvh place-items-center overflow-hidden px-6 text-on-dark">
      <div
        aria-hidden="true"
        className="acme-gold-bloom pointer-events-none absolute -top-40 left-1/2 size-[520px] -translate-x-1/2 rounded-full"
      />

      <main id="main" className="acme-enter relative w-full max-w-[400px]">
        <BrandMark subtitle="ADMIN CONSOLE" className="mb-7" />
        {children}
        <p className="mt-6 text-center text-[10.5px] text-on-dark-dim">
          Acme Foods · Dubai, UAE · Internal use only
        </p>
      </main>
    </div>
  );
}
