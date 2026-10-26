import { Dialog } from "@/components/ui/overlay";
import { getProduct } from "@/lib/data";
import { PhotoEditor } from "./photo-editor";

/**
 * The photo window, opened from the thumbnail on a product's Details tab.
 *
 * A dialog rather than a second drawer: it is a short task on top of the
 * product already open behind it, and closing it returns to that product
 * rather than to the catalogue.
 *
 * Like every other overlay here it is the URL that opens it (`&photo=1`), so
 * the server renders it and Back closes it. What the window holds while it is
 * open — the chosen file, where the crop sits — is browser state and does not
 * survive a refresh, which is the honest behaviour for a file picker.
 */
export async function PhotoDialog({
  productId,
  returnHref,
}: {
  productId: string;
  /** The product panel underneath, which is where closing goes. */
  returnHref: string;
}) {
  const product = await getProduct(productId);
  if (!product) return null;

  return (
    <Dialog title="Product photo" returnHref={returnHref}>
      <PhotoEditor
        productId={product.id}
        productName={product.name}
        currentUrl={product.imageUrl ?? null}
        returnHref={returnHref}
      />
    </Dialog>
  );
}
