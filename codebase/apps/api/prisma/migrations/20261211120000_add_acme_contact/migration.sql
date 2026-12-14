-- Acme's contact details, set in the admin panel (decision log, 11 Dec 2026).
--
-- Safe on a live database. Two new tables and an enum; nothing existing
-- changes. The inserts at the end copy the details the app has shown so far
-- (they were built into the app), so Contact Acme looks the same the moment
-- the app starts reading them from here. An Administrator corrects them on
-- the Contact details page.
-- CreateEnum
CREATE TYPE "ContactPointKind" AS ENUM ('phone', 'whatsapp', 'email');

-- CreateTable
CREATE TABLE "AcmeContact" (
    "id" TEXT NOT NULL DEFAULT 'acme',
    "heading" TEXT NOT NULL,
    "subheading" TEXT NOT NULL DEFAULT '',
    "hours" TEXT NOT NULL DEFAULT '',
    "office" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "updatedByName" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "AcmeContact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContactPoint" (
    "id" TEXT NOT NULL,
    "kind" "ContactPointKind" NOT NULL,
    "label" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "ContactPoint_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ContactPoint_position_idx" ON "ContactPoint"("position");


-- Today's details, as the app showed them.
INSERT INTO "AcmeContact" ("id", "heading", "subheading", "hours", "office", "updatedAt")
VALUES (
    'acme',
    'Acme Foods',
    'Customer Service & Orders Desk',
    'Sunday to Friday, 8:00 AM to 6:00 PM',
    'Dubai Investment Park, Dubai, UAE',
    now()
);

INSERT INTO "ContactPoint" ("id", "kind", "label", "value", "position") VALUES
    (gen_random_uuid()::text, 'phone', 'Main line', '+971 4 555 0101', 0),
    (gen_random_uuid()::text, 'whatsapp', 'Orders desk', '+971 50 555 0100', 1),
    (gen_random_uuid()::text, 'email', 'Orders', 'orders@acmefoods.example', 2);
