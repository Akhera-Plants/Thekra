-- Owner 2026-12-22: the member's gender (male | female), asked with «الفرائض»: «مانع شرعي» is offered to women only.
-- Additive only: one nullable column, no data rewritten. A client that does not send the field leaves it as stored.

-- AlterTable
ALTER TABLE "PracticeSettings" ADD COLUMN     "gender" TEXT;
