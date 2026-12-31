-- Owner 2026-12-22: a day that passed without the act keeps the later day it was done on, or the good deed done after the
-- slip («عودة»). Additive only: two nullable columns, no data rewritten. An app build that does not send them leaves them
-- as stored.

-- AlterTable
ALTER TABLE "HabitLog" ADD COLUMN     "madeUpOn" DATE,
ADD COLUMN     "madeUpBy" TEXT;
