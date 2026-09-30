-- 005_company.sql — รองรับ 2 บริษัท (SLC + Lumie) ในฐานข้อมูลเดียว
--
-- รันครั้งเดียวบนฐานข้อมูลที่มีอยู่แล้ว (ปิด Start-Dashboard.bat ก่อน):
--   cd ...\demand-planning-dashboard\dp
--   npx wrangler d1 execute demand-planning --local --file=./db/migrations/005_company.sql -y
--
-- ทำไมต้องเปลี่ยน PRIMARY KEY ไม่ใช่แค่เพิ่มคอลัมน์:
--   ไฟล์ Lumie ใช้ "Product Code" แบบ FGC-01-C26001-01 (รูปแบบเดียวกับคอลัมน์ New Inventory ID ของ SLC)
--   ไม่ใช่ SLC-MASTER-INV (IN000000xxx) ที่ dp ใช้เป็นกุญแจ → ตรวจแล้วพบ 38 รหัสที่ซ้ำกับ items.code ของ SLC
--   (36 รหัสอยู่คลัง EKW เหมือนกันเป๊ะ) ถ้า PK ยังเป็น (whs, code) เหมือนเดิม การ import Lumie จะเขียนทับ
--   แถวของ SLC หายไปเงียบๆ — จึงต้องมี company อยู่ในกุญแจ
--
-- ข้อมูลเดิมทั้งหมดถือเป็นของ SLC (company = 'SLC') · ค่าที่ทีมตั้งเอง (sku_settings / sku_media / sku_groups)
-- ถูกยกมาครบทุกแถวพร้อมกัน จึงไม่หลุดจาก SKU เดิม

PRAGMA foreign_keys = OFF;

-- ---------------------------------------------------------------- items
CREATE TABLE items_new (
  company        TEXT NOT NULL DEFAULT 'SLC',   -- SLC | Lumie  (บริษัทเจ้าของสต็อกแถวนี้)
  whs            TEXT NOT NULL,
  code           TEXT NOT NULL,
  inv_id         TEXT,
  name           TEXT,
  class          TEXT,
  uom            TEXT,
  supplier       TEXT,
  lt_days        REAL DEFAULT 0,
  active         TEXT,
  sheet_status   TEXT,
  pr_po          TEXT,
  pr_qty         REAL,
  pr_date        TEXT,
  pr_eta         TEXT,
  remark         TEXT,
  update_note    TEXT,
  whs_max        REAL,
  soh_ekw        REAL DEFAULT 0,
  soh_branch     REAL DEFAULT 0,
  soh_tlh        REAL DEFAULT 0,
  soh_tlh_branch REAL DEFAULT 0,
  soh_phm        REAL DEFAULT 0,
  exp_qty        REAL DEFAULT 0,
  po_out_ekw     REAL DEFAULT 0,
  po_out_tlh     REAL DEFAULT 0,
  sheet_avg      REAL,
  sheet_total_months REAL,
  cost           REAL,
  moq            REAL,
  mult           REAL,
  capacity       REAL,
  usage_json     TEXT DEFAULT '[]',
  updated_at     TEXT,
  PRIMARY KEY (company, whs, code)
);
INSERT INTO items_new (company, whs, code, inv_id, name, class, uom, supplier, lt_days, active, sheet_status,
  pr_po, pr_qty, pr_date, pr_eta, remark, update_note, whs_max, soh_ekw, soh_branch, soh_tlh, soh_tlh_branch,
  soh_phm, exp_qty, po_out_ekw, po_out_tlh, sheet_avg, sheet_total_months, cost, moq, mult, capacity, usage_json, updated_at)
SELECT 'SLC', whs, code, inv_id, name, class, uom, supplier, lt_days, active, sheet_status,
  pr_po, pr_qty, pr_date, pr_eta, remark, update_note, whs_max, soh_ekw, soh_branch, soh_tlh, soh_tlh_branch,
  soh_phm, exp_qty, po_out_ekw, po_out_tlh, sheet_avg, sheet_total_months, cost, moq, mult, capacity, usage_json, updated_at
FROM items;
DROP TABLE items;
ALTER TABLE items_new RENAME TO items;
CREATE INDEX IF NOT EXISTS idx_items_class ON items(class);
CREATE INDEX IF NOT EXISTS idx_items_active ON items(active);
CREATE INDEX IF NOT EXISTS idx_items_company ON items(company);

-- ---------------------------------------------------------------- sku_settings (ค่าที่ทีมตั้งเองต่อ SKU)
CREATE TABLE sku_settings_new (
  company       TEXT NOT NULL DEFAULT 'SLC',
  whs           TEXT NOT NULL,
  code          TEXT NOT NULL,
  settings_json TEXT NOT NULL DEFAULT '{}',
  manual_status TEXT,
  note          TEXT,
  updated_by    TEXT,
  updated_at    TEXT,
  PRIMARY KEY (company, whs, code)
);
INSERT INTO sku_settings_new (company, whs, code, settings_json, manual_status, note, updated_by, updated_at)
SELECT 'SLC', whs, code, settings_json, manual_status, note, updated_by, updated_at FROM sku_settings;
DROP TABLE sku_settings;
ALTER TABLE sku_settings_new RENAME TO sku_settings;

-- ---------------------------------------------------------------- sku_media (รูป + ขนาด)
CREATE TABLE sku_media_new (
  company    TEXT NOT NULL DEFAULT 'SLC',
  whs        TEXT NOT NULL,
  code       TEXT NOT NULL,
  image      TEXT,
  dims       TEXT,
  updated_by TEXT,
  updated_at TEXT,
  PRIMARY KEY (company, whs, code)
);
INSERT INTO sku_media_new (company, whs, code, image, dims, updated_by, updated_at)
SELECT 'SLC', whs, code, image, dims, updated_by, updated_at FROM sku_media;
DROP TABLE sku_media;
ALTER TABLE sku_media_new RENAME TO sku_media;

-- ---------------------------------------------------------------- sku_groups (กลุ่มสินค้าทดแทน)
-- กลุ่มทดแทนใช้ข้ามบริษัทไม่ได้ (คนละสต็อก คนละนิติบุคคล) จึงมี company ในกุญแจด้วย
CREATE TABLE sku_groups_new (
  company    TEXT NOT NULL DEFAULT 'SLC',
  code       TEXT NOT NULL,
  group_id   TEXT NOT NULL,
  updated_by TEXT,
  updated_at TEXT,
  PRIMARY KEY (company, code)
);
INSERT INTO sku_groups_new (company, code, group_id, updated_by, updated_at)
SELECT 'SLC', code, group_id, updated_by, updated_at FROM sku_groups;
DROP TABLE sku_groups;
ALTER TABLE sku_groups_new RENAME TO sku_groups;
CREATE INDEX IF NOT EXISTS idx_groups ON sku_groups(group_id);

-- ---------------------------------------------------------------- เดือนแยกรายบริษัท
-- settings.months เดิม = เดือนของ SLC (ตอนนั้นมีบริษัทเดียว) → ย้ายเข้า settings.monthsBy ให้ label กราฟ/heatmap
-- ของ SLC ยังถูกต้องหลัง import ไฟล์ Lumie (ซึ่งมีเดือนคนละชุด) · ใช้การต่อสตริงธรรมดา ไม่พึ่งฟังก์ชัน JSON
INSERT INTO settings (key, value)
  SELECT 'monthsBy', '{"SLC":' || value || '}' FROM settings WHERE key = 'months'
  ON CONFLICT(key) DO UPDATE SET value = excluded.value;

PRAGMA foreign_keys = ON;
