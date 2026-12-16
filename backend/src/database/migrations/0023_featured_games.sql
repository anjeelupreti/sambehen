ALTER TABLE "games" ADD COLUMN "is_featured" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- A starting set for the players' Home tab; the master changes it from Games.
UPDATE "games" SET "is_featured" = true
WHERE "deleted_at" IS NULL AND "is_active" AND "play_url" IS NOT NULL
  AND "code" IN ('MILKYWAY', 'JUWA', 'FIREKIRIN', 'GAMEVAULT', 'BLUEDRAGON', 'VEGASSWEEPS');
