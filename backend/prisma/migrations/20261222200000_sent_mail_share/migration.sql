-- Round 10: a row names the share it counts in, not the message. «SentMail» is new in this release and holds one day of
-- rows, so nothing reads the old name.
-- AlterTable
ALTER TABLE "SentMail" RENAME COLUMN "kind" TO "share";
