-- Run once on existing databases:  npx wrangler d1 execute demand-planning --remote --file=./db/migrations/003_sku_groups.sql -y
CREATE TABLE IF NOT EXISTS sku_groups (code TEXT PRIMARY KEY, group_id TEXT NOT NULL, updated_by TEXT, updated_at TEXT);
CREATE INDEX IF NOT EXISTS idx_groups ON sku_groups(group_id);
