-- 007_hot_indexes.sql — ดัชนีของเส้นทางที่ยิงถี่ที่สุด (18 ก.ย. 2569)
--
-- ทำไมต้องมี: PK ของ items คือ (company, whs, code) แต่ endpoint ที่บอทยิงเข้ามาทั้งหมด
-- (odoo-master, po-dates, forecast) ค้นด้วย (company, code) ไม่มี whs
-- SQLite จึงใช้ดัชนีได้แค่ prefix `company` แล้วสแกนทุกแถวของบริษัทนั้นต่อ 1 statement
--   master_sync : ~2,500 statement x 2,712 แถว  = ~6.8 ล้านแถวที่อ่าน ต่อการ sync 1 รอบ
--   forecast    : ~1,239 statement x 2,712 แถว  = ~3.4 ล้านแถว
-- ผลคือชนลิมิต "อ่าน 5 ล้านแถว/วัน" ของ D1 แผนฟรี แล้วทุก query ทั้งเว็บตอบ error
-- (เกิดขึ้นจริง 18 ก.ย. 2569 — หน้าเว็บโชว์ 0 SKU ทั้งที่ข้อมูลอยู่ครบ 2,712 SKU)
--
-- รันบน remote:  npx wrangler d1 execute demand-planning --remote --file=./db/migrations/007_hot_indexes.sql -y
-- (ไม่รันก็ได้ — โค้ดสร้างให้เองผ่าน ensureHotIndexes() ตอนมี request เข้ามาครั้งแรก)
CREATE INDEX IF NOT EXISTS idx_items_company_code ON items(company, code);
CREATE INDEX IF NOT EXISTS idx_items_company_inv  ON items(company, inv_id);
