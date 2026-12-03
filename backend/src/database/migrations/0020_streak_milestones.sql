ALTER TABLE "check_ins" DROP CONSTRAINT "chk_check_ins_streak_day";--> statement-breakpoint
ALTER TABLE "check_ins" DROP COLUMN "streak_day";--> statement-breakpoint
ALTER TABLE "check_ins" ADD CONSTRAINT "chk_check_ins_streak_length" CHECK ("check_ins"."streak_length" >= 1);