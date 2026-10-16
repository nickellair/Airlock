import Image from "next/image";
import { cn } from "@/lib/utils/cn";

/**
 * Square product thumbnail on a soft "studio" gradient, so photos of mixed
 * quality still look deliberate. Ported from the prototype.
 *
 * Falls back to the gradient alone rather than a broken image, which the
 * look-and-feel rules require.
 */
export function Thumb({
  src,
  name,
  size = 40,
  className,
}: {
  src?: string;
  name: string;
  size?: number;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative flex-none overflow-hidden rounded-icon-sm border border-border",
        "bg-[radial-gradient(circle_at_50%_38%,var(--acme-white)_0%,var(--acme-white)_46%,var(--surface-sunken)_100%)]",
        className,
      )}
      style={{ width: size, height: size }}
    >
      {src && (
        <Image
          src={src}
          alt={name}
          fill
          sizes={`${size}px`}
          className="object-contain p-1"
        />
      )}
    </div>
  );
}
