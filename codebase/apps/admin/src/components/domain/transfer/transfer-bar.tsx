import type { ExportKind, ImportKind } from "@app/contracts";
import { UploadIcon } from "@/components/icons";
import { ButtonLink } from "@/components/ui/button";
import { TRANSFER } from "@/lib/data/transfer";
import { mayImport } from "@/app/(console)/_actions/transfer";
import { ExportMenu } from "./export-menu";
import { ImportMenu } from "./import-menu";

/**
 * The Import and Export pair that sits in a list screen's toolbar.
 *
 * A server component, so an import a person is not allowed to run is not
 * rendered at all — the spec is explicit that permissions apply, and an
 * offered button that answers "you do not have permission" is a worse
 * version of not offering it. The API checks again regardless, because a
 * page can be left open while somebody's role changes.
 *
 * Opening the window is a URL change (`?import=products`), like every other
 * overlay here: it survives a refresh, it can be linked to, and the window
 * itself is rendered on the server.
 */
export async function TransferBar({
  kinds,
  returnHref,
  exportKind,
  alsoExport = [],
  photos = false,
}: {
  /** Which imports this screen offers, most important first. */
  kinds: Exclude<ImportKind, "photos">[];
  /** The URL to come back to, which carries the screen's filters. */
  returnHref: string;
  /** Defaults to the first kind's own export. */
  exportKind?: ExportKind | null;
  /** Further exports, e.g. the order book's one-row-per-item sheet. */
  alsoExport?: { kind: ExportKind; label: string }[];
  /** Products also take photos, which are files rather than rows. */
  photos?: boolean;
}) {
  const offered = await Promise.all(
    [...kinds, ...(photos ? (["photos"] as const) : [])].map(async (kind) =>
      (await mayImport(kind)) ? kind : null,
    ),
  );
  const usable = offered.filter((kind): kind is ImportKind => kind !== null);

  const join = returnHref.includes("?") ? "&" : "?";
  const href = (kind: ImportKind) => `${returnHref}${join}import=${kind}`;

  const forExport =
    exportKind === undefined ? TRANSFER[kinds[0]!].exportKind : exportKind;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {usable.length === 1 && (
        <ButtonLink href={href(usable[0]!)} scroll={false}>
          <UploadIcon size={15} />
          Import
        </ButtonLink>
      )}

      {usable.length > 1 && (
        <ImportMenu
          options={usable.map((kind) => ({
            href: href(kind),
            title: LABEL[kind],
            does: DOES[kind],
          }))}
        />
      )}

      {forExport && <ExportMenu kind={forExport} extra={alsoExport} />}
    </div>
  );
}

/** Photos are files rather than rows, so they are not in the TRANSFER table. */
const LABEL: Record<ImportKind, string> = {
  products: TRANSFER.products.title,
  clients: TRANSFER.clients.title,
  addresses: TRANSFER.addresses.title,
  approvedProducts: TRANSFER.approvedProducts.title,
  orders: TRANSFER.orders.title,
  priceSheet: TRANSFER.priceSheet.title,
  photos: "Product photos",
};

const DOES: Record<ImportKind, string> = {
  products: TRANSFER.products.does,
  clients: TRANSFER.clients.does,
  addresses: TRANSFER.addresses.does,
  approvedProducts: TRANSFER.approvedProducts.does,
  orders: TRANSFER.orders.does,
  priceSheet: TRANSFER.priceSheet.does,
  photos: "Many at once. The file name is the product code.",
};
