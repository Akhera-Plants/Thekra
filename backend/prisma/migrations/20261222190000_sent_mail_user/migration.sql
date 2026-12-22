-- Round 10: whose message it was, so one account cannot use up the share of «تغيّرت كلمة المرور». Additive only.
-- AlterTable
ALTER TABLE "SentMail" ADD COLUMN     "userId" TEXT;

-- AddForeignKey
ALTER TABLE "SentMail" ADD CONSTRAINT "SentMail_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
