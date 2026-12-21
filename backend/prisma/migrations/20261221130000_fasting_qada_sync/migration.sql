-- Owner round 8, R7: «قضاء الصيام» syncs with the account, in the settings record like the prayer plan («قضاء الفوائت»).
-- Additive only: one nullable column, no data rewritten. A client that does not send the field leaves it as stored.

-- AlterTable
ALTER TABLE "PracticeSettings" ADD COLUMN     "fastingQada" JSONB;
