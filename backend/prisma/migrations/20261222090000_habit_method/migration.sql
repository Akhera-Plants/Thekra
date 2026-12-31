-- «منهجية الزلّات» (owner 2026-12-21): additive and nullable, so older clients and rows keep working.
-- AlterTable
ALTER TABLE "HabitPlan" ADD COLUMN     "method" JSONB;

-- AlterTable
ALTER TABLE "HabitLog" ADD COLUMN     "slips" INTEGER;

-- CreateTable
CREATE TABLE "PracticeMethodSettings" (
    "id" TEXT NOT NULL,
    "config" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PracticeMethodSettings_pkey" PRIMARY KEY ("id")
);
