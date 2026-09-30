-- Run once on existing databases:  npx wrangler d1 execute demand-planning --local --file=./db/migrations/004_pr_eta.sql -y
-- เพิ่มคอลัมน์ pr_eta = วันที่คาดว่าของเข้าจริงจาก Odoo (purchase.order.line.date_planned)
-- ต่างจาก pr_date (วันที่เปิด PR/PO) ตรงที่ pr_eta เป็นวันที่ ETA จริงที่ Odoo คำนวณ/ผู้ขายยืนยัน ไม่ใช่ค่าประมาณจาก pr_date+lt_days
ALTER TABLE items ADD COLUMN pr_eta TEXT;
