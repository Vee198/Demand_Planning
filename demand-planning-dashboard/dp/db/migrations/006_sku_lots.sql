-- 006_sku_lots.sql — ตาราง Lot / วันหมดอายุ ต่อ SKU (จาก Odoo Inventory > Stock on hand ผ่านปุ่ม "📤 Export ให้ dp" ในแท็บ ⏳ วันหมดอายุ ของ Auto_Approve_Odoo)
--
-- รันครั้งเดียว — **ตัวจริงคือ remote (Cloudflare)** แล้วค่อย deploy:
--   npx wrangler d1 execute demand-planning --remote --file=./db/migrations/006_sku_lots.sql -y
--   (ทดสอบในเครื่อง: เปลี่ยน --remote เป็น --local)
--
-- 1 แถว = บริษัท × รหัสสินค้า × lot × location · จับคู่กับ items ได้ 2 ทาง:
--   code         = SLC-MASTER-INV (items.code)          — สินค้า SLC ส่วนใหญ่
--   product_code = default_code ของ Odoo (items.inv_id)  — สินค้าที่ยังไม่มี ref_old_id และสินค้า Lumie ทั้งหมด
-- ข้อมูลชุดนี้ถูกแทนที่ทั้งก้อน "ต่อบริษัท" ทุกครั้งที่ import (ไม่ upsert รายแถว เพราะ lot ที่หมดไปแล้วต้องหายจากตาราง)
CREATE TABLE IF NOT EXISTS sku_lots (
  company      TEXT NOT NULL DEFAULT 'SLC',
  code         TEXT NOT NULL DEFAULT '',     -- SLC-MASTER-INV ('' ถ้า Odoo ไม่มี ref_old_id)
  product_code TEXT NOT NULL DEFAULT '',     -- default_code ของ Odoo = New Inventory ID
  product      TEXT,
  lot          TEXT NOT NULL,
  location     TEXT NOT NULL,
  qty          REAL DEFAULT 0,
  reserved     REAL DEFAULT 0,
  exp          TEXT,                         -- วันหมดอายุ YYYY-MM-DD (เวลาไทย)
  mfg          TEXT,                         -- วันผลิต
  in_date      TEXT,                         -- วันรับเข้า
  updated_at   TEXT,
  PRIMARY KEY (company, code, product_code, lot, location)
);
CREATE INDEX IF NOT EXISTS idx_lots_code ON sku_lots(company, code);
CREATE INDEX IF NOT EXISTS idx_lots_pcode ON sku_lots(company, product_code);
CREATE INDEX IF NOT EXISTS idx_lots_exp ON sku_lots(exp);
