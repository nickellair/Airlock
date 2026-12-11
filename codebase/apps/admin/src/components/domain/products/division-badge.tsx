import { Badge } from "@/components/ui/badge";

/**
 * A product's division, colour-coded.
 *
 * The approved design gives each division its own tint so the catalogue can be
 * scanned without reading every row. The colours are deliberately not the
 * status tones — a division badge sits next to a status badge in the product
 * table — so they are passed as classes rather than as a Badge tone, which
 * keeps the shape shared and the paint local.
 *
 * An unknown division falls back to the plain badge, which matters because
 * a division is whatever name products carry, and Acme can add one. There are
 * two today: Acme Pantry was folded into Acme Gourmet on 11 Dec 2026.
 */
const TINT: Record<string, string> = {
  "Acme Frozen": "bg-tint-frozen text-frozen-ink",
  "Acme Gourmet": "bg-tint-gold text-gold-ink",
};

export function DivisionBadge({ division }: { division: string }) {
  return <Badge className={TINT[division]}>{division}</Badge>;
}
