-- Demand Planning Dashboard — D1 schema
-- Run: npx wrangler d1 execute demand-planning --file=./db/schema.sql  (add --remote for production)

CREATE TABLE IF NOT EXISTS items (
  company        TEXT NOT NULL DEFAULT 'SLC',   -- SLC | Lumie — บริษัทเจ้าของสต็อกแถวนี้ (ดู migration 005: รหัสสินค้าซ้ำกันข้ามบริษัทได้)
  whs            TEXT NOT NULL,            -- EKW (warehouse) / TLH (hospital)
  code           TEXT NOT NULL,            -- SLC-MASTER-INV (IN000000xxx)
  inv_id         TEXT,                     -- New Inventory ID (FM1-80-...)
  name           TEXT,
  class          TEXT,
  uom            TEXT,
  supplier       TEXT,
  lt_days        REAL DEFAULT 0,           -- lead time (days) from sheet col AP
  active         TEXT,                     -- ACTIVE / INACTIVE / PHARMA / ยาควบคุม
  sheet_status   TEXT,                     -- OK / PLAN* / รอส่ง  (manual status from sheet col AO)
  pr_po          TEXT,                     -- PR & PO number (AL)
  pr_qty         REAL,                     -- QTY (AM)
  pr_date        TEXT,                     -- Date (AN) — วันที่เปิด PR/PO (order date)
  pr_eta         TEXT,                     -- วันที่คาดว่าของเข้าจริงจาก Odoo (date_planned) — ถ้ามีค่านี้ etaOf() ใช้ตรงๆ แทนการคำนวณ pr_date+lt_days (แม่นกว่า); ว่าง = ยังไม่เคย sync จาก Odoo หรือเพิ่ง import Excel ทับมาใหม่
  remark         TEXT,                     -- AT
  update_note    TEXT,                     -- AR
  whs_max        REAL,                     -- WHS Max Capacity (AQ)
  soh_ekw        REAL DEFAULT 0,
  soh_branch     REAL DEFAULT 0,
  soh_tlh        REAL DEFAULT 0,
  soh_tlh_branch REAL DEFAULT 0,
  soh_phm        REAL DEFAULT 0,
  exp_qty        REAL DEFAULT 0,           -- near-expired qty (AI)
  po_out_ekw     REAL DEFAULT 0,
  po_out_tlh     REAL DEFAULT 0,
  sheet_avg      REAL,                     -- AVG as computed in the sheet (S)
  sheet_total_months REAL,                 -- Total months as computed in the sheet (AK)
  cost           REAL,                     -- cost per unit (ex VAT)
  moq            REAL,
  mult           REAL,                     -- multiple qty
  capacity       REAL,                     -- supplier / storage capacity
  usage_json     TEXT DEFAULT '[]',        -- monthly usage oldest->newest, aligned with settings.months
  updated_at     TEXT,
  PRIMARY KEY (company, whs, code)
);
CREATE INDEX IF NOT EXISTS idx_items_class ON items(class);
CREATE INDEX IF NOT EXISTS idx_items_active ON items(active);
CREATE INDEX IF NOT EXISTS idx_items_company ON items(company);
-- (company, code) คือคีย์ที่ทุก endpoint ฝั่งบอทใช้ค้น แต่ไม่ใช่ prefix ของ PK (company, whs, code)
-- ถ้าไม่มีดัชนีนี้ แต่ละ UPDATE จะสแกนทุกแถวของบริษัทนั้น → ชนลิมิตการอ่านของ D1 (ดู 007_hot_indexes.sql)
CREATE INDEX IF NOT EXISTS idx_items_company_code ON items(company, code);
CREATE INDEX IF NOT EXISTS idx_items_company_inv  ON items(company, inv_id);

-- Per-SKU customisation by planners (overrides global defaults)
CREATE TABLE IF NOT EXISTS sku_settings (
  company       TEXT NOT NULL DEFAULT 'SLC',
  whs           TEXT NOT NULL,
  code          TEXT NOT NULL,
  settings_json TEXT NOT NULL DEFAULT '{}',   -- {avgWindow, avgMethod, safetyDays, ltDays, redDays, orangeDays, maxMonths, minQty, maxQty, includeBranch, ...}
  manual_status TEXT,                          -- planner decision: OK / PLAN / รอส่ง / HOLD
  note          TEXT,
  updated_by    TEXT,
  updated_at    TEXT,
  PRIMARY KEY (company, whs, code)
);

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS activity_log (
  id     INTEGER PRIMARY KEY AUTOINCREMENT,
  ts     TEXT NOT NULL,
  team   TEXT,
  action TEXT NOT NULL,
  target TEXT,
  detail TEXT,
  ip     TEXT,
  ua     TEXT
);
CREATE INDEX IF NOT EXISTS idx_log_ts ON activity_log(ts);

CREATE TABLE IF NOT EXISTS imports (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  ts         TEXT NOT NULL,
  source     TEXT,                          -- excel-upload / power-automate / graph / seed
  team       TEXT,
  items      INTEGER,
  usage_rows INTEGER,
  months     TEXT,                          -- JSON array of YYYY-MM covered
  note       TEXT
);

-- Product photo & physical size per SKU (uploaded by planners; base64 JPEG thumbnail ~20KB)
CREATE TABLE IF NOT EXISTS sku_media (
  company    TEXT NOT NULL DEFAULT 'SLC',
  whs        TEXT NOT NULL,
  code       TEXT NOT NULL,
  image      TEXT,                         -- data:image/jpeg;base64,...
  dims       TEXT,                         -- e.g. "กล่อง 30×20×15 cm / 2.5 kg / 1 ลัง = 50 ชิ้น"
  updated_by TEXT,
  updated_at TEXT,
  PRIMARY KEY (company, whs, code)
);

-- Substitute groups: SKUs in the same group can replace each other (demand & stock pooled)
CREATE TABLE IF NOT EXISTS sku_groups (
  company    TEXT NOT NULL DEFAULT 'SLC',
  code       TEXT NOT NULL,
  group_id   TEXT NOT NULL,
  updated_by TEXT,
  updated_at TEXT,
  PRIMARY KEY (company, code)
);
CREATE INDEX IF NOT EXISTS idx_groups ON sku_groups(group_id);

-- Lot / วันหมดอายุ ต่อ SKU (จาก Odoo ผ่าน Auto_Approve_Odoo → ปุ่ม "Export ให้ dp" ในแท็บ ⏳ วันหมดอายุ) — ดู db/migrations/006_sku_lots.sql
CREATE TABLE IF NOT EXISTS sku_lots (
  company      TEXT NOT NULL DEFAULT 'SLC',
  code         TEXT NOT NULL DEFAULT '',
  product_code TEXT NOT NULL DEFAULT '',
  product      TEXT,
  lot          TEXT NOT NULL,
  location     TEXT NOT NULL,
  qty          REAL DEFAULT 0,
  reserved     REAL DEFAULT 0,
  exp          TEXT,
  mfg          TEXT,
  in_date      TEXT,
  updated_at   TEXT,
  PRIMARY KEY (company, code, product_code, lot, location)
);
CREATE INDEX IF NOT EXISTS idx_lots_code ON sku_lots(company, code);
CREATE INDEX IF NOT EXISTS idx_lots_pcode ON sku_lots(company, product_code);
CREATE INDEX IF NOT EXISTS idx_lots_exp ON sku_lots(exp);
