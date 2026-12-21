-- «محاسبتي» (beta notes 2026-12): the weekly review day syncs with the practice settings; null = Friday.
ALTER TABLE "PracticeSettings" ADD COLUMN "reviewDay" INTEGER;
