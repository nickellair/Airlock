-- CreateEnum
CREATE TYPE "SignInMethod" AS ENUM ('code', 'password');

-- CreateEnum
CREATE TYPE "Theme" AS ENUM ('light', 'semi-dark', 'dark');

-- AlterTable
ALTER TABLE "Staff" ADD COLUMN     "invitedAt" TIMESTAMPTZ(6),
ADD COLUMN     "passwordHash" TEXT,
ADD COLUMN     "theme" "Theme" NOT NULL DEFAULT 'light';

-- CreateTable
CREATE TABLE "SignInCode" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "staffId" TEXT,
    "clientId" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "usedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SignInCode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "staffId" TEXT,
    "clientId" TEXT,
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "lastSeenAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMPTZ(6),
    "userAgent" TEXT NOT NULL DEFAULT '',
    "ip" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SignInEvent" (
    "id" TEXT NOT NULL,
    "staffId" TEXT,
    "clientId" TEXT,
    "email" TEXT NOT NULL,
    "method" "SignInMethod" NOT NULL,
    "succeeded" BOOLEAN NOT NULL,
    "reason" TEXT NOT NULL DEFAULT '',
    "device" TEXT NOT NULL DEFAULT '',
    "userAgent" TEXT NOT NULL DEFAULT '',
    "ip" TEXT NOT NULL DEFAULT '',
    "location" TEXT NOT NULL DEFAULT '',
    "at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SignInEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SignInCode_email_createdAt_idx" ON "SignInCode"("email", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "SignInCode_staffId_idx" ON "SignInCode"("staffId");

-- CreateIndex
CREATE INDEX "SignInCode_clientId_idx" ON "SignInCode"("clientId");

-- CreateIndex
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "Session"("tokenHash");

-- CreateIndex
CREATE INDEX "Session_staffId_idx" ON "Session"("staffId");

-- CreateIndex
CREATE INDEX "Session_clientId_idx" ON "Session"("clientId");

-- CreateIndex
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

-- CreateIndex
CREATE INDEX "SignInEvent_staffId_at_idx" ON "SignInEvent"("staffId", "at" DESC);

-- CreateIndex
CREATE INDEX "SignInEvent_clientId_at_idx" ON "SignInEvent"("clientId", "at" DESC);

-- CreateIndex
CREATE INDEX "SignInEvent_at_idx" ON "SignInEvent"("at" DESC);

-- AddForeignKey
ALTER TABLE "SignInCode" ADD CONSTRAINT "SignInCode_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SignInCode" ADD CONSTRAINT "SignInCode_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SignInEvent" ADD CONSTRAINT "SignInEvent_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SignInEvent" ADD CONSTRAINT "SignInEvent_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CHECK constraints. Hand-written: Prisma has no @@check, and its diff engine
-- ignores them, so they do not show up as drift.

-- Every auth row belongs to exactly one kind of account. Without this, a row
-- with neither id is an orphan nobody can sign in as, and a row with both is
-- a sign-in that could resolve to either — the kind of ambiguity that becomes
-- a privacy bug rather than an error.
-- A code may have no subject at all: a request for an address with no account
-- is still recorded, so that traffic is visible. What it may never have is
-- both.
ALTER TABLE "SignInCode"
  ADD CONSTRAINT "SignInCode_one_subject"
  CHECK (NOT ("staffId" IS NOT NULL AND "clientId" IS NOT NULL));

-- A session always has a subject: unlike a code, there is no "sent to an
-- address nobody has" case to allow for.
ALTER TABLE "Session"
  ADD CONSTRAINT "Session_one_subject"
  CHECK (("staffId" IS NULL) <> ("clientId" IS NULL));

ALTER TABLE "SignInCode"
  ADD CONSTRAINT "SignInCode_attempts_nonneg" CHECK ("attempts" >= 0);

-- A failure must say why, and a success must not pretend there was a reason.
ALTER TABLE "SignInEvent"
  ADD CONSTRAINT "SignInEvent_reason_when_failed"
  CHECK ("succeeded" = ("reason" = ''));
