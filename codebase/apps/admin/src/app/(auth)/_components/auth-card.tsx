/**
 * The frosted panel every sign-in step sits in.
 *
 * Glass rather than a solid fill: a translucent white wash over the gradient
 * with a hairline border and a blur behind it. A solid card on this background
 * reads as a different product.
 */
export function AuthCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-panel border border-border-glass bg-glass p-7 backdrop-blur-sm">
      <h1 className="font-display text-[26px] leading-tight">{title}</h1>
      <p className="mt-1.5 text-[12.5px] text-on-dark-muted">{subtitle}</p>
      {children}
    </section>
  );
}
