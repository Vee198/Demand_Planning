# CLAUDE.md — Demand Planning Dashboard (SLC)

คำแนะนำสำหรับ Claude / Claude Code เมื่อทำงานในโปรเจกต์นี้ อ่านไฟล์นี้ก่อนแก้อะไร

## โปรเจกต์นี้คืออะไร
เว็บแอปให้ทีม Demand Planning ของ SLC (คลินิกความงาม) ดูว่า SKU ไหนต้องสั่งซื้อ เท่าไร เมื่อไร แทนการไล่ดูทีละแถวในไฟล์ Excel "Master (new UOM) #2" บน SharePoint
เจ้าของโปรเจกต์: Veerachai (vee.vs@slc-group.com) · ผู้ใช้จริง: น้องทีม Demand Planning (planner) และทีมอื่น (viewer)

## 🚨 โหมดใช้งานจริง (30 ก.ย. 2569): **รันในเครื่องเจ้าของเท่านั้น — เลิกใช้ Cloudflare แล้ว** (อ่านก่อนทุกครั้ง)

**ที่มา**: บริษัทห้ามเอาข้อมูลบริษัทออกไปไว้ข้างนอก + Worker `demand-planning` บน Cloudflare ไม่ออนไลน์แล้ว
(30 ก.ย. 2569 ตรวจ DNS: `demand-planning.vee-vs.workers.dev` ไม่มี A record · AAAA = `100::` เหมือนชื่อที่ไม่มี Worker) → เจ้าของเข้าโปรแกรมไม่ได้
เจ้าของเลือก: **ใช้คนเดียวบนเครื่องตัวเองก่อน** · เริ่มข้อมูลจาก `backup.sql` (10 ก.ย. 2569) · ถ้า work ค่อยคุยเรื่องแชร์ทีม
**เครื่องหลักตอนนี้**: `C:\Users\user\Desktop\SLC\vee_Backup\Project\...` (desktop-j7sbpjn) — ไม่ใช่ `C:\Users\vee.vs\...` แล้ว
· โฟลเดอร์ dp = `...\Demand_Planning_Dashbaord\Demand_Planning\demand-planning-dashboard\dp` (เป็น git clone ของ `github.com/veerachai17449/Demand_Planning`)
· บอท = `...\Auto_Approve_Odoo\Auto_Approve`

| | ใช้อะไร |
|---|---|
| server | **`server/local-server.mjs`** — Node.js ≥ 22.5 ธรรมดา (ไม่มี wrangler ไม่มี telemetry) · โค้ด API เดิม `src/index.js` ทั้งก้อน **ไม่ได้แก้สักบรรทัด** |
| ฐานข้อมูล | **`data/dp.sqlite`** ไฟล์เดียว (`node:sqlite` ในตัว Node) · `env.DB` = ตัวแปลง D1 → SQLite ใน local-server.mjs (รองรับ `prepare().bind().all()/first()/run()/raw()` + `batch()` เป็น transaction) |
| เปิดครั้งแรก | ไม่มี `data/dp.sqlite` → นำเข้า `backup.sql` (หาที่ `DP_BACKUP` → `data/backup.sql` → `dp/backup.sql`) แล้วรัน `db/schema.sql` (IF NOT EXISTS) · ตารางอื่นๆ (`vendor_*`, `pr_queue`, `promo_*`, `events` …) ถูกสร้างเองโดย `ensure*()` ตอนมี request แรกเหมือนบน D1 |
| สำรอง | ทุกครั้งที่เปิด (วันละครั้ง) `VACUUM INTO data/backups/dp-YYYY-MM-DD.sqlite` · เก็บ 14 ไฟล์ล่าสุด — **ไม่มี Cloudflare สำรองให้แล้ว นี่คือสำรองเดียว** |
| เปิดใช้ | ดับเบิลคลิก **`Start-Dashboard.bat`** → `http://localhost:8787` · ฟังแค่ `127.0.0.1` (เครื่องนี้เท่านั้น) · `DP_HOST=0.0.0.0` ถ้าวันหน้าจะให้คนใน LAN เข้า (ตอนนั้นต้องเปลี่ยน PIN ทุกทีมก่อน) |
| secret | `SESSION_SECRET` สุ่มครั้งแรกเก็บที่ `data/session.secret` · `IMPORT_KEY` (ถ้าต้องการ) ใส่ใน `.dev.vars` หรือ `data/local.env` แบบ `KEY=VALUE` |
| บอท | `config.yaml → dp.url: http://localhost:8787` (แก้แล้ว 30 ก.ย.) · **เปิด Start-Dashboard.bat ก่อน RUN.bat** · บอทต้องอยู่เครื่องเดียวกัน · login ด้วย PIN Sync Bot เหมือนเดิม |

- **ไม่ต้อง deploy อีกแล้ว** — แก้ไฟล์ใน `public/` แล้ว F5 · แก้ `src/` ต้องปิดหน้าต่าง Start-Dashboard แล้วเปิดใหม่
- **ห้ามแนะนำ `npx wrangler …` / `wrangler deploy` / `--remote` อีก** — หัวข้อเก่าๆ ด้านล่างที่พูดถึง Cloudflare/D1 remote/โควตา D1 เป็น**ประวัติ** เก็บไว้เพราะเหตุผลเชิงออกแบบ (ดัชนี, delta, upsert WHERE เปลี่ยนจริง) ยังดีอยู่ แต่ขั้นตอนใช้ไม่ได้แล้ว
- `wrangler.toml` เก็บไว้เป็นประวัติ (ไม่ได้ใช้) · `package.json` ตัด wrangler ออกจาก devDependencies · `npm start` = รัน local-server
- **migration**: `db/migrations/*.sql` ไม่ต้องรันเอง — ทุกอย่างเป็น `ensure*()` / `schema.sql` IF NOT EXISTS · ถ้าต้องรัน SQL เองให้ใช้ `python -c "import sqlite3; …"` กับ `data/dp.sqlite` **ตอนปิด Start-Dashboard แล้วเท่านั้น**
- **ข้อจำกัดที่ต้องรู้**: ข้อมูลที่ทีมตั้งเองหลัง 10 ก.ย. 2569 (sku_settings/รูป/note/แคมเปญ/event/คะแนนผู้ขาย ที่ทำบน Cloudflare) **ไม่ได้ตามมา** — เจ้าของเลือกเริ่มจาก backup 10 ก.ย. เอง · ตัวเลขฝั่ง Odoo บอทเติมให้ในรอบแรก
- ปุ่ม **"🌐 Publish Dashboard"** ในบอท **ถอดออกแล้ว 30 ก.ย. 2569** (เจ้าของสั่ง) · `/api/dashboard/publish` ตอบ 410 · ไฟล์ `dashboard/deploy_cf.py` ยังอยู่เป็นประวัติ ห้ามเอาปุ่มกลับ
- เทสต์: `DP_PORT=8799 DP_DATA_DIR=/tmp/x node server/local-server.mjs` แล้วชี้เทสต์เดิมไปที่พอร์ตนั้น (เทสต์ที่เขียนไว้ใช้ `wrangler dev` — เปลี่ยนแค่วิธีเปิด server) · 30 ก.ย. รัน `e2e_phase2.mjs` ได้ 26/27 (ข้อที่ตกนับ class C+moq 50 ทั้งตาราง ซึ่งข้อมูลจริงมีอยู่แล้ว 1 ตัว = สมมติฐานของเทสต์ ไม่ใช่บั๊ก) + เปิดครบ 17 หน้าไม่มี JS error + บอท `DpClient` login/ส่ง lot เข้าได้

## (ประวัติ — ยกเลิกแล้ว 30 ก.ย. 2569) โหมดใช้งานจริงเดิม: เจ้าของเปิดผ่าน Cloudflare (deploy) เป็นหลัก — แก้ 8 ก.ย. 2569

**อ่านหัวข้อนี้ก่อนทุกครั้งที่จะส่งโค้ด** — เอกสารเดิมเขียนว่า "ใช้ในเครื่องอย่างเดียว ไม่ deploy แล้ว" ซึ่ง**ไม่จริงแล้ว**
เจ้าของกลับมาเปิดเว็บผ่าน **URL ของ Cloudflare** (`https://demand-planning.vee-vs.workers.dev/` — Worker ชื่อ `demand-planning`)
เรื่องนี้ทำให้ Claude หลงทางไป 3 รอบเมื่อ 7-8 ก.ย. 2569: ส่งไฟล์ลงเครื่อง + ตรวจฐานข้อมูล local แล้วยืนยันว่า "ข้อมูลครบ/โค้ดใหม่ลงแล้ว"
ทั้งที่เจ้าของมองอีกระบบหนึ่งอยู่ตลอด (โค้ดเก่า + ฐานข้อมูล remote คนละชุด)

- **มี 2 ระบบแยกกันสมบูรณ์**:
  | | โค้ด | ฐานข้อมูล | ใช้เมื่อไร |
  |---|---|---|---|
  | **Cloudflare (ตัวจริงที่เจ้าของใช้)** | ต้อง `npx wrangler deploy` ถึงจะอัปเดต | D1 **remote** (มี import ของจริง เช่น 8 ก.ย. 69 = 2,541 SKU) | เจ้าของ + ทีมเปิดใช้งานจริง |
  | local (`Start-Dashboard.bat`) | อ่านไฟล์จากดิสก์ทันที | D1 **local** ใต้ `.wrangler\` (ข้อมูลคนละชุด — seed 3,147 แถว) | ทดสอบเท่านั้น |
- **ส่งไฟล์ลงเครื่องอย่างเดียว = เจ้าของไม่เห็นอะไรเปลี่ยนเลย** ต้องบอกให้ deploy ทุกครั้ง:
  ```cmd
  cd "C:\Users\vee.vs\Desktop\Project\Demand_Planning_Dashbaord\demand-planning-dashboard\dp"
  npx wrangler d1 execute demand-planning --remote --file=./db/migrations/<ไฟล์>.sql -y   :: ถ้ามี migration ใหม่ (ต้อง --remote!)
  npx wrangler deploy
  ```
- **migration ต้องรันทั้ง 2 ที่** ถ้าจะให้ local ใช้ทดสอบต่อได้ (`--local` และ `--remote`) — ที่สำคัญคือ **`--remote`** เพราะนั่นคือข้อมูลจริง
- ก่อนแตะฐานข้อมูล remote ให้เจ้าของสำรองก่อนเสมอ: `npx wrangler d1 export demand-planning --remote --output=backup.sql`
- **วิธีเช็คว่าเจ้าของกำลังดูตัวไหน**: ถามว่าเปิดจาก URL อะไร (workers.dev = Cloudflare / localhost:8787 = ในเครื่อง) หรือดูป้ายเวอร์ชันโค้ดในหน้า "ตั้งค่า" (`APP_BUILD`) เทียบกับที่เพิ่งส่งไป

## วิธีเปิดแบบ local (สำหรับทดสอบ)
วิธีเปิด:
ดับเบิลคลิก **`Start-Dashboard.bat`** ในโฟลเดอร์โปรเจกต์ — จะรัน `npx wrangler dev` ให้เอง (ติดตั้ง dependency ให้อัตโนมัติถ้ายังไม่มี) แล้วเปิดเบราว์เซอร์ไปที่ `http://localhost:8787` ให้ ต้องเปิดหน้าต่าง console ที่เด้งขึ้นมาค้างไว้ตลอดเวลาที่ใช้งาน (ปิดหน้าต่างนั้น = server หยุด เว็บใช้ไม่ได้) ข้อมูลอยู่ในเครื่องนี้เครื่องเดียว (local D1 ใต้ `.wrangler\`)

**ห้ามดับเบิลคลิกเปิด `public/index.html` ตรงๆ (file://) เด็ดขาด — พังเสมอ ไม่ว่าจะแก้ path ยังไงก็ตาม** เพราะ:
1. ทุก asset ใช้ absolute path (`/css/app.css`, `/js/app.js` …) ซึ่งถูกต้องแล้วสำหรับตอนมี server เสิร์ฟ (resolve จาก root ของ server) — แต่ตอนเปิดแบบไฟล์ browser จะไปหาที่ root ของทั้งเครื่อง (`file:///css/app.css`) แล้วหาไม่เจอ
2. `app.js` โหลดแบบ `<script type="module">` ซึ่ง browser บล็อกการโหลด ES module ผ่าน `file://` (CORS) อยู่ดี ต่อให้แก้ path ก็ยังพัง
3. ที่สำคัญที่สุด: ทั้งแอปพึ่ง **server คุยกับฐานข้อมูล** ตลอด — PIN login (`/api/login`), โหลด/บันทึก SKU (`/api/items`), log (`/api/logs`), import (`/api/import`) ไม่มีทางทำงานได้แบบไฟล์เปล่าๆ ไม่มี server
→ **ถ้าเจ้าของบอกว่า "เว็บพัง" เพราะดับเบิลคลิกไฟล์ตรงๆ ให้อธิบายแล้วชี้ไปที่ `Start-Dashboard.bat` แทน อย่าพยายามแก้ path ให้เปิดแบบไฟล์ตรงๆ ได้ — ทำไม่ได้จริงถ้ายังอยากได้ login/แก้ค่า SKU/log ครบเหมือนเดิม (เคยถามเจ้าของแล้วเมื่อ 2 ก.ย. 2569 เลือกทางนี้)**

`wrangler.toml`'s `database_id` เป็นของจริงที่เจ้าของสร้างไว้ตอนยัง deploy ขึ้น Cloudflare (`3e01ee65-8e3f-4f28-a4f5-d7a155cd14e1`) — **ห้ามเปลี่ยนกลับเป็น placeholder หรือ dummy UUID อีก** เพราะ local D1 state ใต้ `.wrangler\state\v3\d1\` ผูกกับ id นี้อยู่แล้ว เปลี่ยน id = ข้อมูลเดิม (SKU settings, log) หายไปกลายเป็นฐานข้อมูลว่างใหม่ — `wrangler dev` (ไม่ใส่ `--remote`) ใช้แค่ id นี้เป็น key อ้างอิงไฟล์ local เท่านั้น ไม่ได้ต่อเน็ตไป Cloudflare จริง ไม่ต้อง login ก็รันได้

### เคสจริงที่เกิดขึ้นแล้ว: migration ฟ้อง `no such table: items` (3 ก.ย. 2569 — แก้จบแล้ว)
ชื่อไฟล์ SQLite ใต้ `.wrangler\state\v3\d1\miniflare-D1DatabaseObject\` = **hash ของ `database_id` ล้วนๆ** (ทดสอบยืนยันกับ wrangler 4.127.1 แล้ว: เปลี่ยน `binding` หรือ `database_name` ไฟล์ไม่เปลี่ยนชื่อ, เปลี่ยน `database_id` เมื่อไหร่ได้ไฟล์ใหม่ทันที)
- ไทม์ไลน์ที่เกิดจริง: 26 ส.ค. 11:06 UTC สร้าง schema + import ข้อมูล 3,147 SKU ตอน `wrangler.toml` ยังใช้ id **เก่า/placeholder** → ได้ไฟล์ `a8ace64f….sqlite` · 11:09 UTC (3 นาทีต่อมา) แก้ `database_id` เป็นตัวจริง → key เปลี่ยน แต่ยังไม่มีใครรัน wrangler อีกเลย · 3 ก.ย. รันครั้งแรกหลังจากนั้น wrangler เลยสร้าง **ฐานข้อมูลใหม่ว่างเปล่า** `d5ad67c8….sqlite` → migration 004 ฟ้อง `no such table: items` (ข้อมูลไม่ได้หาย แค่ wrangler มองคนละไฟล์)
- วิธีแก้ที่ใช้ไปแล้ว (ถ้าเกิดอีกให้ทำแบบเดียวกัน): stage ไฟล์ `.sqlite` + `.sqlite-wal` ตัวเก่าออกมา → เปิดด้วย python `sqlite3` แล้ว `PRAGMA wal_checkpoint(TRUNCATE)` (ข้อมูลจริงค้างอยู่ใน WAL 1 MB ไฟล์หลักเหลือแค่ header 4 KB) → รัน `db/schema.sql` (เป็น `CREATE ... IF NOT EXISTS` ทั้งไฟล์ ปลอดภัยกับข้อมูลเดิม) + migration ที่ยังไม่ได้ลง → `PRAGMA journal_mode=DELETE` **ก่อนส่งกลับ** (สำคัญ: กัน `-wal` เก่าที่ค้างบนเครื่องถูก replay ทับข้อมูลที่เพิ่งกู้) → เขียนกลับทับไฟล์ชื่อ **hash ของ id ปัจจุบัน** พร้อมเขียนไฟล์ `-wal`/`-shm` ให้เป็น 0 ไบต์ · **ห้ามแตะไฟล์ hash เก่า** เก็บไว้เป็น backup
- `a8ace64f….sqlite` (+`-wal` 1 MB) = backup ข้อมูล ณ 26 ส.ค. 2569 ยังอยู่ในเครื่อง ห้ามลบทิ้งถ้าไม่ได้ถามเจ้าของ
- **เจ้าของรันคำสั่งใน PowerShell ไม่ใช่ cmd (เห็นจาก prompt `PS C:\…>` 10 ก.ย. 2569)** — **ห้ามใส่คอมเมนต์ `:: …` ท้ายคำสั่ง** PowerShell จะส่ง `::` และข้อความไทยเป็น argument (wrangler ฟ้อง `Unknown arguments: ::`) หรือตีความวงเล็บ `(…)` เป็น subexpression แล้วล้มทั้งบรรทัด ทำให้ migration/secret ไม่ได้รันโดยไม่รู้ตัว → ให้เขียนคำสั่งเปล่าๆ บรรทัดละคำสั่ง แล้วอธิบายเป็นข้อความข้างนอก code block แทน (ถ้าจำเป็นจริงใช้ `#` ซึ่ง PowerShell รองรับ)
- `npx wrangler d1 export … --remote` เคยล้ม `Authentication error [code: 10000]` ทั้งที่ login แล้ว (10 ก.ย. 2569, wrangler 4.126) — OAuth token จาก `wrangler login` ไม่มี scope ของ D1 export ทางแก้: `npx wrangler logout` แล้ว `npx wrangler login` ใหม่ (ได้ scope ชุดใหม่) · migration ที่เป็น `CREATE TABLE IF NOT EXISTS` ล้วน (เช่น 006) ข้าม backup ได้ ไม่แตะตารางเดิม · ข้อความ `Assertion failed: !(handle->flags & UV_HANDLE_CLOSING) … async.c` ตอน wrangler ปิดตัวบน Windows เป็นบั๊ก libuv ไม่กระทบผลลัพธ์ (ดูบรรทัดก่อนหน้าว่าสำเร็จหรือไม่)
- ก่อนสั่งเจ้าของรันคำสั่ง wrangler ทุกครั้ง **ย้ำว่าต้อง `cd` เข้าโฟลเดอร์ `…\demand-planning-dashboard\dp` ก่อน** (ที่อยู่ของ `wrangler.toml`) — เคยรันจากโฟลเดอร์แม่แล้วได้ error คนละเรื่อง (`Couldn't find a D1 DB with the name or binding 'demand-planning'`) ทำให้วินิจฉัยหลงทาง

**ผลกระทบ: วิธีอัปเดตข้อมูล "B. Office Script" ใช้ไม่ได้แล้ว** — Office Script รันบน Excel Online (คลาวด์ของ Microsoft) ต้องยิง `fetch()` ไปหา URL สาธารณะ (`APP_URL` ใน `docs/office-script.ts`) ตอนนี้ไม่มี URL สาธารณะแล้ว (เว็บอยู่แค่ `http://localhost:8787` ในเครื่องเจ้าของ ซึ่ง Excel Online เข้าไม่ถึง) เหลือแค่วิธี **A. ลากไฟล์ Excel อัปโหลดเอง** ที่ใช้ได้ — โค้ด office-script.ts ไม่ต้องลบ (เผื่อวันหลังกลับไป deploy อีก) แต่บอกเจ้าของว่าใช้ไม่ได้ตอนนี้ถ้าถูกถาม

## Stack / โครงสร้าง
- **ตั้งแต่ 30 ก.ย. 2569**: `server/local-server.mjs` (Node.js + `node:sqlite`) รัน `src/index.js` (Hono — เขียนแบบ Worker ไว้ แต่ไม่ได้รันบน Cloudflare แล้ว) + เสิร์ฟ `public/` · ฐานข้อมูล `data/dp.sqlite` · ดูหัวข้อ 🚨 ด้านบน · (ของเดิม: Cloudflare Workers + D1 + Static Assets)
- Frontend = vanilla ES modules ไม่มี build step: `public/js/app.js` (UI ทั้งหมด), `public/js/calc.js` (สูตร), `public/js/parser.js` (อ่าน Excel), `public/css/app.css`
- `calc.js` และ `parser.js` **ถูก import ทั้งจาก Worker และ browser** — ห้ามใส่ DOM / Node API ในสองไฟล์นี้
- `public/js/icons.js` = จัดประเภทสินค้าจากชื่อ + SVG ภาพประกอบ · รูปจริงผ่าน `/api/image-search` (Google CSE, optional) + `/api/fetch-image` proxy
- `src/graph.js` = sync อัตโนมัติจาก SharePoint ผ่าน Microsoft Graph app registration (ต้อง IT สร้างให้ + ตั้ง secret `GRAPH_*`) — ไม่แสดงใน UI, cron ใน `wrangler.toml` เรียกเองถ้ามี secret ครบ (ดู "บทเรียน 27 ส.ค." ด้านล่างเรื่อง SharePoint device-code ที่เอาออกไปแล้ว — **อย่าเพิ่มกลับเข้ามาโดยไม่มีคำขอใหม่จากเจ้าของ**)
- `src/pins.js` = PIN และทีม (planner แก้ได้ / viewer ดูอย่างเดียว)
- `docs/office-script.ts` = สำเนา parser ในรูป Office Script (ต้องแก้ให้ตรงกับ parser.js เสมอเมื่อเปลี่ยน format)
- Vendor libs (Chart.js, SheetJS) ถูก copy ลง `public/vendor/` ตอน `npm install` (scripts/copy-vendor.mjs)

## กฎที่ต้องรักษา
1. **ตัวเลขบนจอ = ตัวเลขใน calc.js** — การคำนวณทั้งหมดอยู่ใน `evaluate()` ห้าม hardcode สูตรใน app.js
2. **สีสถานะมีความหมาย** red/orange/yellow/green/blue(over)/grey(no-move) อิง Lead time (ดู README §5) — ห้ามใช้สีเหล่านี้เป็นสีตกแต่ง สีแบรนด์คือ teal `#2eaeca`
3. ค่าที่ผู้ใช้ตั้งเอง (sku_settings, sku_media, manual_status, note) **ต้องไม่หายเมื่อ import ข้อมูลใหม่** — import ทำ upsert เฉพาะตาราง `items`
4. ทุก action ที่เปลี่ยนข้อมูลต้อง `log()` ลง `activity_log`
5. D1 จำกัด bound parameter 100 ตัว/statement และ Workers Free จำกัด CPU — import จึงส่งเป็น chunk 150 SKU จาก client
6. ห้ามใส่ข้อความที่ดูตำหนิทีม/IT ใน UI (เช่น "ไม่ต้องรอ IT") ใช้ภาษากลางๆ
7. ข้อความ UI เป็นภาษาไทย ปนศัพท์อังกฤษที่ทีมใช้ (SKU, PO, LT, ROP, SOH)

## Data model (D1)
`items` (PK **company+whs+code** — company = SLC | Lumie ดูบันทึก 7 ก.ย. 2569, usage_json = array เดือนที่ปิดแล้ว เรียงเก่า→ใหม่, months อยู่ใน `settings.months`) · `sku_settings` (override ต่อ SKU + manual_status + note) · `sku_media` (รูป base64 + ขนาด) · `sku_groups` (code → group_id; กลุ่มสินค้าทดแทน, key ด้วย code ไม่มี whs) · `settings` (global, months, asOf, lastImport) · `activity_log` · `imports` · **`sku_lots`** (เพิ่ม 10 ก.ย. 2569, migration 006 — lot/วันหมดอายุจาก Odoo: PK company+code+product_code+lot+location; `code` = SLC-MASTER-INV อาจว่าง, `product_code` = default_code ของ Odoo = `items.inv_id`; แทนที่ทั้งชุดต่อบริษัททุก import · meta ล่าสุดใน `settings.lotsMeta` {company: {ts, rows, team}})
(คีย์ `ms_auth`/`ms_share` เก่าจากฟีเจอร์ SharePoint device-code ที่เอาออกแล้วอาจยังค้างอยู่ใน DB จริงบางแห่ง ไม่ใช้แล้ว ไม่ต้องลบก็ได้ ไม่กระทบอะไร)
การคำนวณเสริมฝั่ง client ใน `recompute()` (app.js): pooling กลุ่มทดแทน (Σ avg vs Σ stock → override level/status ถ้าดีกว่า, `r.ownLevel` เก็บค่าเดิม), ป้าย ABC×XYZ (`r.abc`,`r.xyz`), Auto PO = class ขึ้นต้น AR

**3 ก.ย. 2569 — ยืนยันแล้วว่า "auto recalc เมื่อบันทึกสินค้าทดแทน" มีอยู่แล้ว ทำงานถูกต้อง อย่าสร้างซ้ำ**: เจ้าของขอฟีเจอร์ "เพิ่มสินค้าทดแทนแล้วให้คำนวณใหม่ว่าไม่วิกฤตแล้ว" — ทดสอบจริงด้วย wrangler dev + Playwright แล้ว (ไม่ใช่แค่อ่านโค้ด): กด 💾 บันทึกกลุ่มทดแทน ใน drawer จะเรียก `recompute()` ทันที ซึ่งรวม Σ ใช้/เดือน กับ Σ คงเหลือ(+PO) ของทั้งกลุ่ม แล้ว **เขียนทับ `r.level`/`r.status` ของทุก SKU ในกลุ่มด้วยผลรวม** ถ้าผลรวมดีกว่า (`r.pooled = true`, `r.ownLevel` เก็บค่าเดิมของตัวเดี่ยวไว้ดูใน tooltip) — เห็นผลทันทีใน drawer (การ์ด "รวมกลุ่ม N SKU" เปลี่ยนสี), ในตาราง/ภาพรวม (ป้าย ⇄), และ**คงอยู่หลัง reload** (บันทึกลง `sku_groups` จริง ไม่ใช่แค่ state ชั่วคราว) หน้า "คู่มือ" section "🔁 สินค้าทดแทน" ก็อธิบายพฤติกรรมนี้ไว้อยู่แล้วด้วยตัวอย่าง — **ถ้าเจ้าของหรือทีมบอกว่า "เพิ่มสินค้าทดแทนแล้วไม่เห็นผล" ให้เช็คก่อนว่าตัวที่เลือกมามีคงเหลือจริงหรือเปล่า (ถ้าตัวทดแทนก็ของหมดเหมือนกัน ผลรวมก็ยังวิกฤตตามจริง ไม่ใช่บั๊ก) แล้วเช็คตั้งค่า "สินค้าทดแทน: ให้สี/Status จากผลรวมกลุ่ม" ว่าเปิดอยู่ (ค่ากลาง ตั้งค่า → poolSubs) ก่อนจะคิดว่าต้องเขียนโค้ดใหม่**
เพิ่มตารางใหม่: แก้ `db/schema.sql` (CREATE IF NOT EXISTS) + สร้าง `db/migrations/NNN_*.sql` สำหรับ DB ที่มีอยู่แล้ว

**3 ก.ย. 2569 — เพิ่มกล่อง "💬 ความคิดเห็น / เหตุผลพิเศษ" ใน drawer ของแต่ละ SKU (ทำแล้ว อย่าทำซ้ำ)**: เจ้าของขอ text box ไว้ comment เหตุผลพิเศษ (เช่น SKU วิกฤตแต่มีเหตุผลนอกเหนือจากสินค้าทดแทน) พร้อม log ว่าใครบันทึก+เมื่อไร — **ใช้ฟิลด์ `sku_settings.note` ที่มีอยู่แล้วเดิม ไม่ได้เพิ่มตาราง/schema ใหม่** (ฟิลด์นี้เคยเป็น input บรรทัดเดียวฝังอยู่ในฟอร์ม "ปรับค่าเฉพาะ SKU" ซึ่งไม่มีใครสังเกตเห็น) สิ่งที่เปลี่ยนใน `app.js`/`openDrawer()`:
  - ย้าย/ขยาย field `note` ออกมาเป็น `<textarea>` ในการ์ดแยกต่างหาก "💬 ความคิดเห็น / เหตุผลพิเศษ" อยู่เหนือการ์ด "ปรับค่าเฉพาะ SKU" ให้เห็นชัดทันทีที่เปิด SKU (ไม่ต้องเลื่อนหาในฟอร์มตัวเลข) — ยังอยู่ใน `<form id="drForm">` เดียวกัน กดปุ่ม 💾 บันทึก เดิมก็บันทึกพร้อมกันหมด (ไม่ได้แยกปุ่ม save เพื่อกันบั๊กเขียนทับ settings/manual_status เดิมถ้า save แยก)
  - ใต้กล่อง textarea โชว์ "บันทึกล่าสุดโดย {team} · {วันเวลา}" ทันที (มาจาก `sku_settings.updated_by`/`updated_at` ที่ผูกกับ note/settings/manual_status ร่วมกันอยู่แล้ว) — และทุกครั้งที่กดบันทึกจะเห็น log `SKU_UPDATE` (team+ts+เนื้อความ) เพิ่มในการ์ด "ประวัติการแก้ไข SKU นี้" ด้านล่างของ drawer เหมือนเดิม (endpoint/logic ฝั่ง `src/index.js` ไม่ได้แก้เลย มีอยู่แล้ว)
  - เพิ่มไอคอน 💬 ต่อท้ายชื่อ SKU ทั้งในตาราง "รายการ SKU" (คอลัมน์ `code`) และตาราง "ต้องจัดการก่อน (15 อันดับ)" ในหน้าภาพรวม เมื่อ `it.note` ไม่ว่าง — hover ดู preview ข้อความได้โดยไม่ต้องเปิด drawer
  - ทดสอบแล้วด้วย wrangler dev + Playwright: บันทึก comment แล้ว reload เห็นค่าคงอยู่, log ขึ้นถูกต้อง, ไอคอนขึ้นในตาราง, **และสำคัญ: แก้เฉพาะ comment ไม่ทำให้ค่า override อื่น (ltDays, manual_status ฯลฯ) ของ SKU เดิมหายไป** (เพราะฟอร์มเดียวกัน ส่งค่าที่ prefill ไว้กลับไปด้วยเสมอ)
  - ถ้าเจ้าของขอฟีเจอร์นี้อีก **อย่าสร้าง field/endpoint ใหม่** ให้ชี้ไปที่การ์ด "💬 ความคิดเห็น / เหตุผลพิเศษ" ใน drawer แทน

**10 ก.ย. 2569 — Lot / วันหมดอายุ จาก Odoo ในหน้า dp (ทำแล้ว อย่าทำซ้ำ)**: เจ้าของอยากเห็นในหน้า SKU ว่า "มี lot อะไรบ้าง หมดอายุเมื่อไร" (ดูจาก Odoo Inventory › Stock on hand) — ข้อมูลมาจากโปรเจกต์ `Auto_Approve_Odoo` แท็บ ⏳ วันหมดอายุ ปุ่ม **"📤 Export ให้ dp"** → ไฟล์ `exports\expiry_dp_*.csv` (คอลัมน์ company, code, product_code, product, lot, location, qty, reserved, exp, mfg, in_date · วันที่เป็นเวลาไทยแล้ว) → ลากเข้าช่อง **"④ Lot / วันหมดอายุ จาก Odoo"** ในหน้าอัปเดตข้อมูล (แบบเดียวกับวันที่ PO ช่อง ③ ไม่ยิง API ตรงระหว่าง 2 โปรแกรม)
  - ฝั่ง server: ตาราง `sku_lots` (migration `006_sku_lots.sql` + schema.sql) · `POST /api/import/lots` (แทนที่ทั้งชุด "ต่อบริษัท" ในก้อนแรก replace=true — lot ที่ใช้หมดต้องหายไป จึงไม่ upsert รายแถว) · `/api/items` ส่ง `lots` = สรุปต่อ (company, code, product_code): n, qty, min_exp, expired_qty, soon_qty(≤90 วัน) + `lotsMeta` · `GET /api/items/:company/:whs/:code/lots?inv=` = รายล็อต (จับคู่ `code` หรือ `product_code = inv_id`) · ทั้ง 2 endpoint ครอบ try/catch — **ยังไม่รัน migration 006 เว็บก็ยังใช้ได้ แค่ไม่มีข้อมูล lot** (import จะฟ้อง no such table)
  - ฝั่ง client (`app.js`): `S.lots` map (key `company|code` และ `company|inv:product_code`), `lotsOf(it)` จับคู่ code ก่อน ไม่เจอค่อย inv_id (สินค้า Lumie ไม่มี ref_old_id ทุกตัว + สินค้าใหม่ของ SLC), คอลัมน์ **"หมดอายุ (lot)"** ในรายการ SKU (หลังคอลัมน์ PO ค้าง; sort ตามวันที่เหลือ), การ์ด **"⏳ Lot / วันหมดอายุ"** ใน drawer (`renderLots()` ดึงสดตอนเปิด แยกกลุ่ม หมดอายุแล้ว/≤90/≤180/ปกติ), ช่อง ④ ใน `viewImport` (`parseLots()` ใน parser.js) · เกณฑ์ `LOT_WARN_DAYS = 90`, `LOT_WATCH_DAYS = 180` ค่าเดียวกับ `config.yaml → expiry` ของ Auto_Approve_Odoo (ถ้าเจ้าของเปลี่ยนฝั่งโน้น ให้เปลี่ยนที่นี่ด้วย) · นับวันจาก**วันนี้จริง** ไม่ใช่ asOf ของไฟล์ Master
  - **บั๊กที่เจอระหว่างทำ (แก้แล้ว)**: `excelDateToISO()` ใน parser.js จับ "2026-09-10" ด้วย regex วัน-เดือน-ปี กลายเป็น "2010-09-26" → **วันที่ PO (pr_eta/pr_date) ที่เคย import ผ่านช่อง ③ ก่อน 10 ก.ย. 2569 ผิดหมด** (ขึ้นเป็นปี 2010–2020 → โดน flag PO เกินกำหนดผิดๆ) แก้ให้เช็ค ISO ก่อน + regex เดิมใส่ `^` — **ให้เจ้าของ export วันที่ PO จาก Auto_Approve_Odoo แล้วลากเข้าช่อง ③ ใหม่หนึ่งรอบหลัง deploy** ค่าจะถูกเขียนทับเป็นค่าที่ถูกต้อง
  - ทดสอบแล้ว (wrangler dev local + Playwright): import 6 แถว 2 บริษัท → คอลัมน์ขึ้น "21 ส.ค. 69 · หมดแล้ว 20 วัน · 3 lot · หมดแล้ว 300", drawer แสดง 3 lot แยกกลุ่ม, จับคู่ด้วย inv_id ได้, ไม่มี JS error
  - PWA: เพิ่มปุ่ม **"⬇ ติดตั้งแอปบนเครื่องนี้"** ในหน้าตั้งค่า (index.html เก็บ `beforeinstallprompt` ไว้ใน `window.__bip` เพราะ event ยิงก่อน app.js พร้อม) · ตรวจเว็บจริงบน Cloudflare 10 ก.ย. 2569 แล้ว manifest/icon/SW ถูกต้องทุกอย่าง (`APP_BUILD` บนเว็บ = 2026-09-08 แปลว่าเจ้าของ deploy รอบก่อนสำเร็จ) — ที่ Edge/Chrome ไม่โชว์ปุ่มติดตั้งเพราะ**ติดตั้งไปแล้ว** (ภาพที่เจ้าของส่งมาเป็นหน้าต่างแอปอยู่แล้ว) ทางออกคือสร้างทางลัดจาก `edge://apps` / `chrome://apps` · `sw.js` VERSION → dp-v7

**18 ก.ย. 2569 (รอบ 2) — หน่วยนับ (UoM) + ขนาดบรรจุ**: เจ้าของเปิดหน้า `SLC Peptide Serum (Glow Code) (Volume: 3 ml)` แล้วถามว่า "แนะนำสั่ง 1,183 ml นี่มันเป็นไร ขวด CC หรืออะไร"

- **ปัญหาจริง**: ระบบนับด้วยหน่วยของ Odoo (`ml`/`g`/`Unit`/`pc`/`Shot`) แต่ทีมจัดซื้อสั่งเป็น **ขวด/กล่อง/แพ็ค/ทิป** → ตัวเลข "แนะนำสั่ง" เอาไปสั่งของไม่ได้
- **UoM ที่มีจริงในระบบ** (นับจากไฟล์ Master): `Unit` 703 · `pc/PC` 409 · `Pack of N` ~48 · `Shot` 26 · `g` 18 · `ml` 15 · `Tablet` 15 · `Capsule` 3 — คำอธิบายไทยอยู่ใน `UOM_LBL`
- **`readPackFromName(name, uom)`** อ่านขนาดบรรจุจากชื่อสินค้า (`PACK_RULES`) — รูปแบบที่เจอจริง: `(Volume: 3 ml)` 171 ตัว · `(Volume: N ml, Strength: N mg)` 63 · `(Size: ...)` 49 · `(Volume: N g)` 38 · `(Pack of N)` 21 · `(Volume: N Capsules/bottle)` 24 · `N shot/Tip` · **จับได้ 422/1,239 = 34%** ที่เหลือคือของที่เป็นหน่วยเดี่ยวอยู่แล้ว (เข็ม ไหม ใบมีด) ซึ่งไม่ต้องแปลง
- **กฎที่สำคัญที่สุดของฟีเจอร์นี้ — `usable`**: แปลงเป็นจำนวนขวดได้**เฉพาะเมื่อหน่วยในวงเล็บตรงกับ UoM ที่ระบบนับ**
  - `UoM = ml` + `(Volume: 3 ml)` -> 1 ขวด = 3 ml -> **แปลงได้** (1,183 ml ~ 395 ขวด)
  - `UoM = pc` + `(Volume: 3000 ml)` (LipoFilter Canister) -> 3000 ml คือ**ความจุของภาชนะ ไม่ใช่ตัวคูณ** -> **ห้ามหาร** ไม่งั้นได้จำนวนผิดมหาศาล · `packText()` คืน `''` และการ์ดข้อมูลหลักขึ้นคำเตือน "หน่วยไม่ตรงกัน"
  - `UoM = Pack of 10` -> ระบบนับเป็น**แพ็ค** -> แสดง "= N ชิ้น" (คูณ ไม่ใช่หาร)
- **ค่าที่ทีมกรอกเองมาก่อนเสมอ**: `pack_qty` (จำนวน UoM ต่อ 1 หน่วยสั่งซื้อ) + `pack_label` (ขวด/กล่อง/แพ็ค/ทิป) อยู่ใน **`TEAM_FIELDS`** -> แก้ที่การ์ด "ข้อมูลหลักของ SKU" · ช่องมี placeholder เป็นค่าที่ระบบเดาได้จากชื่อ ให้กดยืนยันง่ายๆ · คอลัมน์สร้างเองผ่าน `FC_COLS` (`ensureForecastCols` ครอบทั้ง `fc_*` และ `pack_*` แล้ว — **เรียกใน `/api/items`, `PUT .../fields`, `POST .../fields-bulk`, `/api/import/forecast`**)
- **แสดงผลที่ไหนบ้าง**: หัว drawer (`uomChip`) · การ์ดสรุป "แนะนำสั่ง" · คอลัมน์ "แนะนำสั่ง" ในตาราง SKU (บรรทัดสีฟ้าใต้ตัวเลข) · ตารางสินค้าในหน้าผู้ขาย · ตารางแผนตุนของเครื่องคิดดีล · การ์ดคู่มือใหม่ "หน่วยนับ (UoM) และขนาดบรรจุ"
- **`window.__dp`** — เปิดช่องอ่านสถานะ/ฟังก์ชันจากคอนโซลและจาก Playwright (app.js เป็น ES module ตัวแปรจึงไม่หลุดออก window เอง) เช่น `__dp.packText(__dp.S.rows[0].it, 1183)` · **อ่านอย่างเดียว ไม่มีอะไรแก้ข้อมูลได้**
- ทดสอบ Playwright 11 ข้อ (3 เคสแปลงหน่วย · ตาราง · หัว drawer · ช่องกรอก + placeholder · กรอกเองแล้วมีผล · คู่มือ) + รัน `scripts/e2e_phase2.mjs` ซ้ำได้ 27/27 ไม่มี regression · `APP_BUILD = 2026-09-18b` · `sw.js` **dp-v15**
- **ถ้าจะเพิ่มรูปแบบชื่อใหม่** ให้เติมใน `PACK_RULES` แล้วรันเทสต์แปลงหน่วย 3 เคสข้างบนซ้ำ — **อย่าเพิ่มกฎที่ทำให้หน่วยไม่ตรงกันกลายเป็น usable**

**18 ก.ย. 2569 — แท็บ "🤝 ผู้ขาย" (vendor analysis + เครื่องคิดดีลสิ้นไตรมาส)**: โจทย์จากทีมจัดซื้อ — Galderma ให้ส่วนลดถ้าสั่งก่อนสิ้นไตรมาส

- **ออกแบบให้ใช้งานได้ทันทีโดยไม่ต้องรอ Odoo**: ตารางผู้ขายทั้งหมดคำนวณสดจาก `S.rows` (items.supplier + SOH + PO ค้าง + ต้นทุน + สูตรเดียวกับหน้ารายการ SKU) · สิ่งที่ต้องรอ Odoo มีแค่คอลัมน์ **"ส่งตรงเวลา"** กับการ์ดประวัติ PR/PO — ถ้ายังไม่มีก็ขึ้น `–` และบอกวิธีเอาเข้า
- **ตาราง `vendor_scores`** (สร้างเองด้วย `ensureVendorTables()` ไม่ต้อง migration) เก็บเฉพาะ 2 อย่างที่ข้อมูลอัตโนมัติไม่มี:
  ① คะแนน 5 ด้าน `s_delivery/s_price/s_quality/s_service/s_flex` — **ยังไม่มีสูตร เจ้าของสั่งให้ default 5 เต็มไปก่อน** (`sc[k] == null ? 5 : +sc[k]` ฝั่ง client) ② เงื่อนไขดีล `deal_type/deal_pct/deal_min/deal_note/deal_until`
- **ตาราง `vendor_docs`** = 1 แถวต่อ 1 ใบ PR/PO (ไม่เก็บรายบรรทัด — บรรทัดมีเป็นหมื่นและหน้าเว็บไม่ได้ใช้) · `POST /api/import/vendor-docs` **แทนที่ทั้งชุดต่อบริษัท** (ใบที่ถูกยกเลิกใน Odoo ต้องหายจาก dp ด้วย)
- **นิยาม "ส่งตรงเวลา" (ตัดสินที่ระดับใบ)**: รับของครบทุกบรรทัดแล้ว และ `max(date_done) <= max(date_planned)` → ตรงเวลา · **ยังรับไม่ครบ = `on_time` เป็น NULL ไม่เอาไปคิด %** (สำคัญ — ไม่งั้นใบที่ยังไม่ถึงกำหนดจะถูกนับเป็น "ไม่ตรงเวลา")
- **เครื่องคิดดีล (`renderDealCalc`)** — หัวใจของงานรอบนี้
  - แผนตุน = `ใช้/วัน × (LT + cover เดือน) + safety − (คงเหลือ + PO ค้าง)` ปัด MOQ/ทวีคูณ · **ใช้ `r` จาก `evaluate()` ตัวเดียวกับหน้ารายการ SKU** ห้ามเขียนสูตรใหม่ซ้ำ ไม่งั้นตัวเลข 2 หน้าจะไม่ตรงกัน
  - **"ผลตอบแทนต่อปี" = (ส่วนลด ÷ เงินที่จ่ายเร็วขึ้น) ÷ (cover/2 เดือน ÷ 12)** — หาร 2 เพราะของทยอยถูกใช้ เงินจึงจมเฉลี่ยครึ่งช่วง · ตัวเลขนี้ตั้งใจให้เจ้าของ (Head of Corporate Finance) เอาไปเทียบกับ**ต้นทุนเงินของบริษัท**ตรงๆ · เคยใช้ "คุ้มไหม = ส่วนลด ÷ เงินที่จ่ายเร็วขึ้น" แล้วมันแค่สะท้อน % ส่วนลด ไม่มีความหมาย
  - เตือน 2 อย่างเสมอ: **เกินเพดานสต็อก** (`after > maxMonths`) และ **เสี่ยงหมดอายุ** (มีล็อตใกล้/เลยหมดอายุค้างอยู่ **และ** แผนตุนครอบคลุมนานกว่าวันที่ล็อตนั้นจะหมดอายุ — ไม่ใช่แค่ "มี soon_qty" ซึ่งกล่าวเกินจริง)
  - เส้นตายคิดเองจาก `deal_type` (สิ้นไตรมาส/สิ้นเดือน) เว้นแต่กรอก `deal_until` ทับ
- ไฟล์: `viewVendors` / `vendorRows` / `VD_COLS` / `openVendor` / `renderDealCalc` / `exportVendorCsv` ใน `app.js` · state อยู่ใน `VD` · หน้ารายละเอียดใช้ `.drawer` เต็มจอตัวเดียวกับ SKU (คลิก SKU ในตารางแล้วเด้งไป `openDrawer` ต่อได้)
- **ฝั่งบอท**: `odoo/vendor_sync.py` (`fetch_vendor_docs` / `push_vendor_docs`) · `config.yaml → vendor_sync` · รวมอยู่ใน `_dp_run_all` **เป็นชุดที่ 4 ต่อจากวันที่ PO** และ **ครอบ try/except แยก** — ชุดนี้ล้มต้องไม่ทำให้ 3 ชุดแรกที่สำเร็จแล้วดูเหมือนล้มไปด้วย
- ทดสอบ: FakeRPC 15 ข้อ (แยกบริษัท · ข้ามบริษัทที่ไม่ได้ map · on_time NULL เมื่อรับไม่ครบ · ช้า/ตรงเวลา · ส่งซ้ำไม่ซ้อน) + Playwright 19 ข้อ (ตาราง · คะแนนตั้งต้น 5 · ตั้งดีลแล้วแถบนับถอยหลังโผล่ · เครื่องคิดดีล · เปลี่ยน cover แล้วตัวเลขเปลี่ยน · คลิก SKU เด้งไปหน้าสินค้า) ไม่มี JS error · `APP_BUILD = 2026-09-18` · `sw.js` **dp-v14**
- **ยังไม่ได้ทำ (ถ้าเจ้าของถาม)**: ราคาต่อหน่วยรายใบ/แนวโน้มราคาต่อผู้ขาย · เปรียบเทียบราคาข้ามผู้ขายสำหรับสินค้าตัวเดียวกัน · สูตรคะแนนอัตโนมัติ · เงื่อนไขดีลแบบขั้นบันได (ซื้อครบ X ลด Y%)

**17 ก.ย. 2569 (รอบ 5) — dp รับค่าพยากรณ์จากโมเดล ML แล้ว (ปิดสวิตช์ไว้ก่อน)**

- **`POST /api/import/forecast`** (`src/index.js`) — รับ `{company, month, rows:[{code, fc_next, fc_mult, abc, seg}], replace, final}`
  - เก็บลง**คอลัมน์ใหม่** `fc_next / fc_mult / fc_abc / fc_seg / fc_ts / fc_month` · `ensureForecastCols()` ยิง `ALTER TABLE ADD COLUMN` แล้วกลืน error "duplicate column" (D1 ไม่มี IF NOT EXISTS) → **ไม่ต้องรัน migration**
  - **ไม่ทับ `usage_json` หรืออะไรของเดิมเลย** — เจตนาคือให้รันคู่กับ AVG เดิมเพื่อเทียบกันก่อน
  - จับคู่ด้วย `(company, code)` ทุก whs — ค่าพยากรณ์เป็นของ "สินค้า" ไม่ใช่ของคลัง · ก้อนแรก `replace` ล้าง `fc_*` ของบริษัทนั้นก่อน (SKU ที่โมเดลไม่ส่งมาต้องไม่ค้างค่าเดือนที่แล้วหลอกตา)
  - meta รอบล่าสุดเก็บที่ `settings.fcMeta` แล้วส่งออกทาง `/api/items`
- **`calc.js`**: `useForecast` / `useForecastSafety` / `forecastSafetyCap` (ค่าเริ่มต้น **false / false / 60**)
  - เปิด `useForecast` → `evaluate()` ใช้ `item.fc_next` แทน `computeAverage()` · ผลลัพธ์มี `r.avgSrc` ('forecast' | 'history') และ `r.avgHist` ให้เทียบเสมอ
  - เปิด `useForecastSafety` → safety = `(fc_mult − 1) × daily × LT` **จำกัดไม่เกิน `forecastSafetyCap` วัน** (กันของที่ประวัติขาดๆ หายๆ แล้วตัวคูณพุ่ง 6 เท่า) · `r.safetySrc` บอกที่มา
- **`app.js`**: คอลัมน์ **"พยากรณ์"** ในตาราง (`fcCell` โชว์ค่า + ป้าย ABC + ส่วนต่างจากค่าเฉลี่ย) · การ์ด **"🤖 ค่าพยากรณ์จากโมเดล"** ใน drawer (`fcCard`, คอลัมน์ซ้าย) · 2 สวิตช์ + แถบสถานะในหน้า **ตั้งค่า** · การ์ดคู่มือใหม่
- **ฝั่งส่งข้อมูล**: `..\ml\push_to_dp.py` (ไม่ต้องมี pandas/lightgbm) รัน `python forecast.py` ก่อนแล้วค่อย push · **PIN รับจาก `--pin` หรือ env `DP_PIN` ห้าม hardcode**
- **ผลที่เจ้าของเลือก**: ชั้น A ระดับบริการ 88% · B 90% · **C คงกฎเดิมเผื่อ 45 วัน** → fill 88.8%→89.9% · ชั้น C 92.5%→96.7% · **เงินจม −22%** (วัดเป็นบาท ไม่ใช่จำนวนชิ้น)
- ทดสอบ Playwright 13 ข้อผ่าน (คอลัมน์ขึ้น · การ์ดขึ้น · สวิตช์บันทึกได้ · เปิดแล้วตัวเลขในตารางเปลี่ยนจริง · drawer บอกว่ากำลังใช้ค่าไหน) ไม่มี JS error · `APP_BUILD = 2026-09-17d` · `sw.js` **dp-v13**
- **⚠️ ห้ามลบ/เปลี่ยนชื่อคอลัมน์ `fc_*`** โดยไม่แก้ `push_to_dp.py` ฝั่ง ml ด้วย

**17 ก.ย. 2569 (รอบ 4) — โมเดล ML พยากรณ์ความต้องการ (โปรเจกต์แยก `..\ml`)**: เจ้าของสั่งทำโมเดล ML ช่วยตัดสินใจ plan/forecast + EDA + backtest + กราฟ

- **อยู่คนละโฟลเดอร์**: `Demand_Planning_Dashbaord\ml` (พี่น้องกับ `demand-planning-dashboard`) มี `CLAUDE.md` / `SKILL.md` ของตัวเอง — **อ่านที่นั่นก่อนแตะเรื่องพยากรณ์**
- **ยังไม่ได้ต่อเข้าเว็บ dp** — เป็นชุดสคริปต์วิเคราะห์ + รายงาน `DP_Forecast_Report.html` + `forecast_next_month.csv`
- **ผลที่กระทบ dp โดยตรง**: สูตร AVG ที่ `calc.js` ใช้อยู่ (ค่าเฉลี่ย 12 เดือน) **แม่นเพียง 64.1%** ขณะที่โมเดลได้ 78.8% และแม้แต่การเดาว่า "เดือนหน้า = เดือนนี้" เฉยๆ ยังได้ 77.0% → **ถ้าเจ้าของถามว่าจะปรับปรุงอะไรใน dp ได้มากที่สุด คำตอบคือสูตรนี้**
- **แผนที่ตกลงกันไว้ (ยังไม่ทำ)**: บอทคำนวณค่าพยากรณ์ตอนเปิด RUN.bat แล้ว POST เข้า dp เป็น**คอลัมน์ใหม่** — **ห้ามทับ `usage_json`/AVG เดิม** ให้รันคู่กัน 1–2 เดือนแล้วค่อยสลับ · และเปลี่ยน `safetyDays: 30` เป็นตัวคูณตามกลุ่ม (`calibration_prod.json`)
- **ข้อมูลที่ขอเพิ่มจาก Odoo**: ดึง `stock.move.line` **รายวัน** ย้อนหลัง 3 ปี แทนการรวมเป็นรายเดือน 12 เดือน (แก้ที่ `master_sync.py` ฝั่งบอท) — ทดสอบแล้วว่าการเพิ่ม**คอลัมน์**ไม่ช่วย (ablation −0.03 จุด) แต่การเพิ่ม**ความถี่**คือคอขวดจริง

**17 ก.ย. 2569 (รอบ 3) — หน้ารายละเอียด SKU เต็มจอ + เอาเมนูอัปโหลดออกจากเมนูหลัก**

- **`.drawer` เปลี่ยนจากแผงชิดขวา 760px เป็นเต็มจอ** (`position:fixed; inset:0; width:100%`) เจ้าของบอกว่า "มันโชว์แค่มุมขวา"
  - โครงใหม่ใน `openDrawer()`: `.drawer-head` (sticky บนสุด เต็มความกว้าง) → `.drawer-inner` (max-width 1560px จัดกลาง) → `.media-row` เต็มความกว้าง → **`.dgrid` 2 คอลัมน์**
  - **คอลัมน์ซ้าย `.dcol` = ดู** (กราฟการใช้ · กราฟคาดการณ์ · สต็อกตามที่เก็บ · Lot/วันหมดอายุ · สินค้าทดแทน) · **คอลัมน์ขวา = แก้** (ข้อมูลหลักของ SKU · ความคิดเห็น · ปรับค่าเฉพาะ SKU · What-if · ปุ่มบันทึก · ประวัติ)
  - ยุบเหลือคอลัมน์เดียวที่ ≤ 1180px (มีเทสต์ที่ 390px)
  - **เต็มจอแล้วคลิก backdrop ปิดไม่ได้** (ไม่มี "ข้างนอก") → เพิ่ม **Esc** (`onEsc` ผูกตอนเปิด ถอดใน `close()` กันซ้อนกันหลายตัว) และปุ่มมุมขวาบนเปลี่ยนจาก `×` เป็น "✕ ปิด" · `#drawerBackdrop` ยังคงไว้เพื่อบล็อกการคลิกทะลุ
  - ถ้าจะเพิ่มการ์ดใหม่ใน drawer ต้องเลือกให้ถูกคอลัมน์ — การ์ด "ดู" ใส่ก่อน `</div>\n  <div class="dcol">` การ์ด "แก้" ใส่หลัง
- **เมนู "⇪ อัปเดตข้อมูล" ถูกลบออกจาก sidebar ใน `public/index.html`** — เจ้าของสั่ง "ยังมีหน้า upload อยู่เลย เอาออกได้มะ เพราะเรา direct จาก Odoo อยู่แล้ว"
  - **แต่ route `#/import` และ `viewImport()` ยังอยู่ครบและยังใช้งานได้** — เข้าผ่านปุ่ม **"เปิดหน้านำเข้าจากไฟล์"** ในหน้า **ตั้งค่า** (การ์ดสีฟ้าบนสุด) · หัวหน้าเปลี่ยนเป็น "นำเข้าจากไฟล์ [ทางสำรอง]" + ลิงก์ "← กลับไปหน้าตั้งค่า"
  - **เจตนา: ไม่ลบทิ้ง** เพราะเป็นทางกู้ทางเดียวถ้า Odoo ล่มหรืออยากย้อนข้อมูลจากไฟล์เก่า · ถ้าเจ้าของสั่งลบจริงๆ ให้ลบ `viewImport` + `VIEWS.import` + parser ที่เกี่ยวข้อง **แต่ห้ามลบ endpoint `/api/import*`** เพราะบอท Auto_Approve_Odoo ใช้ทุกวัน
  - ข้อความทุกที่ที่เคยเขียนว่า "ไปที่เมนูอัปเดตข้อมูล" ถูกแก้ให้ชี้ไปที่ Auto_Approve_Odoo หรือหน้าตั้งค่าแทนแล้ว (empty state ของภาพรวม/แถบวันที่/คอลัมน์ lot/แท็บวันหมดอายุ/คู่มือ)
- `APP_BUILD = 2026-09-17c` · `sw.js` **dp-v12** · ทดสอบ Playwright 14 ข้อ (เมนูหาย · ทางสำรองเข้าได้ · เต็มความกว้างจอจริง · 2 คอลัมน์อยู่คนละฝั่ง · การ์ดข้อมูลหลักอยู่ขวา · กราฟยังวาด · Esc ปิด · มือถือยุบคอลัมน์เดียว) ไม่มี JS error

**17 ก.ย. 2569 (เฟส 2) — แก้ค่าที่ทีมเป็นเจ้าของในหน้าเว็บได้แล้ว → เลิกอัปโหลด Excel ได้จริง**: เฟส 1 ทำให้ตัวเลขมาจาก Odoo เอง แต่ Class/Type/MOQ/Remark ยังมาจากไฟล์ Master ทางเดียว เฟสนี้ปิดช่องว่างนั้น

- **`TEAM_FIELDS` ใน `src/index.js`** = whitelist ของคอลัมน์ที่ทีมเป็นเจ้าของ: `class`, `lt_days`, `moq`, `mult`, `capacity`, `whs_max`, `active`, `remark`, `update_note` (+ `whs` แยกต่างหาก ดูข้างล่าง)
  - ⛔ **ห้ามเพิ่มคอลัมน์ที่อยู่ใน `ODOO_COLS` ลงใน `TEAM_FIELDS` เด็ดขาด** (inv_id/name/uom/supplier/cost/soh_*/po_out_*) และห้ามเพิ่ม `pr_*` ด้วย — import รอบถัดไปจะเขียนทับทันที ผู้ใช้จะ "แก้แล้วหาย" โดยไม่มีอะไรฟ้อง · endpoint ทิ้งคีย์นอก whitelist แบบเงียบๆ (มีเทสต์คุมไว้)
  - `cleanTeamFields()` ตรวจชนิด/ช่วงค่า · **ค่าว่าง/null = สั่งล้างเป็น NULL** (ไม่ใช่ "ไม่เปลี่ยน") — ฝั่ง UI จึงต้องส่งทุกช่องมาเสมอในโหมดแก้เดี่ยว และส่งเฉพาะช่องที่ติ๊กในโหมดแก้หลายตัว
- **`PUT /api/items/:company/:whs/:code/fields`** (planner เท่านั้น) — แก้ SKU เดียว · รับ `whs` มาด้วยได้ = **ย้าย Type ซึ่งเป็นการเปลี่ยน PK จริงๆ**
  - ย้ายแล้วต้อง `UPDATE whs` ใน **`sku_settings` และ `sku_media`** ตามด้วย (PK เดียวกัน) · `sku_groups` และ `sku_lots` ไม่มีคอลัมน์ whs จึงไม่ต้องย้าย
  - ถ้าปลายทางมีแถวรหัสเดียวกันอยู่แล้ว → **409 ไม่รวมแถวให้เอง** (เคยเจอจริงว่ารหัสเดียวกันถูกแยกเป็น 2 แถวตาม Type การรวมเป็นการตัดสินใจของคน ไม่ใช่ของโค้ด)
  - ค่าที่รับได้ของ Type อยู่ที่ `WHS_VALUES` (`src/index.js`) และ `WHS_OPTS` (`app.js`) — **แก้ต้องแก้ทั้ง 2 ที่**
- **`POST /api/items/fields-bulk`** — แก้หลาย SKU พร้อมกัน (ไม่เกิน 3,000/ครั้ง, batch ละ 60) · **ไม่รองรับเปลี่ยน Type** เพราะเป็นการย้าย PK ที่ชนกันได้ · นับ `updated` จาก `meta.changes` จริง ไม่ใช่จำนวนที่ส่งไป
- **ประวัติ (ที่มาที่ไป)**: แก้เดี่ยว log `SKU_FIELDS` เก็บ **ค่าเดิม → ค่าใหม่ เฉพาะช่องที่เปลี่ยนจริง** · แก้หมู่ log `SKU_FIELDS_BULK` เก็บ fields + จำนวน + รหัส 40 ตัวแรก (`truncated: true` ถ้าเกิน) — เห็นได้ทั้งที่การ์ด "ประวัติการแก้ไข SKU นี้" ใน drawer และเมนู "Log การใช้งาน"
- **ฝั่งหน้าเว็บ (`app.js`)**
  - การ์ด **"🏷️ ข้อมูลหลักของ SKU"** ใน drawer (`masterCard()`) — **อยู่นอก `<form id="drForm">` โดยตั้งใจ** เพราะ drForm เป็นของ "ปรับค่าเฉพาะ SKU" ซึ่งเขียนลง `sku_settings` คนละตาราง คนละ endpoint · ถ้าเอามารวมฟอร์มเดียว `readForm()` จะกวาดช่องพวกนี้ไปปนกับ settings
  - หน้ารายการ SKU: คอลัมน์ติ๊ก (`selcol` / `S.sel` เป็น Set ของ `company|whs|code`) + แถบ `#selBar` ("เลือกทั้งหมดที่กรองไว้" / "ล้าง" / "✏️ แก้ค่าหลายตัว") + modal `openBulkEdit()` ที่ทุกช่องปิดไว้จนกว่าจะติ๊ก และมีพรีวิวว่าจะเปลี่ยนอะไรก่อนกดบันทึก
  - **checkbox ต้อง `e.stopPropagation()`** ไม่งั้นคลิกแล้วเปิด drawer ของแถวนั้นไปด้วย (มีเทสต์คุม)
  - `WHS_OPTS` / `ACTIVE_OPTS` ถูกย้ายไปประกาศ**ก่อน** `BULK_FIELDS` — เจอ TDZ จริงตอนทำ (`const` ถูกใช้ตอนประเมิน `BULK_FIELDS` ซึ่งอยู่บนกว่า) หน้าเว็บขาวทั้งหน้า
  - Export CSV เพิ่มคอลัมน์ MOQ / Mult / WHS max / Capacity / Active / Remark / Update note ไว้ให้สำรองค่าที่ทีมตั้งเองก่อนเลิกใช้ Excel
- **ตัวเลขค้างจาก Excel ที่ตัดทิ้งรอบนี้** (ไม่งั้นจะโชว์ค่าปี 2569 ไปตลอดกาลหลังเลิกอัปโหลด)
  - `replace` ของ `/api/import/odoo-master` ล้าง **`soh_tlh_branch` และ `exp_qty`** เพิ่มจากเดิม
  - **"ใกล้หมดอายุ" เปลี่ยนแหล่งเป็น `sku_lots`** — `loadData()` เขียนทับ `it.exp_qty` ด้วย `expired_qty + soon_qty` ของ lot จริง เก็บค่าเดิมไว้ที่ `it.exp_qty_sheet` และ mark `it.exp_src = 'lot'` (drawer โชว์ป้าย "(lot)" / "(ชีท)" พร้อม tooltip) · มีผลกับ `subtractExpiring` ใน calc.js ด้วย
  - ที่ยัง**หยุดนิ่ง**ไว้ที่ค่าจาก Excel ครั้งสุดท้าย: `sheet_avg`, `sheet_total_months`, `sheet_status` — ใช้แค่ตัวกรอง "ต่างจากชีท" ซึ่งกลายเป็นการเทียบกับอดีต (เขียน tooltip บอกไว้แล้ว) · **ถ้าเจ้าของบ่นว่าตัวกรองนี้แปลก ให้เสนอถอดออก ไม่ใช่ไปหาทางเติมค่าใหม่**
- **ทดสอบแล้ว**: E2E `wrangler dev --local` 27 ข้อ (แก้เดี่ยว/ล้างเป็น null/validation/คอลัมน์ Odoo ถูกทิ้ง/ย้าย Type + sku_settings ตามไป/bulk/import Odoo ทับแล้วค่าทีมยังอยู่/ประวัติ/viewer โดน 403) + เทสต์ชน PK แยก (409 และไม่มีข้อมูลหาย) + Playwright 15 ข้อ (ติ๊กแล้วไม่เปิด drawer, พรีวิว, บันทึกจริงลง D1) · `APP_BUILD = 2026-09-17b` · `sw.js` **dp-v11**
  - เทสต์เก็บไว้ในโปรเจกต์แล้ว: **`scripts/e2e_phase2.mjs`** และ **`scripts/e2e_phase2_clash.mjs`** — เปิด `npx wrangler dev --local --port 8799` ค้างไว้แล้ว `node scripts/e2e_phase2.mjs` (เขียนลงฐานข้อมูล local เท่านั้น ห้ามชี้ remote)
- **คำตอบมาตรฐาน "เลิกอัปโหลด Excel ได้หรือยัง" → ได้แล้ว** (ตั้งแต่ 17 ก.ย. 2569 เฟส 2) · ช่องลากไฟล์ยังเปิดไว้เป็นทางสำรอง แต่เตือนไว้ว่า **import Master เขียนทับทั้งแถว** ค่าที่เพิ่งแก้ในเว็บจะหาย

**17 ก.ย. 2569 — ข้อมูล Master ดึงตรงจาก Odoo แล้ว (ทำแล้ว ใช้งานได้จริง)**: ผลรัน `discover_master_from_odoo.py` กับ Odoo จริงตอบครบทุกคำถาม จึงเขียนฟีเจอร์จริงต่อทันที
  - 🔑 **"การใช้ต่อเดือน" = ของที่ออกไปหาลูกค้า** — `stock.move.line` ที่ `location_dest_id.usage = 'customer'`, `state = done` · พิสูจน์กับไฟล์ Master จริง 24 SKU × 13 เดือน: **มัธยฐานอัตราส่วน 1.0000 · ตรงเป๊ะรายเดือน 289/312 ช่อง (92.6%)** · อีก 2 นิยามที่ลองแล้วผิด: "ออกจาก internal ทั้งหมด" เพี้ยนขึ้น (รวมตัดจ่าย/ปรับสต็อก) · "โอนคลัง→สาขา" เพี้ยน **10 เท่า** — **ห้ามเปลี่ยนนิยามนี้เองโดยไม่ทดสอบซ้ำแบบเดียวกัน**
  - **มี 5 บริษัทใน Odoo** (ไม่ใช่ 2): 1 Aesthetic Answer → dp `SLC` · 2 Claire Aesthetic → `Claire` · 3 Aesthetic Solution → `AAS` · 4 SLC Inter Lab → `InterLab` · 9 Lumie House → `Lumie` (แผนที่อยู่ใน `odoo/master_sync.py → DP_COMPANY`) เจ้าของสั่งเอาทั้งหมด
  - ⚠️ **รหัส SLC-MASTER-INV ซ้ำข้ามบริษัทจริง** — `IN000000034` ที่ Aesthetic Answer = Dexamethasone แต่ที่ Claire = Individual Single Lashes (เจอ 5 จาก 24 รหัสที่สุ่ม) → **ทุกการจับคู่ต้องมี company เสมอ** ยืนยันว่า PK (company, whs, code) ถูกแล้ว
  - **การจัดกลุ่ม location → ช่อง SOH** (เจ้าของยืนยันกฎเองจากรายชื่อจริง 122 แห่งของ Aesthetic Answer): ชื่อขึ้นต้น `EKW` → `soh_ekw` · `TLH-PHM` → `soh_phm` · ขึ้นต้น `TLH` อื่นๆ → `soh_tlh` · ที่เหลือ → `soh_branch` (สาขาใหม่ตกมาเป็น branch เองไม่ต้องแก้โค้ด) · อยู่ใน `bucket_of()` ของ `master_sync.py`
  - **Odoo ไม่มี**: Class (A/B/C/M/AR) ไม่มีเลย · MOQ ที่มีคือ `supplierinfo.min_qty` ซึ่งเป็น 0/1 ไม่ใช่ของทีม · Type/Remark/ACTIVE ก็ของทีม · **LT มีบางส่วน** (`supplierinfo.delay` ตรงกับ Master 11/12 ตัวที่มีข้อมูล แต่ครึ่งหนึ่งของ SKU ไม่มีผู้ขายผูก) → ใช้เป็น**ค่าตั้งต้นของสินค้าใหม่เท่านั้น**
  - **`POST /api/import/odoo-master` ใน `src/index.js`** — **ห้ามใช้ `upsertItems()` เด็ดขาด** (จะล้างค่าที่ทีมตั้งเป็น null) · แตะเฉพาะ `ODOO_COLS` = inv_id, name, uom, supplier, cost, soh_ekw/branch/tlh/phm, po_out_ekw/tlh + `usage_json` · **`pr_po/pr_qty/pr_date/pr_eta` ไม่อยู่ในนี้โดยเจตนา** เป็นของ `/api/import/po-dates` ที่รันทีหลังในรอบเดียวกัน (ถ้าเอามารวม 2 endpoint จะแย่งกันเขียนคอลัมน์เดียวกัน) · ก้อนแรก `replace` = **ล้างตัวเลขฝั่ง Odoo ให้เป็น 0 ก่อน** (สินค้าที่ Odoo ไม่ส่งมา = ไม่มีของจริง) · ตอน `final` นับ **`untouched`** = แถวของบริษัทนั้นที่ไม่ถูกเขียนเลยรอบนี้ แล้ว log ไว้ — **ถ้าเลขนี้พุ่งผิดปกติ = จับคู่รหัสหลุด ให้ไปดูก่อนเชื่อตัวเลข**
  - **สินค้าใหม่จาก Odoo ถูก INSERT ให้เอง** — `whs` เดาจากที่ของวางอยู่ (มีทั้ง EKW+TLH = `Both`, มีแต่ TLH = `TLH`, ที่เหลือ = `EKW`), `active` = ACTIVE, `lt_days` จาก supplierinfo · ใช้เฉพาะตอน insert **ไม่แตะแถวเดิม**
  - ฝั่งบอท: `odoo/master_sync.py` (`fetch_master` / `push_master`, chunk 120) · `config.yaml → master_sync` (`enabled`, `months: 12`, `companies: []` = ทุกบริษัท) · รวมอยู่ใน auto-push ตอนเปิด RUN.bat: **Master → lot → วันที่ PO** (`_dp_run_all` ใน `ui/server.py`) + ปุ่ม "🔄 ส่งทั้งหมดขึ้น dp อีกครั้ง" (`POST /api/dp/push_all`)
  - ทดสอบ E2E แล้ว (FakeRPC 2 บริษัท → wrangler dev): ค่าที่ทีมตั้ง (class/lt/moq/remark) ไม่ถูกแตะ · SOH แยกช่องถูก (EKW 500+120=620, สาขา 80, ห้องยา 10) · PO ค้าง = สั่ง−รับแล้ว · การใช้ 12 เดือนตรง · SKU ที่ Odoo ไม่มีแล้ว → ตัวเลข 0 แต่ค่าทีมยังอยู่ · สินค้าใหม่ insert พร้อม whs/LT ที่เดาให้ · `APP_BUILD = 2026-09-17` · `sw.js` dp-v10
  - ~~ยังเหลือ (เฟสถัดไป): ยังแก้ Class / Type / MOQ / Remark ในหน้าเว็บไม่ได้~~ → **ทำแล้วในเฟส 2 วันเดียวกัน ดูบันทึกถัดไป**

**17 ก.ย. 2569 (ก่อนลงมือ) — ทิศทางและข้อจำกัดที่คุยกันไว้**: เจ้าของสั่งเปลี่ยน route ของการอัปเดตข้อมูล จาก "ลากไฟล์ Master Excel" เป็น "ดึงจาก Odoo โดยตรง" และเอา**ทุกบริษัท** (เดี๋ยวเขา filter เอง)
  - **ข้อจำกัดที่ต้องเข้าใจก่อน: dp (Cloudflare Worker) เข้า Odoo ตรงๆ ไม่ได้** — Odoo ของ SLC ต้อง login ผ่านเบราว์เซอร์ (บอท `Auto_Approve_Odoo` ใช้ Playwright + persistent profile บนเครื่องเจ้าของ) ทางเดียวคือ **บอทดึงแล้ว POST เข้า dp** เหมือนที่ทำกับ lot/วันที่ PO อยู่แล้ว — **อย่าพยายามเขียนโค้ดให้ Worker ต่อ Odoo เอง**
  - **ไม่ทำ parquet / ไฟล์กลาง** (เจ้าของเปิดทางเลือกไว้ แต่ประเมินแล้วไม่คุ้ม): ข้อมูลไม่เคยลงดิสก์ — บอทดึงจาก Odoo แล้วส่งเข้า D1 ตรง มีไฟล์กลาง = มีของให้ sync ผิดเพิ่มโดยไม่ได้อะไร
  - **ไฟล์ Master ไม่ได้มาจาก Odoo ทั้งใบ** — ไล่คอลัมน์แล้วปน 2 ชนิด: (ก) ตัวเลขจาก Odoo = SOH รายที่เก็บ (`stock.quant` — เจ้าของยืนยันว่าดูที่ Inventory → Report → **Stock on hand**), PO ค้าง, ต้นทุน, ชื่อ/รหัส/หน่วย · (ข) **ค่าที่ทีมตั้งเอง** = `class` (A/B/C/M/AR), `whs` (Type EKW/TLH/Both/ยาควบคุม), `lt_days`, `moq_sheet`, `remark`, `active` — พวกนี้อาจไม่มีใน Odoo เลย
  - **เจ้าของเลือก (17 ก.ย.)**: ค่ากลุ่ม (ข) ให้ **seed เข้า dp ครั้งเดียวจากไฟล์ Master ครั้งสุดท้าย แล้วแก้ในหน้าเว็บ dp ต่อไป** (ใช้ `sku_settings` ที่มีอยู่แล้ว) → หลังจากนั้น**เลิกอัปโหลด Excel ถาวร** · sync จาก Odoo ให้ทำ**ตอนเปิด RUN.bat** (เหมือน lot/PO) · ส่วน "การใช้ต่อเดือน" ให้ Claude **สำรวจ Odoo ก่อนแล้วเสนอ**
  - **การใช้ต่อเดือน = จุดเสี่ยงที่สุด** เพราะ AVG/ROP/สีสถานะทั้งแอปอิงตัวเลขนี้ · เขียน `discover_master_from_odoo.py` ไว้ในโปรเจกต์ Auto_Approve_Odoo (READ-ONLY) ฝังตัวอย่าง 24 SKU + ยอดใช้ 13 เดือนจากไฟล์ Master จริง (สร้างด้วย `parseMaster` ของ dp เอง ไม่ได้พิมพ์มือ) แล้วลองคำนวณ 3 นิยามจาก `stock.move.line` เทียบให้ดู: **A** ออกจาก internal ไป non-internal · **B** โอนภายใน (คลัง→สาขา) · **C** ไปหาลูกค้า
  - **ยังไม่ได้รันกับ Odoo จริง** — ต้องให้เจ้าของรันแล้วส่ง `logs/odoo_master_discovery.json` กลับมาก่อน **ห้ามเริ่มเขียนฟีเจอร์จริงจนกว่าจะเห็นผลไฟล์นั้น** (ไม่งั้นได้ AVG ผิดทั้งระบบโดยไม่มีใครรู้)
  - เดือนอ้างอิงของไฟล์ Master ล่าสุด (ณ 26 ส.ค. 2569): `2025-07 … 2026-07` รวม 13 เดือน (ตัดเดือนปัจจุบันที่ยังไม่จบออก)

**10 ก.ย. 2569 (รอบ 5) — การ์ด Lot ใน drawer ยุบเป็น 1 บรรทัด/lot + กางดูรายสาขา (ทำแล้ว)**: ข้อมูลจริงของเจ้าของมี 46 lot / 336 Unit ต่อ SKU เดียว เพราะ lot เดียวกระจายอยู่หลายสาขา (เช่น lot 1002893514 อยู่ CPK/CR2/ICS/PDP) ทำให้ตารางเดิม (1 แถว = lot × location) ยาวและอ่านยาก
  - `renderLots()` เขียนใหม่: ยุบด้วย `byLot` Map (key = ชื่อ lot) → 1 แถวต่อ lot พร้อม Σ qty, Σ reserved, จำนวน location, ช่วงวันรับเข้า (เร็วสุด–ช้าสุด) · ยังแบ่งกลุ่มตามสถานะ (หมดอายุแล้ว/≤90/≤180/ปกติ) เหมือนเดิม · **lot ที่มีสาขาเดียวไม่มีลูกศร** โชว์ชื่อสาขาตรงๆ ในคอลัมน์ Location (ไม่ต้องกางให้เสียเวลา)
  - แถวลูก `tr.lot-sub` ซ่อนด้วย class `hidden` ที่มีอยู่แล้วใน CSS (`display:none!important` — ห้ามใช้ attribute `hidden` เฉยๆ กับ `<tr>` เพราะ CSS อื่นอาจทับ) · ปุ่ม **"▾ กางทุก lot"** (`#drLotsAll`) สลับทั้งตาราง · คลาสใหม่ใน `app.css`: `tr.lot-row.can-open` / `.open` / `.caret` / `tr.lot-sub`
  - **ถ้า lot เดียวกันมีวันหมดอายุไม่ตรงกันข้ามสาขา** (เกิดได้ถ้า Odoo กรอกคนละค่า) จะขึ้นป้าย "วันหมดอายุไม่ตรงกัน" และใช้วันที่**ใกล้ที่สุด**เป็นตัวแทนของ lot (conservative) — จัดกลุ่มสถานะตามค่านั้น
  - ทดสอบแล้ว (wrangler dev + Playwright): 9 บรรทัด → 4 lot, ยุบเหลือ 7 แถวที่เห็น, กางทีละ lot / กางทุก lot / ย่อกลับ ถูกต้อง, caret เปลี่ยน ▸↔▾, ไม่มี JS error · `APP_BUILD = 2026-09-10c` · `sw.js` dp-v9
  - **แท็บ "⏳ วันหมดอายุ" (หน้ารวม) ยังเป็น 1 แถว/lot×location เหมือนเดิม** — ยังไม่ได้ยุบ เพราะหน้านั้นข้ามสินค้าหลายตัว การยุบต้อง group ด้วย (สินค้า + lot) ถ้าเจ้าของขอค่อยทำ

**10 ก.ย. 2569 (รอบ 4) — ตัดขั้นตอนตั้งค่าออกหมด: dp สร้างตาราง lot เอง + บอทเข้าด้วย PIN (ทำแล้ว)**: เจ้าของยังไม่ได้ตั้ง `IMPORT_KEY` และยังไม่ได้รัน migration 006 (คำสั่งที่ส่งไปมีคอมเมนต์แบบ cmd `:: …` ซึ่งพังบน PowerShell) แล้วบอกว่าอยากให้ "One stop — ดูได้ทันที จะอัปโหลดก็แค่ 2 ไฟล์ Master" จึงตัดขั้นตอนที่ติดออกทั้งคู่:
  - **`ensureLotsTable(env)` ใน `src/index.js`** — `/api/import/lots` รัน `CREATE TABLE IF NOT EXISTS sku_lots` + 3 index ทุกครั้งก่อนเขียน (SQL ชุดเดียวกับ `db/migrations/006_sku_lots.sql` เป๊ะ) → **ไม่ต้องรัน migration 006 ด้วยมือบน remote อีกแล้ว** · ไฟล์ migration ยังเก็บไว้เผื่อสร้าง DB ใหม่จากศูนย์ · ถ้าจะเพิ่มคอลัมน์ใน `sku_lots` ภายหลัง ต้องแก้ **3 ที่**: `db/schema.sql`, `db/migrations/006_*.sql`, และ `ensureLotsTable()`
  - **บอท Odoo เข้ามาด้วย PIN ได้แล้ว** — `dp_sync.DpClient` ฝั่ง Auto_Approve_Odoo `POST /api/login {pin}` (PIN ทีม planner จาก `config.yaml → dp.pin` ค่าเริ่มต้น `111111`) แล้วใช้ cookie ยิง `/api/import/*` ต่อ — **ฝั่ง dp ไม่ได้แก้อะไรเพื่อรองรับเรื่องนี้เลย** (middleware เดิมรับ cookie อยู่แล้ว) · ผลข้างเคียงที่ควรรู้: แถวใน `imports`/`activity_log` จะขึ้นชื่อทีม **"Demand Planning"** ไม่ใช่ "Sync Bot" เพราะเข้ามาแบบผู้ใช้จริง — ถ้าอยากแยกให้ออกต้องตั้ง `IMPORT_KEY` (ยังรองรับ และบอทจะใช้ก่อน PIN ถ้ามี)
  - **ผลต่อความปลอดภัย**: PIN ทีม planner ไปอยู่ใน `config.yaml` บนเครื่องเจ้าของ (ไฟล์เดียวกับที่ทีมเห็นอยู่แล้ว) — ถ้าวันหนึ่งเจ้าของเปลี่ยน PIN ใน `src/pins.js` **ต้องแก้ `config.yaml → dp.pin` ฝั่งบอทด้วย** ไม่งั้น auto-push จะขึ้นแดง "dp ปฏิเสธ PIN"
  - บอทส่งให้เอง**ตอนเปิด RUN.bat** (เจ้าของเลือก) — ฝั่ง dp ไม่ต้องทำอะไร แค่รู้ว่าข้อมูล lot/วันที่ PO จะสดขึ้นเองวันละครั้งอย่างน้อย
  - ทดสอบ E2E แบบ **ศูนย์ขั้นตอน** แล้ว: `DROP TABLE sku_lots` + ลบ `.dev.vars` (ไม่มี IMPORT_KEY) → เปิดบอท → lot 3 แถว 2 บริษัท + `pr_eta` ถึง dp ครบ, `settings.lotsMeta` ขึ้น, `imports` ขึ้นทีม "Demand Planning"

**10 ก.ย. 2569 (รอบ 3) — แท็บ "⏳ วันหมดอายุ" + ลากหลายไฟล์ + บอท Odoo ส่งเข้ามาตรง (ทำแล้ว อย่าทำซ้ำ)**: เจ้าของถาม "ทำไม Lot ไม่ดึง Auto จาก Odoo" (การ์ดใน drawer ว่างเพราะยังไม่เคยนำเข้า lot บน remote) แล้วเลือก "ปุ่มเดียวส่งทั้ง Lot และวันที่ PO" + ขอแท็บดูของใกล้หมดอายุ + ขออัปโหลดหลายไฟล์ทีเดียว
  - **บอทส่งเข้ามาตรง**: ฝั่ง dp **ไม่ได้เพิ่ม endpoint ใหม่** — ใช้ `POST /api/import/po-dates` และ `/api/import/lots` เดิม ผ่าน middleware `x-import-key` ที่มีอยู่แล้ว (session `Sync Bot`, role planner) · ฝั่ง Auto_Approve_Odoo เพิ่ม `odoo/dp_sync.py` (`push_lots`/`push_po_dates`, chunk 300/150, replace ก้อนแรก final ก้อนสุดท้าย) + ปุ่ม "🚀 ส่งขึ้น dp" ในแท็บ 📅 วันที่ PO และ ⏳ วันหมดอายุ · `config.yaml → dp.url` = `https://demand-planning.vee-vs.workers.dev` · key อยู่ใน `.env` (`DP_IMPORT_KEY`) เท่านั้น **ห้ามใส่ใน config.yaml/โค้ด** · ฝั่ง Cloudflare ต้อง `npx wrangler secret put IMPORT_KEY` (ค่าเดียวกัน) · ทดสอบ E2E จริงแล้ว (บอท FakeRPC → wrangler dev local ที่ตั้ง `IMPORT_KEY` ใน `.dev.vars` ชั่วคราว → ข้อมูลถึง `sku_lots`/`pr_eta`/`imports` ครบ) — **ตอนส่งงานเจ้าของยังไม่ได้ตั้ง IMPORT_KEY ทั้ง 2 ฝั่ง** ถ้าเจ้าของบอก "กด 🚀 แล้วไม่ได้" ให้ถามข้อความ error ก่อน: 401 = key ไม่ตรง · "no such table" = ยังไม่รัน 006 บน remote · "ตั้งค่าไม่ครบ" = ไม่มี `DP_IMPORT_KEY` ใน `.env`
  - **แท็บ "⏳ วันหมดอายุ"** (เมนูซ้าย ถัดจาก Insights ทุก role เห็น): `GET /api/lots?company=&days=` (SQL กรอง `exp <= วันนี้+N` รวมที่หมดแล้ว · `days=all` ทั้งหมด · try/catch ไม่มีตาราง → `error:'no_table'`) · `viewExpiry()` จับคู่แต่ละ lot กับ `S.rows` ด้วย `rowOfLot()` (code → inv_id) เพื่อโชว์ชื่อจาก Master + AVG/เดือน · การ์ด 4 ใบ (หมดอายุแล้ว / ≤90 / 91–180 / ⚠ เสี่ยงใช้ไม่ทัน) กดแล้วกรอง · **⚠ เสี่ยงใช้ไม่ทัน = FEFO**: เรียง lot ของ SKU เดียวกันตามวันหมดอายุ สะสม qty แล้วเทียบกับ `r.avg/30 × days` — เป็นประมาณการรวมทุก location (อธิบายในคู่มือแล้ว) ถ้าเจ้าของอยากแยกต่อ location ต้องมี AVG ต่อ location ซึ่ง Master ไม่มี · state ใน `XP` object คงไว้ตอนสลับหน้า · ปุ่ม ⬇ CSV
  - **ลากหลายไฟล์**: `viewImport()` เขียนใหม่ — ช่องบนสุด `#dropAll` + ช่อง ① Master + ช่อง ② Odoo ทุกช่อง `multiple` เข้าคิวเดียว · `analyzeFile()` ตรวจชนิดจากเนื้อในไฟล์ (ไม่ดูชื่อไฟล์/ช่องที่วาง) · `runQueue()` เรียง **Master (Lumie ก่อน SLC ตามตัวอักษร) → PO → Lot** เพราะ import Master เป็น full-row upsert ล้าง `pr_eta` · ล้มไฟล์ไหนหยุดตรงนั้น · **ลบ preview/ปุ่มแยกของแต่ละช่องเดิม (`#impGo`, `#impPoGo`, `#impLotsGo`) แล้ว** — script ทดสอบเก่า (`lots_ui_test.py`, `lumie_e2e.py`) ที่อ้าง id เหล่านี้ต้องแก้ให้ใช้ `#fileAll` + `#impAllGo` · CSV ชนิด lot อ่านด้วย `raw:true` (คงข้อความวันที่ให้ `parseLots` แปลงเอง) ส่วน Master/PO อ่านแบบเดิม
  - ทดสอบแล้ว (wrangler dev local + Playwright): ลาก 4 ไฟล์สลับลำดับ → คิวจัดลำดับถูก → นำเข้าครบ (Lumie 170 / SLC 2,534 / PO 1 / lot 8) → `pr_eta` ของ PO ยังอยู่หลัง import Master → แท็บวันหมดอายุโชว์กลุ่ม/การ์ด/FEFO ถูกต้อง (`L-RISK` 100 ชิ้น AVG 3 เหลือ 30 วัน → "ใช้ไม่ทัน ~97") → viewer เห็นแท็บ → ไม่มี JS error · `APP_BUILD = 2026-09-10b` · `sw.js` dp-v8

**8 ก.ย. 2569 — กับดัก "ส่งโค้ดใหม่ไปแล้วแต่เว็บยังทำงานแบบเก่า" (แก้แล้ว)**: เจ้าของลากไฟล์ Lumie เข้าไปแล้วได้ error **`ไม่พบ sheet ที่มีหัวตาราง SLC-MASTER-INV`** ซึ่งเป็นข้อความของโค้ด**เวอร์ชันเก่า** — ตรวจแล้วไฟล์ `public/js/app.js` บนเครื่องเป็นเวอร์ชันใหม่ถูกต้อง (ขนาดตรงกับที่ส่งไปเป๊ะ) แต่ **เบราว์เซอร์เสิร์ฟ JS เก่าจากแคช** (เว็บนี้เป็น PWA มี service worker)
  - ลองแก้ `sw.js` ก่อน (network-first + `fetch(req,{cache:'no-cache'})` + bump VERSION) **แต่ยังไม่พอ** — เจ้าของกด Ctrl+Shift+R แล้วยังเห็นโค้ดเก่า เพราะเปิดเว็บใน**หน้าต่างแบบแอป (PWA window)** ที่ service worker ตัวเก่าคุมอยู่ และ SW ตัวใหม่จะมีผลก็ต่อเมื่อ SW เก่ายอมอัปเดตให้ก่อน (งูกินหาง)
  - **ทางออกจริง: เลิกลงทะเบียน service worker ไปเลย** (8 ก.ย. 2569) — เว็บรัน localhost เครื่องเดียวแล้ว ไม่ได้ใช้ offline/ติดตั้งบนมือถือ (มือถือเข้า localhost ไม่ได้อยู่แล้ว) ประโยชน์เป็นศูนย์ แต่สร้างปัญหาแบบนี้ซ้ำได้เรื่อยๆ · ไฟล์ `public/sw.js` ยังเก็บไว้เฉยๆ เผื่อวันหลังกลับไป deploy สาธารณะ
  - ใส่ **kill-switch แบบ inline ใน `public/index.html`** (ต้องอยู่ใน index.html เท่านั้น ไม่ใช่ไฟล์ .js แยก เพราะไฟล์ .js คือตัวที่ถูกแคชอยู่): unregister SW ทุกตัว + `caches.delete()` ทั้งหมด + reload 1 ครั้ง แล้วจำใน localStorage (`dp-sw-cleared-2026-09-08`) ว่าทำไปแล้ว — **ทดสอบจำลองสถานการณ์จริงแล้ว** (ติดตั้ง SW เก่า → วางโค้ดใหม่ → เปิดหน้าเว็บธรรมดาโดยไม่กดอะไรเลย → SW หายไป แคชว่าง ได้โค้ดใหม่ทันที)
  - ผลพลอยได้: กฎเดิม "แก้แค่ `public/` → F5 พอ" กลับมาเป็นจริงอีกครั้ง (wrangler dev เสิร์ฟไฟล์สดจากดิสก์อยู่แล้ว — ทดสอบยืนยันแล้วว่าไม่ต้องรีสตาร์ท server)
  - เพิ่ม `APP_BUILD` ใน `app.js` โชว์ในหน้า "ตั้งค่า" + tooltip ที่แถบซ้ายล่าง — เช็คได้ทันทีว่าเบราว์เซอร์ใช้โค้ดรุ่นไหน และปุ่ม **"🔄 ล้างแคชแล้วโหลดใหม่"** (unregister service worker + ลบ cache ทั้งหมด + reload) ให้เจ้าของกดเองได้เวลาสงสัย
  - **ถ้าเจ้าของบอกว่าฟีเจอร์ใหม่ไม่ทำงาน ให้เช็ค 3 ชั้นตามลำดับ**: (1) ไฟล์บนเครื่องใหม่จริงไหม (เทียบขนาดกับที่ส่ง) (2) เบราว์เซอร์ใช้โค้ดรุ่นไหน (ดู APP_BUILD ในหน้าตั้งค่า) (3) ค่อยไปดูตรรกะในโค้ด — อย่าเริ่มจากข้อ 3

**7 ก.ย. 2569 — กับดัก "ตัวเลขหน้าภาพรวมหายไปเฉยๆ" (แก้แล้ว)**: เจ้าของส่งภาพมาว่าหน้าภาพรวมเหลือ **4 SKU** ทั้งที่ในฐานข้อมูลมี 3,147 แถวครบ — ตรวจแล้วข้อมูลไม่ได้หาย สาเหตุคือ **ตัวกรอง `S.f.abc` (ABC×XYZ) ที่ติดค้างมาจากการคลิกช่องในหน้า Insights** แล้วกลับมาหน้าภาพรวม ซึ่งหน้านั้น**ไม่เคยมีป้ายบอกว่ากรองอยู่** (ป้าย `f.abc` เดิมมีเฉพาะหน้า "รายการ SKU") ทำซ้ำได้จริง: คลิกช่อง AX ในหน้า Insights → หน้าภาพรวมเหลือ 49 SKU เงียบๆ
  - แก้โดยเพิ่มป้าย + ปุ่ม × ในแถบตัวกรองของหน้าภาพรวมสำหรับตัวกรองที่ "มองไม่เห็น" ทั้ง 4 ตัว: `abc`, `usageGap`, `poLate`, `mismatch` (ตัวหลังๆ ติดมาจากการคลิกการ์ด KPI)
  - **ถ้าเจ้าของทักว่าตัวเลขหาย/ผิดอีก ให้เช็คตัวกรองที่ค้างอยู่ก่อนเสมอ** ก่อนจะไปสงสัยว่าข้อมูลหาย — และเช็คฐานข้อมูลจริงด้วย `SELECT company, COUNT(*) FROM items GROUP BY company` ก่อนสรุป

**7 ก.ย. 2569 — รองรับ 2 บริษัท (SLC + Lumie) · เปลี่ยน PRIMARY KEY**: เจ้าของส่งไฟล์ `5_Lumie_Master_File.xlsx` มาเพิ่ม (ชีท **"Lumie Master"**) บอกว่าต่อไปจะอัปโหลด 2 ไฟล์ และขอให้แยกให้รู้ว่าแถวไหนของบริษัทไหน
  - **เหตุผลที่ต้องแก้ PK ไม่ใช่แค่เพิ่มคอลัมน์**: รหัสในไฟล์ Lumie เป็นคอลัมน์ `Product Code` รูปแบบ `FGC-01-C26001-01` (= รูปแบบเดียวกับ `New Inventory ID` ของ SLC) ไม่ใช่ `SLC-MASTER-INV` — ตรวจกับข้อมูลจริงแล้วพบ **38 รหัสซ้ำกับ `items.code` ของ SLC (36 รหัส whs=EKW ตรงกันเป๊ะ)** เช่น `FGC-01-C26001-01` SLC = "Celiine Super Clear" / Lumie = "Super Clear (White Shot)" → ถ้า PK ยังเป็น (whs, code) การ import Lumie จะทับแถว SLC หายเงียบๆ · **ห้ามถอด company ออกจาก PK เด็ดขาด**
  - `db/migrations/005_company.sql` — สร้าง `items`/`sku_settings`/`sku_media`/`sku_groups` ใหม่ PK = (company, whs, code) [sku_groups = (company, code)] ข้อมูลเดิมทั้งหมด → `company='SLC'` · ย้าย `settings.months` เดิมเข้า `settings.monthsBy = {"SLC": [...]}` ด้วย (ดูข้อถัดไป)
  - **เดือนของแต่ละบริษัทไม่เท่ากัน** (SLC 12 เดือน · Lumie เพิ่งเริ่มเก็บ เหลือ 2 เดือนหลังตัดเดือนปัจจุบันที่ยังไม่จบ) → เก็บ `settings.monthsBy` แยกรายบริษัท · `monthsOf(company)` ใน app.js เป็นตัวเลือก label ให้กราฟ/heatmap · `settings.months` ตัวเดิมยังเก็บของ import ล่าสุดไว้เพื่อความเข้ากันได้ · **ค่าเฉลี่ยของ Lumie คำนวณจาก 2 เดือน** ถ้าเจ้าของทักว่า AVG แปลกให้ชี้จุดนี้ก่อน
  - `parseLumieMaster()` ใน `parser.js` (แยกจาก `parseMaster()` ไม่แตะของเดิม) · หัวตารางต่างกันจริง: `Product Code` / `Product Name` / `SOH (EKW)` + `SOH (Branch)` เท่านั้น (ไม่มี TLH/PHM) / `PO Outstanding (Total)` ก้อนเดียว / `ACTIVE/\nINACTIVE` มีขึ้นบรรทัดใหม่คั่น (norm() แปลงเป็น `active/ inactive` — alias ครอบไว้แล้ว) · `parseCostSheet()` ทำเป็น header-driven เพราะชีท Cost per Unit ของ Lumie สลับคอลัมน์ (`Category, Item Code, Cost`) ต่างจาก SLC (`Product Code, Cost, Class`)
  - **ตรรกะของ SLC ไม่เปลี่ยนแม้แต่ค่าเดียว** — ยืนยันด้วย digest ของ `parseMaster(data-sample.xlsx)` ก่อน/หลัง refactor ตรงกันเป๊ะ (`b2e5c24501e500f6` เมื่อตัดฟิลด์ company ใหม่ออก) ถ้าจะแก้ parser อีกให้รันเทียบแบบเดียวกันก่อนเสมอ
  - **`/api/import` ลบเฉพาะบริษัทของไฟล์ที่ import** (`DELETE FROM items WHERE company = ?`) — เดิมลบทั้งตาราง ถ้าปล่อยไว้ import Lumie = ล้าง SLC ทิ้ง · หน้าเว็บ **ตรวจบริษัทจากชีทในไฟล์เอง** (มีชีท "Lumie Master" = Lumie, มีหัว SLC-MASTER-INV = SLC) แล้วโชว์ป้ายบริษัทในพรีวิวให้ยืนยันก่อนกดนำเข้า — ไม่ต้องให้ผู้ใช้เลือกเอง
  - **`/api/import/po-dates` จำกัด `company='SLC'`** — Lumie ใช้รหัสคนละชุด (ยังไม่ sync จาก Odoo ตามที่เจ้าของบอก "ไว้ค่อยคุย") และถ้าไม่จำกัด วันที่ PO ของ SLC จะไปทับแถว Lumie ที่รหัสซ้ำกัน 38 ตัว
  - UI: แถบเลือกบริษัท (`coSeg()`) ข้างตัวกรองคลังทุกหน้า **ค่าเริ่มต้น = SLC** (เจ้าของเลือกเอง: เปิดมาต้องเห็นตัวเลข SLC เหมือนเดิม) · ป้ายบริษัทม่วงในตาราง SKU + หัว drawer · CSV export มีคอลัมน์ Company เป็นคอลัมน์แรก · แถบเลือกจะไม่ขึ้นเลยถ้ามีบริษัทเดียวในระบบ
  - ทดสอบจริงแล้ว: migrate ฐานข้อมูลจริง 3,147 แถว → import ไฟล์ Lumie ผ่านหน้าเว็บ → SLC ยังครบ 3,147 (ACTIVE 1,424) · Lumie 170 (ACTIVE 150) · รหัสที่ชนกันอยู่คนละแถวจริง · กราฟของ SKU ฝั่ง SLC ยัง label 12 เดือนถูกต้อง

**3 ก.ย. 2569 (รอบดึก) — KPI ใหม่ "📦 ของในคลังน้อยกว่าการใช้" (AVG / MAX > SOH WHS)**: ทีมขอไว้เป็น KPI ที่ต้องดูประจำ — "ถ้าค่า Average หรือ Max > ยอดสินค้าที่มีอยู่ในคลัง ขอการ์ดไว้ tracking"
  - ฟังก์ชัน `usageGap(r)` ใน `app.js` (อยู่ถัดจาก `poDueInfo()`) — คืน `{soh, avgGap, maxGap, any}` · **เทียบกับ `r.sohMain` (คลังหลัก EKW+TLH) เท่านั้น ไม่ใช่ `r.available`** — เจ้าของเลือกเองเมื่อ 3 ก.ย. 2569 (ของที่กระจายไปสาขา/PHM แล้วดึงกลับมาใช้ที่คลังไม่ได้จริง) **อย่าเปลี่ยนไปใช้ `available` เองโดยไม่ถาม** ตัวเลขจะไม่ตรงกับที่ทีมเห็นในไฟล์ Excel (คอลัมน์ SOH WHS)
  - `avgGap` = `avg > 0 && sohMain < avg` (ไม่พอแม้แต่การใช้เฉลี่ย 1 เดือน — ตัวเลขใหญ่บนการ์ด) · `maxGap` = `stats.max > 0 && sohMain < stats.max` (ไม่พอถ้าเจอเดือนพีค — บรรทัดรอง) · **maxGap ครอบ avgGap เสมอ** เพราะ MAX ≥ AVG ดังนั้นตัวเลขที่สองจะมากกว่าหรือเท่าตัวแรกเสมอ (ไม่ใช่บั๊ก)
  - กดการ์ด → ไปหน้า "รายการ SKU" พร้อม filter ใหม่ `S.f.usageGap` (checkbox "📦 คลังน้อยกว่าการใช้" คู่กับ "⏰ PO เกินกำหนดส่ง") · คอลัมน์ AVG มีไอคอน 📦 (แดง = avgGap, จาง = maxGap อย่างเดียว) พร้อม tooltip บอกตัวเลขคลังหลักเทียบ AVG/MAX — ทำให้เห็นเหตุผลโดยไม่ต้องเปิด drawer (คอลัมน์ "คงเหลือ" ยังเป็น `available` เหมือนเดิม จึงอาจดูขัดกันถ้าของอยู่สาขาเยอะ — ไอคอน+tooltip มีไว้อธิบายตรงนั้น)
  - อธิบายไว้ในคู่มือแล้ว (การ์ด "📦 ของในคลังน้อยกว่าการใช้") · ทดสอบด้วย wrangler dev + Playwright บนข้อมูลจริง 1,424 SKU ACTIVE ได้ 914 (AVG) / 985 (MAX) และ**ตรวจซ้ำด้วยการรัน `calc.js` ตรงจากฐานข้อมูลนอกหน้าเว็บ ได้ตัวเลขตรงกันเป๊ะ**

**3 ก.ย. 2569 (รอบบ่าย) — เพิ่ม auto-detect "⏰ PO เกินกำหนดส่ง" (ทำแล้ว — เป็นเฟส 1 จากข้อมูล Excel เดิม ยังไม่ใช่ของจาก Odoo สด)**: เจ้าของขอให้ระบบแจ้งเตือนอัตโนมัติว่ามี SKU ไหนที่สั่งไปแล้ว (วันที่สั่ง + Lead time) เลยกำหนดส่งจาก "วันนี้" แล้วบ้าง จะได้ตามผู้ขาย — คุยกันแล้วได้ข้อสรุป 3 ข้อ: (1) ให้ระบบดึงวันที่ "สด" จาก Odoo ในระยะยาว ไม่ใช่พึ่งคอลัมน์ Excel ที่คนกรอกเอง (2) โค้ดที่คุยกับ Odoo ให้เขียนต่อยอดในโปรเจกต์ `Auto_Approve_Odoo` (`C:\Users\vee.vs\Desktop\Project\Auto_Approve_Odoo`) เพราะมี session/RPC เข้า Odoo อยู่แล้ว ไม่ต้องแก้ปัญหา AppLocker/Edge ซ้ำ (3) ข้อมูลจะเข้า dp ผ่านการ export ไฟล์แล้วลากเข้าหน้า "อัปเดตข้อมูล" เหมือน Excel — **ไม่ใช่ยิง API ตรงระหว่าง 2 โปรแกรม** (ยังไม่ทำ endpoint ใหม่ฝั่ง dp สำหรับเรื่องนี้)
  - สิ่งที่ทำไปแล้วฝั่ง dp (ใช้ pr_date/lt_days/po_out_ekw/po_out_tlh ที่มีอยู่แล้วจากการ import Excel — โครงสร้างข้อมูลไม่เปลี่ยน รอแค่ค่าที่แม่นขึ้นจาก Odoo ในอนาคต):
    - ฟังก์ชันใหม่ `poDueInfo(it, r)` ใน `app.js` (ใกล้ๆ `etaOf()`) — คืน `{eta, days, late}` เฉพาะ SKU ที่ **มี PO ค้างส่งจริง (`r.po > 0`)** เท่านั้น กัน SKU ที่ของมาครบแล้ว/ไม่มี PO ค้างไม่ให้ค้างเป็น "เกินกำหนด" ตลอดไปทั้งที่จริงๆ จบไปแล้ว (จุดนี้ต่างจาก column "คาดว่าของเข้า" เดิมที่เคยเช็คแค่วันที่โดยไม่ดู PO ค้าง — แก้ไปด้วยพร้อมกันแล้ว)
    - Tile ใหม่ในหน้าภาพรวม "⏰ PO เกินกำหนดส่ง" (นับ `late`) พร้อม sub-metric "ใกล้ครบกำหนด (≤3 วัน)" (นับ `days` 0–3 ที่ยังไม่ late) กด tile ไปหน้า "รายการ SKU" พร้อม filter ใหม่ `S.f.poLate`
    - Checkbox filter ใหม่ "⏰ PO เกินกำหนดส่ง" ในหน้า "รายการ SKU" (คู่กับ filter "อยู่ที่สาขาเท่านั้น" เดิม) ผูกกับ `S.f.poLate` เดียวกัน
    - `.kpis` CSS เปลี่ยนจาก `repeat(4,1fr)` เป็น `repeat(auto-fit,minmax(220px,1fr))` เพื่อรองรับ tile ที่ 5 โดยไม่บี้เลย์เอาต์ (ถ้าเพิ่ม tile อีกในอนาคตไม่ต้องแก้ CSS นี้ซ้ำ)
    - อัปเดตคำอธิบายในหน้า "คู่มือ" การ์ด "📅 วันที่สั่ง / คาดว่าของเข้า" ให้ครอบคลุมของใหม่
    - ทดสอบแล้วด้วย wrangler dev + Playwright: เทียบเลขจาก KPI tile กับนับเองจาก raw API ตรงกันเป๊ะ (14 late / 2 near ตอนทดสอบ), กด tile แล้ว filter ติดถูกต้อง, ไม่มี console error ทุกหน้า
**3 ก.ย. 2569 (รอบเย็น) — ต่อยอดเป็นเฟส 2: ดึงวันที่ PO จริงจาก Odoo แล้ว (ทำแล้ว — งานที่ค้างไว้ตอนบ่ายเสร็จหมดแล้ว)**: ผลตรวจสอบจาก `check_po_dates.py` ที่เจ้าของรันในโปรเจกต์ Auto_Approve_Odoo ยืนยันว่า Odoo มี field `purchase.order.line.date_planned` (Expected Arrival — วันที่คาดว่าของเข้าจริง), `date_done` (Effective Date — ว่าง=ยังไม่รับของ), และ `product.product.ref_old_id` (ตรงกับ `items.code`/SLC-MASTER-INV เป๊ะ) — จึงเขียนต่อทั้ง 2 ฝั่งดังนี้:
  - **DB**: เพิ่มคอลัมน์ใหม่ `items.pr_eta` (migration `db/migrations/004_pr_eta.sql` — ต้องรันบน DB ที่มีอยู่แล้วด้วย `npx wrangler d1 execute demand-planning --local --file=./db/migrations/004_pr_eta.sql -y`) เก็บวันที่ ETA จริงจาก Odoo แยกจาก `pr_date` (วันที่สั่ง) เดิม — เจตนา: ของเดิม (`pr_date + lt_days`) เป็นการ "ประมาณ" จาก lead time ทั่วไปของ SKU เท่านั้น ตอนนี้มีวันที่จริงจาก Odoo แล้วให้ใช้ตรงๆ แม่นกว่า
  - **`etaOf()` ใน `app.js`** แก้ให้เช็ค `it.pr_eta` ก่อนเสมอ ถ้ามีค่าใช้ตรงๆ เลย ถ้าไม่มี (SKU นี้ยังไม่เคย sync จาก Odoo หรือเพิ่ง import Excel ทับมาใหม่ ซึ่งจะล้าง `pr_eta` กลับเป็นว่างเพราะ full-row upsert เขียนทับทุกคอลัมน์) ก็ fallback กลับไปประมาณจาก `pr_date + lt_days` เหมือนเดิมอัตโนมัติ — ไม่ต้องแก้ `poDueInfo()`/`calc.js` เพิ่มเลยเพราะทั้งคู่เรียก `etaOf()` อยู่แล้ว
  - **Endpoint ใหม่ `POST /api/import/po-dates`** ใน `src/index.js` — **ไม่ใช้ `upsertItems()`/full-row upsert เดิมเด็ดขาด** (จะเขียนทับ SOH/Class/ต้นทุน/ค่าที่ทีมตั้งเป็น null หมด) ทำ `UPDATE items SET pr_po=?, pr_qty=?, pr_date=?, pr_eta=?, updated_at=? WHERE code=?` แบบเจาะจงเท่านั้น แล้วบันทึกลง `imports`/`activity_log` เหมือน import ปกติ (source = `odoo-po-dates`) — **จับคู่ด้วย `code` อย่างเดียว ไม่สน `whs`** เพราะสินค้าที่มีทั้งคลัง EKW/TLH (Type=Both เป็นแถวเดียวอยู่แล้วในทางปฏิบัติ แต่เผื่อกรณี legacy layout ที่แยกแถว) จะได้วันที่ส่งของเดียวกัน — เป็นการตัดสินใจของ Claude เอง (เจ้าของบอกให้ตัดสินใจแทนได้ถ้ายุ่งยากเกินไป) เหตุผล: วันส่งของเป็นคุณสมบัติของ "คำสั่งซื้อ/ผู้ขาย" ไม่ใช่ของคลังปลายทาง
  - **`parser.js`**: เพิ่ม `parsePoDates(rows)` แยกจาก `parseMaster()` โดยเจตนา — อ่านไฟล์เบาๆ แค่ 5 คอลัมน์ (`code, po, qty, order_date, eta`) ไม่ใช่ Master Excel เต็มรูปแบบ 40 คอลัมน์
  - **UI**: เมนู "อัปเดตข้อมูล" เพิ่มการ์ดที่ 3 "③ อัปเดตวันที่ PO จาก Odoo" แยกกล่องลากไฟล์ต่างหาก (`#dropPo`/`#filePo`) รับทั้ง .xlsx และ .csv ไม่ปนกับกล่อง Master Excel เดิม
  - คอลัมน์ "คาดว่าของเข้า" ในตาราง/drawer ตอนนี้โชว์ badge `(Odoo)` ต่อท้ายถ้าค่ามาจาก sync จริง (ช่วยแยกจากค่าประมาณ)
  - ฝั่ง Auto_Approve_Odoo มีสคริปต์ `export_po_dates.py` (ที่โปรเจกต์นั้น) ดึง PO line ที่ `state=purchase` และ `date_done` ว่าง (ยังไม่รับของ) รวมต่อรหัสสินค้าโดยเลือก ETA ที่เร็วที่สุด (เร่งด่วนสุด) เขียนไฟล์ `exports\po_dates_*.csv` ให้ลากเข้าช่อง ③ นี้ได้เลย — **ยังไม่เคยรันจริงกับ Odoo สด** (เขียน+ทดสอบ compile แล้ว แต่ไม่มี Odoo ให้ทดสอบจากฝั่งนี้ ต้องให้เจ้าของรันแล้วดูผลจริงก่อน) ถ้าเจ้าของถามว่ารันแล้วเป็นยังไง ให้ถามผลจากเจ้าของ/ดูไฟล์ CSV ที่ได้ก่อนสรุปว่าใช้ได้จริง
  - ทดสอบแล้วด้วย wrangler dev + Playwright (ข้อมูล seed ในเครื่อง sandbox ไม่ใช่ของจริง): เรียก endpoint ตรงยืนยันว่าแก้เฉพาะ `pr_po/pr_qty/pr_date/pr_eta/updated_at` ไม่แตะคอลัมน์อื่นเลย (diff ทั้งแถวก่อน/หลัง), โค้ดที่ไม่มีรหัสในระบบถูกข้ามอย่างนุ่มนวล (ไม่ error ทั้ง batch), ลองผ่าน UI จริง (ลากไฟล์ → preview → กดอัปเดต) เห็นผลถูกต้องในตาราง SKU (badge Odoo, ⚠ ตามวันที่ใหม่ที่ sync เข้ามา override ค่าประมาณเดิมได้จริง), filter "⏰ PO เกินกำหนดส่ง" ทำงานถูกต้องกับ SKU ที่เพิ่ง sync มา, ไม่มี console error ทั้ง 7 หน้า


## ข้อเท็จจริงเกี่ยวกับข้อมูลจริง (สำคัญ)
- WHS มี 2 ค่า: `EKW` (คลังกลาง; stock = SOH EKW + Branch) และ `TLH` (โรงพยาบาล; stock = SOH TLH + TLH-Branch + PHM)
- **sheet ที่ทีมใช้จริงคือ "Master Special"** (1 แถว/SKU, คอลัมน์ Type = EKW/TLH/Both/INACTIVE/ยาควบคุม, SOH WHS = Warehouse+TLH, SOH Branch, SOH PHM, PO Outstanding เดียว, MOQ, เดือน 14 คอลัมน์รวมเดือนปัจจุบันที่ prorate) — parser รองรับทั้ง layout นี้ (`special`) และ "Master (new UOM) #2" แบบเก่า (`classic`, แยกแถว EKW/TLH) และเลือก Master Special ก่อนเสมอ
- บทเรียน (26 ส.ค. 2026): ตอนแรก seed จาก "Master (new UOM) #2" ทำให้ SKU ฝั่ง TLH โชว์สต็อก 0 (สูตรในชีทเก่าดึงคอลัมน์ TLH ของ SOH ที่เป็น 0 เสมอ ของจริงอยู่คอลัมน์ Warehouse) → เจ้าของทักว่าตัวเลขไม่ตรง Excel; แก้โดยเปลี่ยนไปใช้ Master Special และรวมสต็อกทุก location ใน calc.js
- เดือนปัจจุบัน (ยังไม่จบ) ถูกตัดออกจาก usage series ตอน import (parser ดู asOf) เพื่อให้ AVG ใช้เฉพาะเดือนที่ปิดแล้ว
- import แบบ replace (ปุ่มอัปโหลด/Office Script ส่ง replace:true ใน chunk แรก) จะลบ items ทั้งหมดก่อน แล้ว fix whs ของ sku_settings/sku_media ให้ตามแถวใหม่ (เช่น TLH → Both)
- AVG ในชีทเดิมใช้ 3 เดือน (เม.ย.–มิ.ย.); ระบบใช้ 12 เดือนตามที่เจ้าของเลือก — ไม่แสดง "AVG ชีท" ใน UI แล้ว (เจ้าของบอกว่าสับสน)
- ปีของคอลัมน์เดือน (หัวตารางมีแค่เลข 1–12) คำนวณจากวันที่ในเซลล์ B1 ของ sheet Master (parser.js) — ถ้าไฟล์ไม่มีวันที่ B1 ให้ผู้ใช้ระบุ asOf
- **27 ส.ค. 2026 — เอา SharePoint device-code connect ออกจากระบบแล้ว**: เจ้าของทดสอบแล้วติด "Need admin approval" (tenant slc-group.com ปิด self-service consent) จึงสั่งให้ลบปุ่ม/หน้าเชื่อม SharePoint ออก (`src/msgraph.js` ถูกลบ, route `/api/ms/*` ถูกลบจาก `src/index.js`) ทางเลือกอัตโนมัติที่เหลือคือ `src/graph.js` (ต้อง IT ทำ app registration) — **ถ้าเจ้าของขอ "เชื่อม SharePoint" อีก ให้ถามก่อนว่าหมายถึง graph.js แบบ IT ตั้งให้ หรืออยากลอง device-code ใหม่ (ซึ่งจะติดปัญหาเดิม) อย่าสร้าง device-code flow ขึ้นมาใหม่เองโดยไม่ถาม**
- **27 ส.ค. 2026 — เอาปุ่ม "เติมรูปสินค้าอัตโนมัติ" (bulk) ออกจากหน้าอัปเดตข้อมูลแล้ว**: ฟีเจอร์นี้ต้องมี secret `GOOGLE_CSE_KEY`/`GOOGLE_CSE_CX` ซึ่งไม่เคยตั้งค่า ปุ่มเลย disabled ตลอด เจ้าของเห็นว่าเกะกะจึงให้ลบ (โค้ด `bindBulk()` ถูกลบจาก `app.js`) — ปุ่ม ✨ หารูป **ต่อ SKU เดียว** ใน drawer ยังอยู่ (ใช้ key เดียวกัน ถ้าไม่ตั้งค่าจะโชว์ error สุภาพๆ พร้อมทางเลือกอื่น ไม่ได้ลบ) ถ้าจะทำ bulk fill กลับมาใหม่ ต้องมี Google CSE key ก่อน
- **27 ส.ค. 2026 — Filter Class/สี/Status/Supplier เปลี่ยนเป็น multi-select แล้ว**: ทั้งหน้าภาพรวมและรายการ SKU — component ใหม่ `msDropdown()`/`bindMsf()` ใน `app.js` (checkbox popover แทน `<select>` เดิม) `S.f.cls/level/status/supplier` เปลี่ยนจาก string เป็น **array** แล้ว (`filteredRows()` ใช้ `.includes()`) — จุดไหนที่ set ค่าพวกนี้ (tile/kpi click, bubble legend click, abc-cell click, fClear) ต้อง set เป็น array เสมอ `['red']`/`[]` ห้าม set เป็น string เปล่าๆ อีก (Auto PO และ ACTIVE ยังเป็น `<select>` ค่าเดียวเหมือนเดิม เพราะเป็นตัวเลือกที่ exclusive กันโดยธรรมชาติ)
- **การจับคู่ต้นทุน (applyCosts ใน parser.js)**: คอลัมน์ "Product Code" ใน sheet `Cost per Unit`/`Cost_Vender` ตรงกับ **New Inventory ID (inv_id)** ของ Master เป็นหลัก ไม่ใช่ SLC-MASTER-INV (code) — ตรวจกับไฟล์จริง (27 ส.ค. 2026): จับคู่ด้วย inv_id ได้ 1,136/2,534 แถว (Cost_Vender 80/80) แต่ถ้าจับคู่ด้วย code ได้แค่ 279/2,534 (Cost_Vender 2/80) และทุกแถวที่ code จับคู่ได้ก็จับคู่ด้วย inv_id ได้อยู่แล้ว (code ไม่เพิ่ม match ใหม่เลย) → ระบบจึงลอง inv_id ก่อนเสมอ แล้วค่อย fallback เป็น code ถ้าไม่เจอ **ห้ามสลับให้ code เป็นตัวหลัก** จะทำให้ SKU ส่วนใหญ่ไม่มีราคาต้นทุน

## คำสั่งที่ใช้บ่อย
```
npm install                     # ครั้งแรก (copy vendor ให้ด้วย) — Start-Dashboard.bat ทำให้อัตโนมัติอยู่แล้ว
npx wrangler dev --port 8787    # localhost:8787 (PIN 111111 / 222222) — หรือดับเบิลคลิก Start-Dashboard.bat
npx wrangler d1 execute demand-planning --local --file=./db/schema.sql -y
npx wrangler d1 execute demand-planning --local --file=./db/migrations/002_sku_media.sql -y
npx wrangler d1 execute demand-planning --local --file=./db/migrations/003_sku_groups.sql -y
node scripts/build-seed.mjs "<Master.xlsx>"     # → db/seed.sql (สร้างข้อมูลตั้งต้นใหม่จาก Excel เท่านั้น ไม่จำเป็นสำหรับ DB ที่มีข้อมูลอยู่แล้ว)
```
```
npx wrangler d1 export demand-planning --remote --output=backup.sql              # สำรองข้อมูลจริงก่อนแตะ remote เสมอ
npx wrangler d1 execute demand-planning --remote --file=./db/migrations/<f>.sql -y
npx wrangler deploy                                                             # ตัวที่เจ้าของเปิดดูจริง
```
**`--local` กับ `--remote` เป็นคนละฐานข้อมูลกันโดยสิ้นเชิง** และ D1 ไม่มีตาราง migration history — wrangler ไม่รู้ว่าไฟล์ไหนรันไปแล้วบนฝั่งไหน จึงเกิดกรณีที่ remote ตามหลัง local ได้เงียบๆ
> **8 ก.ย. 2569:** `005_company.sql` ล้มบน remote ด้วย `no such column: pr_eta` เพราะ `004_pr_eta.sql` เคยรันแค่ `--local` (ตาราง `sku_media`/`sku_groups` จาก 002/003 มีอยู่ครบ ขาดแค่ 004)
> วิธีตรวจก่อนสั่ง migration ที่ rebuild ตาราง: ให้เจ้าของ export `backup.sql` → stage เข้ามาอ่าน → `grep -n "CREATE TABLE" backup.sql` เทียบคอลัมน์กับ migration
> ถ้า migration ล้มกลางทาง D1 rollback ทั้งก้อนอัตโนมัติ ข้อมูลไม่เสีย รันซ้ำได้หลังแก้

## เมื่อเจ้าของขอฟีเจอร์ใหม่
- ฟีเจอร์ที่ต้องเก็บข้อมูล → เพิ่มตาราง + endpoint ใน `src/index.js` + UI ใน `app.js` + อธิบายในหน้า "คู่มือ" (`viewGuide`) ถ้ามีคำศัพท์ใหม่
- เปลี่ยนสูตร → แก้ `calc.js` แล้วอัปเดตหน้า คู่มือ §สูตร และ README §5
- ทดสอบด้วย `wrangler dev` (`--local`) + Playwright screenshot ก่อนส่ง (ดู scripts ใน session log) แล้วเขียนไฟล์ที่แก้กลับลงโฟลเดอร์โปรเจกต์เจ้าของ (commit ผ่าน device) — **แล้วต้องบอกให้เจ้าของ `npx wrangler deploy` ทุกครั้ง** ไฟล์ในโฟลเดอร์ไม่ใช่ตัวที่เจ้าของเปิดดู ถ้ามี migration ใหม่ให้สั่ง backup → `--remote` migration → `deploy` ติดกันตามลำดับในหัวข้อ "คำสั่งที่ใช้บ่อย"


---

## 🛒 หน้า "เสนอซื้อ (AI)" + คิวเปิด PR (18 ก.ย. 2569)

เจ้าของสั่ง: *"AI ประเมินแล้วว่าสินค้า xxx ของขายแน่นอน ให้มี Feature ปุ่มกดเปิด PR อัตโนมัติใน Odoo เลยได้ไหม"*

### สายงาน (จำให้ขึ้นใจ — ห้ามลัด)
```
เว็บ dp หน้า "เสนอซื้อ (AI)"   →  คนติ๊ก/แก้จำนวน  →  [คนกดครั้งที่ 1]  →  ตาราง pr_queue ใน D1
                                                                              ↓
Odoo  ←  [คนกดครั้งที่ 2]  ←  บอท Auto_Approve_Odoo แท็บ "🛒 PR รอเปิด"  ←  GET /api/import/pr-queue
  └→ PR สถานะ **ร่าง (draft)** เท่านั้น → POST /api/import/pr-queue/result กลับมาลงแถวเดิม
```
- **dp ไม่คุยกับ Odoo เอง** (อยู่บน Cloudflare เข้าไม่ถึง) — ทุกอย่างที่แตะ Odoo อยู่ฝั่งบอทหมด
- **ไม่มีการเปิด PR โดยไม่มีคนกด 2 จังหวะ** และ **บอทไม่ approve ต่อให้** (หลักการข้อ 1 ของโปรเจกต์บอท)

### ฝั่ง dp — ของใหม่ที่เพิ่ม
| ที่ไหน | อะไร |
|---|---|
| `src/index.js` | `ensurePrQueue()` สร้างตาราง `pr_queue` เอง (แบบเดียวกับ `ensureVendorTables`) · `GET /api/pr-queue` + `GET /api/import/pr-queue` (ทางเดียวกัน แต่ทางหลังใช้ `x-import-key` ได้ เพราะ middleware ยอมเฉพาะ `/api/import*`) · `POST /api/pr-queue` (คนส่งเข้าคิว) · `POST /api/pr-queue/cancel` · `POST /api/import/pr-queue/result` (บอทรายงานกลับ) |
| `public/js/app.js` | `viewPropose()` + `proposeRows()` + `confOf()` + `aiEval()` + `prReason()` + `renderPrQueue()` + `openModal()` |
| `public/index.html` | เมนู `#/propose` |
| `public/css/app.css` | `.prtabs/.prtab`, `.chip.conf-*`, `.qty-in`, `.sku-cell`, `.card-head`, `.mini-list` |
| `scripts/e2e_propose.py` | เทสต์ E2E (Playwright) 17 ข้อ — รันคู่กับ `wrangler dev --local --port 8787` |

สถานะในตาราง: `queued` (รอบอท) → `sent` → `done` (มีเลขที่ PR) | `failed` | `cancelled`

### กฎของหน้านี้ที่ต้องรักษา
1. **หน้านี้ใช้ค่าพยากรณ์เสมอ** — `aiEval()` บังคับ `useForecast: true, useForecastSafety: true` แม้สวิตช์ในหน้า "ตั้งค่า" จะปิดอยู่
   (ตั้งใจ: ให้ลองใช้เฉพาะตอนสั่งซื้อก่อน โดยตัวเลขหน้าอื่นยังเป็นกฎเดิม) · มี callout บอกผู้ใช้ไว้บนหน้าจอแล้ว **อย่าเอาออก**
2. **จำนวนที่เสนอต้องมาจาก `evaluate()` เท่านั้น** (`r.suggestQty` ซึ่งปัด MOQ/ทวีคูณ/เพดานคลังให้แล้ว) — ห้ามคำนวณสูตรซ้อนใน `app.js` (กฎข้อ 1 ของโปรเจกต์)
3. **เกณฑ์ความมั่นใจ `confOf()` อ้างจาก backtest ของโมเดลล้วน** ห้ามตั้งตามความรู้สึก:
   - `none` = ไม่มี `fc_next`/`fc_month` → ไม่เสนอเลย
   - `low` = กลุ่มไม่ใช่ Smooth/Intermittent (Erratic ได้ 38% · Lumpy ได้ −5% ใน backtest) **หรือ** ใช้จริง < 6/12 เดือน **หรือ** `fc_mult` > 3.5
   - `high` = Smooth + ใช้ ≥ 10/12 เดือน + `fc_mult` ≤ 2.2 · ที่เหลือเป็น `mid`
   - ค่าเริ่มต้นของหน้าคือ **สูง + ปานกลาง** · ตัวเลือก "ทั้งหมด" มีไว้ให้ดู ไม่ใช่ให้กดส่ง
   ถ้าตัวเลข backtest ในโปรเจกต์ `ml` เปลี่ยน **ต้องกลับมาทบทวนเกณฑ์นี้**
4. **ทุกแถวในคิวต้องมี `reason`** เป็นข้อความอ่านได้ว่าทำไมถึงเสนอ (ของเหลือกี่วัน · AI คาดเท่าไร · เทียบเฉลี่ยกี่ % · เหตุผลเรื่องความมั่นใจ)
   — กฎเจ้าของ "ทุกอย่างต้องมีที่มาที่ไป" · ฝั่งบอทเอาไปโชว์ในตารางก่อนกดเปิด PR
5. **ห้ามใช้ `confirm()`/`alert()`** ใช้ `openModal()` — เบราว์เซอร์ที่ Playwright คุมจะปิด dialog ทิ้งอัตโนมัติ

### คอลัมน์ `pack_qty` / `pack_label` ถูกใช้ที่นี่ด้วย
ช่อง "จำนวนที่จะสั่ง" แสดงบรรทัดที่สองเป็น `≈ 79 หัว/ทิป` ผ่าน `packText()` — ถ้าอ่านขนาดบรรจุจากชื่อสินค้าแล้วหน่วยไม่ตรงกับที่ระบบนับ จะไม่โชว์ (guard `usable` ใน `packOf()`)


### รอบเสริม 18 ก.ย. 2569 — "AI บอกรายตัว" ตามที่เจ้าของขอ
เจ้าของอธิบายภาพในหัวว่า *"เข้า App > หาสินค้าสุ่มมาตัวนึง และมันจะมี Field จาก AI บอกเลยว่า สั่งอันนี้สิ เท่านี้"* จึงเพิ่ม 2 จุด

| จุด | ฟังก์ชัน | หมายเหตุ |
|---|---|---|
| **กล่อง "🤖 AI แนะนำให้สั่งตอนนี้"** บนสุดของหน้ารายละเอียด SKU (ใต้แถบสรุป **นอก** `.dgrid`) | `aiAdviceBox(it)` | 4 สถานะ: ไม่ต้องสั่ง (เขียว) · ควรสั่ง (เทา/แดงถ้าวิกฤต) · ของจะไม่พอแต่เชื่อไม่ได้ (ส้ม) · ไม่มีค่าพยากรณ์ (ไม่แสดงอะไร) · มีปุ่ม `#drAiBasket` ใส่ตะกร้าได้จากตรงนี้เลย |
| **ไทล์ วิกฤต/ระวัง/เฝ้าดู** หัวหน้า "เสนอซื้อ (AI)" | ใน `viewPropose()` + `PR.lvl` | นับจาก **ทุกแถวที่เข้าเกณฑ์** (คำนวณโดยปิด `PR.lvl` ชั่วคราว) ไม่ใช่เฉพาะที่กรองอยู่ ไม่งั้นกดแล้วตัวเลขหายหมด |

**กับดักที่ต้องระวัง — ตัวเลข 2 ตัวบนจอเดียวกัน**
ช่อง "แนะนำสั่ง" ในแถบสรุปด้านบนมาจาก **กฎเดิม** (สวิตช์ DP-Forecast ยังปิด) ส่วนกล่อง AI ใช้ค่าพยากรณ์
เลข 2 ตัวนี้ไม่เท่ากัน → `aiAdviceBox` จึงต้องมีบรรทัด "เทียบกับกฎเดิม ... AI สั่งมากกว่า/น้อยกว่า X%" เสมอ
**ห้ามลบบรรทัดนั้น** ไม่งั้นผู้ใช้จะงงว่าอันไหนจริง (และห้ามแก้ด้วยการซ่อนตัวใดตัวหนึ่ง — ทั้งคู่มีที่มาที่ไปของมัน)

**เรียงลำดับเริ่มต้นของหน้าเสนอซื้อ = `urgent`** (ระดับสีก่อน แล้วมูลค่า) ไม่ใช่มูลค่าอย่างเดียว
**คู่มือในแอป**: การ์ด `#gai` ในหน้า "คู่มือ" — 6 ขั้นตั้งแต่ดูรายตัวจนเห็นเลขที่ PR กลับมา
**เทสต์**: `scripts/e2e_propose.py` ขยายเป็น 27 ข้อ ครอบคลุมไทล์ กล่อง AI และปุ่มใส่ตะกร้าจากหน้ารายละเอียด


---

## 🔎 เวลาเว็บโชว์ 0 SKU ให้ทำตามนี้ก่อน (18 ก.ย. 2569)

เคสจริง: หน้าเว็บโชว์ **0 SKU** และขึ้นข้อความ "ยังไม่มีข้อมูลในระบบ" ทั้งที่ข้อมูลเคยอยู่ครบ
ตรวจจากภายนอกพบว่า **ทุก endpoint ที่แตะฐานข้อมูลตอบ 500** (`/api/settings`, `/api/items`, `/api/logs`, `/api/vendors`, `/api/pr-queue`)
ส่วน endpoint ที่ไม่แตะฐานข้อมูล (`/api/health`, `/api/login`, `/api/me`) ยังตอบ 200 ปกติ
→ แปลว่าไม่ใช่ปัญหาโค้ดหน้าเว็บและไม่ใช่ปัญหา login แต่เป็น **ชั้น D1**

**เครื่องมือที่เพิ่มไว้แล้ว** (ใช้ก่อนเดาทุกครั้ง)
```
curl "https://demand-planning.vee-vs.workers.dev/api/health?db=1"
```
ตอบกลับ: `bound` (มี binding ชื่อ DB ไหม) · จำนวนแถวของ `items`/`settings`/`sku_settings` ·
รายชื่อตารางทั้งหมด · และถ้า query ไหนพัง จะมี `<ชื่อ>_error` เป็น **ข้อความจริงจาก D1**
ไม่ต้อง login (อยู่ใน open list) เพราะเป็นตัวแรกที่ต้องเช็คตอนเข้าระบบไม่ได้

**`app.onError` ถูกเพิ่มแล้ว** — API ทุกตัวจะตอบ `{error, message, path}` แทน `Internal Server Error` เปล่าๆ
**ห้ามเอาออก** · นี่คือเหตุผลเดียวที่ทำให้ไล่หาสาเหตุได้เร็วขึ้นในเคสแบบนี้

**ไล่สาเหตุตามลำดับ**
| อาการจาก `?db=1` | แปลว่า | ทำอะไรต่อ |
|---|---|---|
| `bound: false` | wrangler.toml ตอน deploy ไม่มี `[[d1_databases]]` | ตรวจว่า deploy จากโฟลเดอร์ `dp` จริง แล้ว deploy ใหม่ |
| `tables_error` มีข้อความจาก D1 | ฐานข้อมูลเข้าไม่ถึง (ถูกลบ / `database_id` ไม่ตรงบัญชี / **ชนลิมิตรายวันของแผนฟรี**) | `npx wrangler d1 info demand-planning` แล้วเทียบ id กับ wrangler.toml · ถ้าเป็นลิมิต ต้องรอรีเซ็ต 00:00 UTC |
| ตารางครบแต่ `items: 0` | ตารางยังอยู่ แต่ข้อมูลถูกล้าง | กู้จาก `backup.sql` ในโฟลเดอร์ dp แล้วให้บอทส่ง Master จาก Odoo ใหม่ |

**ค่าที่กู้จาก Odoo ไม่ได้** (ถ้าต้องกู้จริง ต้องใช้ `backup.sql` เท่านั้น): `sku_settings`, `sku_media`, `sku_groups`,
`manual_status`, `note` และคอลัมน์ที่ทีมเป็นเจ้าของใน `items` (class, whs, lt_days, moq, mult, capacity, whs_max, remark, update_note)


### ✅ สาเหตุจริงของเคส "0 SKU" — ชนโควตาอ่านของ D1 แผนฟรี (18 ก.ย. 2569)

`GET /api/health?db=1` ตอบกลับมาว่า
```
items: 2712                     ← ข้อมูลอยู่ครบ ไม่ได้หายสักแถว
settings_error / tables_error:
  D1_ERROR: Your account has exceeded D1's free tier daily row read limit.
```
`npx wrangler d1 info demand-planning` ยืนยัน: `database_size 4.89 MB` · **`rows_read_24h 6,994,254`** (ลิมิต 5,000,000)
· `rows_written_24h 89,060` (ลิมิต 100,000 — เฉียดด้วย)

**ต้นเหตุ: ไม่มีดัชนี `items(company, code)`**
PK ของ items คือ `(company, whs, code)` แต่ทุก endpoint ที่บอทยิงเข้ามาค้นด้วย `(company, code)` โดยไม่มี `whs`
SQLite ใช้ดัชนีได้แค่ prefix `company` แล้ว**สแกนทุกแถวของบริษัทนั้นต่อ 1 statement**

| งาน | จำนวน statement | แถวที่อ่านจริง |
|---|---|---|
| `master_sync` (ทุกครั้งที่เปิด RUN.bat) | ~2,500 UPDATE | ~2,500 × 2,712 ≈ **6.8 ล้าน** |
| `push_to_dp.py` (forecast) | 1,239 UPDATE | ~1,239 × 2,712 ≈ **3.4 ล้าน** |
| `po-dates` | หลายร้อย | หลักแสน–ล้าน |

**แก้แล้ว**: `ensureHotIndexes()` สร้าง `idx_items_company_code` + `idx_items_company_inv` ให้เอง
(เรียกจาก `/api/items`, `/api/import/odoo-master`, `/api/import/po-dates`, `/api/import/forecast`)
· ไฟล์ migration `db/migrations/007_hot_indexes.sql` · เพิ่มใน `db/schema.sql` ด้วย
หลังมีดัชนี แต่ละ statement อ่าน ~1 แถว — **ลดจากหลักล้านเหลือหลักพัน**

**กฎใหม่ที่ต้องรักษา**: ทุกครั้งที่เพิ่ม endpoint ที่ค้น `items` ด้วยคีย์ชุดที่ไม่ใช่ prefix ของ PK
**ต้องเพิ่มดัชนีให้ด้วยเสมอ** · บน D1 การลืมดัชนีไม่ได้ทำแค่ช้า แต่ทำให้ทั้งเว็บล่มเพราะชนโควตา

**ฝั่งหน้าเว็บก็แก้แล้ว**: เดิม `boot()` เรียก `loadData()` แบบไม่ดัก error → หน้าจอดูเหมือน "ไม่มีข้อมูล"
ตอนนี้มี `S.dataError` + `dataErrorBanner()` ขึ้นแถบแดงบอกชัดว่า **"ไม่ใช่ข้อมูลหาย"** พร้อมข้อความจริงจาก D1
และเวลาที่โควตาจะรีเซ็ต (00:00 UTC = 07:00 น. ไทย) · การ์ด "ยังไม่มีข้อมูลในระบบ" จะไม่ขึ้นตอนที่ error

**สิ่งที่ยังกินโควตาอ่านมากที่สุดหลังแก้แล้ว** = `GET /api/items` (2,712 แถว + 3 LEFT JOIN + GROUP BY ทั้งตาราง `sku_lots` ต่อการเปิดหน้า 1 ครั้ง)
ถ้าวันไหนเข้าใกล้ลิมิตอีก ให้ทำสรุป lot เก็บเป็นตารางเล็กตอน import แทนการ GROUP BY สดทุก request
**ตรวจได้ตลอดด้วย** `npx wrangler d1 info demand-planning` (ดู `rows_read_24h`)


### 📉 ลดการใช้โควตา D1 — สิ่งที่ทำแล้ว และสิ่งที่ "ไม่ช่วย" (18 ก.ย. 2569)

**ข้อมูลจริงจาก `backup.sql` (6 ก.ย. 2569) + Cloudflare dashboard**

| ตาราง | แถว | ขนาด | โตต่อเนื่องไหม |
|---|---|---|---|
| `items` | 2,711 | **1.74 MB** | ไม่ (คงที่ตามจำนวน SKU) · ใหญ่เพราะ `usage_json` 12 เดือนต่อแถว |
| `sku_lots` | (เพิ่มหลัง 10 ก.ย.) | ~3 MB | **แทนที่ทั้งชุดทุกครั้งที่ push** ← ตัวกินการเขียน |
| `activity_log` / `imports` / `sku_settings` / `sku_groups` / `settings` | 22 / 9 / 1 / 2 / 4 | รวม < 12 KB | โตช้ามาก ไม่ต้องล้าง |

**พื้นที่เก็บไม่ใช่ปัญหาเลย**: 5.04 MB จากลิมิตแผนฟรี **5 GB** = ใช้ไป 0.1%
ปัญหาคือ **จำนวนแถวที่อ่าน/เขียนต่อวัน** ล้วนๆ

**3 อย่างที่กินโควตาจริง และแก้ไปแล้ว**

| # | ต้นเหตุ | ก่อน | หลัง |
|---|---|---|---|
| 1 | ไม่มีดัชนี `items(company, code)` → ทุก UPDATE ของบอทสแกนทั้งบริษัท | อ่าน ~10 ล้านแถว/วัน | ~หลักพัน |
| 2 | `/api/items` ทำ `GROUP BY` ทั้งตาราง `sku_lots` สดทุกครั้งที่เปิดหน้าเว็บ | อ่าน ~หลักหมื่นแถว × จำนวนครั้งที่เปิด | **1 แถว** (`settings.lotsSummary`) |
| 3 | บอทส่ง Master + lot ขึ้น dp **ทุกครั้งที่เปิด RUN.bat** | เขียน ~86,000 แถว/วัน × จำนวนรอบที่เปิด | วันละครั้ง |

ข้อ 2 = `computeLotSummary()` + `saveLotSummary()` เก็บสรุปลง `settings.lotsSummary` (+ `lotsSummaryTs`)
คิดใหม่ทุกครั้งที่ import lot และคิดใหม่เองถ้าสรุปเก่ากว่า 24 ชม. (เพราะ "ใกล้หมดอายุ ≤90 วัน" ผูกกับวันที่)
ข้อ 3 = `dp.auto_push_once_a_day` ใน `config.yaml` ของบอท (ค่าเริ่มต้น `true`) · ปุ่ม 🔄 ยังส่งซ้ำได้เสมอ

**สิ่งที่ "ไม่ช่วย" — อย่าเสียเวลา**
- **ลดปีของข้อมูลเหลือ 2026**: `po_dates` กรองปีปัจจุบันอยู่แล้ว · `vendor_sync` 24 เดือนและยังไม่เคยขึ้น remote ด้วยซ้ำ
  (remote มี 8 ตาราง = ตารางพื้นฐานเท่านั้น ยังไม่มี `vendor_docs` / `vendor_scores` / `pr_queue`)
  ปีไม่ใช่ตัวแปรของปัญหานี้ — ตัวแปรคือ **จำนวน statement × จำนวนแถวที่แต่ละ statement ต้องสแกน**
- **ล้าง `activity_log` / `imports`**: รวมกันไม่ถึง 12 KB และไม่เคยถูกอ่านแบบ full scan (มี `idx_log_ts`) — ไม่คุ้มที่จะแตะ
- **ลดจำนวนเดือนใน `usage_json`**: ทำให้ไฟล์เล็กลงจริง แต่ไม่ลดจำนวน "แถว" ที่อ่าน และทำให้ AVG 12 เดือนเสีย — **ห้ามทำ**

**ตรวจสุขภาพโควตาได้ 2 ทาง**
```
curl "https://demand-planning.vee-vs.workers.dev/api/health?db=1"   # จำนวนแถวแต่ละตาราง (ไม่ต้อง login)
npx wrangler d1 info demand-planning                                # rows_read_24h / rows_written_24h
```
`/api/health?db=1` นับ `items`, `sku_lots`, `activity_log`, `imports`, `vendor_docs`, `pr_queue`, `settings`, `sku_settings`
— ถ้าวันไหนโควตาตึงอีก ให้ดูว่าตารางไหนโตผิดปกติก่อนเสมอ **อย่าเดา**


---

## 🖥️ แก้จอไม่เต็มความกว้าง (19 ก.ย. 2569)

เจ้าของส่งภาพหน้า "เสนอซื้อ (AI)" ที่เปิดเต็มจอบนจอกว้าง แล้วมีพื้นที่ว่างสีขาวด้านขวาเยอะ เนื้อหาไม่ยืดเต็มจอ

**สาเหตุ**: `main{max-width:1600px}` ใน `public/css/app.css` (เดิมอยู่บรรทัด 63) จำกัดความกว้างของพื้นที่เนื้อหาไว้ตายตัว
ทั้งที่ grid ของ `.app` (`grid-template-columns:230px 1fr`) เผื่อพื้นที่ให้ `main` เต็มความกว้างที่เหลืออยู่แล้ว — จอกว้างกว่า ~1830px (230+1600) จึงเห็นช่องว่างขวามือ

**แก้**: เปลี่ยนเป็น `main{padding:22px 28px 60px;width:100%;min-width:0;box-sizing:border-box}` (ตัด `max-width:1600px` ออก ใส่ `width:100%` + `box-sizing:border-box` แทนเพื่อให้ padding ไม่ดันความกว้างเกิน)
- **ไม่แตะ `.drawer-inner{max-width:1560px;margin:0 auto}`** (บรรทัด ~153) — อันนั้นเป็นความกว้างจำกัดของแผงรายละเอียด SKU โดยตั้งใจ (อ่านฟอร์มง่ายกว่าถ้าไม่ยืดเต็มจอ) คนละจุดประสงค์กับหน้าเนื้อหาหลัก
- ตรวจแล้วว่า mobile (`@media max-width:800px`) มี override `main{padding:12px 12px 90px;max-width:100%}` อยู่แล้วเป็นของตัวเอง ไม่กระทบกัน
- **ถ้าเจ้าของบ่นเรื่องจอไม่เต็มอีกที่หน้าอื่น** ให้เช็คว่าเป็น `main` ธรรมดาหรือเป็นจุดที่มี `max-width` ของตัวเอง (เช่น `.drawer-inner`, `.login-card`) ก่อนจะแก้ — บางที่ตั้งใจให้แคบเพื่อความอ่านง่าย ไม่ใช่บั๊ก
- `APP_BUILD = 2026-09-19` · `sw.js` **dp-v20** (บั๊มเพราะแก้ไฟล์ใน `public/` ตามกฎเดิม)
- **ยังไม่ได้ deploy ขึ้น Cloudflare** — ไฟล์ส่งเข้าโฟลเดอร์โปรเจกต์แล้ว ต้องรอเจ้าของสั่ง `npx wrangler deploy` (ดูหัวข้อ "คำสั่งที่ใช้บ่อย" — ไม่มี migration ใหม่ ไม่ต้อง backup/รัน migration ก่อน)


---

## 🎁 แท็บ "โปรพิเศษ / แคมเปญ" — committed demand (19 ก.ย. 2569)

เจ้าของถามว่า *"Lumie AI ไม่มี Recommend เลยหรอ"* พร้อมเล่าว่า Lumie กำลังไล่ขายโปรผ่านไลฟ์อย่างหนัก
(LUMIÉ LIVE FESTIVAL 18 ก.ย. 69: ฿2.61M · 11 SKU · คูปองขายได้ 1,416 ใบใน 4 ชม.) ถ้ายอดเข้าเป้าของจะขาดแน่

### ทำไม Lumie ได้ 0 รายการ — ตรวจแล้ว 3 ชั้น (อย่าเดาใหม่)
1. **โมเดล ML ไม่เคยมี Lumie อยู่ในนั้นเลย** — `ml/SKILL.md` เขียนเองว่า *"Lumie ไม่เคยอยู่ในโมเดล — ไฟล์ Master
   เป็นของ SLC บริษัทเดียว"* · `ml/growth_override.json` หมายเหตุว่า *"ยังไม่ได้เปิดใช้เพราะ Lumie ยังไม่อยู่ในโมเดล"*
   · `ml/forecast_next_month.csv` มี 1,239 แถว **ไม่มีคอลัมน์ company** = SLC ล้วน (ตรงกับแบนเนอร์ "1,239 SKU" บนหน้าเว็บ)
2. ไม่มี `fc_next` → `confOf()` คืน `none` → `proposeRows()` ข้ามทิ้ง · **Claire / InterLab ก็เป็นแบบเดียวกัน**
3. ต่อให้แก้ข้อ 1 **ของโปรก็ยังไม่โผล่** เพราะ `confOf()` บังคับ `low` เมื่อมียอดใช้จริง < 6 ใน 12 เดือน —
   **ของใหม่/ของโปรตกเกณฑ์นี้เสมอ** แล้วตัวกรองเริ่มต้น (สูง+ปานกลาง) ซ่อน `low` อีกชั้น

**วิธีเอา Lumie เข้าโมเดล** (รันที่เครื่องเจ้าของ ในโฟลเดอร์ `Demand_Planning_Dashbaord\ml` · PowerShell)
```
python pull_from_dp.py --pin <PIN ทีม planner> --company Lumie
$env:DP_SOURCE="master_lumie.pkl"
$env:DP_COMPANY="Lumie"
python run_all.py
python push_to_dp.py --pin <PIN ทีม planner> --company Lumie
```
**⚠️ กับดัก 2 ข้อที่เจ้าของเจอจริง 19 ก.ย. 2569** (Claude ให้คำสั่งผิดรอบแรก — อย่าให้ผิดซ้ำ)
1. `pull_from_dp.py` **บังคับ `--pin` และต้องใส่ `--company`** ไม่งั้นมันไม่สร้าง `master_lumie.pkl`
   แล้ว `run_all.py` จะล้มที่ขั้น 1 (`eda.py`) ด้วยข้อความ "DP_SOURCE ชี้ไปที่ … แต่ไม่มีไฟล์นั้น"
2. **`push_to_dp.py --company` ค่าเริ่มต้นคือ `SLC`** — ถ้ารันโมเดล Lumie เสร็จแล้วเผลอ push โดยไม่ใส่
   `--company Lumie` มันจะ**เอาตัวเลขของ Lumie ไปทับ SKU ของ SLC** และก้อนแรกส่ง `replace:true`
   ซึ่ง**ล้าง `fc_*` ของ SLC ทิ้งทั้งหมดก่อน** → ค่าพยากรณ์ SLC เสียหายทันที ต้องรันโมเดล SLC ใหม่ถึงจะกลับมา
   · หลังทำ Lumie เสร็จ ถ้าจะกลับไปทำ SLC ให้**เปิดหน้าต่าง PowerShell ใหม่** (ล้าง `$env:DP_SOURCE`/`DP_COMPANY`)
   แล้วรัน `run_all.py` ใหม่ก่อน ไม่งั้น `forecast_next_month.csv` ยังเป็นของ Lumie อยู่

**ผลรันจริงรอบแรกของ Lumie (19 ก.ย. 2569 ~11:26)** — สำเร็จ ได้ `master_lumie.pkl` + `forecast_next_month.csv` 170 SKU
(มีคอลัมน์ `company` = Lumie แล้ว) · มีค่าพยากรณ์ > 0 อยู่ **95 SKU** · กลุ่มรูปแบบการใช้: Intermittent 89 · Lumpy 6 ·
ไม่มีการใช้เลย 75 · **ไม่มี Smooth สักตัว** → ตาม `confOf()` จะได้ดีที่สุดแค่ `mid` ไม่มีทางเป็น `high`
- **โมเดลจับการพุ่งของโปรได้จริง**: 59 SKU พยากรณ์ ≥ +100% เทียบเฉลี่ย 12 เดือน — Cartridge MPT (คาร์ทริดจ์ Ultraformer)
  12,488 Shot (+647%) · VOLNEWMER V Tip 5,996 Shot (+781%) · **Hutox Botox 2,998 Unit (+566%)**
- **ตรวจสอบไขว้กันเองได้**: โปร "Botox เกาหลี 10 Units" ขาย 249 ใบ × 10 = **2,490 Unit** เทียบกับที่โมเดลพยากรณ์
  Hutox Botox **2,998 Unit** — คนละวิธีคิดโดยสิ้นเชิงแต่ได้ตัวเลขใกล้กัน ~20% = ยืนยันกันเอง **ใช้เป็นตัวเช็คความสมเหตุสมผลได้**
- **2 จุดที่ยังไม่สมบูรณ์ ถ้าจะรันรอบหน้าให้แก้ก่อน**
  1. `growth_why` ของทั้ง 170 แถวเขียนว่า *"ยังไม่มี branch_activity.csv (รัน python growth.py ก่อน) — ไม่ปรับค่าพยากรณ์"*
     → `growth_factor = 1.0` ทั้งชุด ทั้งที่ Lumie กำลังขยายสาขา · ต้องรัน `python growth.py` ก่อน `run_all.py`
  2. `safety_multiplier` **ว่าง 164/170 แถว** → `fc_mult` ที่ส่งเข้า dp เป็น null → สวิตช์ "ค่าเผื่อจากโมเดล"
     (`useForecastSafety`) จะไม่มีผลกับ SKU ของ Lumie

### แต่ปัญหาจริงลึกกว่านั้น — โมเดลที่แม่นแค่ไหนก็ช่วยไม่ได้
คูปองที่ขายไปแล้ว = **ของที่ถูกจองไว้แล้วแต่ยังไม่ถูกเบิก** · โมเดลเรียนจาก `stock.move.line → customer`
ซึ่งบันทึกตอน redeem เท่านั้น → มันจะ "เห็น" ก็ต่อเมื่อลูกค้าเดินเข้ามาแล้ว ซึ่งตอนนั้นของขาดไปแล้ว
**ทางแก้ไม่ใช่โมเดลที่ดีกว่า แต่เป็นชั้นข้อมูลใหม่** ที่เก็บสิ่งที่โมเดลมองไม่เห็น แล้วเอาไปบวกกับค่าพยากรณ์ปกติ

### สิ่งที่ทำ
| ที่ไหน | อะไร |
|---|---|
| `src/index.js` | `ensurePromoTables()` (สร้างเอง ไม่ต้อง migration แบบเดียวกับ `ensurePrQueue`) → `promo_campaigns` / `promo_items` / `promo_skus` · endpoints `GET /api/promo`, `POST /api/promo/campaign`, `/item`, `/sku`, `/delete` (เขียนได้เฉพาะ planner ทุกตัว + `log()` ครบ) |
| `public/js/app.js` | `PM` state · `viewPromo` / `renderPromoList` / `renderPromoCamp` · `promoNeeds()` (ตัวคำนวณ) · `promoCampDialog` / `promoItemDialog` / `promoSkuDialog` · `promoToQueue()` · ค่าเริ่มต้นไลฟ์ `PM_SEED_LUMIE` |
| `public/index.html` | เมนู `#/promo` (แทนตำแหน่งของ Insights ที่ถูกตัด) |
| `public/css/app.css` | `.spacer` `.bad` `tr.row-bad` `.linkish` `.pm-sku` `.pm-camp:hover` |
| `scripts/e2e_promo.py` | เทสต์ E2E **29 ข้อ** |

**สูตรเดียวของหน้านี้ (อยู่ใน `promoNeeds()` ที่เดียว ห้ามเขียนซ้ำที่อื่น)**
```
ต้องใช้ = Σ ทุกรายการ [ (คูปองที่ขาย − ที่ใช้ไปแล้ว) × redeem_pct% × วัสดุต่อ 1 คูปอง ]
ขาด    = max(0, ต้องใช้ − คงเหลือ − PO ค้าง)      ← คงเหลือ/PO มาจาก S.rows ตัวเดียวกับหน้ารายการ SKU
```

### กฎของหน้านี้ที่ต้องรักษา
1. **`redeem_pct` / `redeem_days` เป็นข้อสมมติ ไม่ใช่ของจริง** — ค่าเริ่มต้น **70% ภายใน 90 วัน** (เจ้าของเลือกเอง
   19 ก.ย. 2569 ว่า "ตั้งค่าตั้งต้นไปก่อน แก้ได้") · **callout สีส้มที่ประกาศเรื่องนี้ห้ามเอาออก** เพราะทุกตัวเลขในหน้าคูณด้วยค่านี้
   · พอเก็บ actual ได้จริงให้กลับมาแก้ที่หน้าเว็บ ไม่ใช่ไปแก้ default ในโค้ด
2. **รายการที่ยังไม่ผูกวัสดุ ห้ามนับเงียบ ๆ** — ต้องขึ้น callout ว่าเหลืออีกกี่รายการพร้อมชื่อ
   (ไม่งั้นตัวเลข "ของที่ต้องเตรียม" จะน้อยกว่าความจริงโดยไม่มีใครรู้)
3. **ทุกแถวในตารางของที่ต้องเตรียมต้องมีคอลัมน์ "ที่มา"** บอกว่ามาจากคูปองรายการไหน กี่ใบ × วัสดุต่อใบ × กี่ %
   (กฎ "ทุกอย่างต้องมีที่มาที่ไป") · เหตุผลที่ส่งเข้าคิว PR ต้องมีข้อความชุดเดียวกัน
4. **ผูกวัสดุต้องเลือกจากสินค้าจริงของบริษัทนั้น** (`promoSkuDialog` ค้นจาก `S.items`) ห้ามให้พิมพ์รหัสเอง
5. **ไม่แตะ `calc.js` / `confOf()` / โมเดลเลย** — หน้านี้เป็นชั้นข้อมูลแยก บวกเพิ่มจากของเดิม ไม่ได้ทับอะไร

### สิ่งที่ยังไม่ได้ทำ (ถ้าเจ้าของถาม)
- **ยังไม่ auto-fill จำนวนวัสดุต่อคูปอง** — BOM ของ SLC อยู่ที่ `BOM_COGS\public\margin_data.json`
  (`services[].bom_detail[].codes/qty` · 4,290 บริการ · รหัสวัสดุตรงกับ `inv_id` ของ dp เป๊ะ) แต่ **เมนูของ Lumie
  ไม่มีในนั้นเลย** — ค้นแล้ว Ultraformer / Unnie Eyes / Lip Fit / LUMIÉJAROL ไม่เจอสักตัว (BOM ชุดนั้นเป็นเมนู Revones ของ SLC)
  ส่วน Botox / Filler / V-Fat / Wegovy / Blink / Glow เจอครบ → ถ้าจะทำ auto-suggest ให้ทำแบบ `bom_menu_map.csv`
  ของ BOM_COGS คือ **เสนอคู่ที่เดาได้ แล้วให้คนกดยืนยัน** อย่าผูกให้เองเงียบ ๆ
- **ยังไม่ดึง "ใช้ไปแล้ว" อัตโนมัติจาก JO** — ตอนนี้กรอกมือ · ถ้าจะทำ ต้อง map โปร → service_id ของ Revones ก่อน
  (ข้อมูล JO อยู่ที่ `Daily_sale\branchsales_master.csv` และ `..\Rental\data\Jo_Master_data.parquet`)
- **ยังไม่บวก committed demand เข้าหน้า "เสนอซื้อ (AI)" โดยตรง** — ตอนนี้แยกหน้ากัน แล้วส่งเข้าคิว PR ชุดเดียวกัน
  (`POST /api/pr-queue`) ซึ่งตั้งใจ: ตัวเลขพยากรณ์กับตัวเลขคูปองมีที่มาคนละแบบ ไม่ควรรวมกันเงียบ ๆ

## 🗑 ของที่ถูกตัดออก (19 ก.ย. 2569 — เจ้าของสั่งเอง อย่าเอากลับโดยไม่ถาม)
| ตัดอะไร | เพราะอะไร |
|---|---|
| **แท็บ Insights** (`viewInsights` ~90 บรรทัด + เมนู + `VIEWS.insights`) | เจ้าของบอกว่าไม่ได้เปิดใช้จริง · ตัวกรอง `S.f.abc` ที่เคยตั้งจากหน้านี้ **ยังอยู่** (ป้าย + ปุ่ม × ในหน้าภาพรวมยังทำงาน) เผื่อมีค่าตั้งค้างไว้ |
| **ตัวกรอง "ต่างจากชีท"** (`S.f.mismatch`, `#fMis`, การ์ด KPI, ป้าย ≠ ชีท ในตาราง/drawer) | เทียบกับค่า Excel ที่แช่แข็งตั้งแต่เลิกอัปโหลด 17 ก.ย. = เทียบกับอดีต ไม่ใช่ของสด · คอลัมน์ `sheet_avg`/`sheet_status` ใน DB **ไม่ได้ลบ** แค่ไม่มีที่ไหนใช้แล้ว |
| **ปุ่ม ✨ หารูป** (+ handler) | ต้องมี `GOOGLE_CSE_KEY` ซึ่งไม่เคยตั้ง → กดแล้ว error ทุกครั้ง · **ผลพลอยได้: แก้บั๊ก id ซ้ำ** — `#drAuto` ถูกใช้ทั้งกับ span "ระบบแนะนำ Status" และปุ่มนี้ · ปุ่ม 🔍 Google / 📷 ไฟล์ / ลาก-วาง / Ctrl+V **ยังอยู่ครบ** · `/api/image-search` ฝั่ง server ไม่ได้ลบ |

## 🧪 เทสต์ของ dp (ทั้งหมดผ่าน ณ 19 ก.ย. 2569)
```
npx wrangler dev --local --port 8801
python scripts/e2e_promo.py 8801
python scripts/e2e_propose.py http://127.0.0.1:8801
node scripts/e2e_phase2.mjs http://127.0.0.1:8801
```
(29 + 27 + 27 ข้อ ผ่านหมด)
**⚠️ `e2e_phase2.mjs` รันซ้ำไม่ได้** — มันย้าย `IN0002` จาก TLH → Both → EKW แล้วไม่ย้ายกลับ รอบถัดไปจะตก 3 ข้อ
(`ย้าย Type สำเร็จ` / `แถวย้ายไป Both แถวเดียว` / `ย้ายกลับไป EKW ได้`) **ไม่ใช่ regression** — ก่อนรันซ้ำให้สั่ง
`npx wrangler d1 execute demand-planning --local --command "UPDATE items SET whs='TLH' WHERE code='IN0002'"`
(เสียเวลาไล่หาสาเหตุนี้มาแล้ว 19 ก.ย. 2569)


---

## 📊 KPI · 😊 เสียงจากหน้างาน · 💡 บันทึกสิ่งที่พบ (19 ก.ย. 2569)

เจ้าของขอ 3 เรื่องพร้อมกัน: KPI ความพึงพอใจ (อยากทำ survey) · KPI ต้นทุนขนส่ง/ยอดขาย · และที่เก็บ "เรื่องที่ AI เจอ"
พร้อมถามว่า *"มี KPI ไรดีๆ ที่ควรดูในฐานะหัวบ้าน DPM + Head of Corporate Finance แนะนำได้เลย"*

### สิ่งที่แนะนำไปและเจ้าของเลือก
- **survey เดี่ยวๆ เป็น KPI ที่อ่อน** — ขึ้นกับอารมณ์ล่าสุด · ได้เลขมาแล้วไม่รู้ต้องแก้อะไร · ทำปีละครั้งรู้ปัญหาตอนสาย
  → เสนอ **3 ชั้น** แล้วเจ้าของเลือกทำทั้งชุด: ① ปุ่มรายงาน "ของขาดจนทำงานไม่ได้" (ตัวจริง เถียงไม่ได้)
  ② pulse 2 คำถามรายเดือน ③ แบบเต็ม 5 หมวด ปีละ 2 ครั้ง
- **เจ้าของเลือก "ตั้งค่าตั้งต้นไปก่อน แก้ได้"** สำหรับตัวเลขที่ยังไม่มี actual
- **ต้นทุนขนส่งอยู่ใน Odoo GL** (เจ้าของยืนยัน) → **ยังทำไม่ได้ในรอบนี้** เพราะโฟลเดอร์ `GL_Analytics_Odoo`
  ไม่ได้เชื่อมกับ session · ไล่หาแล้วไม่มีข้อมูลค่าขนส่งใน BOM_COGS และ Daily_sale เลย
  **รอบหน้า**: ให้เจ้าของเชื่อมโฟลเดอร์ GL_Analytics_Odoo เข้ามา แล้วดูว่าดึงยอดบัญชีค่าขนส่งรายเดือนมาได้ไหม
  (ยอดขาย JO ฝั่งหารมีครบแล้วที่ `Daily_sale\branchsales_master.csv` คอลัมน์ `totalamount`)

### ⭐ KPI ตัวที่แนะนำที่สุด: Forecast Value Added (FVA)
คำถามเดียวที่มันตอบ: **"กระบวนการพยากรณ์ของเรา เพิ่มค่าจากการเดาง่ายๆ ได้จริงไหม"**
ข้อมูลมีอยู่แล้วครบใน `ml/metrics.json` ไม่ต้องเก็บอะไรเพิ่ม — โมเดล 78.7% · เดาว่าเดือนหน้า=เดือนนี้ 77.0% ·
เฉลี่ย 3 เดือน 76.1% · **เฉลี่ย 12 เดือน (สูตรเดิมของ dp) 64.1%**
→ อ่านได้ว่า **ชนะสูตรเดิม 14.6 จุด แต่ชนะการเดามั่วแค่ 1.7 จุด** · ตัวเลขนี้ตอบคำถาม "ลงทุนทำ AI คุ้มไหม" ได้ในบรรทัดเดียว
· ข้อควรระวังที่ Lokad เตือน: ถ้าวันหนึ่งมีขั้นตอนให้คนปรับตัวเลขด้วยมือ FVA จะกลายเป็นการเมืองระหว่างแผนก (ใครๆ ก็อยากพิสูจน์ว่าตัวเองเพิ่มค่า)
**ห้ามเอาการ์ดนี้ออกโดยไม่ถาม** — เป็นตัวเดียวที่บอกว่าควรลงแรงต่อที่โมเดลหรือที่ข้อมูล

### สิ่งที่ทำ
| ที่ไหน | อะไร |
|---|---|
| `src/index.js` | `ensureKpiTables()` → `kpi_snapshots` (UNIQUE company+d) · `ai_findings` · `survey_responses` · `stockout_reports` · endpoints `GET /api/kpi`, `POST /api/kpi/snapshot`, `POST /api/import/forecast-metrics`, `GET/POST /api/findings` + `/delete`, `POST /api/feedback/survey`, `/stockout`, `/stockout/resolve` |
| `public/js/app.js` | `KP` state · `kpiNow()` (ตัวคำนวณ) · `fvaRows()` · `viewKpi`/`renderKpi`/`drawKpiChart` · `FD` + `FINDINGS_SEED` + `viewFindings` · `FB` + `FULL_Q` + `viewFeedback`/`renderSurveyForm` · เพิ่ม `kpiNow`/`promoNeeds` เข้า `window.__dp` |
| `public/index.html` | เมนู `#/kpi`, `#/feedback`, `#/findings` |
| `scripts/e2e_kpi.py` | **37 ข้อ ผ่านหมด · รันซ้ำได้** (ล้างสถานะเองตอนเริ่ม) |

### กฎของชุดนี้ที่ต้องรักษา
1. **`/api/feedback/survey` และ `/api/feedback/stockout` ห้ามใส่ `requirePlanner` เด็ดขาด** — คนที่จะตอบคือทีมสาขา/
   ห้องยา/คลัง ซึ่งเข้าด้วย PIN viewer · ถ้าใส่ไป ฟีเจอร์ตายทั้งชุดโดยไม่มีใครรู้ (มีเทสต์คุมไว้แล้ว)
   ส่วน `/stockout/resolve` และ `/api/findings` ต้องเป็น planner เท่านั้น (เทสต์เช็ค 403 ไว้ด้วย)
2. **KPI ทุกตัวคำนวณจาก `S.rows` ชุดเดียวกับหน้ารายการ SKU** — `kpiNow()` ห้ามเขียนสูตรใหม่
   เทสต์เทียบ `__dp.kpiNow()` กับการนับจาก `S.rows` ตรงๆ ว่าต้องได้เลขเท่ากันเป๊ะ
3. **KPI เป็นภาพนิ่ง ต้องเก็บ snapshot ถึงจะมี trend** — `renderKpi` เก็บให้เองวันละครั้งเมื่อ planner เปิดหน้า
   ถ้าเอาออก กราฟแนวโน้มจะไม่มีวันเกิดและไม่มีใครสังเกต
4. **ช่อง "บริษัท" ในหน้าเสียงจากหน้างาน ต้อง default เป็นบริษัทที่กำลังดูอยู่** (`S.f.co`) ไม่ใช่ตัวแรกในลิสต์
   — เทสต์จับได้ว่าเดิมคนหน้างานจะรายงานผิดบริษัทโดยไม่รู้ตัว (คำตอบไปโผล่ที่ Lumie ทั้งที่ตั้งใจจะรายงาน SLC)
5. **`FINDINGS_SEED` คือบันทึกชุดแรก** ใส่ให้ตอนกดปุ่มครั้งเดียว — แก้/ลบได้ในหน้าเว็บ ไม่ต้องแก้โค้ด

### KPI ที่แนะนำแต่ยังไม่ได้ทำ (ถ้าเจ้าของถามถึง)
- **ต้นทุนขนส่ง ÷ ยอดขาย** — รอเชื่อมโฟลเดอร์ GL (ดูข้างบน)
- **สัดส่วนใบขอซื้อแบบเร่งด่วน** (เปิด PR กระชั้นกว่า LT ปกติ) — วัด "ความวุ่นวาย" ของระบบ · ข้อมูลมีใน Odoo แล้ว
  ต้องดึง `purchase.request` พร้อมวันที่ผ่านบอท
- **Cash conversion cycle / เงินที่ปลดล็อกได้จากการลดสต็อก** — ภาษาที่ CFO คุย · คำนวณต่อยอดจาก "เงินจมในสต็อก" ได้
- **มูลค่าที่ประหยัดได้จากดีลสิ้นไตรมาส** — มีเครื่องคิดดีลในแท็บผู้ขายแล้ว เหลือแค่เก็บว่าใช้ดีลไหนไปบ้าง

### 🔑 เรื่องแชร์ dashboard ให้ทีมอื่น (เจ้าของถามไว้ ยังไม่ได้ทำ)
ตอนนี้มี PIN แค่ 2 ตัวใน `src/pins.js` — `111111` (planner) / `222222` (viewer)
**ถ้าแจก 222222 ให้ทุกทีม log จะขึ้นชื่อ "Other Team" หมด ตามไม่ได้ว่าใครดูอะไร**
→ ก่อนแชร์ ควรแยก PIN รายทีม (จัดซื้อ / บัญชี / ทีมพี่หลุยส์ / ผู้บริหาร) แก้ไฟล์เดียว 5 นาที
· เจ้าของยังไม่ได้สั่งทำในรอบนี้ — **ถ้าเจ้าของบอกว่าจะแชร์แล้ว ให้ทวงเรื่องนี้ก่อน**

## ⚠️ เทสต์ของ dp รบกวนกันเอง — ลำดับการรันสำคัญ (19 ก.ย. 2569)
เสียเวลาไล่หาสาเหตุมาแล้ว 2 รอบในวันเดียว **ทั้งคู่ไม่ใช่ regression**
1. **`e2e_phase2.mjs` ล้างข้อมูลที่ `e2e_propose.py` ต้องใช้** — phase2 ยิง `/api/import/odoo-master` ด้วย `replace:true`
   ซึ่งล้างตัวเลขฝั่ง Odoo ของ **ทั้งบริษัท SLC** เป็น 0 (ตามดีไซน์ ไม่ใช่บั๊ก) → SKU ทดสอบของ propose
   (`IN000001290`, `FM2-79-W03005-04`, `IN000001231`) เหลือ `usage_json = []` และ `soh = 0` → หน้าเสนอซื้อโชว์ 0 รายการ
2. **`e2e_phase2.mjs` เองก็รันซ้ำไม่ได้** — ย้าย `IN0002` จาก TLH → Both → EKW แล้วไม่ย้ายกลับ

**ลำดับที่ปลอดภัย** (รัน `npx wrangler dev --local --port 8802` ค้างไว้ก่อน)
```
python scripts/e2e_kpi.py 8802                        # 37 ข้อ — รันซ้ำได้ ล้างสถานะเอง
python scripts/e2e_promo.py 8802                      # 29 ข้อ — ต้องล้าง promo_* ก่อนถ้าเคยรันแล้ว
python scripts/e2e_propose.py http://127.0.0.1:8802   # 27 ข้อ — **รันก่อน phase2 เสมอ**
node scripts/e2e_phase2.mjs http://127.0.0.1:8802     # 27 ข้อ — รันท้ายสุด เพราะมันล้างข้อมูลคนอื่น
```
คำสั่งล้างสถานะก่อนรันซ้ำ:
```
npx wrangler d1 execute demand-planning --local --command "UPDATE items SET whs='TLH' WHERE code='IN0002'"
npx wrangler d1 execute demand-planning --local --command "DELETE FROM promo_skus; DELETE FROM promo_items; DELETE FROM promo_campaigns"
```


---

## 🧠 ความแม่นของ AI (bell curve + backtest) · 🏷️ ระบายของใกล้หมดอายุ · 🔑 PIN รายทีม (19 ก.ย. 2569)

### ชื่อบอทของทีม: **AURA — Aesthetic Unified Resource Advisor** (เจ้าของเคาะแล้ว 19 ก.ย. 2569)
เจ้าของขอชื่อที่สื่อถึง Partner + SLC ที่เป็นเจ้าตลาดความงาม + เรียบหรู คู่ควร
→ เสนอ **AURA** (ออร่า) — คำที่วงการความงามไทยใช้จริงและสื่อถึง "แสงที่เปล่งออกมาจากข้างใน"
**เจ้าของตอบกลับว่า "ฉันซื้อชื่อ AURA : Aesthetic Unified Resource Advisor"** → ชื่อนี้ล็อกแล้ว ห้ามเปลี่ยนเองโดยพลการ

| ที่ | ค่า |
|---|---|
| `BOT_NAME` | `AURA` — ใช้ตอนเรียกสั้นๆ |
| `BOT_FULL` | `AURA — Aesthetic Unified Resource Advisor` — ใช้ในลายเซ็นอีเมล |
| ลายเซ็นอีเมล | `AURA — Aesthetic Unified Resource Advisor` + บรรทัดรอง *"ระบบวิเคราะห์อัตโนมัติของทีม Corporate Finance and Demand Planning Management"* |
| แถบข้างซ้าย | `.bot-mark` ใน `index.html` (`✦ ขับเคลื่อนโดย AURA`) สไตล์อยู่ใน `app.css` — ตัวอักษร AURA ไล่สี brand → brand-3 |

**เปลี่ยนชื่อได้ที่ `BOT_NAME` / `BOT_FULL` ใน `public/js/app.js` ที่เดียว** — ถ้าแก้ อย่าลืม `title=` ของ `.bot-mark` ใน `index.html` ด้วย (ตัวเดียวที่เขียนชื่อซ้ำ เพราะเป็น static HTML)

### 🧠 แท็บ "ความแม่นของ AI & การกระจายตัว" (`#/stats`)
หัวหน้าเจ้าของชอบพูดเรื่อง bell curve + เจ้าของอยากได้ที่โชว์ผล backtest แบบคนทั่วไปอ่านรู้เรื่อง
**เจ้าของบอกเองว่า "หัวหน้าฉันเก่ง แต่ฉันโง่ อยากได้ที่เข้าใจง่ายๆ"** → ทุกกราฟจึงมีกล่องเทา **"อ่านยังไง"** กำกับ
**ห้ามเอากล่องนั้นออก และห้ามเพิ่มกราฟใหม่โดยไม่มีกล่องอธิบาย** (มีเทสต์นับว่าต้องมี ≥ 3 กล่อง)

| บล็อก | อะไร | ประเด็นที่ต้องการสื่อ |
|---|---|---|
| ① ผล backtest 7 เดือน | เส้น 3 เส้น: โมเดล / เดาว่าเดือนหน้า=เดือนนี้ / เฉลี่ย 12 เดือน (`drawBacktest`) | ไม่ใช่แค่ "เฉลี่ยแล้วชนะ" ต้องชนะ **ทุกเดือน** · เดือนไหนหล่นต่ำกว่าเส้นประ = เดือนนั้นโมเดลไม่ช่วย ต้องไปหาสาเหตุ |
| ② ระฆังคว่ำของจริง | ฮิสโตแกรมการใช้จริง 12 เดือนของ SKU ที่เลือก + เส้นโค้งปกติ + เส้นแนวตั้ง 2 เส้น (`drawBell`) | **"ถ้าสั่งแค่ค่าเฉลี่ย = ยอมรับว่าครึ่งหนึ่งของเดือนจะของไม่พอ"** — นี่คือเหตุผลทั้งหมดของ safety stock |
| ③ หางยาว (Pareto) + เดือนที่พอใช้ | `drawPareto` + `drawCover` | ของในคลัง **ไม่ใช่ระฆัง** มันเป็นหางยาว → ค่าเฉลี่ยรวมหลอกเราได้ · SKU 20% แรกกินมูลค่าส่วนใหญ่ |

**⚠️ เส้นแนวตั้งในกราฟระฆัง — เคยพลาดมาแล้ว**: ตอนแรกวาดเส้น "จุดสั่งซื้อ (ROP)" แต่ค่าเริ่มต้น `safetyDays = 30`
ทำให้ ROP ต่อเดือนเท่ากับค่าเฉลี่ยพอดี **เส้นทับกันจนมองไม่เห็น** และ ROP ก็ไม่ใช่ตัวเลขที่อยู่บนแกนนี้ด้วย
(แกนนี้คือ "ใช้ต่อเดือน" ไม่ใช่ "ของที่ต้องมี") → เปลี่ยนเป็น **ค่าเฉลี่ย** กับ **ระดับที่พอ 95% ของเดือน (mean + 1.65×SD)**
ซึ่งเล่าเรื่องได้จริงและตรงกับข้อความอธิบาย

### 🏷️ แท็บ "ระบายของใกล้หมดอายุ" (`#/clearance`)
เจ้าของสั่ง: *"เจอปากกาลดน้ำหนัก lot จะหมดใน 3 เดือน แล้ว usage ไม่มีเลย ก็แนะนำเลยว่าจับคู่กับ xxx หรือขายเดี่ยวลดราคา"*

**สูตร (อยู่ใน `clearanceRows()` ที่เดียว)**
```
จะใช้ทัน  = (ใช้เฉลี่ยต่อเดือน ÷ 30) × วันที่เหลือก่อนหมดอายุ
เหลือค้าง = (หมดอายุแล้ว + ใกล้หมดอายุ) − จะใช้ทัน        ← เอาเฉพาะที่ > 0
มูลค่าเสี่ยง = เหลือค้าง × ต้นทุนต่อหน่วย
```
- `clearanceAdvice()` แบ่ง 3 กลุ่ม: **ของนิ่งสนิท** (ไม่มีการเบิกเลย 12 เดือน) · **ใช้ไม่ทันแน่นอน** · **เหลือบางส่วน**
  ทุกกลุ่มต้องบอก **ทั้งเหตุผล (`what`) และข้อเสนอ (`do`)** — ห้ามบอกแต่ว่า "ควรลดราคา" โดยไม่บอกว่าทำไม
- `pairFor()` เสนอ "ขายคู่กับอะไร" — เลือกของที่ขายดีในกลุ่ม/ผู้ขายเดียวกันที่ยังมีของ
- **ของที่หมดอายุไปแล้ว ≠ ของที่ระบายได้** — การ์ดแยกกันชัดเจน (ของหมดแล้วต้องตัดจำหน่าย ไม่ใช่เอาไปขาย)

**อีเมลถึงผู้บริหาร**
- ผู้รับตายตัวใน `CLEAR_TO`: `louis.ns@` (CFO) · `kwan.kt@` · `koi.tt@` · `katai.su@` — เจ้าของระบุมาเอง
- **dp ส่งอีเมลเองไม่ได้** (Cloudflare Worker ไม่มี mail server) → ร่างให้แล้วเปิด `mailto:` / ปุ่มคัดลอก
  · **ห้ามโฆษณาว่าระบบส่งให้เอง** ในหน้าจอต้องเขียนชัดว่าคนเป็นคนกดส่ง (มีเทสต์คุม)
- `POST /api/clearance/notify` **ไม่ได้ส่งอีเมล** — มีไว้ `log()` ว่าส่งเรื่องอะไรให้ใครเมื่อไร (ที่มาที่ไป + กันส่งซ้ำ)
- โทนอีเมล: สุภาพเป็นทางการแบบไทย ขึ้นต้น "เรียน คุณ..." ลงท้าย "ขอแสดงความนับถือ" + ให้เครดิต
  **"ทีม Corporate Finance and Demand Planning Management"** และบอกที่มาของตัวเลขท้ายอีเมลเสมอ

### 🔑 PIN แยกรายทีมแล้ว (`src/pins.js`)
| ทีม | role | เหตุผล |
|---|---|---|
| Veerachai (Admin) · Demand Planning Management | planner | แก้ค่า/import/ดู log ได้ |
| CFO - Khun Louis · Operation · Accounting · Purchasing · Other Team | viewer | ดูอย่างเดียว **แต่ส่งเสียงจากหน้างานได้** |

- PIN สุ่มมาใหม่ทั้งหมด (ไม่ใช่ 111111/222222 แล้ว) — **ดูตัวเลขจริงในไฟล์ `src/pins.js`**
- **⚠️ เทสต์เก่า hardcode PIN ไว้ แล้วพังทันทีที่เปลี่ยน** → แก้ให้ทุกไฟล์อ่านจาก `src/pins.js` ตรงๆ แล้ว
  (`e2e_propose.py`, `e2e_phase2.mjs`, `e2e_phase2_clash.mjs`) **เขียนเทสต์ใหม่ห้าม hardcode PIN เด็ดขาด**
- ใครลาออก/ย้ายทีม → เปลี่ยนเฉพาะ PIN ของทีมนั้นแล้ว `npx wrangler deploy`

### 💰 KPI ต้นทุนขนส่ง ÷ ยอดขาย — เข้าถึงข้อมูลได้แล้ว แต่ยังไม่ได้ทำ (รอเจ้าของตัดสิน)
เจ้าของให้ path มา: `GL_Analytics_Odoo\data\gl_master.parquet` (**ขอสิทธิ์เข้าโฟลเดอร์แล้ว เจ้าของอนุมัติ**)
· ไฟล์ 109 MB · **3,422,686 แถว × 55 คอลัมน์** · มี `account_code`, `account_name`, `company`, `period`,
`debit`, `credit`, `balance`, `analytic` (= สาขา) ครบ

**บัญชีค่าขนส่งที่เจอ (คัดแล้ว ตัด "ค่าเดินทาง" และ "ค่าส่งเสริมการขาย" ออก เพราะไม่ใช่ค่าขนส่งของ)**
`52000011` ค่าขนส่ง-Cost (฿7.8M) · `51330003` ค่าขนส่งสินค้า-cost (฿890K) · `51330002` ค่าขนส่งสินค้าเข้า Freight (฿388K)
· `56220203` ค่าไปรษณีย์และค่าส่งพัสดุ · `56220204` ค่าขนส่ง-Admin · `52200015` ค่าขนส่งสินค้า-Selling
· `54100001` ค่าขนส่งสินค้าเข้า · `54100004` ค่าขนส่ง

**⚠️ ติดตรงที่ต้องให้เจ้าของ (Head of Corporate Finance) ตัดสินก่อน — ห้ามเดาเอง**
ปี 2026 บัญชีชุดนี้มี **credit มากกว่า debit** ทุกบริษัท (Aesthetic Answer: debit 2.70M / credit 3.77M → net **−1.07M**)
ซึ่งผิดปกติสำหรับบัญชีค่าใช้จ่าย · น่าจะมีรายการปิดบัญชี/กลับรายการ/ปันส่วนปนอยู่
→ **ต้องถามเจ้าของว่า KPI นี้ควรนับยังไง**: `debit` อย่างเดียว · `debit − credit` · หรือตัด journal ปิดบัญชีออกก่อน
**อย่าสร้าง KPI จากตัวเลขที่ยังไม่รู้ว่านับถูกไหม** (กฎ "ทุกอย่างต้องมีที่มาที่ไป")

**สถานะ 19 ก.ย. 2569: พักไว้ก่อน** — เจ้าของบอกเอง *"ขอค้างการอ่านค่าขนส่งก่อน เดี๋ยวต้องไปถามทีมบัญชี"*
**ห้ามเริ่มทำ KPI นี้จนกว่าเจ้าของจะกลับมาบอกวิธีนับ** · คำถามที่ส่งให้เจ้าของไปถามทีมบัญชี:
1. ค่าขนส่งปีนี้ credit > debit — เป็นรายการปิดงวด/กลับรายการ/ปันส่วน หรือบันทึกกลับด้าน?
2. KPI ควรนับ `debit` อย่างเดียว หรือ `debit − credit` (ยอดสุทธิ)?
3. มี journal ไหนที่ต้องตัดทิ้งไหม (ปิดงวด, ปันส่วนระหว่างบริษัท, reclass)?
4. 8 บัญชีที่คัดมานับครบไหม ขาดบัญชีไหน หรือมีบัญชีไหนที่ไม่ควรนับ?
5. ค่าขนส่งขาเข้า (`51330002`, `54100001`) ควรแยกจากขาออกไหม — เพราะขาเข้ามักถูกรวมเป็นต้นทุนสินค้าไปแล้ว

**แผนเมื่อได้คำตอบ**: เขียน `scripts/gl_freight.py` อ่าน parquet → สรุปยอดรายเดือน/บริษัท/สาขา (เล็กมาก)
→ push เข้า dp ผ่าน endpoint ใหม่ → การ์ด + trend ในแท็บ KPI · **ห้าม push GL ทั้ง 3.4 ล้านแถวเข้า D1** (ชนโควตาแน่นอน)

## 🧪 เทสต์ (ผ่านหมด 19 ก.ย. 2569) — ลำดับสำคัญ
```
npx wrangler dev --local --port 8803
python scripts/e2e_stats_clearance.py 8803          # 36 ข้อ (ใหม่)
python scripts/e2e_kpi.py 8803                      # 37 ข้อ
python scripts/e2e_promo.py 8803                    # 29 ข้อ
python scripts/e2e_propose.py http://127.0.0.1:8803 # 27 ข้อ — รันก่อน phase2 เสมอ
node scripts/e2e_phase2.mjs http://127.0.0.1:8803   # 27 ข้อ — ท้ายสุด (ล้างข้อมูลคนอื่น)
```
**⚠️ กับดักใหม่ที่เจอ 19 ก.ย.**: แก้ `sku_lots` ตรงๆ ในฐานข้อมูลแล้วหน้าเว็บไม่เห็นการเปลี่ยนแปลง —
เพราะ `/api/items` อ่านจาก **`settings.lotsSummary` ที่ cache ไว้** (คิดใหม่เมื่อ import lot หรือเมื่อสรุปเก่ากว่า 24 ชม.)
→ ถ้าเทสต์/แก้ lot เองต้องสั่ง `DELETE FROM settings WHERE key IN ('lotsSummary','lotsSummaryTs')` ก่อน


---

## 🔧 รอบแก้ 8 เรื่องพร้อมกัน (19 ก.ย. 2569 — รอบบ่าย)

เจ้าของส่งภาพหน้าจอมาชุดใหญ่พร้อมรายการ 11 ข้อ · รอบนี้แก้ครบทุกข้อ ยกเว้นข้อที่เจ้าของสั่งพักไว้เอง (ค่าขนส่ง)

### 🚨 บั๊กที่ร้ายแรงที่สุด 2 ตัว — ทั้งคู่ "พังเงียบ" ไม่มี error ให้เห็น

#### 1. แท็บ "ผู้ขาย" ตายสนิท — โค้ดหายไปทั้งก้อน
อาการ: กดเมนู "🤝 ผู้ขาย" แล้ว**เมนูไฮไลต์ถูก แต่เนื้อหาหน้าเดิมค้างอยู่**
สาเหตุ: `const VD` (state) · `loadVendors()` · `SCORE_KEYS` · `DEAL_LBL` · `dealDeadline()` · `daysUntil()`
**หายไปจาก `app.js` ทั้งหมด** ทั้งที่ `viewVendors` / `renderVendors` / `vendorRows` / `openVendor` ยังอยู่ครบ
→ `viewVendors()` โยน `ReferenceError: VD is not defined` ตั้งแต่บรรทัดแรก **ก่อนจะทันเขียน `innerHTML`**
จึงไม่มีอะไรเปลี่ยนบนจอเลย · `route()` ไม่มี try/catch คลุม ผู้ใช้จึงไม่เห็นข้อความอะไรสักตัว
(น่าจะหลุดตอนตัด `viewInsights` ออกเมื่อเช้า — บล็อกอยู่ติดกัน)

**วิธีที่ใช้ตรวจ และควรใช้ทุกครั้งหลังลบโค้ดก้อนใหญ่**
```
npm i -D eslint@8
npx eslint --no-eslintrc --env browser,es2022 --parser-options ecmaVersion:2022,sourceType:module \
  --rule '{"no-undef":"error"}' public/js/*.js
npm remove eslint     # ไม่ต้องเก็บไว้ในโปรเจกต์
```
`node --check` **จับไม่ได้** เพราะไวยากรณ์ถูกต้องทุกประการ — มันเป็น error ตอนรันเท่านั้น
ตรวจรอบนี้แล้วยืนยันว่า **ไม่มีตัวแปร/ฟังก์ชันที่หายไปเหลืออีกแล้วทั้งไฟล์**

#### 2. หน้า "เสนอซื้อ (AI)" ว่างเปล่าทั้งหน้า เพราะช่อง "เดือน" ว่าง
อาการ: ทุกบริษัทโชว์ 0 รายการ ทั้งที่แบนเนอร์บอกว่ามีค่าพยากรณ์ 1,239 SKU
สาเหตุเป็นทอดๆ:
1. `ml/push_to_dp.py` มี `--month` ค่าปริยายเป็น `''`
2. dp เก็บ `fc_month = ''` ลงฐานข้อมูล
3. `confOf()` เช็ค `|| !it.fc_month` → คืน `none` **ทุกแถว**
4. `proposeRows()` ข้ามทุกแถวที่เป็น `none` → ตาราง 0 รายการ
5. ข้อความตอนว่างเขียนว่า *"แปลว่าของที่ AI มั่นใจยังมีพอใช้ทุกตัว"* — **บอกผิดความจริง**

**แก้ 3 ชั้น (ตั้งใจให้ซ้อนกัน)**
| ชั้น | แก้อะไร |
|---|---|
| `confOf()` ใน `app.js` | เลิกเช็ค `fc_month` — ตัวเลขพยากรณ์ที่ไม่ได้บอกเดือน ไม่ใช่เหตุผลที่จะทิ้งทั้งแถว |
| `/api/import/forecast` ใน `src/index.js` | ไม่ได้ส่งเดือนมา → เติม **เดือนถัดไป** ให้เอง (`nextMonth()`) ตามความหมายของ `forecast_next_month.csv` |
| `ml/push_to_dp.py` | `--month` ปริยาย = เดือนถัดไป · **และปิดกับดัก `--company` ด้วย** (ดูข้างล่าง) |

**`prEmptyWhy()` — ข้อความตอนตารางว่างต้องบอกความจริง**
แยกให้ออก 3 กรณี: บริษัทนี้ไม่มีค่าพยากรณ์เลย (พร้อมบอกว่าบริษัทไหนมี) · มีแต่ไม่ผ่านเกณฑ์ความมั่นใจ · ของพอใช้จริง
**ห้ามกลับไปเขียนข้อความเดียวคลุมทุกกรณี** — เจ้าของเปิดค้างที่บริษัท Claire แล้วสรุปว่า AI ใช้ไม่ได้ ทั้งที่ค่าพยากรณ์อยู่ที่ SLC

**กับดัก `--company` ปิดแล้ว**: `push_to_dp.py` อ่านคอลัมน์ `company` จาก CSV เป็นหลัก
ถ้า `--company` ที่สั่งมาขัดกับข้อมูลในไฟล์ → **หยุดทันที ไม่เดาให้** (เดิมปริยายเป็น `SLC` เงียบๆ
ซึ่งถ้าลืมใส่ตอนรันของ Lumie จะล้าง `fc_*` ของ SLC ทิ้งทั้งหมดด้วย `replace:true`)

### 🧠 ผล backtest ขึ้นเอง ไม่ต้องรอใครนำเข้า
เดิมแท็บ "ความแม่นของ AI" ขึ้นว่า *"ยังไม่มีผล backtest — ไปหน้า KPI แล้วลากไฟล์ metrics.json มาวาง"*
ทั้งที่ไฟล์อยู่ในเครื่องเจ้าของมาตลอด · **ฟีเจอร์ที่ต้องทำท่าพิเศษก่อนถึงจะเห็น = ฟีเจอร์ที่ไม่มีใครได้ใช้**
- ฝังผลรอบล่าสุดไว้ที่ **`public/data/metrics.json`** (จาก `ml/metrics.json` 19 ก.ย. 2569 · 2 KB)
- `fillBundledMetrics()` ใช้ตัวฝัง **เฉพาะตอนที่ D1 ยังไม่มีของสด** — ของที่นำเข้าผ่านหน้า KPI ชนะเสมอ
- `btSource()` ติดป้ายบอกที่มาทุกครั้ง (**ห้ามเอาป้ายออก** — ทำเนียนว่าเป็นข้อมูลสดคือโกหกผู้ใช้)
- เพิ่มปุ่มนำเข้า `metrics.json` รอบใหม่ **จากหน้านี้ได้เลย** ไม่ต้องย้อนไปหน้า KPI
- **ถ้ารันโมเดลรอบใหม่ ควรอัปเดตไฟล์ฝังด้วย** ไม่งั้นเครื่องที่ยังไม่เคยนำเข้าจะเห็นผลเก่าค้าง

### 📊 กราฟแท่ง "ของที่มีพอใช้กี่เดือน" กดได้แล้ว
เจ้าของ: *"ตัว Bar ให้สามารถกดได้ว่า แต่ละแท่งคือ SKU อะไรบ้าง โชว์มาเลย"*
`drawCover()` → `onClick` เปิด `showCovBin()` ใน drawer ตัวเดียวกับทั้งระบบ · เรียงตามมูลค่าของที่ค้างอยู่ · คลิกแถวเข้าไปดูรายตัวต่อได้
· มี **ป้าย `.covchip` ใต้กราฟ** ด้วย เพราะกดแท่งบนมือถือยาก
**กราฟที่บอกว่ามีปัญหากี่ตัวแต่ไม่บอกว่าตัวไหน = ดูแล้วทำอะไรต่อไม่ได้** — กราฟใหม่ทุกอันควรกดต่อได้

### 🎯 บล็อก ④ ใหม่: ROP ที่ AI คิดให้ + ผลทดสอบย้อนหลัง
> **ROP = Reorder Point (จุดสั่งซื้อ) ไม่ใช่ Return on Purchase** — เจ้าของเรียกผิดมา 2 รอบแล้ว
> คู่มือในแอปเขียนกำกับไว้ที่การ์ด "คำศัพท์" และตอนนี้เขียนไว้ในหัวบล็อกนี้ด้วย

**ไม่มีสูตรใหม่ในไฟล์นี้แม้แต่บรรทัดเดียว** — ทั้ง 3 วิธีเรียก `evaluate()` ตัวเดิม ส่ง config คนละชุด (`ROP_METHODS`)

| วิธี | safety มาจาก |
|---|---|
| กฎเดิมของ dp | `safetyMethod:'days'` — เผื่อ 30 วันตายตัว (ที่ใช้อยู่จริงตอนนี้) |
| สถิติ (95%) | `safetyMethod:'stat'` — z × σ × √LT |
| AI | `useForecast` + `useForecastSafety` — ค่าพยากรณ์ + ตัวคูณ conformal |

**วิธี backtest** (`ropBacktest()`): ความต้องการระหว่างรอของ (DDLT) = ผลรวมยอดใช้ของเดือนที่ติดกัน `k` เดือน
โดย `k = round(LT / 30)` → ไล่หน้าต่างบนประวัติ 12 เดือน → **ROP สอบผ่านในหน้าต่างไหน = DDLT ≤ ROP**
→ ระดับบริการที่ทำได้จริง = หน้าต่างที่ผ่าน ÷ ทั้งหมด · คู่กับ **เงินที่ต้องจม = ROP × ต้นทุน**

**อ่านผลยังไงให้ถูก**: วิธีที่ดีกว่า = **ได้ % เท่ากันหรือมากกว่า โดยใช้เงินน้อยกว่า**
ไม่ใช่วิธีที่ % สูงสุด (จะให้ 100% ก็แค่สั่งตุนจนล้นคลัง) — เขียนไว้ในกล่อง "อ่านยังไง" แล้ว **ห้ามตัดทิ้ง**
**ข้อจำกัดที่ต้องประกาศเสมอ**: ข้อมูลเราเป็น**รายเดือน** ไม่ใช่รายวัน การแบ่งหน้าต่างจึงหยาบกว่าความจริง
→ ใช้ **เทียบวิธีกับวิธี** ได้ แต่ห้ามเอา % นี้ไปอ้างเป็นระดับบริการจริงของคลัง

### 📅 ตัวกรองปี 2 หน้า
| หน้า | state | พฤติกรรม |
|---|---|---|
| `#/clearance` | `CL.year` | **เลือกปีแล้วช่องช่วงวันถูกปิด** — สองเงื่อนไขนี้ตีกันเอง (เลือกปี 2570 แต่ช่วงวันยัง 180 วัน = ไม่เห็นอะไรเลยแล้วงง) |
| `#/expiry` | `XP.year` | ตัวเลือกสร้างจากปีที่มีจริงในข้อมูล + จำนวน lot ต่อปี · แสดงเป็น **พ.ศ.** |

### 🧊 ตาราง SKU: ตรึงคอลัมน์ซ้าย + แถบเลื่อนอยู่ในจอ
เจ้าของ: *"แถวทางขวามันยาวไป ทำเป็นตัวเลื่อนให้หน่อย"*
`.tbl-wrap` มี `overflow:auto` อยู่แล้ว **แต่แถบเลื่อนแนวนอนไปอยู่ใต้แถวที่ 100** คือต้องเลื่อนลงสุดหน้าก่อนถึงจะเจอ = เท่ากับไม่มี
- `#tblWrap{max-height:calc(100vh - 340px)}` → แถบเลื่อนติดอยู่ในจอเสมอ
- `freezeSkuCols()` ตรึงคอลัมน์ซ้ายถึงช่อง "SKU / ชื่อ" (6 คอลัมน์) — **วัด `offsetLeft` จากตารางจริงหลังวาดเสร็จ ไม่ fix ค่าไว้**
  เพราะช่องติ๊กมีเฉพาะ planner และคอลัมน์ `m-hide` ถูกซ่อนบนจอเล็ก ค่าคงที่จึงใช้ไม่ได้
- ปิดการตรึงเมื่อจอ < 900px (ตรึงแล้วเหลือที่ดูไม่พอ) · `border-collapse:separate` จำเป็นสำหรับ sticky ใน table

### 🔗 ให้คนหน้างานกรอกเองโดยไม่ต้องมีบัญชี
เจ้าของ: *"ทำเป็น link ใน gg form ก็ได้ แต่คนต้องมี gmail เนอะ หาวิธีให้ user กรอกหน่อย"*

**ทางที่ **ไม่** เลือก และเหตุผล**
- *Google Form*: จริงๆ ไม่ต้องมี Gmail ก็ตอบได้ (ถ้าไม่ตั้ง "จำกัดเฉพาะคนในองค์กร") แต่คำตอบไปอยู่ Google Sheets
  ไม่เข้ามาในหน้า "เสียงจากหน้างาน" ของ dp และตามกลับไปหา SKU ไม่ได้ = เสียที่มาที่ไป
- *หน้าเว็บสาธารณะไม่ต้องล็อกอิน*: ต้องเจาะ middleware ตรวจสิทธิ์ของทั้งระบบเพื่อฟีเจอร์เดียว
  = เปิดรูให้ endpoint ในอนาคตพลาดตามได้ · **ไม่คุ้ม**

**ทางที่เลือก: PIN ของ "หน้างาน" โดยเฉพาะ** (`src/pins.js` · role `viewer`)
ในทางปฏิบัติให้ผลเหมือนลิงก์สาธารณะ (ไม่ต้องสมัคร ไม่ต้องมีบัญชี ใครก็กรอกได้) แต่อยู่ในกรอบเดิมทั้งหมด
และเพิกถอนได้ด้วยการเปลี่ยนเลขบรรทัดเดียวแล้ว deploy
- กล่อง **"🔗 แชร์ให้คนหน้างานกรอกเอง"** ในหน้า `#/feedback` — **เห็นเฉพาะ planner**
- **PIN ไม่ได้ฝังใน `app.js`** (ไฟล์นั้นถูกส่งให้ทุกคนที่เปิดเว็บ) → ดึงผ่าน `GET /api/share-pin` ซึ่งเป็น planner-only + มี log
- ปุ่ม **🖨️ พิมพ์ใบแปะบอร์ด** — QR ตัวใหญ่ + PIN ตัวใหญ่ + เครดิตทีม เอาไปแปะที่คลัง/เคาน์เตอร์สาขาได้เลย
- **QR เป็นไฟล์นิ่ง `public/img/feedback-qr.svg`** สร้างไว้ล่วงหน้าและ **ทดสอบสแกนกลับได้จริงแล้ว** (decode ได้ URL ตรงเป๊ะ)
  → **ถ้าเปลี่ยน URL ของเว็บ ต้องสร้าง QR ใหม่** ไม่งั้นมันจะพาไปที่เดิมอย่างเงียบๆ
  สร้างใหม่ด้วย: `python -c "import qrcode; ..."` (ดูวิธีในหัวข้อนี้ของ session log) แล้ววาดเป็น path เดียว

### 🧪 เทสต์รอบนี้
```
npx wrangler dev --local --port 8805
python scripts/seed_propose_fixtures.py             # ← ใหม่: สร้างข้อมูลตั้งต้นของเทสต์ propose
python scripts/e2e_fixes_0919.py 8805               # 55 ข้อ (ใหม่ · รันซ้ำได้ · ไม่รบกวนเทสต์อื่น)
python scripts/e2e_stats_clearance.py 8805          # 37 ข้อ
python scripts/e2e_kpi.py 8805                      # 37 ข้อ
python scripts/e2e_promo.py 8805                    # 29 ข้อ
python scripts/e2e_propose.py http://127.0.0.1:8805 # 27 ข้อ
node scripts/e2e_phase2.mjs http://127.0.0.1:8805   # 27 ข้อ — ท้ายสุดเสมอ
```
**รวม 212 ข้อ ผ่านหมด**

**`scripts/seed_propose_fixtures.py` — ของใหม่ที่ควรมีตั้งนานแล้ว**
`e2e_propose.py` พึ่งข้อมูลตั้งต้นชุดหนึ่งที่เคยใส่ไว้ด้วยมือ **แล้วไม่มีใครเก็บวิธีสร้างไว้เลย**
พอ `e2e_phase2.mjs` ยิง import แบบ `replace:true` ข้อมูลชุดนั้นก็หายถาวร แล้วเทสต์ล้มโดยไม่ใช่ความผิดของโค้ด
(เสียเวลาไล่หาสาเหตุมาหลายรอบ) · ตอนนี้สร้างกลับมาได้ในคำสั่งเดียว พร้อมตารางอธิบายว่าแต่ละตัวมีไว้พิสูจน์อะไร
**กฎใหม่: เทสต์ที่ต้องมีข้อมูลตั้งต้น ต้องมีสคริปต์สร้างข้อมูลนั้นอยู่ในโปรเจกต์เสมอ**

**กฎใหม่อีกข้อ: เทสต์ต้องไม่ทำลายข้อมูลของเทสต์อื่น** — `e2e_fixes_0919.py` เลือกเฉพาะ SKU ที่ยังไม่มีค่าพยากรณ์
ใช้ `replace:false` และล้างคืนตอนจบ · ทำแบบนี้กับเทสต์ใหม่ทุกตัว (`e2e_phase2.mjs` เป็นตัวอย่างที่**ไม่ควร**เอาอย่าง)

### ไฟล์ที่แก้รอบนี้
`public/js/app.js` · `public/css/app.css` · `public/sw.js` (dp-v25) · `src/index.js` · `src/pins.js`
· **ใหม่**: `public/data/metrics.json` · `public/img/feedback-qr.svg` · `scripts/e2e_fixes_0919.py` · `scripts/seed_propose_fixtures.py`
· นอกโปรเจกต์: `ml/push_to_dp.py`
· `APP_BUILD = 2026-09-19f` · **ไม่มี migration ใหม่ ไม่ต้อง backup** — `npx wrangler deploy` อย่างเดียวพอ


---

## 🔁 รอบเย็น 19 ก.ย. 2569 — กดเรียงได้ทุกตาราง · ใส่ไลฟ์ LUMIÉ ให้เอง · แก้ backtest ที่ไม่ขึ้นจริง

### 🚨 บทเรียนใหญ่ที่สุดของรอบนี้: "เทสต์ผ่าน" ไม่ได้แปลว่า "ฟีเจอร์ทำงาน"

รอบบ่ายเขียนตัวสำรองผล backtest (`public/data/metrics.json`) แล้วเทสต์ผ่าน **แต่เจ้าของยังเห็น
"ยังไม่มีผล backtest" บนเว็บจริง** — สาเหตุคือเทสต์ผ่าน**ด้วยเหตุผลผิด**:
ฐานข้อมูล local มี `settings.fcMetrics` ค้างอยู่จากเทสต์ตัวอื่น (`e2e_stats_clearance` นำเข้าไว้)
โค้ดจึงเดินเส้นทาง "ของสด" ตลอด **ตัวสำรองไม่เคยถูกเรียกแม้แต่ครั้งเดียว**

**กฎใหม่ที่ต้องทำทุกครั้ง**: เทสต์ fallback / ทางสำรอง ต้อง **บังคับให้ทางหลักใช้ไม่ได้** ก่อนเสมอ
อย่าพึ่งว่าฐานข้อมูลว่าง · ใน `e2e_sort_seed_0919.py` ใช้ `page.route()` ดักคำตอบของ `/api/kpi`
แล้วตัด `fcMetrics` ทิ้ง — บังคับเข้าเส้นทางสำรองได้ 100% ไม่ว่าจะรันตามหลังเทสต์ไหน

### บั๊กจริง 2 ตัวที่เจอเพราะเทสต์ที่แก้ให้ถูกแล้ว

**① ตัวสำรองผูกชะตากับ `/api/kpi`**
```js
async function loadKpi() {
  KP.data = await api('/api/kpi?days=180');   // ← ถ้าบรรทัดนี้ throw…
  await fillBundledMetrics();                 // ← บรรทัดนี้ไม่มีวันได้ทำงาน
}
```
`/api/kpi` ล้มเมื่อไร (เน็ตสะดุด · D1 ชนโควตา · 500) ตัวสำรองที่เป็น**ไฟล์นิ่งซึ่งไม่เกี่ยวกับฐานข้อมูลเลย**
ก็ถูกลากล้มไปด้วย → **กฎ: ของสำรองต้องโหลดได้เองโดยไม่สน endpoint ไหนทั้งสิ้น**
ตอนนี้ `renderStats()` เรียก `fillBundledMetrics()` **ก่อน** แล้วค่อย `try { loadKpi() }`
และถ้า `/api/kpi` ล้มจะขึ้นแถบเหลืองบอกผู้ใช้ตรงๆ (พร้อมบอกว่ากราฟอื่นยังเชื่อถือได้ เพราะคำนวณฝั่งเบราว์เซอร์)

**② `fillBundledMetrics()` ทำให้ `loadKpi()` ไม่ยิง API อีกเลย**
`loadKpi()` เช็ค `if (KP.data && !force) return;` แต่ `fillBundledMetrics()` **สร้าง `KP.data` ขึ้นมาเองได้**
(ยัดผลสำรองลงไป) → พอเข้าหน้า stats ก่อน แล้วค่อยไปหน้า KPI **หน้า KPI จะว่างตลอดกาลโดยไม่มี error**
แก้ด้วยการแยกธง `KP.loaded` ออกจาก `KP.data` · **อย่าใช้ "มีข้อมูลไหม" แทน "โหลดหรือยัง" เด็ดขาด**

**อีกจุดที่ต้องระวังตลอด**: `wrangler.toml` ตั้ง `not_found_handling = "single-page-application"`
ไฟล์ที่ไม่มีจริงจะได้ **`index.html` กลับมาพร้อมสถานะ 200** → `r.ok` เป็น true แล้ว `r.json()` ระเบิดเงียบๆ
ทุกที่ที่ `fetch()` ไฟล์นิ่ง **ต้องเช็ค `content-type` ด้วย ไม่ใช่แค่ `r.ok`**

### 🔃 กดเรียงได้ — ของที่ "มีอยู่แล้วแต่ไม่มีใครรู้"
เจ้าของขอ "ตาราง SKU กด Sorting ได้หน่อย" · ทดสอบแล้ว **มันเรียงได้มาตั้งนานแล้ว**
ปัญหาคือ**ไม่มีอะไรบอกว่ากดได้** — ลูกศรขึ้นเฉพาะคอลัมน์ที่กำลังเรียงอยู่คอลัมน์เดียว
> **ฟีเจอร์ที่มองไม่เห็น = ฟีเจอร์ที่ไม่มี** · ถ้าผู้ใช้ขอสิ่งที่ระบบทำได้อยู่แล้ว
> **อย่าเถียงว่ามีแล้ว — ให้ถือว่าเป็นบั๊กของการสื่อสาร แล้วไปแก้ที่การมองเห็น**

ตัวช่วยกลาง **`sortTh()` + `bindSortTh()`** (ใกล้ๆ `// ---------- shared pieces ----------`) ใช้ร่วมกัน 3 หน้า:
| หน้า | state | ค่าเริ่มต้น |
|---|---|---|
| รายการ SKU | `S.sort` | สถานะ (สีแดงก่อน) |
| เสนอซื้อ (AI) | `PR.sort` / `PR.dir` + `PR_COLS` | ความเร่งด่วน · มีปุ่ม **↺ เรียงแบบแนะนำ** กลับค่าเดิม (แทน dropdown เดิมที่ถูกถอดออก) |
| ระบายของใกล้หมดอายุ | `CL.sort` / `CL.dir` + `CL_COLS` | มูลค่าเสี่ยงมากไปน้อย |

ทุกหัวคอลัมน์ที่เรียงได้ต้องมีลูกศร `⇅` จางๆ เสมอ (CSS `th.sortable .sort-ind`) — **ห้ามเอาออก**
· ช่องติ๊ก (`.selcol`) ต้อง**ไม่** เป็น `.sortable` (เดิมผูก `$$('th')` ทั้งหมด กดแล้วเรียงด้วยคีย์ `undefined`)

### 🎁 ใส่ไลฟ์ LUMIÉ ให้เอง
เจ้าของ: *"tab โปรพิเศษ ฉันต้องกดเองใช่ไหม ใส่ไอ Lumie Live ให้หน่อยสิ"*
- **`POST /api/promo/seed`** (planner) สร้างแคมเปญ + 11 รายการในคำขอเดียว · หน้าเว็บเรียกให้เอง
  เมื่อ **ยังไม่มีแคมเปญใดๆ เลย** และผู้ใช้เป็น planner
- **กันซ้ำ 2 ชั้น**: ธง `settings.promoSeeded` + เช็คว่ามีแคมเปญอยู่แล้วหรือยัง
  → เปิดหน้าซ้ำ / เปิดพร้อมกันหลายเครื่อง / **ลบทิ้งแล้วเปิดใหม่** ก็ไม่มีวันได้ของซ้ำหรือของที่ลบไปแล้วกลับมา
- ปุ่ม `#pmSeed` ยังอยู่เป็นทางสำรองกรณีสร้างอัตโนมัติไม่สำเร็จ
- ⚠️ ตาราง `promo_items` **ไม่มีคอลัมน์ `created_at`/`updated_at`** (ต่างจาก `promo_campaigns`) — เคยเขียน INSERT ผิดมาแล้ว

### 📉 กราฟหางยาว (Pareto) — "อ่านค่าไงอ่ะ งง"
กราฟสะสมคนทั่วไปอ่านไม่ออกโดยธรรมชาติ · แก้ 2 อย่าง
1. **เส้นนำสายตาบนกราฟ** ที่ 20% (แดง) และ 50% (เหลือง) วาดด้วย Chart.js plugin สั้นๆ ชื่อ `paretoGuides`
   (inline ในฟังก์ชัน ไม่ต้องลงไลบรารีเพิ่ม) พร้อมป้าย "SKU 20% → มูลค่า NN%" ติดบนจุด
2. **กล่อง `.howto.mini` ติดใต้กราฟโดยตรง** อธิบายวิธีอ่านทีละขั้น + อ่านค่าให้เลยที่ 10/20/50%
   **ตัวเลขในกล่องกับเส้นบนกราฟมาจาก `at()` ตัวเดียวกัน ห้ามคำนวณแยก**
กราฟขวา (เดือนที่พอใช้) ก็เพิ่มกล่อง mini บอกว่า "ซ้าย = ใกล้ขาด · ขวา = จมเงินนาน · กดที่แท่งได้"

### 🧪 เทสต์ (246 ข้อ ผ่านหมด)
```
npx wrangler dev --local --port 8807
python scripts/seed_propose_fixtures.py
python scripts/e2e_sort_seed_0919.py 8807            # 34 ข้อ (ใหม่)
python scripts/e2e_fixes_0919.py 8807                # 55
python scripts/e2e_stats_clearance.py 8807           # 37
python scripts/e2e_kpi.py 8807                       # 37
python scripts/e2e_promo.py 8807                     # 29
python scripts/e2e_propose.py http://127.0.0.1:8807  # 27
node scripts/e2e_phase2.mjs http://127.0.0.1:8807    # 27 — ท้ายสุดเสมอ
```

**⚠️ กับดักที่ทำพังเองในรอบนี้ (แก้แล้ว แต่ให้จำไว้)**
`seed_propose_fixtures.py` รอบแรกเขียนทับ `usage_json`/`soh` ของ **`IN000009999` = Wegovy ปากกาลดน้ำหนัก**
ซึ่งเป็นข้อมูลตั้งต้นของ `e2e_stats_clearance.py` (เคส "ของนิ่งสนิท 40 ชิ้น × ฿8,900") → เทสต์นั้นล้มทันที 5 ข้อ
**นี่คือกฎ "เทสต์ต้องไม่ทำลายข้อมูลของเทสต์อื่น" ที่เพิ่งเขียนไว้เมื่อรอบบ่าย แล้วละเมิดเองในรอบเย็น**
ตอนนี้ไฟล์แยกเป็น `FIX` (ตั้งได้ทุกคอลัมน์) กับ `FC_ONLY` (ตั้งได้เฉพาะ `fc_*` — 3 รหัสที่ใช้ร่วมกับเทสต์อื่น)
**ก่อนเขียนสคริปต์ seed ใดๆ ให้ `grep` รหัสนั้นในโฟลเดอร์ `scripts/` ก่อนเสมอ**

### ไฟล์ที่แก้รอบนี้
`public/js/app.js` · `public/css/app.css` · `public/sw.js` (dp-v26) · `src/index.js`
· `scripts/seed_propose_fixtures.py` · `scripts/e2e_promo.py` · **ใหม่** `scripts/e2e_sort_seed_0919.py`
· `APP_BUILD = 2026-09-19g` · **ไม่มี migration ใหม่** — `npx wrangler deploy` อย่างเดียวพอ


---

## 📊 "ของจริง vs ที่ทาย" — รายเดือน และ รายสินค้า (19 ก.ย. 2569 รอบดึก)

เจ้าของถามตรงๆ: *"มีที่บอก Actual vs AI ไหม เช่น Actual เดือน 7 คือ 70 ai ได้ 68 ค่าเฉลี่ยเดิม 60
ไรแบบนี้ ให้เห็นภาพเลย ทำเป็นแบบ by month และ by sku โดยให้พิมพ์เลือก sku ได้ด้วย"*

**คำถามนี้ถูกมาก** — กราฟ "ความแม่น 74%" บอกแค่ผลลัพธ์ ไม่ได้บอกว่าเกิดอะไรขึ้น
เห็น 74% แล้วทำอะไรต่อไม่ได้ · ต้องเห็นว่า**ทายไว้เท่าไร ใช้จริงเท่าไร พลาดทางไหน** ถึงจะคุยกับทีมรู้เรื่อง

### ตัวเลขดิบมีอยู่แล้วมาตลอด แค่ไม่เคยถูกส่งออกมา
`ml/bt_final.pkl` (ผลของ `run_backtest.py`) มี **8,673 แถว × 56 คอลัมน์** — รวมคอลัมน์ที่ต้องการครบ:

| คอลัมน์ | คืออะไร |
|---|---|
| `y` | **ของจริงที่ใช้เดือนนั้น** (actual) |
| `p50` | ค่าที่โมเดลทาย — **ตัวที่ dp ใช้จริง** |
| `naive` | เดาว่าเดือนหน้า = เดือนนี้ |
| `avg12` | เฉลี่ย 12 เดือน (สูตรเดิมของ dp) |
| `ma3_b` | เฉลี่ย 3 เดือน |

**`ml/export_backtest_detail.py`** (ใหม่) อ่าน pkl → เขียน **`dp/public/data/backtest_detail.json`**
· 1,239 SKU × 7 เดือน · **216 KB** (gzip 53 KB) · **ไม่แตะ D1 เลย** — ถ้ายัด 8,673 แถวลงฐานข้อมูลจะชนโควตาอ่านทันที
· **ไม่ใส่ชื่อสินค้าลงไฟล์โดยตั้งใจ** — หน้าเว็บมี `S.items` อยู่แล้ว จับคู่ด้วยรหัสเอง ไฟล์เล็กลงและชื่อไม่มีวันไม่ตรงกับหน้าอื่น

### บล็อก ① แบ่งเป็น 3 แท็บแล้ว (`BT` state)
| แท็บ | อะไร |
|---|---|
| **ความแม่น %** | กราฟเดิม (ไม่แตะ) |
| **ของจริง vs ที่ทาย** | แท่งเทา = ยอดใช้จริงทั้งบริษัท · เส้นฟ้า = AI ทาย · เส้นส้ม = สูตรเดิม + ตารางรายเดือนพร้อมคอลัมน์ "ต่างจากของจริง" |
| **รายสินค้า** | ช่องพิมพ์ค้นหา (`<input list>` + datalist 1,239 ตัว) → การ์ดสรุป + กราฟ 4 เส้น + ตารางรายเดือน |

### ⚠️ กฎเหล็ก 2 ข้อของหน้านี้
**① ห้ามคำนวณความแม่นด้วยสูตรอื่น** — ใช้ WAPE (`1 − Σ|จริง−ทาย| ÷ Σจริง`) ตัวเดียวกับ `metrics.json`
ตรวจแล้วได้เลขตรงกันทุกเดือน (71.8 / 73.5 / 80.0 / 88.0 / 83.1 / 81.0 / 74.2) — **มีเทสต์คุมไว้**
ถ้าใช้คนละสูตร จอเดียวกันจะมีตัวเลขขัดกันเอง แล้วไม่มีใครเชื่ออะไรได้อีกเลย

**② ต้องเตือนเรื่อง "ยอดรวมตรงแต่รายตัวผิด" เสมอ** — คอลัมน์ "ต่างจากของจริง" เทียบ**ยอดรวม**
ซึ่ง**ความผิดพลาดหักล้างกันเองได้**: ทาย A เกิน 100 ทาย B ขาด 100 → ยอดรวมตรงเป๊ะ ทั้งที่ผิดทั้งคู่
ตัวอย่างจริงจากข้อมูลชุดนี้: เดือน 2026-06 ยอดรวมต่างกันแค่ **−0.2%** แต่ความแม่นรายตัวอยู่ที่ **81%**
→ ข้อความสรุปในกล่อง "อ่านยังไง": **ยอดรวมตรง = วางแผนเงินได้ · รายตัวแม่น = สั่งของได้ ·
ยอดรวมตรงแต่รายตัวไม่แม่น = ซื้อของครบแต่ซื้อผิดตัว** — **ห้ามตัดข้อความนี้ออก**

### 🐛 บั๊กที่เจอระหว่างทำ: Chart.js กับ canvas ที่ถูกถอดจาก DOM
`Cannot read properties of null (reading 'ownerDocument')` โผล่ตอนพิมพ์เปลี่ยน SKU
**สาเหตุ**: เขียนทับ `box.innerHTML` **ก่อน** ทำลายกราฟเดิม → canvas หลุดจาก DOM ทั้งที่ Chart.js ยังจับอยู่
→ MutationObserver ของมันยิง `_resize` แล้วพัง
**กฎ: ทำลายกราฟก่อนเขียนทับ innerHTML เสมอ** — ใช้ `killChart(name)` ที่ครอบ try/catch ไว้
(ฟังก์ชัน `renderBtSku` ถูกเรียกตรงจากช่องค้นหาด้วย ไม่ผ่าน `renderBtBlock` จึงต้องเคลียร์เองทั้ง 2 ที่)
· และ `renderBtBlock` เป็น async จึงมีตัวนับ `BT.seq` ทิ้งผลของรอบที่ล้าสมัย (สลับแท็บระหว่างรอโหลดไฟล์)

### 🧪 เทสต์ — และการเก็บกวาดครั้งใหญ่
```
npx wrangler dev --local --port 8807
python scripts/seed_propose_fixtures.py
python scripts/e2e_actual_vs_ai.py 8807               # 30 ข้อ (ใหม่)
python scripts/e2e_sort_seed_0919.py 8807             # 34
python scripts/e2e_fixes_0919.py 8807                 # 55
python scripts/e2e_stats_clearance.py 8807            # 37
python scripts/e2e_kpi.py 8807                        # 37
python scripts/e2e_promo.py 8807                      # 29
python scripts/e2e_propose.py http://127.0.0.1:8807   # 27
node scripts/e2e_phase2.mjs http://127.0.0.1:8807     # 27 — ท้ายสุดเสมอ
```
**รวม 276 ข้อ ผ่านหมด**

`e2e_actual_vs_ai.py` ไม่ได้เช็คแค่ว่า "มีตาราง" — มัน**เทียบเลขบนจอกับไฟล์ต้นทางทีละช่อง**
ทั้งรายเดือนและรายสินค้า และเทียบคอลัมน์ความแม่นกับ `metrics.json` ด้วย

**เทสต์ 2 ตัวถูกทำให้กู้สถานะเองได้แล้ว** (เลิกต้องสั่ง DELETE ด้วยมือก่อนรันทุกครั้ง)
- `e2e_promo.py` — ลบแคมเปญเก่าทั้งหมด + ยกเลิกคิว PR ที่ค้าง ตอนเริ่ม
- `e2e_fixes_0919.py` — จำค่า `fc_*` เดิมของ SKU ที่หยิบมาใช้ แล้วคืนตอนจบ
  (เดิมถ้ารอบไหนถูกขัดจังหวะ รอบถัดไปจะหา SKU ว่างไม่เจอแล้วตกทันที)
**กฎ: เทสต์ต้องกู้สถานะเองได้ ไม่ใช่รอให้คนมาล้างให้** — `e2e_phase2.mjs` ยังเป็นข้อยกเว้นที่ต้องรันท้ายสุด

### ไฟล์ที่แก้รอบนี้
`public/js/app.js` · `public/sw.js` (dp-v27) · **ใหม่** `public/data/backtest_detail.json`
· `scripts/e2e_actual_vs_ai.py` · `scripts/e2e_promo.py` · `scripts/e2e_fixes_0919.py`
· นอกโปรเจกต์: **ใหม่** `ml/export_backtest_detail.py`
· `APP_BUILD = 2026-09-19h` · **ไม่มี migration** — `npx wrangler deploy` อย่างเดียวพอ

**รันโมเดลรอบใหม่แล้วต้องทำอะไรบ้าง** (ทั้ง 2 ไฟล์ ไม่ใช่แค่ metrics.json)
```
cd ...\Demand_Planning_Dashbaord\ml
python run_all.py
python export_backtest_detail.py
copy metrics.json ..\demand-planning-dashboard\dp\public\data\metrics.json
cd ..\demand-planning-dashboard\dp
npx wrangler deploy
```


---

## 🔗 ผูกวัสดุจาก BOM ให้อัตโนมัติ + 🔬 การ์ดโมเดล AI (19 ก.ย. 2569 รอบดึก 2)

### ⚖️ เจ้าของสั่ง "auto ผูกเลย" แต่ทำเป็น "เสนอแล้วให้กดยืนยัน" — เหตุผลอยู่ในข้อมูล ไม่ใช่ความดื้อ
เจ้าของ: *"ตรงผูกวัสดุ ให้ auto ผูก SKU ที่ใช้เลย ดูจาก BOM นั่นแหละ"*

ตรวจ BOM จริง 1,708 เมนูก่อนลงมือ แล้วพบว่า**ผูกให้เองเงียบๆ ไม่ได้**:
| ค้นด้วยคำ | เจอกี่เมนู | แปลว่าอะไร |
|---|---|---|
| `Ultraformer` · `Unnie` · `LUMIÉJAROL` · `Lip Fit` | **0 ทั้งสี่** | BOM ชุดนี้เป็นเมนูฝั่ง **SLC (Revones)** — เมนู Lumie หลายตัวไม่มีสูตรวัสดุเลย |
| `Botox` | **73** | ใช้วัสดุคนละตัว (Nabota / Dysport / Hutox …) — เดาแทนคนไม่ได้ |
| `Filler` 58 · `White` 73 · `Glow` 26 | เยอะ | เหมือนกัน |

ถ้าผูกให้เองเงียบๆ ตัวเลข "ของที่ต้องเตรียม" จะผิดโดยไม่มีใครรู้ **แล้วไปโผล่เป็นใบสั่งซื้อจริง**
→ จึงทำเป็น: จับคู่ให้ + เรียงตามคะแนน + โชว์ว่าจะผูกอะไรบ้าง + **ติ๊กมาให้เฉพาะตัวที่คะแนน ≥ 60%** + คนกดยืนยันทีเดียว
(ตรงกับกฎที่เขียนไว้เองตั้งแต่รอบแรก: *"เสนอคู่ที่เดาได้ แล้วให้คนกดยืนยัน อย่าผูกให้เองเงียบ ๆ"*)

### ไฟล์ BOM ย่อ
`scripts/export_bom_index.py` อ่าน `BOM_COGS/public/margin_data.json` (**17 MB**) → เขียน
`public/data/bom_index.json` (**346 KB · gzip 20 KB**) เหลือแค่ `{ชื่อเมนู, กลุ่ม, {รหัสวัสดุ: จำนวนต่อครั้ง}}`
· **ไฟล์นิ่ง ไม่แตะ D1** · รันใหม่เมื่อ BOM_COGS อัปเดต แล้ว deploy

### ตัวจับคู่ (`bomScore` / `bomMatches`)
คะแนน = `ครอบคลุมคำในชื่อโปร × 0.7 + ไม่มีคำเกินในชื่อเมนู × 0.3 + โบนัสถ้าชื่อตรงเป๊ะ`
**⚠️ ต้องแปลงคำไทย↔อังกฤษก่อนเทียบ (`BOM_SYN`)** — เจอจริงตอนทดสอบว่า "Botox เกาหลี 10 Units"
ไปเข้าคู่กับ **Botox Dysport** (38%) แทนที่จะเป็น **Botox Korea** ซึ่งใช้วัสดุคนละตัว
พอใส่ `เกาหลี → korea` แล้ว Botox Korea ขึ้นเป็น **67%** และจับคู่กับสินค้า Lumie ได้ถูกตัว
**เติมคู่คำใหม่ได้ แต่ห้ามใส่คู่ที่ความหมายไม่ตรงกันจริง** เพราะมันจะดันของผิดขึ้นอันดับ 1 แล้วถูกติ๊กมาให้อัตโนมัติ

รหัสวัสดุใน BOM เป็นแบบ `inv_id` (default_code ของ Odoo) → จับคู่กับสินค้าของบริษัทนั้นทั้ง `inv_id` และ `code`
· **วัสดุที่ไม่มีในบริษัทนั้นต้องขึ้นว่า "ไม่มีรหัสนี้ใน <บริษัท>" ให้เห็นชัด** ไม่ใช่ข้ามเงียบๆ
· เมนูที่วัสดุบางตัวจับคู่ได้บางตัวไม่ได้ **ยังผูกตัวที่จับคู่ได้** (ดีกว่าไม่ผูกอะไรเลย)
· ทุกการผูกบันทึก `note = "ผูกอัตโนมัติจาก BOM: <ชื่อเมนู>"` ไว้เสมอ (กฎที่มาที่ไป)

### ตาราง "ของที่ต้องเตรียม" เพิ่ม 2 คอลัมน์
| คอลัมน์ | มาจากไหน |
|---|---|
| **พอไหม** (`pmVerdict`) | 3 สถานะ: `ไม่พอ` (พร้อม % ที่มีเทียบกับที่ต้องใช้) · **`พอ ถ้า PO มาทัน`** (ของในมือไม่ถึง แต่นับ PO ค้างแล้วถึง) · `พอ` |
| **AI แนะนำให้สั่ง** (`n.order`) | ของที่ขาด **ปัดขึ้นตาม MOQ/ทวีคูณของผู้ขาย** ด้วย `orderRound()` + มูลค่าเป็นบาท |

**`orderRound(it, qty)` เป็นตัวช่วยกลางตัวใหม่** — เดิมโค้ดปัด MOQ/ทวีคูณเขียนซ้ำอยู่ในเครื่องคิดดีลของหน้าผู้ขาย
รวมมาไว้ที่เดียวแล้ว ทุกหน้าจึงปัดเหมือนกัน · **นี่ไม่ใช่ "สูตรความต้องการ"** (อันนั้นอยู่ใน `calc.js` ที่เดียวตามกฎข้อ 1)
แต่เป็นการปัดเลขตอนสั่งของ · จำนวนที่ส่งเข้าคิว PR ใช้ `n.order` ตัวเดียวกับที่โชว์บนจอ
และถ้าปัดขึ้น เหตุผลในคิวจะบอกว่า *"ปัดขึ้นเป็น N ตามขั้นต่ำ/ทวีคูณของผู้ขาย"*

### 🔬 การ์ด "โมเดล AI ทำงานยังไง" (`#gml` ในหน้าคู่มือ)
เจ้าของ: *"ขอ Tab นึงที่บอกว่าเราใช้ ML อะไร, การ Validate, Accuracy, Error, data ที่เอามา train, ตัวแปร"*

5 หัวข้อ: ① ใช้โมเดลอะไร ② validate ยังไง ③ เทรนด้วยข้อมูลอะไร ④ ตัวแปร 34 ตัว ⑤ ข้อควรระวัง
**ข้อเท็จจริงทุกข้ออ่านมาจากซอร์สจริงในโฟลเดอร์ `ml` ไม่ได้เขียนจากความจำ**:
`model.py` (engine + ensemble + log-ratio target) · `panel.py` (`FEATS` 34 ตัว) · `run_backtest.py` (walk-forward 7 รอบ)
· `ablation.json` (ตัดตัวแปรแล้วต่างกันไม่ถึง 0.6 จุด) · `ml/SKILL.md` (ลำดับข้อมูลที่ควรหาเพิ่ม)

**การ์ดตัวเลข (`mlCardStats`) ดึงค่าจริงจากผล backtest ที่อยู่ในระบบ ไม่ได้พิมพ์ค่าตายตัว**
ถ้ายังไม่มีผลจะขึ้นข้อความชวนไปเปิดแท็บความแม่นก่อน — **ห้ามใส่ตัวเลขนิ่งๆ ลงไปแทน**
(เลขจะเก่าแล้วไม่มีใครรู้ · มีเทสต์เทียบกับ `metrics.json` คุมไว้)
`viewGuide` เป็นฟังก์ชัน sync จึงเติมการ์ดนี้ทีหลังแบบ async ลงใน `#gmlStats`

**จุดที่ต้องพูดตรงๆ และอยู่ในการ์ดแล้ว**
- เครื่องเจ้าของลง lightgbm ไม่ได้ (AppLocker) → ใช้ scikit-learn ได้ **78.5%** แทน 78.8% · **อย่าไล่ให้ตัวเลขตรงกัน**
- **ตัวแปรเสริมทั้งหมดรวมกันให้ผลต่างไม่ถึง 0.6 จุด** — งานเกือบทั้งหมดมาจากประวัติการใช้ย้อนหลังล้วนๆ
  ทางที่คุ้มกว่าคือเพิ่ม**ความถี่**ของข้อมูล (รายวัน) ไม่ใช่เพิ่มจำนวนคอลัมน์
- โมเดลไม่เห็นสิ่งที่ยังไม่เคยเกิด (ของใหม่/โปรไลฟ์/สาขาใหม่) — นี่คือเหตุผลที่มีแท็บโปรพิเศษแยก

---

## 📉 ความแม่น "รายตัว" + MASE บนการ์ดโมเดล (19 ก.ย. 2569 รอบดึก 3) — `APP_BUILD 2026-09-19j` · `sw dp-v29`

### ที่มา: เจ้าของถามว่า "โมเดล 78% อยู่ในเกณฑ์ดีไหม"
ไปรื้อ `public/data/backtest_detail.json` รายตัวมาตอบ แล้วพบว่า**เลข 78.7% ตอบคำถามนั้นไม่ได้**:

| สิ่งที่พบ | ตัวเลข |
|---|---|
| SKU 10 ตัวแรกกินปริมาณ | **66%** (20 ตัวแรก 77% · 50 ตัวแรก 90%) |
| SKU ที่ไม่มีการใช้เลยตลอด 7 เดือน | **258 จาก 1,239 (21%)** |
| **ความแม่นรายตัว — มัธยฐาน** | **39.0%** |
| ควอไทล์ล่าง / บน | **−9.5% / 71.7%** |
| SKU ที่ความแม่นติดลบ (ทายแล้วแย่กว่าไม่ทาย) | **280 ตัว (29%)** |
| ชนะ "เดาเท่าเดือนก่อน" รายตัว | **72%** (ชนะ 709 · เสมอ 36 · แพ้ 236) |
| **MASE** | **0.927** → พลาดน้อยกว่าการเดาแค่ **7.3%** |

**สรุปที่ต้องไม่ลืม:** `78.7%` เป็นค่า**ถ่วงน้ำหนักปริมาณ** จึงเป็นความแม่นของ**ของขายดีไม่กี่ตัว**
ไม่ใช่ของทั้งคลัง · และการชนะ "เฉลี่ย 12 เดือน" **14.6 จุด** ส่วนใหญ่แปลว่า avg12 เป็นเส้นฐานที่แย่
ไม่ได้แปลว่าโมเดลเก่ง — **เส้นฐานที่ซื่อสัตย์คือ naive และ MASE คือตัวที่ตอบ**

### สิ่งที่เพิ่มบนการ์ด `#gml`
`btSkuStats(d)` + `btSkuAcc(s, k, M)` (อยู่ติดกับบล็อก `BT` ใน `app.js`) คิดสดจาก `backtest_detail.json`
→ `mlCardStats(sk)` รับพารามิเตอร์ใหม่ · `viewGuide` เรียก `loadBtDetail()` แล้วส่งเข้าไปตอนเติมแบบ async

- **การ์ดใหญ่ 3 ใบแถวที่สอง**: `MASE เทียบ "เดาเท่าเดือนก่อน"` · `ความแม่นรายตัว — มัธยฐาน` · `ชนะ naive กี่ SKU`
- **แถวการกระจายตัว**: แย่สุด 10% / ควอไทล์ล่าง / มัธยฐาน / ควอไทล์บน / ดีสุด 10% / ติดลบกี่ตัว / ไม่มีการใช้เลยกี่ตัว
- **กล่องเตือน 3 ข้อ** ว่าเลขถ่วงน้ำหนัก ≠ ความแม่นทุกตัว · MASE คือตัวตัดสินว่าคุ้มไหม · มูลค่าจริงวัดเป็น service level กับเงินจม (บล็อก ④ ROP)

🔑 **ใช้สูตรเดียวกับ `metrics.json` เป๊ะ** — `ความแม่น = 1 − Σ|จริง−ทาย| ÷ Σจริง` (WAPE)
ต่างกันแค่ขอบเขตการรวม (ทั้งคลังทีเดียว vs ทีละ SKU) · **ห้ามเปลี่ยนไปใช้ MAPE หรือเฉลี่ย % รายเดือน**
ไม่งั้นสองตัวเลขบนจอเดียวกันจะขัดกันเอง · SKU ที่ไม่มีการใช้เลย **ต้องตัดออกจากการนับ** (หารศูนย์) แต่ยังรายงานจำนวน

⚠️ **ยังคงห้ามพิมพ์ตัวเลขตายตัว** — บรรทัด "ความแม่น 78% ไม่ได้แปลว่า…" ในข้อ ⑤ ถูกถอดออกแล้ว
เปลี่ยนเป็นชี้ไปที่การ์ดมัธยฐานแทน · มีเทสต์ `'ความแม่น 78%' not in src` คุมไม่ให้กลับมา

⚠️ **`fmt()` ใช้ `minimumFractionDigits: 0`** → `39.0` ออกมาเป็น `"39"` ไม่ใช่ `"39.0"`
เทสต์ต้องเลียนแบบด้วย `jsfmt()` ไม่งั้นจะฟ้องผิดตัวทั้งที่หน้าเว็บถูก (เจอจริงรอบนี้)

### 🔧 `e2e_phase2.mjs` กู้สถานะเองได้แล้ว
ข้อ 5 ย้าย `IN0002` จาก TLH → Both → จบที่ EKW · **`import` ด้วย `replace: true` ไม่ย้าย `whs` ของแถวที่มีอยู่แล้วกลับ**
(`whs_guess` ใช้เฉพาะแถวใหม่) → รอบที่สองพัง 3 ข้อทั้งที่โค้ดถูก
เพิ่มบล็อกย้ายกลับตาม `want = {IN0001:'EKW', IN0002:'TLH', IN0003:'EKW'}` ก่อน import
**ตอนนี้รันติดกันสองรอบผ่าน 27/27 ทั้งคู่** — แต่ยัง**ต้องรันท้ายสุดเหมือนเดิม** เพราะมันเขียนทับ items ด้วย `replace: true`

### 🧪 เทสต์ (330 ข้อ ผ่านหมด)
```
npx wrangler dev --local --port 8807
python scripts/seed_propose_fixtures.py
python scripts/e2e_bom_modelcard.py 8807              # 53 ข้อ (เพิ่มมัธยฐาน + MASE)
python scripts/e2e_actual_vs_ai.py 8807               # 30
python scripts/e2e_sort_seed_0919.py 8807             # 34
python scripts/e2e_fixes_0919.py 8807                 # 55
python scripts/e2e_stats_clearance.py 8807            # 37
python scripts/e2e_kpi.py 8807                        # 37
python scripts/e2e_promo.py 8807                      # 29
python scripts/e2e_propose.py http://127.0.0.1:8807   # 27
node scripts/e2e_phase2.mjs http://127.0.0.1:8807     # 27 — ท้ายสุดเสมอ
```
`e2e_bom_modelcard.py` **ยืนยันข้อจำกัดของ BOM ซ้ำทุกครั้งที่รัน** (Ultraformer/Unnie/Jarol ต้องไม่มีในไฟล์ ·
Botox ต้องมีหลายสิบเมนู) — ถ้าวันหนึ่ง BOM_COGS เพิ่มเมนู Lumie เข้ามา เทสต์จะฟ้องให้รู้ว่าสมมติฐานเปลี่ยนแล้ว
· และเช็คว่า **เปิดกล่องเฉยๆ ต้องยังไม่มีอะไรถูกผูก** (กันการเผลอทำให้เป็น auto เงียบๆ ในอนาคต)

### ไฟล์ที่แก้รอบนี้
`public/js/app.js` · `public/css/app.css` · `public/sw.js` (dp-v28)
· **ใหม่**: `public/data/bom_index.json` · `scripts/export_bom_index.py` · `scripts/e2e_bom_modelcard.py`
· `APP_BUILD = 2026-09-19i` · **ไม่มี migration** — `npx wrangler deploy` อย่างเดียวพอ

---

## 🚨 D1 "rows written" เกิน 100,000/วัน กลับมาอีก — สร้างโหมด delta ใหม่ทั้ง 2 ฝั่ง (21 ก.ย. 2569)

**อาการ**: อีเมล Cloudflare *"D1 row write requests are temporarily blocked"* (Rows written · limit 100,000 · reset 07:00 น. ไทย)

**ต้นเหตุ (ตรวจจากโค้ด + ไฟล์ในเครื่องเจ้าของ)**
- `POST /api/import/lots` ทุกรอบ = `DELETE` ทั้งบริษัท (~12,600 ล็อต) แล้ว `INSERT` กลับทั้งหมด
- **D1 นับดัชนีทุกตัวเป็นอีก 1 แถว** — `sku_lots` มี PK + `idx_lots_code` + `idx_lots_pcode` + `idx_lots_exp`
  → ล็อตละ ~5 แถวตอนลบ + ~5 แถวตอนใส่ = **~120,000 แถวต่อการส่งครั้งเดียว** (เกินลิมิตทั้งวันในรอบเดียว)
- โหมด delta เคยมีแล้ว (15–17 ก.ย. — `logs\dp_push.json` ของบอทบันทึก 17 ก.ย. ว่าเขียนแค่ 186 ล็อต แทน 24,971)
  แต่ **หายไปทั้ง 2 ฝั่ง** ตอนไฟล์ถูกย้อนเวอร์ชัน: `Auto_Approve_Odoo\odoo\dp_sync.py` และ endpoint นี้ใน `src/index.js`
  (สเปกยังเหลืออยู่ในเทสต์ `Auto_Approve_Odoo\tests\test_mock.py` — ใช้สเปกนั้นสร้างใหม่ เทสต์ผ่านครบ)
- `vendor_docs` ก็ลบ+ใส่ทั้งชุดทุกวันเหมือนกัน (PK + ดัชนี 2 ตัว)
- ⚠️ ถ้าโควตาหมด**กลางทาง** — `sku_lots` ถูกลบไปแล้วแต่ใส่กลับไม่ครบ → แท็บวันหมดอายุเหลือครึ่งเดียวจนกว่าจะส่งรอบถัดไป

**แก้ฝั่ง dp (`src/index.js`)**
| endpoint | เพิ่ม |
|---|---|
| `POST /api/import/lots` | `mode: 'delta'` — ไม่ลบทั้งชุด · `rows` = เฉพาะล็อตใหม่/ค่าเปลี่ยน · `prune` = คีย์ล็อตที่หายไป · ต้องส่ง `base_fp` ตรงกับ `lotsMeta[company].fp` ไม่งั้น **409 need_full** · `adopt: true` = บอทอ่าน `GET /api/lots?days=all` แล้วคิด diff จากของจริงเอง (ไม่เช็ค fp) · `fp` เก็บตอน final · upsert มี `WHERE ค่าเปลี่ยนจริง` (ส่งซ้ำค่าเดิม = D1 ไม่นับ) · คำตอบมี `changed` (จาก `meta.changes`) และ **`pruned` เสมอ** — บอทใช้ตัดสินว่า dp รุ่นนี้รองรับ delta · **ห้ามเอา `pruned` ออก** |
| `POST /api/import/vendor-docs` | `mode: 'upsert'` — ไม่ลบ · `WHERE ค่าเปลี่ยนจริง` (ไม่นับ `updated_at`) · คำตอบมี `changed` |
บอทรุ่นเก่า (ไม่ส่ง `mode`) ยังทำงานแบบเดิมทุกอย่าง

**แก้ฝั่งบอท (Auto_Approve_Odoo)** — `odoo/dp_sync.py` จำ snapshot ใน `logs\dp_lots_snapshot.json` (รูปแบบ `v: 2`)
ส่งเฉพาะที่เปลี่ยน · ไม่มี snapshot → **adopt** (อ่านจาก dp แล้ว diff) ไม่ลบ+ใส่ทั้งชุด · 409 → ส่งทั้งชุดซ่อมเอง
· `vendor_sync.py` ส่ง upsert ทุกวัน + replace ทั้งชุดสัปดาห์ละครั้ง · ข้อมูลเหมือนรอบก่อนเป๊ะ = ไม่ยิงเลย (ทั้ง lot / PO / vendor)

**ตัวเลขที่ทดสอบกับ wrangler dev local**: 1,000 ล็อต แก้ 1 + ใหม่ 2 + หาย 3 → เขียน **6** (เดิม 2,000 + ดัชนี)
· adopt 800 ล็อต → เขียน **4** แทน 1,598 · dp ถูกทับจากที่อื่น → 409 → ซ่อมทั้งชุด → รอบถัดไปกลับมา delta ได้
· vendor 250 ใบ แก้ 2 → เขียน **2**

**กฎใหม่**: endpoint ที่บอทเรียกทุกวัน **ห้าม DELETE ทั้งชุดแล้วใส่ใหม่** ถ้าไม่จำเป็น — คิดเป็น "แถว × (1 + จำนวนดัชนี) × 2" เสมอ
และทุก upsert ที่รับข้อมูลซ้ำทุกวันควรมี `WHERE ... IS NOT excluded...` · ตัวที่ยังเหลือ: `odoo-master` (~2,700 × 2 UPDATE/วัน ≈ 5–6 พันแถว รับได้)

**ต้อง deploy dp ก่อนบอทถึงจะประหยัดได้จริง** — ถ้าบอทใหม่เจอ dp เก่า (คำตอบไม่มี `pruned`) จะถอยไปส่งทั้งชุดเพื่อความถูกต้อง

---

## 🎁 โปรพิเศษ รอบ 2: กดชื่อสินค้าไปหน้า SKU + คาดยอดขายคูปองถึงวันจบโปร (21 ก.ย. 2569) — `APP_BUILD 2026-09-21a` · `sw dp-v30`

เจ้าของขอ 2 อย่าง:
1. *"อยากดู SLC Amino Complex Serum(V-Fat) ก็ link ไปหน้ารายการ SKU ได้เลย ดู ROP, จุดสั่งซื้อ เส้น trend การใช้"*
2. *"โปรนี้สิ้นสุด 31/12/2026 แต่บางตัวขายดีจนจะหมดแล้ว เสี่ยง Over demand เอาตัวแปรนี้เข้าไปคำนวณด้วยได้ไหม"*

### ① กดชื่อสินค้า → drawer ของ SKU
ตาราง "ของที่ต้องเตรียม" ชื่อสินค้าเป็นลิงก์ `.pm-open` (`data-key = company|whs|code`) → `openDrawer()` **ตัวเดียวกับหน้ารายการ SKU**
(ไม่ได้สร้างหน้าใหม่) · ปิด drawer แล้วยังอยู่หน้าโปรเดิม · `promoNeeds()` คืน `key` มาให้แล้ว
**เพิ่ม `promoDrawerNote(it)` ใน drawer** — เจอจริงตอนทดสอบ: Ultraformer Cartridge หน้าโปรบอก "ไม่พอ" แต่ drawer ขึ้น "ไว้ใจได้"
เพราะ ROP/แนะนำสั่งในหน้า SKU คิดจากการใช้ปกติ ไม่รวมคูปอง (ตั้งใจแยกตามกฎเดิม) → กล่องนี้บอกว่ามีโปรจองไว้เท่าไร/ขาดเท่าไร
และบอกตรงๆ ว่า "ROP ในหน้านี้ยังไม่รวมคูปองโปร" · โชว์เฉพาะเมื่อ `PM.data` โหลดแล้ว (= เคยเปิดหน้าโปร) ไม่ยิง API เพิ่ม

### ② คาดยอดขายคูปองถึงวันจบโปร — **ไม่ได้ใส่เข้าโมเดล ML และตั้งใจไม่ใส่**
โมเดลเรียนจากการเบิกย้อนหลังรายเดือน ไม่เคยเห็นโปรมาก่อน ใส่ "วันจบโปร" เป็นตัวแปรก็ไม่มีข้อมูลให้มันเรียน
→ ใส่ในชั้นข้อมูลโปร (committed demand) ซึ่งเป็นที่ที่ถูกต้อง และไหลต่อไปถึง "AI แนะนำให้สั่ง" + คิว PR ของหน้าโปร

**ข้อมูลใหม่ (`src/index.js` · `ensurePromoTables()`)**
- `promo_campaigns.sale_end` — วันสุดท้ายที่ยังขายคูปองได้ (ALTER เอง กลืน duplicate column)
- `promo_sales_log (item_id, d, sold)` PK `(item_id, d)` — ยอดขายสะสมรายวัน · `POST /api/promo/item` จดให้เองทุกครั้งที่ `coupons_sold` เปลี่ยน
  (`logPromoSold` · upsert `WHERE sold IS NOT excluded.sold` · วันที่แบบไทย `thDay()`) · สร้างแคมเปญ/seed จดจุดแรก ณ `live_date`
- ครั้งเดียวตลอดกาล (ธง `settings.promoV2`): เติมจุดแรกให้รายการเดิม ณ วันไลฟ์ + ตั้ง `sale_end = 2026-12-31`
  ให้ **LUMIÉ LIVE FESTIVAL** (เจ้าของบอกเอง) · ลบรายการ/แคมเปญ = ลบประวัติด้วย · `GET /api/promo` คืน `sales` + `today`

**3 โหมด (`PM.scn` · ปุ่ม `#pmScn` · ค่าเริ่มต้น `proj`)** — สูตรยังอยู่ใน `promoNeeds(camp, scn)` ที่เดียว
| โหมด | คูปองที่ใช้คำนวณ |
|---|---|
| `sold` ขายแล้วจริง | ขายแล้ว − ใช้แล้ว (แบบเดิม) |
| `proj` คาดการณ์ถึงวันจบโปร | `min(พร้อมขาย, ขายแล้ว + ความเร็วหลังไลฟ์ × วันที่เหลือ)` − ใช้แล้ว |
| `max` ถ้าขายหมดทุกใบ | พร้อมขาย − ใช้แล้ว (เพดานความเสี่ยง) |

**`pmPace(it, camp)`** — ความเร็ว = (ยอดจุดล่าสุด − ยอดจุดวันไลฟ์) ÷ จำนวนวัน · ใช้เฉพาะจุดที่ `d >= live_date`
- ⚠️ **ห้ามใช้ความเร็วของวันไลฟ์** — ไลฟ์ 4 ชม. ขาย 375 ใบ ถ้าคูณ 100 วัน = 37,500 ใบ ผิดหลายสิบเท่า
- ยังไม่มีความเร็ว (ไม่มีใครอัปเดตยอดหลังวันไลฟ์) **และ**ขายไป ≥ `PM_RISK_ST` (70%) → โหมด `proj` **สมมติว่าขายหมด**
  (ไม่งั้นโหมดคาดการณ์จะเท่าแบบเดิมทุกตัวในช่วงที่เสี่ยงที่สุด) · ต่ำกว่า 70% และไม่มีความเร็ว → ใช้ยอดจริง
- ป้ายในคอลัมน์ "ที่มา" (`pmBasisTxt`): `+N คาดขายเพิ่ม` (จากความเร็ว) · `+N สมมติขายหมด` · `+N ถ้าขายหมด`
  **ทุกคูปองที่ไม่ใช่ยอดจริงต้องมีป้าย** (กฎที่มาที่ไป) · เหตุผลในคิว PR ขึ้นต้นด้วย `[ชื่อโหมด]` และบอกจำนวนคาดขายเพิ่ม
- ตารางรายการเพิ่มคอลัมน์ "คาดขายถึงวันจบโปร" (`pmPaceCell`): % ขายไป · ป้ายเสี่ยงขายหมด · ใบ/วัน · คาดขายหมดวันไหน
- ตารางของที่ต้องเตรียมเพิ่มคอลัมน์ "ถ้าขายหมด" (คิดจากโหมด `max` เสมอ) — **โหมดไหนก็เห็นเพดานความเสี่ยงคู่กัน**
- ไม่มี `sale_end` → callout สีส้ม + ปุ่มใส่วันจบโปร (โหมด proj จะเท่ากับยอดจริง เพราะไม่รู้วันที่เหลือ)

**สิ่งที่ทีมต้องทำเพื่อให้ความเร็วขายใช้ได้จริง**: อัปเดตยอด "ขายได้" ของแต่ละรายการเป็นระยะ (เช่นทุกวันจันทร์)
ยิ่งมีจุดมาก ความเร็วยิ่งสะท้อนของจริง · ถ้าไม่เคยอัปเดตเลย ระบบจะพึ่งข้อสมมติ 70% อย่างเดียว

### แก้ระหว่างทาง
- **การ์ด MASE** (รอบก่อน) ขึ้น "–" เมื่อผลสดจาก `/api/import/forecast-metrics` ไม่มีช่อง `MASE`
  → คิดจาก `(1 − ความแม่นโมเดล) ÷ (1 − ความแม่น naive)` แทน = สูตรเดียวกัน (WAPE ÷ WAPE) · เทสต์ยืนยันว่าตรงกับ metrics.json
  และเทสต์ต้องเทียบกับ **แหล่งเดียวกับที่การ์ดใช้** (ผลสดก่อน ไม่มีค่อย metrics.json)
- `e2e_promo.py` ค่าเริ่มต้นเปลี่ยนเป็นโหมดคาดการณ์ → เพิ่มข้อเช็คโหมดนั้น แล้วกดสลับเป็น "ขายแล้วจริง" ก่อนเช็คสูตรเดิม (29 → 31 ข้อ)

### 🧪 เทสต์ (363 ข้อ ผ่านหมด)
```
npx wrangler dev --local --port 8807
python scripts/seed_propose_fixtures.py
python scripts/e2e_bom_modelcard.py 8807     # 54
python scripts/e2e_actual_vs_ai.py 8807      # 30
python scripts/e2e_sort_seed_0919.py 8807    # 34
python scripts/e2e_fixes_0919.py 8807        # 55
python scripts/e2e_stats_clearance.py 8807   # 37
python scripts/e2e_kpi.py 8807               # 37
python scripts/e2e_promo.py 8807             # 31
python scripts/e2e_promo_pace.py 8807        # 31 (ใหม่)
python scripts/e2e_propose.py http://127.0.0.1:8807   # 27
node scripts/e2e_phase2.mjs http://127.0.0.1:8807     # 27 — ท้ายสุดเสมอ
```

---

## 🏬 การเบิกรายสาขาจาก Odoo (21 ก.ย. 2569) — `APP_BUILD 2026-09-21b` · `sw dp-v31`

เจ้าของ: *"ดึง Demand ของ Inventory ใน Odoo ได้ไหม อยากเอามาดูด้วย ดูจากการเบิกของแต่ละสาขาได้ไหม"*

### สำรวจก่อนทำ (จาก `Auto_Approve_Odoo\logs\odoo_master_discovery.json` — ไม่ได้แตะ Odoo สด)
- `stock.move.line` มี `location_id` (ต้นทาง) `location_dest_id` (ปลายทาง) และ field custom `branch_id` (→ `res.branch`)
- move ที่ปลายทางเป็นลูกค้า (นิยาม "การใช้ต่อเดือน" ที่พิสูจน์แล้ว 92.6%) **ต้นทางคือ location ของสาขาที่ให้บริการ**
  (`CLP-CNI`, `1BK-HCN`, `EKW-CNI` = เบิกตรงจากคลัง …) → ได้รายสาขาโดย group เพิ่มตัวเดียว **ไม่ต้องดึง move รายแถว**
- location ของ SLC 122 แห่ง ชื่อ `<สาขา>-<ประเภท>`: CNI คลินิก · HCN Hair · SRN Wellness · LUM Lumie · TLH รพ. · ORD/EMG/CAR ไม่ใช่สาขา
- **ไม่ใช้ "โอนคลัง→สาขา"** — นั่นคือการเติมสต็อก ไม่ใช่ demand (ทดสอบไว้แล้วเพี้ยน 10 เท่า)

### ฝั่งบอท (`Auto_Approve_Odoo\odoo\master_sync.py`)
ขั้น 3 เปลี่ยน `read_group(... groupby=["product_id", "location_id"])` (lazy=False รองรับหลาย groupby)
→ ยอดรวมต่อสินค้า = Σ ทุก location (**ตัวเลข `usage` เดิมต้องไม่เปลี่ยน** — เทสต์ `tests\test_master_branches.py` คุม)
→ แถวละ `branches: {complete_name: [เดือน…]}` เฉพาะ location ที่มียอด · ลำดับเดือนเดียวกับ `usage`
เรียก Odoo เท่าเดิม 12 ครั้ง แค่ผลต่อครั้งใหญ่ขึ้น (สินค้า×สาขา แทน สินค้า)

### ฝั่ง dp
| ที่ไหน | อะไร |
|---|---|
| `src/index.js` | `items.branch_json` (เพิ่มใน `FC_COLS` → `ensureForecastCols()` สร้างเอง) · `ODOO_COLS` มี `branch_json` → **เขียนใน UPDATE เดิมที่ทำทุกวันอยู่แล้ว = ไม่เพิ่มแถวเขียน D1** · `replace` ล้างเป็น NULL · ตอน `final` → `saveBranchSummary()` เก็บ `settings.branchSummary[company] = {months, ts, skuRows, branches:{name:{qty[], value[], skus}}}` (1 แถว แบบ lotsSummary) |
| endpoints | `GET /api/branches?company=` (สรุป) · `GET /api/branches/:company/:branch` (SKU ของสาขา อ่านทั้งบริษัท 1 ครั้งตอนกด) · `GET /api/items/:co/:whs/:code/branches` (drawer) |
| `/api/items` | **ตัด `branch_json` ออกจากคำตอบ** (ก้อนใหญ่ ~1 MB ทั้งตาราง) เหลือ `hasBr` |
| `app.js` | `BR` state · `viewBranches`/`renderBranches`/`drawBranchChart`/`renderBranchDetail` · การ์ด `#drBranch` + `renderBranchCard()` ใน drawer · `brParse()` แปลชื่อ location · `brTrend()` = 3 เดือนล่าสุด ÷ 3 เดือนก่อน − 1 · คู่มือ `#gbr` |
| `index.html` | เมนู `#/branches` "🏬 เบิกรายสาขา" ต่อจากรายการ SKU |
| `app.css` | `tr.row.sel` |

**มูลค่า** = จำนวน × `items.cost` ปัจจุบัน (ไม่ใช่ต้นทุน ณ วันเบิก) · **"สัดส่วนของ SKU"** ในตาราง SKU ของสาขา = ยอดสาขา ÷ ยอดใช้รวมของ SKU
· การ์ดใน drawer เตือน ⚠ ถ้า Σ สาขา ≠ `usage` เกิน 2% (= ข้อมูลคนละรอบ ให้ส่ง Master ใหม่)

**บั๊กที่เจอตอนเขียน**: `viewBranches` เคยรีเซ็ต `BR.co` กลับเป็น `S.f.co` ทุกครั้งที่วาดใหม่ → กดสลับบริษัทในหน้านี้แล้วเด้งกลับ
แก้เป็น: ตั้งค่าเริ่มต้นเฉพาะตอน `BR.co` ยังว่าง/ไม่มีบริษัทนั้นแล้ว

**ต้อง deploy dp ก่อน แล้วเปิด RUN.bat (บอทรุ่นใหม่) 1 ครั้ง** ถึงจะมีข้อมูล — หน้าจะบอกเองว่ายังไม่มี · บอทรุ่นเก่ายัง import ได้ (ไม่มี branches = ล้างค่าเก่า)

### 🧪 เทสต์ (395 ข้อ ผ่านหมด) — เพิ่ม `scripts/e2e_branches.py` (32) · ฝั่งบอท `tests\test_master_branches.py` (5)
```
python scripts/e2e_branches.py 8807               # 32 (ใหม่ — สร้างบริษัทสมมติ BRTEST แล้วลบเอง)
```

---

## 🔗 ของพ่วง — ของที่ต้องใช้คู่กันเสมอ (ปากกา → เข็ม) (21 ก.ย. 2569) — `APP_BUILD 2026-09-21c` · `sw dp-v32`

เจ้าของ: *"เคสขายปากกาอย่าง Wegovy หรือ Mounjaro มันต้องมีเข็ม Needle 6, 8 ด้วย เพิ่ม feature ที่เอาของพวกนี้ไปรวมด้วย"*

### ตรวจข้อมูลจริงก่อนทำ (backup.sql 6 ก.ย. + bom_index.json)
- **BOM_COGS ไม่มีเข็ม**: สูตร Wegovy 5 เมนู มีแต่รหัสปากกา `FGP-81-W04001-0x` → ดึงอัตโนมัติจาก BOM ไม่ได้ ต้องให้คนผูก
- **SLC**: `Insulin Pen Needle 32G 4mm` (FM2-80-B06011-05) เบิก 0 → 365 → ~1,700/เดือน **เดือนเดียวกับที่ Mounjaro (Shot of 2.5 mg) เริ่มขาย**
  · `Syringe Insulin BD 1 ml 31G` 6 → 913/เดือน ก็ไต่ตาม · `Novo twist Needle 32G` หายไปพร้อม Saxenda (INACTIVE) = ใช้คู่กันจริง
- **Lumie**: Wegovy (Shot 0.25 mg) ออก **823 shot/เดือน** แต่เข็มออกแค่ 13 + 297 → **เข็มไม่ได้ถูกเบิกออกใน Odoo ครบ**
  ⇒ ถ้าพึ่ง AVG ของเข็มอย่างเดียว ROP ของเข็มจะต่ำกว่าความจริง — นี่คือเหตุผลหลักของ feature นี้ ไม่ใช่แค่ความสะดวก

### ข้อมูล
`sku_companions (company, code, comp_code, ratio, note, updated_by, updated_at)` PK `(company, code, comp_code)` + `idx_comp_rev(company, comp_code)`
· สร้างเองใน `ensureCompanionTable()` · **`ratio` = ของพ่วงกี่หน่วย ต่อ 1 หน่วยของตัวหลัก ตามหน่วยที่ระบบนับ**
· `POST /api/companions` (upsert · ปฏิเสธ: ผูกตัวเอง / ratio ≤ 0 / `comp_code` ไม่มีในบริษัทเดียวกัน — รหัสซ้ำข้ามบริษัทได้ ห้ามผูกข้าม)
· `POST /api/companions/delete` · log `COMPANION_SET` / `COMPANION_DEL` · ส่งทั้งตารางมากับ `/api/items` เป็น `companions` (หลักสิบแถว)

### ใช้ 3 ที่ (`app.js`)
| ที่ไหน | อะไร |
|---|---|
| **หน้า SKU** `#drComp` `renderCompCard()` | ของพ่วง × ratio · **ควรใช้/เดือน = AVG ตัวหลัก × ratio** เทียบ **เบิกจริง/เดือน = AVG ของพ่วงเอง** → ต่ำกว่า 50% เตือน "เบิกออกไม่ครบ?" · สถานะสต็อกของพ่วง · ลิงก์ย้อนกลับ "เป็นของพ่วงของ" · `compDialog()` เลือกจาก `S.items` บริษัทเดียวกัน (ชื่อมี pen/mounjaro/wegovy/… → เติมคำค้น "needle" ให้ แค่คำค้น ไม่ผูกให้เอง) |
| **โปรพิเศษ** `promoNeeds()` | หลังรวมวัสดุจากคูปอง → ไล่ `compOf()` เติมของพ่วง `need × ratio` เป็นแถวใหม่/รวมแถวเดิม · `from[].via` บอกที่มา "🔗 ของพ่วงของ X: N × ratio" · เหตุผลคิว PR ของแถวที่เป็นของพ่วงล้วนบอกแบบเดียวกัน · **ไม่ไล่ของพ่วงของของพ่วง** (กันวนลูป) |
| **เสนอซื้อ** `prCompLine()` / `confirmSendPr()` | ใต้ชื่อ: "🔗 เข็ม ต้องมี N · มี M ขาด/พอ" (N = จำนวนที่จะสั่ง × ratio · เปลี่ยนตามช่องจำนวน) · กล่องยืนยันมี callout "ของพ่วงที่จะไม่พอ" ติ๊กมาให้ → ส่งเข้าคิวชุดเดียวกัน จำนวน = `orderRound(ขาด)` · เหตุผล `🔗 ของพ่วงของ A (สั่ง N × ratio) → ต้องมี … ขาด …` · ไม่เสนอซ้ำถ้าของพ่วงถูกเลือกอยู่แล้ว |
`compNeeds(list)` = ตัวคิดกลาง (ต้องมี − มีอยู่ − PO ค้าง) · **ไม่หัก AVG ปกติของของพ่วงเอง** เพราะ ROP ของมันดูส่วนนั้นอยู่แล้ว (ระบุในคู่มือ `#gcp`)

### 🧪 เทสต์ (425 ข้อ ผ่านหมด) — เพิ่ม `scripts/e2e_companions.py` (30)
สร้างเข็มสมมติ `TEST-NEEDLE` (SLC) / `LM-NEEDLE` (Lumie) ตรงใน D1 แล้วลบเอง · รัน `seed_propose_fixtures.py` ให้เองตอนเริ่ม
· `e2e_sort_seed_0919.py` เคยตก 1 ข้อแบบสุ่ม 2 ครั้งวันนี้ (รันซ้ำผ่าน — race ตอน seed ไลฟ์ · ไม่เกี่ยวกับงานรอบนี้ ยังไม่ได้ไล่)

---

## 🎚 Slicer "% ที่คาดว่าจะมาใช้" บนหน้าแคมเปญ (21 ก.ย. 2569) — `APP_BUILD 2026-09-21d` · `sw dp-v33`

เจ้าของ: *"70% ที่คาดว่าใช้มาจากไหน ทำเป็น Slicer ให้เปลี่ยนได้ เผื่อโดดไป 80%"*
**คำตอบเรื่องที่มา**: 70% **ไม่ได้มาจากข้อมูล** — เจ้าของเลือกเองเป็นค่าตั้งต้นเมื่อ 19 ก.ย. 2569 ("ตั้งค่าตั้งต้นไปก่อน แก้ได้")
ตอนนี้ยังไม่มี actual (ช่อง "ใช้ไปแล้ว" ยังเป็น 0 ทุกรายการ) · ข้อความบนหน้าเปลี่ยนจาก "ค่าตั้งต้น ไม่ใช่ของจริง" เป็น
**"ค่าที่ทีมตั้งเอง ไม่ได้มาจากข้อมูล (ตั้งต้น 70% เมื่อ 19 ก.ย. 2569)"** — `e2e_promo.py` แก้ข้อความที่เช็คตาม

- `<input type=range id="pmPct">` ในกล่อง callout เดิม (กล่องยังห้ามเอาออก) · `PM.pctTmp[camp.id]` = ค่าที่เลื่อนอยู่ (ยังไม่บันทึก)
- `renderPromoCamp(el, body, camp0)` สร้าง `camp = {...camp0, redeem_pct: ค่าที่เลื่อน}` แล้วใช้ `camp` ทั้งฟังก์ชัน → ตารางทั้งหน้า + เหตุผลคิว PR ใช้ค่าที่เลื่อน
- เลื่อน = คิดใหม่ทั้งหน้า (debounce 180ms) · ต่างจากค่าที่บันทึก → ป้าย "ยังไม่บันทึก (ค่าที่เก็บไว้ N%)" + ปุ่ม **บันทึกเป็นค่าของแคมเปญ** (planner · `POST /api/promo/campaign` เดิม) / **คืนค่า** · viewer เลื่อนดูได้แต่บันทึกไม่ได้
- **บรรทัด "ของจริงถึงวันนี้"** = Σ ใช้ไปแล้ว ÷ Σ ขายได้ + ผ่านมากี่วัน — ให้เทียบกับค่าที่ตั้ง (จะเชื่อได้ก็ต่อเมื่อทีมอัปเดต "ใช้ไปแล้ว")
- `promoDrawerNote()` (การ์ดในหน้า SKU) ยังใช้ค่าที่บันทึกไว้ ไม่ใช่ค่าที่เลื่อนอยู่ (ตั้งใจ — คนละหน้า)
- เทสต์ใน `e2e_promo_pace.py` (31 → 39): เลื่อน 100% → 56,250 · คืนค่า → 39,375 · บันทึก 80% → API เป็น 80 และหน้าเป็น 45,000 · คืน 70% ให้เทสต์อื่น

---

## 💰 ต้นทุน/หน่วยจาก Odoo — Cost → เฉลี่ย → PO ล่าสุด → ผู้ขาย พร้อมป้ายที่มา (22 ก.ย. 2569) — `APP_BUILD 2026-09-22a` · `sw dp-v34`

เจ้าของ: *"รายการ SKU ใส่ต้นทุนต่อหน่วยลงไปด้วยได้ไหม ใน Odoo น่าจะมี explore หาและใส่ให้หน่อย"*

### สำรวจก่อน (backup.sql 6 ก.ย. + discovery json)
- คอลัมน์ `ต้นทุน/หน่วย` **มีอยู่แล้ว** (`unitCost` ใน `COLS`) และ `items.cost` มาจาก `product.standard_price` ผ่านบอทอยู่แล้ว
  แต่ **SKU ที่ใช้งานอยู่ 275/1,246 (SLC) และ 68/150 (Lumie) ไม่มีต้นทุน** เพราะ Odoo ตั้ง Cost = 0 (ในนั้น ~157 ตัวมีการเบิกจริง)
  และ title ของคอลัมน์ยังบอกว่า "จาก sheet Cost per Unit" (ของเก่าสมัยอัปโหลด Excel)
- ใน Odoo มีทางอื่นให้ใช้: `product.avg_cost` (Average Cost — มีในระบบนี้) · `purchase.order.line` (ราคาที่จ่ายจริง) · `product.supplierinfo.price`

### ฝั่งบอท (`Auto_Approve_Odoo\odoo\master_sync.py`) — `pick_cost()` + `fetch_last_po_cost()`
ลำดับ: **`std`** standard_price > 0 → **`avg`** avg_cost > 0 → **`po`** บรรทัด PO ล่าสุด (state purchase/done, `order id desc`) `price_subtotal ÷ product_uom_qty`
= ต่อ 1 หน่วยสินค้า ไม่รวม VAT ไม่ขึ้นกับหน่วยซื้อ → **`vendor`** supplierinfo.price **เฉพาะ `product_uom` ตรงกับหน่วยสินค้า** (กันราคากล่องกลายเป็นต่อชิ้น) → ไม่มี = 0
· ทุกแถวส่ง `cost_src` + `cost_po`/`cost_po_date`/`cost_po_ref` (PO ล่าสุดเก็บแยกเสมอ แม้ cost หลักมาจาก Odoo)
· อ่าน avg_cost ไม่ได้ / อ่าน PO ไม่ได้ → ข้ามส่วนนั้น ไม่ให้ Master ล้ม · เทสต์ `tests\test_master_cost.py` (6 กรณี รวมกรณีหน่วยผู้ขายเป็น Box)

### ฝั่ง dp
- คอลัมน์ใหม่ใน `FC_COLS` (ALTER เอง): `cost_src`, `cost_po`, `cost_po_date`, `cost_po_ref` · อยู่ใน `ODOO_COLS` = เขียนใน UPDATE เดิม ไม่เพิ่มโควตา · บอทรุ่นเก่าไม่ส่ง = null
- `costSrcTag(it)` ป้ายที่มา (`COST_SRC`): std/avg ไม่มีป้ายในตาราง (ปกติ) · **po/vendor ป้ายสีส้ม** · ชี้ป้ายเห็นคำอธิบาย + PO ล่าสุดเท่าไรวันไหนเลขอะไร
- ตาราง SKU: `unitCost` เปลี่ยนชื่อเป็น "ต้นทุน/หน่วย" **เลิก `mHide`** (โชว์ทุกจอ) · title ใหม่บอกลำดับที่มา · drawer หัวเรื่องมีป้าย และขึ้น **"ไม่มีต้นทุน"** สีแดงเมื่อไม่มีทางไหนเลย
- คู่มือ "คำศัพท์" แก้บรรทัดต้นทุน/หน่วยให้ตรงที่มาใหม่ (ของเดิมยังพูดถึง sheet Cost_Vender)
- ⚠️ ต้นทุนที่ใช้คูณทั้งเว็บ (มูลค่าสต็อก / มูลค่าที่ต้องจ่าย / KPI / ผู้ขาย / เบิกรายสาขา) = `items.cost` ตัวเดียวกัน → หลัง deploy + บอทส่งรอบใหม่ **ตัวเลขเงินรวมจะเปลี่ยน** (มี SKU ได้ต้นทุนเพิ่ม ~300 ตัว) ไม่ใช่บั๊ก

### 🧪 เทสต์ (447 ข้อ ผ่านหมด) — เพิ่ม `scripts/e2e_cost.py` (14) · ฝั่งบอท `tests\test_master_cost.py` (6)

---

## 🎪 แท็บ "งานพิเศษ / Event" — ประชุมวิชาการ · live demo · workshop (22 ก.ย. 2569) — `APP_BUILD 2026-09-22b` · `sw dp-v35`

เจ้าของ: *"มี Special Event เช่นงานประชุมวิชาการของหมอ เราต้องเสียค่า INV บางส่วนและจะไปเรียกเก็บเงิน ต้องเช็คว่าของพอไหม เพิ่มอีก tab"*
+ ส่งใบเบิกของ 6 หัตถการมาให้ทำ demo (Female Subject 1–4 · Male Subject 1–2) · เขาเคยลองใส่เป็นโปรพิเศษ ("งานประชุมวิชาการหมอ 3-4 ตุลาคม 2026") ซึ่งไม่เข้ากับโมเดลคูปอง

### ทำไมไม่ยัดเข้าโปรพิเศษ
โปร = คูปอง × %ที่คาดว่าจะมาใช้ (ข้อสมมติ) · งานพิเศษ = **รู้รายการของแน่นอนต่อ subject/หัตถการ + รู้วันงาน + รู้ว่าใครรับต้นทุน** → คนละโมเดล
ยัดรวมจะได้ % ปลอมๆ มาคูณ และไม่มีที่เก็บ "เรียกเก็บใคร"

### ข้อมูล (`src/index.js` · `ensureEventTables()` สร้างเอง)
`events (id, company, name, kind, venue, date_start, date_end, status planned|done|billed, organizer, note, …)`
`event_lines (id, event_id, subject, procedure, company, code, qty, done, charge us|bill, note, sort_no)` + ดัชนี `event_id`
· endpoints `GET /api/events` · `POST /api/events/event` (upsert · สร้างพร้อม `lines[]` ได้) · `POST /api/events/line` (upsert · หรือ `lines[]` หลายบรรทัด) · `POST /api/events/delete` {kind: event|line}
· `POST /api/events/seed` ครั้งเดียว (ธง `settings.eventSeeded` + ต้องไม่มีงานเลย — แบบเดียวกับ promo/seed) · log `EVENT_*` ครบ
· **`code` รับได้ทั้ง `code` และ `inv_id`** (ใบเบิกบางบรรทัดไม่มี IN… มีแต่ FM…) — `evRowOf()` จับคู่ทั้งสองทาง

### หน้าเว็บ (`app.js` · `EV` state · `viewEvents`/`renderEventList`/`renderEvent`/`evDialog`/`evLineDialog`/`evToQueue`)
- **`evNeeds(ev)` = สูตรเดียวของหน้านี้**: ต้องใช้ = Σ qty ทุกบรรทัดของ SKU · ขาด = max(0, ต้องใช้ − คงเหลือ − PO) · ของพ่วง 🔗 เติมชั้นเดียวจาก `compOf()` · `pmVerdict()` + `orderRound()` ตัวเดิม
- **`evMoney(ev)`**: `us` / `bill` = Σ qty × cost ตาม `charge` · `usDone`/`billDone` ใช้ `done` ถ้ากรอก (ว่าง = ตามแผน) · นับ `noCost` แล้วเตือนว่าตัวเลขเงินต่ำกว่าจริง
- ตารางรายการ **แยกกลุ่มตาม subject** + ชื่อหัตถการ · ป้าย "เรียกเก็บ" สีส้ม · ตารางของที่ต้องเตรียมมีคอลัมน์ที่มา (subject: qty + ป้ายใครจ่าย) · กดชื่อ → drawer · ส่งของที่ขาดเข้าคิว PR (เหตุผลขึ้นต้น `🎪 งาน “…” วันที่`)
- เมนู `#/events` "🎪 งานพิเศษ" ต่อจากโปรพิเศษ · คู่มือ `#gev`
- **ข้อจำกัดที่บอกบนหน้า**: ยังไม่หักการใช้ปกติของสาขาระหว่างรอถึงวันงาน · ยอดเรียกเก็บ = ต้นทุนของเรา ไม่ใช่ราคาขาย

### Demo ที่ใส่ให้ (`EV_SEED_DEMO` · seed อัตโนมัติเมื่อยังไม่มีงานเลยและเป็น planner)
"งานประชุมวิชาการหมอ 3–4 ตุลาคม 2569" · SLC · 32 บรรทัด / 6 subject ตามช่อง Demand ในใบเบิก (รหัสตามใบ: IN… หรือ FM… ถ้าไม่มี IN)
· **Female No.2 ทั้ง 5 บรรทัด = `bill`** เพราะใบเบิกระบุ "Subject ซื้อเพิ่มในราคาพนักงาน ไม่เกี่ยวกับอุปกรณ์ที่ใช้ในการอบรม" · ที่เหลือ `us` ไว้ก่อน (เจ้าของบอกจะเข้าไปตรวจเอง)
· Female No.1 มี Mirror Cannula 22G qty **0** ตามใบเบิก (เก็บไว้ให้เห็นว่าใบเบิกเขียน 0)
⚠️ ใน DB local ไม่มี SKU จริงพวกนี้ → ทุกบรรทัดขึ้น "ไม่พบรหัสนี้ใน SLC" เป็นเรื่องปกติของเครื่อง dev · บน Cloudflare (มี items จริง) จะจับคู่ได้

### 🧪 เทสต์ (473 ข้อ ผ่านหมด) — เพิ่ม `scripts/e2e_events.py` (26)
ล้าง events + ธง `eventSeeded` ตอนเริ่ม (รันซ้ำได้) · สร้าง SKU สมมติ `EV-*` แล้วลบ · ตรวจ seed 32 บรรทัด/6 subject/charge · เงิน 2 ก้อน · ของพ่วง · คิว PR · ใช้จริง → ยอดตามจริง

---

## 🛒 เปิด PR จากหน้ารายละเอียด SKU + 📦 "คาดว่าของเข้า" บอกที่มา (Odoo / คำนวณ) (22 ก.ย. 2569) — `APP_BUILD 2026-09-22c` · `sw dp-v36`

เจ้าของ: *"ตอนดูราย SKU ให้กดออก PR ได้เลย โดยถ้ากด มันก็จะวิ่งไป Auto approve ที่ทำไว้แล้ว ฉันก็กด Approve ปกติได้เลย"*
และ *"card stock ตามที่เก็บ เช็ควันที่ของเข้าคลังได้ไหม ใน Odoo มีไหม ถ้าไม่มีเอาวัน PO + LT ไปคร่าวๆ ก็ได้ และบอกว่ามันมาจากการคำนวณแบบนี้"*

### 🛒 ปุ่ม "เปิด PR" ที่หัว drawer (`#drOpenPr` · planner เท่านั้น) → `drawerPrDialog(row, btn)`
- **ไม่มี endpoint ใหม่** — ใช้ `POST /api/pr-queue` ชุดเดียวกับหน้าเสนอซื้อ/โปรพิเศษ/งานพิเศษ → บอท `Auto_Approve_Odoo` แท็บ "🛒 PR รอเปิด" หยิบไปเปิด PR ร่าง
  + `action_send_request` (ส่งขออนุมัติ) → เจ้าของกด Approve ในแท็บเดิมของบอทตามปกติ · **หลัก 2 จังหวะยังอยู่ครบ** ปุ่มนี้ไม่ได้สั่งอะไรใน Odoo
- จำนวนตั้งต้น: `aiEval(it).suggestQty` ถ้ามีค่าพยากรณ์ → ไม่มีใช้ `r.suggestQty` (กฎเดิม) → ไม่มีใช้ `r.minToGreen` → ทั้งหมด 0 = ช่องว่างให้กรอกเอง
  แล้ว `orderRound()` ปัด MOQ/ทวีคูณ · กล่องบอกว่าตัวเลขตั้งต้น "มาจากไหน" เสมอ (`ตั้งต้นจาก AI แนะนำ / กฎเดิมแนะนำ / ขั้นต่ำให้เขียว`)
- แก้จำนวนแล้วคิดใหม่สด: `packText` (กี่ขวด) · มูลค่า · เตือน "ต่ำกว่า MOQ" / "ไม่ใช่ทวีคูณ" (เตือน ไม่ห้าม) · **ของพ่วง** (`compNeeds`) ติ๊กมาให้ ส่งชุดเดียวกัน
- เตือน "มีในคิวอยู่แล้ว" ถ้าพบรหัสเดียวกันสถานะ `queued`/`sent` (อ่าน `/api/pr-queue` ตอนเปิดกล่อง) — บอก ไม่ห้าม (คนตัดสิน)
- **`reason` ในคิว** ขึ้นต้น `[หน้า SKU] สั่ง N` + `(AI แนะนำ X มั่นใจ… · กฎเดิม Y)` + เหลือใช้กี่วัน/LT + `เหลือ + PO · ROP · AVG` + `เหตุผล: <ที่พิมพ์>` (ช่อง `#dprWhy` ไม่บังคับ 120 ตัวอักษร) · `note` ของชุด = `จากหน้ารายละเอียด SKU <code>`
- ส่งแล้วปุ่มกลายเป็น "✓ อยู่ในคิวแล้ว" + `PR.queue = null` ให้หน้าเสนอซื้อโหลดใหม่ · **Esc ในกล่องปิดเฉพาะกล่อง** — `onEsc` ของ drawer เช็ค `.bulk-wrap` ก่อน (เดิม Esc ปิด drawer ทั้งแผงพร้อมกัน)
- **ห้ามใช้ `confirm()`** (กฎเดิมของหน้าเสนอซื้อ) — ใช้ `openModal()` · `run` โยน Error = กล่องยังอยู่ + toast (ใช้กับ "จำนวนว่าง")

### 📦 การ์ด "สต็อกตามที่เก็บ" — ช่อง "คาดว่าของเข้า" (`poEtaInfo` / `poEtaCell` / `poEtaNote` ถัดจาก `poDueInfo`)
| กรณี | ป้าย | ค่า | บรรทัดที่มาใต้การ์ด (`#drEtaNote`) |
|---|---|---|---|
| `it.pr_eta` มี | `Odoo` (ฟ้า) | `pr_eta` ตรงๆ | Odoo › ใบ `pr_po` › Expected Arrival (`purchase.order.line.date_planned`) · บอทเลือกใบที่เข้าเร็วสุด |
| ไม่มี `pr_eta` แต่มี `pr_date` | `คำนวณ` (ส้ม) | `pr_date + lt_days` | เขียนสูตรเต็ม "วันที่สั่ง X + LT N วัน = Y" + **3 เหตุที่ Odoo ยังไม่ส่ง**: ใบยัง RFQ ไม่ยืนยัน · รับของครบแล้ว · เลขใบมาจากไฟล์ Master ที่ทีมกรอก |
| ไม่มีใบเลยแต่ `r.po > 0` | – | "ยังไม่มีวันที่" | รอบอทส่งวันที่ PO (RUN.bat) |
| ไม่มีใบ ไม่มี PO | ไม่แสดง | | |
- สี: เลยกำหนด + ยังมี PO ค้าง = แดง · ปกติ = ฟ้า · **ไม่มี PO ค้างแล้ว = เทา + บอกว่า "ไม่มี PO ค้างแล้ว"** (เลขใบเก่าค้างในระบบ เพราะ po-dates ไม่ล้างค่าของรหัสที่ไม่มีใบค้าง)
- ใช้ `etaOf()` ตัวเดิม (= ตัวเดียวกับคอลัมน์ "คาดว่าของเข้า" ในตาราง และ `poDueInfo()` ที่นับ "⏰ PO เกินกำหนด") ต่างกันแค่การ์ดนี้ **ไม่บังคับว่าต้องมี PO ค้าง**
- **ทำไมภาพของเจ้าของ (Definisse Hydrobooster · PO2609-0164 · 36 · 17 ก.ย. 69) ไม่มีวันที่ Odoo**: บอทส่ง `pr_po/pr_qty/pr_date/pr_eta` มาพร้อมกันเสมอ (`aggregate_po_dates` ข้ามบรรทัดที่ไม่มี eta ทั้งบรรทัด)
  → แถวที่มี `pr_po` แต่ `pr_eta` ว่าง = เลขใบ**ไม่ได้มาจากบอท** แต่มาจากคอลัมน์ "PR & PO / QTY / Date" ในไฟล์ Master ที่เคยอัปโหลด (full-row upsert ล้าง `pr_eta`)
  และ po-dates ยังไม่ทับเพราะใบนั้นไม่เข้าเงื่อนไข (`state = purchase` + `date_done` ว่าง + ปีปัจจุบัน + บริษัท Aesthetic Answer + สินค้ามี `ref_old_id` ตรงกับ `code`) —
  ที่เป็นไปได้สุดคือใบยังเป็น RFQ หรือสินค้าไม่มี `ref_old_id` · **ไม่ได้แก้ฝั่งบอท** (ถ้าจะเอาใบ RFQ ด้วยต้องขยาย domain ใน `po_dates.fetch_outstanding_po_lines` ซึ่งเปลี่ยนความหมายของ "PO ค้าง" ทั้งแท็บ — ถามเจ้าของก่อน)

### 🧪 เทสต์ (510 ข้อ ผ่านหมด) — เพิ่ม `scripts/e2e_sku_pr.py` (37 · รันซ้ำได้ · สร้างบริษัท `SKUPRT` แล้วลบเอง · ล้าง `pr_queue` ของตัวเองตอนเริ่ม)
```
python scripts/e2e_sku_pr.py 8807
```
ตรวจ: ป้าย Odoo/คำนวณ + เลขวันที่ตรงสูตร (10 ก.ย. + 21 = 1 ต.ค.) · ปุ่มเห็นเฉพาะ planner · ตั้งต้นปัด MOQ 50/ทวีคูณ 10 · แก้ 75 เตือนทวีคูณ · ลงคิวจริง qty/whs/inv_id/reason ครบ
· ของพ่วง 80 × 4 − 5 = ขาด 315 ชุดเดียวกัน · log `PR_QUEUE_ADD` · เปิดซ้ำเตือนมีในคิว · Esc ปิดเฉพาะกล่อง · SKU ไม่มีพยากรณ์ตั้งต้นจากกฎเดิม · คิวโผล่หน้าเสนอซื้อ · คู่มือ
**ไม่มี migration · ไม่แตะฝั่งบอท** — `npx wrangler deploy` อย่างเดียว · RUN.bat ไม่ต้องรีสตาร์ทเพราะรอบนี้ (แต่ยังค้างจากรอบ `master_sync.py` 21–22 ก.ย. ถ้ายังไม่เคยรีสตาร์ท)

---

## 💵 ราคาซื้อ/หน่วย + แนวโน้มราคา ต่อผู้ขาย — เฉลี่ย/มัธยฐาน/สูงสุด/ต่ำสุด (22 ก.ย. 2569) — `APP_BUILD 2026-09-22d` · `sw dp-v37`

เจ้าของ: *"ตอนกดดู SKU ใน Vendor ขอโชว์ราคาด้วยว่าสินค้าที่ Vendor นี้ขายราคาเท่าไร อยากดูสถิติว่าราคาขึ้น/ลง/stable และกดเลือกดู Average, Max, Median, Min"*

### ทำไมต้องมีตารางใหม่
`vendor_docs` เก็บ**รายใบ** (ไม่มีราคาต่อสินค้า) · `items.cost_po` มีแค่**ใบล่าสุดใบเดียว** → สถิติ/แนวโน้มต้องมี**รายบรรทัด PO** = ตาราง `po_prices`
(เคยจดไว้ใน "ยังไม่ได้ทำ" ของแท็บผู้ขาย 18 ก.ย. — ทำแล้วรอบนี้)

### ข้อมูล (`src/index.js` · `ensurePriceTable()` สร้างเอง ไม่ต้อง migration)
`po_prices (company, line_id, key, code, inv_id, po, partner, d, qty, unit, uom_po, price_po, updated_at)` PK `(company, line_id)` + **ดัชนีเดียว** `idx_prices_key(company, key)`
- **`key` = `code` ถ้ามี ไม่มีใช้ `inv_id`** (Lumie ไม่มี ref_old_id) — ใช้ดัชนีเดียวรองรับทั้ง 2 รหัส (ดัชนีเพิ่ม = แถวเขียนเพิ่มบน D1)
- **`unit` = `price_subtotal ÷ product_uom_qty`** = ต่อ 1 หน่วยสินค้า ไม่รวม VAT ไม่ขึ้นกับหน่วยซื้อ — **สูตรเดียวกับต้นทุน "PO ล่าสุด" (`fetch_last_po_cost`)** สองที่นี้ต้องให้ตัวเลขตรงกัน · `price_po`/`uom_po` = ราคาต่อหน่วยซื้อ (กล่อง) เก็บไว้ดูประกอบ
- `POST /api/import/po-prices` {company, rows[], final, totals, note} — upsert `ON CONFLICT DO UPDATE … WHERE ค่าเปลี่ยนจริง` (ส่งซ้ำ = `changed 0`) · ตอน `final` เก็บ `settings.priceMeta[company]` + `imports`/log `odoo-po-prices` · **ไม่มี DELETE ทั้งชุด** (กฎ 21 ก.ย.)
- `POST /api/prices/query` {company, keys[]} → `{rows, meta}` (ทุก role · POST เพราะรายการรหัสยาว · แบ่ง IN ทีละ 90 ตาม bound parameter 100) · try/catch ไม่มีตาราง = rows ว่าง
- `/api/health?db=1` นับ `po_prices` ด้วย

### ฝั่งบอท (`Auto_Approve_Odoo\odoo\price_sync.py` · ใหม่) — ชุดที่ 5 ใน `_dp_run_all` **ก่อน** vendor (try/except แยก)
- `fetch_po_prices(rpc, companies, months=12, since)` — `purchase.order.line` state purchase/done · `order_id.date_order ≥ cutoff` · **`since` = กรอง `write_date ≥`** (ส่วนเพิ่มรายวัน)
  · ⚠️ **ไม่ใช้ `id > max_id`** — บรรทัด RFQ ได้ id ตั้งแต่วันสร้าง แต่เพิ่งยืนยันทีหลัง จะหลุด (state ของบรรทัดเป็น related+store → ยืนยันแล้ว write_date ขยับ)
- `push_po_prices(data, cfg, note, …, since_mark)` — จำ `prices.since` ใน `logs\dp_push.json` (= เวลาเริ่มรอบ − 1 ชม. UTC) · ไม่มีของใหม่ = ไม่ยิงแต่เลื่อนเวลา
- `config.yaml → price_sync {enabled, months: 12, companies: []}` · README ตารางค่าตั้งเพิ่มแล้ว · เทสต์ `tests\test_price_sync.py` (12)
- **รอบแรกหลัง deploy จะส่งทั้ง 12 เดือน** (หลักพัน–หมื่นบรรทัด × 2 แถว) ครั้งเดียว จากนั้นวันละหลักสิบ · ถ้าต้องส่งใหม่ทั้งชุด ลบคีย์ `prices` ใน `dp_push.json`

### หน้าเว็บ (`app.js` · บล็อก `💵 ราคาซื้อจาก PO` ติดกับ `VD`)
| ที่ไหน | อะไร |
|---|---|
| หัวการ์ด "📦 สินค้าที่ซื้อจากผู้ขายนี้" | `<select id="vdStat">` `PX_STAT` = ใบล่าสุด · เฉลี่ย · มัธยฐาน · สูงสุด · ต่ำสุด · จำใน `localStorage dp-vd-stat` (`VD.stat`) · บรรทัดสรุป `#vdPriceSum` นับ ขึ้น/ลง/คงที่/ครั้งเดียว/ไม่มี PO/ผู้ขายอื่น |
| คอลัมน์ **ราคาซื้อ/หน่วย** (`td.vd-price`) | ค่าตามสถิติ (`fmtPx` ทศนิยม 2 — ราคาเข็ม/ml หลักหน่วย `fmtBaht` ปัดทิ้งหมด) · จำนวนใบ + ช่วงวันที่ · `+N% vs ต้นทุนในระบบ` (เทียบ `items.cost`) · ป้าย `ผู้ขายอื่น` เมื่อไม่มีใบจากผู้ขายรายนี้ |
| คอลัมน์ **แนวโน้มราคา** (`td.vd-trend`) | `priceStats().trend`: ใบล่าสุด ÷ เฉลี่ยไม่เกิน 3 ใบก่อนหน้า − 1 · เกิน **±3% (`PX_FLAT`)** = ▲ ขึ้น (แดง = ไม่ดี) / ▼ ลง (เขียว) · ไม่เกิน = → คงที่ · ใบเดียว = ซื้อครั้งเดียว · sparkline SVG inline (`pxSpark`) |
| กดที่ราคา | `priceHistoryDialog()` — สถิติ 5 ตัว + แนวโน้ม + ครั้งแรก→ล่าสุด + กราฟ + ตารางทุกใบ (วันที่/PO/ผู้ขาย/จำนวน/ราคาต่อหน่วยสินค้า/ต่อหน่วยซื้อ/เทียบใบก่อน) + บรรทัดที่มา · แถวผู้ขายอื่นจาง ไม่นับสถิติ |
- `priceStats(lines)` = ตัวคิดเดียว (เรียงวันที่ → last/avg/median/max/min/trend) · **เฉลี่ยแบบธรรมดาต่อใบ ไม่ถ่วงจำนวน** (ตรวจย้อนง่าย) — ถ้าเจ้าของอยากได้ถ่วงน้ำหนักค่อยเพิ่มเป็นตัวเลือก
- `pxSplit(lines, vendor)` เทียบ `partner` ใน PO กับ `items.supplier` แบบไม่สนตัวพิมพ์/ช่องว่าง · ไม่ตรงเลยแต่มีผู้ขายอื่น → ใช้ของผู้ขายอื่น + ป้าย (ไม่ซ่อนเงียบ)
- โหลดครั้งเดียวต่อผู้ขาย (`VD.prices[company|vendor]`) · เปลี่ยนสถิติ = คิดใหม่ฝั่งเบราว์เซอร์ ไม่ยิง API
- **Esc ในกล่อง `openModal` ปิดเฉพาะกล่อง** — `onEsc` ของ drawer ผู้ขาย/SKU/สาขา เช็ค `.bulk-wrap` ก่อน (แก้ทั้ง 3 ที่รอบนี้)
- คู่มือ: ย่อหน้า `#gpx` ในการ์ด "🤝 ผู้ขาย / Vendor"

### 🧪 เทสต์ (548 ข้อ ผ่านหมด) — เพิ่ม `scripts/e2e_vendor_prices.py` (38 · บริษัท `PXTEST` ลบเอง) · ฝั่งบอท `tests\test_price_sync.py` (12)
ตรวจ: import changed นับเฉพาะที่เปลี่ยน · query code/inv_id · ค่าเริ่มต้นใบล่าสุด · ขึ้น +17.6% (120 vs 102) · ลง −20% · +1% คงที่ · ครั้งเดียว · ผู้ขายอื่น · ไม่มี PO = – · จับคู่ inv_id
· สลับ avg/median/max/min ตรงสูตร (106.5 / 103 / 120 / 100) · จำ localStorage · กล่องประวัติ (+15.4% เทียบใบก่อน · ครั้งแรก→ล่าสุด +20%) · Esc · คู่มือ
**ไม่มี migration** — `npx wrangler deploy` แล้ว **รีสตาร์ท RUN.bat** (แก้ `ui/server.py` + เพิ่ม `odoo/price_sync.py`) · deploy dp ก่อนเปิดบอท ไม่งั้น `/api/import/po-prices` ตอบ 404 (ชุดนี้ล้มแยก ชุดอื่นไม่กระทบ)

### 📌 22 ก.ย. 2569 บ่าย — "กดเปิด PR แล้วไม่เด้งไป Auto Approve"
ตรวจ `GET /api/pr-queue` บน Cloudflare: แถว `PRQ-20260922-R7LH` (FGP-83-P26001-01 · 1 Unit · `queued` · เหตุผล `[หน้า SKU] …`) อยู่จริง → **dp ไม่ผิด**
สาเหตุอยู่ฝั่งบอท: กล่องคิวใน `Auto_Approve_Odoo\ui\index.html` โหลดเฉพาะตอนเปิดหน้า/สลับแท็บ/⟳ → แก้ให้ poll ทุก 1 นาที + ป้าย 🆕 (ดู CLAUDE.md ของบอท) · ฝั่ง dp ไม่ต้องแก้อะไร
**วิธีเช็คเร็วครั้งหน้า**: `curl "https://demand-planning.vee-vs.workers.dev/api/health?db=1"` ดู `pr_queue` แล้ว login PIN planner ยิง `/api/pr-queue?limit=50` ดู status ของแถวล่าสุด

### 🤖 22 ก.ย. 2569 บ่าย — บอทเปิด PR ให้เองจากคิว (`APP_BUILD 2026-09-22e` · sw dp-v38)
เจ้าของ: *"ให้มันวิ่งลง Odoo เลย ไม่ต้องกังวล"* → ฝั่งบอท `_prq_auto_loop` เปิดใบ + ส่งขออนุมัติให้เองทุก ~1 นาทีเมื่อเห็นแถวใหม่ใน `pr_queue` (ดู CLAUDE.md ของ Auto_Approve_Odoo)
**สายงานใหม่**: dp [คนกด 1 ครั้ง] → `pr_queue` → บอทเปิดใบ+ส่งขออนุมัติเอง → **คนกด Approve ที่บอท** (ยังไม่มี auto-approve) · ฝั่ง dp ไม่มีโค้ดใหม่ แก้เฉพาะข้อความ: กล่องยืนยันของ `drawerPrDialog`/`confirmSendPr`, toast, callout แท็บคิว, คู่มือ `#gai` ขั้น 5
· สถานะในแท็บคิว "รอบอท" นานเกิน 2–3 นาที = RUN.bat ปิดอยู่ หรือแถวนั้นบอทเคยลองแล้วไม่ผ่าน (บอทจำ id ไม่ลองซ้ำ — ต้องกดปุ่มในบอทเองหรือส่งเข้าคิวใหม่)

---

## 💉 ปากกา / แบ่งฉีด — ต้นทุนต่อ shot "ค่าปักปากกา" (22 ก.ย. 2569 เย็น) — `APP_BUILD 2026-09-22f` · `sw dp-v39`

เจ้าของ: *"ปกติการคิดค่าปักปากกาที่ SLC กับ Lumie คิดเป็นต่อ Shot — Wegovy ต้นทุน 7,479 บาทต่อแท่ง ปริมาณ 10 ml
1) ปากกา 1 ด้าม ฉีดได้ 4 ครั้ง 2) 10 ml แบ่งฉีด 2.5 ml ได้ 4 ครั้ง ดังนั้นต้นทุนต่อ Shot = 7,479/(4×4) = 468 · มีพวกขายคอร์สพ่วงปากกา 1 shot
· ตัวแปร 'ปัก 4 ครั้ง' ทำเป็นช่องกรอก เพราะมี golden dose จาก 4 เป็น 5 · ปริมาณ 2.5 ml ทำเป็นช่องกรอก default 2.5"*

### สูตร (ตามที่เจ้าของกำหนด — อยู่ใน `penInfo()` ที่เดียว ห้ามเขียนซ้ำ/ห้ามเปลี่ยนเอง)
```
shot ต่อแท่ง   = ปักได้กี่ครั้ง (pen_uses, ตั้งต้น 4) × (ml ต่อแท่ง (pen_vol) ÷ ml ต่อครั้ง (pen_dose, ตั้งต้น 2.5))
ต้นทุน/shot   = ต้นทุนต่อแท่งจาก Odoo (items.cost) ÷ shot ต่อแท่ง
Wegovy: 4 × (10 ÷ 2.5) = 16 shot/แท่ง → 7,479 ÷ 16 = ฿467.44/shot   (เจ้าของปัดเป็น 468)
```
- **ตัวคูณ "ปักได้กี่ครั้ง" กับ "ml ÷ dose" คูณกันตามที่เจ้าของเขียน (4 × 4 = 16)** — ไม่ได้ตีความว่าเป็นเรื่องเดียวกัน · ถ้าวันหนึ่งเจ้าของบอกว่าจริงๆ ต้องเป็น 4 shot/แท่ง ให้ตั้ง `pen_uses = 1` ไม่ต้องแก้โค้ด
- ml ต่อแท่ง: กรอกเองก่อน → ไม่กรอกอ่านจากชื่อสินค้า `(Volume: N ml)` (`penVolFromName`) → ไม่มีทั้งคู่ = คำนวณไม่ได้ (บอกให้กรอก)

### ข้อมูล / โค้ด
| ที่ไหน | อะไร |
|---|---|
| `src/index.js` | `TEAM_FIELDS` += `pen_uses` (0–100) · `pen_dose` (0–1000) · `pen_vol` (0–10000) · `pen_apply` (0/1) · `FC_COLS` += 4 คอลัมน์ (ALTER เอง ไม่ต้อง migration) · **ไม่อยู่ใน `ODOO_COLS`** = import Odoo ไม่ทับ (มีเทสต์) |
| `app.js` | `PEN_DEF` · `PEN_NAME_RX` (wegovy/mounjaro/saxenda/ozempic/…/pen/ปากกา — แค่ตัดสินว่า**กาง**การ์ดให้เอง ไม่ได้ตัดสินว่าเป็นปากกา) · `penVolFromName` · `penInfo(it)` · `applyPenCost(it)` · `penSection(it, ro)` ใน `masterCard()` (อยู่ใน `<form id="drMasterForm">` → ปุ่ม 💾 บันทึกข้อมูลหลัก เดิม) · `renderPenCalc()` พรีวิวสดผูก `input` ใน `openDrawer` · `COST_SRC.shot` · คู่มือ `#gpen` |

### `pen_apply` — "โชว์เฉยๆ" กับ "ใช้จริง" แยกกันโดยตั้งใจ
- ค่าเริ่มต้น `0` = การ์ดโชว์ตัวเลขต่อ shot เฉยๆ · `items.cost` ยังเป็นต่อแท่ง
- `1` → `loadData()` เรียก `applyPenCost(it)` ทุกแถว**ก่อน `recompute()`**: `it.cost` ← ต้นทุน/shot (ปัด 4 ตำแหน่ง) · `it.cost_src = 'shot'` · ของเดิมเก็บที่ `it.cost_pen` + `it.cost_src_odoo`
  → ทุกหน้าที่คูณมูลค่าด้วย `it.cost` (ตาราง SKU · มูลค่าสต็อก · เสนอซื้อ · โปรพิเศษ · งานพิเศษ · KPI · ผู้ขาย · เบิกรายสาขา) เปลี่ยนที่เดียว **ไม่มีที่ไหนคูณสูตรซ้ำ**
  · **D1 ยังเก็บ `cost` ต่อแท่งจาก Odoo** (บอทเขียนทับทุกวันตามเดิม) การสลับเกิดฝั่งเบราว์เซอร์เท่านั้น · `drMasterSave` เรียก `applyPenCost` ซ้ำหลังบันทึก (idempotent)
- ปิดกลับเป็น `0` → `it.cost = cost_pen` และ `cost_src` กลับเป็นของ Odoo (std/avg/po/vendor) — **บั๊กที่เจอตอนเขียน**: รอบแรกลืมจำ `cost_src_odoo` ก่อนสลับ ทำให้ปิดกลับแล้วป้ายที่มาหาย → จำตอน `cost_pen == null` ครั้งแรก
- การ์ดเตือนถ้า `it.uom` ไม่ใช่ Shot ("เปิดแล้วมูลค่าจะต่ำกว่าจริง") — **ไม่ห้าม** เพราะเจ้าของอาจตั้งใจสำหรับคอร์ส 1 shot · ป้าย "ต่อ shot" สีส้ม title = สูตรเต็ม (กฎที่มาที่ไป) · หัว drawer เขียน `฿467.44/Shot ต่อ shot (แท่งละ ฿7,479)`

### เทสต์ (583 ข้อ ผ่านหมด) — เพิ่ม `scripts/e2e_pen_cost.py` (35 · บริษัท `PENTST` ลบเอง · รันซ้ำได้)
ตรวจ: กางเองเมื่อชื่อมี Wegovy · 4 × (10 ÷ 2.5) = 16 → ฿467.44 · แก้ 5 ครั้ง → 20 shot ฿373.95 สด · dose 5 → 8 shot ฿934.88 · pen_apply=1 บันทึก → D1 cost ยัง 7,479 แต่ `__dp.S.rows` cost = 467.4375/src shot · ตาราง `฿467.44/shot` + ป้าย + title สูตร · มูลค่าสต็อก 32 × 467.44 · หัว drawer (แท่งละ ฿7,479) · ปิดกลับ → 7,479/std · log SKU_FIELDS · import Odoo ทับ cost 8,000 แล้ว pen_* อยู่ → 8,000 ÷ 20 = 400 · UoM Unit เตือน · Mounjaro 3 ml → 4.8 shot ฿1,250 · กรอก 6 ml ทับ → 9.6 shot ฿625 · ไม่ใช่ปากกา = ยุบ · validation 400 · คู่มือ · viewer อ่านอย่างเดียว
⚠️ `fmt(x, 2)` ไม่เติมทศนิยม (`10 ÷ 2.5 = 4` ไม่ใช่ `4.00`) และ `fmtPx(1250)` = `฿1,250` — เทสต์ต้องเทียบตามนั้น (เจอตอนเขียน)
**ไม่มี migration · ไม่แตะบอท** — `npx wrangler deploy` อย่างเดียว · RUN.bat ไม่ต้องรีสตาร์ทเพราะรอบนี้

### ยังไม่ได้ทำ / คำถามที่ถามเจ้าของไว้ (22 ก.ย. 2569)
- เข็ม (ของพ่วง) ต่อ shot: ratio ในการ์ด 🔗 ของพ่วง ยังเป็น "ต่อ 1 หน่วยที่ระบบนับ" — ถ้า UoM = Shot ก็ 1 เข็ม/shot อยู่แล้ว ไม่เกี่ยวกับสูตรนี้
- ค่าปักปากกาที่คิดกับลูกค้า (ราคาขายต่อ shot) ไม่มีใน dp — dp มีแค่ต้นทุน · ถ้าจะทำ margin ต่อ shot ต้องเอาราคาขายจาก BOM_COGS/Revones
- ยังไม่ได้ตั้ง `pen_apply=1` ให้ SKU จริงตัวไหนเลย — เจ้าของต้องเปิดเองที่ Wegovy/Mounjaro ที่ UoM เป็น Shot

---

## 💰 ยอดเงินรวม + 📧 อีเมลสรุป — แท็บ 🎁 โปรพิเศษ และ 🎪 งานพิเศษ (22 ก.ย. 2569 ค่ำ) — `APP_BUILD 2026-09-22g` · `sw dp-v40`

เจ้าของ: *"sum ยอด amount ให้ฉันหน่อยว่าเท่าไร ใน tab งานพิเศษ และโปรพิเศษ ไอพวกนี้ต้องโฟกัส · เพิ่ม Feature ส่งเมลสำหรับ tab โปรพิเศษ และ งานพิเศษ TO = louis.ns@slc-group.com, oak.ss@slc-group.com"*

### ตัวเลข "amount" ที่ให้ — นิยามชัดทุกตัว (คิดที่เดียว ห้ามเขียนสูตรซ้ำ)
| ตัวเลข | โปรพิเศษ `promoMoney(camp, scn)` | งานพิเศษ `evTotals(ev)` |
|---|---|---|
| ยอดขาย | `sales` = Σ ราคา × คูปองที่ขายได้ · `salesReady` = Σ ราคา × พร้อมขาย (เพดาน) | – (งานไม่มียอดขาย) |
| เงินที่ SLC ออก / เรียกเก็บ | – | `us` / `bill` จาก `evMoney()` เดิม (Σ จำนวน × ต้นทุน ตาม `charge`) |
| มูลค่าวัสดุที่ต้องเตรียม | `needVal` = Σ ต้องใช้ × ต้นทุน (ต้องใช้จาก `promoNeeds()` = คูณ % ที่คาดว่าจะมาใช้แล้ว + ของพ่วง) | `needVal` = Σ ต้องใช้ × ต้นทุน (จาก `evNeeds()` รวมของพ่วง) = us + bill + ของพ่วง |
| มูลค่าที่ขาด | `shortVal` = Σ (ต้องใช้ − คงเหลือ − PO ค้าง) × ต้นทุน | เหมือนกัน |
| AI แนะนำให้สั่ง | `orderVal` = Σ `order` (ปัด MOQ/ทวีคูณ) × ต้นทุน เฉพาะที่ขาด | เหมือนกัน |
- `promoGrand(cs, scn)` รวมทุกแคมเปญที่ `status !== 'done'` · `evGrand(evs)` รวมเฉพาะ `status === 'planned'` · ทั้งคู่คืน `byCo` แยกบริษัท · `includeDone=true` ใช้ตอนส่งอีเมลของแคมเปญ/งานเดี่ยว
- **ต้นทุน = `items.cost`** ตัวเดียวกับทุกหน้า (ถ้าเปิด `pen_apply` ต่อ shot ก็ตามนั้น) · SKU ไม่มีต้นทุน → นับ `noCost` แล้วเตือนว่าตัวเลขต่ำกว่าจริง (ไม่เงียบ)
- โปร: ตัวเลขวัสดุขึ้นกับโหมด `PM.scn` (ขายแล้วจริง / คาดการณ์ / ถ้าขายหมด) — การ์ดรวมบอกโหมดที่ใช้เสมอ

### UI
- หน้ารายชื่อทั้ง 2 แท็บ: การ์ด `grandCard()` **💰 รวมทุกแคมเปญ/งานที่ยังไม่จบ** บนสุด (facts + "แยกบริษัท" เมื่อมี >1 บริษัท + ⚠ ผูกวัสดุไม่ครบ/ไม่มีต้นทุน) + ปุ่ม **📧 ส่งอีเมลสรุปทั้งหมด** (planner)
- การ์ดย่อยของแต่ละแคมเปญ/งาน เพิ่ม facts: ยอดขายคูปอง · มูลค่าวัสดุที่ต้องเตรียม · มูลค่าที่ขาด (โปร) / มูลค่าที่ขาด (งาน)
- หน้ารายละเอียด: โปร +ยอดขายคูปอง (ถ้าขายหมด …) · มูลค่าวัสดุที่ต้องเตรียม · AI แนะนำให้สั่ง (มูลค่า) · งาน +มูลค่าวัสดุทั้งงาน · AI แนะนำให้สั่ง (มูลค่า) · ปุ่ม **📧 ส่งอีเมลสรุป** ที่หัว
- คู่มือ: เพิ่ม `<dt>💰 ยอดรวม + 📧 อีเมล</dt>` ในการ์ด `#gev`

### 📧 อีเมล — แบบเดียวกับหน้าระบายของใกล้หมดอายุ (dp ส่งเองไม่ได้)
- ผู้รับตายตัว `FOCUS_TO = ['louis.ns@slc-group.com', 'oak.ss@slc-group.com']` (เจ้าของระบุ) · `draftMailDialog({title,to,subject,body,kind,company,scope,totals,n})` = กล่องแก้หัวข้อ/เนื้อหา + **📋 คัดลอก** + **✉️ เปิดโปรแกรมอีเมล** (`mailto:`) · ข้อความบนกล่องบอกชัดว่า**ระบบไม่ได้ส่งเอง** (ห้ามเอาออก — กฎเดิม)
- `promoMail(g, scn)` / `eventMail(g)` — เนื้อหา: เรียน คุณหลุยส์ และคุณโอ๊ค → ภาพรวม (ยอดรวม 4–5 บรรทัด) → รายละเอียดต่อแคมเปญ/งาน (คูปอง/บรรทัด · เงิน · ขาดกี่ SKU · รายการที่ขาด ≤ 12 ตัว พร้อมจำนวนสั่ง+มูลค่า · ⚠ ผูกไม่ครบ/ไม่มีต้นทุน) → **ที่มาของตัวเลข** (สูตร + เตือนว่า % ที่มาใช้เป็นค่าที่ทีมตั้ง / ยอดเรียกเก็บคิดที่ต้นทุน ไม่ใช่ราคาขาย) → ลายเซ็น `BOT_FULL`
- `POST /api/notify` (planner · `src/index.js`) kind `PROMO_NOTIFY` | `EVENT_NOTIFY` → `log()` เก็บ to/subject/scope/**totals** (ตัวเลขตอนส่ง — ตรวจย้อนได้) · **ไม่ส่งอีเมล** · ปุ่มคัดลอก **log ก่อนแล้วค่อยเขียน clipboard** (headless/บางเบราว์เซอร์ปฏิเสธ clipboard → ยังได้ log และ select ข้อความให้กด Ctrl+C)
- ถ้าอยากให้ "ส่งเองจริง" ทางเดียวคือผ่านบอท Auto_Approve_Odoo (`Mailer.send_mail` ผ่าน mail server ของ Odoo) — ยังไม่ได้ทำ ต้องถามเจ้าของก่อน

### ตัวเลขจริงบน Cloudflare ณ 22 ก.ย. 2569 ค่ำ (อ่านผ่าน Playwright + `__dp.promoNeeds` ของเว็บจริง — ไม่ได้พิมพ์เอง)
| | ค่า |
|---|---|
| 🎁 LUMIÉ LIVE FESTIVAL (Lumie · 70% · โหมดคาดการณ์) | ราคา × ขายได้ = **฿3,542,408** (1,416 ใบ · ยังไม่ใช้เลย) · ถ้าขายหมด ฿16,441,229 · วัสดุที่ต้องเตรียม **฿792,018** (14 SKU) · **ขาด ฿19,743** (2 SKU: Eye Care Peptide HYA 89.6 → สั่ง 90 = ฿15,601 · Amino Complex V-Fat 14.5 → 15 = ฿4,349) · ผูกวัสดุไม่ครบ 1 รายการ |
| ⚠ ยอดขาย ฿3.54M **ไม่ตรง** กับที่ทีม Lumie รายงาน ฿2,613,411 (ใน note ของแคมเปญ) | เพราะช่อง "ราคา" ของบางรายการเป็นราคาเต็ม ไม่ใช่ราคาที่ขายจริงในไลฟ์ (เช่น Unnie Eyes 7,499 × 152 = ฿1.14M คนเดียว) → **ให้เจ้าของแก้ราคาในรายการให้ตรงราคาขายจริง** ตัวเลขนี้ถึงจะใช้ได้ · ระบบไม่ได้เดาแทน |
| 🎁 "งานประชุมวิชาการหมอ 3-4 ตุลาคม 2026" (SLC · แคมเปญเปล่า 0 รายการ · % = 0) | ของค้างที่เจ้าของเคยลองใส่ก่อนมีแท็บงานพิเศษ — ไม่กระทบยอด แต่ควรลบ |
| 🎪 งานประชุมวิชาการหมอ 3–4 ต.ค. 2569 (SLC · 32 บรรทัด) | SLC ออกเอง **฿37,367** · เรียกเก็บ **฿158** (Female No.2 5 บรรทัด ของถูก) · วัสดุทั้งงาน ฿37,524 · **ขาด ฿0** · 1 รหัสไม่พบ (IN000001213 Mirror Cannula 27G) · 1 บรรทัดไม่มีต้นทุน |

### เทสต์ (618 ข้อ ผ่านหมด) — เพิ่ม `scripts/e2e_focus_mail.py` (35 · บริษัท `FOCUST` + แคมเปญ/งานของตัวเอง ลบเอง · รันซ้ำได้)
ตรวจ: sales 1,000×10 · salesReady · needVal 14×50+7×20 = 840 · shortVal/orderVal 500 · `promoGrand.byCo` Σ = รวม · การ์ดรวม/การ์ดย่อย/หน้าแคมเปญโชว์เลขตรง · กล่องอีเมล TO ถูก + หัวข้อ/เนื้อหามีเลข + บอกว่าไม่ส่งเอง · log PROMO_NOTIFY มีผู้รับ+ยอด · kind แปลก 400 · งาน us 150/bill 100/needVal 250/short 50/noCost 1 · EVENT_NOTIFY · งาน done ไม่นับ · คู่มือ · viewer เห็นการ์ดแต่ไม่เห็นปุ่ม + 403
· regression `e2e_events` 26 · `e2e_promo` 31 · `e2e_promo_pace` 39 · `e2e_companions` 30 ผ่าน · **ไม่มี migration · ไม่แตะบอท** — `npx wrangler deploy` อย่างเดียว

---

## 📋 รายละเอียดใบ PR ตอนเปิด · 💵 การ์ดราคาซื้อเฉลี่ย + มูลค่าที่แนะนำสั่ง · 📝 ชื่อเต็ม/Description (23 ก.ย. 2569) — `APP_BUILD 2026-09-23a` · `sw dp-v41`

เจ้าของ (ทำต่อจากบัญชีเก่า — อ่าน CLAUDE.md/SKILL.md ก่อนตามที่สั่ง):
1. *"ชื่อที่แสดงมันสั้นๆ อยากได้ชื่อเต็มไปเลย อย่างเข็มก็อยากรู้ว่าเข็มไซส์ไหน อาจเป็น Description ก็ได้"*
2. *"หน้า SKU เพิ่ม card ราคาเฉลี่ย และราคาทั้งหมดที่แนะนำให้สั่งซื้อ = จำนวนแนะนำ × ราคาเฉลี่ย"*
3. *"Feature เปิด PR ดีมาก แต่ขอเพิ่ม Detail ตอนเปิด: Date = Today · Urgency = High · Impact = High · Target date default = Today + Lead time แต่ปรับได้ (เผื่ออยากเปิดไวขึ้น) · Delivery Location = EKW-WHS · Note ด้านล่างระบุ 'สินค้าเร่งด่วนพิเศษ' ทำ textbox ให้พิมพ์ได้ และใส่ target date ลงไปด้วย"*

### 📝 ชื่อเต็ม — ข้อเท็จจริงก่อนแก้: ข้อมูล**มีชื่อเต็มอยู่แล้ว** หน้าเว็บเป็นคนตัด
- `items.name` จากบอท (= `product.product.name` ของ Odoo) มีขนาดอยู่ท้ายชื่ออยู่แล้ว เช่น `Insulin Pen Needle (Size: 32G, Length: 4 mm)` (ตรวจจาก backup.sql 6 ก.ย.) — ที่เห็นสั้นเพราะ `td.name{max-width:320px; text-overflow:ellipsis; white-space:nowrap}` ในตาราง
- **แก้ CSS ไม่แก้ข้อมูล**: `td.name` → `white-space:normal; max-width:380px; min-width:220px` (มือถือ 240/160) ชื่อขึ้นบรรทัดใหม่จนครบ · ไม่ต้องแตะบอท/ฐานข้อมูล
- `descOf(it)` (app.js บนสุด) = `[inv_id] [code] name` = รูปแบบเดียวกับช่อง **Description** ใน Odoo (`[IN000001955] [FM2-80-F02001-04] Needle Microfine (Size: 33G, Length: 4 mm)`) → บรรทัด `📝 Description:` ใต้ `<h2>` ของ drawer (`#drDesc` + ปุ่ม 📋 คัดลอก `#drDescCopy`) และ `title` ของชื่อในตาราง SKU
- ป้าย "ภาพประกอบ: เข็ม / cannula" ใต้กล่องรูป **ไม่ใช่ชื่อสินค้า** — เป็นหมวดไอคอนจาก `icons.js` (ถ้าเจ้าของสับสนอีกให้ชี้ที่บรรทัด Description)

### 💵 การ์ด "ราคาซื้อเฉลี่ย/หน่วย" + "มูลค่าที่แนะนำสั่ง" — 2 fact ท้ายแถบสรุปของ drawer (`#drPxAvg` `#drPxVal` · ขอบซ้ายสี teal)
- ราคา: `po_prices` ของ SKU (code หรือ inv_id) ผ่าน `POST /api/prices/query` → `priceStats()` **ตัวเดียวกับหน้าผู้ขาย** (เฉลี่ยธรรมดาต่อใบ ไม่ถ่วงจำนวน) · แสดง n ใบ · ช่วงวันที่ · ใบล่าสุด + แนวโน้ม · % เทียบ `items.cost` ถ้าต่าง ≥ 5%
- ลำดับที่มา (บอกในการ์ดเสมอ): **เฉลี่ย PO** → ไม่มี PO 12 เดือน = **ต้นทุนในระบบ** (`items.cost` + ป้าย `costSrcTag`) → ไม่มีเลย = `–` ไม่เดา
- มูลค่า = **`r.suggestQty` (ตัวเดียวกับช่อง "แนะนำสั่ง" ข้างๆ) × ราคาข้างบน** (กฎข้อ 1) · ถ้ามีค่าพยากรณ์และ `aiEval().suggestQty` ต่างกัน มีบรรทัด "AI แนะนำ X → ฿Y" ต่อท้าย (ตัวเลข 2 ตัวบนจอเดียวกัน — กฎเดิม 18 ก.ย. ห้ามซ่อนตัวใดตัวหนึ่ง)
- กลไก: `S.px[company|code]` แคช · `loadSkuPrices(it)` ยิงครั้งเดียวตอน `openDrawer` · `renderSummary()` วาดช่องว่างแล้ว `fillPxFacts(it, r)` เติม (เรียกทุกครั้งที่ preview คำนวณใหม่ → แก้ LT ในฟอร์มแล้วมูลค่าเปลี่ยนตาม) · `S.drKey`/`S.drLastR` กันเติมผิด SKU เมื่อโหลดเสร็จหลังปิด drawer
- ต่างจาก `r.suggestValue` ในช่อง "แนะนำสั่ง" (คูณ `items.cost`) โดยตั้งใจ — การ์ดใหม่บอกชัดว่าคูณอะไร

### 📋 รายละเอียดใบ PR — ฝั่ง dp
| ที่ไหน | อะไร |
|---|---|
| `app.js` บล็อก `📋 รายละเอียดใบ PR` (เหนือ `drawerPrDialog`) | `PR_LVL` · `PR_DEFAULT_LOC='EKW-WHS'` · `PR_NOTE_DEFAULT` · `thTodayISO()` (เวลาไทย UTC+7 — **มี `thToday()` อยู่แล้วที่บล็อกอีเมล คนละ format ห้ามชื่อซ้ำ** เจอตอนเทสต์: "Identifier 'thToday' has already been declared" ทั้งแอปไม่ขึ้น) · `isoPlus()` · `prNoteAuto(target)` · `prDetailFields({lt, multi, ltMax})` · `bindPrDetail()` · `readPrDetail({allowEmptyTarget})` · `prDetailText(det)` |
| `drawerPrDialog` | ฟอร์มใต้ช่องเหตุผล: วันที่เปิดใบ (disabled = วันนี้) · Urgency/Impact `<select>` ตั้งต้น high · **Target date `<input type=date>` ตั้งต้น = วันนี้ + `r.lt`** · Delivery Location (datalist EKW-WHS/TLH-WHS) · Note textarea ตั้งต้น `สินค้าเร่งด่วนพิเศษ — ต้องการของภายใน <วัน> (<ISO>)` · แก้ target แล้ว Note ตามวันจนกว่าคนจะพิมพ์เอง (`data-auto`) · `readPrDetail()` โยน Error ถ้า target ว่าง/ผิดรูป/ก่อนวันนี้ หรือ location ว่าง (กล่องยังอยู่ + toast) · ค่าติดไปทุกแถว รวมของพ่วง · สรุปใน `reason` ด้วย (`prDetailText`) |
| `confirmSendPr` (หน้าเสนอซื้อ) | ชุดเดียวกัน `multi:true`: target ตั้งต้น = วันนี้ + **LT มากสุด**ของที่เลือก · **ล้างช่อง = แต่ละแถวใช้ วันนี้ + LT ของตัวเอง** (`detFor(lt)`) |
| `src/index.js` | `PRQ_DETAIL_COLS` = `urgency, impact, target_date, location, pr_note` — `ensurePrQueue()` ยิง `ALTER TABLE ADD COLUMN` แล้วกลืน duplicate (แบบ `ensureForecastCols`) → **ไม่มี migration** ตารางเก่าบน remote ได้คอลัมน์เองตอน request แรกหลัง deploy (ทดสอบแล้วกับตารางเก่าใน local) · `prqLvl()` รับแค่ high/medium/low · `prqDate()` รับแค่ YYYY-MM-DD · location ≤80 · pr_note ≤500 · log `PR_QUEUE_ADD.detail` เก็บชุดที่กรอก |
| แท็บคิว (`renderPrQueue`) | คอลัมน์ใหม่ "รายละเอียดใบ": `U: high` `I: high` (แดงเมื่อ high) · 📅 target · 📍 location · 📝 note (ตัด 60) · แถวเก่า = `–` |
| คู่มือ `#gai` | ย่อหน้า 📋 ในขั้น "ทางลัดเปิด PR" |
- ปุ่มนี้**ยังไม่สั่งอะไรใน Odoo** — สายงาน 2 จังหวะเดิม · dp แค่ส่งค่าไปกับแถวคิว **บอทเป็นคนใส่บนใบ** (ดูหัวข้อถัดไป)

### 📋 รายละเอียดใบ PR — ฝั่งบอท `Auto_Approve_Odoo\odoo\pr_create.py` (แก้แล้วรอบนี้ · ดู CLAUDE.md ของบอท 23/09)
- `queue_detail(rows)` สรุปต่อบริษัท/ใบ: urgency/impact/location = ค่าที่พบบ่อยสุด · targets เรียง · notes ไม่ซ้ำ · `any`
- หัวใบ: `urgency`/`impact` แปลงผ่าน **selection จริงของฟิลด์** (`_sel_key` — `describe()` ขอ attribute `selection` เพิ่ม) ค่าที่ selection ไม่มี = ไม่ใส่ (ใช้ค่าจากใบล่าสุดตามเดิม) · `date_start` = วันนี้อยู่แล้ว · `description` = Note ที่กรอก + `Target date: …` (ถ้า Note ยังไม่มีวันนั้น) + ข้อความบอทเดิม
- บรรทัด: `date_required` = `target_date` ของแถวนั้น (ผิดรูป/ว่าง = วันนี้เหมือนเดิม)
- Delivery Location: `recent_choices(..., want_loc)` ค้น `stock.location` ด้วย `complete_name` แล้ว `name` (บริษัทนั้นหรือกลาง) **ชนะ config/ใบล่าสุด** · ไม่เจอ = ถอยทางเดิม + `⚠ ไม่พบคลังชื่อ “…” ที่คนกรอกใน dp` ในผล
- ผลลัพธ์มี `detail` → ป๊อปอัป `prqResultHtml` บรรทัด 📋 + log `[prq]` · แถวเก่าไม่มีค่า = พฤติกรรมเดิม 100% (มีเทสต์)
- **ต้องรีสตาร์ท RUN.bat** หลังส่งไฟล์ (แก้ pr_create.py / ui/server.py / ui/index.html)

### 🧪 เทสต์ (ผ่านหมด 23 ก.ย. 2569 — รันจริงบน wrangler dev + Playwright ในเครื่อง Claude)
- ใหม่ `scripts/e2e_pr_detail_0923.py` (**33** · บริษัท `PRDTST` ลบเอง · นำเข้า po_prices 100/102/120 → เฉลี่ย ฿107.33 · มูลค่า = suggestQty × 107.33 · แก้ LT แล้วคิดใหม่ · ไม่มี PO → ต้นทุนในระบบ · ไม่มีทั้งคู่ → – · ชื่อเต็มไม่ตัด (ตรวจ computed style + scrollWidth) · Description + ปุ่มคัดลอก · ค่าตั้งต้นครบ · target = วันนี้+21 · Note ตามวัน/ไม่ทับที่คนพิมพ์ · target ก่อนวันนี้ไม่ส่ง · คิว/log/แท็บคิว/คู่มือ)
- regression `e2e_sku_pr` 37 · `e2e_propose` 27 ผ่าน (กล่องส่งเข้าคิวหลายรายการมีฟอร์มใหม่แล้วยังส่งได้)
- ฝั่งบอท ใหม่ `tests\test_pr_detail.py` (**10**) · เดิม `test_pr_create` 43 · `test_pr_location` 8 ผ่าน
- **ไม่มี migration** — `npx wrangler deploy` แล้ว **รีสตาร์ท RUN.bat**
- กับดักที่เจอ: (1) ชื่อฟังก์ชันซ้ำ `thToday` ทำทั้งแอปไม่ขึ้น — `node --check` ไม่จับ (ประกาศคนละที่) ต้องเปิดหน้าเว็บจริงถึงเห็น · (2) `e2e_propose` ต้องรัน `seed_propose_fixtures.py` ก่อน และถ้า DB local มาจาก `seed.sql` (Excel) 3 รหัสนั้นมีสต็อก TLH/สาขาติดมา → กลายเป็นสีน้ำเงิน หน้าเสนอซื้อว่าง ต้อง `UPDATE items SET soh_tlh=0, soh_branch=0, soh_tlh_branch=0, soh_phm=0, po_out_tlh=0, whs_max=0 WHERE company='SLC' AND code IN (…)` ก่อน (DB ของเจ้าของมาจากบอท ไม่ติดปัญหานี้)

### ยังไม่ได้ทำ / คำถามที่ถามเจ้าของไว้ (23 ก.ย. 2569)
- Priority บนหัวใบ (Odoo มี urgency/impact/**priority** 3 ตัว) — dp ส่งแค่ 2 ตัวตามที่ขอ priority ยังมาจากใบล่าสุด
- ราคาเฉลี่ยยังไม่ถ่วงจำนวน (เหมือนหน้าผู้ขาย) · ยังไม่มีในตาราง SKU/CSV (เฉพาะ drawer) · ยังไม่ใช้แทน `items.cost` ที่คูณทั้งเว็บ
- Delivery Location ตั้งต้น EKW-WHS ทุกกรณีตามที่เจ้าของระบุ — SKU คลัง TLH ต้องแก้เองในกล่อง (มี datalist ให้)

---

## 📝 ชื่อเต็มรอบ 2 — ข้อมูลจากบอท**ไม่มี variant จริง** + 🖼 รูปสินค้าจาก Odoo (23 ก.ย. 2569 รอบ 2) — `APP_BUILD 2026-09-23b` · `sw dp-v42`

เจ้าของส่งภาพ: drawer โชว์ `Needle Microfine` แต่ Odoo โชว์ `[IN000001955] [FM2-80-F02001-04] Needle Microfine (Size: 33G, Length: 4 mm)` → *"ชื่อมันยังไม่ขึ้นเลย Explore ให้หน่อย"* และ *"ใน odoo มันมีรูปด้วย เอารูปมาใส่ได้ไหม"*

### ❌ ที่รอบก่อนสรุปผิด (แก้แล้ว — จดไว้กันซ้ำ)
- รอบเช้าดู `backup.sql` เห็น `Insulin Pen Needle (Size: 32G, Length: 4 mm)` แล้วสรุปว่า "ข้อมูลมีชื่อเต็มอยู่แล้ว หน้าเว็บตัด" — **ชื่อพวกนั้นมาจากไฟล์ Excel seed** ไม่ใช่จากบอท
- ของจริง: บอท `master_sync.py` ส่ง `product.product.name` = ชื่อ **template** ล้วน ("Needle Microfine") · ค่า variant (Size/Length/Volume) อยู่ใน **`display_name`** เท่านั้น → SKU ที่บอทเคย sync ทับไปแล้วชื่อสั้นหมด (ดูภาพเจ้าของ)
- **แก้ฝั่งบอท** (`Auto_Approve_Odoo\odoo\master_sync.py`): อ่าน `display_name` เพิ่ม → `full_product_name(p)` ตัด `[รหัส]` นำหน้าออก (regex `^(\s*\[[^\]]*\]\s*)+`) เหลือ `Needle Microfine (Size: 33G, Length: 4 mm)` · display_name ว่าง/สั้นกว่า name = ใช้ name เดิม · เทสต์ `tests\test_image_sync.py` ข้อ 1
- dp **ไม่ต้องแก้อะไรเพิ่ม** — `name` อยู่ใน `ODOO_COLS` UPDATE เดิม ชื่อเต็มจะทับตอนบอทส่ง Master รอบถัดไป (RUN.bat หลังรีสตาร์ท หรือ AURA "dp Stock Sync" เช้าวันรุ่งขึ้น) · ก่อนหน้านั้นหน้าเว็บยังโชว์ชื่อสั้น **ไม่ใช่บั๊กของ dp**
- `descOf(it)` (รอบเช้า) ยังถูก: หลัง sync จะได้ `[IN000001955] [FM2-80-F02001-04] Needle Microfine (Size: 33G, Length: 4 mm)` ตรงกับ Odoo ทุกตัวอักษร

### 🖼 รูปสินค้าจาก Odoo — สายงาน
```
dp  GET /api/import/sku-images/missing?company=SLC  ──►  บอท image_sync.py (ทุกเช้าใน _dp_run_all ต่อจาก price_sync)
      รหัสที่ยังไม่มีรูป (ACTIVE · ทุก whs · inv_id)         │ product มีรูปเอง → /web/image?model=product.product&field=image_1024&width=360
                                                            │ ไม่มี → รูปแนบใบรับของ (stock.picking incoming/done ล่าสุด · ir.attachment image/* รูปแรก)
dp  POST /api/import/sku-images {company, rows:[{code, image(dataURL≤400KB), src}]}  ◄──┘
      → sku_media ทุกแถว whs ของรหัสนั้น **เฉพาะที่ image IS NULL** (ON CONFLICT … WHERE sku_media.image IS NULL) · updated_by = "Odoo (product|receipt <ใบ>) · <team>"
```
- **ไม่ทับรูปที่ทีมอัปโหลดเอง** (ทั้งฝั่ง dp และบอทถามเฉพาะที่ขาด) · ทีมลบ/เปลี่ยนรูปทับได้ตามปกติ บอทจะไม่เอากลับ (เพราะมีรูปแล้ว)
- ภาพที่เจ้าของส่งมาเป็น**รูปแนบในใบรับของ** (REC/EKW-WHS-2509-0103 · 4 รูป = 2 รูปสินค้า + 2 รูปเอกสาร) ไม่ใช่รูปบนการ์ดสินค้า → บอทเอารูป**แรก**ของใบล่าสุด ซึ่ง**อาจเป็นรูปเอกสาร** — drawer จึงติดป้าย `🖼 รูปจาก Odoo (แนบในใบรับของ)` (จาก `updated_by` ขึ้นต้น `Odoo (receipt`) ให้ทีมรู้ว่าควรตรวจ/เปลี่ยน · ปิดทางนี้ได้ที่ `config.yaml → image_sync.receipts: false`
- โควตา D1: เขียนเฉพาะแถวที่ยังไม่มีรูป · บอทจำกัด `max_per_run` 150 รูป/รอบ (รอบแรกหลักพัน SKU ทยอย ~1–2 สัปดาห์) · รหัสที่ไม่มีรูปเลยจำใน `logs\image_sync_skip.json` 30 วัน ไม่ค้นซ้ำทุกเช้า · `/missing` เป็น SELECT 1 ครั้ง/บริษัท/วัน
- ขนาดรูป 360px (เท่ากับ `shrinkImage(f, 360)` ที่คนอัปโหลด) ย่อฝั่ง Odoo ผ่าน `/web/image?width=360&height=360` — **บอทไม่อ่านฟิลด์ `image_*` ผ่าน read** (base64 เต็มทุกตัว payload บวม) ใช้ domain `image_1920 != False` ถามว่า "ตัวไหนมีรูป" แทน
- `/api/import/sku-images/missing` ไม่ต้อง planner (อ่านอย่างเดียว ไม่มีข้อมูลอ่อนไหว) · POST ต้อง planner/import-key · ≤200 รูป/ครั้ง · ตรวจ `data:image/(jpeg|png|webp|gif)` และ ≤400,000 ตัวอักษร (เท่ากับ PUT media เดิม) · log `SKU_IMAGES_IMPORT {rows, written, skipped, unknown}`
- ไม่มี migration (ใช้ `sku_media` เดิม) · ตาราง SKU ขึ้น 📷 อัตโนมัติ (`has_img` จาก JOIN เดิม)

### 🧪 เทสต์ (ผ่านหมด 23 ก.ย. 2569 รอบ 2)
- ใหม่ `scripts/e2e_sku_images.py` (**18** · บริษัท `IMGTST` ลบเอง · ล้างของเก่าตอนเริ่ม): /missing เฉพาะ ACTIVE+ไม่มีรูป · all=1 · import เขียนทุก whs · ไม่ทับรูปทีม · ไม่ใช่รูป/ใหญ่เกิน = 400 · ส่งซ้ำ skipped · log · 📷 ในตาราง · ป้ายใน drawer · รูปทีมไม่ติดป้าย
- regression `e2e_pr_detail_0923` 33 ผ่าน (แก้ media caption ใน `loadMedia`)
- ฝั่งบอท ใหม่ `tests\test_image_sync.py` (**6**: full_product_name · product/receipt/ไม่มี/จับคู่ไม่ได้ · receipts=false · skip+limit · โหลดล้ม · sync_images ครบรอบ+POST แบ่งก้อน) · เดิม master_cost 6 / master_branches 5 / master_sync_ctx 3 / price_sync 12 / pr_detail 10 / pr_location 8 / pr_create 43 ยังผ่าน
- **ไม่มี migration** — `npx wrangler deploy` แล้ว **รีสตาร์ท RUN.bat** (master_sync.py / image_sync.py ใหม่ / server.py / config.yaml) · deploy dp ก่อนเปิดบอท ไม่งั้น `/api/import/sku-images/missing` ตอบ 404 (ชุดนี้ล้มแยก ชุดอื่นไม่กระทบ)
- กับดัก: `whs_guess: 'Both'` ใน odoo-master = whs ชื่อ "Both" (Type) ไม่ใช่ 2 แถว · import ทับไม่เปลี่ยน whs ของแถวเดิม → เทสต์ต้องล้าง `items` ของบริษัททดสอบก่อนเสมอ

### ยังไม่ได้ทำ / ถามเจ้าของ (23 ก.ย. 2569 รอบ 2)
- รูปแนบใบรับของอาจเป็นเอกสาร — ถ้าอยากให้แม่นกว่านี้ ทางที่ถูกคือให้ทีมคลังใส่รูปที่**การ์ดสินค้าใน Odoo** (image_1920) แล้วบอทจะเลือกทางนั้นก่อนเสมอ
- ยังไม่มีปุ่ม "ดึงรูปจาก Odoo ใหม่" รายตัวใน dp (ต้องผ่านรอบบอท) · ยังไม่ดึงรูปให้ SKU INACTIVE (`all=1` มีแต่บอทไม่ใช้)

---

## ⇩ Export หน้านี้ (Excel) + 📧 ส่งเมล — ทุกหน้า (23 ก.ย. 2569 รอบ 3) — `APP_BUILD 2026-09-23c` · `sw dp-v43`

เจ้าของ: *"ทำให้กด Export report ทุกหน้าให้ได้หน่อย พร้อมปุ่มส่งเมลด้วย"*

### ออกแบบ: ทำครั้งเดียวที่ `route()` ไม่แก้ทีละ view
- `mountPageTools(name)` เรียกท้าย `route()` → แถบลอย `#pageTools.page-tools` มุมขวาล่าง (CSS ท้าย app.css · มือถือขยับพ้น bottom nav · `@media print` ซ่อน) · ซ่อนที่ `PAGE_TOOLS_HIDE = import/settings/guide`
- **อ่านจาก DOM ของ `#main` สิ่งที่เห็นอยู่จริง** (`collectPage`) — ไม่คำนวณใหม่ (กฎข้อ 1 ตัวเลขบนจอ = ตัวเลขในไฟล์): หัวเรื่อง `.page-head h2` (ภาพรวมมี hero-band "สวัสดี ทีม…" มาก่อน → ใช้ `PAGE_LABEL` แทน) · ไทล์/การ์ด `.tile .fact .kpi .prtile .stat` (`.l`/`.n|.v`/`.sub|.s`) · ตัวกรองที่เปิดอยู่ (`.seg .on / .prtab.on / .chip.on`) · **ทุก `<table>` ที่มีแถว**
- `cleanTableClone()`: โคลนตาราง → `input/select/textarea` แทนด้วยค่าที่กรอก (ช่อง "จำนวนที่จะสั่ง" ของหน้าเสนอซื้อติดไปด้วย) · ลบ `button svg canvas .spark img` · `<br>` → " · " · เซลล์ที่เป็น `฿1,234` / `1,234.5` แปลงเป็นตัวเลข (ยกเว้น `%`)
- `tableTitle()`: ชื่อชีต = `h2/h3/.card-head` ที่อยู่ก่อนหน้าใกล้สุด หรือ h3 ของ `.card` ที่ครอบ · ซ้ำ = เติมเลข · ตัดอักขระต้องห้ามของ Excel · ≤28 ตัว
- `exportPageXlsx(name)`: SheetJS (vendor เดิม) → ชีต "สรุป" (หัวเรื่อง · เวลา/บริษัท/ทีม/ตัวกรอง · ตารางตัวเลขบนหน้า · รายชื่อตาราง+จำนวนแถว) + 1 ชีต/ตาราง · ไฟล์ `dp_<หน้า>_<YYYY-MM-DD>.xlsx` · **ไม่ยิง API** (ไม่กินโควตา D1 · ไม่มี log — เป็นการอ่าน)
- `pageMailDialog(name)` → `draftMailDialog` เดิม (คัดลอก / เปิดโปรแกรมอีเมล · dp ส่งเองไม่ได้) เพิ่ม 2 อย่างใน `draftMailDialog`: `editableTo` (ช่องผู้รับแก้ได้ · ตั้งต้น `FOCUS_TO`) และ `exportBtn` (ปุ่ม "⇩ Excel ไว้แนบ" กดแล้ว**กล่องยังอยู่** — `openModal` รองรับ `keep: true` แล้ว) · เนื้อหา `pageMailText`: ตัวเลขสำคัญ + ทุกตาราง ≤40 แถว (`หัวคอลัมน์: ค่า · …`) + บอกให้แนบ Excel เอง (mailto แนบไฟล์ไม่ได้) · หัวข้อ `[AURA] <หน้า> · <บริษัท> — <วันที่>`
- `POST /api/notify` รับ kind `PAGE_REPORT` เพิ่ม (log to/subject/scope=ชื่อหน้า/totals {facts,tables,rows})
- หน้ารายการ SKU / ผู้ขาย ยังมี "Export CSV" เดิม (คอลัมน์ครบรวมที่ซ่อน) — ปุ่มลอยเอาเฉพาะคอลัมน์ที่โชว์ · คู่มือการ์ด `#gexport`

### 🧪 เทสต์ (ผ่านหมด 23 ก.ย. 2569 รอบ 3)
- ใหม่ `scripts/e2e_page_export.py` (**26** · ใช้ข้อมูล SLC ใน local ไม่สร้าง/ลบ · ต้องมี `openpyxl` ถึงจะตรวจเนื้อหาไฟล์): ปุ่มมี 7 หน้า/ไม่มี 3 หน้า · ดาวน์โหลด .xlsx จริง · ชีตสรุป · แถวในชีต = แถวบนจอหลังกรอง (100 = 100) · หัวคอลัมน์ครบ · ตัวเลขเป็น number · ค่าที่กรอก 777 ติดไป · กล่องอีเมล ผู้รับแก้ได้ · ปุ่ม Excel กล่องยังอยู่ · log PAGE_REPORT · คู่มือ
- regression `e2e_pr_detail_0923` 33 · `e2e_sku_images` 18 ผ่าน (แก้ `draftMailDialog`/`openModal` แบบ backward-compatible — promo/event mail ไม่ได้รันซ้ำรอบนี้ ถ้าแตะกล่องอีเมลอีกให้รัน `e2e_focus_mail.py`)
- **ไม่มี migration · ไม่แตะบอท** — `npx wrangler deploy` อย่างเดียว

### ข้อจำกัด / ยังไม่ได้ทำ
- กราฟ (Chart.js) ไม่อยู่ในไฟล์ (Excel ได้แค่ตาราง) · drawer ที่เปิดอยู่ไม่รวม (เป็น overlay ไม่ใช่หน้า) · หน้าที่ตารางแบ่งหน้า (pager) ได้เฉพาะหน้าที่เห็น — ถ้าอยากได้ทั้งชุดใช้ Export CSV เดิม
- ส่งอีเมลจริงยังทำไม่ได้จาก dp (ต้องผ่านบอท Odoo `Mailer.send_mail`) — ยังไม่ได้ทำ ต้องถามเจ้าของ (เคยจดไว้ 22 ก.ย.)

---

## 📦 คงเหลือ = Available ของ Odoo (หัก reserved) — ไม่ใช่ On hand (23 ก.ย. 2569 รอบ 4) — `APP_BUILD 2026-09-23d` · `sw dp-v44`

เจ้าของ: *"ใน Odoo มัน Available แค่ 2 แต่ในโปรแกรมโชว์ 6 มันควรโชว์แค่ Available อย่างเดียว"* — Motiva Ergonomix with Qid Full (IN000000576 · TLH): Odoo On hand 6 · Reserved 4 · **Available 2** · dp โชว์ 6 (+1 PO)

### สาเหตุ: อยู่ฝั่งบอท ไม่ใช่สูตร dp
- `master_sync.py` ขั้น 2 อ่าน `stock.quant` ด้วย `read_group` ฟิลด์ `quantity` = **On Hand** (รวมของที่ถูกจองในใบเบิก/ใบส่งที่ยังไม่เสร็จ) → `soh_*` สูงกว่าของที่หยิบได้จริง · dp ไม่รู้เรื่อง reserved เลย
- **แก้ฝั่งบอท**: read_group `["quantity", "reserved_quantity"]` → `soh_* = max(0, quantity − reserved_quantity)` = **Available** ตามคอลัมน์บนหน้า Stock on hand ของ Odoo (ต่อช่อง EKW/สาขา/TLH/PHM) · ส่ง `reserved` = Σ reserved ทุกช่อง เพิ่ม 1 ฟิลด์ · โมดูลไม่มี `reserved_quantity` → ถอยไป On hand แบบเดิม + บอกใน log (ไม่ล้ม) · เทสต์ `tests\test_master_available.py` (2)
- **ฝั่ง dp** (เล็ก): คอลัมน์ `reserved REAL` เข้า `FC_COLS` (ALTER เองใน `ensureForecastCols` — ไม่มี migration) + `ODOO_COLS` (เขียนใน UPDATE เดิม ไม่เพิ่มแถว) + ล้างเป็น NULL ตอน `replace` · drawer การ์ด "สต็อกตามที่เก็บ" เพิ่มช่อง **"จองแล้ว (Odoo)"** พร้อม "On hand = Available + จอง" (แสดงเฉพาะเมื่อ > 0) · คู่มือ "คำศัพท์" แก้บรรทัด Available
- **สูตรทั้งหมดใน calc.js ไม่เปลี่ยน** — `r.available` ยังคือ Σ soh_* แค่ตัวเลขที่บอทส่งมาเป็น Available แล้ว → หลังบอทส่ง Master รอบใหม่ **คงเหลือ/เหลือใช้/สี/แนะนำสั่ง จะเข้มขึ้นทั้งระบบ** (SKU ที่มีของถูกจองจะเหลือน้อยลง → แดง/ส้มเพิ่ม · แนะนำสั่งเพิ่ม) ไม่ใช่บั๊ก
- ตัวเลขเปลี่ยนเมื่อไร: หลัง**รีสตาร์ท RUN.bat แล้วกด 🚀 ส่งขึ้น dp อีกครั้ง** (หรือรอ AURA dp Stock Sync เช้าพรุ่งนี้) — ก่อนนั้นยังเป็น On hand · lot/วันหมดอายุ (`sku_lots`) ยังส่ง qty + reserved แยกตามเดิม ไม่เกี่ยวกัน

### ทดสอบ
- บอท `test_master_available` 2 (6−4=2 · จองเกิน on hand → 0 · fallback) · เดิม master_cost 6 / branches 5 / sync_ctx 3 / image_sync 6 ผ่าน
- dp: ทดสอบมือบน wrangler dev — import odoo-master ที่มี `reserved: 4, soh_ekw: 2` → ตาราง "คงเหลือ" = 2 · drawer "จองแล้ว (Odoo) 4 · On hand 6" · ไม่มี JS error (ไม่ได้เขียนเป็น e2e แยก — ถ้าแตะเรื่องนี้อีกให้เพิ่มลง `e2e_sku_images.py` หรือไฟล์ใหม่)
- **ไม่มี migration** — `npx wrangler deploy` แล้ว **รีสตาร์ท RUN.bat** (master_sync.py) · deploy dp ก่อน ไม่งั้น `reserved` ที่บอทส่งจะถูก dp รุ่นเก่าเมิน (ตัวเลข soh ยังถูกแค่ไม่มีช่องจองแล้ว)

---

## 🏠 ย้ายออกจาก Cloudflare มารันในเครื่อง + 🧭 UI ง่ายขึ้น (30 ก.ย. 2569) — `APP_BUILD 2026-09-30a` · `sw dp-v45`

เจ้าของ (บนเครื่องชั่วคราว → ประกาศเป็นเครื่องหลัก `C:\Users\user\Desktop\SLC`): *"เข้าโปรแกรมไม่ได้ เช็คให้หน่อย"* · *"บ.ไม่ให้ใช้ cloudflare แล้ว ทำเป็น index.html ธรรมดาได้ไหม"* · *"ห้ามเอาข้อมูลไปไว้ข้างนอก · ตอนนี้ใช้คนเดียวบนเครื่องฉัน"* · *"ปรับ UI ให้ดูง่ายกว่านี้ มันดู complicate ไปหน่อย"*

### ทำไมไม่ทำเป็น index.html ไฟล์เดียว (เปิดแบบ file://)
ทั้งแอปพึ่ง server (PIN, ค่าที่ทีมตั้ง, log, คิว PR, **บอทส่งข้อมูลเข้าผ่าน API ทุกเช้า**) — ไฟล์เปล่าจะเหลือแค่ดูตัวเลข แต่ละคนตั้งค่าไม่แชร์กัน (เคยสรุปไว้แล้ว 2 ก.ย.) · จึงทำ **server ตัวเล็กในเครื่อง** แทน Cloudflare: โค้ดเดิมทั้งหมด ฟีเจอร์ครบ ข้อมูลอยู่ในเครื่อง
ทำไมไม่ใช้ `wrangler dev` (ที่ Start-Dashboard.bat เดิมใช้): เป็นซอฟต์แวร์ Cloudflare + ส่ง telemetry ได้ → ตัดทิ้งเพื่อให้ตรงนโยบายชัดๆ

### ไฟล์
| ไฟล์ | อะไร |
|---|---|
| **ใหม่** `server/local-server.mjs` | D1 shim บน `node:sqlite` · static + SPA fallback (แบบ `not_found_handling`) · Node http ⇄ fetch Request/Response · `cf-connecting-ip` = IP จริง · cookie หลายตัวผ่าน `getSetCookie()` · นำเข้า backup ครั้งแรก · สำรองรายวัน · `SESSION_SECRET` ถาวร |
| `Start-Dashboard.bat` | เขียนใหม่ (ASCII ล้วน) — เช็ค Node + `node:sqlite` (ลอง `--disable-warning=ExperimentalWarning` ก่อน ไม่ได้ถอยไป `--experimental-sqlite`) · `npm install --omit=dev` ถ้ายังไม่มี `node_modules\hono` · เปิดเบราว์เซอร์ · รัน local-server |
| `package.json` | ตัด wrangler · `start`/`dev` = local-server · `engines.node >= 22.5` |
| `.gitignore` | `data/` (ฐานข้อมูล/สำรอง/secret = ข้อมูลบริษัท) + ไฟล์ข้อมูล (xlsx/csv/sql/sqlite/pkl) |
| บอท `config.yaml` | `dp.url: http://localhost:8787` (แก้บรรทัดเดียว + คอมเมนต์) |

**กับดักของ shim ที่ระวังไว้แล้ว**: node:sqlite คืน row ไม่มี prototype → spread เป็น object ธรรมดา · bind `undefined`→null, boolean→1/0, object→JSON · error ขึ้นต้น `D1_ERROR:` (โค้ดเดิมเทียบ `/duplicate column/`, `/no such table/` — ข้อความ SQLite เหมือนกัน) · `batch()` = BEGIN/COMMIT/ROLLBACK · statement cache 400 · WAL + busy_timeout 5s

### 🧭 UI ง่ายขึ้น — **ไม่ได้ตัดอะไรทิ้ง** (กฎ: อย่าเอาของออกโดยไม่ถาม)
1. **เมนูซ้ายแบ่ง 4 กลุ่ม พับได้** (`index.html` `.nav-grp` + `initNavGroups()` ใน app.js): **งานประจำวัน** (ภาพรวม · รายการ SKU · เสนอซื้อ · วันหมดอายุ · ผู้ขาย — กางไว้) · **วางแผนพิเศษ** (โปร · งาน · ระบายของ · เบิกรายสาขา) · **วิเคราะห์ & ติดตามผล** (KPI · ความแม่น AI · เสียงหน้างาน · บันทึกสิ่งที่พบ) · **ระบบ** (คู่มือ · ตั้งค่า · Log) — 3 กลุ่มหลังพับไว้ · หน้าที่เปิดอยู่กางกลุ่มตัวเองเสมอ (`route()`) · จำใน `localStorage dp.navOpen` (try/catch) · มือถือ: หัวกลุ่มซ่อน ลิงก์ทั้งหมดโชว์เหมือนเดิม (`display:contents`)
   - `.sidebar nav a` ยังเป็นลูกของ `nav` → `route()`/สไตล์เดิมใช้ได้ · เพิ่มเมนูใหม่ให้ใส่ในกลุ่มที่เหมาะ
2. **ตัวกรองเพิ่มเติมพับได้** หน้า **ภาพรวม** และ **รายการ SKU** (`advToggle`/`advOpen`/`bindAdvToggle`/`updAdvCount` + `skuAdvCount`/`dashAdvCount` เหนือ `viewDashboard`)
   - แถวบนเหลือ: (SKU) ค้นหา · บริษัท · คลัง · สี · Status · Class · ⚙ ตัวกรองเพิ่มเติม · ล้าง / (ภาพรวม) บริษัท · คลัง · สี · ⚙ · ล้าง
   - ในกล่องพับ: (SKU) รูปแบบ · trend · Supplier · Auto PO · อยู่ที่สาขาเท่านั้น · PO เกินกำหนด · คลังน้อยกว่าการใช้ / (ภาพรวม) Class · Status · Supplier · Auto PO · ACTIVE/INACTIVE + ป้ายตัวกรองที่มองไม่เห็น (abc/usageGap/poLate)
   - **มีตัวกรองติดอยู่ในกล่องพับ = กางให้เองเสมอ + ป้ายตัวเลขบนปุ่ม** (กันเคส 7 ก.ย. "ตัวเลขหายเงียบๆ เพราะตัวกรองค้าง") · จำสถานะเปิด/ปิดใน `S.adv` ระหว่างเปิดหน้า
   - ⚠️ ถ้าเพิ่มตัวกรองใหม่ในกล่องพับ ต้องเพิ่มใน `skuAdvCount`/`dashAdvCount` ด้วย ไม่งั้นกรองอยู่แต่กล่องปิด = ตัวเลขหายเงียบๆ อีก
3. ยังไม่ได้แตะ: ไทล์ 11 ใบของหน้าภาพรวม · drawer SKU · หน้าอื่นๆ — **ถามเจ้าของว่าหน้าไหนยังยาก** ก่อนรื้อต่อ

### เทสต์ 30 ก.ย. 2569 (รันบน local-server ในเครื่อง Claude + Playwright)
- ทุก 17 หน้า เปิดได้ ไม่มี JS error (ข้อมูลจริงจาก backup 10 ก.ย. · 2,711 SKU)
- UI 13 ข้อ: กล่องพับซ่อนตั้งต้น · กดแล้วกาง · ติ๊ก PO เกินกำหนด → ป้าย 1 + กรองจริง · สลับหน้ากลับมายังกาง · ล้างแล้วป้ายหาย · กลุ่มเมนูพับ/กาง · หน้าที่เปิดกางกลุ่มเอง · reload จำได้ · ภาพรวม select Auto PO แล้วยังกาง · มือถือเห็นเมนูครบ
- `e2e_phase2.mjs` 26/27 (ข้อที่ตกเป็นสมมติฐานของเทสต์กับข้อมูลจริง) · บอท `DpClient` (PIN Sync Bot) login + `/api/import/lots` replace + `/api/lots?days=all` ผ่าน

---

## 🧩 รอบ 30 ก.ย. 2569 (บ่าย) — แท็บตาย · ปุ่ม Publish ออก · บริการสาขา × ของที่เบิก · คู่มืออัปเดตรายวัน — `APP_BUILD 2026-09-30b` · `sw dp-v46`

เจ้าของ: *"เอาปุ่ม Publish Dashboard ออก · repo ใหม่ DPM · Tab AI / วันหมดอายุ / ระบายของ / เบิกสาขา ตาย · อยากรู้แต่ละสาขามี Service อะไรจาก JO Master แล้วเทียบกับของที่เบิก · คู่มือ daily update ใน PowerShell"*

### "แท็บตาย" — ไม่ใช่บั๊กโค้ด แต่ข้อมูลไม่เคยเข้าเครื่องนี้
- `Auto_Approve\logs\dp_push.log` ของเจ้าของ: บอทยิง `http://localhost:8787` แล้ว **connection refused** (11:57 และ 14:05) = ตอนนั้นหน้าต่าง Start-Dashboard ปิดอยู่ → ไม่มี lot / branch_json / Master รอบใหม่ → วันหมดอายุ · ระบายของ · เบิกรายสาขา ว่าง · แท็บ AI ว่างเพราะ **ยังไม่เคยรัน `push_to_dp.py` เข้าเครื่องนี้** (backup 10 ก.ย. ไม่มี fc_*)
- แก้: **บอทเปิด dp ให้เอง** (`RUN.bat` เช็คพอร์ต 8787 แล้วเปิด `Start-Dashboard.bat nobrowser` · `_dp_run_all` เรียก `ensure_dp_up()` ก่อนส่ง รอ ≤60 วิ ไม่ขึ้น = error ชัดเจน) · `ml/push_to_dp.py` + `pull_from_dp.py` ค่าเริ่มต้น URL = localhost
- **แถบเหลือง `staleBanner()`** บนทุกหน้า (ยกเว้น guide/settings/import/logs): บอกว่าขาดอะไร — ข้อมูล Odoo ไม่เคยเข้า/เก่ากว่า 2 วัน (`odooLast` = `MAX(imports.ts) WHERE source LIKE 'odoo%'` ส่งมากับ `/api/items`) · ไม่มี lot (หน้า expiry/clearance/dashboard/skus) · ไม่มีค่าพยากรณ์ (propose/stats/dashboard/kpi) · ลิงก์ไปคู่มือ `#gdaily`
- `Start-Dashboard.bat nobrowser` = ไม่เปิดเบราว์เซอร์ (บอทใช้)

### 🩺 บริการของสาขา (JO Master) × ของที่เบิก (Odoo)
| ที่ไหน | อะไร |
|---|---|
| `scripts/export_branch_services.py` | อ่าน `Project\Rental\data\Jo_Master_data.parquet` (dedupe jobUUID · Status Active · Branch "004-CLP" → CLP) + `Project\BOM_COGS\public\margin_data.json` → ต่อสาขา: `services[{id,name,s[],v[],bom}]` (s = หน่วยบริการ, v = เคส) + `expect{key:{label,codes,alt,uom,q[],val,qsrc,via}}` + `bom_cover` · q ต่อหน่วยบริการ = `bom.cost ÷ materials[code].unit_cost` (qsrc cost) ไม่มีต้นทุน → ช่อง qty (qsrc qty = ≈ประมาณ) · per_session ใช้ v · 12 เดือนที่ปิดแล้ว · `--dry` เขียน `data/branch_services_preview.json` · ส่ง 5 สาขา/ครั้ง (replace ก้อนแรก final ก้อนท้าย) · stdlib + pandas/pyarrow |
| `src/index.js` | ตาราง `branch_services (company, branch, months_json, data_json, updated_at)` สร้างเอง · `POST /api/import/branch-services` (planner) · `GET /api/branch-services?company=` (สรุป) · `GET /api/branch-services/:co/:branch` (+ `actual` = items.branch_json รวมทุก location ที่ `loc.split('/')[0].split('-')[0] === branch`) |
| `app.js` | `renderBranchServices(box, co, branch)` ต่อท้ายการ์ดรายละเอียดสาขา (`#brSvc`) · `renderBranchSvcList()` ในหน้าว่างของแท็บเบิกรายสาขา (ดูบริการได้ก่อน Odoo มา) · `BSV` state · ตัดสิน `BSV_LO 0.7 / BSV_HI 1.3`: ✅ สอดคล้อง · ⬆ เบิกเกิน · ⬇ เบิกน้อยกว่า · ❓ เบิกแต่ไม่มีบริการ · ⚠ มีบริการแต่ไม่เบิก · คะแนน = มูลค่าที่สอดคล้อง ÷ มูลค่ารวม · เรียงตาม "ต่าง ≈ บาท" · เทียบเฉพาะเดือนที่อยู่ทั้งใน JO และ `branchSummary.months` |
- ข้อควรระวังที่เขียนไว้บนหน้าแล้ว (ห้ามเอาออก): BOM เป็นสูตรมาตรฐาน · รหัสสาขา JO ต้องตรงกับ prefix location ของ Odoo (CLP-CNI → CLP) · ของใช้ทั่วไปที่ BOM ไม่ใส่จะตกเป็น ❓
- ทดสอบ: import 6 สาขาจาก preview + seed branch_json 38 SKU ของ CBN → KPI/ตัวกรอง 5 ผล/ลิงก์ drawer ทำงาน · 17 หน้าไม่มี JS error

### 🗓 คู่มือ `#gdaily` — คำสั่ง PowerShell ประจำวัน/เดือน (ไม่มี PIN จริงในหน้า — ใช้ `<PIN>`)
① ทุกเช้า RUN.bat (เปิด dp ให้เอง) ② ต้นเดือน `ml\run_all.py` + `push_to_dp.py --pin <PIN> --company SLC` (Lumie หน้าต่างใหม่) ③ หลัง JO ปิดเดือน `python scripts\export_branch_services.py --pin <PIN>`

### Git
repo ใหม่ `https://github.com/veerachai17449/DPM.git` (history สะอาด — orphan branch) · repo เก่า `Demand_Planning` ให้เจ้าของลบเองที่ GitHub Settings → Danger Zone · `.gitignore` กันแค่ไฟล์ข้อมูล (`data/`, xlsx/csv/sql/sqlite/pkl/parquet)

---

## 📝 รอบ 2 ต.ค. 2569 — หมายเหตุทีมเปลี่ยน status · MOQ บนการ์ด · พร้อมใช้แยกคลัง/สาขา · SD + ความแม่น AI · ราคา PO 4 ใบ · จุดวันนี้บนกราฟ — `APP_BUILD 2026-10-02a` · `sw dp-v47`

เจ้าของ (อ่าน CLAUDE.md/SKILL.md ก่อนตามที่สั่ง): (2) การ์ด MOQ ใส่เองได้ (3) พร้อมใช้แยกคลัง EKW / สาขา บนการ์ด (4) หมายเหตุแปลกๆ เช่น "Operation ไม่ให้สั่ง / ใช้ของทดแทน" — ใส่หมายเหตุ + save แล้ว **status เปลี่ยน** (วิกฤต → ปกติ) ระบุ**วันที่ + ชื่อผู้ใส่** จาก list `[Vee, Hongta, Reen, Adinan]` (5) การ์ด SD + ความแม่น AI "มั่นใจ xx%" (8) ราคาเฉลี่ย PO + **เลข PO อ้างอิง** แยก 4 การ์ด Max / Min / Mean / Mode (9) จุด "วันนี้" บนเส้นกราฟ ROP

### 📝 หมายเหตุทีม (การ์ดบนสุดคอลัมน์ขวาของ drawer `#drNotes`)
| ที่ไหน | อะไร |
|---|---|
| `src/index.js` | ตาราง **`sku_notes`** (id AUTOINCREMENT, company, whs, code, author, text, status, team, created_at) สร้างเองใน `ensureNotesTable()` — **ไม่มี migration** · `GET/POST /api/items/:co/:whs/:code/notes` · `DELETE …/notes/:id` (planner · ข้อความเดิมเก็บใน log `SKU_NOTE_DEL`) · ย้าย Type แล้วย้าย `sku_notes` ตามด้วย |
| POST | ตรวจ `author ∈ settings.global.noteAuthors` (ค่าตั้งต้นใน `calc.js DEFAULT_SETTINGS.noteAuthors`) · text 1–1000 · `status ∈ '' OK HOLD PLAN WAIT_PO AUTO` · มี status → upsert `sku_settings.manual_status` (AUTO = NULL) **ไม่แตะ settings_json / note / updated_by** (updated_by โชว์ใต้กล่อง 💬 — เคยทำให้กล่องความคิดเห็นขึ้นชื่อผิด) · log `SKU_NOTE` |
| `/api/items` | แนบ `it.nt = {id, author, text, status, at, n}` = หมายเหตุล่าสุดต่อ SKU |
| `app.js` | `NOTE_ST` `NOTE_OVR=['OK','HOLD']` `NOTE_QUICK` `noteAuthors()` · **`teamOvrOf(it, manual)`** = หมายเหตุล่าสุดมี status OK/HOLD **และ** manual_status ตอนนี้ตรงกัน · **`applyTeamOvr(it, r)`** แดง/ส้ม/เหลือง → `r.level='green'`, `suggestQty=0`, เก็บ `r.ovrFrom` `r.ovrQty` `r.ovr` · เรียกใน `recompute()` **หลังรวมกลุ่มทดแทน** และใน `preview()` ของ drawer |
| ผลทั้งเว็บ | ทุกหน้าที่ใช้ `x.r.level` เห็นเป็นปกติ · chip `ปกติ (ทีมยกเว้น)` + กล่องสรุปโชว์ **"ระบบคำนวณได้ วิกฤต … ระบบแนะนำสั่ง N"** เสมอ (ห้ามซ่อนตัวเลขระบบ) · หน้าเสนอซื้อ (AI) ข้าม SKU ที่ `teamOvrOf` · ไอคอน 📝 ในตาราง (ภาพรวม top-15 + รายการ SKU) |
| ยกเลิก | บันทึกหมายเหตุใหม่ status "↩ กลับไปตามระบบ" (AUTO) หรือเปลี่ยนช่อง "Status ที่ทีมตัดสินใจ" เป็นค่าอื่น (manual ไม่ตรง → หยุดเอง) หรือรีเซ็ต SKU |
| ตั้งค่า | ช่อง "📝 รายชื่อผู้ใส่หมายเหตุทีม" (คั่นด้วย ,) → `PUT /api/settings {noteAuthors: [...]}` |
- PLAN / WAIT_PO มากับหมายเหตุ = เปลี่ยนป้าย status อย่างเดียว ไม่เปลี่ยนสี (ตามกติกาเดิมของ manual_status)
- ช่อง `remark` (หมายเหตุชีท) ในการ์ดข้อมูลหลัก**ยังอยู่** และมีข้อความเดิมจากชีท เช่น `22-6-26 OPS แจ้งว่ายังไม่ต้องสั่ง` — ไม่ได้ย้ายเข้า sku_notes อัตโนมัติ (ถามเจ้าของแล้วในรอบนี้)

### การ์ดสรุป drawer (`renderSummary`) — ตอนนี้ 16 ใบ 4×4
แถว 1 ใช้เฉลี่ย · **พร้อมใช้ (+PO)** (บรรทัดย่อย 🏭 คลัง EKW/TLH = `r.sohMain` · 🏬 สาขา = `r.sohBranch` = Branch+TLH-Branch+PHM · "(ไม่นับ)" ถ้า includeBranch=false) · เหลือใช้ · ควรสั่งภายใน
แถว 2 ROP · Order-up-to · แนะนำสั่ง · รูปแบบการใช้
แถว 3 **SD** (`r.stats.std` · AVG ± 1 SD · CV) · **🎯 ความแม่นของ AI** `#drAiAcc` · **MOQ** `#drMoq` · มูลค่าที่แนะนำสั่ง `#drPxVal`
แถว 4 **ราคา PO** `#drPxAvg` (Mean) `#drPxMax` `#drPxMin` `#drPxMode` — คลิกใบไหนก็เปิด `priceHistoryDialog`
- **ความแม่น AI** (`fillAiAcc`) = `btSkuAcc(s,'p',M)` จาก `public/data/backtest_detail.json` ของ SKU นั้น (whs ตรงก่อน) — **สูตร WAPE เดียวกับการ์ดโมเดล** + เทียบสูตรเดิม (a) และ naive (n) + chip ความมั่นใจจาก `confOf()` · ติดลบโชว์ `< 0%` (ค่าจริงอยู่ใน title) · ไฟล์มีแค่ SLC → Lumie บอกว่ายังไม่มีผลทดสอบ · ไม่อยู่ในชุดทดสอบ = บอกตรงๆ
- **MOQ** (`bindMoqFact`) planner พิมพ์ + บันทึก/Enter → `PUT /fields {moq}` (TEAM_FIELDS ตัวเดิม) → `recompute()` → `route()` + เปิด drawer ใหม่ · viewer เห็นตัวเลขอย่างเดียว
- **ราคา PO**: `priceStats()` เพิ่ม `maxL` / `minL` (บรรทัดที่เป็นราคานั้น · เท่ากัน = ใบล่าสุด) และ `mode = {v, n, pos[]}` (ปัด 2 ตำแหน่ง · ไม่มีราคาซ้ำ = null → การ์ดบอก "ราคาไม่ซ้ำกันเลย" + ใบล่าสุด · เสมอ = ราคาที่ซื้อล่าสุด) · Mean บอก PO ใบล่าสุด · `avgPxOf()` คืน `lines` ด้วย
- กราฟ Stock runway (`drawProjection` → plugin `todayLine`): **วงกลมบนเส้นสต็อกที่วันนี้** สีตามโซน (แดง < Safety · ส้ม < ROP · เขียว · ม่วง > Max) + ป้าย `วันนี้ N · ต่ำกว่า/เหนือ ROP X`

### 🧪 เทสต์ (2 ต.ค. 2569 — local-server พอร์ต 8799 + Playwright บน DB จาก backup)
API 9 ข้อ (author ผิด/ข้อความว่าง/status ผิด 400 · ไม่มี SKU 404 · ไม่มี status ไม่แตะ manual · OK → manual OK · รายการ/`it.nt` · log) · UI 21 ข้อ (ยกเว้นแล้วเขียว + เหตุผล + สีระบบ · 16 การ์ด · แยกคลัง/สาขา · Max 120 PO-T1 / Min 90 PO-T3 / Mode 100 ซ้ำ 2 / Mean 104 · กดการ์ด → กล่องประวัติ, Esc ไม่ปิด drawer · MOQ 25 → แนะนำสั่งปัดเป็น 25 · AUTO → กลับวิกฤต · HOLD ผ่านปุ่มลัด → เขียว แนะนำ 0 · เปลี่ยน dropdown เป็น PLAN ใน preview → การยกเว้นหาย · ไอคอน 📝 · คู่มือ `#gnote` · ตั้งค่ารายชื่อ) · smoke 17 หน้า error 0
· สคริปต์ชั่วคราวอยู่ใน scratchpad ของ Claude (ไม่ได้ commit)

### ไฟล์ที่แก้
`src/index.js` · `public/js/app.js` · `public/js/calc.js` (noteAuthors) · `public/css/app.css` · `public/sw.js` (dp-v47) · CLAUDE.md · SKILL.md — **ปิดหน้าต่าง Start-Dashboard แล้วเปิดใหม่** (แก้ src/) แล้ว F5

---

## 📥 รอบ 3 ต.ค. 2569 — ย้ายหมายเหตุชีท · วันหมดอายุการยกเว้น · การ์ด/ตัวกรอง "ทีมยกเว้นอยู่" · ความแม่น AI ของ Lumie — `APP_BUILD 2026-10-03a` · `sw dp-v48`

เจ้าของ (อ่าน CLAUDE.md/SKILL.md ก่อน): (2) ย้ายข้อความเดิมในช่อง "หมายเหตุ" ของชีท (เช่น `22-6-26 OPS แจ้งว่ายังไม่ต้องสั่ง`) เข้ารายการหมายเหตุใหม่**ทั้งหมด** (3) ความแม่น AI ของ Lumie — รันด้วย (4) วันหมดอายุของการยกเว้น เช่นถึงสิ้นเดือนแล้วกลับไปตามระบบเอง (5) การ์ด/ตัวกรอง "ทีมยกเว้นอยู่ N ตัว" ในภาพรวม

### 📥 ย้ายหมายเหตุชีท → `sku_notes` (`migrateSheetRemarks()` ใน `src/index.js`)
- รัน**ทุกครั้งที่โหลด `/api/items`** (ทั้ง ACTIVE/INACTIVE) — ไม่มีคำสั่งให้รัน · ไฟล์ Master ที่นำเข้าทีหลังก็ถูกย้ายเอง
- ต่อ SKU: `remark` → ข้อความเดิม · `update_note` → `[หมายเหตุการอัปเดต] …` · author **`ชีทเดิม`** (สงวน — POST ใช้ชื่อนี้ไม่ได้) · `team='migrate'` · status ว่าง
- วันที่: `noteDateFromText()` อ่าน d-m-yy / d/m/yyyy ที่ต้นข้อความ (ปี 2 หลัก ≥60 = พ.ศ. · ปี >2400 = พ.ศ.) · วันไม่จริง/อนาคต → เวลาที่ย้าย · เก็บเป็นเที่ยงวันเวลาไทย (`T05:00Z`)
- ข้อความเดียวกันที่มีแล้วใน SKU นั้น = ข้าม · ย้ายแล้ว `UPDATE items SET remark=NULL, update_note=NULL` · log `NOTES_MIGRATE {skus, added, sample ≤300 ค่าเดิม}`
- DB ทดสอบ (backup 10 ก.ย.): **1,009 SKU → 1,231 หมายเหตุ** ใช้ 0.3 วินาที · ข้อความส่วนมากเป็นข้อมูลอ้างอิง (`1Box=60Tab`, `old IN000000351`) ไม่ใช่การตัดสินใจ — เจ้าของสั่งย้ายทั้งหมดเอง
- **หมายเหตุที่ใช้คิดสถานะ (`it.nt`) = id มากสุดที่ไม่ใช่ `migrate`** (ไม่มีเลยค่อยใช้ migrate) → ชีทนำเข้าใหม่ไม่ทับการยกเว้นที่ทีมตั้งไว้ (มีเทสต์)
- หน้าเว็บ: ช่อง หมายเหตุ/หมายเหตุการอัปเดต **ถอดออกจากการ์ดข้อมูลหลัก + กล่อง "แก้ค่าหลายตัว"** (ถ้าปล่อยไว้ คนพิมพ์แล้วจะถูกย้ายไปเป็นชื่อ "ชีทเดิม") · บรรทัด "หมายเหตุชีท" ในการ์ดสต็อกถอดออก · CSV เปลี่ยนเป็น `Team note (latest)` / `by/date` / `exemption until` · TEAM_FIELDS ฝั่ง API **ยังรับ** remark/update_note (เผื่อของเก่า) แต่จะถูกย้ายรอบโหลดถัดไป
- รายการหมายเหตุในการ์ดเรียงตาม `created_at` · ป้าย `📥 ย้ายจากชีท` · ป้าย "ใช้อยู่" = แถวที่เป็น `it.nt`

### ⏰ วันหมดอายุของการยกเว้น
- `sku_notes.until` (YYYY-MM-DD · `ALTER TABLE ADD COLUMN` ใน `ensureNotesTable` กลืน error ซ้ำ) · POST รับ `until` เฉพาะ OK/HOLD (status อื่น = null) · ต้อง ≥ วันนี้เวลาไทย (`thTodayISO()` UTC+7) · ว่าง = ไม่หมดอายุ
- หน้าเว็บ `NOTE_UNTIL`: **สิ้นเดือนนี้ (ตั้งต้น)** · สิ้นเดือนหน้า · 7 วัน · 30 วัน · เลือกวันเอง · ไม่หมดอายุ (`noteUntilISO()`) · ช่องเปิดเฉพาะตอนเลือก ✅/⛔
- หมดอายุ (until < วันนี้): `/api/items` ใส่ `nt.expired` และถ้า manual_status ยังเป็นค่าของหมายเหตุ → **`UPDATE sku_settings SET manual_status=NULL` จริง** + log `SKU_NOTE_EXPIRED` + ส่ง manual_status null · `teamOvrOf()` เช็ค until ซ้ำฝั่งเบราว์เซอร์ (เปิดค้างข้ามคืน) · การ์ดหมายเหตุโชว์กล่องเหลือง "หมดอายุเมื่อ …"
- ข้อความ `untilTxt()` = "ใช้ถึง 9 ต.ค. 69 (อีก 7 วัน)" — **ชื่อ `daysUntil` มีอยู่แล้ว (โปรพิเศษ) จึงใช้ `noteDaysLeft`** (`node --check` จับชื่อซ้ำระดับ function declaration ได้รอบนี้)

### ✎ การ์ด/ตัวกรอง "ทีมยกเว้นอยู่"
- ภาพรวม: kpi แรก `data-go="teamOvr=1"` = จำนวน `teamOvrOf(it)` · ระบบว่าวิกฤต/ใกล้หมด (`r.ovr`) · หมดอายุใน 7 วัน · ไม่มีวันหมดอายุ — กดแล้วไปรายการ SKU ที่กรอง
- `S.f.teamOvr` ใน `filtered()` · checkbox `#fTeamOvr` ในตัวกรองเพิ่มเติมของรายการ SKU · ป้าย × ในภาพรวม · นับใน `skuAdvCount`/`dashAdvCount`

### 🎯 ความแม่น AI ของ Lumie
- ฝั่ง ml (`Demand_Planning\ml`): `run_all.py` เขียน **`bt_final.company`** หลัง run_backtest และเรียก `export_backtest_detail.py --company <DP_COMPANY|SLC>` ท้ายรอบเอง (ล้มได้ ไม่ทำให้ run_all ล้ม) · `export_backtest_detail.py`: ไม่ใส่ `--out` → SLC = `backtest_detail.json` · อื่น = **`backtest_detail_<company ตัวเล็ก>.json`** · ถ้า `--company` ไม่ตรง `bt_final.company` → ปฏิเสธ (ต้อง `--force`) กันผล Lumie ไปติดป้าย SLC
- ฝั่ง dp: `loadBtCo(co)` (SLC = `loadBtDetail()` เดิม) · เช็ค content-type + `_meta.company` ต้องตรง · ไม่มีไฟล์ = "ยังไม่มีผลทดสอบย้อนหลังของ Lumie — รัน run_all.py" · Lumie มีป้าย **ประวัติสั้น** (ข้อมูล Lumie เริ่ม มิ.ย. 2569 — backtest 7 รอบส่วนใหญ่เป็นช่วงที่ยังไม่มีการใช้ อย่าตีความตัวเลขเกินจริง)
- `loadBtDetail()` เปลี่ยนเป็นเก็บ promise (`BT.p`) — เรียกซ้อนแล้วรอผลเดียวกัน (เดิมคืน null ระหว่างโหลด)
- **Claude รันโมเดลแทนเจ้าของไม่ได้** (ไม่มี shell บนเครื่อง และห้ามเอาข้อมูลออกนอกเครื่อง) → เจ้าของรันเอง: pull_from_dp Lumie → ตั้ง env → run_all (คำสั่งอยู่ในคู่มือ #gdaily) · ครั้งถัดไปบอท AURA `monthly_forecast.py` ทำให้เองทุกเดือน (run_all ส่งออกให้แล้ว)

### 🧪 เทสต์ (3 ต.ค. 2569 · local-server 8798 · DB จาก backup)
API 19 (ย้ายครบ + DB ว่าง · วันที่ 22-6-26 → 2026-06-22 · รันซ้ำไม่ซ้ำ · ชีทใส่ข้อความเดิมกลับ = ไม่เพิ่ม + ล้างอีก · log · until อดีต 400 · ชื่อสงวน 400 · until วันนี้ผ่าน · ชีทใหม่ไม่ทับหมายเหตุทีม · หมดอายุ → manual null ทั้ง response/DB + log · HOLD ไม่มี until · PLAN ไม่เก็บ until) · UI 13 (kpi · กดแล้วกรอง 1 แถว + checkbox · ป้ายย้ายจากชีท/ใช้อยู่ · ช่อง until ปิด/เปิด/เลือกวันเอง · บันทึก 7 วัน → สรุปขึ้น "อีก 7 วัน" · คำแนะนำในการ์ดข้อมูลหลัก · Lumie 93% + ประวัติสั้น จากไฟล์ทดสอบ · Lumie ที่ไม่อยู่ในชุด · คู่มือ) · smoke 17 หน้า error 0 · `export_backtest_detail.py` ทดสอบด้วย pkl ปลอม (Lumie → `_lumie.json` · สั่ง SLC ตอน marker เป็น Lumie → ปฏิเสธ exit 1)

### ไฟล์ที่แก้
dp: `src/index.js` · `public/js/app.js` · `public/sw.js` (dp-v48) · CLAUDE.md · SKILL.md · ml: `run_all.py` · `export_backtest_detail.py` · CLAUDE.md · SKILL.md — ปิด/เปิด Start-Dashboard ใหม่ (แก้ src/)


---

## 🏆 รอบ 4 ต.ค. 2569 — กระดานคะแนน AI (ให้คะแนนทุกเดือน + แชมป์/ผู้ท้าชิง) · ชิป 🎯 บอกใครแม่นกว่า · แก้ ml ที่ทำให้ผล Lumie เป็นของ SLC — `APP_BUILD 2026-10-04a` · `sw dp-v49`

เจ้าของถาม: *"Accuracy ไม่ถึง 50% พอไหม · ทำ Reinforcement ให้เรียนรู้ไปเรื่อยๆ และให้ score ได้ไหม"* → แนะนำ **ไม่ทำ RL** (ข้อมูลรายเดือนสั้น 12 เดือน · ผลตอบกลับช้าตาม LT · การตัดสินใจของคน (HOLD/สั่งจริง) ปนอยู่) → ทำ **วงจรให้คะแนน + champion/challenger** แทน · เจ้าของสั่ง "ทำต่อได้เลย และสอนวิธีให้คะแนน"

### ข้อมูล (`src/index.js`)
- ตาราง **`fc_history (company, month, code, fc, mult, abc, seg, pushed_at, team)`** PK `(company, month, code)` · `ensureFcHistory()` สร้างเอง (ไม่มี migration)
- `/api/import/forecast` เก็บสำเนาทุกครั้งที่ push (ก้อน `replace` = ลบเดือนเดิมของบริษัทนั้นก่อน · ล้มได้ ไม่ทำให้การส่งค่าพยากรณ์ล้ม) — **เหตุผล: `items.fc_*` เก็บแค่รอบล่าสุด ถ้าไม่เก็บแยกจะไม่มีวันรู้ว่าเดือนที่แล้ว AI ทายไว้เท่าไร**
- `GET /api/fc-history?company=` → `{months:[{month,n,pushed_at}], rows:[[month, code, fc, abc]]}` (ทุก role อ่านได้)
- ไม่ seed จากค่าพยากรณ์ที่ค้างใน items โดยตั้งใจ — ค่าที่ push 2 ต.ค. 2569 ของ SLC เป็นพยากรณ์จากข้อมูล Excel เก่า (เดือน ส.ค.) แต่ส่งเป็น ต.ค. (ดูหัวข้อ ml ข้างล่าง) → **ประวัติเริ่มจาก push รอบแรกหลังอัปเดตนี้**

### ตรรกะ `public/js/score.js` (ใหม่ · ไม่มี DOM · import ได้ทั้ง browser/Node)
- `liveRows(hist, items, months)` = แถวคะแนนจากของจริงที่ส่งไป: y = `it.u[เดือนนั้น]` · old = เฉลี่ย ≤12 เดือนก่อนหน้า (แบบเดียวกับคอลัมน์ `a` ของ backtest) · naive = เดือนก่อนหน้า · เดือนที่ยังไม่อยู่ใน `monthsOf(co)` = `pending` (รอให้คะแนน) · จับคู่ด้วย code แถวแรก (dp จับคู่ fc ด้วย company+code)
- `btRows(bt, abcByCode)` = แถวคะแนนจาก `backtest_detail*.json` (y/p/a/n)
- `buildScore(rows)` → `byMonth` (ทุกเดือน) + `total`/`byAbc`/`bySku` (**SC_WINDOW = 3 เดือนล่าสุด**) · ความแม่น = **WAPE ตัวเดียวกับทั้งระบบ** (ห้ามเปลี่ยนเป็น MAPE) · Bias = Σ(ทาย−จริง)/Σจริง · FVA = AI − สูตรเดิม · ชนะรายเดือน = ใครพลาดน้อยสุด (เสมอ = AI)
- **แชมป์รายกลุ่ม** `championOf`: ผู้ท้าชิงต้องชนะ AI ≥ **2 จุด** (`SC_MARGIN`) · **แชมป์รายตัว** `skuChampion`: ≥ **10 จุด** + ใช้จริงรวม ≥ **6 หน่วย** + ชนะรายเดือนมากกว่า AI + ข้อมูล ≥ 3 เดือน — **ทดสอบกับผลจริง SLC 885 SKU: เกณฑ์ 2 จุด = แนะนำเปลี่ยน 543 ตัว (61% = noise) · เกณฑ์เข้ม = 147 ตัว (17%)** ห้ามลดเกณฑ์รายตัวโดยไม่ทดสอบซ้ำ
- `gradeOf(acc, fva)`: A ≥75% · B 60–75 · C 40–60 · D <40% **หรือแพ้สูตรเดิมเกิน 2 จุด**
- กระดาน**แค่แนะนำ** — ไม่เปลี่ยน ROP/แนะนำสั่ง (คุมด้วยสวิตช์ useForecast เดิม)

### หน้าเว็บ (`app.js` · `SC` state · `viewScore`/`renderScore`/`scHowto` · เมนู `#/score` ในกลุ่ม "วิเคราะห์ & ติดตามผล")
- 2 แหล่ง **ห้ามรวม**: ✅ ของจริงที่ส่งไป (fc_history) · 🧪 ทดสอบย้อนหลัง (`loadBtCo`) · ดูทีละบริษัท (ALL → บริษัทแรก + callout)
- kpi 5 ใบ (AI+เกรด · สูตรเดิม · naive · FVA+Bias · SKU ที่วิธีอื่นชนะขาด) · กราฟเส้นรายเดือน 3 วิธี (`S.charts.sc` / `killChart('sc')`) · ตารางรายเดือน · ตาราง ABC + แชมป์ · ตารางรายสินค้า (วิธีอื่นชนะ AI เรียงตาม Σ|e| ที่ลดได้ × ต้นทุน / ทั้งหมดเรียงตามมูลค่า · ≤300 แถว · กดแล้ว `openDrawer`) · กล่อง **📘 ให้คะแนนยังไง** (`scHowto` — สอนสูตรพร้อมตัวอย่างตัวเลข/เกรด/Bias/แชมป์/สิ่งที่ต้องทำ) **ห้ามเอาออก**
- ยังไม่มีเดือนที่ให้คะแนนได้ = บอกเงื่อนไข + เดือนที่รอ + ชวนดูแท็บทดสอบย้อนหลัง
- คู่มือ `#gscore` + ลิงก์ใน guide-nav · `#gdaily` ข้อ ② เปลี่ยนเป็น `pull → run_all --company → push` (Lumie ก่อน SLC · ไม่ต้องตั้ง env · ไม่ต้อง --month)

### การ์ด 🎯 ในหน้า SKU (`fillAiAcc`)
- เจ้าของเจอ AI 44% < สูตรเดิม 48% แต่ชิปขึ้น "มั่นใจสูง" — **ชิปนั้นคือ `confOf()` = ความกว้างของช่วงเผื่อของ "กลุ่ม" ไม่ใช่ความแม่นของ SKU** → เปลี่ยนชื่อเป็น "กลุ่มมั่นใจ…" ย้ายไปบรรทัดล่าง + เพิ่มชิปผลแข่งข้างตัวเลข: 🏆 AI แม่นสุด · ≈ สูสีกับวิธีอื่น · **แนะนำ: สูตรเดิม/เดาเท่าเดือนก่อน แม่นกว่า** (ใช้ `skuChampion` ผ่าน `buildScore(btRows(...), {window: M})` = กติกาเดียวกับกระดาน คิดจาก M เดือนที่การ์ดโชว์)
- CSS `.chip.sc-win/.sc-lose/.sc-tie/.sc-grade` — **ไม่ใช้สีสถานะ** (กฎข้อ 2)

### 🧪 เทสต์ (4 ต.ค. 2569 · local-server 8797 · DB จาก backup)
API: push 2 เดือนที่ปิด (40 SKU) + เดือนอนาคต 5 → fc_history 3 เดือน · push เดือนเดิมซ้ำ 20 แถว replace → เหลือ 20 · UI 17 ข้อ (เมนู active · แถว 60 + รอ 2099-01 = 5 · AI 88.8% ตรงกับ score.js · ตารางรายเดือน/ABC/รายสินค้า · กดแถวเปิด drawer · กล่องสอน · แท็บทดสอบย้อนหลัง 7 เดือน · ปุ่ม Export · ชิป 🎯 · คู่มือ · 6 หน้าไม่มี JS error) · `score.js` unit ด้วย Node · **`e2e_phase2.mjs` แก้ให้ผ่าน 27/27** (เดิมตก 4: 3 ข้อเช็ค `remark` ซึ่งย้ายเข้า sku_notes ตั้งแต่ 3 ต.ค. → ยอมรับ `it.nt.text` · 1 ข้อนับ class C+moq 50 ทั้งตาราง → นับเฉพาะ 3 รหัสทดสอบ)

### ไฟล์ที่แก้
`src/index.js` · **ใหม่ `public/js/score.js`** · `public/js/app.js` · `public/css/app.css` · `public/index.html` (เมนู) · `public/sw.js` (dp-v49 + score.js ใน SHELL) · `scripts/e2e_phase2.mjs` · CLAUDE.md · SKILL.md — **ปิดหน้าต่าง Start-Dashboard แล้วเปิดใหม่** (แก้ src/) แล้ว F5

---

## ⚖️ รอบ 5 ต.ค. 2569 — สาขาตุน · คลังขาด (ป้ายแยก + แนะนำโอน · สต็อกรายสาขาจากบอท) — `APP_BUILD 2026-10-05a` · `sw dp-v50`

เจ้าของ (อ่าน CLAUDE.md/SKILL.md ก่อน): *"ปกติดูความวิกฤตจากของขาด คราวนี้มี case สาขาเอาของไปตุน ของในคลังไม่มี ทำให้ต้องสั่งของเข้ามาติดคลัง เสียตัง เพิ่ม Logic นี้ในการดูให้ที"*
ถามเจ้าของแล้ว 3 ข้อ (ตอบตามที่แนะนำทั้งหมด): **ป้ายแยก + แนะนำโอน (ไม่เปลี่ยนสี)** · เกณฑ์ **สาขาถือเกิน 2 เดือน** · **แก้บอทให้ส่งสต็อกรายสาขา**
ตัวเลขจาก backup 10 ก.ย. (ก่อนทำ): 236 SKU เข้าเงื่อนไข · ของเกินที่สาขา ≈ 12 ล้านบาท · 51 ตัวมี PO ค้างซ้อน ≈ 1.6 ล้าน (หลังทำ บนหน้าเว็บ ACTIVE SLC: 194 SKU · ฿11.27 ล้าน · PO ซ้อน 44 ตัว ฿1.83 ล้าน)

### ตรรกะ (`calc.js evaluate()` → **`r.hoard`** — ที่เดียว ห้ามเขียนสูตรซ้ำใน app.js)
- ติดป้ายเมื่อ `avg > 0` และ `sohMain / daily < max(LT, 1)` (คลังหลักจ่ายไม่ได้จนกว่าของใหม่จะมา) และ `sohBranch / daily > hoardMonths × 30` และ excess ≥ 1
- `excess` = sohBranch − daily × hoardMonths×30 · `move` = min(excess, daily × orangeDays − sohMain) = ดึงเข้าคลังให้พอ LT + safety · `poDup` = min(PO ค้าง, excess) · `buyDup` = min(suggestQty, excess) (มีค่าเมื่อ includeBranch = false) · ทุกตัวมี `*Value` = × cost · `mainDays` `branchDays` `keepDays`
- **ไม่เปลี่ยน level / status / suggestQty** (เทสต์คุม) · `DEFAULT_SETTINGS.hoardMonths = 2` · 0 = ปิดป้าย · ตั้งที่หน้า ตั้งค่า (`name=hoardMonths`)
- คิดด้วย**การใช้ของทั้ง SKU** (ไม่ใช่รายสาขา) — ตัวเลข "ดึงคืนได้" รายสาขาในการ์ด drawer คิดจากการเบิกของสาขานั้นเอง จึงรวมแล้วไม่เท่ากัน (เขียนบอกไว้บนการ์ดแล้ว)
- ตัวอย่างในคู่มือ `#ghoard`: ใช้ 30/เดือน · LT 30 · safety 30 · คลัง 5 · สาขา 150 · PO 100 → excess 90 · move 55 · poDup 90

### สต็อกรายสาขา (ใหม่)
| ที่ไหน | อะไร |
|---|---|
| บอท `odoo/master_sync.py` ขั้น 2 | ช่อง `soh_branch` / `soh_phm` group `stock.quant` ด้วย `["product_id","location_id"]` (lazy=False อยู่แล้วใน rpc.read_group) → `branch_stock: {complete_name: Available}` เฉพาะที่ > 0 · **Σ = soh_branch/soh_phm เดิม** (ทดสอบด้วย rpc ปลอม) · เรียก Odoo เท่าเดิม |
| `src/index.js` | `items.brstock_json` (FC_COLS → ensureForecastCols) · ใน `ODOO_COLS` · replace ล้าง NULL · บอทรุ่นเก่า (ไม่มี branch_stock) = NULL · `/api/items` ตัดออก ส่ง `hasBrS` · `GET /api/items/:co/:whs/:code/branches` เพิ่ม `stock` (null = ยังไม่เคยส่ง) · **`GET /api/brstock?company=`** → `{has, rows:{code:{s:{loc:qty}, u:{loc:เบิกเฉลี่ย 3 เดือนล่าสุด}}}}` |

### หน้าเว็บ (`app.js`)
- `HD` state · `loadBrStock(co)` (แคชต่อบริษัท ล้างใน `loadData`) · `hoardBranches(stock, use, cost)` · `brUse3(br)` · `hoardIcon(r)` · `hoardCallout(it, r)` · `renderHoardCard()` (เรียกจาก `renderBranchCard` — endpoint เดียวกัน) · **`viewHoard`** เมนู `#/hoard` "⚖️ สาขาตุน · คลังขาด" ในกลุ่มงานประจำวัน ต่อจากเสนอซื้อ
- ภาพรวม: kpi แรก `data-go="hoard=1"` → ไปหน้า `#/hoard` · ตัวกรอง `S.f.hoard` (checkbox `#fHoard` ในรายการ SKU · ป้าย × ในภาพรวม · นับใน adv count)
- ไอคอน ⚖️ ในตาราง SKU + top-15 · กล่อง `.callout.hoard` ใต้สถานะใน drawer · การ์ด `#drHoard` "⚖️ ของอยู่ที่สาขาไหน" (ก่อน `#drBranch`) · บรรทัดเตือนในหน้าเสนอซื้อ (AI) "โอนแทนการสั่งได้ N" · CSV 4 คอลัมน์ `Hoard: …` · คู่มือ `#ghoard`
- หน้า `#/hoard`: kpi 4 ใบ (จำนวน/คลังไม่มีของเลย · มูลค่าเกิน · ควรดึงเข้าคลัง · PO ค้างซ้อน — กดเพื่อกรอง) 
  * ตาราง "🏬 สาขาที่ถือของเกินมากที่สุด" (ต้องมี brstock) — **หัวคอลัมน์คลิกได้เพื่อเรียง** (สาขา/ประเภท/SKU/มูลค่า) · **กดชื่อสาขา → กรองตารางรายการให้เหลือ SKU ของสาขานั้นเท่านั้น** · ปุ่ม ✕ ล้างตัวกรอง
  * ตารางรายการ: เรียงได้ทุกคอลัมน์ ≤400 แถว · ค้นหา SKU/ชื่อ/ผู้ขาย · กดแถวเปิด drawer · แสดงสาขาที่กรองอยู่เป็นแท็บ
  * ยังไม่มี brstock = แถบเหลืองบอกให้เปิด RUN.bat
- CSS `.callout.hoard` `.hoard-ico` — **teal ไม่ใช้สีสถานะ** (กฎข้อ 2)

### 🧪 เทสต์ (5 ต.ค. 2569 · local-server 8796 · DB จาก backup)
API 9 (hasBrS false/true · ไม่ส่ง brstock_json · import แถวมี branch_stock · drawer stock · /api/brstock + เฉลี่ย 3 เดือน · บอทเก่า → null · settings) · calc 8 (ตัวอย่างคู่มือตรงทุกตัว · คลังพอ/สาขาไม่เกิน/hoardMonths 0/ไม่มีการใช้ → null · includeBranch=false → buyDup · level/suggestQty ไม่เปลี่ยน) · UI 17 (kpi นับตรง r.hoard · กด → #/hoard · สรุปรายสาขา · ค้นหา · สาขาที่ถือมากสุด · กล่อง+การ์ด drawer 3 location · 1BK ไม่เบิก · ตัวกรอง/ไอคอน · ตั้งค่า 3 เดือน < 2 เดือน · คู่มือ · เมนู · 19 หน้าไม่มี JS error) · บอท mock (Σ location = ยอดเดิม · หัก reserved ต่อ location) · `e2e_phase2.mjs` 27/27

### ไฟล์ที่แก้
dp: `public/js/calc.js` · `src/index.js` · `public/js/app.js` · `public/index.html` (เมนู) · `public/css/app.css` · `public/sw.js` (dp-v50) · CLAUDE.md · SKILL.md
บอท: `Auto_Approve\odoo\master_sync.py` · `Auto_Approve\CLAUDE.md`
**ลำดับใช้งาน**: ปิดหน้าต่าง Start-Dashboard → เปิดใหม่ (แก้ src/) → เปิด RUN.bat 1 รอบ (ส่งสต็อกรายสาขา) → F5 → เมนู ⚖️ สาขาตุน · คลังขาด
ป้ายทำงานได้ทันทีหลัง F5 (ใช้ยอดรวมสาขาเดิม) · ตาราง "สาขาไหนถือของ" ต้องรอ RUN.bat

### ข้อแนะนำ / ยังไม่ได้ทำ (บอกเจ้าของแล้ว)
- บาง SKU ตั้งใจเก็บที่สาขา (ของที่ vendor ส่งตรงสาขา · เครื่องมือประจำห้อง) → ถ้าเจอบ่อย ใช้ 📝 หมายเหตุทีม หรือทำรายการยกเว้นป้ายนี้ (ยังไม่ทำ)
- ยังไม่ได้ทำใบขอโอน (internal transfer) ใน Odoo อัตโนมัติ — ถ้าจะทำต้องผ่านบอท + ยืนยันทีละใบแบบคิว PR

## 💬 รอบ 6 ต.ค. 2569 — ปุ่มบันทึก "ความคิดเห็น / เหตุผลพิเศษ" + log วันเวลา · ตารางสาขาตุนกดกรอง/เรียงได้ — `APP_BUILD 2026-10-06a` · `sw dp-v51`

เจ้าของ: *"ตรงความคิดเห็น/เหตุผลพิเศษ ให้มีปุ่มกด save และบันทึกเป็น log ว่าบันทึกวันไหน เวลาไหน"* (เดิมต้องกด 💾 ล่างสุดของ drawer ซึ่งอยู่ไกลและบันทึกรวมกับค่าอื่น)
- **API ใหม่** `PUT /api/items/:co/:whs/:code/comment` (planner เท่านั้น) body `{note}` → อัปเดต `sku_settings.note/updated_by/updated_at` **ตัวเดียว ไม่แตะ settings_json / manual_status** · ข้อความเหมือนเดิม = ตอบ `unchanged` ไม่ log ซ้ำ · ตัดที่ 2,000 ตัวอักษร · log `SKU_COMMENT` detail `{from, to}` (ts = เวลาเซิร์ฟเวอร์)
- **UI**: การ์ด 💬 ในหน้า SKU มีปุ่ม `#drCmtSave` "💾 บันทึกความคิดเห็น" (เปิดเมื่อข้อความเปลี่ยน · viewer ไม่เห็นปุ่ม) · หลังบันทึก `#drNoteMeta` อัปเดตเป็น "บันทึกล่าสุดโดย {ทีม} · {วันที่} {เวลา hh:mm:ss}" ทันที **ไม่ปิด drawer** · ใต้การ์ดมีรายการ `#drCmtLog` "🕘 ประวัติความคิดเห็น" (10 รายการล่าสุด จาก log `SKU_COMMENT`) · `loadDrLogs()` โหลด log ใหม่
- ปุ่ม 💾 บันทึก ล่างสุดยังบันทึก note ได้เหมือนเดิม (ผ่าน `/settings` → log `SKU_UPDATE`) — ไม่ได้เอาออก
- **หน้า ⚖️ สาขาตุน**: ตาราง "สาขาที่ถือของเกินมากที่สุด" เรียงได้ทุกหัวคอลัมน์ (`HD_BR`, `HD_BR_COLS`) · กดชื่อสาขา = กรองรายการ SKU เหลือที่สาขานั้นถือเกิน · ปุ่ม ✕ ล้าง · สลับบริษัท = ล้างตัวกรอง
- เทสต์ (local-server พอร์ต 8799, DB ว่าง): บันทึก/บันทึกซ้ำ(unchanged)/แก้/ลบข้อความ → log 3 รายการ from→to ถูกต้อง · `node --check` app.js index.js ผ่าน
- ไฟล์ที่แก้: `src/index.js` · `public/js/app.js` · `public/sw.js` · CLAUDE.md · SKILL.md
- **ลำดับใช้งาน**: ปิดหน้าต่าง Start-Dashboard → เปิดใหม่ (แก้ src/) → Ctrl+F5

## 🔍 รอบ 6 ต.ค. 2569 (บ่าย) — ซูมรูปสินค้า · การ์ดสาขาใน drawer แสดง Top 5 พับได้ — `APP_BUILD 2026-10-06b` · `sw dp-v52`

เจ้าของ: *"รูปกด Zoom ไม่ได้ · ของอยู่สาขาไหน/การเบิกสาขา โชว์แค่ Top5 ที่เหลือหุบไว้ กดเปิดหมดได้ · ย้ายการเบิกสาขาไปขวามือ มันว่างอยู่"*
- **ซูมรูป**: CSS มี `cursor:zoom-in` อยู่แล้วแต่ **ไม่เคยมีโค้ดรับคลิก** → เพิ่ม `openLightbox(src)` (overlay `.lightbox` z-index 100000 เหนือ drawer) ผูกใน `loadMedia()` กับ `#drImg` (ทุกบทบาท รวม viewer) · กดตรงไหน/ปุ่ม ✕/**Esc** = ปิดรูป (Esc ใช้ capture + `stopImmediatePropagation` จึง**ไม่ปิด drawer ตาม**) · รูปที่เก็บย่อไว้ ≤360px จึงขยายแล้วไม่คมเท่ารูปต้นฉบับ
- **Top 5 + แสดงทั้งหมด**: ค่าคงที่ `DR_TOP = 5` · แถวเกิน 5 ใส่ `<tr class="more-row hidden">` (ใช้ class ไม่ใช่ attribute) · `moreBtn(n, unit)` สร้างปุ่ม "▾ แสดงทั้งหมด (N location/สาขา)" ↔ "▴ ย่อเหลือ Top 5" · `bindMoreRows(box)` ผูกปุ่ม (เรียกท้าย `renderHoardCard` และ `renderBranchCard`) · เดิมตัดที่ 15/12 แถว + ข้อความ "…และอีก N" — เอาออก ตอนกางแล้วเห็นครบทุกแถว
- **ย้ายการ์ด 🏬 การเบิกรายสาขา (`#drBranch`) ไปคอลัมน์ขวา** (`.dcol` ที่ 2) เหนือการ์ด "ประวัติการแก้ไข SKU นี้" · การ์ด ⚖️ ของอยู่ที่สาขาไหน (`#drHoard`) อยู่คอลัมน์ซ้ายเหมือนเดิม · เพิ่มการ์ดใหม่ใน drawer ต้องเลือกคอลัมน์ให้สมดุล
- เทสต์ (Playwright · local-server พอร์ต 8798 · DB จาก backup · mock `/branches` 12 สาขา): กดรูป → เปิด · Esc → ปิดรูป drawer ยังอยู่ · การ์ดทั้งสองเห็น 5 แถว/รวม 12 → กดปุ่ม → 12 แถว → กดอีก → กลับ · `#drBranch` อยู่ `.dcol` ที่ 2 · ไม่มี JS error
- ไฟล์ที่แก้: `public/js/app.js` · `public/css/app.css` (`.lightbox` `.dr-more-wrap`) · `public/sw.js` · CLAUDE.md · SKILL.md

## 🛒 รอบ 6 ต.ค. 2569 (เย็น) — หน้า "เสนอซื้อ (AI)" เพิ่มตัวกรอง Auto PO (Class AR*) — `APP_BUILD 2026-10-06c` · `sw dp-v53`

เจ้าของ: *"หน้าสั่งซื้อ AI ขอ Filter พวก Auto คือ Class ที่ขึ้นต้นด้วย AR ต่างๆ — พวกนี้เดี๋ยวไปโฟกัสตอนหลังเรื่อง Capacity กับคลัง"*
- `PR.auto` (`''` ทั้งหมด · `'manual'` เฉพาะที่ไม่ใช่ AR* · `'auto'` เฉพาะ AR*) + dropdown `#prAuto` ในแถบเครื่องมือหน้า `#/propose` ต่อจากตัวกรองความมั่นใจ — **ใช้ `isAutoPO(it)` ตัวเดียวกับหน้ารายการ SKU/ภาพรวม** (`/^AR/i` กับ `it.class`) ห้ามเขียนเงื่อนไขซ้ำ
- กรองใน `proposeRows()` → **ไทล์ วิกฤต/ระวัง/เฝ้าดู/ทั้งหมด, ยอดรวม, แท็บ "รายการที่ AI เสนอ N", ปุ่มเลือกทั้งหมด และยอดที่เลือก ตามตัวกรองหมด** (ไทล์คำนวณจาก `proposeRows()` ที่ล้าง `PR.lvl` ไว้ รวมตัวกรอง Auto ด้วย) · ที่ติ๊กไว้แต่ถูกกรองออกจะไม่ถูกส่ง (`selRows` อิงแถวที่เห็น)
- แถวที่เป็น Auto PO มีป้าย `auto` เล็กๆ ต่อท้าย Class ในคอลัมน์สินค้า
- **ค่าเริ่มต้น = ทั้งหมด** (ไม่ซ่อน AR* เอง) — ถ้าเจ้าของอยากให้เริ่มที่ "non-Auto" ให้เปลี่ยน `PR.auto` ตั้งต้นเป็น `'manual'` · ตัวกรองไม่ถูกจำข้ามการรีเฟรชหน้า
- เหตุผลทางธุรกิจ: AR* คือ Auto PO (Odoo สั่งเองตาม reordering rule) — เจ้าของจะไปโฟกัสเรื่อง Capacity/คลังของกลุ่มนี้ทีหลัง จึงอยากแยกออกจากรายการที่ต้องคนตัดสินใจ
- เทสต์ (Playwright · local-server พอร์ต 8798 · DB จาก backup + ส่งค่าพยากรณ์ทดสอบ 1,396 SKU): ทั้งหมด 556 = non-Auto 446 + Auto 110 · ไม่มี JS error
- ไฟล์ที่แก้: `public/js/app.js` · `public/sw.js` · CLAUDE.md · SKILL.md

## 📝 รอบ 7 ต.ค. 2569 — สถานะ ⏰ PO_LATE (PO ค้าง ของไม่เข้าตามกำหนด) — `APP_BUILD 2026-10-07a` · `sw dp-v54`

เจ้าของถาม: เคส PO ตามของไม่เข้า จะใส่เป็น "วิกฤต" หรือ "PO ค้าง" ดี → **เลือก "PO ค้าง" เป็นสถานะใหม่ ไม่ใช้คำว่าวิกฤต** เพราะ "วิกฤต" (สีแดง) = ความเสี่ยงของขาดตามสต็อก/อัตราใช้ ถ้าเอามาปนกับ "ของไม่เข้า" จะแยกไม่ออกว่าเป็นปัญหาที่ต้องสั่งเพิ่ม หรือต้องตาม vendor
- **`PO_LATE`** = manual status (ตัวเดียวกับ PLAN/WAIT_PO/OK/HOLD) เลือกได้ที่ dropdown "เปลี่ยน Status เป็น" ในกล่องหมายเหตุทีม และช่อง "Status ที่ทีมตัดสินใจ" ในฟอร์ม SKU · ป้ายแดง (`tag-crit`) ในตาราง/ภาพรวม · อยู่ในตัวกรอง Status ทุกหน้า (dStatus/sStatus + bindMsf 2 จุด)
- **ไม่เปลี่ยนสี level / suggestQty** (เหมือน PLAN/WAIT_PO — ไม่อยู่ใน `NOTE_OVR`) · ไม่มีวันหมดอายุ (until ใช้เฉพาะ OK/HOLD) · กลับไประบบ = หมายเหตุ status "↩ กลับไปใช้ status ตามระบบ"
- `src/index.js` `NOTE_STATUS` เพิ่ม `PO_LATE` (ต้อง **restart Start-Dashboard**) · `calc.js STATUS_LABEL.PO_LATE` · ปุ่มลัดหมายเหตุใหม่ "Supplier เลื่อนส่ง / PO ค้าง" · หน้าคู่มือ g3 อธิบายสถานะนี้
- ที่ยัง**ไม่ทำ** (เสนอได้ถ้าเจ้าของขอ): ให้ระบบขึ้น PO_LATE เองอัตโนมัติเมื่อ `poDueInfo().late` — ตอนนี้ตัวกรอง "⏰ PO เกินกำหนด" ทำหน้าที่ตรวจอัตโนมัติอยู่แล้ว PO_LATE เป็นการ "ยืนยันโดยคนว่าตามแล้ว/ของไม่เข้าจริง"

## 📝 รอบ 8 ต.ค. 2569 — 🔧 หัว · เครื่อง · 🚫 EKW-CNI/RHO ไม่นับ · 🔍 แก้ค้นหาหน้าสาขาตุน — `APP_BUILD 2026-10-08a` · `sw dp-v55`

เจ้าของ (อ่าน CLAUDE.md/SKILL.md ก่อนตามที่สั่ง): (2) แท็บสาขาตุนพิมพ์ค้นหาไม่ต่อเนื่อง (3) ของที่ซื้อเป็น "หัว" แต่ใช้/แพลนเป็น Shot (Ulthera, Volnewmer, MPT) — usage สาขาเป็น Shot จริงแต่หัวไม่พอ (4) EKW-CNI/RHO = ของไม่มีคุณภาพรอคืน Sub ไม่ต้องนับใน SOH (5) เครื่องอยู่สาขาไหน ดู Accounting › Assets เฉพาะ Running — MPT ทีม Operation จะ stock 27 สาขาแต่มีเครื่อง 20 = ไม่ควรซื้อ 27 หัว · สาขาที่มีเครื่องเหลือ 600 Shot = รีบสั่ง
คำตอบเจ้าของ (6 ต.ค.): จับคู่ด้วย**ตารางตั้งค่าใน dp** · เป้า **1 ใช้อยู่ + 1 สำรอง** ต่อเครื่องต่อ Depth · Shot/หัว **อ่านจากชื่อสินค้า** (MPT = 20,080 ตามชื่อ Odoo — เจ้าของพิมพ์ 20800) · RHO **ไม่นับ + โชว์แยก**

### 🔍 ค้นหาหน้าสาขาตุน (ต้นเหตุจริงไม่ใช่การวาดใหม่)
- `$('#hdClearBr', el).onclick` ไม่เช็ค null (ปุ่มมีเฉพาะตอนเลือกสาขา) → **throw ทุกครั้งที่วาดหน้า** → handler พิมพ์ (ที่เรียก viewHoard แล้วค่อยคืน focus) ล้มกลางทาง focus หลุด · บรรทัดหลังจากนั้น (เรียงหัวตาราง/กดแถว/`loadBrStock`) ไม่ทำงาน → คอลัมน์ "สาขาที่ถือมากสุด" ค้าง "กำลังโหลด…" ตลอด (ตรงกับภาพเจ้าของ)
- `bindSortTh($('#hdBrTbl'))` ตอนไม่มีตารางสาขา → error อีกตัว — ใส่ guard ทั้งคู่
- viewHoard จำ focus/caret ของ `#hdQ` แล้วคืนหลังวาด**ทุกทาง** (รวมตอน async โหลดเสร็จ) · หน่วง 150 ms · ข้ามระหว่าง IME composition · loadBrStock ล้ม → จำ `{has:false, err}` ไม่ยิงซ้ำ
- **บทเรียน: หน้าไหนผูก handler ต่อกันยาว ห้ามเรียก `$('#id').onclick` กับปุ่มที่มีแบบมีเงื่อนไข** — error ตัวเดียวทำให้ทุกอย่างหลังจากนั้นเงียบหาย

### 🚫 EKW-CNI/RHO (ฝั่งบอท + dp)
- บอท `master_sync.bucket_of(name, exclude)` → `soh_rho` (ตรงชื่อเต็มหรือ location ลูก · ไม่สนตัวพิมพ์/ช่องว่างรอบ /) · `config.yaml → master_sync.exclude_locations` (ไม่ใส่ = `EXCLUDE_LOCATIONS_DEFAULT ["EKW-CNI/RHO"]` · `[]` = ปิด) · ของจองใน RHO ไม่นับใน `reserved`
- dp: `items.soh_rho` (FC_COLS + ODOO_COLS · replace ล้างเป็น NULL) · **ไม่อยู่ในสูตร calc.js** (sohMain/sohBranch ไม่รวม) · การ์ดสต็อกโชว์ "🚫 รอคืน Supplier" เมื่อ > 0
- ยังไม่ทำ: lot ใน RHO ยังเข้า `sku_lots` (expiry ของบอทไม่ได้กรอง) → ตัวเลข "ใกล้หมดอายุ" อาจรวมของรอคืน — แก้ที่ `expiry.py` ถ้าเจ้าของขอ

### 🔧 หัว · เครื่อง
| ส่วน | รายละเอียด |
|---|---|
| บอท `odoo/asset_sync.py` (ใหม่) | `account.asset` (OCA account_asset_management · Odoo 16) `state = open` (= Running) ต่อบริษัท · `fields_get` หาฟิลด์ analytic (`analytic_distribution` เลือก % มากสุด → อ่านชื่อจาก `account.analytic.account` / `account_analytic_id` รุ่นเก่า) · `branch_of("[1BK] One Bangkok") = "1BK"` · `push_assets` → `POST /api/import/assets` ทีละบริษัท (รายการว่างก็ส่ง = ล้าง) · ต่อใน `_dp_run_all` หลัง Master (try แยก ล้มไม่กระทบชุดอื่น) · `config.yaml → asset_sync` |
| dp `src/index.js` | ตาราง `assets` (PK company+code · `ensureAssetsTable` ไม่มี migration) · `POST /api/import/assets` (planner · ลบของบริษัทแล้วใส่ใหม่ · log `IMPORT assets`) · `/api/items` แนบ `assets[]` (ตารางเล็ก) |
| `calc.js DEFAULT_SETTINGS` | `headCap: true` · `headRules: [{co:'SLC', machine:'MPT', profile:'MEDICAL', head:'Cartridge MPT', per:2, spare:0}]` — profile กันอุปกรณ์เสริมชื่อคล้าย (เห็น EQA2403-0008 "Ultraformer III M…" Profile EQUIPMENT ในภาพเจ้าของ) |
| `app.js` | `headRuleOf(it)` (ชื่อ SKU มีคำ head + บริษัทตรง/ว่าง) · `machinesOf(rule, co)` · `shotsPerHead = packOf(it).qty` (ทีมใส่ทับที่ช่องขนาดบรรจุ) · **`applyHeadCap(it, r)`** เรียกใน `recompute()` **หลัง applyTeamOvr** และใน `preview()` ของ drawer |
| สูตร | `want = ceil(suggestQty / spH)` · `room = floor((เครื่อง × per + spare) × spH − (sohAll + PO)) / spH` · `buy = min(want, room)` → `r.suggestQty = buy × spH` · เก็บ `r.head {spH, machines, byBr, capHeads, holdHeads, wantHeads, buyHeads, from, capped, active}` · **ไม่เปลี่ยนสี/Status** · ไม่มีเครื่อง/ไม่รู้ spH/ปิด headCap = ไม่แตะ |
| รายสาขา `headBranchRows` | เครื่องจาก asset + ของจาก branch_stock + เบิก 3 เดือน (ไม่นับ EKW/TLH) · `none` มีเครื่อง+สาขาใช้ SKU นี้+ไม่มีของ · `urgent` พอใช้ < LT (ไม่มีประวัติเบิก → เหลือ > 0 แต่ < 10% ของหัว) · `soon` < LT+30 · `nomachine` มีของไม่มีเครื่อง (ดึงคืน) · `usenomachine` มีเบิกไม่พบเครื่อง (ข้อมูล asset/analytic อาจผิด) · มีเครื่องแต่ไม่ใช้ Depth นั้นเลย = ไม่เตือน |
| UI | เมนู `#/heads` (`viewHeads`) ใต้ สาขาตุน: KPI · ตารางกฎแก้ได้ (planner · บันทึกผ่าน `PUT /api/settings {headRules, headCap}`) + รายการ asset · ต่อ SKU (เพดาน/มีอยู่≈หัว/แนะนำสูตรเดิม→หัว) · สาขาที่ต้องจัดการ (กรองสถานะ) · drawer: `headCallout` ใต้สถานะ + การ์ด `#drHead` "🔧 เครื่อง & หัว รายสาขา" (Top 5) |

ข้อจำกัดที่บอกเจ้าของแล้ว: "N หัว + M Shot" ประมาณจากยอดรวมต่อสาขา — Odoo ไม่ได้แยก Shot ต่อหัว (ถ้าทีมใช้ lot/serial ต่อหัวจะทำได้แม่นกว่า) · สาขาจับคู่ด้วยรหัสใน [ ] ของ analytic = prefix location — ถ้าไม่ตรงจะขึ้น "มีของไม่มีเครื่อง" + "เบิกแต่ไม่พบเครื่อง" คู่กัน
ทดสอบ: บอท `test_master_rho` 7 · `test_asset_sync` 6 · `test_master_branches` 5 ผ่าน · dp node:sqlite + Playwright: 20 เครื่อง/10 สาขา + EQUIPMENT 1 ตัว (ถูกกรอง) → เพดาน 40 หัว · per 0 + spare 3 → แนะนำ 0 (capped) · CPK 600 Shot เบิก 4,000 = 5 วัน → ด่วน · 1BK ไม่มีของ → มีเครื่องไม่มีหัว · XYZ ไม่มีเครื่อง → ดึงคืน · RHO 60,240 โชว์แยก · ค้นหาสาขาตุนพิมพ์ต่อเนื่อง focus ไม่หลุด · smoke 11 หน้า error 0
ต้อง: **restart Start-Dashboard** (src/) · **ปิดแล้วเปิด RUN.bat ใหม่** (บอท) แล้วกด 🔄 ส่งทั้งหมดขึ้น dp อีกครั้ง

## 📝 รอบ 8 ต.ค. 2569 (b) — Shot/หัว ตามที่เจ้าของกำหนด: MPT 20,800 · Ulthera 2,400 · Volnewmer 3,040 — `APP_BUILD 2026-10-08b` · `sw dp-v56`

เจ้าของ: "Volnewmer มี 3040 Shot ต่อหัว, Ulthera มี 2400 Shot ต่อหัว และ MPT มี 20800 Shot ต่อหัว คำนวณให้หน่อย"
- `headRules[].shots` (ใหม่) = Shot/หัวที่เจ้าของกำหนด · ค่าตั้งต้น 3 กฎ: MPT (`Cartridge MPT` 20,800) · Ulthera (`Ulthera Tip` 2,400) · Volnewmer (`Volnewmer` 3,040) · machine = คำในชื่อ asset (`MPT` / `Ulthera` / `Volnewmer`) · profile `MEDICAL` · per 2 · spare 0
- **ลำดับความสำคัญของ Shot/หัว**: ทีมใส่ขนาดบรรจุต่อ SKU (`pack_qty`, src team) > `rule.shots` (src **head**) > ตัวเลขในชื่อสินค้า (src name) — ทำใน **`packOf()`** ตัวเดียว → ทุกที่ที่แปลงเป็น "หัว" (ป้ายหน่วยใน drawer, ≈ N หัว ใต้แนะนำสั่ง, หน้า 🔧) ใช้เลขเดียวกัน · `uomChip` บอก "ตามตาราง 🔧 หัว · เครื่อง (ชื่อสินค้าเขียน …)"
- **ชื่อใน Odoo ขัดกับที่เจ้าของบอก**: MPT ชื่อเขียน 20,080 · `VOLNEWMER F Tip` 4,040 · `VOLNEWMER I Tip` 6,040 (V/S Tip = 3,040 ตรง) → ใช้ของเจ้าของ แล้วโชว์ "ชื่อเขียน N" ในตาราง SKU หน้า 🔧 · ถ้า F/I Tip ไม่ใช่ 3,040 จริง ให้ใส่ขนาดบรรจุต่อ SKU ทับ
- `headRuleOf` จับเฉพาะ SKU ที่ **UoM = Shot** (กัน VOLNEWMER Coupling gel / Return Pad ที่ UoM pc)
- กฎที่บันทึกไว้ก่อนหน้า (ไม่มี `headRulesV`) → `allHeadRules()` เติม shots + กฎ Ulthera/Volnewmer จากค่าตั้งต้นให้ในเบราว์เซอร์ (memo ต่อ object S.global ให้ rule เดิม `===`) · กด 💾 แล้วบันทึก `headRulesV: 2` · **`headRulesV` ห้ามใส่ใน DEFAULT_SETTINGS** (server merge ค่าตั้งต้นทับ → การเติมจะไม่ทำงาน)
- ตารางกฎมีคอลัมน์ "Shot/หัว" (ว่าง = อ่านจากชื่อ)
- ทดสอบ: กฎเก่า MPT-only ใน DB → เติม Ulthera/Volnewmer + MPT 20,800 ✓ · Coupling gel ไม่ถูกจับ ✓ · 15 SKU หัว (7 MPT · 5 Ulthera · 4 Volnewmer — INACTIVE ไม่โชว์) · error 0
- **ไม่แตะ src/ และบอท** → แค่ Ctrl+F5 (ไม่ต้อง restart)

## 📝 รอบ 8 ต.ค. 2569 (c) — MPT = 20,080 Shot/หัว (แก้จาก 20,800) — `APP_BUILD 2026-10-08c` · `sw dp-v57`
- เจ้าของ: "ขอโทษ MPT คือ ชื่อเขียน 20,080" → 20,800 ในรอบ (b) พิมพ์ผิด · **MPT = 20,080 ตรงกับชื่อสินค้าใน Odoo** (ป้าย "ชื่อเขียน …" ไม่ขึ้นที่ MPT แล้ว — เหลือแค่ VOLNEWMER F/I Tip)
- `DEFAULT_SETTINGS.headRules` MPT `shots: 20080` · `allHeadRules()` V3: กฎที่บันทึกไว้เป็น 20,800 → แก้เป็น 20,080 ในเบราว์เซอร์เอง · กด 💾 บันทึก `headRulesV: 3`
- ค่าตอนนี้: **MPT 20,080 · Ulthera 2,400 · Volnewmer 3,040** · ไม่แตะ src/บอท → Ctrl+F5 พอ

## 🗂️ รอบ 6 ต.ค. 2569 (ค่ำ) — ชื่อสาขาเต็ม · การ์ดสาขาตุนยืด/หุบ · หัว·เครื่อง กรอง+เรียง · ช่องสถานะ+ความเห็น+log (หัว/หมดอายุ/ระบายของ) — `APP_BUILD 2026-10-08d` · `sw dp-v58`

เจ้าของขอ 11 ข้อ (ข้อ 1,8,9,10,11 = ขั้นตอนทำงาน) → ที่ทำจริง:
- **ชื่อสาขาเต็ม**: ไฟล์ใหม่ `public/js/branches.js` (`BRANCH_NAMES`, `brFull(code)`, `brHasName(code)`) สร้างจาก `Budget Analysis/Branch_Mapping.xlsx` — ชีท "เป้าของแต่ละสาขา" (คอลัมน์ 3 Digits → Full Name) ก่อน ชีท "สาขา" เป็นตัวสำรอง (TLH, BKE, TLP) รวม 31 รหัส · แก้สะกดต้นฉบับ 3 ที่ (CAG Chinese · ITM · BKE) · **รหัสที่ไม่มีในไฟล์ (เช่น EKW) แสดงรหัสเดิม — ห้ามเดาชื่อเอง** · ใช้ใน: การ์ดสาขาตุน, คอลัมน์ "สาขาที่ถือมากสุด", ตาราง/การ์ดหัว·เครื่อง, รายการเครื่อง Running, การ์ดเบิกรายสาขา (drawer + หน้า 🏬), กราฟ, บริการสาขา · รหัสเดิมยังโชว์เล็กๆ ข้างชื่อ/ใน `<code>` · **เพิ่มสาขาใหม่ → เติมใน branches.js** (และเพิ่ม `/js/branches.js` ใน SHELL ของ sw.js แล้ว)
- **การ์ด "สาขาที่ถือของเกินมากที่สุด"** (`hoardBrCard()`): ตารางแคบ ชิดซ้าย (`.hd-br-card` max 820px) · โชว์ 8 สาขาแรก · ปุ่ม ▾ แสดงทั้งหมด (30, เลื่อนในกรอบ) · ปุ่ม ▾ หุบ/▸ ขยาย (จำใน localStorage `dp-hdbr-hide`) · state `HD_BR.full/.hide`
- **หัว·เครื่อง**: ตาราง "ต่อ SKU (หัว)" มีคอลัมน์สถานะ (chip สี) + กรองตามสถานะสี/ "ถูกตัดเพราะเกินเครื่อง" (`HDS.lv`) + เรียงทุกคอลัมน์ (`HS_COLS`, `HDS`) · ตาราง "สาขาที่ต้องจัดการ" เรียงทุกคอลัมน์ (`HR_COLS`, `HDR.sort`) + กรองสถานะ/สาขา (`HDR.br`)/สถานะที่ทีมระบุ (`HDR.ra`) + ปุ่ม ✕ ล้าง · ค่าเริ่มต้น (sort '') = ลำดับเดิม
- **สถานะ + ความเห็น + log รายแถว** (ใหม่ — `src/index.js`): ตาราง `row_actions(scope, company, key, status, note, author, team, updated_at)` สร้างเองด้วย `ensureRowActionsTable()` (ไม่มี migration) · `GET /api/row-actions?scope=` · `PUT /api/row-actions` (planner เท่านั้น · ต้องเลือกผู้ใส่จาก `noteAuthors` · สถานะต้องอยู่ใน `RA_SCOPES` · ว่างทั้งสถานะ+ความเห็น = ลบแถว · ไม่เปลี่ยน = `unchanged`) · `GET /api/row-actions/history` · ทุกการบันทึกเขียน `activity_log` action `ROW_ACTION` target `RA/scope/company/key` detail `{author, from, to, label}` + คอลัมน์ team = ทีมที่ login
  - scope `head` (สาขาที่ต้องจัดการ): key = `รหัสSKU|รหัสสาขา` · สถานะ [ไม่ใช้แล้ว, รอโอน/ดึงคืน, มี PO แล้ว, อื่นๆ]
  - scope `expiry` (⏳ วันหมดอายุ): key = `code|product_code|lot|location` · สถานะ [รอทำลาย, รอส่งคืน, อื่นๆ] · เก็บแยกจาก `sku_lots` เพราะ lot ถูกเขียนทับทุกครั้งที่ import
  - scope `clear` (🏷️ ระบายของ): key = รหัส SKU · สถานะเดียวกับ expiry · KPI ด้านบนนับทุกรายการเสมอ ตัวกรองมีผลกับตารางเท่านั้น
  - หน้าเว็บ: `RA_ST` (ต้องตรงกับ `RA_SCOPES` ฝั่ง server) · `raCell()` / `bindRA()` / `raFilterSel()` / `raMatch()` / `raAuthorSel()` / `raLoad()` (แคช 60 วิ) · ช่องผู้ใส่ความเห็นเหนือตาราง (จำใน localStorage `dp-note-author` ร่วมกับหมายเหตุทีม) · Enter ในช่องความเห็น = บันทึก · 📜 = ประวัติ (ใครบันทึกอะไรเมื่อไร ค่าเดิม→ใหม่) · viewer เห็นแบบอ่านอย่างเดียว · **ไม่แตะการคำนวณ/สี/แนะนำสั่ง**
- ทดสอบ: node:sqlite + Playwright (ข้อมูลตัวอย่างจาก backup + lot/asset/branch stock สมมติ) — บันทึก/กรอง/ประวัติ/คงอยู่หลัง reload ครบทั้ง 3 หน้า · API: บันทึกซ้ำ=unchanged · สถานะผิด/ผู้ใส่ผิด=400 · ไม่มี page error
- **ต้อง restart Start-Dashboard** (แตะ `src/`) แล้ว Ctrl+F5 · git push ต้องทำบนเครื่อง (cloud push ไม่ได้)

## 📝 รอบ 14 ต.ค. 2569 — Lot หุบ/ขยายได้ · หัว·เครื่อง เลือกหลาย SKU + กางดูสาขาต่อ SKU · จำนวนเครื่องกำหนดเอง (MPT SLC 21 / Lumie 5) — `APP_BUILD 2026-10-14a` · `sw dp-v59`

เจ้าของขอ 5 ข้อ (ข้อ 1,7,8,9 = ขั้นตอนทำงาน) → ที่ทำจริง (แก้เฉพาะ `public/` — **ไม่ต้อง restart Start-Dashboard** แค่ Ctrl+F5):
- **การ์ด ⏳ Lot / วันหมดอายุ ใน drawer ยืด/หุบได้** (`renderLots`): กดหัวการ์ด = หุบทั้งการ์ด (เหลือบรรทัดสรุป "N lot · รวม X · หมดอายุแล้ว N lot") · กดหัวกลุ่ม (หมดอายุแล้ว / ใกล้หมดอายุ / เฝ้าระวัง / ปกติ) = หุบทีละกลุ่ม · ปุ่ม "▴ หุบทุกกลุ่ม / ▾ กางทุกกลุ่ม" · ปุ่ม "กางทุก lot" (กางรายสาขาของ lot) เดิมยังอยู่ · สถานะจำใน localStorage `dp-lots-hide` / `dp-lots-grp` (`LOT_UI`, `lotUiSave`) · ใช้คลาส `.grp-off` (display:none!important) แยกจาก `.hidden` ของแถวย่อยรายสาขา เพื่อไม่ให้สองกลไกชนกัน
- **หน้า 🔧 หัว · เครื่อง ตาราง "ต่อ SKU (หัว)"**:
  - **เลือกหลาย SKU เจาะจง**: ใช้ `msDropdown('hsPick', …)` / `bindMsf` ตัวเดิมของทั้งเว็บ (state `HDS.pick` = รหัส SKU · ว่าง = ทุกตัว) · เปลี่ยนบริษัทแล้วรหัสที่ไม่อยู่ในบริษัทนี้ถูกตัดทิ้งเอง · ปุ่ม ✕ ล้างการกรอง/เรียง ล้างตัวเลือกนี้ด้วย · popover คงเปิดอยู่หลังติ๊ก (ใช้ `openMsfId`)
  - **กดลูกศร ▸ หน้าแถวกางดูว่า SKU นี้อยู่สาขาไหนบ้าง** (`hsSubBody`/`hsSub`): ใช้ `headBranchRows()` ตัวเดียวกับการ์ดใน drawer + `HD.data[co].rows[code]` (สต็อก/เบิกรายสาขาจาก `/api/brstock`) · เรียงตามของมากสุด · สรุปบรรทัดบน "มีของที่ N สาขา · รวม X Shot ≈ N หัว + M · พบเครื่องใน Odoo N สาขา" · ปุ่ม "↕ กาง/หุบสาขาทุกแถว" · state `HDS.open` (Set ของรหัส SKU) · กดที่ลูกศรไม่เปิด drawer (stopPropagation) · แถวย่อย `tr.hs-sub` ไม่มี `data-key` จึงไม่ชนกับตัวผูก drawer
- **จำนวนเครื่องกำหนดเอง** (`headRules[].fix`): เจ้าของแจ้งว่า Odoo นับเครื่อง MPT ไม่ตรง (ยังหาสาเหตุอยู่) — **จริง SLC 21 เครื่อง · Lumie 5 เครื่อง** → ช่องใหม่ "เครื่อง (กำหนดเอง)" ในตาราง 🔗 จับคู่เครื่อง ↔ หัว · ถ้าใส่ = ใช้ค่านี้คิดเพดาน (`applyHeadCap`: `machines = fix`, เก็บ `found` = จำนวนที่พบใน Odoo, `fixed` = true) · ว่าง = ใช้ตาม Odoo เหมือนเดิม · ตารางโชว์ "Odoo น้อยกว่า/มากกว่าที่กำหนด N" เทียบ · drawer โชว์ป้าย "กำหนดเอง · Odoo พบ N"
  - ค่าตั้งต้น (`calc.js`): MPT SLC fix 21 + กฎ MPT Lumie fix 5 (Ulthera/Volnewmer ไม่ตั้ง fix)
  - **migration V4** (`allHeadRules`, ไม่ต้องกด 💾 ก็มีผล): กฎ MPT ที่ยังไม่มี fix → ไม่ระบุบริษัท = แยกเป็น SLC+Lumie · ระบุบริษัทแล้ว = ใส่ fix ให้ · มีกฎบริษัทเดียว = เติมอีกบริษัทให้ · บันทึกด้วย `headRulesV: 4` (ทั้ง `tmp` และ `hrSave`) — **ห้ามใส่ `headRulesV` ใน DEFAULT_SETTINGS** (เหตุผลเดิม)
  - ⚠ **ข้อจำกัด**: fix คุมแค่ "จำนวนเครื่องรวม" ของเพดาน · ตารางรายสาขา/สถานะต่อสาขายังใช้เครื่องที่พบใน Odoo (บอกไม่ได้ว่า 21/5 เครื่องจริงอยู่สาขาไหน) — พอ Odoo แก้ถูกแล้วให้ลบเลขในช่อง fix ออก ระบบจะกลับไปใช้ตาม Odoo เอง
- ทดสอบ: node:sqlite + Playwright บน scratch (SLC 20 asset + Lumie 17 asset + lot 9 ตัว/11 บรรทัด) — migration ได้ SLC 21 / Lumie 5 (กฎเก่าที่บันทึกไว้มีแต่ MPT SLC) · SKU Lumie MPT เพดาน 5×2 = 10 หัว (เดิม 17×2 = 34) · ลบ fix → กลับ 17 · เลือก 2 SKU แล้วเหลือ 2 แถว · กางสาขา 17 แถว · หุบ/กาง lot ทั้งการ์ด/กลุ่ม/ทุกกลุ่ม + จำหลัง reload · smoke ทุกหน้าไม่มี page error
- **ปัญหาข้างเคียง (ไม่ใช่ dp)**: เจ้าของถาม "ทำไม Oligio X ต้นทุนกลับเป็น 3.50" — หน้าจอนั้นเป็นเครื่องมือ **BOM_COGS** (ไม่ใช่ dp) · ข้อมูล margin_data.json (สร้าง 2 ต.ค.) ได้ BOM บรรทัดเดียว "Oligio-X Face Tip 930 Shot" 3.50/Shot ทั้ง 959 บรรทัด JO และ PO2511-0122 = 3.27 ก่อน VAT · เจ้าของพบว่าต้นทุนหัวเดี่ยวๆ ไปที่ ~14 บาทในครั้งหลัง (ผิดปกติ) กำลังถามจัดซื้อ — **ยังไม่แก้โค้ด รอคำตอบ** (ถ้าหน่วยผิด → ค่อยเพิ่มกฎปรับหน่วยใน BOM_COGS)
- git push ต้องทำบนเครื่อง (cloud push ไม่ได้) · ถ้า push แล้วขึ้น Repository not found → `cmdkey /delete:git:https://github.com` แล้วล็อกอิน GitHub ใหม่

## 🏬 รอบ 14 ต.ค. (ค่ำ) — CEV "ไม่มีหัว" + เอาตัวกรองออกจาก "สาขาที่ต้องจัดการ" (APP_BUILD 2026-10-14b / sw dp-v60)
- **สืบ CEV (Central Eastville)**: Odoo มี MPT 19K จริง แต่เป็น lot เดียว IN000001979 (**Depth 1.5 mm**, lot U4E326200143, qty 19,437, reserved 0, exp 2023-08-26) — dp แสดงที่แถว 1.5 mm ถูกแล้ว · แถว 2.0/3.0/4.5 mm ที่สาขานี้ stock = 0 แต่มีการเบิกเฉลี่ย 67/521/946 ต่อเดือน → "🔴 มีเครื่อง ไม่มีหัว" ถูกตามข้อมูลที่บอทอ่าน (Available = quantity − reserved, ติดลบถูกตัดเป็น 0) · หัวคนละ Depth ใช้แทนกันไม่ได้ จึงไม่รวมกัน
- ข้อสังเกต: SKU `FM2-79-U03009-04` "(Volume: 20000 SH, Depth: 2.0 mm)" ชื่อไม่มี "Cartridge MPT" → ไม่เข้ากฎหัว MPT (CEV 200 reserved 200, CLP 3,132, CTW 13,082) — **รอเจ้าของยืนยัน** ว่าต้องนับเป็นหัว MPT หรือไม่
- **แก้**: (1) ตาราง "🏬 สาขาที่ต้องจัดการ" เอาตัวกรอง "ทีมระบุ" (`#hrRa`) และช่อง "ผู้ใส่ความเห็น" ออก · `HDR.ra` ถูกลบ · ถ้ายังไม่เคยเลือกชื่อ ตอนกด 💾 จะเด้งกล่อง `raAskAuthor()` ให้เลือกชื่อครั้งเดียว (จำใน localStorage `dp-note-author`) · หน้า วันหมดอายุ/เคลียร์ ยังมีช่องเดิม (2) แถว none/urgent แสดง "ℹ️ สาขานี้มีหัวรุ่นอื่น: 1.5 mm 19,437 · …" (`otherDepth` ใน viewHeads — รวม stock ของ SKU อื่นที่ใช้กฎหัวเดียวกันที่สาขานั้น)
- แก้เฉพาะ public/ → Ctrl+F5 พอ · ทดสอบ Playwright ผ่าน (กล่องถามชื่อ, hint, smoke ทุกหน้า ไม่มี error)

## 🔧 รอบ 15 ต.ค. — หน้าหัว·เครื่อง: ตัวเลือก "รวม/ไม่รวมของหมดอายุ" (APP_BUILD 2026-10-15a / sw dp-v61)
- เจ้าของยืนยัน: 19K ที่ CEV คือหัว 1.5 mm lot IN000001979 ที่**หมดอายุแล้ว** (exp 26/08/2023) → ไม่ใช่บั๊ก · U03009 (20000 SH, Depth 2.0) ที่ CEV มีแค่ 200 reserved
- เพิ่ม select `รวมของหมดอายุ / ไม่รวมของหมดอายุ` (`HDR.exp` '' | 'excl') ทั้งตาราง "ต่อ SKU" (`#hsExp`) และ "สาขาที่ต้องจัดการ" (`#hrExp`) ใช้ร่วมกัน · ไม่รวม = โหลด `/api/lots?days=0` (exp ≤ วันนี้) แล้วหัก (qty − reserved) ออกจากสต็อกรายสาขา (`loadExpLots`, `hdStock`, cache `HD.lots[co]` ล้างพร้อม HD.data) · กระทบ: แถวสาขา, การ์ดกางสาขาต่อ SKU, hint "หัวรุ่นอื่น" · **ไม่กระทบ** เพดาน/แนะนำสั่ง (applyHeadCap) · ค่าเริ่มต้น = รวม (เหมือนเดิม) ไม่จำข้ามรีเฟรช
- แก้เฉพาะ public/ → Ctrl+F5

## 🏬 รอบ 15 ต.ค. (บ่าย) — ตารางสาขา: เลือกหลาย SKU (APP_BUILD 2026-10-15b / sw dp-v62)
- เพิ่ม multi-select "ทุก SKU" (`msDropdown('hrPick')` + `bindMsf(el,'hrPick',HDR,'pick',…)`) ในตาราง "🏬 สาขาที่ต้องจัดการ" · `HDR.pick[]` กรอง `o.x.it.code` · ตัดรหัสที่ไม่อยู่ในบริษัทปัจจุบันทิ้ง · ปุ่ม ✕ ล้างการกรอง ล้าง pick ด้วย · CSS `.msf[data-msf-id=hrPick]` ใช้ขนาดเดียวกับ hsPick · ใช้ร่วมกับตัวกรองสถานะ/สาขา/ของหมดอายุได้ · แก้เฉพาะ public/ → Ctrl+F5

## 🟢 รอบ 15 ต.ค. (เย็น) — ตารางสาขา: "แสดงแถวที่ปกติด้วย" (APP_BUILD 2026-10-15c / sw dp-v63)
- เจ้าของถามว่าหัว Depth อื่นที่สาขามี (เช่น PMN มี 2.0 mm 4,968) ไม่ใช่ SKU อื่นหรือ → ใช่ แต่ตารางโชว์เฉพาะแถวที่ต้องจัดการ (st ≠ ok) แถวปกติเลยถูกซ่อน เหลือแค่ hint ใต้ชื่อ SKU
- เพิ่ม checkbox `#hrOk` ("แสดงแถวที่ปกติด้วย", `HDR.ok`) · `brOk` = แถว st 'ok' · `brAll = HDR.ok ? [...brRows, ...brOk] : brRows` ใช้กับ shown/brOpts/ตัวกรองสถานะ (เพิ่มตัวเลือก 🟢 พอ เมื่อติ๊ก) · KPI "🔴 มีเครื่องแต่หัวหมด" ยังนับจาก brRows เหมือนเดิม · ปุ่ม ✕ ล้างจะเอาติ๊กออก · แก้เฉพาะ public/ → Ctrl+F5

## 🔎 รอบ 16 ต.ค. — ค้นรหัสไม่เจอทั้งที่ Odoo มีของ = SKU ถูกตั้ง INACTIVE (APP_BUILD 2026-10-16a / sw dp-v64 · **แก้ src/ → restart Start-Dashboard**)
- เคส `FGP-83-B29001-00` (Juvelook 50 mg, SLC): อยู่ใน dp แต่ `active='INACTIVE'` / whs=INACTIVE (ทีมเป็นเจ้าของคอลัมน์นี้ — บอทไม่แตะ ตามหัว master_sync.py) → หน้า "รายการ SKU" ปกติโหลดเฉพาะ ACTIVE (`/api/items` WHERE active != 'INACTIVE') เลยค้นไม่เจอ · ข้อมูลจริง: คลัง EKW 19 + สาขา 43 = 62, เบิก 3 เดือนล่าสุด 202, ทั้ง 12 เดือนมีการเบิกทุกเดือน → ไม่ควร INACTIVE · ไม่มีประวัติใน activity_log ว่าใครเปลี่ยน (มาจาก sheet เดิม)
- ภาพรวมทั้งฐาน (ข้อมูล 16 ต.ค.): INACTIVE 1,315 SKU · มีของ 339 · มีของ+เบิก 3 เดือนล่าสุด 70 (เช่น FM2-89-D18001-05 2M SH 442,840, FM2-79-U03009-04, IN000001986 DEMA BOOSTER, Surgical Gown L/XL, SYLFIRM XE-25 Tip)
- **แก้ (ไม่แก้ค่า active เอง — เป็นของทีม)**: `/api/items` เพิ่ม `inactiveHint[]` (INACTIVE ที่ยังมีของ: company, code, name, stock, use3) เฉพาะตอนไม่ได้ ?all=1 · `S.inactiveHint` · หน้า SKU มี `#inaBox`: (1) ค้นคำ ≥2 ตัวอักษรที่ตรงกับ INACTIVE → กล่องเหลือง "ไม่ได้หาย — ทีมตั้งเป็น INACTIVE" + ปุ่มแสดงรายการ INACTIVE (2) ไม่ได้ค้น → แถบเล็ก "⚠ มี N SKU INACTIVE แต่ยังมีของและมีการเบิก 3 เดือนล่าสุด" ตามบริษัทที่เลือก
- ข้อสังเกต: ชื่อ SKU จาก Odoo เป็น "(Strength: 50 mg)" ไม่มีชื่อแบรนด์ Juvelook (อยู่ใน sku_lots.product) → ค้นด้วยคำว่า Juvelook ไม่เจอ · ถ้าต้องการให้ค้นจากชื่อสินค้าใน lot ด้วย = งานถัดไป

## 🛒 รอบ 19 ต.ค. — หน้า "เสนอซื้อ (AI)" "ไม่ทำงาน" = ไม่ใช่บั๊ก แต่ไม่มีคำอธิบาย (APP_BUILD 2026-10-19a / sw dp-v65 · แก้เฉพาะ public/)
- อาการ: ไทล์ วิกฤต = 0 / ระวัง 7 / เฝ้าดู 16 (รวม 23) ทั้งที่หน้า SKU มี SKU สีแดง เช่น IN000001233 Xeomin-Diamond (ของ 400, PO ค้าง 2,000, พอใช้ 9 วัน < LT 12)
- สืบด้วยสำเนา DB จริง 19 ต.ค. (รัน local-server พอร์ต 8898 + hook `window.__dp` ในสำเนาดีบัก ไม่ใช่ใน dp จริง) ทำซ้ำได้ตรงกับที่เห็น (23 รายการ) → ตรรกะ `proposeRows()` ถูกตามดีไซน์: เสนอเฉพาะ conf ≠ none/low (ค่าเริ่มต้น สูง+กลาง) **และ `aiEval().suggestQty > 0`**
  - Xeomin: conf สูง · AI level แดง แต่ suggestQty = 0 เพราะ ของ 400 + PO 2,000 ≥ เป้า (กฎเดิมเสนอ 480) → หายจากหน้านี้ ทั้งที่จริง "ต้องตาม PO / เร่งของ"
  - ทั้งฐาน (SLC) หน้า SKU สีแดง/ส้มที่ไม่ถูกเสนอ ≈ 210 SKU: AI ไม่มั่นใจ (low) 147 · มี PO ค้างครอบคลุมแล้ว 59 · AI ว่าพอ 4 · และ **ไม่มี fc เลย 1,638 SKU** (InterLab 1,338 + Claire 278 ไม่เคยอยู่ในโมเดล · SLC/Lumie ไม่ตรงรอบ)
  - ค่าพยากรณ์ล่าสุด 2 ต.ค. (เดือน 2026-10) — รอบถัดไปเดือน พ.ย. (บอท "dp Forecast Monthly" หลังวันที่ 2) · stock/lot/PO/ต้นทุน sync ทุกเช้า (ล่าสุด 19 ต.ค. 09:48 ไทย)
- **แก้**: เพิ่มการ์ด "🔎 วิกฤต/ระวังในหน้ารายการ SKU ที่ไม่อยู่ในรายการเสนอซื้อ" ใต้ตาราง (`prSkipped(allRows)`) จัดกลุ่มตามเหตุผล (ทีมระบุ ปกติ/HOLD · ไม่มี fc · AI ไม่มั่นใจ · ไม่ถึงมั่นใจสูง · 🚚 PO ค้างครอบคลุม ตาม PO/เร่งส่ง · AI ว่าพอ · ถูกกรอง Auto PO) กางดูรายการ ≤30 แถว/กลุ่ม · **ไม่เปลี่ยน** เกณฑ์ `confOf()`/`proposeRows()`/จำนวนที่เสนอ (กฎข้อ 2-3 ด้านบน) · ถ้าจะให้ AI เสนอ "ตาม PO" ให้เป็นงานแยก ห้ามส่ง qty 0 เข้าคิว PR
- คู่มือประจำวัน/เดือน (ตอบเจ้าของแบบ step-by-step): เช้า = บอท AURA "dp Stock Sync" ส่งเอง (เช็ค `logs\sync_dp.log` / หัวเว็บ "ข้อมูล ณ …") · ปุ่ม 🔄 ส่งทั้งหมดขึ้น dp อีกครั้ง ใน RUN.bat UI (127.0.0.1:8765) · เดือนละครั้ง "dp Forecast Monthly" (`ml\monthly_forecast.py`) หรือมือ `pull_from_dp → run_all → push_to_dp --company X` · เปิด Start-Dashboard ค้างไว้ (บอทยิง localhost:8787)

## 🧴 รอบ 20 ต.ค. — รายการ SKU: ซ่อนซิลิโคนเต้านม (Make-to-order) (APP_BUILD 2026-10-20a / sw dp-v66 · แก้เฉพาะ public/)
- เจ้าของ: ชื่อ LIKE `%Mentor Smooth%` / `%Motiva%` เป็น Make-to-order (LT สั้น ของแพง ไม่สต็อก) → ไม่ให้ขึ้นปนในรายการ SKU
- เพิ่ม `MTO_PATS = ['mentor smooth','motiva']` + `isMto(it)` (ตรงกับชื่อ ไม่สนตัวพิมพ์) + checkbox **"ซ่อนซิลิโคน (Make-to-order) (N)"** ข้างปุ่ม ล้างตัวกรอง (`#fMto`) · ค่าเริ่มต้น = **ซ่อน** · จำใน localStorage `dp-hide-mto` ('0' = แสดง) · `fClear` ไม่รีเซ็ตค่านี้ · N = จำนวนที่ถูกซ่อนในบริษัทที่เลือก (SLC = 171 SKU ตาม DB 19 ต.ค.)
- `filteredRows(forSkus)` — ซ่อนเฉพาะเมื่อเรียกจากหน้ารายการ SKU (กรอง/เรียง/Export CSV/เลือกทั้งหมด) · **หน้าภาพรวม (dashboard) ยังนับรวมเหมือนเดิม** และหน้าเสนอซื้อ (AI)/สาขาตุน ยังไม่ซ่อน (รอเจ้าของยืนยันว่าจะให้ซ่อนด้วยไหม)
- อยากเพิ่มคำค้นอื่น แก้ `MTO_PATS` ที่เดียว

### ปรับ 20 ต.ค. (รอบ 2) — `MTO_PATS` = `['mentor','motiva']` (APP_BUILD 2026-10-20b / sw dp-v67)
เจ้าของสั่งใหม่เป็น `LIKE %Mentor%` (กว้างกว่า Mentor Smooth) → ซ่อนเพิ่ม Mentor Boost ฯลฯ · DB 19 ต.ค.: SLC mentor ทั้งหมด 70 SKU (เดิม Smooth 15) · motiva 156 ยังคงซ่อน · ข้อควรระวัง: `mentor` จะตรงชื่ออื่นที่มีคำนี้ด้วย (ตอนนี้ไม่พบอย่างอื่นนอกซิลิโคน)


## ปรับ 20 ต.ค. (รอบ 3) — การ์ด 🚚 PO ค้าง ใน drawer (build 2026-10-20c · sw dp-v68)
เจ้าของถาม: "PO ค้าง 2,000 ขอเลข PO / ทำเป็น link / card บอกของเข้าวันไหน delay กี่วัน จะได้ตามถูก"
- **endpoint ใหม่** `GET /api/items/:company/:whs/:code/open-pos?inv=` (src/index.js ถัดจาก /lots) — join `po_prices` (เลข PO/ผู้ขาย/จำนวนบรรทัด) กับ `vendor_docs` (date_planned, qty_received, date_done, late_days) ด้วยเลข PO
- **⚠ `vendor_docs.state` ใช้ตัดสินค้างไม่ได้** (PO2610-0381 ยังไม่รับของก็ state='done') → ค้าง = `qty_received < qty_ordered AND date_done IS NULL`
- ใบ 1 บรรทัด → ค้างแม่น (line_qty − received) · ใบหลายบรรทัด → received เป็นยอดรวมทุกบรรทัด แยกราย SKU ไม่ได้ จึงบอกแค่ "ยังรับไม่ครบ" และรับเฉพาะใบที่สั่งภายใน 180 วัน
- `hist` = 5 ใบล่าสุดที่รับครบ + late_days → เฉลี่ยว่าผู้ขายส่งช้าเท่าไร
- **UI** `renderOpenPos()` (app.js ก่อน renderLots) · การ์ด `#drPos` ซ่อนเมื่อไม่มี PO ค้าง · เลข PO กด = คัดลอก (วางค้นใน Odoo › Purchase) · ปุ่ม "เปิด Odoo ›" ไป `https://odoo.slc-group.com/web#model=purchase.order&view_type=list` · delay = S.asOf − date_planned (เลยกำหนด N วัน / ครบกำหนดวันนี้ / อีก N วัน)
- **ลิงก์ตรงเข้าใบ PO ยังทำไม่ได้** — dp ไม่มี id ของใบใน Odoo (ต้องให้บอทส่ง purchase.order.id เพิ่มใน vendor-docs แล้วลิงก์ `/web#id=<id>&model=purchase.order&view_type=form`)
- การ์ดเตือนเมื่อ Odoo `po_out` รวม ≠ ผลรวมที่ dp ระบุเลขได้ (Xeomin IN000001233: ค้าง 2,000 แต่พบ PO2610-0381 = 1,000 ส่วนที่เหลือ 1,000 ไม่มีเลขใบ — น่าจะใบ draft/ยังไม่ confirm หรือบอทยังไม่ส่ง)
- ต้อง restart Start-Dashboard (แก้ src/) + Ctrl+F5

### ต่อ (build 2026-10-20d · sw dp-v69) — เลข PO อ้างอิงข้างตัวเลข
เจ้าของ: "PO +2000 อ่ะ ฉันต้องการ Reference" → แสดงเลข PO ในกล่อง callout ("มี PO ค้าง 2,000 PO2610-0381 (1,000)") และใต้ช่อง "พร้อมใช้ (+PO)"
- `PO_REFS` cache + `poRefsHtml(it)` + `bindPoRefs()` (app.js ก่อน renderOpenPos) · ช่อง `.po-refs` / `.po-refs-t` เติมหลัง /open-pos โหลดเสร็จ · กด = คัดลอกเลข PO + เลื่อนไปการ์ด #drPos
- ไม่แตะ src/ (เปลี่ยนเฉพาะ public/) → แค่ Ctrl+F5


## ปรับ 20 ต.ค. (รอบ 4) — PO ค้างปลอม 2,000 · ซ่อน MTO เพิ่ม · แท็บ 🚚 ตาม PO/เร่งส่ง (build 2026-10-20e · sw dp-v70)
เจ้าของเช็ค Odoo: Xeomin IN000001233 มีใบรับของรอรับแค่ PO2610-0381 = 1,000 (Deadline 19/10) แต่ dp โชว์ PO ค้าง 2,000
- **สาเหตุ (บอท master_sync.py ข้อ 4):** po_out = Σ(product_qty − qty_received) ของ *ทุกบรรทัด PO* (state purchase/done) ทั้งประวัติ → บรรทัดเก่าที่ปิดโดยรับไม่ครบ/ไม่เคยกดรับ ค้างสะสมเป็นของปลอม
- **แก้ (บอท):** ใช้ `stock.move` ที่มี `purchase_line_id`, state ∈ waiting/confirmed/partially_available/assigned, Σ product_qty ต่อสินค้า = ของที่รอรับจริงตามใบรับของ · ถอยไปวิธีเดิมถ้าอ่านไม่ได้ · log จำนวนสินค้าที่ต่างจากวิธีเดิม + 8 ตัวอย่าง (`logs\sync_dp.log`) — **ยังไม่ได้ทดสอบกับ Odoo จริง** ต้องดู log รอบแรกหลังกด 🔄
- ต้อง **เปิด RUN.bat ใหม่ + กด 🔄 ส่งทั้งหมดขึ้น dp** เพื่อให้ตัวเลขใหม่เข้า dp
- **ซ่อน Mentor/Motiva** ในหน้า "เสนอซื้อ (AI)" (`proposeRows`), "สาขาตุน · คลังขาด" (`viewHoard`) และ KPI สาขาตุนบน Dashboard — ใช้ค่าเดียวกับหน้า SKU (`mtoHide()`, localStorage dp-hide-mto) มี checkbox `#prMto` / `#hdMto`
- **แท็บใหม่ "🚚 ตาม PO / เร่งส่ง"** ในหน้าเสนอซื้อ (`renderChase`, state `CH`): endpoint ใหม่ `GET /api/open-pos?company=` (ทุกบรรทัด PO ค้างของบริษัท) จับกับ SKU ด้วย code/inv_id · เฉพาะ SKU ที่ r.po>0, ACTIVE, avg>0 · ตัวกรอง เลยกำหนด / ครบใน 7 วัน / ของหมดก่อนของมา / ทั้งหมด · เรียงช้าสุดก่อน · ค้างเกิน 90 วันติดป้าย "🕰 ค้างเก่า" · กดเลข PO = คัดลอก
- ต้อง restart Start-Dashboard (แก้ src/)


## ปรับ 20 ต.ค. (รอบ 5) — PO ค้าง = เฉพาะที่ยืนยันด้วยเลข PO (build 2026-10-20f · sw dp-v71)
เจ้าของ: "เลข 2000 ผิด เอาเฉพาะที่มีเลข PO มายืนยัน"
- **src/index.js `verifiedPoOut(env)`** + ใน `/api/items`: ถ้าบริษัทนั้นมี vendor_docs(PO) → `it.po_out_ekw` = ยอดที่ยืนยันด้วยเลข PO, `it.po_out_tlh` = 0, ค่าที่บอทรายงานเดิมเก็บไว้ที่ **`it.po_out_odoo`** (calc.js ใช้ po_out_ekw+tlh เหมือนเดิม → สถานะ/ROP/เสนอซื้อ/เหลือใช้ ใช้ยอดใหม่ทั้งหมด)
- นับเฉพาะ PO ที่: มีเลขใบ (po_prices) · qty_received < qty_ordered · date_done IS NULL · date_planned ไม่เกิน 90 วันที่แล้ว (ค้างเก่า = น่าจะปิดไปแล้ว ไม่นับ) · ใบหลายบรรทัดนับเฉพาะสั่งภายใน 180 วัน และประมาณ = line_qty × (1 − รับ/สั่ง)
- บริษัทที่ไม่มี vendor_docs เลย → ใช้ค่าบอทเดิมไม่แตะ
- การ์ด 🚚 ใน drawer บอกส่วนต่าง "บอทรายงาน X แต่ยืนยันได้ Y — dp ใช้ Y"
- ผล Xeomin IN000001233: PO ค้าง 2,000 → 1,000 (PO2610-0381) สถานะ รอส่ง → ต้องสั่ง/PLAN (ระวัง) เพราะ PO ที่ยืนยันได้ไม่พอ
- ข้อควรระวัง: PO ที่เพิ่งเปิดวันนี้และยังไม่เข้า po_prices/vendor_docs (บอทซิงค์วันละรอบ) จะยังไม่นับจนกว่าซิงค์รอบถัดไป
- ต้อง restart Start-Dashboard (แก้ src/)


## 19-20 ต.ค. — Lumie ไม่เคยอัปเดตจากบอท (บั๊กฝั่งบอท master_sync.fetch_master)
เจ้าของเช็ค FM2-80-B06003-05 (Lumie): dp โชว์ avg 239 / SOH 0+11 / ใช้ 2 เดือน แต่ Odoo/ชีท = EKW 300 · สาขา 1,318 · 7-10 = 181/297/676/1,367
- **สาเหตุ:** items ของ Lumie ทั้ง 170 แถวค้างที่ excel-upload 8 ก.ย. — บอทดึง Lumie ได้ 151 สินค้า แต่ Odoo มีบริษัทชื่อขึ้นต้น "Lumie" อีกบริษัท (ไม่ได้ map ใน DP_COMPANY) → `dp_company_name()` ตัดคำแรก = "Lumie" ซ้ำ → รอบที่ 2 (0 สินค้า) เขียนทับ `out["companies"]["Lumie"]` → ไม่มีข้อมูลส่งขึ้น dp
- **แก้ (บอท):** ชื่อซ้ำ + ไม่มีสินค้า → ข้าม ไม่เขียนทับ · ชื่อซ้ำ + มีสินค้า → ใช้ชื่อ `<ชื่อ>-<id>` · log บอกชัด
- **ต้อง:** เปิด RUN.bat ใหม่ + กด 🔄 ส่งทั้งหมดขึ้น dp → Lumie จะอัปเดตเป็นครั้งแรก (ตรวจ log: "[Lumie] ได้ 151 สินค้า" และ "ชื่อซ้ำ/ข้าม")


## ปรับ 20 ต.ค. (รอบ 6) — เฉลี่ยการใช้ตั้งแต่เดือนที่เริ่มมีใช้ · หน้าภาพรวมไม่ถูกกรองด้วยคำค้นเก่า (build 2026-10-20g · sw dp-v72)
- **calc.js `usageWindow()` + `cfg.fromFirstUse` (ค่าเริ่มต้น true):** computeAverage/analyzeSeries ตัดเดือนว่าง (0) *ก่อนเดือนแรกที่มีการใช้* ออกจากหน้าต่าง avgWindow (12) — เจ้าของยืนยัน (Lumie เพิ่งเริ่มขายแค่ 3 เดือน เฉลี่ย 12 เดือนแล้ว AVG 94 ต่ำเกิน → ขึ้น OVER ทั้งที่ของไม่พอ) · ขั้นต่ำ 3 เดือนล่าสุดเสมอ (กัน SKU ที่เพิ่งมีการใช้เดือนเดียวพุ่งผิดปกติ) · เดือนว่างหลังเริ่มใช้ยังนับตามเดิม · ปิดได้ด้วย `fromFirstUse:false` ใน settings
- มีผลกับทุกบริษัท/ทุก SKU ที่เพิ่งเริ่มขาย (AVG, SD, pattern, ROP, สถานะ) — drawer เขียน "นับตั้งแต่เริ่มมีการใช้ N เดือน" เมื่อหน้าต่างสั้นกว่า avgWindow
- ตัวอย่าง Lumie FM2-80-B06003-05: AVG 94 → 376, เหลือใช้ 514 วัน → 129 วัน, OVER → OK
- **หน้าภาพรวมเหลือ 1 SKU (เจ้าของว่า "พัง"):** ต้นเหตุ = `filteredRows()` ใช้คำค้น `S.f.q` ของหน้า SKU กรองหน้าภาพรวมด้วย ทั้งที่หน้าภาพรวมไม่มีช่องค้นหา → ค้นรหัสในหน้า SKU แล้วกลับมาภาพรวมเห็นแค่ตัวนั้น · แก้: คำค้นกรองเฉพาะ `forSkus=true`
- ต้อง restart Start-Dashboard (calc.js ถูก import โดย src/) + Ctrl+F5

## 20 ต.ค. 2569 รอบ 7 — "PO ค้าง" ของ dp ตรงกับหน้าบอท/Odoo (ใบรับยังไม่ Done)
- **ปัญหา:** หน้าบอท "PO ที่ยังค้างรับ" (20 บรรทัด, Xeomin ไม่มี) ≠ dp แท็บตาม PO (120 แถว, Xeomin วิกฤต "200 +1,000") เพราะ dp ประมาณเองจาก po_prices × vendor_docs (state ใช้ไม่ได้) ส่วนบอทดูใบรับสินค้า (stock.move) จริง
- **ตรรกะเดียวทั้งสองฝั่ง:** บอท `po_dates.fetch_outstanding_po_lines` (PO state purchase + move ยังไม่ done/cancel; ค้าง = สั่ง − รับ) → `dp_sync.push_open_pos` → `POST /api/import/open-pos` (ต่อบริษัท แทนที่ทั้งชุด ส่งแถวว่างได้) → ตาราง `open_po_lines` + `open_po_meta` (สร้างเองด้วย ensureOpenPoTables)
- **dp ใช้ข้อมูลนี้ใน 3 จุด:** `verifiedPoOut()` (→ it.po_out_ekw ทุกสถานะ/ROP/เสนอซื้อ), `/api/items/:co/:whs/:code/open-pos` (การ์ด PO ใน drawer; hist 5 ใบที่รับครบยังมาจาก po_prices×vendor_docs), `/api/open-pos?company=` (แท็บ ตาม PO/เร่งส่ง)
- **Fallback:** บริษัทที่ยังไม่เคยได้ open_po_meta (บอทรุ่นเก่า/ยังไม่ได้กด 🔄) ใช้วิธีประมาณเดิม (po_prices×vendor_docs) ตามเดิม → ไม่พัง
- บอทส่งทุกบริษัทที่ master_sync map (SLC/Claire/AAS/InterLab/Lumie) ผ่าน inv_id (default_code) เมื่อไม่มี ref_old_id · แถว EX* ถูกตัด
- **Deploy:** src/index.js เปลี่ยน → restart Start-Dashboard · บอท: เปิด RUN.bat ใหม่ + กด 🔄 "ส่งทั้งหมดขึ้น dp อีกครั้ง" (public/ ไม่เปลี่ยนรอบนี้)
- ทดสอบ: Xeomin IN000001233 → 1,000 (PO2610-0381) ตรงกับ Odoo; บริษัทไม่มี meta ยังใช้ fallback
## 20 ต.ค. 2569 รอบ 8 — 📚 ค้นหา SKU ให้ครบ (รหัส + ชื่อ) แม้สินค้าไม่มีสต็อก/ยอดใช้
- **ปัญหา:** ค้น "lafullan"/"Gauze Drain Sterile" ไม่เจอ — (1) สินค้าที่ไม่มีสต็อก/ยอดใช้/PO ในรอบข้อมูล บอทไม่ส่งเป็น SKU จึงไม่มีแถวใน dp (2) สินค้า ~225 ตัวชื่อใน dp เหลือแค่ "(Size: …)" (แก้ที่บอท master_sync.full_product_name)
- **แก้:** ตาราง `odoo_catalog(company, code, inv_id, name)` (ensureCatalogTable, ไม่แตะ items) · บอทส่งผ่าน `POST /api/import/catalog` (แทนที่ต่อบริษัท) · `GET /api/catalog?q=&company=` ค้นรหัส/inv_id/ชื่อ (≥2 ตัวอักษร, สูงสุด 40) คืน inDp (null/ACTIVE/INACTIVE)
- **หน้า SKU:** กล่อง `#catBox` ใต้ตัวกรอง — พิมพ์ค้นแล้วโชว์ "📚 พบใน Odoo N รายการที่ไม่อยู่ในตาราง" (ไม่มีใน dp / INACTIVE / ชื่อใน dp ยังเป็นชื่อเก่า) + ลิงก์ "ค้นรหัสนี้" · debounce 350 ms · APP_BUILD 2026-10-20h · sw dp-v73
- **ใช้:** restart Start-Dashboard (src เปลี่ยน) + Ctrl+F5 · บอท: เปิด RUN.bat ใหม่ + กด 🔄 (ขั้น "[dp] ส่งแค็ตตาล็อกสินค้าขึ้น dp แล้ว") — จนกว่าจะส่ง กล่องนี้ว่างเปล่า
## 20 ต.ค. 2569 รอบ 9 — ☑ ตัวกรอง "ซ่อนรหัส EX*"
- เจ้าของไม่ดูสินค้ารหัสขึ้นต้น EX → checkbox **ซ่อนรหัส EX\*** ในหน้า **เสนอซื้อ (AI)** (`#prEx`) และแท็บ **ตาม PO / เร่งส่ง** (`#chEx`) · ใช้ค่าเดียวกัน (localStorage `dp-hide-ex`, ค่าเริ่มต้น = ซ่อน)
- `isEx(it)` = code หรือ inv_id ขึ้นต้น `EX` (ไม่สนตัวพิมพ์) · `exHide()` · ใช้ใน proposeRows, renderChase (รายการ + นับ noRef) · ไม่กระทบหน้ารายการ SKU/ภาพรวม · APP_BUILD 2026-10-20i · sw dp-v74
- ทดสอบ Playwright: ติ๊ก = EX 0 แถว · เอาติ๊กออก = 4 แถว · ไม่มี JS error
## 21 ต.ค. 2569 รอบ 10 — เส้น ROP+Buffer · % เทียบ ROP · การ์ด Class/รูปแบบ · 📗 Excel ส่งจัดซื้อ — `APP_BUILD 2026-10-21a` · `sw dp-v75`
เจ้าของ: เห็นสต็อกต่ำกว่า ROP แล้วไม่สบายใจ / อยากรู้ Auto หรือ Non-Auto / อยากส่งรายการวิกฤตให้ทีมจัดซื้อเป็น Excel
- **กราฟ Stock runway (drawProjection):** เส้นเหลือง `ROP+N%` (จุดสั่งก่อนถึง ROP) · N = ช่อง "Buffer เหนือ ROP [10] %" ที่หัวการ์ดกราฟ (localStorage `dp-rop-buf`, ค่าเริ่มต้น 10, ใส่ 0 = ซ่อนเส้น) · ป้าย "วันนี้" บนกราฟบอก % ต่ำ/สูงกว่า ROP ด้วย · legend เพิ่ม ROP+N%
- **การ์ด ROP:** `ropGapHtml(r)` — "ตอนนี้ต่ำกว่า/สูงกว่า ROP X% (±จำนวน)" (ใช้ r.available = ไม่รวม PO) + บรรทัด "รวม PO แล้ว …" ถ้ามี PO + บรรทัดเทียบเส้น ROP+N% · อัปเดตทันทีเมื่อแก้ Buffer
- **การ์ดใต้รูป (`classPatternCard`):** Class + ป้าย Auto PO (AR*) / Non-Auto + รูปแบบการใช้จากโมเดล (`FC_SEG_LBL[it.fc_seg]` เช่น "นิ่ง — พยากรณ์ได้ดี") · ห่อรูป+การ์ดด้วย `.media-col` (id `drMedia` เดิมไม่เปลี่ยน)
- **📗 Excel ส่งจัดซื้อ (`exportBuyXlsx(list,title,note)`):** ปุ่ม `#btnBuy` หน้ารายการ SKU (ส่งออกรายการที่กรอง/เรียงอยู่ — กรอง "วิกฤต" ก่อนกดได้) และ `#prXlsx` หน้าเสนอซื้อ AI (ที่เลือกไว้ ถ้าไม่เลือก = ทั้งหมดที่แสดง, ใช้จำนวนที่ทีมแก้) · ไฟล์ `dp_จัดซื้อ_<วันที่>.xlsx` 2 ชีต: **สรุป** (จำนวน SKU + มูลค่าตามความเร่งด่วน, ตัวกรอง, หมายเหตุ) และ **รายการ** (รหัส/ชื่อ/Class/Auto/ผู้ขาย/ความเร่งด่วน/คงเหลือ/PO ค้าง + เลข PO จาก /api/open-pos/ใช้เฉลี่ย/เหลือใช้/LT/ROP/ควรสั่งภายใน/จำนวนสั่ง/MOQ/ราคา/มูลค่า, freeze+autofilter) · ใช้ SheetJS เดิม (vendor/xlsx)
- ไม่แก้ src/ → แค่ Ctrl+F5 · ทดสอบ Playwright: drawer ครบ/Buffer 10→20 อัปเดตเส้น+การ์ด · ดาวน์โหลด xlsx ทั้ง 2 หน้า (openpyxl อ่านได้, สรุปตรงกับรายการ) · ไม่มี JS error
## 22 ต.ค. 2569 รอบ 11 — 📅 กราฟการใช้รายเดือนมีเดือนปัจจุบัน (Actual / Forecast) — `APP_BUILD 2026-10-22a` · `sw dp-v76`
เจ้าของ: "trend สุดแค่กันยายน ตอนนี้ตุลาคมแล้ว — ขอ Actual กับ Forecast เต็มเดือน เลือกได้"
- **ต้นเหตุ:** Master ส่งเฉพาะ "เดือนที่ปิดแล้ว" (ถูกต้อง — เดือนที่ยังไม่จบห้ามปนเข้า AVG/ROP) กราฟจึงหยุดที่เดือนปิดล่าสุด
- **ข้อมูลใหม่:** ตาราง `usage_mtd(company, code, inv_id, month, asof, qty)` (ensureMtdTable) · บอทส่ง `POST /api/import/mtd` (replace ต่อบริษัท) = ยอดเบิกตั้งแต่วันที่ 1 ถึงตอนที่บอทรัน (นิยามเดียวกับ usage: stock.move.line done → ลูกค้า) · อ่านด้วย `GET /api/items/:co/:whs/:code/mtd?inv=` (null = บอทยังไม่เคยส่ง) — **ไม่แตะ usage_json / AVG / ROP / สถานะใดๆ**
- **กราฟ (drawChart):** เพิ่มแท่งเดือนปัจจุบัน (เดือนถัดจากเดือนปิดล่าสุด ป้าย ◔) · ปุ่มสลับที่หัวการ์ด `#drCurSw` = Actual ถึงวันนี้ / Forecast เต็มเดือน / ทั้งคู่ (จำ localStorage `dp-cur-mode`, ค่าเริ่มต้น ทั้งคู่) · Forecast = `it.fc_next` เมื่อ `it.fc_month` = เดือนนั้น (ไม่ตรง = ไม่แสดง) · "ทั้งคู่" วาดซ้อนกัน (Forecast แท่งกว้างจาง, Actual แท่งแคบเข้มทับ = ดูว่าเบิกไปกี่ % ของที่คาด) · บรรทัดสถิติใต้กราฟบอก "เบิกแล้ว X (ถึงวันที่…) · AI คาดเต็มเดือน Y (Z% ของคาด)"
- **ใช้:** restart Start-Dashboard (src เปลี่ยน) + Ctrl+F5 · บอท: เปิด RUN.bat ใหม่ + 🔄 (log "[dp] ส่งยอดเบิก 2026-10 ถึง … ขึ้น dp แล้ว") — จนกว่าจะส่ง ปุ่ม Actual ไม่มีแท่ง (Forecast ยังแสดง)
- ทดสอบ Playwright (ddtest): ทั้งคู่/Actual/Forecast ได้ dataset ถูก · stats ขึ้น "26% ของคาด" · ไม่มี JS error

### 🤖 คำตอบเรื่องโมเดล ML รายเดือน → รายวัน (22 ต.ค. 2569) — สรุปสั้น (รายละเอียดอยู่ `ml/CLAUDE.md`)
- โมเดลปัจจุบันทายยอด **รายเดือน** และ**ใช้ข้อมูลรายวันจาก JO อยู่แล้ว** (ฟีเจอร์ jo_lines/jo_n/jo_days/jo_qty) · ablation เดิม: ตัดตัวแปรแล้วต่างไม่ถึง 0.6 จุด · ML (80.9%) ชนะ naive (79.1%) ไม่มาก → คอขวดไม่ใช่ความละเอียดของข้อมูล
- ไม่แนะนำเปลี่ยนเป็น "โมเดลรายวัน" ทั้งก้อน: รายวันเป็น 0 เกือบหมด + ความคลาดเคลื่อนสะสมตอนรวมเป็นเดือน + AVG/ROP/LT ของ dp เป็นรายเดือน · ทางที่คุ้มคือ **เก็บเป็นโมเดลรายเดือน + เพิ่มฟีเจอร์ที่สรุปจากรายวัน** แล้ววัดด้วย walk-forward เดิม
- **Claude ยังไม่ได้ train/วัดผลจริง** (ไม่มี shell บนเครื่อง และข้อมูลห้ามออกนอกเครื่อง) → เขียน `ml/exp_daily_features.py` ให้เจ้าของรัน (เกณฑ์ผ่าน: p50 Accuracy +≥1.0 จุด และชนะ ≥5/7 รอบ) · ทดสอบสคริปต์กับข้อมูลสังเคราะห์ว่ารันจบ/ไม่มี leakage เท่านั้น — **ตัวเลขสังเคราะห์ไม่ใช่ความแม่นจริง**
- JO มีเฉพาะ SLC · Claire/InterLab/Lumie จะใช้ฟีเจอร์รายวันได้ต้องให้บอทดึงรายวันจาก Odoo เพิ่ม (ยังไม่ได้ทำ)
## 22 ต.ค. 2569 รอบ 12 — 🧭 วิธีซื้อตาม Class — `APP_BUILD 2026-10-22b` · `sw dp-v77`
เจ้าของ: "ของขาดเจ็บกว่าของเกิน เกินก็ให้ทีมขายไปปล่อยต่อ แต่เกินมากไปก็หัวขาดเหมือนกัน" + Class D = Consumable · M = ยา · S = (ตรวจแล้ว) ซิลิโคน/รากเทียม Motiva, SOFTXiL, MISTI แยกขนาด (S 155 · S1 92 SKU)
ที่มา: `ml/exp_segments.py` บนข้อมูลจริง (backtest 7 รอบ 6,837 แถว, LightGBM): AVG12 แย่กว่า AI p50 ชัด (A 59.9 vs 79.1 · B 59.9 vs 69.3 · Non-Auto 61.4 vs 78.1) · D/M/S ทายรายเดือนไม่ได้ (p50 48.9 / 30.9 / −2.8%) · q90 ของ D/S เกิน 238% / 167%
- **calc.js `buyPolicyOf(item, series, cfg)` → `evaluate()` คืน `r.policy` `r.policyWhy` `r.mm`** (กฎข้อ 1: ทุกหน้าได้ค่าจาก evaluate ตัวเดียว)
  | policy | Class (`classLetters` = ตัวอักษรนำหน้า ตัวใหญ่) | ทำอะไร |
  |---|---|---|
  | `fc` | A AR ASSEMBLY B C E | avg = `fc_next` (บังคับใช้ แม้สวิตช์ useForecast ปิด) · **safety = ค่ากลางเดิม (เผื่อ X วัน) ไม่บังคับตัวคูณโมเดล** (ตัวคูณเผื่อน้อยกว่า — ขัดกับ "ขาดเจ็บกว่า") · ไม่มี fc หรือ fc ≤ 0 แต่มีประวัติ → ค่าเฉลี่ยเดิม |
  | `minmax` | D · S/S1 ที่ใช้ ≥ `policyMinMonths` (4) จาก 12 เดือน | Min = max(เดือนหนักรองลงมา, เฉลี่ย) + เฉลี่ย×max(0, LT/30−1) · Max = Min + เฉลี่ย×max(reviewDays,30)/30 · สั่งเมื่อ (คงเหลือ+PO) < Min → เติมถึง Max |
  | `drug` | M | เหมือน minmax + เพดาน Max ≤ เฉลี่ย × `shelf_days`/30 × `shelfCapRatio` (0.7) — ถ้าเพดาน < Min ให้ Min ลงตาม |
  | `case` | S/S1 ใช้ < 4 เดือนจาก 12 | Min = Max = 0 → ไม่แนะนำสั่ง ไม่ขึ้นสีเตือน (เกิน = น้ำเงินได้) |
  | `legacy` | Class อื่น / ไม่มี Class | สูตรเดิมทุกอย่าง |
  - "เดือนหนักรองลงมา" = ตัดเดือนพุ่งครั้งเดียวทิ้ง (รุ่นแรกใช้เดือนสูงสุด → ยา IN000000051 ใช้ 90 ครั้งเดียว Min ขึ้น 90 — เกินไป)
  - สี Min/Max: แดง < ½Min · ส้ม < Min · ไม่มีเหลือง · น้ำเงิน = เกิน Max และเกิน maxMonths เดือน · ส่ง `redDays/orangeDays/yellowDays` เป็นวันเทียบเท่า (rop×0.5/daily, rop/daily) ให้ pool กลุ่มทดแทนใน app.js ใช้ต่อได้
  - `cfg.minQty/maxQty` (ต่อ SKU) ยังทับ Min/Max ได้ · ต่อ SKU ตั้ง `buyPolicy` = fc|minmax|drug|case|legacy (ฟอร์ม "ปรับค่าเฉพาะ SKU นี้") · ค่ากลาง `classPolicy` (true) `policyMinMonths` `shelfCapRatio` ที่หน้า ตั้งค่า
- **`shelf_days`**: `computeLotSummary` (src/index.js) เพิ่ม `ROUND(AVG(julianday(exp) − julianday(COALESCE(in_date, mfg))))` ต่อสินค้า · สรุปเก่าที่ไม่มีฟิลด์นี้คิดใหม่อัตโนมัติ 1 ครั้ง · app.js ใส่ `it.shelf_days` ตอนผูก lot
- **หน้าจอ**: การ์ดใต้รูปใน drawer (`classPatternCard(it, r)` → `policyHtml`) บอกวิธีซื้อ + Min/Max/เพดานอายุยา + เหตุผล · หน้า "เทียบวิธีคิด ROP" (ROP_METHODS) ส่ง `classPolicy:false` ให้ทั้ง 3 วิธี = เทียบสูตรล้วนเหมือนเดิม
- ผลบนสำเนา DB 19 ต.ค. (SKU ไม่ INACTIVE 3,218): fc 895 · drug 170 · minmax 192 · case 139 · legacy 1,822 (ไม่มี Class — ไม่แตะ) · S ที่ใช้นานๆ ครั้ง 54 ตัว red→green (เลิกแนะนำสั่ง) · ทดสอบ Playwright drawer 4 แบบ + หน้า settings/stats/propose/dashboard/score ไม่มี JS error
- ใช้: restart Start-Dashboard (src เปลี่ยน) + Ctrl+F5 · ปิดได้ที่ ตั้งค่า → "🧭 วิธีซื้อตาม Class" = ไม่ใช้
- รายงานแยก: `Demand_Planning\report\SKU_ไม่มีClass_มีสต็อก_2569-10-19.xlsx` (1,362 SKU ไม่มี Class/Unclassed มีสต็อก ~26.3 ล้าน · ไม่ใช้เลย 12 เดือน 697 SKU ~11.0 ล้าน · ไม่มีต้นทุน 51) — จากสำเนา DB 19 ต.ค.
## 24 ต.ค. 2569 รอบ 13 — 🔺 ความเข้มของการเตือน (`alertShift`) — `APP_BUILD 2026-10-24a` · `sw dp-v78`
เจ้าของ: "Feature ที่จัด วิกฤต/ระวัง/เฝ้าดู ดีมาก แต่ขอเพิ่มความเข้มข้น — สาขาเพิ่มขึ้นเรื่อยๆ ต้องโฟกัสและมองโลกในแง่ร้ายสูงขึ้น · เดิมวิกฤตที่ 3 คะแนน ตอนนี้ 2 ก็วิกฤตแล้ว · ทุก Category เฝ้าดูก็เลื่อนเป็นระวัง"
- **calc.js `DEFAULT_SETTINGS.alertShift = 1`** (0 ปกติ · 0.5 · 1 · 2 — clamp 0–3) · ตั้งที่หน้า ตั้งค่า → "🔺 ความเข้มของการเตือน" (ค่ากลางเท่านั้น ไม่มีต่อ SKU)
- เส้นแบ่งสีเลื่อนตามบันได `dayLad = [LT, LT+safety, LT+safety+รอบสั่ง, +รอบสั่ง, +รอบสั่ง, +รอบสั่ง]` (รอบสั่ง ≥ 1 วัน) · `redDays = step(dayLad, s)` · `orangeDays = step(dayLad, 1+s)` · `yellowDays = step(dayLad, 2+s)` · ค่าระหว่างขั้น (0.5) = เชิงเส้น
  - s = 1: วิกฤต < LT+safety (= ระวังเดิม) · ระวัง < LT+safety+รอบสั่ง (= เฝ้าดูเดิม = orderUpTo) · เฝ้าดู < +อีก 1 รอบสั่ง (แถบใหม่ — status OK เพราะยังไม่ต่ำกว่า orderUpTo)
  - Min/Max (policy minmax/drug): บันไดจำนวนชิ้น `qLad = [½Min, Min, (Min+Max)/2, Max, Max+½(Max−Min), Max+(Max−Min)]` · s = 1 → แดง < Min · ส้ม < กลาง Min–Max · **แนะนำสั่งเมื่อ (คงเหลือ+PO) < max(Min, เส้นส้ม)** เติมถึง Max · case (Min = Max = 0) ไม่กระทบ
  - **ไม่เปลี่ยน ROP / Max / orderUpTo / safety** (ROP card, ROP_METHODS เหมือนเดิม) · ยกเว้น s > 1 (legacy): เส้นส้มเลย orderUpTo → `suggestQty = max(orderUpTo, daily×orangeDays) − position` (กัน PLAN แต่จำนวน 0)
  - pool กลุ่มทดแทนใน app.js ใช้ `r.redDays/orangeDays/yellowDays` ของ SKU อยู่แล้ว → เข้มตามอัตโนมัติ · `r.alertShift` ส่งออกด้วย
- หน้า ตั้งค่า การ์ด "เกณฑ์สี" ขึ้นแถบ `alertShiftNote(g)` บอกว่าเข้มกี่ขั้น (ข้อความเกณฑ์ในการ์ด = ระดับปกติ)
- ทดสอบ node (calc.js): Class A ใช้ 30/เดือน LT 30 → SOH 30 = ส้ม(0) → แดง(1) · SOH 60 = เหลือง(0) → ส้ม(1) · SOH 90 = เขียว(0) → เหลือง/OK(1) · Class D Min/Max SOH 5 = ส้ม(0) → แดง(1) · **ยังไม่ได้ทดสอบหน้าเว็บ (Playwright) รอบนี้** — scratchpad ใหม่ไม่มีสำเนา DB/หน้าเว็บครบ · `node --check app.js` ผ่าน
- ผลข้างเคียงที่ต้องบอก: จำนวนวิกฤต/ระวังบน Dashboard/KPI จะกระโดดขึ้นทันทีหลังอัปเดต (เกณฑ์เปลี่ยน ไม่ใช่ของขาดเพิ่ม) · ถอยได้ที่ ตั้งค่า → ปกติ
## 24 ต.ค. 2569 รอบ 14 — ⏱️ เผื่อ Lead time (`ltBuffer`) — `APP_BUILD 2026-10-24b` · `sw dp-v79`
เจ้าของขอ "ลด Lead time ลง 30% เช่น 12 → 9 วัน" เพื่อให้เข้มขึ้น → Claude ถามกลับ (ลด LT = เตือนช้าลง ไม่ใช่เข้มขึ้น) · **เจ้าของเลือก "เพิ่ม Lead time 30%"** + "ใช้คู่กับ alertShift ตั้งแยกได้"
- **calc.js `DEFAULT_SETTINGS.ltBuffer = 30`** (%, clamp 0–200) · `ltBase` = LT จริง (`cfg.ltDays` ต่อ SKU หรือ `item.lt_days`) · `lt = ceil(ltBase × (1 + ltBuffer/100))` (12 → 16) · ltBase 0 = ไม่เผื่อ
  - `lt` ตัวใหม่เข้าทุกสูตรเดิม: เส้นสี (dayLad ของ alertShift), ROP, orderUpTo, safety แบบ stat (√LT), ตัวคูณโมเดล, Min/Max (ส่วน LT ที่เกิน 1 เดือน), สาขาตุน (mainDays < LT)
  - ส่งออก `r.lt` (วางแผน) + `r.ltBase` (จริง) + `r.ltBuffer`
- **app.js ที่ต้องใช้ LT จริง (`r.ltBase ?? r.lt`)**: วันของเข้าโดยประมาณ (`etaOf`, `poEtaInfo`, title คอลัมน์ "คาดว่าของเข้า") · วันที่ต้องการใน PR (`prDetailFields`, `ltMax` หลายรายการ, `detFor` ×3) · LT เฉลี่ยของผู้ขาย (`ltSum`) — ถ้าใช้ LT วางแผนจะทำให้วันของเข้าเลื่อนช้าเกินจริง และวันที่ต้องการใน PR ช้าลง (ยิ่งไม่ด่วน)
- จุดที่แสดง LT วางแผนมี `ltBufTxt(r)` ต่อท้าย "(จริง 12 +30%)": การ์ด "เหลือใช้" และ ROP ใน drawer · ส่วนอื่น (คอลัมน์ LT, CSV, why-text) แสดง r.lt = LT วางแผน
- หน้า ตั้งค่า: ช่อง "⏱️ เผื่อ Lead time (%)" ต่อจาก "🔺 ความเข้มของการเตือน" (ค่ากลางเท่านั้น)
- ทดสอบ node: A ใช้ 30/เดือน LT 12 → ROP 42 → 46 · SOH 15 = ส้ม → แดง (buf 30) · เปิดคู่ alertShift 1 = แดงถึง SOH 40 · ยังไม่ได้ทดสอบหน้าเว็บ (Playwright) — scratchpad ไม่มีสำเนา DB
- ผลข้างเคียง: ROP/จำนวนแนะนำสั่งเพิ่มขึ้นทั้งระบบ (ต่างจาก alertShift ที่ไม่แตะจำนวน) · จำนวนวิกฤต/ระวังเพิ่ม · ถอย = ตั้ง 0
## 25 ต.ค. 2569 รอบ 15 — ☑ ซ่อน EX* ในหน้ารายการ SKU + 🛒 ป้าย/Log "เปิด PR แล้ว" — `APP_BUILD 2026-10-25a` · `sw dp-v80`
เจ้าของ (ภาพหน้ารายการ SKU เต็มไปด้วย EX000000303…): "ขอ Filter Ex ออกไปด้วย แบบให้ Check box" + "ตัวที่เปิด PR ไปแล้วโดยระบบ มี Remark ว่าเปิดไปแล้ว วันไหน เป็น Log จะได้ไม่เปิดซ้ำ"
- **EX**: `filteredRows(forSkus)` เพิ่ม `if (forSkus && exHide() && isEx(it)) return false` · checkbox `#fEx` "ซ่อนรหัส EX (n)" ข้าง "ซ่อนซิลิโคน" · ใช้ localStorage `dp-hide-ex` **ตัวเดียวกับ** หน้าเสนอซื้อ (AI) `#prEx` และหน้าตามของ `#chEx` (ค่าเริ่มต้น = ซ่อน) · มีผลเฉพาะหน้ารายการ SKU (forSkus) — Dashboard/KPI ยังนับ EX เหมือนเดิม
- **PR Log** (ไม่มีตาราง/endpoint ใหม่ — อ่าน `pr_queue` เดิมผ่าน `GET /api/pr-queue?limit=2000`):
  - `PRLOG {at, map}` · `buildPrLog(rows)` (ตัด cancelled · key `company|code` · เรียง id ใหม่→เก่า) · `loadPrLog()` · `prLogStale()` (60 วินาที) · `prDay(x)` = done → updated_at (วันที่บอทเปิด) / อื่น → created_at · `prLogLine(x)` = วันที่ · จำนวน หน่วย · สถานะ · เลข PR · โดย
  - `prLogTag(it)` ป้ายจากรายการล่าสุด: done `🛒 เปิด PR แล้ว <วันที่> · <odoo_pr>` (tag-po) · queued/sent `⏳ อยู่ในคิว PR (<วันที่>)` (tag-warn) · failed `⚠ เปิด PR ล้มเหลว` (tag-crit) · tooltip = Log 10 รายการล่าสุด · ซ่อนป้ายถ้ารายการล่าสุดเก่ากว่า `PRLOG_DAYS` = 60 วัน (ยกเว้นยังอยู่ในคิว)
  - แสดงที่: คอลัมน์ SKU/ชื่อ หน้ารายการ SKU (viewSkus โหลด log แล้ว renderTable ใหม่) · แถวหน้าเสนอซื้อ (AI) (`loadPrQueue` limit 800 → 2000 + buildPrLog) · หัว drawer
  - กล่องกันซ้ำในหน้าต่างเปิด PR ของ drawer (`#dprInQ`): เดิมเตือนเฉพาะ queued/sent → เพิ่ม "🛒 เปิด PR ไปแล้ว …" ถ้ามี done ภายใน 60 วัน (เตือน ไม่ห้าม — คนตัดสินเอง)
- ทดสอบ: `node --check` + ทดสอบ helper แยก (done/queued/cancelled/ไม่มี log) · ยังไม่ได้ทดสอบบนหน้าเว็บจริง (ไม่มีสำเนา DB ใน scratchpad รอบนี้) · ใช้: Ctrl+F5 (public เท่านั้น)
## 25 ต.ค. 2569 รอบ 16 — 🎯 กรองความมั่นใจของ AI — `APP_BUILD 2026-10-25b` · `sw dp-v81`
เจ้าของ: "ขอ Filter ระดับความมั่นใจของ AI ด้วย ที่มั่นใจ ปานกลาง ต่ำ"
- ใช้ `confOf(it).k` ตัวเดิม (high/mid/low/none — อิงกลุ่มรูปแบบการใช้ fc_seg + ตัวคูณ fc_mult จาก backtest) · ไม่มีสูตรใหม่
- **หน้ารายการ SKU**: `<select id="fConf">` ในแถบตัวกรองเพิ่มเติม (ต่อจาก Auto PO) — ทุกความมั่นใจ / สูง / ปานกลาง / ต่ำ / สูง+ปานกลาง (`good`) / ไม่มีค่าพยากรณ์ (`none`) · `S.f.conf` · `filteredRows` เช็คหลัง f.auto · นับใน `skuAdvCount` · ปุ่มล้างตัวกรองล้างให้เอง (S.f ใหม่ไม่มี conf)
- **หน้าเสนอซื้อ (AI)** `#prConf`: เดิม high / good / all → เพิ่ม `mid` (เฉพาะปานกลาง) · `low` (เฉพาะต่ำ — ตรวจเองก่อนสั่ง) · กรองในลูปหลัก + เหตุผล "ทำไมไม่อยู่ในรายการ" (`ไม่ใช่ระดับ “มั่นใจX”`) · เหตุผล "โมเดลไม่มั่นใจ" ไม่โชว์เมื่อเลือก low
- ทดสอบ: `node --check` · ยังไม่ได้ทดสอบหน้าเว็บจริง · ใช้: Ctrl+F5
## 26 ต.ค. 2569 รอบ 17 — 📅 พยากรณ์เดือนที่ 2 + 🏆 สลับราย SKU ตามคะแนน — `APP_BUILD 2026-10-26a` · `sw dp-v82`
เจ้าของถาม "AI ใช้ Hybrid อยู่ใช่ไหม ตัวไหนปกติแม่นกว่าก็ใช้ปกติ ตัวไหน AI แม่นกว่าก็ใช้ AI" → ตอบ: ก่อนรอบนี้ตัดสิน**ตาม Class** (รอบ 12) + p50 = ½ML + ½เดือนก่อน · การเทียบราย SKU มีแค่กระดาน 🏆 แบบแนะนำ → เจ้าของเลือก "สลับราย SKU" + "ทายเดือนถัดไปด้วย"
- **🏆 สลับราย SKU** (ไม่มีสูตรคะแนนใหม่ — ใช้ score.js `buildScore().bySku[].champ` = `skuChampion` เกณฑ์เข้มเดิม: ชนะ AI ≥ 10 จุด · ใช้จริงรวม ≥ 6 · ชนะรายเดือนมากกว่า · ≥ 3 เดือน)
  - app.js `applyChampions()` เรียกใน `loadData()` **ก่อน** `recompute()` (await) · ต่อบริษัทที่มี fc_next: live (fc_history ↔ ยอดจริง · `liveRows`) ถ้า SKU นั้น `enough` ไม่งั้น backtest (`loadBtCo` → `btRows`) → `it.champ = {m:'old'|'naive', src:'live'|'bt', acc, months}` · fc-history โหลดใหม่ทุก 5 นาที (`CHAMP.at`)
  - calc.js: `DEFAULT_SETTINGS.skuChampion = true` · ใช้เฉพาะ SKU ที่**กำลังจะใช้ค่าพยากรณ์** (`wantFc` = policy fc หรือสวิตช์ useForecast · ไม่แตะ minmax/drug/case/legacy) · old → avgHist · naive → ยอดเดือนล่าสุดที่ปิด · `r.avgSrc = 'champ-old'|'champ-naive'` · `r.champ`
  - แสดง: ป้าย "ใช้เดิม/ใช้เดือนก่อน" ในคอลัมน์พยากรณ์ (`fcCell`) + บรรทัด 🏆 ในการ์ดวิธีซื้อ (`champTxt`) · ตั้งค่า → "🏆 สลับราย SKU ตามคะแนน" · ROP_METHODS ส่ง `skuChampion:false` (เทียบสูตรล้วน) · หน้าเสนอซื้อ `oldQ` เช็ค `avgSrc !== 'forecast'`
- **📅 เดือนที่ 2**: ml `horizon2.py` (direct — ฟีเจอร์ประวัติเลื่อน 1 เดือน) → forecast.py คอลัมน์ `month2`/`forecast_month2` → push_to_dp.py ส่ง `month2` + `rows[].fc_next2` → `/api/import/forecast` เก็บ `items.fc_next2`/`fc_month2` (FC_COLS · replace ล้างด้วย · ไฟล์เก่าไม่มี = null) · **ไม่เก็บใน fc_history** (กระดานคะแนนให้คะแนนเฉพาะเดือนที่ 1)
  - หน้าจอ: คอลัมน์พยากรณ์บรรทัด "พ.ย. X" (`fc2Ok`) · กราฟรายเดือนต่อท้ายแท่ง "Forecast พ.ย. ⟶" เส้นประจาง เมื่อโหมด Forecast/ทั้งคู่ และ fc_month2 = เดือนถัดจากเดือนปัจจุบัน · **ไม่เข้าสูตร ROP/สั่งซื้อ/สี**
- ทดสอบ: node calc (champ old/naive/ai × สวิตช์ · Class D ไม่สลับ) · `node --check` ทั้ง 3 ไฟล์ · ML: ข้อมูลสังเคราะห์ (h2 lag1 = y(T), ma3 ตรง) — ยังไม่ได้ทดสอบหน้าเว็บจริง · ใช้: restart Start-Dashboard (src เปลี่ยน) + Ctrl+F5 + รัน `python monthly_forecast.py --force` ให้มี fc_next2


## 📦 รอบที่ 18 — 27 ต.ค. 2569: ปุ่ม "PO นี้รับของแล้ว" (ของเข้าคลังจริง แต่ยังไม่กดรับใน Odoo)
- **ปัญหา (เจ้าของ)**: บาง PO ของเข้าคลังแล้ว แต่คนที่ SLC ไม่กด Receive ใน Odoo → PO ค้างตลอด + SOH ใน Odoo ไม่เพิ่ม → dp เห็น "ของน้อย + มี PO รอ" ทั้งที่ของอยู่บนชั้นแล้ว (ตัวอย่าง FM2-79-U03004-04 / PO2607-0035: ใบรับ REC/EKW-CNI-2607-0189 ค้างอยู่)
- **ทำอะไร**: การ์ด 🚚 PO ค้างใน drawer — ทุกแถว PO มีปุ่ม **"📦 รับของแล้ว (ยังไม่กดใน Odoo)"** (เฉพาะทีม planner) → กล่องกรอก: จำนวนที่รับ (ค่าเริ่ม = ยอดค้าง), วันที่ของเข้าคลัง, หมายเหตุ, **ผู้กด** (เลือกจาก noteAuthors) → บันทึก
- **ผลต่อการวางแผน**: หน้าเว็บย้ายจำนวนนั้นจาก `po_out_ekw/po_out_tlh` ไปเป็น `soh_ekw/soh_tlh` ของแถว SKU "**ก่อน** evaluate()" (`applyPoReceived()` ใน app.js เรียกใน `loadData()` ก่อน applyChampions/recompute) → PO ค้างลด, พร้อมใช้เพิ่ม, สถานะ/ROP/แนะนำสั่ง/เหลือใช้ คำนวณตามจริง · **ไม่แตะสูตรใน calc.js** (กฎข้อ 1 ยังจริง) · ย้ายได้ไม่เกินยอด PO ค้างที่ยืนยันแล้ว (กันติดลบ) · ย้ายเข้า EKW ก่อน เหลือค่อยเข้า TLH (ตามที่ PO ค้างอยู่)
- **ไม่แก้อะไรใน Odoo** — ใบรับยังต้องมีคนกดใน Odoo เอง (การ์ดเตือนข้อความนี้ทุกครั้ง)
- **ดูได้ที่ไหน**: การ์ด PO ค้าง (ข้อความฟ้า "ทีมแจ้งว่ารับของแล้ว N · เข้าคลังวันที่ · ใครกด · เมื่อไร · หมายเหตุ" + ปุ่ม ↩ ยกเลิก) · หัวการ์ด "ไม่นับ N ที่ทีมแจ้งว่ารับแล้ว" · การ์ด "พร้อมใช้ (+PO)" มีบรรทัด 📦 รวมของที่รับแล้วแต่ยังไม่กดใน Odoo · แท็บ "ตาม PO / เร่งส่ง" **ซ่อน** ใบที่กดรับแล้ว (ไม่ต้องตามผู้ขาย)
- **หมดอายุเอง (กันนับซ้ำ)**: ทุกครั้งที่บอทส่ง `/api/import/open-pos` (replace) → `resolvePoReceived()` ปิดเครื่องหมายของ PO×SKU ที่หลุดจากรายการค้างแล้ว (= Odoo รับจริงแล้ว SOH เพิ่มจริง) · ถ้า Odoo รับบางส่วน ยอดค้างลดลง → จำนวนที่ทีมกดถูกลดตาม (`qty = ยอดค้างใหม่`)
- **ข้อมูล**: ตาราง `po_received` (id, company, po, code, inv_id, qty, received_date, note, author, team, marked_at, resolved_at, resolved_why) สร้างเองตอนเรียกครั้งแรก (`ensurePoRecvTable`) · ไม่ลบประวัติ (resolved_at ≠ null = log) · activity_log: `PO_RECEIVED`, `PO_RECEIVED_UNDO`
- **API** (src/index.js): `GET /api/po-received[?company=&history=1]` · `POST /api/po-received` (planner · ตรวจ: ต้องเลือกผู้กด, qty > 0, ถ้าบอทเคยส่ง open-pos ต้องมี PO×SKU นี้ค้างอยู่จริง + qty ถูกตัดไม่เกินยอดค้าง · กดซ้ำ PO×SKU เดิม = อัปเดต ไม่ซ้อนแถว) · `DELETE /api/po-received/:id?author=` (planner)
- **ข้อควรระวัง**: (1) เครื่องหมายผูกกับ **PO×SKU** ไม่ใช่ทั้งใบ — ใบหลายบรรทัดต้องกดทีละ SKU (2) ถ้า SKU เดียวมีหลายแถว whs ที่ถือ po_out เดียวกัน การย้ายจะเกิดทุกแถวนั้น (ยังไม่พบกรณีจริง) (3) ระหว่างรอบอท: ถ้า Odoo รับแล้วและ SOH sync เข้าก่อน open-pos ชั่วคราวอาจนับซ้ำ จนบอทส่ง open-pos รอบถัดไป (ปกติอยู่ใน _dp_run_all ชุดเดียวกัน) (4) การคำนวณฝั่งเซิร์ฟเวอร์ที่ไม่ผ่าน client (เช่น export เมล/บอท) ใช้ PO ค้างดิบจาก Odoo — ตัวเลขใน UI/PR-queue ผ่านการปรับแล้ว
- **กราฟการใช้รายเดือน**: เจ้าของสับสน "ใช้จริง" vs "Actual" → ไม่ใช่ตัวเดียวกัน: **"ใช้จริง"** = ยอดเบิกทั้งเดือนของ**เดือนที่ปิดแล้ว** · **"Actual ถึง 27 ต.ค."** = ยอดเบิก**เดือนปัจจุบัน**ตั้งแต่วันที่ 1 ถึงวันที่บอทส่งล่าสุด (/mtd) · ไม่ซ้อนกัน (คนละเดือน รวมเป็นแท่งเดียวไม่ได้เพราะเดือนปัจจุบันยังไม่จบและไม่เข้า AVG/ROP) → **เปลี่ยนชื่อเท่านั้น**: "ใช้จริง (เดือนที่ปิดแล้ว)" และ "เดือนนี้ใช้ไปแล้ว ถึง <วันที่>" · ปุ่มสลับโหมดเปลี่ยนเป็น "ใช้ไปแล้วถึงวันนี้ / Forecast เต็มเดือน / ทั้งคู่" (ค่า localStorage `dp-cur-mode` ยังใช้ key เดิม actual|fc|both)
- ทดสอบ: เซิร์ฟเวอร์จำลอง (DP_DATA_DIR ชั่วคราว · PIN ปลอม) ยิง API ครบ: ผู้เลือกชื่อผิด/ไม่มี PO/qty 0 → 400 · viewer → 403 · qty เกิน → ถูกตัด · กดซ้ำไม่ซ้อน · re-import ยอดลด → ลดตาม · ยกเลิก · PO หลุด → resolved · ตรรกะ `applyPoReceived` (node: เต็มใบ, แบ่ง EKW/TLH, ผูกด้วย inv_id, clamp, ไม่มีเครื่องหมาย) · `node --check` · **ยังไม่ได้ทดสอบหน้าเว็บจริงในเบราว์เซอร์** (ไม่มี Playwright รอบนี้)
- ใช้: restart Start-Dashboard (src เปลี่ยน) + Ctrl+F5 (APP_BUILD `2026-10-27a`, sw `dp-v83`) → เปิด SKU ที่มี PO ค้าง → ปุ่มอยู่ในการ์ด 🚚


## 📏 รอบที่ 19 — 27 ต.ค. 2569: สัดส่วน "คงเหลือ ÷ เกณฑ์" ในการ์ดสถานะ (drawer)
- **ขอโดยเจ้าของ**: ต่อท้ายข้อความ "คงเหลือใช้ได้ X วัน ต่ำกว่า LT … = Y วัน" ให้บอก Ratio (ตัวอย่าง 88 ÷ 99 = 0.89)
- **ทำ**: `renderSummary()` ใน app.js — ฟังก์ชัน `why()` ต่อท้าย ` · สัดส่วน คงเหลือ ÷ เกณฑ์ = 0.xx` ให้สีแดง/ส้ม/เหลือง/เขียว (ฟ้า = เกินเพดาน ไม่แสดง) · **เกณฑ์ของแต่ละสี**: แดง = `r.redDays` · ส้ม = `r.orangeDays` · เหลือง/เขียว = `r.yellowDays` · ตัวเลขมาจาก evaluate() ทั้งหมด (ไม่คิดสูตรใหม่) · < 1.00 = ต่ำกว่าเกณฑ์สีนั้น · ไม่แสดงเมื่อ SKU ไม่มีการใช้ (covDays null/เกณฑ์ 0)
- **แก้ข้อความผิดที่ค้างมาตั้งแต่รอบ alertShift (24 ต.ค.)**: ข้อความเดิม "ต่ำกว่า LT 39 + safety 30 = 99 วัน" บวกไม่ตรง — เมื่อ `alertShift` ≥ 1 เส้นส้ม = ขั้นถัดไปของบันได (LT + safety + **รอบทบทวน** `reviewDays`) → 39 + 30 + 30 = 99 · ตอนนี้ข้อความแยกให้ครบ ("LT 39 + safety 30 + รอบทบทวน 30 = 99 วัน") ผ่าน helper `brk(T)` · เส้นแดงเมื่อ alertShift ≥ 1 ก็ไม่ใช่ LT อีกต่อไป (= LT + safety) ข้อความแดงจึงขึ้น "ต่ำกว่าเกณฑ์วิกฤต … (เข้มขึ้น N ขั้น)" และไม่อ้าง "ของมาไม่ทัน" (อ้างเฉพาะ alertShift = 0 ที่เส้นแดง = LT จริง) · นโยบาย Min/Max (D/M/S) เส้นมาจาก Min ไม่ใช่ LT+safety → ข้อความเป็น "(เส้นของ Min/Max)"
- ⚠ **อ่านตัวเลขให้ถูก**: ตัวอย่างในรูป (คงเหลือ 88 วัน / เส้นระวัง 99 วัน) → ต่ำกว่าเส้นระวังที่ยกขึ้น 1 ขั้น (ตั้งค่า alertShift = 1 ไว้ตั้งแต่ 24 ต.ค.) ถ้าปิด (0) เส้นจะเหลือ 69 วัน และ SKU นี้จะเป็น "ปกติ" — ไม่ใช่บั๊ก เป็นความเข้มที่เจ้าของสั่ง
- ใช้: Ctrl+F5 (ไม่ต้อง restart — แก้เฉพาะ public) · APP_BUILD `2026-10-27b` · sw `dp-v84` · ทดสอบ: `node --check` + ทดสอบสตริง why() ด้วย r จำลอง (ดูด้านล่าง)


## รอบ 20 — 2 พ.ย. 2569 ⚖️ การ์ด "จุดดุลยภาพ Demand–Supply" ในลิ้นชัก SKU (คำแนะนำ ไม่ทับกฎเดิม)
- ที่มา: โมเดล `ml/equilibrium.py` (MB = MC · newsvendor · ต้นทุนถือ 25%/ปี · ต้นทุนขาด k×ต้นทุนถือ A20/B10/C5) — รายละเอียด/ผลทดสอบอยู่ใน `ml/CLAUDE.md` หัวข้อ "⚖️ 2 พ.ย. 2569"
- `src/index.js`: คอลัมน์ใหม่ `items.fc_eq` (TEXT, JSON ต่อ SKU · ใน `FC_COLS`) · `/api/import/forecast` รับ `rows[].eq` (object, ตัดที่ 4,000 ตัวอักษร) · `replace:true` ล้าง `fc_eq` ด้วย · ส่งออกทาง `/api/items` อัตโนมัติ (SELECT i.*)
- `public/js/app.js`: `eqCard(it)` (วาด SVG เส้น MB เขียว/MC แดง จุดตัด + เส้นกฎเดิม) อยู่ต่อจาก `fcCard` ใน drawer · ไม่มี `fc_eq` = ไม่แสดงการ์ด · **ห้ามเอาเลขในการ์ดนี้เข้า `evaluate()`/ROP/สี** (Rule 1 ไม่เกี่ยว — เป็นข้อมูลอ้างอิงจาก ml เท่านั้น)
- `sw.js` dp-v85 · APP_BUILD 2026-11-02a · `ml/push_to_dp.py` อ่านคอลัมน์ `eq_json` ส่งเป็น `eq`
- ใช้ครั้งแรก: รัน `ml\equilibrium_run.py` (เติม eq_json ใน forecast_next_month.csv) → `push_to_dp.py` → Ctrl+F5 (ต้อง **restart Start-Dashboard** เพราะแก้ src)
- ทดสอบ: เซิร์ฟเวอร์จำลอง import→`/api/items` เห็น fc_eq 341 อักษร · import ซ้ำไม่มี eq = ล้างเป็น NULL · การ์ดเรนเดอร์ใน Chromium ไม่มี error


## รอบ 21 — 2 พ.ย. 2569 ⏱️ รอบสั่งซื้อสองความเร็ว + 🏷️ VED ราย SKU
**ที่มา (เจ้าของ: "ขอ Model ที่ทำให้ stock ขาด/เกิน น้อยที่สุด")** — ทดสอบมาแล้ว 3 รอบว่า**การปรับโมเดลพยากรณ์ไม่ช่วย**
(ตัด spike ไม่ช่วย · Equilibrium ไม่ชนะ ABC ที่เงินจมเท่ากัน · CLAUDE.md ของ ml บันทึกไว้ว่าลองมาหมดแล้ว)
ตัวที่คุ้มที่สุดคือ **รอบสั่ง** เพราะของที่ต้องเผื่อ ∝ √(LT + รอบสั่ง) — สั่งถี่ขึ้น = หน้าต่างความเสี่ยงสั้นลง
วัดจากข้อมูลจริง 2 พ.ย. 2569 (766 SKU ที่มีต้นทุน): A+Vital 30→14 · B 30→21 · C คง 30 → **เงินจม 75.4 → 60.1 ลบ. (−20%)
โดยไม่ลด safety stock แม้แต่หน่วยเดียว** (ระดับบริการไม่ตก) · เฉพาะชั้น A 65 SKU ลดไป 13.9 ลบ.

- **`calc.js`**: `DEFAULT_SETTINGS` เพิ่ม 2 คีย์ — `reviewTiers {A:14,B:21,C:30}` (ค่ากลางของหน้าตั้งค่า) และ `ved: null` (V/E/D ราย SKU)
  **ทั้งคู่ไม่เข้าสูตร `evaluate()`** · `ved` อยู่ใน DEFAULT_SETTINGS เพราะ `PUT settings` ใช้มันเป็น whitelist (ไม่งั้นค่าจะถูกตัดทิ้งเงียบ ๆ)
- **`src/index.js`**: ใหม่ `POST /api/sku-settings/bulk` — `{company, codes[], set:{reviewDays, ved, …}}` · **merge ไม่ทับทั้งก้อน**
  (ค่าอื่นราย SKU เช่น minQty/ltDays ต้องอยู่ครบ — ทดสอบแล้ว) · `null`/`''` = ลบคีย์นั้น กลับไปใช้ค่ากลาง ·
  whitelist = `DEFAULT_SETTINGS` เหมือน PUT ราย SKU · รหัสเดียวหลาย whs = อัปเดตทุกแถว · log `SKU_BULK`
- **`public/js/app.js`**: การ์ด **⏱️ รอบสั่งซื้อสองความเร็ว** ที่หน้าตั้งค่า (`rvPanelHtml` / `rvPreview` / `rvPreviewHtml` / `rvBulk`)
  - 3 ช่องวัน (A+Vital / B / C) → ปุ่ม **ดูผลกระทบก่อน** แสดงตารางเงินจมก่อน–หลังรายกลุ่ม → **ใช้ค่านี้** จึงเขียนจริง
  - **กฎข้อ 1**: เลขในพรีวิวมาจาก `evaluate()` ตัวเดียวกับทั้งเว็บ (เรียกซ้ำด้วย `reviewDays` ใหม่) ไม่มีสูตรซ้อนใน app.js
  - ปุ่ม **ตั้ง Vital ให้หัวเครื่อง** = ตั้ง `ved='V'` ให้ชื่อที่ match `/ulthera|oligio|MPT/i` · ปุ่ม **ล้างรอบสั่งราย SKU** = ส่ง `reviewDays:null`
  - `rvTierOf()`: **VED = V ไปกลุ่มเดียวกับชั้น A เสมอ** (MPT 1.5/6 mm เป็นชั้น C ตามมูลค่า แต่ขาดแล้วเครื่องไม่เดิน)
  - การ์ด "ปรับค่าเฉพาะ SKU" เพิ่มช่อง 🏷️ VED (V/E/D) · หน้า Log เพิ่ม action `SKU_BULK`
- **`sw.js` dp-v86 · APP_BUILD 2026-11-02b**
- **ฝั่ง ml**: `pull_ved.py` ดึง `ved` จาก `/api/items` → `ved.json` ให้ `equilibrium.py` ตั้ง k ตาม ABC×VED (ดู `ml/CLAUDE.md` 2 พ.ย. 2569)
- **ทดสอบแล้ว (เซิร์ฟเวอร์จำลอง + Chromium)**: merge คงค่าเดิม ✓ · `null` ลบเฉพาะคีย์นั้น ✓ · คีย์นอก whitelist → 400 ✓ ·
  viewer → 403 ✓ · รหัสเดียว 2 whs → 3 แถว ✓ · พรีวิวคำนวณถูก ✓ · ปุ่ม Vital ย้าย MPT จากกลุ่ม C ไป A ✓ ·
  กด "ใช้ค่านี้" แล้วโหลดใหม่ ส่วนต่างเป็น 0 (แปลว่าค่าถูกเขียนจริง) ✓ · ไม่มี console/page error ✓
- **ข้อควรระวังที่ต้องบอกเจ้าของทุกครั้ง**: ตัวเลข −20% จะเกิดจริง **ก็ต่อเมื่อทีมจัดซื้อเปิด PO ถี่ขึ้นตามรอบใหม่จริง**
  ถ้าตั้ง 14 วันแต่ยังสั่งเดือนละครั้ง = ของขาด (ข้อความเตือนนี้อยู่ใน confirm ตอนกดใช้แล้ว) · ยังไม่ได้ถามเรื่อง MOQ/ค่าขนส่งต่อครั้งของผู้ขาย


## รอบ 22 — 2 พ.ย. 2569 🔢 ตัวกรอง AVG/ด. ด้วยเครื่องหมาย (> ≥ < ≤ = ≠)
เจ้าของ: "ขอตัว Filter Avg/ด เพิ่มหน่อย ว่า >, < หรือ Not Equal หน่อย"
- อยู่ใน **ตัวกรองเพิ่มเติม** ของหน้ารายการ SKU — `<select id="fAvgOp">` (6 เครื่องหมาย) + `<input id="fAvgVal">`
  ช่องตัวเลข **ซ่อนจนกว่าจะเลือกเครื่องหมาย** (`display:none`) · มีลิงก์ `×` (`#fAvgClear`) ล้างเฉพาะตัวกรองนี้
- state: `S.f.avgOp` / `S.f.avgVal` · ค่าคงที่ `AVG_OPS` (gt/gte/lt/lte/eq/ne) · ตัวช่วย `avgPass(avg, op, val)` · `avgFilterOn(f)`
- กรองที่ `filteredRows()` จุดเดียว → **ทุกหน้าที่ใช้ตัวกรองชุดนี้ได้ผลเหมือนกัน** (เหมือน `pattern`/`trend` เดิม)
- **เทียบกับ `r.avg` ที่ `evaluate()` คืนมา** (กฎข้อ 1 — ไม่คิดค่าเฉลี่ยใหม่ที่นี่) ซึ่งปัดมาแล้ว 1 ตำแหน่ง
  → `=` / `≠` / `≥` / `≤` ใช้ค่าคลาด **`AVG_EPS = 0.05`** (ครึ่งหนึ่งของ 0.1) · **ห้ามเทียบ float ตรง ๆ**
  ไม่งั้น 0.8 ที่จริงเป็น 0.7999999 จะไม่มีวันเท่ากับเลขที่พิมพ์ (`>` และ `<` ไม่ใส่ eps โดยตั้งใจ — "มากกว่า 0" ต้องไม่ติด 0)
- นับใน `skuAdvCount()` **และ `dashAdvCount()`** (กันกรองค้างไว้แล้วไปหน้าภาพรวมโดยไม่รู้ตัว) · `ล้างตัวกรอง` ทั้ง 2 หน้ารีเซ็ตให้ด้วย
- เปลี่ยนเครื่องหมาย = `viewSkus(el)` วาดใหม่ (ช่องเลขโผล่/หาย) · พิมพ์เลขใช้ `oninput` + `rerender()` **ไม่วาดใหม่** ไม่งั้นโฟกัสหลุดทุกตัวอักษร
- `sw.js` dp-v87 · APP_BUILD 2026-11-02c
- **ทดสอบแล้ว (เซิร์ฟเวอร์จำลอง + Chromium · 4 SKU ค่า AVG 100 / 10 / 0.8 / 0)**: `>5`→100,10 ✓ `<5`→0.8,0 ✓ `≥10`→100,10 ✓
  `≤10`→10,0.8,0 ✓ `=0.8`→เฉพาะตัว 0.8 ✓ (พิสูจน์ว่าเทียบทศนิยมติด) `≠0.8`→อีก 3 ตัว ✓ `=0`→เฉพาะตัวไม่ใช้เลย ✓ `>0`→3 ตัวที่มีการใช้ ✓
  กด `×` แล้วกลับมาครบ 4 ตัว ✓ · badge นับเป็น 1 ✓ · ไม่มี console/page error ✓


## รอบ 23 — 3 พ.ย. 2569 🔻 เส้นสัดส่วนวิกฤต (คงเหลือ ÷ เกณฑ์ระวัง < 0.85 = วิกฤต)
เจ้าของ: "ขอเพิ่ม Logic ของวิกฤตเพิ่มหน่อย ให้เอาพวกที่สัดส่วน Ratio ต่ำกว่า 0.85 เข้าขั้นวิกฤตด้วย" · ตอบคำถาม: **"ปัดไปวิกฤตเลย"** + **ใช้กับ Min/Max ด้วย**

**ทำไมกฎนี้ชัดเจนโดยไม่ต้องเถียงว่าหารด้วยเกณฑ์ไหน**: สัดส่วนที่โชว์ในการ์ดสถานะคิดจากเกณฑ์ของสีที่ SKU นั้นตกอยู่
แต่ของที่เป็น **เขียว/เฝ้าดู มีสัดส่วนต่อเกณฑ์ระวัง ≥ 1 เสมอ** (ตามนิยามของแถบสี) → ถ้าหารด้วย **เกณฑ์ระวัง** เสมอ
กฎจะกระทบเฉพาะของที่เป็น "ระวัง" อยู่แล้วเท่านั้น = **ซอยแถบระวังเป็น 2 ท่อน ท่อนล่างเลื่อนขึ้นเป็นวิกฤต** ไม่มีการกระโดดข้ามขั้นแปลก ๆ

- **`calc.js`**: `DEFAULT_SETTINGS.critRatio = 0.85` (0 = ปิด · ตั้งราย SKU ได้เหมือนคีย์อื่น)
  `levelOf()` เพิ่ม 1 บรรทัดต่อสาขา — ปกติ `days < orangeDays * cr` · Min/Max `q < orangeQ * cr`
  **วางหลังด่านแดงเดิมเสมอ** เพื่อให้ `critByRatio` แยกออกจากแดงปกติได้
- **ค่าใหม่ที่ `evaluate()` คืน** (หน้าจอห้ามคิดเอง — กฎข้อ 1): `critRatio` · `critUnit` ('days' | 'qty') ·
  `critBase` (เกณฑ์ระวัง) · `critNow` (ที่มีอยู่) · `ratio` · `critByRatio`
- **⚠️ `critBase` ของ Min/Max ไม่ใช่ Min** — เป็น `orangeQ = step(qLad, 1+alertShift)` ซึ่งเมื่อ `alertShift = 1`
  จะอยู่**กลางระหว่าง Min กับ Max** (ตรวจแล้ว: Min 30 · Max 60 → เส้นระวัง 45) · **ห้ามเขียนข้อความว่า "÷ Min"**
- **`app.js`**: `why()` แยกข้อความ 2 แบบ — แดงเพราะเกณฑ์เดิม vs แดงเพราะสัดส่วน (`whyRatio`)
  ไม่งั้นคนอ่านแล้วงงว่า "ของยังเหลือมากกว่า Lead time ทำไมขึ้นแดง" · หน้าตั้งค่าเพิ่มช่อง 🔻 + บรรทัดบอกว่า
  ตอนนี้มีกี่ SKU ที่แดงเพราะกฎนี้ (นับจาก `r.critByRatio` ที่คำนวณไว้แล้ว ไม่ต้อง evaluate ซ้ำ) · อัปเดตคำอธิบายเกณฑ์สี
- **`sw.js` dp-v88 · APP_BUILD 2026-11-03a**
- **ผลกระทบที่ต้องบอกเจ้าของ**: แถบแดงกว้างขึ้นจริง — ตัวอย่างเกณฑ์มาตรฐาน (LT 12 +30% = 16 · safety 30 · รอบ 30):
  เดิมแดง < 46 วัน → ใหม่แดง < 64.6 วัน · Min/Max เดิมแดง < 30 ชิ้น → ใหม่ < 38.3 ชิ้น
  **จำนวนแดงจะเพิ่มขึ้นเห็นได้ชัด** ถ้าเยอะเกินรับไหวให้ลดเส้นเป็น 0.7 หรือตั้ง 0 เพื่อปิด (ไม่ต้องแก้โค้ด)
  หมายเหตุ: ถ้า `critRatio × orangeDays` ต่ำกว่า `redDays` อยู่แล้ว กฎจะไม่มีผลเลย (ทดสอบที่ 0.5 → ไม่เปลี่ยนอะไร)
- **ไม่กระทบจำนวนแนะนำสั่ง** — `suggestQty` คิดจาก `orderUpTo`/`position` ไม่ได้ดูสี · เปลี่ยนแค่ความเร่งด่วน/การเตือน
- **ทดสอบแล้ว (unit test บน evaluate() จริง + เซิร์ฟเวอร์จำลอง + Chromium)**:
  ไล่ค่าทีละวัน 1–120 — ปิดกฎได้ขอบ 46/76/106 · เปิดกฎได้ 65/76/106 (เลื่อนเฉพาะขอบแดง) ✓ ·
  80% ของเกณฑ์ระวัง → แดง + `critByRatio` true ✓ · 92% → ยังระวัง ✓ · เฝ้าดู/เขียวไม่ขยับและ ratio ≥ 1 ✓ ·
  แดงเดิมไม่ถูกตีเป็น ratio ✓ · `critRatio: 0` ปิดสนิท ✓ · Min/Max (Class D) ขอบ 30 → 39 ชิ้น ✓ ·
  ข้อความใน drawer ถูกต้อง ("คงเหลือ 61 วัน ÷ เกณฑ์ระวัง 76 วัน = 0.80") ✓ · ไม่มี console/page error ✓


## รอบ 24 — 5 พ.ย. 2569 🤖 หน้า Auto PR/PO (คะแนนความพร้อม 0–10 + เกจความคืบหน้า)
เจ้าของ: โปรเจกต์ AutoPRPO ใน Odoo — ตอนนี้ Auto ~300 จาก ~2,500 SKU (~12%) เป้า > 50% (ตั้ง 55%) ภายในสิ้นปี 2569
"Auto ตัวเก่าใช้ SD ดู ... อยากเทรน AI ดู Variance + forecast ... ตัวแปร Lead time · SD · Space Capacity ... ทำเป็น Scoring เต็ม 10"

**ข้อสรุปจากการ research (บอกเจ้าของแล้ว)**
- **SD ใช้เทียบข้าม SKU ไม่ได้** — มีหน่วยตามยอดใช้ (ของใช้เดือนละ 10,000 SD 1,000 = นิ่งมาก · ของใช้เดือนละ 10 SD 1,000 = มั่ว)
  → ใช้ **CV = SD ÷ ค่าเฉลี่ย** แบบ XYZ (X < 0.5 · Y 0.5–1 · Z ≥ 1) · `r.stats.cv` มีอยู่แล้วใน `analyzeSeries()`
- **ไม่ต้องเทรนโมเดลใหม่** — สิ่งที่ตัดสินว่า Auto ได้ไหมคือ "ทายถูกไหม" (forecastability) ไม่ใช่ "ยอดแกว่งไหม"
  ของมีฤดูกาลชัด CV สูงแต่ทายแม่นได้ · ความแม่นราย SKU มีอยู่แล้วใน `backtest_detail*.json` (`btSkuAcc(s,'p',M)` = WAPE ของ AI)
- หลักอุตสาหกรรม: ปล่อยระบบตัดสินเองเมื่อ **เกิดบ่อย · พลาดแล้วเสียหายน้อย · แก้คืนได้ · Lead time เชื่อถือได้ · ผู้ขายส่งตรง**
  (ABC-XYZ: CX = ช่องเดียวที่แนะนำ "automated replenishment" ชัด ๆ · AZ/CZ ให้คนดู)

**คะแนน (`apScore`) — น้ำหนักรวม 10 อยู่ที่ `AP_W` จุดเดียว** · แต่ละส่วนคิดเป็น 0–1 ด้วย `apLerp` (เส้นตรงหลายช่วง) × น้ำหนัก
| ส่วน | น้ำหนัก | ที่มา | เส้นคะแนน |
|---|---|---|---|
| ความนิ่ง `cv` | 3 | `r.stats.cv` | CV 0.25→1 · 0.5→0.8 · 1→0.3 · 1.5→0 |
| AI ทายแม่น `ai` | 2 | backtest รายตัว · ไม่มี → `confOf` (สูง .8 · กลาง .5 · ต่ำ .2 · ไม่มี .3) | acc 0.3→0 · 0.6→0.5 · 0.85→1 |
| สม่ำเสมอ `reg` | 1.5 | เดือนที่มีการใช้ ÷ เดือนทั้งหมด | 0.4→0 · 0.75→0.6 · 1→1 |
| Lead time `lt` | 1 | `r.ltBase ?? r.lt` (LT จริง ไม่บวก buffer) | 14→1 · 30→0.7 · 60→0.2 · 90→0 |
| ผู้ขายตรงเวลา `vendor` | 1 | `VD.cache.agg` (PO 24 เดือน · key company\|supplier) · ไม่มี → 0.5 | 0.6→0 · 0.8→0.6 · 0.95→1 |
| พื้นที่คลัง `space` | 1 | `it.whs_max` (เพดานคลัง) vs `r.orderUpTo` · ไม่มี → 0.5 | ใส่ได้ = 1 · เกิน = เพดาน ÷ ระดับสั่งถึง |
| ความเสี่ยงถ้าพลาด `risk` | 0.5 | ชั้น ABC (`fc_abc`) | C 1 · B 0.7 · A 0.4 |
- **ประตู = 0**: ไม่มีการใช้ (`r.avg ≤ 0`) · Make-to-order (`isMto`) · Class S (สั่งตามเคส)
- **เพดาน**: Class M (ยามีวันหมดอายุ) ≤ 7 · ประวัติ < 6 เดือน ≤ 5
- **ช่วงคะแนน `AP_BANDS`**: ≥ 8 พร้อมทำทันที · 6–8 ทำได้ (ตรวจก่อน) · 4–6 ยังไม่พร้อม · < 4 ไม่ควรทำ
- ข้อมูลที่ขาด (ผู้ขาย/เพดานคลัง) **ได้คะแนนกลาง 0.5** + นับแสดงว่ายังขาดกี่ SKU — ไม่ลงโทษ ไม่ให้ฟรี

**นับยังไง (`apRows`)** — Auto = `isAutoPO(it)` (Class ขึ้นต้น AR ใน Odoo — **หน้านี้ไม่เปลี่ยน Class**) ·
**1 รหัส = 1 SKU** (รหัสเดียวหลายคลังนับครั้งเดียว เอาแถวคะแนนสูงสุด) · ไม่นับ INACTIVE และ EX* · ตามบริษัทที่เลือก (`coSeg`)

**หน้าจอ `viewAutoPo`** (เมนู วิเคราะห์ & ติดตามผล → 🤖 Auto PR/PO · route `#/autopo`)
- **เกจ `apGauge`** — SVG ล้วน (ไม่ใช้ Chart.js) · ฟ้า = ตอนนี้ · ขีดทอง = เป้า · ขีดเขียวประ = ถ้าเปลี่ยนทุกตัวที่ได้ ≥ 8
  ตัวเลขใหญ่อยู่ **ใต้จุดหมุน** (ไว้บนแล้วเข็มทับ) · viewBox เผื่อขอบบนให้ป้ายเป้าไม่โดนตัด
- เป้า/วันครบกำหนด เก็บใน `settings.global.autoTarget` (ค่าเริ่ม 55) / `autoDeadline` ('2026-12-31') — planner แก้ได้ในหน้า
- การ์ด "ต้องทำอีกเท่าไร": ยังขาดกี่ SKU · ต้องเปลี่ยนสัปดาห์ละกี่ตัว · จำนวนกลุ่ม ≥ 8 / 6–8 · เตือนถ้าตัวเลือกไม่พอถึงเป้า
- **แท็บ 🚨 Auto แต่คะแนนต่ำ (< 5)** — ของที่เป็น Auto อยู่แล้วแต่ไม่ควร (เสี่ยงที่สุดของโปรเจกต์ ควรทบทวน)
- ตาราง เรียง/กรองช่วงคะแนน/ค้นหา · คลิกแถว = เปิดลิ้นชัก SKU · Export Excel ผ่าน page tools อัตโนมัติ
- โหลด backtest ทุกบริษัท + `loadVendors()` ครั้งแรกแบบ async แล้ววาดใหม่เอง (`AP_DATA`)
- `sw.js` dp-v89 · APP_BUILD 2026-11-05a · `index.html` เพิ่มลิงก์เมนู

**ทดสอบแล้ว (เซิร์ฟเวอร์จำลอง + Chromium · 9 SKU)**: ของนิ่ง LT สั้น ชั้น C = 8.1 พร้อมทำ ✓ · ของนิ่งแต่เกินเพดานคลัง = 7.1 ✓ ·
ยา Class M ติดเพดาน 7 ✓ · ของแกว่ง (CV 1.09) = 3.9 ✓ · ของนาน ๆ ใช้ = 2.8 ✓ · ไม่มีการใช้ / Class S = 0 พร้อมเหตุผล ✓ ·
Auto อยู่แล้วแต่แกว่งขึ้นแท็บ 🚨 ✓ · บันทึกเป้า 40% แล้วเกจ/ตัวเลขเปลี่ยนตาม ✓ · คลิกแถวเปิดลิ้นชัก ✓ · ไม่มี error ✓
**ยังไม่ได้ทดสอบกับข้อมูลจริง 2,500 SKU** — ต้องดูว่าตัวเลข % ตรงกับที่เจ้าของรู้ (~12%) ไหม

**⚠️ ข้อเท็จจริงที่บอกเจ้าของ**: วันที่ทำ (5 พ.ย.) เหลือ ~8 สัปดาห์ถึงสิ้นปี — 12% → 55% ของ ~2,500 = ต้องเปลี่ยนเพิ่ม ~1,075 SKU
≈ 130+ SKU/สัปดาห์ · เกจจะบอกเองว่าตัวเลือกที่คะแนนถึงพอไหม
**ยังไม่ได้ทำ (ไอเดียต่อ)**: ยิง Class AR ไป Odoo เอง (ตั้งใจไม่ทำ — ต้องให้คนตัดสินทีละชุด) · เก็บประวัติ % รายสัปดาห์เป็นกราฟ burn-up ·
ให้ผลจริงหลังเปลี่ยนเป็น Auto (ขาด/เกิน) ย้อนมาปรับน้ำหนัก `AP_W`

---
## รอบที่ 25 (5 พ.ย. 2569) — Auto PR/PO: ตัวหาร % + นำเข้าเพดานคลัง/MOQ/VED จาก Excel

**ที่มา**: เจ้าของส่งไฟล์ Master Special (2,574 แถว) มาให้เทียบ พบว่า "12%" ใช้ตัวหารรวม **INACTIVE 1,300 แถว** (ไม่มีตัวไหนเป็น Auto)
| ตัวหาร | จำนวน | Auto 324 = |
|---|---|---|
| ทุกแถว | 2,574 | 12.6% |
| Active | 1,274 | 25.4% |
| Active + มียอดใช้ (AVG>0) | 850 | 37.8% |
→ เป้า 55% เปลี่ยนความหมาย: ต้องเพิ่ม ~377 (Active) หรือ ~147 (มียอดใช้) แทน ~1,075

**แก้ในหน้า Auto PR/PO** (`public/js/app.js`, APP_BUILD 2026-11-05b, `sw.js` dp-v90, `src/index.js`)
- `AP.base` ('all' | 'active' | 'use' · ค่าเริ่ม **use** · จำ localStorage `dp-ap-base`) + `AP_BASES` · dropdown "นับ % จาก" ในการ์ดเกจ · แสดงจำนวนของทั้ง 3 ตัวหารใต้เกจ
  - `all` = Active + INACTIVE (ไม่นับ EX) · Auto ใน INACTIVE นับด้วย (`isAutoPO`) · `use` = Active ที่ `r.avg > 0`
  - แท็บ 'Auto แล้ว' และ 🚨 ใช้ชุด Active เต็ม (`allActive`) เพื่อไม่ให้ Auto ที่ไม่มียอดใช้หายไปจากการทบทวน · มีบรรทัด "Auto แต่ไม่มียอดใช้ N SKU"
- **ธงใหม่** ใน `apScore`: MOQ > ระดับสั่ง (`orderUpTo`) → "Auto จะสั่งเกินจริง" (ธงอย่างเดียว ไม่เปลี่ยนคะแนน — ยังไม่มีข้อมูลพอตั้งน้ำหนัก)
- **ปุ่ม 📥 นำเข้า Excel** (planner เท่านั้น): `apImpRead` หาแถวหัวเองใน 8 แถวแรกของทุกชีต · คีย์รหัส = `รหัสสินค้า` / `SLC-MASTER-INV` / `New Inventory ID` ·
  คอลัมน์ `เพดานคลัง|Max WHS Capacity` → `whs_max` · `MOQ` → `moq` · `ขนาดบรรจุ` → `pack_qty` · `VED` → `settings.ved`
  - **พรีวิวก่อนเขียนเสมอ** (ใหม่ / เปลี่ยนค่า / เท่าเดิม ต่อช่อง + จับคู่ไม่เจอกี่รหัส) → กด ✅ ถึงเขียน
  - ช่องว่าง/0/"-"/ไม่ใช่ตัวเลข = **ข้าม ไม่ล้างค่าเดิม** · บริษัท = ที่เลือกบนหน้า (ALL → SLC) · รหัสเดียวหลายคลัง (EKW/TLH) อัปเดตทุกแถว
  - ฟิลด์ → endpoint ใหม่ `POST /api/items/fields-import` {rows:[{company,whs,code,fields}]} (≤1,000/ครั้ง · whitelist whs_max/moq/pack_qty ผ่าน `cleanTeamFields` ·
    log `SKU_FIELDS_IMPORT`) · VED → `/api/sku-settings/bulk` (ผ่าน `rvBulk` จัดกลุ่มตามตัวอักษร)
  - **src เปลี่ยน → ต้อง restart Start-Dashboard** (public อย่างเดียวแค่ Ctrl+F5)

**ข้อค้นพบจากไฟล์ทีม (Auto 324 ตัว)**: ไม่มียอดใช้ 3 (ไหมเย็บ AR-B1) · CV ≥ 1 มี 12 · cover > 6 เดือน 43 · cover < 1 เดือน 17 ·
สถานะ "รอส่ง" 111/324 (34%) สูงกว่าภาพรวม ~20% (น่าตรวจ LT จริงเทียบ LT ที่ตั้ง) · เพดานคลังมีค่า 74/324 · MOQ 29/324 ·
Active ที่ยังไม่ Auto แต่มียอดใช้ 529 (CV<0.5 อยู่ 165 = กลุ่มง่ายสุด)

**ทดสอบ (fake server + Chromium)**: สลับตัวหาร all/active/use = 2/9, 2/9, 2/8 ✓ · นำเข้าไฟล์ทดสอบ 5 แถว (ใหม่/เปลี่ยน/เท่าเดิม/ไม่เจอ/ข้ามค่า '-') → DB ตรงตามพรีวิว ✓ · VED ลง sku_settings ✓ · log ครบ ✓ · หน้าเดิมไม่พัง (t_ap) ✓
**ยังไม่ได้ทดสอบบนข้อมูลจริง**: ไฟล์จริงต้องมีหัวคอลัมน์ตรงชื่อข้างบน (ไฟล์ Master Special ใช้ได้เลย)

### 5 พ.ย. 2569 (c) — Export หน้า Auto PR/PO ได้ทุกแถว
- เดิม ⇩ Export หน้านี้ อ่านจาก DOM จึงได้แค่ 100 แถวที่แสดงอยู่ → `exportPageXlsx('autopo')` ตั้ง `AP.exportAll = true` แล้ว render ใหม่ (PS = ทุกแถว) → export → คืนค่าเดิม + กลับหน้าเดิม
  ได้ตามแท็บ/ช่วงคะแนน/ค้นหา/การเรียงที่เลือกอยู่ (ไม่เกี่ยวกับตัวหาร % ที่เลือก ยกเว้นแท็บ 'ผู้สมัคร' ที่ตัวหาร use ตัดตัวไม่มียอดใช้ออก)
- `tableTitle()` รองรับ `data-xtitle` บน `<table>` (ชื่อชีต = ชื่อแท็บ เช่น "ผู้สมัคร Auto") · sw.js dp-v91 · APP_BUILD 2026-11-05c
- ทดสอบ: 136 SKU → ไฟล์ 136 แถว (+หัว) · หน้าจอกลับเป็น 100 แถวหลัง export ✓

### 5 พ.ย. 2569 (d) — ตาราง Auto PR/PO แยกคอลัมน์ "คะแนน" กับ "สถานะ"
- AP_COLS เพิ่ม key `status` (เรียงตามระดับ พร้อมทำ > ทำได้ > ยังไม่พร้อม > ไม่ควรทำ) · คอลัมน์คะแนนเหลือเลข+แถบ · Export ได้ 2 คอลัมน์ · sw.js dp-v92 · APP_BUILD 2026-11-05d

### 5 พ.ย. 2569 (e) — Status ชุดเดียวทั้งเว็บ (ตัวกรอง = ช่องตั้งเอง)
**ปัญหา**: ลิสต์ไม่ตรงกัน — ตัวกรอง (ภาพรวม/รายการ SKU) มี PLAN/WAIT_PO/PO_LATE/OK/OVER/DEAD แต่ **ไม่มี HOLD** (กรองของที่ทีม HOLD ไม่ได้) ส่วนช่อง "Status ที่ทีมตัดสินใจ" และ "เปลี่ยน Status เป็น" (หมายเหตุ) มี HOLD แต่ **ไม่มี OVER/DEAD**
**แก้**: `ST_ALL = [PLAN, WAIT_PO, PO_LATE, OK, OVER, DEAD, HOLD]` จุดเดียวใน app.js — ใช้ทั้ง 4 ตัวกรอง (dStatus/sStatus + bind) และช่องตั้งเองในลิ้นชัก · `NOTE_ST` เพิ่ม OVER/DEAD · `NOTE_STATUS` ใน src/index.js เพิ่ม OVER/DEAD (**src เปลี่ยน → restart Start-Dashboard**)
- eff = `manual_status || r.status` เหมือนเดิม จึงกรอง HOLD/OVER/DEAD ที่ทีมตั้งเองได้ทันที · HOLD ยังมาจากทีมเท่านั้น (ระบบไม่คำนวณเอง) · NOTE_OVR (OK/HOLD ที่ปรับสีเป็นเขียว) ไม่เปลี่ยน — OVER/DEAD ที่ตั้งเองเป็นแค่ป้าย
- **กฎ**: เพิ่ม/ลด status ใหม่ให้แก้ `ST_ALL` + `NOTE_ST` + `NOTE_STATUS` (server) พร้อมกัน ห้ามกลับไปเขียนลิสต์ซ้ำในหลายที่
- ทดสอบ: ตัวกรองมี 7 ค่า · ตั้ง A2 = HOLD แล้วกรอง HOLD เจอ 1 แถว · ลิ้นชัก (auto + 7 ค่า) · ช่องหมายเหตุ (ไม่เปลี่ยน/OK/HOLD/PLAN/WAIT_PO/PO_LATE/OVER/DEAD/AUTO) ✓ · sw.js dp-v93 · APP_BUILD 2026-11-05e

### 5 พ.ย. 2569 (f) — ตัวกรอง Status แยก "ระบบคำนวณ" กับ "ทีมตั้งเอง ✎" ตรงกับคอลัมน์ในตาราง
**ปัญหา**: คอลัมน์ Status โชว์ `PLAN` (ระบบคำนวณ) กับ `PLAN ✎` (ทีมตั้ง manual_status) เป็นคนละค่า แต่ตัวกรองมีแค่ `PLAN` ค่าเดียวรวมทั้งสองแบบ → กรองแยกไม่ได้
**แก้**: ตัวกรองใช้ "token" = `eff + (it.manual_status ? ' ✎' : '')` (`stTok`) · `ST_FILTER` = ทุก status × {ระบบ, ✎} ยกเว้น HOLD มีแต่ `HOLD ✎` (ระบบไม่คำนวณ HOLD เอง) → 13 ตัวเลือก ตรงกับข้อความในคอลัมน์เป๊ะ
- `PLAN` = ระบบคำนวณล้วน · `PLAN ✎` = ทีมตั้งเอง · เลือกสองอันพร้อมกัน = ทั้งหมด · **ความหมายของ `PLAN` เดี่ยว ๆ เปลี่ยน** (เดิมรวม ✎ ด้วย)
- KPI ภาพรวม (PLAN / WAIT_PO / DEAD) ที่กดไปหน้ารายการ ตั้งตัวกรองเป็น `[X, X ✎]` เพราะตัวเลข KPI นับ eff รวมทั้งสองแบบ
- ช่องตั้งเองในลิ้นชัก/หมายเหตุยังใช้ `ST_ALL` (7 ค่า) · เพิ่ม status ใหม่ → แก้ ST_ALL แล้ว ST_FILTER สร้างเอง
- ทดสอบ: 14 ตัวเลือกใน dropdown (ทุก Status + 13) · กรอง HOLD ✎ เจอ 1 แถว · กรอง PLAN ไม่รวมแถวที่มี ✎ · ไม่มี error · sw.js dp-v94 · APP_BUILD 2026-11-05f · **เปลี่ยนเฉพาะ public → Ctrl+F5 พอ**

### 6 พ.ย. 2569 (g) — เลิกแยก ✎ / ยกเลิกรอบ (f) · Status ทุกที่ใช้ลิสต์และป้ายเดียวกัน
เจ้าของ: "ปากกากับ non ปากกาต่างกันยังไง เอาปากกาออกไป สับสน · ตรงเปลี่ยน status ราย SKU ก็ให้เหมือนกัน"
- **ยกเลิก** ST_FILTER/stTok (รอบ f) → ตัวกรองกลับเป็น `ST_ALL` 7 ค่า กรองด้วย `eff` (= manual_status || ระบบคำนวณ) เหมือนเดิม · KPI ภาพรวมตั้งตัวกรอง `[X]`
- `statusTag()` **ไม่แสดง ✎ แล้ว** (ยังมี tooltip "กำหนดเองโดยทีม (ระบบแนะนำ: …)" เมื่อเอาเมาส์ชี้) · ข้อความในคู่มือแก้ตาม
- ช่อง "Status ที่ทีมตัดสินใจ" (ลิ้นชัก) และ "เปลี่ยน Status เป็น" (หมายเหตุ) ใช้ `ST_ALL` ป้ายเป็นรหัสล้วนเหมือนตัวกรอง (เดิมหมายเหตุมีป้ายอีโมจิยาว ๆ) · มีแค่ตัวแรก "ไม่เปลี่ยน status (จดไว้เฉยๆ)" และตัวท้าย "↩ กลับไปใช้ status ตามระบบ" เป็นพิเศษ · `NOTE_ST` ยังใช้เป็นข้อความอธิบายในกล่องแจ้งเตือน/แท็ก
- ทดสอบ: ตัวกรอง 7 ค่า · กรอง HOLD ได้ 1 แถว ไม่มี ✎ · ลิ้นชักกับหมายเหตุมีค่าชุดเดียวกัน ✓ · sw.js dp-v95 · APP_BUILD 2026-11-06a · เปลี่ยนเฉพาะ public (Ctrl+F5)


---
## รอบที่ 26 (6 พ.ย. 2569) — กราฟรายสัปดาห์ + รายวัน (กดแท่งเดือนเพื่อเจาะลง)

เจ้าของ: "มีกราฟรายเดือนแล้ว ขอเพิ่มกราฟราย week and day แบบ interactive กดแท่งเดือน Nov ก็กรอง WK, day ให้เลย" · ตอบคำถาม: **ย้อนหลัง 24 เดือน** · **นิยามเดียวกับรายเดือนเป๊ะ**
**ปัญหาข้อมูล**: dp มีแค่รายเดือน (+ ยอดสะสมเดือนปัจจุบันก้อนเดียว `usage_mtd`) ไม่มีรายวัน → ต้องให้บอทดึงเพิ่ม

**ฝั่ง dp** (`src/index.js` → **restart Start-Dashboard**, `public/js/app.js`, sw.js dp-v96, APP_BUILD 2026-11-06b)
- ตาราง `usage_daily(company, code, inv_id, d, qty)` PK(company, code, d) · สร้างเอง (`ensureDailyTable`) · เก็บเฉพาะวันที่มียอด (วันไม่มี = 0)
- `POST /api/import/daily` {company, from, replace, rows:[{code, inv_id, days:[[d,q],…]}], quiet} (planner) · `replace` = ลบวัน ≥ from ของบริษัทนั้นก่อนใส่ใหม่ → ส่งซ้ำได้ ไม่ซ้อน · log `IMPORT_DAILY` (ก้อนแรกเท่านั้น `quiet` ก้อนถัดไปไม่ log)
- `GET /api/items/:co/:whs/:code/daily?inv=` → `{has, asof, rows:[[d,q]]}` · `has=false` = บอทยังไม่เคยส่ง (การ์ดบอกวิธีทำ)
- **การ์ด `#drDaily`** ใต้กราฟรายเดือนใน drawer: ชิปเส้นทาง `ทั้งหมด › ก.ย. 26 › WK 38` · กราฟรายสัปดาห์ (จันทร์–อาทิตย์ ISO) + กราฟรายวัน (เสาร์–อาทิตย์สีอ่อน) + เส้นประ AVG (`r.avg` ÷ 30 / × 7 จาก evaluate — ไม่มีสูตรใหม่)
- **โต้ตอบ**: กดแท่งเดือนใน `drChart` (Chart.js onClick + `getElementsAtEventForMode('index')`) → `dySelect` → แท่งนั้นมีขอบส้ม + สัปดาห์/วันกรองตามเดือน (กดซ้ำ = ล้าง) · กดแท่งสัปดาห์ → รายวันเหลือ 7 วันของสัปดาห์นั้น · ค่าเริ่ม = 26 สัปดาห์ล่าสุด + 31 วันล่าสุด · สัปดาห์คาบเกี่ยวเดือนนับเฉพาะวันในเดือน (สีอ่อน) ให้ผลรวมตรงเดือน
- **ตรวจตัวเลข**: เลือกเดือนที่ปิดแล้ว → เทียบ Σ รายวัน กับแท่งรายเดือน (`it.u`) แสดง "✓ ตรงกับแท่งรายเดือน" หรือ "⚠ ต่าง" (บอกให้ส่งรายวันใหม่) · เดือนปัจจุบันบอก "ยังไม่ปิด"
- state ใน `DY {key, month, week}` (รีเซ็ตเมื่อเปิด SKU อื่น) · `DAILY` cache ต่อ SKU · ไม่ปนเข้า AVG/ROP/status ใด ๆ
- ทดสอบ (fake server + Chromium): กดเดือน ก.ย. → 5 สัปดาห์/30 วัน/✓ ตรงรายเดือน (96=96) · กดสัปดาห์ → 7 วัน · ล้างกลับค่าเริ่ม · กดเดือนปัจจุบัน → 5 วัน "ยังไม่ปิด" · ไม่มี JS error
**ใช้**: restart Start-Dashboard + Ctrl+F5 → **เปิด RUN.bat ของบอทรุ่นใหม่ + 🔄** รอบแรกจะดึงย้อน 24 เดือน (นานกว่าปกติ) จนกว่าจะส่ง การ์ดขึ้น "ยังไม่มียอดรายวัน"

### 6 พ.ย. 2569 (รอบ 26b) — กราฟรายสัปดาห์/รายวัน: ตัวเลขบนแท่ง + เลื่อนดูได้
เจ้าของ: "เพิ่ม data label ไม่ต้องมีทศนิยม · ให้เลื่อนดูได้ · day ยาวสุด 30 แท่ง, week ยาวสุด 15 แท่ง"
- **เฉพาะ `public/js/app.js` (renderDaily) + sw.js dp-v97 · APP_BUILD 2026-11-06c → Ctrl+F5 พอ ไม่ต้อง restart**
- ตัวเลขบนแท่ง = plugin เล็ก `dyLbl` ในไฟล์ (ไม่เพิ่ม chartjs-plugin-datalabels) · ปัดเป็นจำนวนเต็ม · ไม่โชว์ 0 · y-axis `grace 12%` กันตัวเลขชนขอบบน
- เลื่อนดู: กราฟอยู่ใน `#drWkSc / #drDaySc` (overflow-x:auto) กว้าง = จำนวนแท่ง ÷ สูงสุดที่เห็นพร้อมกัน (`DY_MAXW=15`, `DY_MAXD=30`) · เปิดมาเลื่อนไปปลายขวา (ข้อมูลล่าสุด) อัตโนมัติ · ข้อมูลยังเป็น 26 สัปดาห์ / 31 วัน เหมือนเดิม
- legend ย้ายออกมาเป็น HTML ข้างบนกราฟ (`#dyLgW/#dyLgD`) เพื่อไม่เลื่อนหายไปกับกราฟ · x-axis แสดงทุกแท่ง (autoSkip off)
- ตัวเลขบนกราฟ**รายเดือน**ยังไม่ได้เพิ่ม (เจ้าของยังไม่ได้ขอ)
- ทดสอบ (Chromium): ป้ายตัวเลขขึ้นทั้งสองกราฟ · สัปดาห์เห็น 15 แท่ง เลื่อนได้ · วัน 30 แท่ง · ไม่มี error


### 6 พ.ย. 2569 — ยอดใช้ Lumie ต่ำกว่า Product Moves (กำลังตรวจ ฝั่งบอท)
เจ้าของ: Nabota Botox 200U (FGP-83-N03001-02, Lumie) Odoo ใช้ ~460 unit/วัน (ต.ค.) แต่ dp AVG 2,583/เดือน = 86/วัน → ROP/สถานะผิด
- ตัวเลขยอดใช้ของ dp มาจากบอททั้งหมด (`usage_json` ← master_sync) dp ไม่ได้คำนวณผิดเอง · calc.js (AVG ตั้งแต่เดือนแรกที่มีใช้) ไม่ใช่ต้นเหตุ
- ให้เจ้าของรัน `diag_usage.py` ในโปรเจกต์บอท (read-only) แยก move ตาม ต้นทาง→ปลายทาง×หน่วย×บริษัท ก่อน แล้วค่อยแก้นิยามใน master_sync + fetch_daily พร้อมกัน (รายวันต้องรวมได้เท่ารายเดือนเสมอ)
- รายละเอียด/ผล: ดู CLAUDE.md ของบอท หัวข้อ 6 พ.ย. 2569


### 6 พ.ย. 2569 (รอบ 27) — AVG ของ SKU ที่เพิ่งเริ่มขายต่ำเกินจริง (แก้แล้ว: calc.js usageWindow)
เจ้าของ: Nabota Botox 200U (FGP-83-N03001-02, Lumie) Product Moves ต.ค. ~460/วัน แต่ dp บอก AVG 2,583/เดือน (86/วัน) → "เหลือใช้ 59 วัน / PLAN"
- **ตรวจด้วย `diag_usage.py` (ผลจริง):** บอทนับตรงกับ Odoo — Lumie House ต.ค. = **7,750** (→ลูกค้า, ไม่มีตัดใช้ภายใน/ปรับสต็อก) · AA(SLC) 1,650 · พ.ย. (5 วัน) Lumie 3,450 · หน่วยตรง (Unit ทั้งหมด ไม่ต้องแปลง) · **7,750 ÷ 3 = 2,583.3 เป๊ะ** = dp หารด้วย 3 เดือน ทั้งที่ใช้จริงแค่ 1 เดือน
- **สาเหตุจริง:** `usageWindow()` (รอบ 6 ของ 20 ต.ค.) ตัดเดือนว่างก่อนเริ่มใช้ แต่ **บังคับเก็บ ≥3 เดือน** → SKU ที่เพิ่งขาย 1–2 เดือนโดนเดือนว่างย้อนหลังมาหารด้วย (ไม่ใช่บั๊กนิยามยอดใช้ฝั่งบอท · ตัวเลขรายเดือนถูกต้อง)
- **แก้:** `keep = max(เดือนตั้งแต่เริ่มใช้, cfg.minUseMonths || 1)` → ตอนนี้ SKU นี้ AVG = 7,750/เดือน (258/วัน) · SKU ที่ใช้ ≥3 เดือนไม่เปลี่ยน (ทดสอบ: [100,200,300]→200 · [0×11, 7750]→7,750 · ไม่มีใช้→0) · **calc.js ถูก import โดย src/ → restart Start-Dashboard + Ctrl+F5** · sw.js dp-v98 · APP_BUILD 2026-11-06d
- **ยังต่ำกว่า Product Moves อยู่:** เดือนแรกเป็นเดือนที่ขายไม่เต็มเดือน (เริ่มขายกลางเดือน) และ **เดือนปัจจุบันไม่ถูกนับใน AVG** (Lumie พ.ย. 5 วัน = 3,450 ≈ 690/วัน) → เสนอเจ้าของ: (ก) คิด AVG ของ SKU ใหม่เป็น "ยอดตั้งแต่ขายวันแรก ÷ จำนวนวันจริง × 30" โดยใช้ยอดรายวัน (usage_daily) (ข) รวม MTD เข้า AVG เมื่อมีข้อมูลปิดเดือน <3 เดือน — **รอเจ้าของเลือก**
- ⚠️ รหัสเดียวกันมีใน 2 บริษัท (AA/SLC และ Lumie House) — dp แยกตาม company ถูกแล้ว อย่าเอายอดมารวมข้ามบริษัท


### 6 พ.ย. 2569 (รอบ 28) — PO ค้างเก่า (>3 เดือน, ใบรับ "/") ไม่ส่งมา dp แล้ว (ฝั่งบอท · ไม่แก้โค้ด dp)
การ์ด "PO ค้าง" ใน drawer ใช้ `open_po_lines` ที่บอทส่ง · บอทตัดบรรทัดที่สั่งเกิน 90 วัน + ใบรับค้างทุกใบ Reference "/" ก่อนส่ง (ดู CLAUDE.md บอท รอบ 13) · ต้องเปิด RUN.bat ใหม่ + กด 🔄 ส่งทั้งหมดขึ้น dp ถึงจะหายจากการ์ด · มีผลต่อ po_out/ROP/สถานะ (PO ผีไม่บังแผนซื้ออีก)


### 6 พ.ย. 2569 (รอบ 29) — SKU ใหม่: AVG นับ "วันจริงตั้งแต่ขายครั้งแรก" (ไม่นับวันก่อนขาย)
เจ้าของ: "ค่าเฉลี่ยไม่ต้องเอาวันที่ไม่มียอดใช้มาคำนวณรวม มันทำให้เลขต่ำกว่าจริง คำนวณผิดว่าของอยู่ได้นานกว่าที่เป็นจริง" (ภาพ: AVG 5.85/วัน แต่ 31 วันล่าสุดใช้ 428 ใน 15 วัน) → **ถามขอบเขต/สูตรก่อนแก้ — เจ้าของเลือก A: เฉพาะ SKU ใหม่ (<3 เดือน) นับวันจริงตั้งแต่ขายครั้งแรก** (ไม่เลือก B "ตัดวันที่ไม่มียอดทุก SKU")
- **สูตร (calc.js `evaluate`)**: ถ้า `it.new_days ≤ cfg.newSkuDays (92)` → `avgHist = new_tot ÷ new_days × 30` โดย `new_tot` = ยอดทั้งหมดตั้งแต่วันขายครั้งแรก (รวมเดือนปัจจุบัน) · `new_days` = วันขายครั้งแรก → ล่าสุด (นับวันที่ขายแล้วไม่มียอดด้วย) · ไม่นับวันก่อนขายครั้งแรก · SKU ที่ขายมานานกว่า 92 วันใช้สูตรเดิมทุกอย่าง · `cfg.newSkuByDay=false` ปิดได้ · ถ้า ML forecast / champion ชนะ ยังใช้ของเดิม (ไม่ทับ)
- **ข้อมูล (src/index.js `newSkuInfo`)**: อ่านจาก `usage_daily` (ที่บอทส่ง) → `GROUP BY company, code HAVING MIN(d) ≥ วันนี้−95` · asof = `usage_mtd.asof` ของบริษัท (ไม่มี = วันนี้) · แนบ `new_fu/new_tot/new_days` ใน `/api/items` · cache 5 นาที ล้างเมื่อบอทส่งรายวัน · **ถ้าบอทยังไม่เคยส่งรายวัน = ไม่มีฟิลด์ → ใช้สูตรเดิมอัตโนมัติ**
- drawer: ใต้ "ใช้เฉลี่ย/เดือน" ขึ้น "SKU ใหม่ · N วันตั้งแต่ขายครั้งแรก" (tooltip บอกสูตรและยอดรวม)
- ⚠️ **SKU ในภาพ (ประวัติ 4 เดือน) ไม่เข้าเกณฑ์ <3 เดือน → ค่ายังเท่าเดิม** · ถ้าอยากให้ครอบคลุมกว่านี้ปรับ `newSkuDays` (เช่น 183 = 6 เดือน) · **อย่าตัดวันที่ไม่มียอดของ SKU ที่ขายมานาน**: SKU เบิกเป็นรอบ ๆ จะถูกประเมินสูงเกินจริงหลายเท่า (SKU ในภาพ: ตัดวันว่าง 28.5/วัน vs ตามปฏิทิน 13.8/วัน) ROP/แนะนำสั่งพุ่งทั้งระบบ
- ทดสอบ (Chromium + fake server): A2 ขายครั้งแรก 20 วันก่อน ยอด 100/200/300 → avg **857.1** (=600÷21×30) · A1 (ประวัติยาว) ไม่เปลี่ยน (new_days ว่าง) · ไม่มี error
- **deploy: restart Start-Dashboard (src/index.js เปลี่ยน) + Ctrl+F5** · sw.js dp-v99 · APP_BUILD 2026-11-06e


### 6 พ.ย. 2569 (รอบ 30) — การ์ด "⏱ Lead time (LT)" แก้ไข + บันทึกเองได้ในการ์ดสรุป (drawer)
เจ้าของ: "ขอเพิ่ม Card Leadtime ให้หน่อย แบบแก้ไข และกด save เองได้"
- **เฉพาะ `public/js/app.js` + sw.js dp-v100 · APP_BUILD 2026-11-06f → Ctrl+F5 พอ ไม่ต้อง restart**
- การ์ดอยู่ถัดจาก MOQ (id `#drLt`, ช่อง `#drLtIn`, ปุ่ม `#drLtSave`) · เฉพาะ planner แก้ได้ (คนอื่นเห็นอย่างเดียว) · Enter = บันทึก · 0–3650 วัน · ว่าง = ล้าง (คิดเป็น 0 วัน)
- **เก็บที่ `items.lt_days`** ผ่าน `PUT /api/items/:co/:whs/:code/fields {lt_days}` (อยู่ใน `TEAM_FIELDS` อยู่แล้ว — ตัวเดียวกับช่อง Lead time ในการ์ด "ข้อมูลหลัก") · บอทแตะ `lt_days` **เฉพาะตอน INSERT SKU ใหม่** ไม่ทับค่าที่ทีมแก้ · บันทึกแล้วคำนวณใหม่ + เปิด drawer ใหม่ (ROP/วิกฤต/แนะนำสั่งเปลี่ยนทันที) · มี log ใน FIELDS_UPDATE ตามเดิม
- การ์ดโชว์ "ใช้คำนวณจริง N วัน (จริง X +เผื่อ %)" = `r.lt` / `r.ltBase` / `r.ltBuffer` (ค่าเผื่อ LT ตั้งที่หน้าตั้งค่า ไม่ใช่ที่การ์ดนี้)
- ⚠️ **ลำดับความสำคัญ**: ช่อง Lead time ในการ์ด "ปรับค่าเฉพาะ SKU นี้" (`settings.ltDays`) **ทับ** `lt_days` ของการ์ดนี้ · ถ้า SKU นั้นมีค่าทับอยู่ การ์ดขึ้นเตือนสีแดง "ค่าเฉพาะ SKU ทับอยู่ = N วัน" (การ์ดนี้ไม่แก้/ไม่ล้างค่าทับให้ เพราะ `PUT /settings` เขียนทับทั้งก้อน รวม manual_status/note)
- ทดสอบ (Chromium + fake server): A1 LT 14 → แก้เป็น 21 → "ใช้คำนวณจริง 28 วัน (21 +30%)" · ROP 194 = 3.35 × LT 28 · DB `lt_days` = 21 · แก้กลับ 12 ได้ · ไม่มี error


### 6 พ.ย. 2569 (รอบ 30b) — ปุ่ม "ล้างค่าทับ" ในการ์ด Lead time
เจ้าของตอบ: ให้เพิ่มปุ่มล้างค่า LT เฉพาะ SKU ที่ทับอยู่ (แก้ข้อ ⚠️ ของรอบ 30 — **ข้อความเดิมที่ว่า "ไม่ล้างให้" ใช้แทนด้วยข้อนี้**)
- เมื่อ SKU มี `settings.ltDays` ทับ การ์ดขึ้น "⚠ ค่าเฉพาะ SKU ทับอยู่ = N วัน" + ปุ่ม **ล้างค่าทับ** (`#drLtClr`, เฉพาะ planner, มี confirm) → เรียก endpoint ใหม่ **`PUT /api/items/:co/:whs/:code/settings/clear {key:'ltDays'}`** (`src/index.js` · whitelist `CLEARABLE_SETTINGS = ['ltDays']`) ลบ**เฉพาะคีย์นั้น**ใน `settings_json` ที่เซิร์ฟเวอร์ (อ่าน→ลบ→เขียน ไม่ใช้ค่าจากหน้าเว็บ จึงไม่ทับของที่คนอื่นเพิ่งแก้) · **ไม่แตะ `manual_status` / `note` / คีย์อื่น** · log `SKU_SETTING_CLEAR` (เก็บค่าเดิมใน old) · ไม่มีค่าทับ = ตอบ ok `cleared:false`
- ⚠️ `PUT /settings` ตัวเดิมยัง **เขียนทับทั้งก้อน** (settings + manual_status + note) — อย่าใช้ล้างทีละคีย์ · ใช้ endpoint /clear นี้ · จะล้างคีย์อื่นต้องเพิ่มใน `CLEARABLE_SETTINGS`
- ทดสอบ: ตั้ง ltDays 40 + safetyDays 25 + HOLD + note → การ์ดโชว์ LT 52 (40+30%) + ปุ่ม → กด → LT 12 (16 วัน) ปุ่มหาย · DB เหลือ `{safetyDays:25}` · HOLD/note ยังอยู่ · ไม่มี error
- **deploy: restart Start-Dashboard (src/index.js เปลี่ยน) + Ctrl+F5** · sw.js dp-v101 · APP_BUILD 2026-11-06g


### 9 พ.ย. 2569 (รอบ 31) — ยอดใช้ไม่นับ "ซื้อขายระหว่างกัน" (SO แนบ / คู่ค้าในเครือ) — แก้ฝั่งบอท
เจ้าของ: Product Move มีรายการขายระหว่างบริษัทในเครือผ่าน SO เป็นหมื่นหน่วย ทำให้ยอดใช้ใน dp สูงเกินจริง → บอทตัดออกก่อนส่ง (รายเดือน + MTD + รายวันชุดเดียวกัน) · **dp ไม่ต้องแก้โค้ด** · รายละเอียดดู CLAUDE.md ของบอท (9 พ.ย. 2569)
- หลังเปิด RUN.bat รุ่นใหม่ + กด 🔄 ส่งทั้งหมดขึ้น dp: `usage_json` ถูกแทนที่ทั้งชุด · รายวันดึงย้อน 24 เดือนใหม่อัตโนมัติ (กติกาเปลี่ยน) → AVG/ROP/สถานะของ SKU ที่เคยโดนยอดซื้อขายกันดันจะลดลง
- ⚠️ อย่าสับสน: ยอดใช้ใน dp คือ "การเบิกไปหาลูกค้า/สาขา/คลินิก" ที่ไม่ใช่ SO ระหว่างบริษัทในเครือ · ถ้า SKU ไหนยอดต่ำผิดปกติหลังอัปเดต ให้รัน `diag_usage.py` ดูแถว `ตัด:` ก่อน


## รอบ 32 (9 พ.ย. 2569) — ตัวเลือก "ยกเว้นถึง" เพิ่ม 1 วัน / 3 วัน
- `NOTE_UNTIL` เพิ่ม `d1`,`d3` (เรียงก่อน 7 วัน) + `noteUntilISO` (วันนี้เวลาไทย +1/+3 วัน). ฟอร์มสร้าง select จาก NOTE_UNTIL อัตโนมัติ; เซิร์ฟเวอร์ไม่ต้องแก้ (ตรวจแค่ until ≥ วันนี้).
- หมดอายุตามวันที่ (ไม่มีระดับชั่วโมง): "1 วัน" = ใช้ถึงพรุ่งนี้ แล้วหมดหลังวันนั้น. แก้เฉพาะ public → Ctrl+F5 (sw dp-v102, APP_BUILD 2026-11-09a), ไม่ต้อง restart.

## รอบ 32b (9 พ.ย. 2569) — บันทึกหมายเหตุโดยไม่ต้องพิมพ์เหตุผล
- เดิมบังคับ text (client+server) → ตอนนี้ถ้าเลือก status (OK/HOLD/PLAN…) บันทึกได้เลย text='' ; ถ้าไม่มี status และไม่มี text ยังปฏิเสธ (`POST /notes`).
- แสดงผล: การ์ดเหตุผล → “ทีมตัดสินใจแล้วจากหมายเหตุ (ไม่ได้ระบุเหตุผล)” ; รายการหมายเหตุ → “(ไม่ได้ระบุเหตุผล — บันทึกเฉพาะ status)”. คอลัมน์ text ใน DB เป็น NOT NULL แต่ '' ผ่าน.
- แก้ src/index.js → ต้อง restart Start-Dashboard + Ctrl+F5 (sw dp-v103, build 2026-11-09b).

## รอบ 33 (9 พ.ย. 2569) — เหลือใช้แบบเผื่อช่วงใช้หนัก + ตัดการ์ดดุลยภาพ
- **ตัดการ์ด ⚖️ จุดดุลยภาพ Demand–Supply** ออกจากลิ้นชัก (เรียก `eqCard(it)` ถูกลบ; ฟังก์ชันยังอยู่ในไฟล์แต่ไม่ถูกใช้ — ลบทิ้งได้ถ้าต้องการ).
- **การ์ด "เหลือใช้"** (ลิ้นชัก ~บรรทัด 2421) เปลี่ยนเป็น: คงเหลือพร้อมใช้ ÷ (Max ยอดใช้รายเดือนใน 3 เดือนล่าสุด ÷30 × (1+covBuffer%)) ; `cfg.covBuffer` ตั้งต้น 20 (ยังไม่มีช่องใน UI ตั้งค่า). แสดงวันหมดเป็นวันเต็ม เช่น "วันพฤหัสบดีที่ 3 ธันวาคม 2569" (`fmtDateLong`, เขตเวลา Asia/Bangkok) + บอกตัวเลข Max/buffer + เทียบ "ตามค่าเฉลี่ย N วัน".
- `calc.js evaluate()` คืน `covPeak {days, peakM, buf, daily, runOut}` (null ถ้า Max=0). **ไม่กระทบ** covDays / สี / ROP / ยอดแนะนำสั่ง / ตารางหลัก (เจ้าของเลือกขอบเขต = เฉพาะการ์ดนี้). ถ้าจะใช้กับสีด้วย ต้องตัดสินใจแยก (หลาย SKU จะเป็นวิกฤตมากขึ้นทันที).
- Max = เดือนปิดที่สูงสุดใน series 3 เดือนล่าสุด (ไม่ใช่วันเดียวสูงสุดจาก usage_daily).
- แก้เฉพาะ public → Ctrl+F5 (sw dp-v104, build 2026-11-09c).

## รอบ 34 (9 พ.ย. 2569) — การ์ด 🗓️ Timeline ของเหลือ → ต้องเปิด PO เมื่อไร
- ฟังก์ชัน `timelineCard(it, r)` ใน app.js (วางก่อนการ์ด "📉 คาดการณ์สต็อกล่วงหน้า" ในลิ้นชัก; กราฟ runway เดิมไม่แตะ).
- สูตร (เจ้าของเลือก): อัตราใช้ = `r.covPeak.daily` (Max รายเดือน 3 เดือนล่าสุด ÷30 ×1.2) · จุดเริ่ม = วันที่ข้อมูล `S.asOf` · ของ = `r.available`.
  PO ค้าง (`r.po`) นับเมื่อถึง ETA (`etaOf`); ETA เลยแล้ว → ไม่นับ + เตือน; ถ้า PO มาช้ากว่าของหมด แสดง "ช่วงของขาด N วัน" (แถบแดง).
  วันเปิด PO ใหม่ช้าสุด = วันของหมดจริง (หลังรวม PO) − LT วางแผน (`r.lt` รวม LT buffer) ; <0 = "ต้องเปิด PO ทันที" บอกว่าช้ากว่าของหมดกี่วัน.
- แสดง: แถบเส้นเวลา (เขียว=มีของ แดง=ขาด) + มาร์กเกอร์ 1–5 (วันที่ข้อมูล / PO ค้างถึง / เปิด PO ล่าสุด / ของใหม่ถึง / ของหมด) + วันเต็มไทย (`fmtDateLong`).
- ข้อจำกัด: ETA ใช้ค่าเดียวต่อ SKU (`etaOf` = pr_eta ของ PO ค้าง) ไม่แยกราย PO; ไม่รวมของที่สั่งใหม่; ไม่ตัด safety stock (ใช้ LT buffer แทน); ไม่กระทบสี/ROP.
- public เท่านั้น → Ctrl+F5 (sw dp-v105, build 2026-11-09d).

## รอบ 35 (10 พ.ย. 2569) — แท็บใหม่ 🏭 คลังหลักใกล้หมด + 🚚 Tracking PO
เจ้าของ: "ไม่ให้สินค้าไม่มีเหลือในคลัง บางตัวกระจายไปสาขาหมด แต่ไม่เหลือในคลัง Track แยก tab + ให้ AI ช่วยเสนอซื้อ" และ "Tab Tracking PO ที่กำลังเข้า / Late เป็นตาราง + เส้น timeframe ไว้คุยกับคลัง/จัดซื้อ"
- เมนู (index.html กลุ่ม งานประจำวัน): `#/mainwatch` (ก่อน ⚖️) และ `#/potrack` (หลัง ⚖️) · `VIEWS`/`PAGE_LABEL` เพิ่มแล้ว · ปุ่ม Export Excel มุมบนใช้ได้ (exportPageXlsx เก็บทุก <table>).
### 🏭 คลังหลักใกล้หมด (`viewMainWatch`, `mainWatchRows`, state `MW`)
- ดูเฉพาะ `r.sohMain` (EKW+TLH) ไม่รวมสาขา · อัตราใช้ = `r.covPeak.daily` (Max 3 เดือน ÷30 ×1.2; ไม่มีก็ใช้ r.daily) · ตัด INACTIVE / MTO / EX ตามสวิตช์เดิม.
- ระดับ (เจ้าของเลือก): **วิกฤต** = คลังหลัก ≤0 หรือ วัน < `r.lt` (LT วางแผน) · **เฝ้าระวัง** = วัน < LT + `r.safetyDays`. ไม่เปลี่ยนสี/Status หลัก.
- เสนอซื้อ: 🤖 AI = `aiEval(it).suggestQty` · เติมคลังหลัก = ceil(อัตราใช้×(LT+S) − คลังหลัก − PO ค้าง) (กรณีสูตรเดิมนับของสาขาจนได้ 0) · จะสั่งตั้งต้น = max(สองค่า) แก้ได้ · ติ๊กแล้ว "ส่งเข้าคิว PR" → `confirmSendPr(el, rows, after)` (เพิ่มพารามิเตอร์ `after` — หน้านี้วาดตัวเองใหม่แทนการเปิดหน้าเสนอซื้อ; จำนวนส่งผ่าน `PR.qty`).
- PO ค้าง · ETA: นัดส่งเร็วสุดจาก `/api/open-pos` (โหลดผ่าน `loadPoTrack` ชุดเดียวกับ Tracking PO) ไม่มีก็ `etaOf`; "✓ ทัน" = ETA (นับจาก S.asOf) ≤ วันที่คลังหลักใช้ได้.
- KPI กดกรองได้: วิกฤต / เฝ้าระวัง / คลังหมดแต่สาขามีของ (→ โอนคืนก่อน, แสดง ⚖️ ดึงคืนได้ ถ้ามี r.hoard) / วิกฤตและยังไม่มี PO.
### 🚚 Tracking PO (`viewPoTrack`, `poTrackRows`, `loadPoTrack`, state `PT`)
- ข้อมูล: `GET /api/open-pos?company=` (open_po_lines จากบอท; ไม่มีก็ประมาณจาก po_prices×vendor_docs) + `GET /api/po-received` (ป้าย 📦 แจ้งรับแล้ว) · จับ SKU ด้วย code/inv_id.
- สถานะตาม ETA เทียบวันนี้ (thTodayISO): เลยกำหนด / ≤7 / 8–14 / 15–30 / >30 / ไม่มี ETA · ⚠ หมดก่อนมา = วันของหมด (covPeak.runOut หรือ r.runOut) < ETA.
- Timeline (Gantt, div ไม่ใช่ table): แถบ วันสั่ง→ETA, เลยกำหนด = แดงยืดถึงวันนี้ + ขีด ETA เดิม, ◆ วันของหมด, เส้นวันนี้, ช่วง ±30/60/90 วัน, แสดง 80 บรรทัดแรกตามการเรียง.
- ตารางราย PO×SKU (เรียงได้, กดแถวเปิดลิ้นชัก) + ตารางสรุปผู้ขาย (เลยกำหนด/ช้าสุด/หมดก่อนมา/มูลค่าค้าง — กดชื่อกรอง) · ↻ โหลดใหม่ ล้างแคช PT.data.
- ข้อจำกัด: /api/open-pos ไม่หักยอดที่ทีม "แจ้งรับแล้ว" (แสดงเป็นป้ายเท่านั้น) · มูลค่า = ค้างรับ × it.cost.
- public เท่านั้น (app.js, index.html, sw dp-v106, build 2026-11-10a) → Ctrl+F5 ไม่ต้อง restart.

## รอบ 36 (11 พ.ย. 2569) — แท็บ 📅 แผนสั่งล่วงหน้า 1 เดือน (`#/monthplan`)
เจ้าของ: "Forecast ล่วงหน้ายาว 1 เดือนว่าต้องสั่งกี่ชิ้น แล้วค่อยสั่งแซมเสริม เพื่อลดค่าขนส่ง และให้ Supplier เตรียมของให้พร้อมส่ง ลด Lead time" (แนวคิด Blanket order / Scheduled release)
- โค้ด: `monthPlan(co, N)` + `viewMonthPlan(el)` + state `MP` ใน app.js (วางก่อน "หน้า 🏬 เบิกรายสาขา") · เมนูใน index.html (ก่อน 🏭) · `VIEWS`/`PAGE_LABEL` เพิ่มแล้ว.
- ใช้ 30 วัน (เจ้าของเลือก): `it.fc_next` ถ้า `confOf` ≠ none/low และ >0 (ป้าย 🤖 AI) ไม่งั้น `r.covPeak.daily×30` (Max 3 เดือน +covBuffer%) · rate = D30/30.
- รอบส่ง: เลือก 1/2/4 รอบต่อเดือน (ตั้งต้น 2) · **ต่อผู้ขาย** รอบแรก D0 = `r.ltBase` (LT จริง) ยาวสุดของ SKU ที่ต้องสั่ง → ทุก SKU ของเจ้านั้นส่งวันเดียวกัน (ลดค่าขนส่ง) · รอบ k = D0+(k−1)×30/N · แผนครอบคลุมถึง D0+30.
- จำนวนรอบ k (สะสม) = ceil(rate×d_{k+1} + Safety − (r.available + r.po) − Σรอบก่อน) · Safety = rate×`r.safetyDays` · ปัดขึ้นตาม `it.mult` · 0<q<`it.moq` → moq.
- ⚠ ขาดก่อนรอบแรก = (พร้อมใช้+PO) < rate×D0 → ต้องสั่งแซม/เร่งแยก (ใช้แท็บ 🏭 คลังหลักใกล้หมด).
- ตาราง: สรุปผู้ขาย (มูลค่าต่อรอบ + วันส่ง, กดกรอง) + แผนราย SKU (เรียงได้, กดเปิดลิ้นชัก) · ติ๊กแล้ว "ส่งรอบ 1 เข้าคิว PR" (`confirmSendPr(el, rows, after)` จำนวน = รอบ 1 ผ่าน `PR.qty`) · Export Excel มุมบน = ไฟล์ส่งผู้ขาย.
- ไม่รวม: SKU ที่ทีมยกเว้น (ปกติ/HOLD), INACTIVE, MTO/EX ตามสวิตช์ · **ไม่เปลี่ยนสี/Status/ยอดแนะนำสั่งเดิม**.
- ข้อจำกัด/ไอเดียต่อ: D0 ใช้ LT ยาวสุดของเจ้า → SKU LT ยาวตัวเดียวดึงรอบแรกช้าทั้งเจ้า (อาจเพิ่มช่องกำหนดวันรอบแรกต่อผู้ขาย) · PO ค้างนับรวมทั้งก้อนไม่ดู ETA · ยังไม่บันทึกแผนเป็น snapshot/ไม่ติดตามว่าสั่งตามแผนแล้วเท่าไร · รอบ 2+ ยังไม่ส่งเข้าคิว PR อัตโนมัติ.
- public เท่านั้น (app.js, index.html, sw dp-v107, build 2026-11-11a) → Ctrl+F5.
- Git: Claude ไม่มี shell บนเครื่องเจ้าของ → ให้คำสั่ง logout/login (`git credential-manager github logout <user>` → `git push` จะให้ login ใหม่) และตรวจ `git rev-parse --show-toplevel` = ...\Demand_Planning ทุกครั้ง.

## รอบ 37 (13 พ.ย. 2569) — นับเฉพาะคลังหลัก + คลังหลักเป็น 0 = วิกฤตทันที (กระทบสี/Status/ยอดแนะนำสั่งทั้งระบบ)
เจ้าของ: "เลื่อนระดับวิกฤต ถ้าสินค้าไม่มีติดคลังก็เลื่อนระดับเลย ทุกอย่างต้องมีติดคลังไว้ โดย Usage ก็เลื่อนคำนวณจาก คลัง+สาขา เป็นคลังอย่างเดียว"
- **ตีความ**: "ของพร้อมใช้" ที่ใช้คำนวณ (covDays/สี/ROP/ยอดแนะนำสั่ง/การ์ดเหลือใช้/Timeline) = **คลังหลัก (EKW+TLH) อย่างเดียว** ไม่รวมสาขา/คลินิก. (ยอดใช้ `u` ยังเป็นการเบิกออกไปลูกค้าทั้งบริษัทเหมือนเดิม — ยังไม่ได้เปลี่ยนเป็น "การเบิกออกจากคลังหลัก"; ถามเจ้าของแล้ว)
- `calc.js`: `DEFAULT_SETTINGS.includeBranch` true→**false** · ใหม่ `mainZeroRed: true` → ใน evaluate `level='red'` เมื่อ `avg>0 && sohMain<=0` (ไม่ว่าสาขามีของ/มี PO ค้าง; `levelPO` ไม่แตะ จึง WAIT_PO ยังทำงานเมื่อ PO จะมาทัน).
- `src/index.js`: `ensureMainOnly(env)` (เรียกใน GET /api/settings และ /api/items) — **ย้ายค่ากลางที่บันทึกไว้ครั้งเดียว** (ธง `global.mainOnlyV1`): ตั้ง `includeBranch=false`, `mainZeroRed=true`, log `SETTINGS_MIGRATE` · หลังจากนั้นแก้เองที่หน้า ตั้งค่า ได้ (สวิตช์ "นับสต็อกสาขา" + "คลังหลักเป็น 0 = วิกฤตทันที") · ค่าราย SKU (ลิ้นชัก includeBranch) ไม่แตะ.
- **ผลที่ต้องรู้**: SKU ที่เคยเขียวเพราะนับของสาขา จะกลายเป็นส้ม/แดง/แนะนำสั่งเพิ่มทันที → จำนวนวิกฤต/ยอดแนะนำสั่งในหน้าภาพรวม/เสนอซื้อ/Auto PR จะเพิ่มขึ้น (ตั้งใจ) · ป้าย ⚖️ สาขาตุน · คลังขาด และคอลัมน์ 🏬 สาขา ในแท็บ 🏭 ช่วยดูว่าควรโอนคืนก่อนซื้อ.
- ทดสอบ node: main0+branch900 → red/PLAN/แนะนำ 821 · includeBranch=true+mainZeroRed=false → yellow/OK (ย้อนพฤติกรรมเดิมได้ด้วยสองสวิตช์นี้) · main3000 → blue/OVER.
- แก้ src/ → **ต้อง restart Start-Dashboard** + Ctrl+F5 (sw dp-v108, build 2026-11-13a). หลังเปิดครั้งแรกค่ากลางจะถูกย้ายเอง.


### รอบ 38 (13 พ.ย. 2569) — กฎ B เฉพาะกลุ่ม A + แผน 1 เดือนใช้ LT ราย SKU (ผล Backtest)
- **Backtest (SLC 982 SKU · มี.ค.–ต.ค. 2569 · ใช้ usage_daily จริง · รายงาน Backtest_Ordering_Rules_SLC_2026-11-13.xlsx)**: A=กฎเดิม · B=Max3ด.÷30×1.2 ทุก SKU · C=แผนรายเดือนใช้ LT ยาวสุดของผู้ขาย · D=B เฉพาะกลุ่ม A · F=แผนใช้ LT ราย SKU.
  ทั้งหมด: A fill฿94.04% / เคยขาด 346 SKU / สต็อก ฿73.0M / PO 7,306 บรรทัด · B 95.00% / 185 / ฿123.9M / 4,925 · C 90.20% / 240 / ฿164.7M · D 94.83% / 322 / ฿113.3M / 6,667 · F 94.81% / 211 / ฿98.6M / 12,263 บรรทัด.
  กลุ่ม A (197 SKU): เดิม 94.45% / ขาด 65 / ฿60.7M → D(=B) 95.31% / ขาด 42 / ฿99.1M. สรุป: B ได้ผลเกือบทั้งหมดที่กลุ่ม A คุ้มสุด → เลือก D; แผนรายเดือนใช้ LT ยาวสุด (C) แย่ → เปลี่ยนเป็น F.
  ข้อจำกัด: ต.ค. 69 ใช้ +60% (อาจเป็น inter-company/resync) · ไม่มีสต็อกสาขาย้อนหลัง/พยากรณ์ AI ย้อนหลัง/ไม่จำลองผู้ขายเตรียมของรอ · Lumie ไม่ได้ทดสอบ (ข้อมูลแค่ ก.ค.–ต.ค.) · F ในจำลองไม่ลดจำนวนบรรทัด PO/เที่ยวส่ง (ประโยชน์ลดค่าขนส่งยังไม่พิสูจน์).
- **calc.js**: `peakRuleA: true` (DEFAULT_SETTINGS). SKU ที่ `item.abcA` + ไม่ใช่ Min/Max + safety แบบวัน → `peakD0 = max(3 เดือนล่าสุด)/30×(1+covBuffer%)` · `rop = peakD0×(LT+safetyDaysEff)` · `orderUpTo = peakD0×(LT+reviewDays+safetyDaysEff)`; คืน `r.peakRule`. สี/สถานะ (วิกฤต/ระวัง) ยังคิดจากค่าเฉลี่ยเหมือนเดิม — กฎนี้กระทบเฉพาะ ROP/ยอดแนะนำสั่ง. ปิดได้ที่ ตั้งค่า → "กลุ่ม A ใช้ Max 3 เดือน" = ไม่ใช่.
- **app.js**: `flagAbcA(items)` (ใน loadData ก่อน recompute) — ต่อบริษัท เรียงมูลค่า = ยอดใช้ 12 เดือนล่าสุด × cost แล้วเอา 20% บนของจำนวน SKU (ตามที่ Backtest ใช้ — ไม่ใช่ Pareto 80%) · INACTIVE/มูลค่า 0 ไม่นับ.
- **แผน 📅 1 เดือน (monthPlan)**: รอบแรกของแต่ละ SKU = LT ของ SKU นั้น (d0 = c.lt; รอบ k ถึงที่ LT + k×(30/N)); วันสั่งของผู้ขายเดียวกันเป็นวันเดียวกัน (วันนี้ + i×ช่วง) ตารางสรุปผู้ขายแสดง "สั่ง dd" + LT ต่ำสุด–สูงสุด; ตาราง SKU แสดง "ถึง dd" (tooltip = วันสั่ง). `plan.dates(sup, lt)`; คืน `D0` (max) และ `D0min`.
- ทดสอบ: node evaluate (ยอด 100–300/เดือน, LT 20) abcA=false ROP 243/ยอด 373 → abcA=true ROP 314/ยอด 482 · Playwright หน้า monthplan โหลดได้ ไม่มี error (ผู้ขาย ก: LT 12–60 วัน, สั่ง 13 พ.ย. / 28 พ.ย.).
- แก้ public/ เท่านั้น (calc.js/app.js/sw.js) → Ctrl+F5 พอ ไม่ต้อง restart (sw dp-v109, build 2026-11-13b). ค่าแนะนำสั่งของ SKU กลุ่ม A จะเพิ่มขึ้น (ตั้งใจ) — เงินจมกลุ่ม A คาด +฿38M.


## รอบ 39 (13 พ.ย. 2569) — ตัวกรอง 🏷️ Class หน้าเสนอซื้อ (AI)
- เจ้าของ: Class Assembly กับ E ไม่สั่ง → เพิ่มดรอปดาวน์ **🏷️ Class** ในแถบตัวกรองหน้า `#/propose` (ติ๊กถูก = แสดง · ติ๊กออก = ซ่อน; ปุ่ม "แสดงทุก Class" / "ค่าเริ่มต้น (ซ่อน E + Assembly)"). รายการ Class นับ SKU จริงของบริษัทที่เลือก (Class เป็นตัวพิมพ์ใหญ่ · ว่าง = "(ไม่มี Class)").
- **ค่าเริ่มต้น = ซ่อน E + ASSEMBLY** (เก็บ localStorage `dp-pr-clsoff` เป็น JSON ของ Class ที่ซ่อน; เครื่องที่ยังไม่เคยตั้ง = ค่าเริ่มต้น). Class ที่ซ่อนไม่นับใน KPI/ตาราง/กล่อง "ไม่ถูกเสนอเพราะ…" (`clsOff(it)` ใน proposeRows และ prSkipped). ไม่กระทบหน้ารายการ SKU/สี/Status/ยอดแนะนำสั่งของ SKU เอง และคำนวณวิธีซื้อตาม Class (calc.js policy) ไม่เปลี่ยน.
- ฟังก์ชัน: `clsKey`, `clsOffSet`, `clsOff` (ก่อน mtoHide ใน app.js). แก้ public/ เท่านั้น → Ctrl+F5 (sw dp-v110, build 2026-11-13c).
- ทดสอบ Playwright (ข้อมูลจำลอง): ดรอปดาวน์ขึ้น "ซ่อน 2" → กด "แสดงทุก Class" ขึ้น "(ทั้งหมด)" · ไม่มี error.


## รอบ 40 (16 พ.ย. 2569) — คลังหลัก (EKW) นับของที่ถูกจอง (Reserved) ด้วย
- เจ้าของ: Ellansé S หน้า Odoo มี EKW-CNI On hand 42 (Reserved 42 → Available 0) แต่ dp แสดงคลัง 0 · ต้องเป็น 42. บอทส่ง `soh_ekw` = Available (หักจองแล้ว — รอบ 4 วันที่ 23 ก.ย.) จึงเป็น 0. (ตอบคำถาม: นับเข้าคลังหลัก · ใช้ทุก SKU)
- **src/index.js** (GET /api/items): หลัง newSkuInfo ใส่ `it.res_main` = Σ `sku_lots.reserved` ของ location ขึ้นต้น `EKW` (UPPER LIKE 'EKW%') **ไม่นับที่มี RHO** (EKW-CNI/RHO = ของรอคืน Supplier) จับคู่ด้วย code หรือ product_code=inv_id ต่อบริษัท. ต้องมีข้อมูล lot จากบอทแล้ว (ตาราง sku_lots) ไม่มีก็ไม่เปลี่ยนอะไร. ไม่นับ TLH/สาขา (ผู้ใช้ระบุ EKW เท่านั้น).
- **calc.js**: `countReservedMain: true` (DEFAULT_SETTINGS) → `sohMain = soh_ekw + soh_tlh + res_main` (คืน `r.resMain` ด้วย) → กระทบ available/position/สี/Status/ยอดแนะนำสั่ง/แท็บ 🏭 คลังหลักใกล้หมด/กฎ "คลังหลัก 0 = วิกฤต" ทั้งระบบ (ตั้งใจ — ของที่จองยังอยู่ในคลังจริง). ปิดได้ที่ ตั้งค่า → "นับของที่ถูกจองในคลังหลัก" = ไม่ใช่ (กลับไปใช้ Available).
- **app.js**: การ์ด "พร้อมใช้" แสดง "(รวมจอง 42)" ข้างตัวเลขคลัง · การ์ด "สต็อกตามที่เก็บ" ช่องคลัง (WHS) แสดง "+ จอง 42" (ตัวเลข soh_ekw เดิมยังเป็น Available) · select ตั้งค่า countReservedMain.
- ข้อจำกัด: ถ้า lot ที่จองอยู่ในคลัง EKW แต่ใบเบิกจะย้ายของออกไปเร็วๆ นี้ (เช่นส่งสาขา) ตัวเลขจะลดลงเองรอบซิงก์ถัดไป · ยอดที่ Odoo "จอง" แต่ SKU นั้นไม่มีข้อมูล lot → ยังเป็นค่าเดิม.
- ทดสอบ: node calc (soh_ekw 0 + res_main 42 → sohMain 42, ปิดสวิตช์ → 0) · API ฐานทดสอบ (EKW-CNI 42 ✔ · TLC-CNI 5 ✘ · EKW-CNI/RHO 9 ✘ → res_main 42).
- แก้ src/ → **ต้อง restart Start-Dashboard** + Ctrl+F5 (sw dp-v111, build 2026-11-16a).


## รอบ 41 (17 พ.ย. 2569) — คลังหลัก EKW ไม่นับ location ลงท้าย RHO / SHO
- เจ้าของ: Stock on hand ของ Odoo มี `EKW-CNI/RHO` และ `EKW-CNI/SHO` — location ที่ตามหลังด้วย RHO, SHO ห้ามนับเป็นคลังหลัก.
- **ฝั่ง dp** (src/index.js GET /api/items): อ่าน `sku_lots` ทุกแถว location ขึ้นต้น EKW แล้วแยกตามชื่อ segment (`/RHO`, `-SHO`, ลูกของมัน เช่น `EKW-CNI/SHO/x`): `res_main` = Σ reserved เฉพาะ location ปกติ (ไม่นับ RHO/SHO) · `exc_main` = Σ Available (qty−reserved) ของ SHO + ของ RHO **เฉพาะเมื่อ `soh_rho` ว่าง** (บอทรุ่นเก่า) — บอทรุ่นใหม่ตัด RHO ออกจาก `soh_ekw` เองเป็น `soh_rho` อยู่แล้ว (EXCLUDE_LOCATIONS_DEFAULT ["EKW-CNI/RHO"]) จึงไม่ตัดซ้ำ.
- **calc.js**: `excludeRhoSho: true` → `sohMain = max(0, soh_ekw − exc_main) + soh_tlh + res_main` · คืน `r.excMain`. ปิดที่ตั้งค่า "ไม่นับ location ลงท้าย RHO / SHO" · การ์ดพร้อมใช้ขึ้น "(ตัด SHO n)".
- **ยังไม่ได้แก้บอท** (ไม่มีสิทธิ์โฟลเดอร์บอทในรอบนี้): ถ้าอยากให้ `soh_ekw` จากบอทไม่รวม SHO ตั้งแต่ต้น ให้เพิ่ม `EKW-CNI/SHO` ใน `config.yaml → master_sync.exclude_locations` (แล้วบอทจะส่งเป็น soh_rho รวมกับ RHO) — dp จะยังตัด SHO จาก sku_lots ซ้ำอีกชั้น **ห้ามเปิดทั้งสองทางพร้อมกัน** ไม่งั้นตัดซ้ำ → ถ้าเพิ่มที่บอท ให้ปิดสวิตช์ excludeRhoSho (RHO ยังไม่ซ้ำเพราะ dp ตัด RHO เฉพาะ soh_rho ว่าง).
- ข้อจำกัด: ต้องมีข้อมูล lot ของ SKU นั้นแล้ว (sku_lots) · SKU ที่ SHO อยู่แต่ไม่มี lot sync → ยังนับตาม soh_ekw เดิม.
- ทดสอบ API ฐานทดสอบ: EKW-CNI 42 (จอง 42) · SHO 1 + SHO 3(จอง 1→2) + RHO 1 (soh_rho ว่าง) → res_main 42, exc_main 4; TLC ไม่นับ. แก้ src/ → **restart Start-Dashboard** + Ctrl+F5 (sw dp-v112, build 2026-11-17a).


## รอบ 42 (17 พ.ย. 2569) — 📝 โชว์เลข PR + วันที่เปิด สำหรับ PR ที่เปิดแล้วแต่ยังไม่มี PO ตามมา
- เจ้าของ: DPM เปิด PR ไปหลายวันแล้วแต่ผู้อนุมัติไม่กด Approve → นอกจากเลข PO ค้าง ให้โชว์เลข PR และวันที่เปิด.
- **ที่มา/ข้อจำกัด**: อ่านจาก `pr_queue` สถานะ `done` (เลข PR = `odoo_pr`, วันที่เปิด = `prDay` = updated_at ตอนบอทเปิด, ผู้เปิด = created_by) ผ่าน `PRLOG` เดิม · **dp ไม่รู้สถานะ Approve ใน Odoo** จึงถือว่า "ยังรออนุมัติ" เมื่อ SKU นั้นยังไม่มี PO ค้าง (open_po_lines) ที่ `date_order` ≥ วันเปิด PR (PR อนุมัติ→เป็น PO→โผล่ใน PO ค้าง) · นับย้อน `PRW_DAYS` = 45 วัน · PR ที่คนเปิดเองใน Odoo (ไม่ผ่าน dp) ไม่แสดง · ถ้า PO ตามมาแล้วรับครบเร็วจนหายจาก PO ค้าง PR นั้นก็หายจากรายการ (ตั้งใจ) · ถ้าอยากรู้สถานะจริง (draft/to approve) ต้องแก้บอทให้ส่ง state ของ purchase.request มา.
- **app.js**: `prAge`, `prWaiting(it, poLines)`, `prWaitHtml(it)`, `prAgeCls/prAgeSt` (ส้ม ≥3 วัน · แดง ≥7 วัน) · drawer การ์ด "พร้อมใช้ (+PO)" มีบรรทัด `.pr-wait` "📝 PR00123 · เปิด 7 พ.ย. · 9 วันแล้ว · 10 หน่วย · รอ Approve/ออก PO" (แสดงแม้ PO = 0; อัปเดตตอนโหลด PO ของ drawer เสร็จ) · แท็บ **🚚 Tracking PO** การ์ดใหม่ "📝 PR ที่เปิดแล้ว แต่ยังไม่มี PO ตามมา" (ตาราง `#prwTbl`: เลข PR · SKU · ผู้ขาย · จำนวน · เปิดเมื่อ · รอมา · โดย · สถานะสต็อก · ของหมด · เรียงรอนานสุดก่อน · กดแถว = เปิด SKU · Excel มุมบนเก็บให้เพราะ exportPageXlsx เก็บทุกตาราง) · `loadPoTrack` โหลด PRLOG ด้วย.
- ทดสอบ Playwright (ข้อมูลจำลอง pr_queue done 3 แถว): ตารางขึ้น 9/4/1 วัน เรียงถูก · drawer ขึ้นบรรทัด PR · ไม่มี error. แก้ public/ เท่านั้น → Ctrl+F5 (sw dp-v113, build 2026-11-17b).


## รอบ 43 (17 พ.ย. 2569) — 🗓️ ตัวกรองช่วง "พอใช้อีก (วัน)" หน้าเสนอซื้อ (AI)
- เจ้าของ: ขอ Filter วันที่ได้ เช่น 0–30, 31–60+ → ตีความว่าเป็นจำนวนวันที่ของเหลือพอใช้ (คอลัมน์ "พอใช้อีก" = `r.covDays` ของโมเดล AI `aiEval`) — **ถ้าหมายถึงวันอื่น (เช่น วันที่ของหมด/วันที่เปิด PR) ต้องปรับ**.
- ดรอปดาวน์ `#prCov` ในแถบตัวกรองหน้า `#/propose`: พอใช้ทุกช่วง · 0–30 · 31–60 · 61–90 · 91 ขึ้นไป · 31 ขึ้นไป · กำหนดเอง… (ขึ้นช่อง จาก–ถึง `#prCovMin/#prCovMax` เว้นว่าง = ไม่จำกัด). state `PR.covMin/covMax/_cust` (ในหน่วยความจำ ไม่เก็บ localStorage). `prCovOk(r)` กรองใน proposeRows + เหตุผลใน "ไม่ถูกเสนอเพราะ…" (ออกนอกช่วง) · SKU ที่ไม่มีการใช้ (covDays = null) ไม่อยู่ในช่วงใดๆ เมื่อเลือกช่วง.
- ไม่กระทบตัวเลข/สี/ยอดแนะนำสั่ง · ทดสอบ Playwright (ข้อมูลจำลองไม่มี forecast เลยไม่มีแถว — ทดสอบได้แค่ UI: เลือกช่วง/กำหนดเองขึ้นช่อง/ไม่มี error; ตัวกรองเป็นเงื่อนไขเปรียบเทียบตรงๆ). public/ เท่านั้น → Ctrl+F5 (sw dp-v114, build 2026-11-17c).


## รอบ 44 (17 พ.ย. 2569) — 📝 การ์ด PR ในหน้า SKU + 🅿️ Lumie วิกฤต/ระวัง เข้าเสนอซื้อ (AI) แม้ไม่มีค่าพยากรณ์
- **การ์ด PR (drawer)**: `#drPr` ก่อนการ์ด PO (`#drPos`) — `prCardHtml(it)`/`renderPrCard(it)`: Log จาก `PRLOG` (pr_queue ไม่นับที่ยกเลิก) ตาราง เลข PR · เปิดเมื่อ · จำนวน · สถานะ · โดย (10 รายการล่าสุด) + ป้ายเตือน "⚠ มี PR เปิดไว้แล้ว n ใบ — ตรวจก่อนเปิดซ้ำ" (queued/sent หรือ done ภายใน `PRW_DAYS`=45 วัน) · done ที่ยังไม่มี PO ตามมา = "รอ Approve/ออก PO · n วันแล้ว" (ใช้ `prWaiting` + PO_REFS) · โหลด PRLOG เองถ้าเก่าเกิน 60 วินาที · ไม่ได้ครอบคลุม PR ที่คนเปิดเองใน Odoo (ข้อความบนการ์ดบอกให้เช็คใน Odoo).
- **Lumie ในเสนอซื้อ (AI)**: ปัญหา = Lumie ประวัติ <6 เดือน (confOf = low) หรือไม่มีค่าพยากรณ์ (none) จึงถูกตัดทั้งหมด. ตอนนี้ `prDataPoor(co)` = `S.monthsBy[co].length < 6` หรือ (มีโมเดลบริษัทอื่นแต่บริษัทนี้ไม่มี `fcMeta`) → ถ้า SKU เป็น none/low และ **สถานะตามกฎเดิม (S.rows) เป็น วิกฤต/ระวัง** ⇒ เข้าลิสต์ทันที ไม่ผูกตัวกรองความมั่นใจ · ใช้ r = ผลกฎเดิม (`prRowOf`) ไม่ใช่ aiEval · `cf = {k:'rule'}` ป้าย "ตามกฎเดิม (ไม่มี AI)" (`CONF_LBL.rule`) · แถวมี `fallback:true` · กล่อง callout ส้ม "n รายการเสนอตามกฎเดิม" · ตัวกรองอื่น (ระดับ/พอใช้อีก/Class/Auto PO/ค้นหา/EX/ซิลิโคน/ทีมใส่หมายเหตุ) ยังใช้ตามปกติ · SKU เหลือง/เขียว ของบริษัทเหล่านี้ยังไม่เสนอ (ตามที่ขอ: วิกฤต+ระวังเท่านั้น).
- ข้อควรระวัง: ยอดใช้ของ Lumie Spike → ยอดแนะนำตามกฎเดิมอาจต่ำ/สูงเกิน (เจ้าของรับทราบ) · เมื่อ Lumie มีข้อมูล ≥6 เดือน + ML ส่งค่าพยากรณ์ → กลับไปใช้ AI เองอัตโนมัติ (เงื่อนไข prDataPoor เลิกเป็นจริง).
- ทดสอบ Playwright (ข้อมูลจำลอง บังคับ monthsBy 4 เดือน): callout ขึ้น 6 รายการ ป้าย "ตามกฎเดิม" · การ์ด PR ใน drawer ขึ้น PR00124 "รอ Approve/ออก PO · 5 วันแล้ว" + ป้ายเตือน · ไม่มี error. public/ เท่านั้น → Ctrl+F5 (sw dp-v115, build 2026-11-17d).


## รอบ 45 (18 พ.ย. 2569) — หน้า SKU: ซ่อนตั้งค่าขั้นสูง · กราฟรายสัปดาห์/รายวันเต็มจอ + Trend + Forecast 15 วัน/2 เดือน + ความแม่น · 🔀 กราฟ Product Move (stock.move จริง)
- **ตัด/ซ่อนการ์ด** (ตอบคำถาม: ซ่อนในปุ่มพับ): "🏷️ ข้อมูลหลักของ SKU" (masterCard) + "ปรับค่าเฉพาะ SKU นี้" (#drForm + What-if + ปุ่มบันทึก/รีเซ็ต) ย้ายเข้า `<details id="drAdv">` "⚙️ ตั้งค่าขั้นสูง" (ปิดไว้ตั้งต้น · ยังแก้ Class/เพดานคลัง/INACTIVE/Status ตั้งเอง/Min-Max ได้) · การ์ด "💬 ความคิดเห็น / เหตุผลพิเศษ" ซ่อน (`display:none` — คง DOM ไว้เพราะ textarea note อยู่ใน #drForm และโค้ดผูกปุ่มอยู่; ใช้หมายเหตุทีมแทน).
- **การ์ด 📆 รายสัปดาห์·รายวัน (#drDaily)** ย้ายออกจากคอลัมน์ไปเต็มความกว้าง (ก่อน `.dgrid`) · สูง 230px · DY_MAXW 40 / DY_MAXD 50 (เห็นครบไม่ต้องเลื่อน).
- **Trend + Forecast** (เฉพาะมุมมอง "ทั้งหมด" — เจาะเดือน/สัปดาห์แล้วไม่แสดง): `dyRate(it,r)` อัตราต่อวัน = ค่าพยากรณ์ AI ของเดือนนั้น ÷ วันในเดือน (≤ fc_month → fc_next · เดือนถัดไป → fc_next2 · ไกลกว่านั้นต่อด้วย fc_next2/fc_next) · ไม่มีค่าพยากรณ์ → AVG/วัน (r.avg÷30) ระบุบนกราฟ · รายวัน +15 วัน (◇ = วันอนาคต) · รายสัปดาห์ +2 เดือน (61 วัน · สัปดาห์ปัจจุบัน = ใช้จริงถึงวันนี้ + พยากรณ์วันที่เหลือ) · Trend = เฉลี่ยเคลื่อนที่ 7 วัน / 4 สัปดาห์ (เส้นทึบ #155f70) · Forecast = เส้นประม่วง #8e5cd9 + พื้นจาง · กดสัปดาห์อนาคตไม่เจาะลง · แถบสถิติบอกยอดพยากรณ์ 15 วัน/2 เดือน.
- **ความแม่น** (`dyAccFill` → `#dyAcc`): 1 − |จริง − พยากรณ์| ÷ จริง · **15 วัน** = เดือนนี้วันที่ 1 ถึงข้อมูลล่าสุด เทียบ พยากรณ์เดือนนี้ (fc_history ของเดือนนี้ หรือ fc_next ถ้า fc_month = เดือนนี้) × วันที่ผ่าน ÷ วันในเดือน (ผ่าน <7 วัน = เตือนเชื่อได้น้อย) · **2 เดือน** = เดือนที่ปิดแล้วล่าสุด ≤2 เดือนที่มีใน fc_history (GET /api/fc-history ต่อบริษัท cache `FCH`) เทียบยอดรายเดือนจริง + ผลทดสอบย้อนหลังของ SKU (`btSkuAcc` จาก backtest_detail) · สี เขียว ≥80% ส้ม ≥60% แดง <60%. ข้อจำกัด: ไม่ใช่โมเดลรายวันจริง (กระจายรายเดือนเท่าๆ กันทุกวัน) · fc_history เริ่มเก็บ ต.ค. 2569 → เดือนเทียบยังน้อย.
- **🔀 Product Move (#drMoves, เต็มความกว้าง)** — ตอบคำถาม: ต้องเป็น stock.move จริงจาก Odoo → แก้บอทด้วย:
  - **บอท** `odoo/master_sync.py`: `is_main_loc` (ขึ้นต้น EKW ไม่มี segment RHO/SHO) · `move_kind` · `fetch_moves(rpc, companies, days=120, prefix='EKW')` อ่าน stock.move.line done ที่ต้นทางหรือปลายทาง complete_name =ilike 'EKW%' แบ่งเดือน keyset · usage ของอีกฝั่ง (stock.location) → kind in_po/in_tr/in_adj/out_use/out_tr/out_ret/out_adj · ข้ามย้ายภายในคลังหลัก · วันที่เวลาไทย · `push_moves` → POST /api/import/moves (ก้อนแรก replace). `ui/server.py`: ขั้นใหม่หลังยอดเบิกรายวัน (config `master_sync.moves.enabled/days/prefix`, ค่าตั้งต้น true/120/EKW) · ล้มเหลวไม่กระทบขั้นอื่น.
  - **dp** src/index.js: ตาราง `sku_moves (company, code, inv_id, d, kind, qty)` + `sku_moves_meta` · `POST /api/import/moves` (requirePlanner · replace ลบ d ≥ from) · `GET /api/items/:co/:whs/:code/moves?inv=` → {has, from, asof, rows:[[d,kind,qty]]}.
  - **app.js** `renderMoves(it)`: กราฟแท่งซ้อนบน(เข้า)/ล่าง(ออก) รายสัปดาห์ (ค่าตั้งต้น) / รายวัน + ตารางรวมต่อประเภท + สรุป เข้า/ออก/สุทธิ · ยังไม่มีข้อมูล = บอกให้อัปเดตบอท + RUN.bat ส่งขึ้น dp.
- ทดสอบ: Playwright ฐานจำลอง (usage_daily + sku_moves 120 วัน + fc_history ต.ค./พ.ย.) → กราฟเต็มจอ 1,508px · Forecast/Trend ขึ้น · ความแม่น 15 วัน 93% / 2 เดือน 90% · กราฟ Move + ตาราง · ⚙️ ปิดไว้ · การ์ดความคิดเห็นซ่อน · ไม่มี JS error · บอท: py_compile + ทดสอบ is_main_loc/move_kind (ยังไม่ได้รันกับ Odoo จริง — ต้องดู log [dp/moves] รอบแรก).
- แก้ src/ → **restart Start-Dashboard** + Ctrl+F5 (sw dp-v116, build 2026-11-18a) · บอท: ปิด/เปิด RUN.bat ใหม่ แล้วกด 🔄 ส่งขึ้น dp.


## รอบ 46 (18 พ.ย. 2569) — แก้กราฟใน drawer หาย + เสนอซื้อ (AI): วิกฤต หรือ สัดส่วน < 0.7 เข้าตามกฎเดิม (ทุกบริษัท)
- **บั๊กกราฟหาย** (เจ้าของ: กราฟเข้า-ออก/รายสัปดาห์/รายวัน ชอบหาย เหลือแต่กรอบ): สาเหตุ = `destroyCharts()` ใน `render()` (เปลี่ยนหน้า/โหลดข้อมูลใหม่/วาดหน้าหลักใหม่) ทำลาย **ทุก** กราฟใน `S.charts` รวมของ drawer ที่ยังเปิดค้าง (dr, proj, dw, dd, mv). แก้: ข้ามกราฟที่ canvas อยู่ใน `#drawer` ขณะ drawer เปิด · ปิด drawer → destroy dr/proj/mv/dw/dd เอง. ทดสอบ Playwright: เปิด drawer → เปลี่ยน hash ไป #/propose → ก่อนแก้ drWk/drDay/drMv/drChart = GONE ทั้งหมด · หลังแก้ = ok ทั้งหมด.
- **เสนอซื้อ (AI)**: รอบ 44 ผูก fallback กับ `prDataPoor` (monthsBy <6 เดือน) แต่ Lumie มี monthsBy 12 เดือน + ค่าพยากรณ์ครบ 186 SKU (ทุกตัว confOf = low เพราะใช้จริง <6 เดือน) → ไม่เข้าเงื่อนไข ลิสต์ว่าง. กติกาใหม่ (ตอบคำถาม: ทุกบริษัท เฉพาะ SKU ที่ AI ไม่เสนอ): `aiOut` = ไม่มีค่าพยากรณ์ หรือ ความมั่นใจไม่ผ่านตัวกรอง `#prConf` → ถ้าตามกฎเดิม (S.rows) **วิกฤต** หรือ **`r.ratio` (คงเหลือ ÷ เกณฑ์) < `PR_RULE_RATIO` = 0.7** ⇒ เข้าลิสต์ด้วย r ตามกฎเดิม · `cf.k='rule'` ป้าย "ตามกฎเดิม" + tooltip เหตุผล (ไม่มีค่าพยากรณ์/ความมั่นใจ…, สัดส่วน) · SKU ที่ AI ผ่านตัวกรองแล้วแต่ AI บอกไม่ต้องสั่ง (suggestQty 0) **ไม่ถูกดึงเข้า** (เคารพ AI) · ระวัง (ส้ม) ที่สัดส่วน ≥ 0.7 ไม่เข้า (เดิมรอบ 44 เข้า) · `prDataPoor` ยังอยู่แต่ไม่ได้ใช้แล้ว · Claire/InterLab (ไม่มีค่าพยากรณ์เลย) ก็จะขึ้นด้วยถ้าวิกฤต/สัดส่วนต่ำ.
- public/ เท่านั้น → Ctrl+F5 (sw dp-v117, build 2026-11-18b).


## รอบ 47 (18 พ.ย. 2569) — 🔎 แท็บค้นหา PR/PO + Timeline (สดจาก Odoo ผ่านบอท) · ตัวเลขบนกราฟ Product Move · กราฟรายเดือนเต็มจอ
- **Product Move data label**: plugin `mvLbl` เขียนตัวเลขทุกส่วนของแท่ง (สูง ≥13px = ตัวขาวกลางแท่ง · ไม่งั้นวางเหนือ/ใต้) ไม่โชว์ 0 · ซ่อนชุดที่ปิดใน legend · แกน Y `precision: 0` + grace 10% (เดิมเลข 1,1,1,0 ซ้ำเมื่อยอดน้อย).
- **การ์ด "การใช้รายเดือน"** ย้ายออกจากคอลัมน์ซ้ายไปเต็มความกว้าง (บนสุด ก่อน 📆 รายสัปดาห์·รายวัน และ 🔀 Product Move).
- **แท็บใหม่ `#/doctrace` "🔎 ค้นหา PR/PO"** (เมนูงานประจำวัน ต่อจาก Tracking PO · `viewDocTrace`, state `DT`, ค้นล่าสุด localStorage `dp-dt-recent`):
  - พิมพ์เลข PR/PO (บางส่วนได้) → `GET /api/doc-trace?q=&pick=` (src/index.js) **proxy** ไปบอท `{DP_BOT_URL}/api/doc_trace` (ค่าตั้งต้น `http://127.0.0.1:8765` · timeout 90 วิ · บอทไม่ตอบ = 502 + ข้อความไทย "เปิด RUN.bat และ login Odoo ก่อน"). dp ไม่เก็บอะไรลงฐาน.
  - เจอหลายใบ → ปุ่มให้เลือก (`pick = model:id`) · ลิงก์ `#/doctrace?q=…` จากเลข PO ในตาราง Tracking PO, เลข PR ในการ์ด "PR ที่เปิดแล้วแต่ยังไม่มี PO" และการ์ด PR ในหน้า SKU.
  - แสดง: KPI เริ่ม / จบ (รับของครบ) / รวมกี่วัน (ยังไม่จบ = นับถึงตอนนี้) · **กล่องแดง "ตอนนี้ติดที่…"** (เอกสาร+สถานะ+ค้างกี่วัน+เหตุการณ์ล่าสุดโดยใคร+**รอใคร** จาก mail.activity) · แถบสัดส่วนเวลาแต่ละขั้น (PR สร้าง→อนุมัติครบ · อนุมัติ→เปิด PO · เปิด PO→ยืนยัน · ยืนยัน→รับของครั้งแรก · รับครั้งแรก→รับครบ; ขั้นที่ค้าง = ลายทาง "n+") · การ์ดเอกสาร PR/PO/ใบรับ/บิล · ตารางทุกเหตุการณ์ (วันเวลาไทย · เอกสาร · เหตุการณ์ เช่น "Dept → Approved" · **โดย** · ห่างจากก่อนหน้า · แถวแดง = ช่วงรอนานสุด).
- **บอท** `odoo/doc_trace.py` (ใหม่, read-only): `search(q)` purchase.request/purchase.order name ilike (≤15) · `trace(rpc, q, cfg, pick)` → PR↔PO ด้วย `pr_po.pick_link_field` · stock.picking (purchase_id หรือ origin) · account.move in_invoice (invoice_origin; ไม่มีสิทธิ์ = ข้าม) · ประวัติ state ทุกเอกสารจาก mail.tracking.value (field_id/field .name = state) + mail.message.author_id = คนกด · mail.activity = รอใคร · milestones/steps/stuck/total_days. `ui/server.py`: `GET /api/doc_trace?q=&pick=` (ใต้ lock). ทดสอบกับ rpc จำลอง (PR→Approved โดย Boss → PO → ใบรับค้าง รอ Store K) ผ่าน.
- ข้อจำกัด: ผู้กดได้เฉพาะขั้นที่ Odoo บันทึก tracking ของ state (ถ้าโมดูล PR อนุมัติด้วยปุ่มที่ไม่เปลี่ยน state จะไม่เห็นชื่อ) · "รอใคร" มาจาก Activity เท่านั้น · ยังไม่ได้รันกับ Odoo จริง (ดูผลจริงรอบแรก).
- Playwright (บอทจำลอง): ค้น "2611" → ให้เลือก 2 ใบ → Timeline ครบ ไม่มี error · กราฟรายเดือนเต็ม 1,410px · data label ขึ้น. แก้ src/ → **restart Start-Dashboard** + Ctrl+F5 (sw dp-v118, build 2026-11-18c) · บอท: ปิด/เปิด RUN.bat ใหม่.


## รอบ 48 (18 พ.ย. 2569) — 📊 ตัวกรอง "ใช้เฉลี่ย/เดือน" หน้าเสนอซื้อ (AI)
- เจ้าของ: ขอ Filter Usage Average ช่วง 0–10, 20–30, 30+ "เสนอแนะหน่อย" → ดรอปดาวน์ `#prAvg` ข้างตัวกรองพอใช้อีก: ใช้เฉลี่ยทุกช่วง · < 1 /ด. (แทบไม่ใช้) · 0–10 · 10–20 · 20–30 · 30+ · 30–100 · 100+ (ตัวหลัก) · กำหนดเอง… (ช่อง จาก–ถึง `#prAvgMin/#prAvgMax` · ถึงว่าง = ไม่จำกัด).
- ช่วงแบบ **ต่ำสุด ≤ AVG < สูงสุด** (เช่น 10 อยู่ช่วง 10–20 ไม่ใช่ 0–10 · ไม่ทับกัน) ใช้ `r.avg` ของแถว (AI row = aiEval, ตามกฎเดิม = S.rows · AVG มาจากประวัติเหมือนกันทั้งคู่) · state `PR.avgMin/avgMax/_acust` (ในหน่วยความจำ) · `prAvgOk(r)` ใน proposeRows + เหตุผลใน "ไม่ถูกเสนอเพราะ…".
- Playwright (ข้อมูลจำลอง): ทั้งหมด 6 → 0–10 = 0 · 30+ = 6 · 100+ = 4 · กำหนดเองขึ้นช่อง · ไม่มี error. public/ เท่านั้น → Ctrl+F5 (sw dp-v119, build 2026-11-18d).


## รอบ 49 (18 พ.ย. 2569) — ⏸️ ตัวกรอง "ไม่มียอดใช้มาแล้ว (วัน)" หน้าเสนอซื้อ (AI)
- เจ้าของ (ภาพกราฟรายวันที่ยอดใช้ห่างๆ): ขอ Filter ตัวที่ไม่มียอดใช้ย้อนหลัง 0–10 วัน, 10–20 วัน, 20 วัน+.
- **src/index.js** GET /api/items: `it.last_use` = MAX(d) ของ usage_daily ที่ qty > 0 (จับ code หรือ inv_id ต่อบริษัท) · `it.daily_asof` = วันล่าสุดที่บอทส่งรายวันของบริษัทนั้น (ไม่มี = บริษัทยังไม่มีข้อมูลรายวัน).
- **app.js** `idleDays(it)` = daily_asof − last_use (วัน · null = ไม่เคยมียอดใน 24 เดือนที่บอทเก็บ · undefined = ไม่มีข้อมูลรายวัน) · ดรอปดาวน์ `#prIdle`: ทุกช่วง · ใช้ล่าสุดภายใน 10 วัน (0–10) · ไม่มียอด 10–20 วัน · 20+ · 30+ · 60+ · 90+ · ไม่เคยมียอด (24 เดือน) · ช่วง ต่ำสุด ≤ วัน < สูงสุด · `prIdleOk(it)` ใน proposeRows + เหตุผลใน "ไม่ถูกเสนอเพราะ…" · state `PR.idle` (ไม่จำ).
- ใช้คู่กับตัวกรอง 📊 ใช้เฉลี่ย/เดือน + 🗓️ พอใช้อีก ได้ · ไม่กระทบตัวเลข/สูตร.
- Playwright (ข้อมูลจำลอง: A1 ใช้ล่าสุด = วันข้อมูลล่าสุด, ตัวอื่นไม่มีรายวัน): 0–10 = 1 · ไม่เคยมียอด = 5 · ไม่มี error. แก้ src/ → **restart Start-Dashboard** + Ctrl+F5 (sw dp-v120, build 2026-11-18e).


## รอบ 50 (18 พ.ย. 2569) — Product Move: รายวัน 15 วัน · รายสัปดาห์ 7 สัปดาห์
- เจ้าของ: กราฟรายวันยาว 120 วันแท่งเล็กอ่านไม่ออก → รายวัน = 15 วันล่าสุด (asof−14 ถึง asof) · รายสัปดาห์ = 7 สัปดาห์ (จันทร์ของสัปดาห์ asof ย้อน 6 สัปดาห์ รวมสัปดาห์ปัจจุบัน) · ปุ่ม "รายสัปดาห์ (7 WK)" / "รายวัน (15 วัน)" · ยอดเข้า/ออก/สุทธิ + ตารางรวม = เฉพาะช่วงที่แสดง · ป้ายแกน X ไม่หมุน/ไม่ข้าม. บอทยังส่ง 120 วันเหมือนเดิม (ขยายช่วงโชว์ได้ภายหลังโดยไม่ต้องแก้บอท).
- Playwright: labels 7 / 15 · ตัวเลขบนแท่งขึ้น · ไม่มี error. public/ เท่านั้น → Ctrl+F5 (sw dp-v121, build 2026-11-18f).


## รอบ 51 (18 พ.ย. 2569) — หน้า 🔎 ค้นหา PR/PO: ตัดเหลือ 3 ส่วน + เส้น Timeline PR → รับของ
- เจ้าของ (ใช้กับ Odoo จริงแล้ว PR2611-0182): "เอาแค่นี้พอ" (การ์ด ⏱️ แต่ละขั้นใช้กี่วัน + ตาราง 🗓️ Timeline ทุกเหตุการณ์) "และเพิ่มเส้น Timeline ตั้งแต่เปิด PR ไปยันรับของเข้า ใช้เวลาทั้งสิ้นกี่วัน และตอนนี้อยู่ State ไหน".
- ตัด: แถว KPI 4 ช่อง · กล่องแดง "ตอนนี้ติดที่…" · การ์ด 📄 เอกสารในสายนี้ (ข้อมูลรอ/สถานะย้ายเข้าเส้นใหม่).
- เพิ่ม `dtLine(d)` การ์ด "🧭 เปิด PR → รับของเข้า" บนสุด: 6 จุด (เปิด PR · อนุมัติ PR ครบ · เปิด PO · ยืนยัน PO · รับของครั้งแรก · รับของครบ) จาก `d.milestones` · ผ่านแล้ว = จุดเขียว ✓ + วันเวลา + ผู้กด · จุดแรกที่ยังไม่ถึง = วงแดง "กำลังรอ" + รอใคร (activity) · เส้นเชื่อมมีจำนวนวันระหว่างจุด · หัวการ์ด "รวม n วัน" (ยังไม่จบ = นับถึงตอนนี้) · "ตอนนี้: <ขั้น> · <เอกสาร> สถานะ <state> · ค้างมา n วัน" หรือ "จบแล้ว — รับของครบ".
- Playwright (บอทจำลอง): เส้นขึ้นครบ 4 จุดเขียว + จุดรับของแดง "รอ Store K" · รวม 17.3 วัน · ไม่มี error. public/ เท่านั้น → Ctrl+F5 (sw dp-v122, build 2026-11-18g).


## รอบ 52 (18 พ.ย. 2569) — Note ตอนเปิด PR → แท็บ Notes ของใบ PR ใน Odoo
- เจ้าของ: "ตอนเปิด PR ขอให้พิมพ์ในช่อง Note ได้ (จัดซื้อต้องคอยกำกับ)" · ตอบคำถาม: พิมพ์แล้วไม่ขึ้นแท็บ Notes ใน Odoo (PR2611-0182 ข้อความ "แบ่งส่ง 2 Lot…" พิมพ์เองใน Odoo).
- สาเหตุ: บอท `pr_create.build_vals` เขียน Note ลงฟิลด์ `description` อย่างเดียว — ถ้าแท็บ Notes ของโมดูล PR เป็นฟิลด์อื่น (หรือไม่มี description) ข้อความหายเงียบ.
- **บอท** `odoo/pr_create.py`: `find_note_field(rpc, pr_fields, forced)` หา "ฟิลด์ของแท็บ Notes" จากระบบจริง: config `pr_create.note_field` → arch ฟอร์ม (`<page>` ที่ string มี note/หมายเหตุ/remark → `<field>` แรกที่เป็น text/html/char เขียนได้) → ชื่อที่พบบ่อย (description, note, notes, remark …) · จำผลต่อ process · `_note_val` แปลงขึ้นบรรทัดเป็น `<p>` ถ้าเป็น html. `create_pr` ใส่ `desc["note_field"]` · ถ้าฟิลด์ Notes ≠ description → Notes = **เฉพาะข้อความที่คนพิมพ์ (+ Target date)** สูงสุด 2,000 ตัว · description = เหตุผลระบบเหมือนเดิม · ถ้าเป็น description ตัวเดียว = เหมือนเดิม. ผลลัพธ์บอกด้วยว่าลงช่องไหน (`Note: … → ช่อง x (แท็บ “Notes” ในฟอร์ม)`). `ui/server.py` `/api/pr_fields` คืน `note_field` ด้วย (เปิดดูได้ที่ http://127.0.0.1:8765/api/pr_fields).
- **dp**: ช่อง Note ในกล่องเปิด PR สูง 5 บรรทัด · ข้อความบอก "ไปอยู่แท็บ Notes ของใบ PR ใน Odoo · พิมพ์หลายบรรทัดได้" · ยาวได้ 1,500 ตัว (app.js readPrDetail + src/index.js prqTxt pr_note 1500).
- ทดสอบ: unit `find_note_field` (arch มี page "Notes" → x_notes html ✔ · config ผิดชื่อ → แจ้งเหตุผล) · `_note_val` html หลายบรรทัด ✔ · ยังไม่ได้เปิด PR จริง — รอบแรกให้ดูผลในแท็บ 🛒 PR รอเปิด ของบอท ว่าบอกช่องอะไร.
- แก้ src/ → **restart Start-Dashboard** + Ctrl+F5 (sw dp-v123, build 2026-11-18h) · บอท: ปิด/เปิด RUN.bat ใหม่.


## รอบ 53 (18 พ.ย. 2569) — 📦 แท็บ "สินค้านี้สั่งไปหรือยัง" (ค้นชื่อสินค้า → PR / PO / ของเข้าล่าสุด)
- เจ้าของ: "Search ชื่อ Product แล้วรู้เลยว่ามีเปิด PR ไปไหม หรือไม่มีเลย เป็น PO ยัง — เช่น Nabota 200 U แล้วรู้ว่า Lot ล่าสุดเข้ามาครบแล้ว จะสั่งใหม่ก็เปิดเพิ่ม".
- **แท็บ `#/prodtrace`** (เมนูงานประจำวัน ต่อจาก ค้นหา PR/PO · `viewProdTrace`, state `PT2`): ช่องค้น (datalist = ชื่อสินค้าใน dp) + ย้อนหลัง 90/180/365/730 วัน · เจอหลายตัว = ให้เลือก · ผล:
  - **กล่องสรุป (verdict)** สีตามสถานะ: 🚚 มี PO ค้างรับ (ยังไม่ต้องเปิดใหม่ ตามเร่งผู้ขาย) · ⏳ PO รอยืนยัน · 📝 มี PR ค้าง (รออนุมัติ / อนุมัติแล้วยังไม่เปิด PO) · ✅ ไม่มีค้าง — ของเข้าล่าสุดวันไหน จำนวน Lot → เปิด PR ได้ · ⚪ ไม่มีความเคลื่อนไหวในช่วงนี้. ลำดับความสำคัญ PO ค้างรับ > PO รอยืนยัน > PR ค้าง > เคลียร์.
  - ปุ่ม **"📋 เปิดหน้า SKU (เปิด PR ได้)"** เมื่อจับคู่กับ SKU ใน dp ได้ (inv_id = default_code / code = ref_old_id) + สถานะ/พร้อมใช้/PO ค้างของ dp.
  - ตาราง PR (เลข PR → ลิงก์หน้า ค้นหา PR/PO · เปิดเมื่อ · โดย · จำนวน · สถานะ · ผล "มี PO แล้ว (PO…)/รออนุมัติ/อนุมัติแล้ว—ยังไม่เปิด PO") · ตาราง PO (สั่ง/รับแล้ว/ค้างรับ/นัดส่ง/ผล) · ตารางของเข้าคลัง (วันที่รับ · จำนวน · Lot · ใบรับ · จาก PO · ล่าสุดติดป้าย).
- **dp** src/index.js `GET /api/prod-trace?q=&pick=&days=` proxy ไปบอท `/api/product_trace` (เหมือน /api/doc-trace · DP_BOT_URL · timeout 90 วิ · ข้อความไทยเมื่อบอทไม่ตอบ).
- **บอท** `odoo/doc_trace.py`: `product_search(q)` (name ilike ทุกคำ AND / default_code / ref_old_id) · `product_trace(rpc, q, cfg, pick, days)` → product.request.line (หา many2one ไป purchase.request จาก fields_get · จำนวน amount_required/…) + หัว PR · purchase.order.line (product_qty, qty_received) + หัว PO + PR↔PO (pick_link_field) · stock.move ขาเข้า done (picking_code/picking_type_id.code = incoming) + stock.move.line lot · verdict. `ui/server.py` `GET /api/product_trace`.
- ทดสอบ: rpc จำลอง (PR อนุมัติ→PO รับครบ + PR ใหม่รออนุมัติ → "มี PR ค้าง"; ยกเลิก PR ใหม่ → "✅ ไม่มีค้าง ของเข้าล่าสุด … Lot LOT-A1") · Playwright หน้าแท็บ + ปุ่มเปิด SKU ทำงาน · ยังไม่ได้รันกับ Odoo จริง.
- แก้ src/ → **restart Start-Dashboard** + Ctrl+F5 (sw dp-v124, build 2026-11-18i) · บอท: ปิด/เปิด RUN.bat ใหม่.


## รอบ 54 (19 พ.ย. 2569) — แก้ "เหลือใช้ (เผื่อช่วงใช้หนัก)" นานกว่าค่าเฉลี่ย (SKU ใหม่)
- เจ้าของ: SKU ใหม่ AVG 23,485.7/ด. (782.86/วัน · คิดจากยอดรายวันจริง 35 วัน) พร้อมใช้ 8,000 → ควรเหลือ ~10 วัน แต่การ์ดขึ้น 26 วัน.
- สาเหตุ: `covPeak` ใช้ **Max รายเดือนของเดือนที่ปิดแล้ว 3 เดือน** (7,750/ด. = 258/วัน ×1.2 = 310/วัน → 8,000 ÷ 310 = 26) · SKU ใหม่เริ่มขายกลางเดือน เดือนปิดยอดจึงต่ำกว่า AVG ที่คิดจากวันจริงมาก → "เผื่อช่วงใช้หนัก" กลับยาวกว่า "ตามค่าเฉลี่ย" (ผิดหลัก). สถานะ/สี (covDays 10 วัน) ถูกอยู่แล้ว.
- แก้ calc.js: อัตราฐาน = **max(Max 3 เดือน ÷ 30, AVG ÷ 30)** แล้ว ×(1+covBuffer%) → เผื่อช่วงใช้หนัก ≤ ตามค่าเฉลี่ยเสมอ · `covPeak` เพิ่ม `base`, `src` ('avg'|'max3'). ตัวอย่างนี้: 782.86 ×1.2 = 939/วัน → 8,000 ÷ 939 = **8.5 ≈ 9 วัน** (ไม่บวก buffer = 10.2 วัน = เท่ากับที่เจ้าของคิด). กฎ B กลุ่ม A (`peakD0`) ใช้ max เดียวกัน.
- กระทบทุกที่ที่ใช้ `r.covPeak.daily`: การ์ดเหลือใช้ · 🗓️ Timeline เปิด PO · 🏭 คลังหลักใกล้หมด · 📅 แผน 1 เดือน (กรณีไม่มี AI) · Tracking PO (วันของหมด) · กฎ B — เฉพาะ SKU ที่ AVG > Max 3 เดือน (ส่วนใหญ่คือ SKU ใหม่/เพิ่งโต) ตัวเลขจะสั้นลง (ตั้งใจ).
- app.js การ์ดแสดงที่มา: "ใช้ AVG 782.86/วัน (สูงกว่าเดือนสูงสุด 3 เดือน 7,750/ด.) +20% = 939.43/วัน · 8,000 ÷ 939.43 = 9 วัน" หรือ "ใช้สูงสุด …/เดือน (3 เดือนล่าสุด) +20% = …".
- ทดสอบ node: SKU ใหม่ (new_tot 27,400 / 35 วัน · เดือนปิด 7,750 · ของ 8,000) → AVG 23,485.7 · covDays 10 · covPeak 9 (src avg) · SKU ปกติ (Max 200 > AVG 108) → src max3 เหมือนเดิม. public/ เท่านั้น → Ctrl+F5 (sw dp-v125, build 2026-11-19a).


## รอบ 55 (19 พ.ย. 2569) — ค้นหา PR/PO + สินค้า: "ติดต่อบอทไม่ได้" ทั้งที่บอทเปิดอยู่
- เจ้าของ: บางครั้งหน้า 🔎 ค้นหา PR/PO ขึ้น "ติดต่อบอท Auto_Approve_Odoo ไม่ได้ — เปิด RUN.bat…" ทั้งที่หน้าบอท (127.0.0.1:8765) เปิดอยู่.
- สาเหตุ: endpoint ค้นหาของบอทใช้ `lock` (session Odoo เดียวกับงานอื่น) — ตอนบอทกำลัง 🔄 ส่งข้อมูลขึ้น dp / ดึงรายการรอ approve / เปิด PR จะถือ lock หลายนาที → คำขอค้นหารอคิวจน dp proxy ตัดที่ 90 วิ (AbortError) แล้วตกไปข้อความเดียว "เปิด RUN.bat".
- **บอท** `ui/server.py`: `_lock_or_busy(10 วิ)` + `_BUSY()` → `/api/doc_trace` และ `/api/product_trace` รอ lock ไม่เกิน 10 วินาที ไม่ได้ = ตอบ **503 `{busy: true, error: "บอทกำลังทำงานอื่นอยู่ … รอ 1–2 นาทีแล้วกดค้นหาอีกครั้ง"}`** ทันที (ปล่อย lock ใน finally).
- **dp** src/index.js `botErr(e, base)`: แยก AbortError (บอทตอบช้าเกิน 90 วิ = น่าจะกำลังซิงก์) · ECONNREFUSED (บอทไม่ได้เปิด/คนละพอร์ต) · อื่นๆ (แสดง code/ข้อความจริง) — ใช้ทั้ง `/api/doc-trace` และ `/api/prod-trace` · 503 จากบอทส่งต่อข้อความเดิม.
- **app.js**: กล่องข้อผิดพลาดทั้งสองแท็บมีปุ่ม "↻ ลองใหม่".
- ทดสอบ: ปิดบอทจำลอง → "บอทไม่ได้เปิดอยู่ที่ http://127.0.0.1:8765 …" · บอทจำลองตอบ 503 → "บอทกำลังทำงานอื่นอยู่ …" · มีปุ่มลองใหม่. แก้ src/ → **restart Start-Dashboard** + Ctrl+F5 (sw dp-v126, build 2026-11-19b) · บอท: ปิด/เปิด RUN.bat ใหม่.


## 📝 รอบ 20 พ.ย. 2569 (รอบ 56) — 🚫 location ลงท้าย RHO/SHO ไม่นับคลังหลัก (ตัดที่บอทตั้งแต่ต้นทาง) — `APP_BUILD 2026-11-20a` · `sw dp-v127`
เจ้าของ: "โฟกัสของใน EKW แต่ถ้า location ลงท้าย RHO/SHO เช่น EKW-CNI/RHO, EKW-CNI/SHO ไม่นับ เพราะส่งเคลม รอคืน" (พิมพ์ SOH/ROH = พิมพ์สลับ — SOH/ROH ไม่ได้ตัด)
- **ของเดิม (รอบ 41, 17 พ.ย.)**: SHO ตัดฝั่ง dp จาก `sku_lots` เท่านั้น (`exc_main`) — ถ้า SKU ไม่มีแถว Lot ของ SHO จะหลุดเข้าคลังหลัก · บอทตัดแค่ `EKW-CNI/RHO` (ชื่อเต็มใน `EXCLUDE_LOCATIONS_DEFAULT`).
- **บอท `master_sync.py`**: `CLAIM_TAILS = ("RHO","SHO")` · `is_excluded_location` = มี segment RHO/SHO (ไม่นับ segment แรก = ชื่อคลัง · ตัดคำด้วย `[/\- ]` เหมือน `is_main_loc`) **หรือ** อยู่ใน config → `bucket_of` ส่งเข้า `soh_rho` (ไม่นับ soh_ekw/จอง) · ใช้เสมอแม้ config ว่าง · ทดสอบ: EKW-CNI/RHO, /SHO, /SHO/Shelf 1 → soh_rho · EKW-CNI, /SOH, /ROH, /PRO, SHO เดี่ยว → ไม่โดน.
- **dp `src/index.js`**: กันตัดซ้ำ — `botTookSho = soh_rho > RHO(Lot) + 0.5×SHO(Lot)` (บอทใหม่รวม SHO ใน soh_rho แล้ว) → `exc_main = 0` · บอทเก่า (soh_rho = RHO อย่างเดียว) ยังตัด SHO จาก Lot เหมือนเดิม · soh_rho ว่าง = บอทเก่ามาก ตัด RHO ที่ dp. ทดสอบจำลอง: EKW-CNI 100 (จอง 10) + SHO 50 + RHO 20 → คลังหลักได้ **100** ทั้งบอทเก่า/ใหม่ (ไม่ตัดซ้ำ).
- **app.js**: ป้าย "🚫 รอคืน/เคลม (RHO·SHO)" ในการ์ดสต็อก (ค่าจาก `soh_rho` = RHO+SHO รวม) · ตั้งค่า `excludeRhoSho` ยังเปิด/ปิดได้.
- ⚠️ ค่าใหม่เริ่มมีผลหลัง **บอทซิงก์ Master รอบถัดไป** (ก่อนซิงก์ใช้ทางตัดจาก Lot เดิม) · แก้แล้ว restart Start-Dashboard + Ctrl+F5 · ปิด/เปิด RUN.bat ใหม่.


## 📝 รอบ 24 พ.ย. 2569 (รอบ 57) — 🔁 ซื้อขายระหว่างบริษัทในเครือ (SO ร่าง + PR · Markup · VAT) — `APP_BUILD 2026-11-24a` · `sw dp-v128`
เจ้าของ: "Lumie ขอซื้อของจาก SLC หรือ SLC ขอซื้อจาก Lumie ต้องเปิดทั้ง SO และ PR คู่กัน · Lumie ไม่มี VAT แต่ SLC มี VAT · ต้นทุน 10 บาท Markup 3% = 0.3 บาท"
คำตอบเจ้าของ (AskUserQuestion): **ทุกบริษัท** (ตั้งสถานะจด VAT ได้) · ต้นทุน = **standard_price ใน Odoo ของบริษัทผู้ขาย** · ต้นทุนของผู้ขายที่ไม่จด VAT รวม VAT แล้วไหม = **ตัวเลือก** (ค่าเริ่ม: รวมแล้ว · รอบัญชียืนยัน) · **SO ร่าง + PR ส่งขออนุมัติ**
- **เมนู `#/ic` "🔁 ซื้อขายระหว่างบริษัท"** (กลุ่มงานประจำวัน ต่อจาก สินค้านี้สั่งไปหรือยัง) — `viewIc` · state `IC` · เลือกผู้ขาย/ผู้ซื้อ (⇄ สลับ = ย้ายรายการไปหาสินค้าตัวเดียวกันในบริษัทใหม่) · เพิ่มสินค้าของผู้ซื้อ (datalist) · จับคู่สินค้าฝั่งผู้ขายใน dp ด้วย `icSellerItem` (inv_id → code → ชื่อ) · ตาราง ต้นทุนผู้ขาย/ราคา (แก้เองได้ ว่าง = ตามสูตร)/VAT/รวม/ต้นทุนผู้ซื้อ · กล่องอธิบาย VAT ตามคู่บริษัท · วันที่ต้องการของ (ค่าเริ่ม +7 วัน) + หมายเหตุ (ไป Note ของ PR) · ประวัติ 200 ครั้ง.
- ปุ่ม **🔍 ตรวจก่อน** (dry-run: บอทคิดราคาจาก standard_price จริง + ตรวจจับคู่สินค้า/ภาษี/PR ทั้ง 2 บริษัท ไม่เขียนอะไร) → ปุ่ม **✅ เปิด SO + PR จริง** เปิดได้เฉพาะเมื่อรายการ/ตั้งค่าเหมือนตอนตรวจ (`IC.resKey`) + confirm.
- **การ์ด SKU**: ปุ่ม `#drIc` "🔁 ซื้อจากบริษัทในเครือ" (ข้างปุ่มเปิด PR) → `icAdd(it, suggestQty)` แล้วไปหน้า #/ic (ผู้ซื้อ = บริษัทของ SKU).
- **calc.js `icPrice(cost, {markup, sellerVat, buyerVat, vatRate, costInclVat})`** — สูตรเดียวกับบอท `ic_unit_price`: ฐาน = ต้นทุน (ผู้ขายไม่จด VAT + ต้นทุนยังไม่รวม VAT → ×1.07) · ราคา = ฐาน×(1+markup%) ปัด 2 ตำแหน่ง · VAT เฉพาะผู้ขายจด VAT · ต้นทุนผู้ซื้อ = ราคา หรือ ราคา+VAT (ผู้ซื้อไม่จด VAT). ตัวอย่าง: SLC→Lumie ต้นทุน 10 → 10.30 + VAT 0.721 = 11.021 (ต้นทุน Lumie) · Lumie→SLC → 10.30 ไม่มี VAT (หรือ 11.02 ถ้าตั้ง "ยังไม่รวม VAT").
- **DEFAULT_SETTINGS**: `icMarkup 3` · `icVatRate 7` · `icVat {SLC,Claire,AAS,InterLab: true, Lumie,LumieLab: false}` · `icCostInclVat true` — แก้ในหน้า #/ic ปุ่ม ⚙️ Markup / VAT (PUT /api/settings · planner).
- **src/index.js**: `POST /api/ic` (requirePlanner) → บอท `POST /api/ic_order` timeout 180 วิ (ใช้ `botErr`) · ค่า markup/VAT ใช้ตั้งค่ากลางถ้าไม่ส่งมา · เปิดจริง → ตาราง **`ic_orders`** (ensureIcTable: ts, team, seller, buyer, lines_json, total_ex, total_vat, so_name, pr_name, ok, msg, result_json) + log `IC_ORDER` · `GET /api/ic/log`.
- ทดสอบ: Playwright + บอทจำลอง: เพิ่มสินค้า → ตรวจ → เปิดจริง → ประวัติขึ้น · สลับ Lumie เป็นผู้ขาย → ไม่มี VAT · ปุ่มในการ์ด SKU พาไป #/ic · payload ที่ส่งบอทถูก (vat map/markup/cost_incl_vat/target_date/user). **ยังไม่ได้รันกับ Odoo จริง** — ครั้งแรกให้กดตรวจก่อนกับสินค้า 1 ตัว.
- 🧾 **คำแนะนำ VAT (ให้ผู้สอบบัญชียืนยัน)**: ผู้ขายจด VAT ต้องเก็บ VAT 7% + ออกใบกำกับภาษีเต็มรูปแม้ขายให้บริษัทในเครือ · ผู้ขายไม่จด VAT ห้ามเรียกเก็บ VAT/ออกใบกำกับ · ผู้ซื้อไม่จด VAT ขอคืน VAT ไม่ได้ → เป็นต้นทุน · บริษัทไม่จด VAT ที่ขายสินค้า (ไม่ใช่บริการรักษาพยาบาลที่ได้รับยกเว้น) เกิน 1.8 ล้าน/ปี ต้องจด VAT (ยอดขายระหว่างบริษัทนับด้วย) · Cost+3% ระหว่างบริษัทเกี่ยวข้องกัน = ประเด็น Transfer Pricing (ม.71 ทวิ/ตรี, ม.65 ทวิ(4)) ทำเอกสารอธิบายไว้ · ขายสินค้าไม่มีหัก ณ ที่จ่าย.
- ⚠️ แก้ src/ → restart Start-Dashboard + Ctrl+F5 · บอท: ไฟล์ใหม่ `odoo/ic_order.py` + `ui/server.py` → ปิด/เปิด RUN.bat.


## 📝 รอบ 24 พ.ย. 2569 (รอบ 58) — 🔁 Markup % รายบรรทัด + ราคาขายคำนวณอัตโนมัติ · Lumie Lab จด VAT — `APP_BUILD 2026-11-24b` · `sw dp-v129`
เจ้าของ: "ขอเพิ่มช่อง Markup ว่าจะใส่กี่ % Default = 3% ราคาขาย Auto calculation" + "Lumie มี 2 บริษัท: Lumie Lab มี VAT, Lumie House ไม่มี VAT" (ภาพแชตยืนยันจากบัญชี)
- **ตาราง #/ic**: คอลัมน์ใหม่ **Markup %** (`.ic-mk`) ต่อบรรทัด · ค่าเริ่ม = `icMarkup` (3%) · บรรทัดเก็บ `l.mk` · ราคาขาย/หน่วย = ต้นทุนผู้ขาย(ฐาน) × (1+mk%) **แสดงเป็นตัวเลขคำนวณ** พร้อมบรรทัดเล็ก "ฐาน × 1.03" · พิมพ์ % แล้ว `oninput` อัปเดตราคา/VAT/รวม/ต้นทุนผู้ซื้อในแถวทันที (ไม่วาดใหม่ทั้งหน้า กันหลุดโฟกัส) · `onchange` วาดใหม่ให้ยอดรวมถูก · ปุ่มเปิดจริงถูกปิดจนกว่าจะตรวจใหม่.
- ช่องพิมพ์ราคาเอง (`.ic-px`) เหลือเฉพาะบรรทัดที่ **ไม่มีต้นทุนใน dp** (ฐาน 0) · มีต้นทุน = ใช้ Markup เท่านั้น.
- payload ต่อบรรทัดส่ง `markup` (และ `price` เฉพาะไม่มีต้นทุน) · หน้าเว็บส่ง `markup/vat/vat_rate/cost_incl_vat` จาก `icCfg()` ไปด้วยทุกครั้ง (ไม่พึ่งค่าที่บันทึกฝั่ง server).
- ผลตรวจจากบอทมีคอลัมน์ Markup ต่อบรรทัด + หัวการ์ดรวม % ที่ใช้.
- **VAT**: `DEFAULT_SETTINGS.icVat.LumieLab = true` (Lumie Lab จด VAT) · `Lumie` = **Lumie House** ไม่จด · `icCfg()` ถ้ายังไม่มีธง `icVatV2` บังคับ LumieLab = จด (ค่าที่เคยบันทึกไว้ผิด) · ปุ่มบันทึกใน ⚙️ เขียน `icVatV2: true`.
- ชื่อแสดง `IC_LBL` / `icN()`: Lumie → "Lumie House", LumieLab → "Lumie Lab" (dropdown, หัวตาราง, กล่อง VAT, confirm) · รหัสบริษัทใน payload/บอทยังเป็น `Lumie` / `LumieLab` เหมือนเดิม.
- ทดสอบ Playwright: ค่าเริ่ม 3% → 170 × 1.03 = 175.10 · พิมพ์ 10% → 187.00 ทันที · dropdown "Lumie House (ไม่จด VAT)" · บอท mock: markup 5% รายบรรทัด → 10.50.


## 📝 รอบ 14 ธ.ค. 2569 (รอบ 59) — 🛡️ กราฟไม่หาย · 🔄 รีเฟรชข้อมูลเอง · 🔎 ค้นหา PR/PO ไม่ติด lock — `APP_BUILD 2026-12-14a` · `sw dp-v130`
เจ้าของ: (2) "Product move มันชอบหาย ไม่รู้ Bug หรืออะไร" (ภาพ: การ์ดรายวัน + Product Move มีตัวเลข/ตารางครบ แต่กราฟว่าง) (4) "ค้นหา PR PO ชอบใช้ไม่ได้ บอกเกิน 1-2 นาที" (5) "หลายหน้าข้อมูลชอบหาย ต้องอาศัย Refresh"
- **สาเหตุกราฟว่าง (พิสูจน์ซ้ำได้ด้วย Playwright)**: Chart.js มีตัวเล่นแอนิเมชันกลางตัวเดียวทั้งหน้า (`animator`) — กราฟใดกราฟหนึ่ง throw ระหว่างวาด 1 ครั้ง → `_request` ค้าง → **กราฟที่สร้างหลังจากนั้นทุกกราฟไม่ถูกวาด** จนกว่าจะโหลดหน้าใหม่ (ทดสอบ: plugin throw 1 ครั้ง → กราฟใหม่ ink = 0 · กราฟ animation:false ยังวาดได้).
- **แก้ `chartGuard()`** (ต้นไฟล์ ต่อจาก api): `Chart.defaults.animation = false` + transitions 0 · `class SafeChart extends Chart` แทน `window.Chart` → ห่อทุกฟังก์ชันใน `cfg.plugins` ด้วย try/catch (console.warn `[chart plugin id]`) · ไม่ต้องแก้ new Chart ทีละที่ · ทดสอบ: สร้างกราฟที่ plugin throw ก่อน แล้วเปิดการ์ด SKU → กราฟรายเดือน/รายวัน/Product Move วาดครบ.
- **`api()` ลองซ้ำ**: GET สะดุด (network error / 500 / 502 / 503 / 504) ลองใหม่ 2 ครั้ง (0.8 · 2.4 วิ) · ไม่ลองซ้ำ POST/PUT/DELETE และ `API_NO_RETRY` (/api/doc-trace · /api/prod-trace · /api/ic — มีตัวรอเอง) · ข้อความ "เชื่อมต่อ dp ไม่ได้ … Start-Dashboard ยังเปิดอยู่ไหม".
- **`softRefresh(why)`** — รีเฟรชเงียบ: กลับมาที่แท็บหลังหาย ≥ 5 นาที (visibilitychange) · ทุก 10 นาทีขณะเปิดดู · ทุก 20 วิ ถ้าโหลดครั้งแรกไม่สำเร็จ (S.dataError) · `dataSig(d)` (asOf/odooLast/lastImport/lotsMeta/fcMeta/จำนวน/ผลรวม soh+po+fc) เปลี่ยน → `loadData(d)` (รับข้อมูลที่ดึงมาแล้วได้) + `route()` คง scroll + เปิดการ์ด SKU เดิมที่ scroll เดิม + toast "🔄 อัปเดตข้อมูลล่าสุดแล้ว" · ไม่เปลี่ยน → ล้างแคช (`clearSoftCaches`: MOVES/DAILY/MTD/FCH/PT/CH/XP/BR) และถ้าการ์ด SKU เปิดอยู่ วาด Product Move + รายวันใหม่ (บอทส่งแยกชุด) · ข้ามรอบเมื่อกำลังพิมพ์ (ยกเว้นช่องค้นหา #fq) หรือมีหน้าต่าง `.bulk-wrap/[aria-modal]` · ล้ม = เก็บข้อมูลเดิม. `S.lastLoad`/`S.dataSig` ตั้งใน loadData.
- **แคชการ์ด SKU**: MOVES/DAILY เก็บ `_ts` หมดอายุ 15 นาที · โหลดไม่สำเร็จ = เก็บ `err` (หมดอายุใน 30 วิ) + ปุ่ม "↻ ลองใหม่" (`#mvRetry`/`#dyRetry`) — เดิมจำ `{has:false}` ทั้งวัน = ขึ้น "ยังไม่มีข้อมูล" จนกด Refresh.
- **ค้นหา PR/PO + สินค้านี้สั่งไปหรือยัง**: `botCall(path, onWait, alive)` แทน api — 503/busy → ลองใหม่อัตโนมัติ 4 ครั้ง (5·10·15·20 วิ) พร้อมแถบ "⏳ … ลองใหม่ให้อัตโนมัติ (ครั้งที่ n/4) ไม่ต้องกดซ้ำ" (`DT.wait`/`PT2.wait`) · ค้นคำใหม่ระหว่างรอ = เลิกรอของเก่า (`DT.key`) · ผลที่บอทบอกว่าบางส่วนช้า (`partial`) ขึ้นแถบเหลืองบอกส่วนที่ขาด.
- ฝั่งบอท (ดู CLAUDE.md บอท 14 ธ.ค.): ค้นหาใช้แท็บที่ 2 ไม่รอ lock งานยาว · แคช 3 นาที · fields_get แคช 30 นาที · ยิงพร้อมกัน · เปิดแท็บ Odoo ใหม่เองเมื่อถูกปิด.
- หลักฐานจาก log เจ้าของ (`logs/dp_push.log`): บอทส่งขึ้น dp ทุกเช้า ~09:37–09:42 (ถือ lock ~5 นาที) · 27/11, 8/12, 11/12 "Target page, context or browser has been closed".
- ไฟล์: `public/js/app.js` · `public/sw.js` (ไม่แก้ src/ → ไม่ต้อง restart Start-Dashboard แค่ Ctrl+F5).


## 📝 รอบ 14 ธ.ค. 2569 (รอบ 60) — 📆 AVG = ยอดใช้รายวัน 60 วันล่าสุด · 🏬 การ์ดเหลือใช้รวมของที่สาขา — `APP_BUILD 2026-12-14b` · `sw dp-v131`
เจ้าของ: "ใช้ค่าเฉลี่ยย้อนหลัง 12 เดือนค่อนข้างนาน เอาค่าเฉลี่ยรายวันย้อนหลัง 60 วันแทน" + "ขอเพิ่ม Card กรณีรวมของในสาขา ว่าจะเหลือใช้กี่วัน (ของเดิมไม่เอาสาขามาคิด)"
คำตอบเจ้าของ (AskUserQuestion): ที่มา = **ยอดใช้รายวันทั้งบริษัท** (usage_daily — ชุดเดียวกับกราฟ "ใช้ต่อวัน" ไม่ใช่ Product Move EKW) · ขอบเขต = **ทั้งระบบ** · การ์ดสาขา = **คลังหลัก + สาขา + บรรทัด PO**
- **src/index.js** (`/api/items`): ต่อจากบล็อก res_main/exc_main — ต่อบริษัท: `cov` = วันแรก→วันล่าสุดของ usage_daily (+1) · `s30/s60/s90` = SUM(qty) 30/60/90 วันล่าสุดถึงวันล่าสุดที่บอทส่ง (`date(?1,'-N day')`) GROUP BY code → **`it.davg = {asof, cov, s30, s60, s90}`** (จับคู่ code ก่อน แล้ว inv_id · ไม่มีแถว = 0 จริง).
- **calc.js**: DEFAULT_SETTINGS `avgDaily: true` · `avgDailyDays: 60` (30/60/90) · `dailyMode` = ไม่ใช่ SKU ใหม่ (newMode มาก่อน) + `davg.cov ≥ N` → `avgHist = sN ÷ N × 30` (ไม่ครบ = AVG รายเดือน avgWindow เดิม) · ผล `r.dailyAvg = {days, total, asof, monthAvg}` · AI forecast/champion ยังมาก่อนตามนโยบาย Class เดิม (แทนเฉพาะ "ค่าเฉลี่ยย้อนหลัง") · SD/CV/Max3m ยังเป็นรายเดือน.
- ⚠️ ผลกระทบ: ROP · แนะนำสั่ง · วันคงเหลือ · สี · เสนอซื้อ · ตัวกรอง AVG ใช้ค่าใหม่ทั้งหมด · SKU ที่ 60 วันล่าสุดไม่มีการใช้ = AVG 0 (ไม่แนะนำสั่ง) — ปิดได้ที่ ตั้งค่า "ค่าเฉลี่ยจากยอดใช้รายวัน" / เปลี่ยน 30/90 วัน.
- **app.js**: การ์ด "ใช้เฉลี่ย/เดือน" บรรทัดล่าง "เฉลี่ยรายวัน 60 วันล่าสุด (AVG 12 ด. = …)" + tooltip สูตร · **`covAllFact(r)`** การ์ดใหม่ `#drCovAll` "เหลือใช้ (รวมของที่สาขา)" ต่อจากการ์ดเผื่อช่วงใช้หนัก = (r.sohMain + r.sohBranch) ÷ r.daily + วันหมด + บรรทัด "รวม PO ค้าง → N วัน" (ดูอย่างเดียว ไม่เข้าสูตร) · หน้า ตั้งค่า: select `avgDaily` + `avgDailyDays` (ก่อน avgWindow — ป้ายเปลี่ยนเป็น "เมื่อไม่มีข้อมูลรายวันครบ").
- ทดสอบ: node calc (davg s60=900 → AVG 450 · ปิดสวิตช์ = 100 · cov 30 < 60 = 100) · Playwright: การ์ดขึ้น "เฉลี่ยรายวัน 60 วันล่าสุด" + การ์ดรวมสาขา 254 ÷ 2/วัน = 127 วัน · หน้าตั้งค่ามี 2 ช่องใหม่.
- แก้ src/ → **restart Start-Dashboard** + Ctrl+F5.
