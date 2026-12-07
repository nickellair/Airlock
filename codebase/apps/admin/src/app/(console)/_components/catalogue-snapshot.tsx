import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { catalogueSnapshot } from "@/lib/data";
import { canSeeCatalogue, requireSession } from "@/lib/auth/session";

/**
 * Products per division, active versus inactive.
 *
 * Divisions come from the data rather than a hardcoded list, so if decision D1
 * lands and Acme Pantry folds into Acme Gourmet, this needs no change.
 */
export async function CatalogueSnapshot() {
  // Left out, not shown as an error, for someone the catalogue is not offered
  // to. Quick actions below it moves up into the space.
  if (!canSeeCatalogue(await requireSession())) return null;

  const divisions = await catalogueSnapshot();

  return (
    <Card title="Catalogue">
      <ul className="divide-y divide-border">
        {divisions.map((division) => (
          <li
            key={division.division}
            className="flex items-center justify-between gap-3 px-5 py-3.5"
          >
            <div>
              <p className="text-[13px] font-semibold text-ink">
                {division.division}
              </p>
              <p className="mt-0.5 text-xs text-muted">
                {division.total} {division.total === 1 ? "product" : "products"}
              </p>
            </div>
            {division.active === division.total ? (
              <Badge tone="green">All active</Badge>
            ) : (
              <Badge tone="warn">
                {division.total - division.active} inactive
              </Badge>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
