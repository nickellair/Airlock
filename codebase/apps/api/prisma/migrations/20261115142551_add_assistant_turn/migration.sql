-- CreateEnum
CREATE TYPE "AssistantTurnStatus" AS ENUM ('pending', 'ok', 'refused', 'unavailable');

-- CreateTable
CREATE TABLE "AssistantTurn" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "sessionId" TEXT,
    "at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "AssistantTurnStatus" NOT NULL DEFAULT 'pending',
    "message" TEXT NOT NULL,
    "history" JSONB NOT NULL,
    "cart" JSONB NOT NULL,
    "toolCalls" JSONB NOT NULL DEFAULT '[]',
    "modelOutput" JSONB NOT NULL DEFAULT '[]',
    "verdict" TEXT NOT NULL DEFAULT '',
    "turn" JSONB,
    "model" TEXT NOT NULL DEFAULT '',
    "promptVersion" TEXT NOT NULL DEFAULT '',
    "latencyMs" INTEGER,

    CONSTRAINT "AssistantTurn_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AssistantTurn_clientId_at_idx" ON "AssistantTurn"("clientId", "at" DESC);

-- CreateIndex
CREATE INDEX "AssistantTurn_at_idx" ON "AssistantTurn"("at");

-- CreateIndex
CREATE INDEX "AssistantTurn_sessionId_idx" ON "AssistantTurn"("sessionId");

-- AddForeignKey
ALTER TABLE "AssistantTurn" ADD CONSTRAINT "AssistantTurn_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssistantTurn" ADD CONSTRAINT "AssistantTurn_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "Session"("id") ON DELETE SET NULL ON UPDATE CASCADE;
