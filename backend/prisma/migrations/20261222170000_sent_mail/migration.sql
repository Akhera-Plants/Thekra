-- Round 10: which account messages were sent, to keep a share of the provider's daily limit for recovery. Additive only.
-- CreateTable
CREATE TABLE "SentMail" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SentMail_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SentMail_sentAt_idx" ON "SentMail"("sentAt");
