-- CreateEnum
CREATE TYPE "PushPlatform" AS ENUM ('android', 'ios');

-- CreateEnum
CREATE TYPE "OrderNotificationKind" AS ENUM ('placed', 'acknowledged', 'revised', 'dispatched', 'delivered');

-- CreateEnum
CREATE TYPE "NotificationStatus" AS ENUM ('pending', 'sent', 'failed');

-- CreateTable
CREATE TABLE "ClientDevice" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "platform" "PushPlatform" NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ClientDevice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderNotification" (
    "id" TEXT NOT NULL,
    "orderEventId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "kind" "OrderNotificationKind" NOT NULL,
    "reference" TEXT NOT NULL,
    "status" "NotificationStatus" NOT NULL DEFAULT 'pending',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "claimedUntil" TIMESTAMPTZ(6),
    "sentAt" TIMESTAMPTZ(6),
    "deviceCount" INTEGER NOT NULL DEFAULT 0,
    "tickets" JSONB,
    "receiptsCheckedAt" TIMESTAMPTZ(6),
    "lastError" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderNotification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ClientDevice_sessionId_key" ON "ClientDevice"("sessionId");

-- CreateIndex
CREATE UNIQUE INDEX "ClientDevice_token_key" ON "ClientDevice"("token");

-- CreateIndex
CREATE INDEX "ClientDevice_clientId_idx" ON "ClientDevice"("clientId");

-- CreateIndex
CREATE UNIQUE INDEX "OrderNotification_orderEventId_key" ON "OrderNotification"("orderEventId");

-- CreateIndex
CREATE INDEX "OrderNotification_status_nextAttemptAt_idx" ON "OrderNotification"("status", "nextAttemptAt");

-- CreateIndex
CREATE INDEX "OrderNotification_clientId_idx" ON "OrderNotification"("clientId");

-- AddForeignKey
ALTER TABLE "ClientDevice" ADD CONSTRAINT "ClientDevice_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClientDevice" ADD CONSTRAINT "ClientDevice_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "Session"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderNotification" ADD CONSTRAINT "OrderNotification_orderEventId_fkey" FOREIGN KEY ("orderEventId") REFERENCES "OrderEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderNotification" ADD CONSTRAINT "OrderNotification_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
