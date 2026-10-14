-- CreateEnum
CREATE TYPE "RecordStatus" AS ENUM ('active', 'inactive');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('placed', 'acknowledged', 'dispatched', 'delivered');

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('Administrator', 'Sales', 'Operations');

-- CreateEnum
CREATE TYPE "Permission" AS ENUM ('manageProducts', 'manageClients', 'managePricing', 'viewOrders', 'updateOrderStatus', 'manageUsers');

-- CreateEnum
CREATE TYPE "AddressChange" AS ENUM ('created', 'updated', 'removed');

-- CreateTable
CREATE TABLE "Staff" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "permissions" "Permission"[],
    "status" "RecordStatus" NOT NULL DEFAULT 'active',
    "passwordSetAt" TIMESTAMPTZ(6),
    "lastSignInAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "Staff_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Client" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "contactName" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL DEFAULT '',
    "paymentTerms" TEXT NOT NULL DEFAULT '',
    "accountManagerId" TEXT,
    "status" "RecordStatus" NOT NULL DEFAULT 'active',
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "Client_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Address" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "line" TEXT NOT NULL,
    "area" TEXT NOT NULL DEFAULT '',
    "siteContact" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL DEFAULT '',
    "removedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "Address_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AddressVersion" (
    "id" TEXT NOT NULL,
    "addressId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "change" "AddressChange" NOT NULL,
    "label" TEXT NOT NULL,
    "line" TEXT NOT NULL,
    "area" TEXT NOT NULL DEFAULT '',
    "siteContact" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL DEFAULT '',
    "changedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "changedById" TEXT,
    "changedByName" TEXT NOT NULL,

    CONSTRAINT "AddressVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Product" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "brand" TEXT NOT NULL DEFAULT '',
    "division" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "packing" TEXT NOT NULL DEFAULT '',
    "unit" TEXT NOT NULL,
    "basePriceFils" INTEGER NOT NULL,
    "imageUrl" TEXT,
    "tag" TEXT,
    "moq" INTEGER,
    "status" "RecordStatus" NOT NULL DEFAULT 'active',
    "archivedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApprovedProduct" (
    "clientId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "clientPriceFils" INTEGER NOT NULL,
    "moq" INTEGER,
    "packing" TEXT,
    "unit" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ApprovedProduct_pkey" PRIMARY KEY ("clientId","productId")
);

-- CreateTable
CREATE TABLE "Order" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'placed',
    "clientId" TEXT NOT NULL,
    "addressId" TEXT,
    "addressVersionId" TEXT NOT NULL,
    "subtotalFils" INTEGER NOT NULL,
    "vatFils" INTEGER NOT NULL,
    "totalFils" INTEGER NOT NULL,
    "vatRateBps" INTEGER NOT NULL DEFAULT 500,
    "soNumber" TEXT,
    "placedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderLine" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "productId" TEXT,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "brand" TEXT NOT NULL DEFAULT '',
    "packing" TEXT NOT NULL DEFAULT '',
    "unit" TEXT NOT NULL,
    "imageUrl" TEXT,
    "quantity" INTEGER NOT NULL,
    "unitPriceFils" INTEGER NOT NULL,

    CONSTRAINT "OrderLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderEvent" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "byStaffId" TEXT,
    "byName" TEXT NOT NULL,
    "action" TEXT NOT NULL,

    CONSTRAINT "OrderEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Staff_email_key" ON "Staff"("email");

-- CreateIndex
CREATE INDEX "Staff_status_name_idx" ON "Staff"("status", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Client_code_key" ON "Client"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Client_email_key" ON "Client"("email");

-- CreateIndex
CREATE INDEX "Client_status_name_idx" ON "Client"("status", "name");

-- CreateIndex
CREATE INDEX "Client_accountManagerId_idx" ON "Client"("accountManagerId");

-- CreateIndex
CREATE INDEX "Address_clientId_removedAt_idx" ON "Address"("clientId", "removedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Address_clientId_label_key" ON "Address"("clientId", "label");

-- CreateIndex
CREATE INDEX "AddressVersion_addressId_changedAt_idx" ON "AddressVersion"("addressId", "changedAt");

-- CreateIndex
CREATE INDEX "AddressVersion_changedById_idx" ON "AddressVersion"("changedById");

-- CreateIndex
CREATE UNIQUE INDEX "AddressVersion_addressId_version_key" ON "AddressVersion"("addressId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "Product_code_key" ON "Product"("code");

-- CreateIndex
CREATE INDEX "Product_division_name_idx" ON "Product"("division", "name");

-- CreateIndex
CREATE INDEX "Product_division_status_idx" ON "Product"("division", "status");

-- CreateIndex
CREATE INDEX "Product_category_name_idx" ON "Product"("category", "name");

-- CreateIndex
CREATE INDEX "Product_status_name_idx" ON "Product"("status", "name");

-- CreateIndex
CREATE INDEX "Product_archivedAt_idx" ON "Product"("archivedAt");

-- CreateIndex
CREATE INDEX "ApprovedProduct_productId_idx" ON "ApprovedProduct"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "Order_reference_key" ON "Order"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "Order_soNumber_key" ON "Order"("soNumber");

-- CreateIndex
CREATE INDEX "Order_placedAt_idx" ON "Order"("placedAt" DESC);

-- CreateIndex
CREATE INDEX "Order_status_placedAt_idx" ON "Order"("status", "placedAt" DESC);

-- CreateIndex
CREATE INDEX "Order_clientId_placedAt_idx" ON "Order"("clientId", "placedAt" DESC);

-- CreateIndex
CREATE INDEX "Order_addressVersionId_idx" ON "Order"("addressVersionId");

-- CreateIndex
CREATE INDEX "Order_addressId_idx" ON "Order"("addressId");

-- CreateIndex
CREATE INDEX "OrderLine_productId_idx" ON "OrderLine"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "OrderLine_orderId_position_key" ON "OrderLine"("orderId", "position");

-- CreateIndex
CREATE INDEX "OrderEvent_orderId_at_idx" ON "OrderEvent"("orderId", "at");

-- CreateIndex
CREATE INDEX "OrderEvent_byStaffId_idx" ON "OrderEvent"("byStaffId");

-- AddForeignKey
ALTER TABLE "Client" ADD CONSTRAINT "Client_accountManagerId_fkey" FOREIGN KEY ("accountManagerId") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Address" ADD CONSTRAINT "Address_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AddressVersion" ADD CONSTRAINT "AddressVersion_addressId_fkey" FOREIGN KEY ("addressId") REFERENCES "Address"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AddressVersion" ADD CONSTRAINT "AddressVersion_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApprovedProduct" ADD CONSTRAINT "ApprovedProduct_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApprovedProduct" ADD CONSTRAINT "ApprovedProduct_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_addressId_fkey" FOREIGN KEY ("addressId") REFERENCES "Address"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_addressVersionId_fkey" FOREIGN KEY ("addressVersionId") REFERENCES "AddressVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderLine" ADD CONSTRAINT "OrderLine_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderLine" ADD CONSTRAINT "OrderLine_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderEvent" ADD CONSTRAINT "OrderEvent_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderEvent" ADD CONSTRAINT "OrderEvent_byStaffId_fkey" FOREIGN KEY ("byStaffId") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- CHECK constraints. Hand-written: Prisma has no @@check, and its diff engine
-- ignores check constraints, so these persist without causing drift.
--
-- Order_totals_consistent is the important one: the database itself refuses an
-- order whose stored total does not add up. Agreement with orderTotals() in
-- @app/contracts — the rounding rule — is pinned by a test, not by SQL.
--
-- If a future migration ever recreates one of these tables, re-add its
-- constraints.
-- ---------------------------------------------------------------------------

ALTER TABLE "Order"
  ADD CONSTRAINT "Order_totals_consistent" CHECK ("totalFils" = "subtotalFils" + "vatFils"),
  ADD CONSTRAINT "Order_money_nonneg"      CHECK ("subtotalFils" >= 0 AND "vatFils" >= 0 AND "totalFils" >= 0),
  ADD CONSTRAINT "Order_vat_rate_sane"     CHECK ("vatRateBps" BETWEEN 0 AND 10000);

ALTER TABLE "OrderLine"
  ADD CONSTRAINT "OrderLine_quantity_positive" CHECK ("quantity" > 0),
  ADD CONSTRAINT "OrderLine_price_nonneg"      CHECK ("unitPriceFils" >= 0),
  ADD CONSTRAINT "OrderLine_position_nonneg"   CHECK ("position" >= 0);

ALTER TABLE "Product"
  ADD CONSTRAINT "Product_price_nonneg" CHECK ("basePriceFils" >= 0),
  ADD CONSTRAINT "Product_moq_positive" CHECK ("moq" IS NULL OR "moq" > 0);

ALTER TABLE "ApprovedProduct"
  ADD CONSTRAINT "ApprovedProduct_price_nonneg" CHECK ("clientPriceFils" >= 0),
  ADD CONSTRAINT "ApprovedProduct_moq_positive" CHECK ("moq" IS NULL OR "moq" > 0);

ALTER TABLE "AddressVersion"
  ADD CONSTRAINT "AddressVersion_version_positive" CHECK ("version" >= 1);
