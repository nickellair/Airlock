-- Favourites in the customer app (7 Dec 2026): the products a client has
-- marked with a heart, one list per client account.
--
-- Safe on a live database. A new, empty table; nothing existing changes.

-- CreateTable
CREATE TABLE "ClientFavourite" (
    "clientId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClientFavourite_pkey" PRIMARY KEY ("clientId","productId")
);

-- AddForeignKey
ALTER TABLE "ClientFavourite" ADD CONSTRAINT "ClientFavourite_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientFavourite" ADD CONSTRAINT "ClientFavourite_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

