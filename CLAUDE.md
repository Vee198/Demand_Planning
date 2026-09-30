# CLAUDE.md — Demand Planning Dashboard (SLC)


> **🚨 30 ก.ย. 2569 — ไฟล์นี้เป็นสำเนาเก่าระดับโฟลเดอร์แม่** · ตัวจริงที่อัปเดตอยู่ = `demand-planning-dashboard/dp/CLAUDE.md` และ `dp/SKILL.md` (อ่านที่นั่นก่อน)
> สรุปสั้น: **เลิกใช้ Cloudflare แล้ว** (บริษัทห้ามเอาข้อมูลออกนอก) · dp รันในเครื่องด้วย `dp/Start-Dashboard.bat` → `http://localhost:8787` (Node.js + SQLite `dp/data/dp.sqlite`) · บอท `Auto_Approve_Odoo` ชี้ `dp.url: http://localhost:8787`
> เครื่องหลักตอนนี้: `C:\Users\user\Desktop\SLC\vee_Backup\Project\...` · repo: `github.com/veerachai17449/Demand_Planning`

คำแนะนำสำหรับ Claude / Claude Code เมื่อทำงานในโปรเจกต์นี้ อ่านไฟล์นี้ก่อนแก้อะไร

## โปรเจกต์นี้คืออะไร
เว็บแอปให้ทีม Demand Planning ของ SLC (คลินิกความงาม) ดูว่า SKU ไหนต้องสั่งซื้อ เท่าไร เมื่อไร แทนการไล่ดูทีละแถวในไฟล์ Excel "Master (new UOM) #2" บน SharePoint
เจ้าของโปรเจกต์: Veerachai (vee.vs@slc-group.com) · ผู้ใช้จริง: น้องทีม Demand Planning (planner) และทีมอื่น (viewer)

## ⚠️ โหมดใช้งานจริง: **เจ้าของเปิดผ่าน Cloudflare (deploy) เป็นหลัก** — แก้ 8 ก.ย. 2569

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
- **Cloudflare Workers** (`src/index.js`, Hono) + **D1** (SQLite) + **Static Assets** (`public/`) — เดิม deploy ด้วย `npx wrangler deploy` ตอนนี้รันแค่ในเครื่องผ่าน `Start-Dashboard.bat` / `npx wrangler dev` (ดูหัวข้อโหมดใช้งานด้านบน)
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
