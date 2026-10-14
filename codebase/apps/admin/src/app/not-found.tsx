import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main id="main" className="flex min-h-dvh items-center justify-center px-6">
      <div className="text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">
          Not found
        </p>
        <h1 className="mt-2 font-display text-2xl font-bold text-ink">
          That page doesn&rsquo;t exist
        </h1>
        <p className="mt-1.5 text-sm text-muted">
          The link may be out of date, or the record may have been removed.
        </p>
        <ButtonLink href="/" variant="secondary" className="mt-6">
          Back to the dashboard
        </ButtonLink>
      </div>
    </main>
  );
}
