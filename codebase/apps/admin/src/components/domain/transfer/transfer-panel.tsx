import { importKindSchema } from "@app/contracts";
import { TRANSFER, listClientOptions, listImportHistory } from "@/lib/data/transfer";
import { mayImport } from "@/app/(console)/_actions/transfer";
import { ImportDrawer } from "./import-drawer";
import { PhotoDrawer } from "./photo-drawer";

/**
 * Opens the import window when the URL asks for it.
 *
 * Mounted inside a Suspense boundary on each list screen, which is what
 * keeps the page itself prerenderable: the history and the client list are
 * request-time reads, and a read above the boundary would stop the whole
 * route rendering its shell ahead of time.
 *
 * An unknown or unpermitted `?import=` renders nothing rather than an error.
 * A stale bookmark or a pasted link is not a failure, and a person whose
 * permissions changed should find the window gone, not broken.
 */
export async function TransferPanel({
  param,
  returnHref,
  onlyClient,
}: {
  param: string | string[] | undefined;
  returnHref: string;
  /** Opened from one client's page: the import is confined to their rows. */
  onlyClient?: { code: string; name: string };
}) {
  const parsed = importKindSchema.safeParse(param);
  if (!parsed.success) return null;

  const kind = parsed.data;
  if (!(await mayImport(kind))) return null;

  const history = await listImportHistory(kind);

  if (kind === "photos") {
    return <PhotoDrawer returnHref={returnHref} history={history} />;
  }

  // Only Acme's price sheet needs somewhere to send an unmatched tab.
  const clients = kind === "priceSheet" ? await listClientOptions() : [];

  return (
    <ImportDrawer
      place={TRANSFER[kind]}
      returnHref={returnHref}
      history={history}
      clients={clients}
      onlyClient={onlyClient}
    />
  );
}
