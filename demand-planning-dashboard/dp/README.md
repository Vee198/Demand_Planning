# Demand Planning Dashboard (SLC)


> **🚨 30 ก.ย. 2569 — เลิกใช้ Cloudflare แล้ว รันในเครื่องเท่านั้น** (บริษัทห้ามเอาข้อมูลออกนอก)
> ดับเบิลคลิก `Start-Dashboard.bat` → `http://localhost:8787` · ต้องมี Node.js ≥ 22.5 · ข้อมูลอยู่ที่ `data/dp.sqlite` (สำรองรายวันที่ `data/backups/`)
> ขั้นตอน `wrangler` / `deploy` / D1 ด้านล่างเป็นของเดิม ใช้ไม่ได้แล้ว — รายละเอียดใน `CLAUDE.md` หัวข้อ 🚨 และ 🏠

เว็บแอปสำหรับทีม Demand Planning — แทนการไล่ดูทีละแถวใน Google Sheet / Excel "Master (new UOM) #2"
ระบบอ่านข้อมูลชุดเดิมของทีม แล้วคำนวณ AVG, เหลือใช้กี่วัน, ROP, จำนวนที่ควรสั่ง และให้สีสถานะอัตโนมัติ (แดง/ส้ม/เหลือง/เขียว/น้ำเงิน/เทา) ปรับค่าได้ทั้งค่ากลางและราย SKU

**Stack:** Cloudflare Workers (Node.js-compatible) + Hono + D1 (SQLite) + Static Assets · Frontend vanilla JS + Chart.js

> **8 ก.ย. 2569 — เว็บนี้ใช้งานจริงผ่าน Cloudflare** (`npx wrangler deploy`) ส่วน `Start-Dashboard.bat` ใช้รันในเครื่องไว้ทดสอบ
> **ข้อมูลของ 2 ที่นี้แยกกันคนละชุด** (D1 remote vs local) และแก้โค้ดแล้วต้อง deploy ทุกครั้งถึงจะเห็นผลบนเว็บจริง
> เปิดใช้งาน: ดับเบิลคลิก **`Start-Dashboard.bat`** ในโฟลเดอร์นี้ → รอเบราว์เซอร์เปิด `http://localhost:8787` เอง → login ด้วย PIN ตามปกติ
> ต้องเปิดหน้าต่าง console ที่เด้งขึ้นมาค้างไว้ตลอดเวลาที่ใช้งาน (ปิด = server หยุด) ข้อมูลอยู่ในเครื่องนี้เครื่องเดียว
> **ห้ามดับเบิลคลิกเปิด `public/index.html` ตรงๆ — ใช้ไม่ได้เด็ดขาด** ต้องมี server คุยกับฐานข้อมูลเสมอ (login, แก้ค่า SKU, log)

---

## 1. โครงสร้างโปรเจกต์

```
├── src/
│   ├── index.js        # Worker: API ทั้งหมด (login/items/settings/logs/import) + cron
│   ├── pins.js         # ★ PIN และทีม (แก้ที่นี่)
│   └── graph.js        # (Phase 2) ดึงไฟล์จาก SharePoint ผ่าน Microsoft Graph
├── public/             # Frontend (เสิร์ฟเป็น static assets)
│   ├── index.html · css/app.css · js/app.js
│   ├── js/calc.js      # ★ สูตรคำนวณทั้งหมด (ใช้ร่วมกัน server + browser)
│   ├── js/parser.js    # ★ ตัวอ่าน sheet Master → JSON (ใช้ร่วมกัน browser + Graph + Office Script)
│   └── vendor/         # chart.js, SheetJS (copy อัตโนมัติตอน npm install)
├── db/schema.sql       # ตาราง D1  (+ db/migrations/ สำหรับ DB ที่มีอยู่แล้ว)
├── CLAUDE.md · SKILL.md   # คู่มือสำหรับ Claude/Claude Code เวลาช่วยดูแลโปรเจกต์
├── db/seed.sql         # ข้อมูลตั้งต้นจากไฟล์ Excel (สร้างด้วย scripts/build-seed.mjs)
├── scripts/build-seed.mjs
├── docs/office-script.ts   # Office Script (ปัจจุบันใช้ไม่ได้ — ดูข้อ 4)
├── Start-Dashboard.bat # ★ ดับเบิลคลิกเพื่อเปิดเว็บในเครื่อง
└── wrangler.toml
```

## 2. ติดตั้งและรันบนเครื่อง

ต้องมี Node.js 18+ (`node -v`)

**วิธีง่ายสุด:** ดับเบิลคลิก `Start-Dashboard.bat` — ติดตั้ง dependency ให้เองถ้ายังไม่มี แล้วรันเซิร์ฟเวอร์ + เปิดเบราว์เซอร์ให้

**หรือรันเองทีละคำสั่ง (ครั้งแรก):**
```bash
npm install
npm run db:schema:local                  # สร้างตารางใน D1 จำลองบนเครื่อง
npm run db:seed:local                    # ใส่ข้อมูลจาก db/seed.sql
npm run dev                              # เปิด http://localhost:8787
```
PIN ทดสอบ: `111111` (Demand Planning — แก้ไขได้) · `222222` (Other Team — ดูอย่างเดียว)
ไม่ต้อง `wrangler login` และไม่ต้องต่อเน็ตหา Cloudflare เลย — `wrangler dev` จำลอง server + D1 อยู่ในเครื่องล้วนๆ

สร้าง seed ใหม่จากไฟล์ Excel ล่าสุด:
```bash
node scripts/build-seed.mjs "C:\path\to\5_Inventory Management EKW_HOS.xlsx"
npm run db:seed:local
```

## 3. Deploy ขึ้น Cloudflare (ตัวที่ใช้งานจริง)

เว็บจริงอยู่ที่ `https://demand-planning.vee-vs.workers.dev/` (Worker `demand-planning`) — **ทุกครั้งที่ได้โค้ดใหม่ต้อง deploy ถึงจะเห็นผล** ไฟล์ในโฟลเดอร์นี้เป็นแค่ต้นฉบับ

```bash
cd "C:\Users\vee.vs\Desktop\Project\Demand_Planning_Dashbaord\demand-planning-dashboard\dp"
npx wrangler d1 export demand-planning --remote --output=backup.sql              # สำรองข้อมูลจริงก่อนเสมอ
npx wrangler d1 execute demand-planning --remote --file=./db/migrations/<ไฟล์>.sql -y   # เฉพาะเมื่อมี migration ใหม่ (--remote!)
npx wrangler deploy
```

- ฐานข้อมูลบน Cloudflare (D1 remote) กับในเครื่อง (`.wrangler\`) **เป็นคนละชุด** — migration ต้องรัน `--remote` ด้วย ไม่งั้นเว็บจริงจะฟ้อง `no such table/column`
- D1 ไม่จำว่า migration ไหนรันไปแล้ว (10 ก.ย. 2569 เคยพลาด: 004 รันแค่ local) — ถ้าไม่แน่ใจให้ export backup.sql แล้วดู `CREATE TABLE` ในนั้น
- หลัง deploy เปิดเว็บ กด F5 หนึ่งครั้ง แล้วดูป้ายเวอร์ชันโค้ดในหน้า "ตั้งค่า" ว่าตรงกับที่ได้มา (มีปุ่ม "ล้างแคชแล้วโหลดใหม่" ถ้ายังเห็นของเก่า)
- **ติดตั้งเป็นแอปบน Windows**: หน้า "ตั้งค่า" → ปุ่ม "⬇ ติดตั้งแอปบนเครื่องนี้" (หรือไอคอนติดตั้งท้ายช่อง URL ใน Edge/Chrome) · ถ้าเคยติดตั้งแล้วเบราว์เซอร์จะไม่โชว์ปุ่มอีก — เปิดจาก Start menu "SLC Demand Planning" หรือ `edge://apps` / `chrome://apps` → คลิกขวา → สร้างทางลัดบน Desktop

## 4. การอัปเดตข้อมูล

| วิธี | ใครทำ | ขั้นตอน |
|---|---|---|
| **A. อัปโหลด Excel** | น้องในทีม | เมนู "อัปเดตข้อมูล" → ลากไฟล์ .xlsx ที่ดาวน์โหลดจาก SharePoint → กด "นำเข้าทั้งหมด" (ระบบอ่าน sheet Master + Cost per Unit + Cost_Vender เอง) · **ลากได้หลายไฟล์พร้อมกัน (10 ก.ย. 2569)** — Master SLC + Master Lumie + po_dates + expiry_dp ในครั้งเดียว ระบบตรวจชนิดจากเนื้อในไฟล์แล้วจัดลำดับให้เอง (Master → วันที่ PO → Lot) |
| B. Office Script | น้องในทีม | ใช้ได้อีกครั้งเมื่อเว็บกลับมาอยู่บน Cloudflare (ต้องตั้ง `APP_URL` + `IMPORT_KEY` ในสคริปต์ `docs/office-script.ts`) — ยังไม่ได้ทดสอบซ้ำหลัง 8 ก.ย. 2569 |
| **C. วันที่ PO จาก Odoo** | หัวหน้าทีม | โปรแกรม Auto_Approve_Odoo → แท็บ 📅 วันที่ PO → ปุ่ม **"🚀 ส่งขึ้น dp"** (ส่งเข้ามาตรงๆ ไม่ต้องใช้ไฟล์ — ตั้ง key ครั้งเดียว ดูด้านล่าง) หรือปุ่ม "📤 Export ให้ dp" → ลากไฟล์ `po_dates_*.csv` มาวางที่หน้า "อัปเดตข้อมูล" — อัปเดตเฉพาะวันที่/เลข PO ต่อรหัส ไม่แตะอย่างอื่น |
| **D. Lot / วันหมดอายุ จาก Odoo** (เพิ่ม 10 ก.ย. 2569) | หัวหน้าทีม | โปรแกรม Auto_Approve_Odoo → แท็บ ⏳ วันหมดอายุ → ปุ่ม **"🚀 ส่งขึ้น dp"** หรือ "📤 Export ให้ dp" → ลากไฟล์ `expiry_dp_*.csv` มาวางที่หน้า "อัปเดตข้อมูล" — ได้ **แท็บ "⏳ วันหมดอายุ"** ในเมนูซ้าย (lot ทุกตัวที่ใกล้หมดอายุ เรียงใกล้สุดก่อน + การ์ด หมดอายุแล้ว/≤90/≤180/⚠ เสี่ยงใช้ไม่ทัน), คอลัมน์ **"หมดอายุ (lot)"** ในรายการ SKU (แดง = หมดอายุแล้วแต่ยังมีของ · ส้ม ≤90 วัน · ฟ้า ≤180 วัน) และตาราง **รายล็อต** ในหน้ารายละเอียด SKU (1 บรรทัดต่อ lot รวมทุกสาขา — กดลูกศร ▸ กางดูรายสาขาได้ หรือปุ่ม "▾ กางทุก lot") · แทนที่ข้อมูล lot ทั้งชุดของบริษัทนั้นทุกครั้ง (lot ที่ใช้หมดแล้วหายไป) ไม่แตะ SOH/ค่าที่ทีมตั้ง · จับคู่กับ SKU ด้วย SLC-MASTER-INV ก่อน ไม่เจอค่อยใช้ New Inventory ID (สินค้า Lumie/สินค้าใหม่) · ต้องรัน migration `006_sku_lots.sql` บน remote ก่อนใช้ครั้งแรก |

**บอท Odoo ส่งข้อมูลเข้ามาเอง — ไม่ต้องตั้งอะไร (10 ก.ย. 2569)**: โปรแกรม Auto_Approve_Odoo ส่ง lot/วันหมดอายุ + วันที่ PO เข้ามาให้เองทุกครั้งที่เปิด `RUN.bat` โดย login ด้วย **PIN ของทีม planner** เหมือนคนเปิดเว็บ (ตั้งที่ `config.yaml → dp.pin` ฝั่งโปรแกรมนั้น) และตาราง `sku_lots` ถูกสร้างให้เองถ้ายังไม่มี จึง**ไม่ต้องรัน migration และไม่ต้องตั้ง secret อะไรบน Cloudflare** · แถวใน "ประวัติการอัปเดต" จะขึ้นชื่อทีม *Demand Planning* · ถ้าอยากให้แยกออกว่ามาจากบอท (ขึ้นเป็น *Sync Bot*) ตั้ง `npx wrangler secret put IMPORT_KEY` แล้วใส่ค่าเดียวกันที่ `.env → DP_IMPORT_KEY` ฝั่งบอท — บอทจะใช้ key ก่อน และถอยมาใช้ PIN เองถ้า key ไม่ตรง · **ถ้าเปลี่ยน PIN ใน `src/pins.js` ต้องแก้ `config.yaml → dp.pin` ฝั่งบอทด้วย**

ในหน้า "อัปเดตข้อมูล" มีปุ่มดาวน์โหลด **template** (โครงไฟล์ Master + Cost per Unit + Cost_Vender พร้อมตัวอย่าง 3 แถว) สำหรับกรณีจะสร้างไฟล์ใหม่

> **27 ส.ค. 2026: เอาปุ่ม "เชื่อม SharePoint โดยตรง" (device-code login) ออกจากระบบแล้ว** — ทดสอบแล้วติด "Need admin approval" เพราะ tenant slc-group.com ปิด self-service consent และ IT ต้องอนุมัติแอปก่อนถึงจะใช้ได้ จึงตัดออกเพื่อไม่ให้เกะกะ ใช้วิธี A/B แทน
>
> ตัวเลือกเสริม (ไม่แสดงใน UI, ต้อง IT ตั้งค่าให้): sync อัตโนมัติจาก SharePoint ผ่าน Microsoft Graph app registration ของ IT เอง — โค้ดอยู่ใน `src/graph.js` + cron ใน `wrangler.toml` ทำงานเมื่อตั้ง secret `GRAPH_TENANT_ID`, `GRAPH_CLIENT_ID`, `GRAPH_CLIENT_SECRET`, `GRAPH_DRIVE_ID`, `GRAPH_ITEM_ID` (ต้องมี Azure App registration สิทธิ์ `Files.Read.All`) — ทางเลือกนี้ไม่ติดปัญหา admin consent แบบ device-code เพราะ IT เป็นคนอนุมัติสิทธิ์ตอนสร้าง app เอง

## 5. สูตรคำนวณ (public/js/calc.js)

```
AVG            = ค่าเฉลี่ยการใช้ N เดือนล่าสุด (default 12; เลือก mean / weighted / trimmed / median / max3)
ใช้ต่อวัน       = AVG ÷ 30
Safety stock   = ใช้ต่อวัน × safety days (default 30)   หรือแบบสถิติ  z × σ_วัน × √LT
ROP            = ใช้ต่อวัน × LT + Safety stock
Order-up-to    = ใช้ต่อวัน × (LT + รอบสั่ง 30 วัน) + Safety stock
แนะนำสั่ง       = Order-up-to − (คงเหลือ + PO ค้าง)  → ปัดขึ้นตาม MOQ / ทวีคูณ, ไม่เกินเพดานคลัง
เหลือใช้ (วัน)   = คงเหลือ ÷ ใช้ต่อวัน
```
สี (อิง Lead time — ปรับได้ทั้งค่ากลางและราย SKU):

| สี | เงื่อนไข | ความหมาย |
|---|---|---|
| 🔴 วิกฤต | เหลือใช้ < LT | สั่งวันนี้ของก็มาไม่ทัน |
| 🟠 ระวัง | เหลือใช้ < LT + safety | ต้องเปิด PR/PO ตอนนี้ |
| 🟡 เฝ้าดู | เหลือใช้ < LT + safety + รอบสั่ง | จะถึงจุดสั่งในรอบหน้า |
| 🟢 ไว้ใจได้ | ครอบคลุมทั้งรอบ | — |
| 🔵 สต็อกเกิน | เหลือใช้ > เพดาน (default 6 เดือน) | ชะลอสั่ง ระวังหมดอายุ |
| ⚪ ไม่เคลื่อนไหว | AVG = 0 | ถ้ามีของ = Dead stock |

Status อัตโนมัติ: `PLAN` (ต้องสั่ง) · `WAIT_PO` (มี PO ค้างพอ) · `OK` · `OVER` · `DEAD` — ทีมเลือก override ได้ต่อ SKU และระบบจะเทียบกับ Status ในชีท (`≠ ชีท`) ให้เห็นทันที

การวิเคราะห์เพิ่ม: trend (3 เดือนท้าย vs 3 เดือนแรก), spike/drop เดือนล่าสุด, CV, รูปแบบการใช้ Syntetos-Boylan (smooth / intermittent / erratic / lumpy), seasonality index รายเดือน, ABC (มูลค่าใช้) × XYZ (ความผันผวน)

### รูปสินค้าและขนาด
- ทุก SKU มีภาพประกอบตามประเภทอัตโนมัติ (`public/js/icons.js` จัดประเภทจากชื่อ: vial / pill / syringe / gauze / suture / tube / dropper / liquid / implant / device …)
- รูปจริง: ใน drawer กด ✨ หารูป (Google Programmable Search — ตั้ง secret `GOOGLE_CSE_KEY`, `GOOGLE_CSE_CX`, ฟรี 100 ครั้ง/วัน — ไม่ตั้งก็ใช้ได้ปกติ ข้ามไปใช้อีก 2 ทางถัดไป), 🔍 Google แล้วลาก/วาง (Ctrl+V), หรือ 📷 ไฟล์
- รูปถูกย่อเหลือ 360px ในเบราว์เซอร์ เก็บใน D1 ตาราง `sku_media` (รูปจากเว็บดึงผ่าน `/api/fetch-image` เพื่อเลี่ยง CORS) · "📏 ขนาด" บันทึกขนาด/น้ำหนัก/บรรจุ/ที่เก็บ · DB ที่มีอยู่แล้วต้องรัน `db/migrations/002_sku_media.sql` ก่อน

### กราฟคาดการณ์สต็อก (Stock runway)
ใน drawer: เส้นสต็อกล่วงหน้าถ้าไม่สั่ง / ถ้าสั่งตามแนะนำ (มาถึงที่ LT) พร้อมเส้น Safety (Min), ROP, Max (order-up-to), MOQ และแถบสีโซน — What-if เปลี่ยนกราฟทันที

## 6. ทีม / PIN / สิทธิ์
แก้ที่ `src/pins.js` แล้วปิด-เปิด `Start-Dashboard.bat` ใหม่ (ไม่ต้อง deploy แล้ว)
- `planner` — แก้ค่า, เปลี่ยน status, ตั้งค่ากลาง, import, ดู log
- `viewer` — ดูอย่างเดียว (ลองปรับค่าดูผลได้ แต่บันทึกไม่ได้)

## 7. Log
ทุก login / login ผิด / แก้ SKU / รูป-ขนาด / ตั้งค่า / import ถูกบันทึกในตาราง `activity_log` (ดูได้ที่เมนู Log การใช้งาน — เฉพาะ planner) พร้อม IP และเวลา

## 8. API (สำหรับต่อยอด)
```
POST /api/login {pin}            GET  /api/me            POST /api/logout
GET  /api/items[?all=1]          PUT  /api/items/:whs/:code/settings   DELETE ...
GET  /api/settings               PUT  /api/settings
GET  /api/logs?limit=            GET  /api/imports
POST /api/import  (cookie planner หรือ header x-import-key)   POST /api/import/graph
PUT/DELETE /api/items/:company/:whs/:code/subs {codes}   (กลุ่มสินค้าทดแทน)
POST /api/import/po-dates {items}     (วันที่ PO จาก Odoo)
POST /api/import/lots {company, rows, replace, final}   (lot/วันหมดอายุ จาก Odoo · แทนที่ทั้งชุดต่อบริษัท)
GET  /api/items/:company/:whs/:code/lots?inv=<New Inventory ID>   (รายล็อตของ SKU)
GET  /api/lots?company=SLC|Lumie|ALL&days=180|all   (แท็บ ⏳ วันหมดอายุ — lot ที่หมดอายุภายใน N วัน รวมที่หมดแล้ว)
```
