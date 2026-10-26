# A product's photo can be changed from its own panel

**Date:** 26 Oct 2026 · **With:** internal (design) · **Channel:** internal

## Summary

Until now the only way to set a product photo was the bulk upload, which matches
file names to product codes. Editing one product let you change every field
except its picture. The photo on the Details tab is now the way in: click it,
choose a file, crop it square, look at the result, keep it.

Built in two passes. This records the first — the journey and the API behind it.
The second puts the bytes somewhere they survive a deploy, which is
[Blob Storage for product photos](../../infra/decision-log/2026-10-26-blob-storage.md).

## Decisions

### D1 · Three steps, and only the last one changes the product
- **Decision:** `POST photos/products/:id/source` takes the file,
  `…/crop` cuts a square and returns it, `…` (no suffix) cuts the same square
  and saves it to `Product.imageUrl`.
- **Why three:** the brief asks the user to "verify the final state of the image
  post modifications". A review screen is only honest if it shows the bytes that
  will be saved, produced by the code that will save them — not the browser's
  own rendering of its own crop.
- **Why the last step re-cuts rather than trusting a key:** the browser would
  otherwise hand back a storage key, and any caller could then point any product
  at any stored bytes. Cropping is deterministic and the store is
  content-addressed, so re-cutting writes the identical key the review screen
  already showed and costs nothing.
- **Status:** ✅ Agreed

### D2 · A drag-and-zoom crop, not the bulk upload's nine-point picker
- **Decision:** a square frame the user drags the photo inside, with a zoom
  slider. The crop is sent as a rectangle in the source image's own pixels.
- **Why not reuse:** the bulk flow offers nine fixed positions plus "subject",
  chosen deliberately to avoid building a drag-and-zoom canvas for forty photos
  at a time. Editing **one** product is the case that justifies it, and the brief
  asks for what "modern web platforms" do.
- **What this leaves:** two crop vocabularies in one product. Acceptable while
  they serve different jobs — bulk is triage, this is attention. If the nine-point
  picker ever feels wrong in the bulk flow, this is the thing to replace it with.
- **Status:** ✅ Agreed

### D3 · The upload stores a bounded working copy, not the original
- **Decision:** the file is re-encoded to a WebP bounded to 1600px on its long
  edge, EXIF-rotated once, and that is what the crop UI draws and the crop
  coordinates refer to.
- **Why:** the crop frame must not pull a 12 MB phone photo over the wire;
  the media route serves one content type; and rotating up front means the
  coordinates the browser sends describe the same picture the server will cut.
  Rotating *after* cropping is the classic version of this bug.
- **Status:** ✅ Agreed

### D4 · An out-of-bounds crop is corrected, not refused
- **Decision:** a crop that hangs over an edge is clamped back inside.
- **Why:** the browser works in CSS pixels and rounds. A one-pixel overhang is an
  off-by-one, not an attack, and sharp throws on it. A 400 the user cannot act on
  would be the worst of both.
- **Status:** ✅ Agreed

## Open questions

- Photos uploaded and then abandoned are orphans in the store. Same bargain the
  bulk import already makes, and the same answer: they are small, and sweeping
  them is its own job.
- A product with no photo shows the gradient placeholder and the same click
  target. Nothing yet **removes** a photo once set.

## Next steps

- Pass 2: Blob Storage, per the infra entry above. Until it lands, a photo
  uploaded to the deployed environment does not survive a revision roll.
