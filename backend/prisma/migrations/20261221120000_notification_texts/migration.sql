-- CreateTable
CREATE TABLE "NotificationText" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "live" JSONB,
    "draft" JSONB,
    "approvedAt" TIMESTAMP(3),
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NotificationText_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationKindSwitch" (
    "kind" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NotificationKindSwitch_pkey" PRIMARY KEY ("kind")
);

-- CreateIndex
CREATE INDEX "NotificationText_kind_sortOrder_idx" ON "NotificationText"("kind", "sortOrder");
