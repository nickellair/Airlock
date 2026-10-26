# Blob Storage for product photos

**Date:** 26 Oct 2026 · **With:** internal (engineering) · **Channel:** internal

## Summary

Product photos get a Storage Account with a blob container, and `PhotoStorage`
gets its second adapter. This closes
[the API deployment entry's D3](2026-10-22-api-deployment.md), which deferred
photo storage and set its own exit condition: *"before anyone uploads a photo
they expect to keep"*. The
[product photo upload](../../wiki/decision-log/2026-10-26-product-photo-upload.md)
feature is that moment.

## Decisions

### D1 · Azure Blob Storage replaces the container's filesystem
- **Decision:** add a Storage Account and a private blob container to
  `infra/main.bicep`, and a Blob adapter behind the existing `PhotoStorage` port.
- **What is broken today, not merely fragile:** `MEDIA_ROOT` is `/tmp/acme-media`
  inside the container, and the API runs `minReplicas: 1, maxReplicas: 2`. Two
  replicas are two separate `/tmp` directories, so **a photo uploaded through one
  replica is a 404 through the other** — a live correctness bug under any load
  that triggers a second replica, not just a durability problem. Every photo also
  vanishes on each revision roll, while `Product.imageUrl` keeps pointing at it.
- **Why the port makes this small:** `PhotoStorage` is already `put`/`read`/
  `urlFor` over content-addressed keys. The filesystem adapter stays for local
  development; nothing above the port changes.
- **Status:** ✅ Agreed

### D2 · The API's managed identity reads and writes it, not a connection string
- **Decision:** grant `id-airlock-api-*` **Storage Blob Data Contributor** on the
  container and authenticate with the managed identity.
- **Why:** the identity exists and is already the thing that pulls images. A
  connection string would be a fourth secret to rotate, and account keys cannot
  be scoped to one container.
- **Cost, stated plainly:** `infra/main.bicep` then creates a **third** role
  assignment, so it still must be deployed by a human with Owner —
  Contributor cannot write role assignments. That constraint does not change;
  it gets one line longer.
- **Status:** ✅ Agreed

### D3 · The container stays private; the API keeps serving the bytes
- **Decision:** no public blob access, no SAS URLs, no CDN. `GET media/products/*key`
  continues to serve photos, reading from Blob instead of disk.
- **Why:** `imageUrl` values already stored in the database are API-relative paths.
  Public blob URLs would mean a migration of every existing row, a second hostname
  in the admin's image config, and a public surface with no way to revoke a leaked
  URL. The route is already cached `immutable` and the key is a content hash, so
  the proxy costs one hop and nothing else.
- **The exit, if photo traffic ever justifies it:** front the container with a CDN
  and store absolute URLs for *new* photos only — the key is content-addressed, so
  old and new can coexist without a backfill.
- **Status:** ✅ Agreed

## Open questions

- Storage is cheap but not free, and the Free Trial deadline now covers photos as
  well as the database. The restore story for blobs is a separate question from
  `pg_dump`.
- Orphaned photos — uploaded, never applied — accumulate in the container. Blob
  lifecycle management can expire them by age, which is a cheaper answer than
  application code.

## Next steps

- Add the Storage Account, container and role assignment to `infra/main.bicep`.
- Write the Blob adapter and select it by configuration, so local development
  keeps using the filesystem.
- Update `infra/README.md`'s "What is deliberately missing", and the header
  comment in `main.bicep` that still says photo storage is absent.
- Mark D3 of the 22 Oct entry superseded by this one.
