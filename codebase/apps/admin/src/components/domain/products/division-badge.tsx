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
 * decision D1 may change this list.
 */
const TINT: Record<string, string> = {
  "Acme Frozen": "bg-tint-frozen text-frozen-ink",
  "Acme Gourmet": "bg-tint-gold text-gold-ink",
  "Acme Pantry": "bg-tint-pantry text-pantry-ink",
};

export function DivisionBadge({ division }: { division: string }) {
  return <Badge className={TINT[division]}>{division}</Badge>;
}
