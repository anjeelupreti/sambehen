-- Bundled covers for the operator's games (public/brand/games in the web
-- app). Only fills a gap: a cover the master already uploaded stays.
UPDATE "games"
SET "image_url" = '/brand/games/' || lower("code") || '.webp'
WHERE "deleted_at" IS NULL
  AND "image_url" IS NULL
  AND "code" IN ('MILKYWAY', 'ORIONSTAR', 'JUWA', 'FIREKIRIN', 'VBLINK', 'GAMEVAULT', 'RIVERSWEEPS', 'BLUEDRAGON', 'VEGASSWEEPS', 'MRALLINONE', 'CASHFRENZY', 'VEGASROLL');
