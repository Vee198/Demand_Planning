-- Run once on existing databases:  npx wrangler d1 execute demand-planning --remote --file=./db/migrations/002_sku_media.sql -y
CREATE TABLE IF NOT EXISTS sku_media (
  whs TEXT NOT NULL, code TEXT NOT NULL, image TEXT, dims TEXT, updated_by TEXT, updated_at TEXT, PRIMARY KEY (whs, code)
);
