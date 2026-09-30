# Demand Planning Dashboard (SLC)


> **🚨 30 ก.ย. 2569 — ไฟล์นี้เป็นสำเนาเก่าระดับโฟลเดอร์แม่** · ตัวจริงที่อัปเดตอยู่ = `demand-planning-dashboard/dp/CLAUDE.md` และ `dp/SKILL.md` (อ่านที่นั่นก่อน)
> สรุปสั้น: **เลิกใช้ Cloudflare แล้ว** (บริษัทห้ามเอาข้อมูลออกนอก) · dp รันในเครื่องด้วย `dp/Start-Dashboard.bat` → `http://localhost:8787` (Node.js + SQLite `dp/data/dp.sqlite`) · บอท `Auto_Approve_Odoo` ชี้ `dp.url: http://localhost:8787`
> เครื่องหลักตอนนี้: `C:\Users\user\Desktop\SLC\vee_Backup\Project\...` · repo: `github.com/veerachai17449/Demand_Planning`

เว็บแอปสำหรับทีม Demand Planning — แทนการไล่ดูทีละแถวใน Google Sheet / Excel "Master (new UOM) #2"
ระบบอ่านข้อมูลชุดเดิมของทีม แล้วคำนวณ AVG, เหลือใช้กี่วัน, ROP, จำนวนที่ควรสั่ง และให้สีสถานะอัตโนมัติ (แดง/ส้ม/เหลือง/เขียว/น้ำเงิน/เทา) ปรับค่าได้ทั้งค่ากลางและราย SKU

**Stack:** Cloudflare Workers (Node.js-compatible) + Hono + D1 (SQLite) + Static Assets · Frontend vanilla JS + Chart.js · Deploy ด้วย `wrangler`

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
├── db/schema.sql       # ตาราง D1
├── db/seed.sql         # ข้อมูลตั้งต้นจากไฟล์ Excel (สร้างด้วย scripts/build-seed.mjs)
├── scripts/build-seed.mjs
├── docs/office-script.ts   # Office Script สำหรับกด Run จาก Excel Online เพื่อส่งข้อมูลเข้าเว็บ
└── wrangler.toml
```

## 2. ติดตั้งและรันบนเครื่อง (ครั้งแรก)

ต้องมี Node.js 18+ (`node -v`)

```bash
npm install
npx wrangler login                       # เปิด browser ให้ login Cloudflare ครั้งเดียว
npm run db:schema:local                  # สร้างตารางใน D1 จำลองบนเครื่อง
npm run db:seed:local                    # ใส่ข้อมูลจาก db/seed.sql
npm run dev                              # เปิด http://localhost:8787
```
PIN ทดสอบ: `111111` (Demand Planning — แก้ไขได้) · `222222` (Other Team — ดูอย่างเดียว)

สร้าง seed ใหม่จากไฟล์ Excel ล่าสุด:
```bash
node scripts/build-seed.mjs "C:\path\to\5_Inventory Management EKW_HOS.xlsx"
npm run db:seed:local
```

## 3. Deploy ขึ้น Cloudflare

```bash
npx wrangler d1 create demand-planning
#  → copy database_id ที่ได้ ไปวางใน wrangler.toml  (บรรทัด database_id = "...")
npm run db:schema                        # สร้างตารางบน D1 จริง (--remote)
npm run db:seed                          # ใส่ข้อมูลตั้งต้น
npx wrangler secret put SESSION_SECRET   # ใส่ข้อความสุ่มยาวๆ (ใช้เซ็น cookie login)
npx wrangler secret put IMPORT_KEY       # key สำหรับ Office Script ส่งข้อมูลเข้ามา
npm run deploy                           # ได้ URL https://demand-planning.<subdomain>.workers.dev
```
หลังจากนั้นทุกครั้งที่แก้โค้ด: `npm run deploy`

> ถ้าโดน limit CPU ของ Workers Free plan ตอน import ข้อมูลใหญ่ ระบบส่งเป็นชุดละ 150 SKU อยู่แล้ว ปกติไม่ติด — ถ้าติดจริงให้เปิด Workers Paid ($5/เดือน)

## 4. การอัปเดตข้อมูล (3 ทาง)

| วิธี | ใครทำ | ขั้นตอน |
|---|---|---|
| **A. อัปโหลด Excel** | น้องในทีม | เมนู "อัปเดตข้อมูล" → ลากไฟล์ .xlsx ที่ดาวน์โหลดจาก SharePoint → กดนำเข้า (ระบบอ่าน sheet Master + Cost per Unit + Cost_Vender เอง) |
| **B. Office Script** | น้องในทีม (ตั้งครั้งเดียว) | เปิดไฟล์บน Excel Online → Automate → New Script → วาง `docs/office-script.ts` → แก้ `APP_URL`, `IMPORT_KEY` → Save → กด Run ทีเดียวข้อมูลไหลเข้าเว็บ (ไม่ต้องดาวน์โหลดไฟล์) |
| **C. Auto ทุกคืน (Graph API)** | ขอ IT ครั้งเดียว | IT สร้าง Azure App registration (Application permission `Files.Read.All`) แล้วตั้ง secret: `GRAPH_TENANT_ID`, `GRAPH_CLIENT_ID`, `GRAPH_CLIENT_SECRET`, `GRAPH_DRIVE_ID`, `GRAPH_ITEM_ID` → Worker ดึงเองตี 1 ทุกวัน (cron ใน wrangler.toml) หรือกด "ทดสอบ sync ตอนนี้" ในเมนูอัปเดตข้อมูล |

หา `GRAPH_DRIVE_ID` / `GRAPH_ITEM_ID`: เปิด https://developer.microsoft.com/graph/graph-explorer → `GET /users/louis.ns@slc-group.com/drive/root:/<path to file>` → ดู `parentReference.driveId` และ `id`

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

## 6. ทีม / PIN / สิทธิ์
แก้ที่ `src/pins.js` แล้ว `npm run deploy`
- `planner` — แก้ค่า, เปลี่ยน status, ตั้งค่ากลาง, import, ดู log
- `viewer` — ดูอย่างเดียว (ลองปรับค่าดูผลได้ แต่บันทึกไม่ได้)

## 7. Log
ทุก login / login ผิด / แก้ SKU / ตั้งค่า / import ถูกบันทึกในตาราง `activity_log` (ดูได้ที่เมนู Log การใช้งาน — เฉพาะ planner) พร้อม IP และเวลา

## 8. API (สำหรับต่อยอด)
```
POST /api/login {pin}            GET  /api/me            POST /api/logout
GET  /api/items[?all=1]          PUT  /api/items/:whs/:code/settings   DELETE ...
GET  /api/settings               PUT  /api/settings
GET  /api/logs?limit=            GET  /api/imports
POST /api/import  (cookie planner หรือ header x-import-key)   POST /api/import/graph
```
