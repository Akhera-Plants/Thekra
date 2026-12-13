-- CreateEnum
CREATE TYPE "BetaNoteKind" AS ENUM ('LOOK', 'WORDING', 'BUG', 'IDEA');

-- CreateEnum
CREATE TYPE "BetaNoteStatus" AS ENUM ('NEW', 'IN_PROGRESS', 'DONE', 'DEFERRED');

-- CreateTable
CREATE TABLE "BetaNote" (
    "id" TEXT NOT NULL,
    "deviceKey" TEXT NOT NULL,
    "writerKey" TEXT NOT NULL,
    "userId" TEXT,
    "platform" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "kind" "BetaNoteKind" NOT NULL,
    "body" TEXT NOT NULL,
    "anchors" JSONB NOT NULL,
    "viewport" JSONB,
    "appVersion" TEXT,
    "screenshot" BYTEA,
    "screenshotType" TEXT,
    "screenshotAt" TIMESTAMP(3),
    "status" "BetaNoteStatus" NOT NULL DEFAULT 'NEW',
    "ownerNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BetaNote_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BetaNote_deviceKey_createdAt_idx" ON "BetaNote"("deviceKey", "createdAt");

-- CreateIndex
CREATE INDEX "BetaNote_writerKey_createdAt_idx" ON "BetaNote"("writerKey", "createdAt");

-- CreateIndex
CREATE INDEX "BetaNote_screenshotAt_idx" ON "BetaNote"("screenshotAt");

-- CreateIndex
CREATE INDEX "BetaNote_userId_createdAt_idx" ON "BetaNote"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "BetaNote_status_createdAt_idx" ON "BetaNote"("status", "createdAt");

-- CreateIndex
CREATE INDEX "BetaNote_createdAt_idx" ON "BetaNote"("createdAt");

-- AddForeignKey
ALTER TABLE "BetaNote" ADD CONSTRAINT "BetaNote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

