ALTER TABLE "games" ADD COLUMN "screenshots" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
-- The bundled screenshots, for games that have none yet.
UPDATE "games" SET "screenshots" = ARRAY['/brand/games/shots/milkyway-1.webp', '/brand/games/shots/milkyway-2.webp']
WHERE "code" = 'MILKYWAY' AND "deleted_at" IS NULL AND cardinality("screenshots") = 0;
--> statement-breakpoint
UPDATE "games" SET "screenshots" = ARRAY['/brand/games/shots/orionstar-1.webp', '/brand/games/shots/orionstar-2.webp']
WHERE "code" = 'ORIONSTAR' AND "deleted_at" IS NULL AND cardinality("screenshots") = 0;
--> statement-breakpoint
UPDATE "games" SET "screenshots" = ARRAY['/brand/games/shots/juwa-1.webp', '/brand/games/shots/juwa-2.webp', '/brand/games/shots/juwa-3.webp']
WHERE "code" = 'JUWA' AND "deleted_at" IS NULL AND cardinality("screenshots") = 0;
--> statement-breakpoint
UPDATE "games" SET "screenshots" = ARRAY['/brand/games/shots/firekirin-1.webp', '/brand/games/shots/firekirin-2.webp', '/brand/games/shots/firekirin-3.webp']
WHERE "code" = 'FIREKIRIN' AND "deleted_at" IS NULL AND cardinality("screenshots") = 0;
--> statement-breakpoint
UPDATE "games" SET "screenshots" = ARRAY['/brand/games/shots/vblink-1.webp', '/brand/games/shots/vblink-2.webp', '/brand/games/shots/vblink-3.webp']
WHERE "code" = 'VBLINK' AND "deleted_at" IS NULL AND cardinality("screenshots") = 0;
--> statement-breakpoint
UPDATE "games" SET "screenshots" = ARRAY['/brand/games/shots/gamevault-1.webp', '/brand/games/shots/gamevault-2.webp', '/brand/games/shots/gamevault-3.webp']
WHERE "code" = 'GAMEVAULT' AND "deleted_at" IS NULL AND cardinality("screenshots") = 0;
--> statement-breakpoint
UPDATE "games" SET "screenshots" = ARRAY['/brand/games/shots/bluedragon-1.webp', '/brand/games/shots/bluedragon-2.webp', '/brand/games/shots/bluedragon-3.webp']
WHERE "code" = 'BLUEDRAGON' AND "deleted_at" IS NULL AND cardinality("screenshots") = 0;
--> statement-breakpoint
UPDATE "games" SET "screenshots" = ARRAY['/brand/games/shots/vegassweeps-1.webp', '/brand/games/shots/vegassweeps-2.webp', '/brand/games/shots/vegassweeps-3.webp']
WHERE "code" = 'VEGASSWEEPS' AND "deleted_at" IS NULL AND cardinality("screenshots") = 0;
--> statement-breakpoint
UPDATE "games" SET "screenshots" = ARRAY['/brand/games/shots/mrallinone-1.webp', '/brand/games/shots/mrallinone-2.webp']
WHERE "code" = 'MRALLINONE' AND "deleted_at" IS NULL AND cardinality("screenshots") = 0;
--> statement-breakpoint
UPDATE "games" SET "screenshots" = ARRAY['/brand/games/shots/vegasroll-1.webp', '/brand/games/shots/vegasroll-2.webp']
WHERE "code" = 'VEGASROLL' AND "deleted_at" IS NULL AND cardinality("screenshots") = 0;
