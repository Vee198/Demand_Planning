// ============================================================
//  Demand Planning Dashboard — frontend (vanilla ES module)
// ============================================================
import { evaluate, mergeSettings, DEFAULT_SETTINGS, LEVELS, STATUS_LABEL, PATTERN_LABEL, seasonalIndex, abcClassify, xyzOf, analyzeSeries, Z_TABLE, POLICY_LABEL, icPrice } from './calc.js';
import { parseMaster, parseLumieMaster, parseCostSheet, parseVendorSheet, applyCosts, pickMasterSheet, pickLumieSheet, parsePoDates, parseLots } from './parser.js';
import { iconFor, categoryOf, CATEGORY_LABEL } from './icons.js';
import { brFull, brHasName } from './branches.js';
import { SC_MODELS, SC_LBL, SC_SHORT, SC_WINDOW, SC_MARGIN, SC_SKU_MARGIN, SC_SKU_MIN_Y, liveRows, btRows, buildScore } from './score.js';

// เวอร์ชันของโค้ดหน้าเว็บ — โชว์ที่แถบซ้ายล่างและหน้า "ตั้งค่า" เพื่อเช็คได้ทันทีว่าเบราว์เซอร์ใช้โค้ดรุ่นไหนอยู่
// (8 ก.ย. 2569: เคยเจอเบราว์เซอร์แคช app.js เก่าไว้ ทำให้ดูเหมือนโค้ดใหม่ไม่ทำงาน)
const APP_BUILD = '2026-12-14b · 📆 AVG = ยอดใช้รายวัน 60 วันล่าสุด (แทน 12 เดือน) · 🏬 การ์ดเหลือใช้รวมของที่สาขา · 2026-12-14a · 🛡️ กราฟไม่หาย (ปิดแอนิเมชัน Chart.js + กัน plugin error) · 🔄 รีเฟรชข้อมูลเองเบื้องหลัง + ลองโหลดซ้ำเมื่อสะดุด · 🔎 ค้นหา PR/PO รอบอทให้อัตโนมัติ · 2026-11-24b · 🔁 Markup % รายบรรทัด (ค่าเริ่ม 3%) ราคาขายคำนวณอัตโนมัติ · Lumie Lab จด VAT / Lumie House ไม่จด · 2026-11-24a · 🔁 ซื้อขายระหว่างบริษัทในเครือ (SO ร่าง + PR · Markup · VAT) · 2026-11-20a · 🚫 RHO/SHO ทุก location ลงท้าย RHO/SHO ไม่นับคลังหลัก (บอทตัดตั้งแต่ต้นทาง) · 2026-11-19b · ค้นหา PR/PO/สินค้า: แยกข้อความ บอทไม่ว่าง/บอทปิด + ปุ่มลองใหม่ · 2026-11-19a · แก้ เหลือใช้ (เผื่อช่วงใช้หนัก) ใช้ max(Max 3 เดือน, AVG) · 2026-11-18i · 📦 แท็บ สินค้านี้สั่งไปหรือยัง (ค้นชื่อสินค้า → PR/PO/ของเข้า) · 2026-11-18h · Note ตอนเปิด PR ไปแท็บ Notes ของ Odoo (ช่องใหญ่ หลายบรรทัด) · 2026-11-18g · 🧭 เส้น Timeline PR→รับของ ในหน้าค้นหา PR/PO · 2026-11-18f · Product Move รายวัน 15 วัน / รายสัปดาห์ 7 WK · 2026-11-18e · ⏸️ ตัวกรองไม่มียอดใช้มาแล้ว (วัน) · 2026-11-18d · 📊 ตัวกรองใช้เฉลี่ย/เดือน หน้าเสนอซื้อ · 2026-11-18c · 🔎 แท็บค้นหา PR/PO + Timeline · ตัวเลขบนกราฟ Product Move · กราฟรายเดือนเต็มจอ · 2026-11-18b · แก้กราฟใน drawer หาย · เสนอซื้อ: วิกฤต/สัดส่วน<0.7 เข้าตามกฎเดิมทุกบริษัท · 2026-11-18a · 🔀 กราฟ Product Move เข้า/ออกคลัง · 📈 Trend + Forecast 15 วัน/2 เดือน + ความแม่น · ⚙️ ซ่อนตั้งค่าขั้นสูง · 2026-11-17d · 📝 การ์ด PR ในหน้า SKU (กันเปิดซ้ำ) · 🅿️ Lumie วิกฤต/ระวัง เข้าเสนอซื้อแม้ไม่มี AI · 2026-11-17c · 🗓️ ตัวกรองช่วง พอใช้อีก (วัน) หน้าเสนอซื้อ · 2026-11-17b · 📝 PR ที่เปิดแล้วแต่ยังไม่มี PO (เลข PR + วันที่เปิด + รอกี่วัน) · 2026-11-17a · 🏭 คลังหลักไม่นับ location ลงท้าย RHO/SHO · 2026-11-16a · 🏭 คลังหลักนับของที่ถูกจอง (EKW On hand) · 2026-11-13c · 🏷️ ตัวกรอง Class หน้าเสนอซื้อ (ซ่อน E/Assembly) · 2026-11-13b · 🅱️ กฎ B กลุ่ม A (Max 3 เดือน) · แผน 1 เดือนใช้ LT ราย SKU · 2026-11-13a · วิกฤตเมื่อคลังหลักเป็น 0 + นับเฉพาะคลังหลัก · 11a · 📅 แผนสั่งล่วงหน้า 1 เดือน · 10a · แท็บ 🏭 คลังหลักใกล้หมด + 🚚 Tracking PO · 09d · Timeline เปิด PO · ยกเว้นถึง 1/3 วัน · บันทึกโดยไม่ต้องพิมพ์เหตุผล · 06g · การ์ด Lead time แก้ไขได้ · SKU ใหม่เฉลี่ยตามวันจริง · AVG SKU ใหม่ไม่หารเดือนว่าง · ตัวเลขบนแท่ง+เลื่อนดูได้ (WK15/วัน30) · 📆 กราฟรายสัปดาห์/รายวันใน drawer (กดแท่งเดือนเพื่อเจาะลง) · 2026-11-06a · 🏷️ Status: เอา ✎ ออก · ตัวกรอง/ช่องตั้งเอง/หมายเหตุ ใช้ลิสต์และป้ายเดียวกัน · 2026-11-05f · 🏷️ ตัวกรอง Status แยก PLAN (ระบบ) / PLAN ✎ (ทีมตั้งเอง) ตรงกับคอลัมน์ในตาราง · 2026-11-05e · 🏷️ Status ชุดเดียวกันทั้งตัวกรองและช่องตั้งเอง (เพิ่ม HOLD ในตัวกรอง · เพิ่ม OVER/DEAD ในช่องตั้งเอง) · 2026-11-05d · ตาราง Auto PR/PO แยกคอลัมน์ คะแนน / สถานะ · 2026-11-05c · ⇩ Export หน้า Auto PR/PO ได้ทุกแถว (ไม่ใช่แค่ 100) · 2026-11-05b · 🤖 Auto PR/PO: เลือกตัวหาร % Auto (ทุกรหัส / Active / Active+มียอดใช้) · นำเข้าเพดานคลัง/MOQ/ขนาดบรรจุ/VED จาก Excel · ธง MOQ > ระดับสั่ง · 2026-11-05a · 🤖 หน้า Auto PR/PO: คะแนนความพร้อม 0–10 ราย SKU (CV · ความแม่น AI · สม่ำเสมอ · LT · ผู้ขายตรงเวลา · พื้นที่คลัง · ความเสี่ยง) + เกจความคืบหน้าสู่เป้า · 2026-11-03a · 🔻 เส้นสัดส่วนวิกฤต: คงเหลือ ÷ เกณฑ์ระวัง < 0.85 = วิกฤต (Min/Max เทียบชิ้นกับ Min · ตั้งค่าได้ · 0 = ปิด) · 2026-11-02c · 🔢 ตัวกรอง AVG/ด. ด้วยเครื่องหมาย > ≥ < ≤ = ≠ (ตัวกรองเพิ่มเติม หน้ารายการ SKU) · 2026-11-02b · ⏱️ รอบสั่งซื้อสองความเร็ว (ตั้ง reviewDays ราย SKU ตามชั้น ABC + VED · พรีวิวผลต่อเงินจมก่อนกด) · 🏷️ VED ราย SKU · 2026-11-02a · ⚖️ การ์ดจุดดุลยภาพ Demand–Supply (MB=MC · newsvendor · คำแนะนำ ไม่ทับกฎเดิม) · 2026-10-27b · 📏 การ์ดสถานะ: สัดส่วน คงเหลือ ÷ เกณฑ์ (เช่น 88 ÷ 99 = 0.89) + แก้ข้อความ "LT + safety = เกณฑ์" ให้บวกตรง · 2026-10-27a · 📦 ปุ่ม "รับของแล้ว" ต่อ PO (ของเข้าคลังแล้วแต่ยังไม่กดรับใน Odoo → ย้ายจาก PO ค้างเป็นสต็อก · บันทึกผู้กด/วันที่ · ยกเลิกได้ · หมดอายุเองเมื่อ Odoo รับ) · 📊 กราฟ: เปลี่ยนชื่อ "ใช้จริง"/"Actual" ให้ชัด · 2026-10-26a · 📅 พยากรณ์เดือนที่ 2 (fc_next2) · 🏆 สลับราย SKU AI/สูตรเดิม/เดือนก่อน ตามคะแนน · 2026-10-25b · 🎯 กรองความมั่นใจ AI (สูง/ปานกลาง/ต่ำ) หน้ารายการ SKU + เสนอซื้อ · 2026-10-25a · ☑ ซ่อน EX* ในหน้ารายการ SKU · 🛒 ป้าย/Log เปิด PR แล้ว (กันเปิดซ้ำ) · 2026-10-24b · ⏱️ เผื่อ Lead time 30% (ltBuffer — 12 → 16 วัน · ใช้คู่กับ alertShift) · 2026-10-24a · 🔺 ความเข้มการเตือน (alertShift ค่าเริ่ม 1 ขั้น: ระวังเดิม→วิกฤต · เฝ้าดูเดิม→ระวัง) · 2026-10-22b · 🧭 วิธีซื้อตาม Class (A/AR/B/C/E = AI · D = Min/Max · M = Min/Max+อายุยา · S = Min/Max หรือสั่งตามเคส) · 2026-10-22a · 📅 กราฟการใช้รายเดือนมีเดือนปัจจุบัน (Actual ถึงวันนี้ / Forecast เต็มเดือน / ทั้งคู่) · 2026-10-21a · 📈 เส้น ROP+Buffer% ในกราฟ · % เหนือ/ต่ำกว่า ROP ในการ์ด · การ์ด Class (Auto/Non-Auto) + รูปแบบโมเดล · 📗 Excel ส่งทีมจัดซื้อ (หน้า SKU + เสนอซื้อ) · 2026-10-20i · ☑ ซ่อนรหัส EX* (หน้าเสนอซื้อ AI + ตาม PO) · 2026-10-20h · 📚 ค้นหา SKU ครบ: ค้นรหัส/ชื่อสินค้าทั้งหมดใน Odoo ได้แม้ไม่มีสต็อก/ยอดใช้ (กล่อง "พบใน Odoo") · 📈 เฉลี่ยการใช้ตั้งแต่เดือนที่ SKU เริ่มมีการใช้ (ไม่นับเดือนว่างก่อนเริ่มขาย) · 🏠 แก้หน้าภาพรวมถูกกรองด้วยคำค้นเก่าจากหน้า SKU · ✅ PO ค้างนับเฉพาะที่มีเลข PO ยืนยัน (ตัด PO ปลอม/ค้างเก่า) · 🚚 แท็บ ตาม PO/เร่งส่ง (หน้าเสนอซื้อ) · 🧴 ซ่อน Mentor/Motiva ในหน้าเสนอซื้อ + สาขาตุน · 🔗 เลข PO อ้างอิงข้างตัวเลข PO ค้าง/+PO (กด = คัดลอก + ไปการ์ด PO) · 🚚 การ์ด PO ค้างใน drawer (เลข PO คัดลอกไปค้น Odoo · นัดส่ง · เลยกำหนดกี่วัน · ประวัติความตรงเวลา) · 🧴 ซ่อนซิลิโคน (Mentor/Motiva = Make-to-order) ในรายการ SKU · 🔎 หน้าเสนอซื้อ AI: แจงเหตุผลที่วิกฤต/ระวังไม่ถูกเสนอ · 🔎 ค้นเจอ SKU ที่ INACTIVE แต่ยังมีของ · 🟢 ตารางสาขา: แสดงแถวที่ปกติด้วย · 🏬 ตารางสาขา: เลือกหลาย SKU · 🔧 ตัวเลือก รวม/ไม่รวมของหมดอายุ (หน้าหัว·เครื่อง) · 🏬 สาขาที่ต้องจัดการ: เอาตัวกรองทีมระบุ/ผู้ใส่ความเห็นออก + บอกหัว Depth อื่นที่สาขามี · 📦 Lot ยืด/หุบ · 🔧 เลือกหลาย SKU + กางดูสาขาต่อ SKU · จำนวนเครื่องกำหนดเอง (MPT SLC 21 / Lumie 5) · 2026-10-08d · 🗂️ ชื่อสาขาเต็ม (Branch_Mapping) · การ์ดสาขาตุนยืด/หุบ · หัว·เครื่อง กรอง+เรียง · ช่องสถานะ+ความเห็น+log (หัว/หมดอายุ/ระบายของ) · 2026-10-08c · 🔧 MPT 20,080 Shot/หัว (แก้จาก 20,800) · 2026-10-08b · Shot/หัว ตามเจ้าของ: MPT 20,800 · Ulthera 2,400 · Volnewmer 3,040 · 2026-10-08a · 🔧 หัว · เครื่อง (Asset Running ต่อสาขา คุมจำนวนหัว) · 🚫 EKW-CNI/RHO ไม่นับ · 🔍 ค้นหาสาขาตุนพิมพ์ต่อเนื่อง · 2026-10-07a · ⏰ สถานะ PO_LATE (PO ค้าง ของไม่เข้าตามกำหนด) · 2026-10-06c · 🛒 เสนอซื้อ (AI): ตัวกรอง Auto PO (Class AR*) · 2026-10-06b · 🔍 กดรูปสินค้าเพื่อขยาย · การ์ดสาขาใน drawer แสดง Top 5 + ปุ่มแสดงทั้งหมด · ย้ายการ์ดเบิกรายสาขาไปคอลัมน์ขวา · 2026-10-06a · 💬 ปุ่มบันทึกความคิดเห็น + ประวัติ (วัน/เวลา/ผู้บันทึก) · ⚖️ ตารางสาขาตุนกดกรอง/เรียงได้ · 2026-10-05a · ⚖️ สาขาตุน · คลังขาด (ป้าย + หน้า + KPI + ตัวกรอง + ของอยู่ที่สาขาไหน · ไม่เปลี่ยนสี) · 2026-10-04a · 🏆 กระดานคะแนน AI (ของจริงที่ส่งไป vs ทดสอบย้อนหลัง · แชมป์ราย ABC/รายตัว) · การ์ด 🎯 บอกว่าใครแม่นกว่า · 2026-10-03a · ย้ายหมายเหตุชีทเข้าหมายเหตุทีม · วันหมดอายุการยกเว้น (ตั้งต้นสิ้นเดือน) · การ์ด/ตัวกรอง ทีมยกเว้นอยู่ · ความแม่น AI รายตัวของ Lumie (backtest_detail_lumie.json) · 2026-10-02a · หน้า SKU: MOQ แก้บนการ์ด · พร้อมใช้แยกคลัง/สาขา · หมายเหตุทีม (วันที่+ผู้ใส่ · เปลี่ยน status/สี) · SD + ความแม่น AI รายตัว · ราคา PO Mean/Max/Min/Mode + เลข PO · จุดวันนี้บนกราฟ · 2026-09-30b · บริการสาขา (JO) × ของที่เบิก · ปุ่ม Publish ออก · แถบเตือนข้อมูลยังเป็น backup · คู่มืออัปเดตรายวัน (PowerShell) · 2026-09-30a · รันในเครื่องนี้ (Node + SQLite · ไม่ใช้ Cloudflare) · เมนูแบ่งกลุ่ม + ตัวกรองเพิ่มเติมพับได้ · 2026-09-23d · คงเหลือ = Available ของ Odoo (หัก reserved) + ช่องจองแล้ว · ⇩ Export หน้านี้ (Excel) + 📧 ส่งเมล ทุกหน้า · รูปสินค้าจาก Odoo (บอทส่ง เฉพาะที่ยังไม่มีรูป · ป้ายที่มา) · ชื่อเต็ม+variant จาก display_name (ฝั่งบอท) · รายละเอียดใบ PR ตอนเปิด (Urgency/Impact High · Target date = วันนี้+LT แก้ได้ · Delivery Location EKW-WHS · Note เร่งด่วน) · การ์ดราคาซื้อเฉลี่ย + มูลค่าที่แนะนำสั่ง ในหน้า SKU · ชื่อสินค้าเต็ม/Description ไม่ตัด · 2026-09-22g · ยอดเงินรวม + อีเมลสรุป โปรพิเศษ/งานพิเศษ · ต้นทุนต่อ shot ของปากกา (ค่าปักปากกา: ครั้ง × ml÷dose แก้ได้) · บอทเปิด PR ให้เองจากคิว (ข้อความ) · ราคาซื้อ/แนวโน้มราคาต่อผู้ขาย (เฉลี่ย/มัธยฐาน/สูงสุด/ต่ำสุด) · เปิด PR จากหน้า SKU + คาดว่าของเข้า (Odoo/คำนวณ) · แท็บงานพิเศษ/Event (ประชุมวิชาการ: ของพอไหม + SLC ออกเอง/เรียกเก็บ) · ต้นทุนจาก Odoo · slicer % · ของพ่วง · เบิกรายสาขา';   // อัปเดตทุกครั้งที่ส่งโค้ดชุดใหม่ให้เจ้าของ

const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (v, d = 0) => (v === null || v === undefined || v === '' || isNaN(v)) ? '–' : (+v).toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: 0 });
const fmtBaht = v => (v === null || v === undefined || isNaN(v)) ? '–' : '฿' + (+v).toLocaleString('en-US', { maximumFractionDigits: 0 });
const TH_M = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const fmtYM = ym => ym ? `${TH_M[+ym.slice(5, 7) - 1]} ${ym.slice(2, 4)}` : '';
const fmtDateLong = d => d ? new Date(d).toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Bangkok' }).replace('พ.ศ. ', '') : '–';   // วันจันทร์ที่ 4 ธันวาคม 2569
const fmtDate = d => d ? new Date(d).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }) : '–';
/* 23 ก.ย. 2569 — ชื่อเต็มแบบช่อง "Description" ของ Odoo: [Inventory ID] [รหัส SLC-MASTER-INV] ชื่อสินค้า (ชื่อจาก Odoo มีขนาด/ความยาวในวงเล็บอยู่แล้ว เช่น "Needle Microfine (Size: 33G, Length: 4 mm)")
   เจ้าของ: "ชื่อที่แสดงมันสั้นๆ อยากได้ชื่อเต็ม เข็มไซส์ไหน อาจเป็น Description ก็ได้" — ใช้ตัวนี้ทุกที่ที่อยากโชว์ชื่อแบบเดียวกับใน Odoo · ห้ามตัดชื่อ */
const descOf = it => [it.inv_id ? `[${it.inv_id}]` : '', it.code && it.code !== it.inv_id ? `[${it.code}]` : '', it.name || ''].filter(Boolean).join(' ');
const LEVEL_KEYS = ['red', 'orange', 'yellow', 'green', 'blue', 'grey'];
const TREND_ICON = { up: '↗', down: '↘', flat: '→' };
const SPIKE_LABEL = { spike: 'พุ่ง (Spike)', drop: 'ร่วง (Drop)', stop: 'หยุดใช้', none: '' };

const S = {
  me: null, config: {}, global: { ...DEFAULT_SETTINGS }, months: [], monthsBy: {}, asOf: null, items: [], rows: [], showAll: false,
  dataError: null,            // ข้อความ error ตอนดึง /api/items ไม่สำเร็จ (null = ปกติ)
  fcMeta: null,               // ข้อมูลรอบล่าสุดที่โมเดล ML ส่งค่าพยากรณ์เข้ามา (เวลา/เดือน/จำนวน SKU)
  lots: {}, lotsMeta: null,   // สรุป lot/วันหมดอายุต่อสินค้า จาก /api/items (key = company|code และ company|inv:product_code)
  px: {}, drKey: null, drLastR: null,   // 23 ก.ย. 2569: แคชราคาซื้อจาก PO ต่อ SKU (key = company|code) สำหรับการ์ด "ราคาซื้อเฉลี่ย" ใน drawer · drKey/drLastR = SKU ที่เปิดอยู่ + ผล evaluate ล่าสุด (ให้เติมราคาหลังโหลดเสร็จได้โดยไม่คิดใหม่)
  sel: new Set(),             // SKU ที่ติ๊กไว้ในหน้ารายการ (key = company|whs|code) สำหรับแก้ค่าหลายตัวพร้อมกัน
  // 🔢 avgOp/avgVal (2 พ.ย. 2569) = ตัวกรองตัวเลขของคอลัมน์ AVG/ด. — เทียบกับ r.avg ที่ evaluate() คืนมา (กฎข้อ 1)
  f: { co: 'SLC', whs: 'ALL', q: '', cls: [], level: [], status: [], pattern: '', supplier: [], branchOnly: false, poLate: false, usageGap: false, trend: '', auto: '', abc: '', avgOp: '', avgVal: '' },
  sort: { key: 'level', dir: 1 }, page: 0, pageSize: 100, charts: {},
};

// ---------- api ----------
// 14 ธ.ค. 2569 — เจ้าของ: "หลายหน้าข้อมูลชอบหาย ต้องอาศัย Refresh" · GET ที่สะดุดชั่วคราว (dp กำลังรับข้อมูลก้อนใหญ่จากบอท / เพิ่งเปิดใหม่ /
//   เน็ตกระตุก) ลองใหม่เองอีก 2 ครั้ง (0.8 · 2.4 วิ) ก่อนยอมแพ้ · ไม่ลองซ้ำกับ POST/PUT/DELETE และ endpoint ที่คุยกับบอท (มีตัวรอของมันเอง)
const API_NO_RETRY = /^\/api\/(doc-trace|prod-trace|ic)(\b|\/|\?)/;
async function api(path, opt = {}) {
  const method = String(opt.method || 'GET').toUpperCase(), retry = method === 'GET' && !API_NO_RETRY.test(path);
  for (let i = 0; ; i++) {
    let r;
    try { r = await fetch(path, { headers: { 'content-type': 'application/json' }, credentials: 'same-origin', ...opt, body: opt.body ? JSON.stringify(opt.body) : undefined }); }
    catch (e) { if (retry && i < 2) { await new Promise(res => setTimeout(res, 800 * (i * 2 + 1))); continue; } throw new Error('เชื่อมต่อ dp ไม่ได้ (' + (e.message || e) + ') — หน้าต่าง Start-Dashboard ยังเปิดอยู่ไหม'); }
    if (r.status === 401) { showLogin(); throw new Error('unauthorized'); }
    if (retry && i < 2 && [500, 502, 503, 504].includes(r.status)) { await new Promise(res => setTimeout(res, 800 * (i * 2 + 1))); continue; }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.message || j.error || r.statusText);
    return j;
  }
}
// 14 ธ.ค. 2569 — 🛡️ กราฟหาย (Product Move / รายวัน / รายเดือน เป็นช่องว่าง ทั้งที่ตัวเลขและตารางใต้กราฟขึ้นครบ · ต้องกด Refresh)
//   สาเหตุ (ทดลองซ้ำได้): Chart.js ใช้ "ตัวเล่นแอนิเมชันกลาง" ตัวเดียวทั้งหน้า — ถ้ากราฟใดกราฟหนึ่ง error ระหว่างวาด 1 ครั้ง
//   ตัวเล่นค้างถาวร → กราฟที่สร้างหลังจากนั้น "ทุกกราฟ" ไม่ถูกวาดเลยจนกว่าจะโหลดหน้าใหม่
//   แก้: (1) ปิดแอนิเมชันทั้งระบบ → กราฟวาดทันทีตอนสร้าง ไม่พึ่งตัวเล่นกลาง (2) ห่อ plugin ที่เขียนเอง (ตัวเลขบนแท่ง/เส้นวันนี้ …) ด้วย try/catch
//   ใช้ class ลูกของ Chart แทน window.Chart — โค้ดทุกที่ที่เรียก new Chart(...) ได้ผลเอง ไม่ต้องแก้ทีละกราฟ
(function chartGuard() {
  const C = window.Chart; if (!C || C.__dpGuard) return;
  C.defaults.animation = false;
  try { C.defaults.transitions.active.animation.duration = 0; C.defaults.transitions.resize.animation.duration = 0; } catch { }
  const safe = p => {
    if (!p || p.__safe) return p;
    const q = { __safe: true };
    for (const k of Object.keys(p)) { const f = p[k]; q[k] = typeof f !== 'function' ? f : function (...a) { try { return f.apply(this, a); } catch (e) { console.warn('[chart plugin ' + (p.id || '?') + ']', e); } }; }
    return q;
  };
  class SafeChart extends C { constructor(item, cfg = {}) { super(item, cfg && Array.isArray(cfg.plugins) ? { ...cfg, plugins: cfg.plugins.map(safe) } : cfg); } }
  SafeChart.__dpGuard = true;
  window.Chart = SafeChart;
})();
function toast(msg, ms = 2500) { const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.add('hidden'), ms); }
const isPlanner = () => S.me?.role === 'planner';

// ---------- login ----------
let pin = '';
function showLogin() { $('#login').classList.remove('hidden'); $('#app').classList.add('hidden'); pin = ''; renderPin(); }
function renderPin() { $('#pinDots').innerHTML = Array.from({ length: 6 }, (_, i) => `<span class="${i < pin.length ? 'on' : ''}"></span>`).join(''); }
function initPinPad() {
  const pad = $('#pinPad');
  pad.innerHTML = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '↵'].map(k => `<button data-k="${k}">${k}</button>`).join('');
  pad.addEventListener('click', e => { const k = e.target.closest('button')?.dataset.k; if (k) pressKey(k); });
  document.addEventListener('keydown', e => {
    if ($('#login').classList.contains('hidden')) return;
    if (/^[0-9]$/.test(e.key)) pressKey(e.key); else if (e.key === 'Backspace') pressKey('⌫'); else if (e.key === 'Enter') pressKey('↵');
  });
}
async function pressKey(k) {
  if (k === '⌫') pin = pin.slice(0, -1);
  else if (k === '↵') { if (pin.length === 6) await doLogin(); return; }
  else if (pin.length < 6) pin += k;
  renderPin();
  if (pin.length === 6) await doLogin();
}
async function doLogin() {
  try { $('#loginErr').textContent = ''; const me = await api('/api/login', { method: 'POST', body: { pin } }); S.me = me; pin = ''; renderPin(); await boot(); }
  catch (e) { $('#loginErr').textContent = e.message; pin = ''; renderPin(); }
}

// ---------- boot / data ----------
async function boot() {
  $('#login').classList.add('hidden'); $('#app').classList.remove('hidden');
  $('#teamName').textContent = S.me.team; $('#mtTeam').textContent = S.me.team + ' · ' + (isPlanner() ? 'แก้ไขได้' : 'ดูอย่างเดียว'); $('#teamRole').textContent = isPlanner() ? '· แก้ไขได้' : '· ดูอย่างเดียว'; $('#teamDot').style.background = S.me.color || '#2a78d6';
  $$('.planner-only').forEach(el => el.classList.toggle('hidden', !isPlanner()));
  // ถ้าโหลดข้อมูลไม่สำเร็จ ห้ามปล่อยให้หน้าจอดูเหมือน "ไม่มีข้อมูล" เด็ดขาด — ต้องบอกให้ชัดว่าระบบขัดข้อง
  // (18 ก.ย. 2569: D1 ชนลิมิตอ่าน/วันของแผนฟรี แล้วหน้าเว็บโชว์ 0 SKU เหมือนข้อมูลหาย เสียเวลาไล่หาสาเหตุนาน)
  try { S.dataError = null; await loadData(); }
  catch (e) { S.dataError = e.message || String(e); S.lastLoad = Date.now(); }   // softRefresh จะลองใหม่ทุก 20 วิ แล้ววาดหน้าให้เองเมื่อสำเร็จ
  api('/api/config').then(cfg => { S.config = cfg; }).catch(() => {});
  route();
}
/* 14 ธ.ค. 2569 — 🔄 รีเฟรชข้อมูลเองเบื้องหลัง (เจ้าของ: "หลายหน้าข้อมูลชอบหาย ต้องอาศัย Refresh ไม่ค่อยสะดวก")
   สาเหตุ: (1) ข้อมูลโหลดครั้งเดียวตอนเปิดหน้า — บอทส่งข้อมูลใหม่ทุกเช้าแต่หน้าที่เปิดค้างไว้ไม่รู้ (2) การ์ดในหน้า SKU (Product Move / รายวัน /
   เดือนนี้) จำผลครั้งแรกไว้ทั้งวัน แม้ครั้งแรกจะโหลดไม่สำเร็จหรือโหลดตอนบอทกำลังส่งข้อมูลครึ่งๆ กลางๆ (3) เปิดหน้าตอน dp ยังไม่พร้อม = แถบแดงค้าง
   แก้: softRefresh() — กลับมาที่แท็บหลังหายไป ≥ 5 นาที / ทุก 10 นาทีขณะเปิดดู / ทุก 20 วิ ถ้าโหลดครั้งแรกไม่สำเร็จ
   → ดึง /api/items เงียบๆ · เทียบลายเซ็นข้อมูล (dataSig) เปลี่ยน = วาดหน้าปัจจุบันใหม่ (คงตำแหน่งเลื่อน · เปิดการ์ด SKU ค้างไว้ก็เปิดใหม่ที่เดิม)
   ไม่เปลี่ยน = แค่ล้างแคชการ์ดให้โหลดสดครั้งถัดไป · ข้ามรอบถ้ากำลังพิมพ์ / มีหน้าต่างยืนยันเปิดอยู่ (ไม่ทำให้สิ่งที่กรอกหาย) · ล้มเหลว = เก็บข้อมูลเดิมไว้ */
function dataSig(d) {
  let s = 0; for (const it of d.items || []) s += (+it.soh_ekw || 0) + (+it.soh_branch || 0) + (+it.po_out_ekw || 0) * 3 + (+it.fc_next || 0) * 7;
  return [d.asOf, d.odooLast, d.lastImport && JSON.stringify(d.lastImport), JSON.stringify(d.lotsMeta || {}), JSON.stringify(d.fcMeta || {}), (d.items || []).length, Math.round(s * 100)].join('|');
}
function clearSoftCaches() {
  try { MOVES.clear(); DAILY.clear(); MTD.clear(); for (const k of Object.keys(FCH)) delete FCH[k]; } catch { }
  try { PT.data = {}; PT.recv = {}; CH.data = null; XP.cache = null; BR.data = null; } catch { }
}
let _softBusy = false;
async function softRefresh(why) {
  if (_softBusy || !S.me || $('#app').classList.contains('hidden')) return;
  const ae = document.activeElement, typing = ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && ae.type !== 'button' && ae.id !== 'fq';
  if (typing || document.querySelector('.bulk-wrap,[aria-modal="true"]')) return;   // ไว้รอบหน้า (ไม่ขยับ lastLoad)
  _softBusy = true;
  try {
    const d = await api('/api/items' + (S.showAll ? '?all=1' : ''));
    const changed = S.dataError || dataSig(d) !== S.dataSig;
    clearSoftCaches();
    if (!changed) {   // ตัวเลขหลักไม่เปลี่ยน — แต่การ์ด Product Move / รายวัน ในหน้า SKU ที่เปิดค้างอยู่ให้โหลดสดใหม่ (บอทส่งแยกชุด)
      S.lastLoad = Date.now();
      const row = S.drKey && !$('#drawer').classList.contains('hidden') ? S.rows.find(x => selKey(x.it) === S.drKey) : null;
      if (row) { renderMoves(row.it); renderDaily(row.it, row.r); }
      return;
    }
    const y = window.scrollY, dk = S.drKey && !$('#drawer').classList.contains('hidden') ? S.drKey : null, dy = dk ? $('#drawer').scrollTop : 0;
    S.dataError = null; await loadData(d);
    route(); window.scrollTo(0, y);
    if (dk) { openDrawer(dk); $('#drawer').scrollTop = dy; }
    if (why !== 'retry') toast('🔄 อัปเดตข้อมูลล่าสุดแล้ว' + (S.asOf ? ` (ข้อมูล ณ ${fmtDate(S.asOf)})` : ''), 3000);
  } catch (e) { console.warn('softRefresh', e); if (S.dataError) S.lastLoad = Date.now(); }
  finally { _softBusy = false; }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - (S.lastLoad || 0) > 5 * 60e3) softRefresh('focus'); });
setInterval(() => {
  if (document.visibilityState !== 'visible') return;
  if (S.dataError && Date.now() - (S.lastLoad || 0) > 20e3) softRefresh('retry');
  else if (Date.now() - (S.lastLoad || 0) > 10 * 60e3) softRefresh('timer');
}, 20e3);
/** 🅱️ กฎ B (13 พ.ย. 2569) — จัดกลุ่ม A ต่อบริษัท: เรียงมูลค่าใช้ 12 เดือนล่าสุด (ต้นทุน × ยอดใช้) มากไปน้อย แล้วเอา SKU ที่ทำยอดสะสมถึง 80% ของมูลค่าใช้รวม — Backtest ใช้ "20% บนของจำนวน SKU" จึงใช้ตามนั้น */
function flagAbcA(items) {
  const by = {};
  for (const it of items) {
    it.abcA = false;
    if (it.active === 'INACTIVE') continue;
    const u = (it.u || []).slice(-12).reduce((a, v) => a + (+v || 0), 0), v = u * (+it.cost || 0);
    if (!(v > 0)) continue;
    (by[it.company || 'SLC'] ||= []).push([it, v]);
  }
  for (const arr of Object.values(by)) {
    arr.sort((a, b) => b[1] - a[1]);
    const n = Math.ceil(arr.length * 0.2);
    for (let i = 0; i < n; i++) arr[i][0].abcA = true;
  }
}
async function loadData(pre) {
  const d = pre || await api('/api/items' + (S.showAll ? '?all=1' : ''));
  S.lastLoad = Date.now(); S.dataSig = dataSig(d);
  S.inactiveHint = d.inactiveHint || [];
  S.global = d.global; S.assets = d.assets || []; S.monthsBy = d.monthsBy || {}; S.asOf = d.asOf; S.items = d.items;
  try { HD.data = {}; HD.lots = {}; } catch {}   // ⚖️ สต็อกรายสาขา — โหลดใหม่ตามข้อมูลรอบใหม่
  S.lots = {}; S.lotsMeta = d.lotsMeta || null; S.fcMeta = d.fcMeta || null; S.companions = d.companions || []; S.odooLast = d.odooLast || null; S.fcAny = !!Object.keys(d.fcMeta || {}).length; S.lotsAny = !!Object.keys(d.lotsMeta || {}).length;
  for (const l of d.lots || []) { if (l.code) S.lots[`${l.company}|${l.code}`] = l; if (l.product_code) S.lots[`${l.company}|inv:${l.product_code}`] = l; }
  // "ใกล้หมดอายุ" เดิมมาจากคอลัมน์ AI ของไฟล์ Master — พอเลิกอัปโหลด Excel ค่านั้นจะค้างของเก่าไว้ตลอดกาล
  // ถ้า SKU ไหนมีข้อมูล lot จริงจาก Odoo ให้ใช้ของจริงแทน = (หมดอายุแล้วแต่ยังมีของ) + (จะหมดภายใน 90 วัน)
  // เก็บค่าเดิมไว้ที่ exp_qty_sheet เพื่อให้ยังตรวจย้อนได้ว่าตัวเลขเปลี่ยนไปจากชีทเท่าไร
  for (const it of S.items) applyPenCost(it);   // 💉 ต้นทุน/shot แทนต้นทุนต่อแท่ง เมื่อทีมเปิดใช้ (ก่อน recompute — ทุกมูลค่าใช้ it.cost)
  for (const it of S.items) {
    const l = lotsOf(it); if (!l) continue;
    it.exp_qty_sheet = it.exp_qty;
    it.exp_qty = num0(l.expired_qty) + num0(l.soon_qty);
    it.exp_src = 'lot';
    it.shelf_days = l.shelf_days ?? null;   // 🧭 เพดานยา Class M (calc.js evaluate · policy drug)
  }
  flagAbcA(S.items);   // 🅱️ กฎ B — กลุ่ม A (20% บนของมูลค่าใช้ 12 เดือน) ใช้ Max 3 เดือนคำนวณจุดสั่ง/ยอดสั่ง (calc.js peakRuleA)
  S.months = monthsOf(S.f.co) .length ? monthsOf(S.f.co) : (d.months || []);
  try { await applyPoReceived(); } catch (e) { console.warn('applyPoReceived', e); }   // 📦 27 ต.ค. 2569 — ย้าย PO ที่ทีมกด "รับของแล้ว" ไปเป็นสต็อก ก่อน recompute
  try { await applyChampions(); } catch (e) { console.warn('applyChampions', e); }   // 🏆 26 ต.ค. 2569 — ก่อน recompute ให้ตัวเลขชุดแรกถูกเลย
  recompute();
  $('#dataDate').textContent = S.asOf ? `ข้อมูล ณ ${fmtDate(S.asOf)} · ${S.months.length} เดือน` : 'ยังไม่มีข้อมูล — เปิดโปรแกรม Auto_Approve_Odoo เพื่อดึงจาก Odoo';
  $('#dataDate').title = 'เวอร์ชันโค้ดหน้าเว็บ: ' + APP_BUILD;
}
// ============================================================
//  หน่วยนับ (UoM) และขนาดบรรจุ (18 ก.ย. 2569)
// ============================================================
// ปัญหาที่แก้: ระบบนับเป็นหน่วยของ Odoo (ml / g / Unit / pc / Shot) แต่ทีมจัดซื้อสั่งเป็น "ขวด / กล่อง / แพ็ค"
// เช่น "SLC Peptide Serum (Glow Code) (Volume: 3 ml)" UoM = ml → แนะนำสั่ง 1,183 ml ซึ่งเอาไปสั่งของไม่ได้
// ต้องแปลงเป็น "≈ 395 ขวด (ขวดละ 3 ml)" ถึงจะใช้งานจริง
const UOM_LBL = {
  ml: 'มิลลิลิตร', l: 'ลิตร', g: 'กรัม', kg: 'กิโลกรัม', cc: 'ซีซี',
  pc: 'ชิ้น', pcs: 'ชิ้น', piece: 'ชิ้น', unit: 'ยูนิต (หน่วยนับของ Odoo — มักเท่ากับ 1 ขวด/1 หลอด)',
  shot: 'ช็อต (จำนวนครั้งที่ยิงได้จาก 1 หัว/1 ขวด)', tablet: 'เม็ด', capsule: 'แคปซูล',
  box: 'กล่อง', bottle: 'ขวด', tube: 'หลอด', vial: 'ไวอัล', amp: 'แอมพูล', set: 'ชุด', tip: 'หัว/ทิป',
};
function uomInfo(uom) {
  const raw = String(uom || '').trim();
  if (!raw) return { raw: '', label: '' };
  const pk = raw.match(/^pack\s*(?:of|size)?\s*([\d,]+)/i);
  if (pk) return { raw, label: `แพ็ค — 1 แพ็คมี ${fmt(+pk[1].replace(/,/g, ''))} ชิ้น (ระบบนับเป็นแพ็ค ไม่ใช่ชิ้น)`, packOf: +pk[1].replace(/,/g, '') };
  return { raw, label: UOM_LBL[raw.toLowerCase()] || '' };
}
// อ่าน "ขนาดบรรจุ" จากชื่อสินค้า — คืน {qty, unit, label, matchesUom}
// matchesUom = หน่วยในวงเล็บตรงกับ UoM ที่ระบบนับ → แปลงเป็นจำนวนขวดได้จริง
// ถ้าไม่ตรง (เช่น UoM = pc แต่ชื่อบอก Volume 3000 ml) แปลว่าตัวเลขนั้นเป็น "ความจุของภาชนะ" ไม่ใช่ตัวคูณ — โชว์เป็นข้อมูลเฉยๆ ห้ามเอาไปหาร
const PACK_RULES = [
  [/Volume:\s*([\d,]+(?:\.\d+)?)\s*(ml|l|g|kg|cc)\b/i, (m) => ({ qty: +m[1].replace(/,/g, ''), unit: m[2].toLowerCase(), label: 'ขวด' })],
  [/Volume:\s*([\d,]+(?:\.\d+)?)\s*units?\b/i, (m) => ({ qty: +m[1].replace(/,/g, ''), unit: 'unit', label: 'ขวด' })],
  [/Volume:\s*([\d,]+(?:\.\d+)?)\s*(?:SH|shots?)\b/i, (m) => ({ qty: +m[1].replace(/,/g, ''), unit: 'shot', label: 'หัว/ทิป' })],
  [/([\d,]+(?:\.\d+)?)\s*shots?\s*\/\s*tip/i, (m) => ({ qty: +m[1].replace(/,/g, ''), unit: 'shot', label: 'ทิป' })],
  [/Volume:\s*([\d,]+(?:\.\d+)?)\s*(capsules?|tablets?)\s*\/?\s*bottle/i, (m) => ({ qty: +m[1].replace(/,/g, ''), unit: m[2].toLowerCase().replace(/s$/, ''), label: 'ขวด' })],
  [/Pack\s*(?:of|size)?:?\s*([\d,]+)/i, (m) => ({ qty: +m[1].replace(/,/g, ''), unit: 'pc', label: 'แพ็ค' })],
];
function readPackFromName(name, uom) {
  const n = String(name || '');
  for (const [rx, f] of PACK_RULES) { const m = n.match(rx); if (m) { const p = f(m); if (p.qty > 0) return p; } }
  return null;
}
// ขนาดบรรจุที่ใช้จริง — ค่าที่ทีมตั้งเองมาก่อนเสมอ ถ้าไม่มีค่อยเดาจากชื่อ
function packOf(it) {
  const q = +it.pack_qty;
  if (q > 0) return { qty: q, label: String(it.pack_label || '').trim() || 'หน่วย', src: 'team' };
  const g = readPackFromName(it.name, it.uom);
  // 🔧 Shot/หัว ที่เจ้าของกำหนด (8 ต.ค. 2569: MPT 20,080 · Ulthera 2,400 · Volnewmer 3,040) มาก่อนตัวเลขในชื่อสินค้า — ทีมใส่ทับต่อ SKU ยังชนะ
  const hr = headRuleOf(it);
  if (hr && +hr.shots > 0) return { qty: +hr.shots, label: 'หัว', unit: 'shot', src: 'head', usable: true, nameQty: g ? g.qty : null };
  if (!g) {
    const u = uomInfo(it.uom);
    if (u.packOf) return { qty: 1, label: 'แพ็ค', pcsPerPack: u.packOf, src: 'uom' };
    return null;
  }
  const same = String(it.uom || '').trim().toLowerCase().replace(/s$/, '') === g.unit.replace(/s$/, '');
  return { qty: g.qty, label: g.label, unit: g.unit, src: 'name', usable: same };
}
// แปลงจำนวน (หน่วย UoM) → ข้อความ "≈ N ขวด" · คืน '' ถ้าแปลงไม่ได้อย่างมั่นใจ
function packText(it, qty, opt = {}) {
  const p = packOf(it);
  if (!p || !(qty > 0)) return '';
  if (p.src === 'uom') return opt.short ? '' : `= ${fmt(qty * p.pcsPerPack)} ชิ้น`;
  if (p.src === 'name' && !p.usable) return '';
  if (!(p.qty > 0)) return '';
  const n = qty / p.qty;
  const approx = Math.abs(n - Math.round(n)) > 0.01 ? '≈ ' : '= ';
  return `${approx}${fmt(n, n < 10 ? 1 : 0)} ${p.label}`;
}
// ป้ายหน่วยนับพร้อมคำอธิบาย + ขนาดบรรจุ — ใช้ในหัว drawer และการ์ดข้อมูลหลัก
function uomChip(it) {
  const u = uomInfo(it.uom), p = packOf(it);
  const packTxt = !p ? '' : p.src === 'uom' ? `1 แพ็ค = ${fmt(p.pcsPerPack)} ชิ้น`
    : `1 ${p.label} = ${fmt(p.qty)} ${esc(p.unit || it.uom)}`;
  const why = p && p.src === 'team' ? 'ทีมกรอกเอง' : p && p.src === 'head' ? `ตามตาราง 🔧 หัว · เครื่อง${p.nameQty && p.nameQty !== p.qty ? ` (ชื่อสินค้าเขียน ${fmt(p.nameQty)})` : ''}` : p && p.src === 'name' ? (p.usable ? 'อ่านจากชื่อสินค้า' : 'อ่านจากชื่อสินค้า — หน่วยไม่ตรงกับที่ระบบนับ จึงใช้เป็นข้อมูลเฉยๆ ไม่เอาไปหาร') : '';
  return `<span title="หน่วยที่ระบบใช้นับทุกตัวเลขในหน้านี้${u.label ? ' — ' + u.label : ''}">นับเป็น <b>${esc(u.raw || '–')}</b>${u.label ? ` <span style="opacity:.8">(${esc(u.label.split(' —')[0])})</span>` : ''}</span>${packTxt ? ` · <span title="${esc(why)}">${packTxt}${p.src !== 'team' ? ' <span style="opacity:.7">(จากชื่อ)</span>' : ''}</span>` : ''}`;
}
// เปิดช่องให้ตรวจสอบจากคอนโซลเบราว์เซอร์และจาก Playwright ได้ (app.js เป็น ES module ตัวแปรจึงไม่หลุดออก window เอง)
// ใช้ตรวจว่าการแปลงหน่วยถูกต้องไหมแบบไม่ต้องไล่คลิก เช่น  __dp.packText(__dp.S.rows[0].it, 1183)
// เป็นแค่การ "อ่าน" ไม่มีอะไรแก้ข้อมูลได้จากตรงนี้
window.__dp = { get S() { return S; }, packText, packOf, readPackFromName, uomInfo,
  // เปิดให้เทสต์/คอนโซลเรียกตัวคำนวณ KPI ได้ เพื่อพิสูจน์ว่าใช้สูตรชุดเดียวกับหน้ารายการ SKU (อ่านอย่างเดียว)
  get kpiNow() { return kpiNow; }, get promoNeeds() { return promoNeeds; },
  get promoMoney() { return promoMoney; }, get promoGrand() { return promoGrand; }, get evTotals() { return evTotals; }, get evGrand() { return evGrand; }, get PM() { return PM; }, get EV() { return EV; },
  get descOf() { return descOf; }, get avgPxOf() { return avgPxOf; }, get prDetailFields() { return prDetailFields; } };   // 23 ก.ย. 2569: ชื่อเต็ม · ราคาซื้อเฉลี่ย · ฟอร์มรายละเอียดใบ PR (อ่านอย่างเดียว)
// ปัดจำนวนที่จะสั่งให้ตรงเงื่อนไขผู้ขาย — ขั้นต่ำ (MOQ) และต้องเป็นทวีคูณ (mult)
// ⚠️ นี่ไม่ใช่ "สูตรความต้องการ" (อันนั้นอยู่ใน calc.js ที่เดียวตามกฎข้อ 1) แต่เป็นการปัดเลขตอนสั่งของ
// เดิมเขียนซ้ำอยู่ในเครื่องคิดดีลของหน้าผู้ขาย — รวมมาไว้ที่เดียวเพื่อให้ทุกหน้าปัดเหมือนกัน
function orderRound(it, qty) {
  let q = Math.max(0, +qty || 0);
  if (!q) return 0;
  const moq = +it.moq || 0, mult = +it.mult || 0;
  if (moq && q < moq) q = moq;
  if (mult > 1) q = Math.ceil(q / mult) * mult;
  return Math.ceil(q);
}
const isAutoPO = it => /^AR/i.test(String(it.class || ''));
/* 📝 หมายเหตุทีมเปลี่ยนสีได้ (2 ต.ค. 2569) — เจ้าของ: "วิกฤต แต่คุยหลังบ้านแล้วผู้บริหารไม่ให้สั่งเพราะ xxx → ใส่หมายเหตุ → status ไม่วิกฤต เป็นปกติ"
   กติกา: หมายเหตุ**ล่าสุด**ของ SKU (it.nt จาก /api/items) เลือก status OK หรือ HOLD และ manual_status ตอนนี้ยังตรงกับค่านั้น
   → สีแดง/ส้ม/เหลือง ถูกปรับเป็นเขียว + จำนวนแนะนำสั่ง = 0 · สีที่ระบบคำนวณเก็บใน r.ovrFrom และโชว์คู่กันเสมอ (ไม่ซ่อน)
   ถ้าคนเปลี่ยนช่อง "Status ที่ทีมตัดสินใจ" เป็นค่าอื่นทีหลัง = manual_status ไม่ตรง → การยกเว้นหยุดเองทันที */
const NOTE_ST = { '': 'ไม่เปลี่ยน status (จดไว้เฉยๆ)', OK: '✅ ปกติ — ไม่ต้องสั่ง', HOLD: '⛔ HOLD — ห้ามสั่ง / ชะลอ', PLAN: '🛒 PLAN — ต้องสั่ง', WAIT_PO: '⏳ WAIT_PO — รอของเข้า', PO_LATE: '⏰ PO_LATE — PO ค้าง ของไม่เข้าตามกำหนด', OVER: '📦 OVER — สต็อกเกิน', DEAD: '💤 DEAD — มีของแต่ไม่ใช้', AUTO: '↩ กลับไปใช้ status ตามระบบ' };
const NOTE_OVR = ['OK', 'HOLD'];
// 🏷️ Status ชุดเดียวทั้งเว็บ (5 พ.ย. 2569) — ตัวกรอง (ภาพรวม/รายการ SKU) และช่อง "Status ที่ทีมตัดสินใจ"/หมายเหตุ ใช้ลิสต์เดียวกัน
//    เดิมตัวกรองไม่มี HOLD (กรองของที่ทีม HOLD ไม่ได้) ส่วนช่องตั้งเองไม่มี OVER/DEAD → ลิสต์ไม่ตรงกัน
//    ระบบคำนวณเองได้: PLAN WAIT_PO PO_LATE OK OVER DEAD · HOLD มาจากทีมเท่านั้น · แก้ที่นี่จุดเดียว (+ NOTE_STATUS ใน src/index.js)
const ST_ALL = ['PLAN', 'WAIT_PO', 'PO_LATE', 'OK', 'OVER', 'DEAD', 'HOLD'];
// (6 พ.ย.: เคยลองแยก PLAN / PLAN ✎ ในตัวกรองแล้วสับสน → เลิก · ตัวกรอง ช่องตั้งเอง และหมายเหตุ ใช้ ST_ALL ลิสต์เดียวกัน ป้ายเหมือนกัน)
const NOTE_QUICK = ['ผู้บริหารไม่ให้สั่ง', 'ทีม Operation ไม่ให้สั่ง', 'ใช้ของทดแทนตัวอื่น', 'รอเลิกขาย / เลิกใช้', 'Supplier แจ้งของขาดตลาด', 'Supplier เลื่อนส่ง / PO ค้าง'];
// ⏰ วันหมดอายุของการยกเว้น (3 ต.ค. 2569) — ตั้งต้น "สิ้นเดือนนี้" · หมดแล้วกลับไปตามระบบเอง (เซิร์ฟเวอร์ล้าง manual_status + log SKU_NOTE_EXPIRED ตอนโหลด /api/items)
const NOTE_UNTIL = { eom: 'สิ้นเดือนนี้', eom1: 'สิ้นเดือนหน้า', d1: '1 วัน', d3: '3 วัน', d7: '7 วัน', d30: '30 วัน', custom: 'เลือกวันเอง…', none: 'ไม่หมดอายุ' };
const NOTE_MIGRATE_AUTHOR = 'ชีทเดิม';
function noteUntilISO(k, custom) {
  const t = new Date(Date.now() + 7 * 3600e3); const y = t.getUTCFullYear(), m = t.getUTCMonth();
  const iso = d => d.toISOString().slice(0, 10);
  if (k === 'eom') return iso(new Date(Date.UTC(y, m + 1, 0)));
  if (k === 'eom1') return iso(new Date(Date.UTC(y, m + 2, 0)));
  if (k === 'd1') return iso(new Date(t.getTime() + 1 * 864e5));
  if (k === 'd3') return iso(new Date(t.getTime() + 3 * 864e5));
  if (k === 'd7') return iso(new Date(t.getTime() + 7 * 864e5));
  if (k === 'd30') return iso(new Date(t.getTime() + 30 * 864e5));
  if (k === 'custom') return custom || '';
  return '';
}
const noteDaysLeft = until => until ? Math.round((Date.parse(until + 'T00:00:00Z') - Date.parse(thTodayISO() + 'T00:00:00Z')) / 864e5) : null;
const untilTxt = until => { if (!until) return 'ไม่หมดอายุ'; const d = noteDaysLeft(until); return `ใช้ถึง ${fmtDate(until)}${d < 0 ? ' (หมดอายุแล้ว)' : d === 0 ? ' (วันนี้วันสุดท้าย)' : ` (อีก ${d} วัน)`}`; };
const noteAuthors = () => (Array.isArray(S.global?.noteAuthors) && S.global.noteAuthors.length) ? S.global.noteAuthors : ['Vee', 'Hongta', 'Reen', 'Adinan'];
function teamOvrOf(it, manual) {
  const nt = it.nt, m = manual === undefined ? it.manual_status : (manual || null);
  return nt && NOTE_OVR.includes(nt.status) && m === nt.status && !nt.expired && !(nt.until && nt.until < thTodayISO()) ? nt : null;
}
function applyTeamOvr(it, r, manual) {
  r.ovr = null;
  const o = teamOvrOf(it, manual);
  if (!o || !['red', 'orange', 'yellow'].includes(r.level)) return r;
  r.ovr = o; r.ovrFrom = r.level; r.ovrQty = r.suggestQty; r.level = 'green'; r.suggestQty = 0; r.suggestValue = 0;
  return r;
}
function recompute() {
  const asOf = S.asOf ? new Date(S.asOf) : new Date();
  S.rows = S.items.map(it => { const r = evaluate(it, it.u, mergeSettings(S.global, it.s), asOf); return { it, r, eff: it.manual_status || r.status, custom: Object.keys(it.s || {}).length > 0 }; });
  // --- substitute groups: pool Σ demand vs Σ stock across the group ---
  S.groups = {};
  for (const x of S.rows) if (x.it.grp) (S.groups[x.it.grp] = S.groups[x.it.grp] || []).push(x);
  for (const x of S.rows) {
    const r = x.r; r.ownLevel = r.level; r.ownStatus = r.status; r.pool = null;
    const g = x.it.grp && S.groups[x.it.grp]; if (!g || g.length < 2) continue;
    const avg = g.reduce((a, y) => a + y.r.avg, 0), available = g.reduce((a, y) => a + y.r.available, 0), po = g.reduce((a, y) => a + y.r.po, 0);
    const daily = avg / 30; const covDays = daily > 0 ? available / daily : (available > 0 ? Infinity : 0); const covPO = daily > 0 ? (available + po) / daily : covDays;
    const lvl = d => avg <= 0 ? 'grey' : d < r.redDays ? 'red' : d < r.orangeDays ? 'orange' : d < r.yellowDays ? 'yellow' : d > mergeSettings(S.global, x.it.s).maxMonths * 30 ? 'blue' : 'green';
    r.pool = { avg: Math.round(avg * 10) / 10, available, po, covDays: isFinite(covDays) ? Math.round(covDays) : null, level: lvl(covDays), levelPO: lvl(covPO), members: g.map(y => y.it.code), n: g.length };
    if (mergeSettings(S.global, x.it.s).poolSubs !== false && LEVELS[r.pool.level].order > LEVELS[r.level].order) {
      r.level = r.pool.level; r.pooled = true;
      if (['green', 'yellow', 'blue'].includes(r.level)) { r.status = r.level === 'blue' ? 'OVER' : 'OK'; r.suggestQty = 0; r.suggestValue = 0; }
      x.eff = x.it.manual_status || r.status;
    }
  }
  for (const x of S.rows) applyTeamOvr(x.it, x.r);   // 📝 หมายเหตุทีม (หลังรวมกลุ่มทดแทน — ทีมตัดสินใจทีหลังสุด)
  for (const x of S.rows) applyHeadCap(x.it, x.r);   // 🔧 หัว · เครื่อง — ปัดเป็นหัวเต็ม + ไม่เกินจำนวนเครื่อง (หลังหมายเหตุทีม: ยกเว้นแล้ว = 0 อยู่แล้ว)
  // --- ABC (share of monthly usage value) × XYZ (CV) tags ---
  const act = S.rows.filter(x => x.r.avg > 0 && x.it.active !== 'INACTIVE');
  const abc = abcClassify(act.map(x => ({ x, v: x.r.avg * (x.it.cost || 0) })), 'v');
  for (const x of S.rows) { x.r.abc = null; x.r.xyz = x.r.avg > 0 ? xyzOf(x.r.stats.cv) : null; }
  for (const [o, cls] of abc) o.x.r.abc = cls;
}
const evalOf = row => row.r;


// ---------- เมนูแบ่งกลุ่ม พับ/กางได้ (30 ก.ย. 2569 — ลดความรกของเมนู 16 รายการ) ----------
// จำว่าพับกลุ่มไหนไว้ใน localStorage ของเครื่องนี้ (อ่าน/เขียนไม่ได้ก็ใช้ค่าเริ่มต้น: กาง "งานประจำวัน" กลุ่มเดียว)
const NAV_KEY = 'dp.navOpen';
(function initNavGroups() {
  let saved = null; try { saved = JSON.parse(localStorage.getItem(NAV_KEY) || 'null'); } catch {}
  if (saved) document.querySelectorAll('.sidebar nav .nav-grp').forEach(g => g.classList.toggle('closed', !saved.includes(g.dataset.grp)));
  document.addEventListener('click', e => {
    const h = e.target.closest && e.target.closest('.sidebar nav .nav-h'); if (!h) return;
    h.parentElement.classList.toggle('closed');
    const open = [...document.querySelectorAll('.sidebar nav .nav-grp:not(.closed)')].map(g => g.dataset.grp);
    try { localStorage.setItem(NAV_KEY, JSON.stringify(open)); } catch {}
  });
})();
// ---------- routing ----------
// ============================================================
//  🤖 Auto PR/PO — คะแนนความพร้อม 0–10 + เกจความคืบหน้าโปรเจกต์ (5 พ.ย. 2569)
//  เจ้าของ: "ตอนนี้ Auto ~300 จาก ~2,500 SKU (~12%) อยากดันให้เกิน 50% ภายในสิ้นปี 2026"
//  ทำไมไม่ใช้ SD อย่างเดียวแบบตัวเก่า: SD มีหน่วยตามยอดใช้ — ของใช้เดือนละ 10,000 SD 1,000 ถือว่านิ่งมาก
//    แต่ของใช้เดือนละ 10 SD 1,000 คือมั่วสุด ๆ → ต้องใช้ CV = SD ÷ ค่าเฉลี่ย (XYZ: X < 0.5 · Y 0.5–1 · Z ≥ 1)
//  และที่สำคัญกว่าความแกว่งของยอดใช้ คือ "ทายถูกไหม" (forecastability) — ของที่มีฤดูกาลชัด CV สูงแต่ทายแม่นได้
//    → ใช้ความแม่นราย SKU จาก backtest ของโมเดล ml ที่มีอยู่แล้ว (backtest_detail.json) **ไม่ต้องเทรนโมเดลใหม่**
//  หลักคัดเลือก (อุตสาหกรรม): ให้ระบบตัดสินใจเองได้เมื่อ เกิดบ่อย · พลาดแล้วเสียหายน้อย · แก้คืนได้ ·
//    ข้อมูลสะอาด · Lead time เชื่อถือได้ · ผู้ขายส่งตรง — ของที่พลาดแล้วแพง/แก้คืนยาก ให้คนดู
//  ตัวเลขทุกตัวมาจาก evaluate() (r.stats/r.lt/r.orderUpTo) + backtest + ประวัติ PO ผู้ขาย — ไม่มีสูตรใหม่ซ้อน (กฎข้อ 1)
//  **หน้านี้แค่ให้คะแนนและนับ ไม่ได้เปลี่ยน Class ใน Odoo** (Auto = Class AR* ใน Odoo ตามเดิม · isAutoPO)
// ============================================================
const AP = { tab: 'cand', band: '', q: '', sortK: 'score', sortDir: -1, page: 0,
  // ตัวหารของ % Auto (5 พ.ย. 2569): ไฟล์ทีมมี INACTIVE ราวครึ่ง ถ้านับรวมจะได้ ~12% แต่จริง ๆ ~25% ของที่ Active / ~38% ของที่มียอดใช้
  base: (() => { try { return localStorage.getItem('dp-ap-base') || 'use'; } catch { return 'use'; } })() };
const AP_BASES = { all: 'ทุกรหัส (รวม INACTIVE)', active: 'เฉพาะที่ Active', use: 'Active และมียอดใช้ (แนะนำ)' };
// น้ำหนักรวม 10 คะแนน — ปรับที่นี่จุดเดียว (เอกสารใน CLAUDE.md รอบ 24)
const AP_W = { cv: 3, reg: 1.5, ai: 2, lt: 1, vendor: 1, space: 1, risk: 0.5 };
const AP_BANDS = [
  { k: 'go',   min: 8, lbl: 'พร้อมทำ Auto ทันที', color: 'var(--good)' },
  { k: 'ok',   min: 6, lbl: 'ทำได้ (ตรวจก่อน)',  color: 'var(--blue-550)' },
  { k: 'wait', min: 4, lbl: 'ยังไม่พร้อม',        color: 'var(--warning)' },
  { k: 'no',   min: 0, lbl: 'ไม่ควรทำ',           color: 'var(--critical)' },
];
const apBand = s => AP_BANDS.find(b => s >= b.min) || AP_BANDS[AP_BANDS.length - 1];
// เส้นตรงหลายช่วง: pts = [[x, y], ...] เรียง x น้อย→มาก · นอกช่วง = ค่าปลาย
function apLerp(x, pts) {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    const [x1, y1] = pts[i - 1], [x2, y2] = pts[i];
    if (x <= x2) return y1 + (y2 - y1) * (x - x1) / (x2 - x1);
  }
  return pts[pts.length - 1][1];
}
const AP_DATA = { bt: {}, loading: false };
async function apLoad(el) {
  if (AP_DATA.loading) return; AP_DATA.loading = true;
  try {
    const cos = [...new Set(S.items.map(it => it.company || 'SLC'))];
    await Promise.all([loadVendors().catch(() => null), ...cos.map(async co => { AP_DATA.bt[co] = await loadBtCo(co).catch(() => null); })]);
  } finally { AP_DATA.loading = false; AP_DATA.ready = true; }
  if (location.hash.startsWith('#/autopo')) viewAutoPo(el);
}
function apVendorOnTime() {
  const m = {};
  for (const a of (VD.cache?.agg || [])) if (a.kind === 'PO' && a.n_rated) m[`${a.company}|${a.vendor}`] = { r: a.n_on_time / a.n_rated, n: a.n_rated };
  return m;
}
/** ให้คะแนน 1 SKU → { score, parts:{k:{v, max, txt}}, gate, flags[] } */
function apScore(x, ctx) {
  const { it, r } = x, st = r.stats || {};
  const cls = String(it.class || '').toUpperCase(), L = cls.replace(/^AR-?/, '').charAt(0);
  const parts = {}, flags = [];
  let gate = null, cap = 10;
  // ---- ประตูปิด: ไม่มีอะไรให้ทำ Auto ----
  if (!(r.avg > 0)) gate = 'ไม่มีการใช้ในช่วงที่ดู — ไม่มีอะไรให้สั่งอัตโนมัติ';
  else if (isMto(it)) gate = 'สั่งทำตามออเดอร์ (Make-to-order) — ไม่สต็อก';
  else if (L === 'S') gate = 'Class S สั่งตามเคส (แยกขนาด/รายคนไข้) — ไม่เหมาะกับ Auto';
  // ---- 1) ความนิ่งของยอดใช้: CV (ไม่ใช่ SD) · X < 0.5 · Y 0.5–1 · Z ≥ 1 ----
  const cv = r.avg > 0 ? (st.cv ?? null) : null;
  const vCv = cv === null ? 0 : apLerp(cv, [[0.25, 1], [0.5, 0.8], [1, 0.3], [1.5, 0]]);
  parts.cv = { v: vCv * AP_W.cv, max: AP_W.cv, txt: cv === null ? (r.avg > 0 ? 'ไม่มีข้อมูล' : 'ไม่มีการใช้') : `CV ${fmt(cv, 2)} · ${cv < 0.5 ? 'X นิ่ง' : cv < 1 ? 'Y แกว่ง' : 'Z มั่ว'}` };
  // ---- 2) ความสม่ำเสมอ: สัดส่วนเดือนที่มีการใช้ (Syntetos–Boylan ADI) ----
  const n = st.n || 0, nz = n ? n - (st.zeroMonths || 0) : 0, share = n ? nz / n : 0;
  parts.reg = { v: apLerp(share, [[0.4, 0], [0.75, 0.6], [1, 1]]) * AP_W.reg, max: AP_W.reg, txt: `ใช้ ${nz}/${n} เดือน${st.pattern && st.pattern !== 'none' ? ' · ' + (PATTERN_LABEL[st.pattern] || st.pattern) : ''}` };
  if (n < 6) { cap = Math.min(cap, 5); flags.push('ประวัติสั้นกว่า 6 เดือน'); }
  // ---- 3) ทายแม่นไหม: ความแม่น AI ราย SKU จาก backtest (WAPE) · ไม่มีผล → ใช้ระดับความมั่นใจ ----
  const bt = ctx.bt[it.company || 'SLC'];
  let acc = null;
  if (bt) { const rows = bt.byCode[it.code] || []; const s = rows.find(z => z.w === it.whs) || rows[0]; if (s) acc = btSkuAcc(s, 'p', bt.data.months.length); }
  if (acc !== null) parts.ai = { v: apLerp(acc, [[0.3, 0], [0.6, 0.5], [0.85, 1]]) * AP_W.ai, max: AP_W.ai, txt: `AI แม่น ${acc < 0 ? '< 0' : fmt(acc * 100, 0)}% (backtest)` };
  else { const cf = confOf(it); const v = { high: 0.8, mid: 0.5, low: 0.2, none: 0.3 }[cf.k] ?? 0.3;
    parts.ai = { v: v * AP_W.ai, max: AP_W.ai, txt: `ไม่มีผล backtest · มั่นใจ${CONF_LBL[cf.k] || '–'}` }; flags.push('ไม่มีผลทดสอบย้อนหลังรายตัว'); }
  // ---- 4) Lead time: สั้น = ระบบพลาดแล้วแก้ทันในรอบถัดไป ----
  const lt = r.ltBase ?? r.lt ?? 0;
  parts.lt = { v: apLerp(lt, [[14, 1], [30, 0.7], [60, 0.2], [90, 0]]) * AP_W.lt, max: AP_W.lt, txt: `LT ${fmt(lt)} วัน` };
  // ---- 5) ผู้ขายส่งตรงเวลา (ประวัติ PO 24 เดือนจาก Odoo) ----
  const vo = ctx.vendor[`${it.company || 'SLC'}|${(it.supplier || '').trim()}`];
  parts.vendor = vo ? { v: apLerp(vo.r, [[0.6, 0], [0.8, 0.6], [0.95, 1]]) * AP_W.vendor, max: AP_W.vendor, txt: `ส่งตรงเวลา ${fmt(vo.r * 100, 0)}% (${vo.n} ใบ)` }
                    : { v: 0.5 * AP_W.vendor, max: AP_W.vendor, txt: 'ยังไม่มีประวัติ PO', missing: true };
  // ---- 6) พื้นที่คลัง: ระดับสั่งถึงต้องใส่คลังได้ (เพดานคลัง WHS Max) ----
  const cap6 = +it.whs_max || 0, upTo = r.orderUpTo || 0;
  parts.space = cap6 > 0 ? { v: (upTo <= cap6 ? 1 : Math.max(0, cap6 / upTo)) * AP_W.space, max: AP_W.space, txt: upTo <= cap6 ? `ใส่คลังได้ (${fmt(upTo)} ≤ ${fmt(cap6)})` : `เกินเพดานคลัง ${fmt(upTo)} > ${fmt(cap6)}` }
                         : { v: 0.5 * AP_W.space, max: AP_W.space, txt: 'ยังไม่มีเพดานคลัง', missing: true };
  // ---- 7) ความเสี่ยงถ้าพลาด: ของถูก (ชั้น C) พลาดแล้วเจ็บน้อย = ปล่อยระบบได้ก่อน (CX ในตาราง ABC-XYZ) ----
  const abc = String(it.fc_abc || r.abc || '').toUpperCase().charAt(0);
  parts.risk = { v: ({ C: 1, B: 0.7, A: 0.4 }[abc] ?? 0.7) * AP_W.risk, max: AP_W.risk, txt: abc ? `ชั้น ${abc} ตามมูลค่า` : 'ไม่ทราบชั้น' };
  if (L === 'M') { cap = Math.min(cap, 7); flags.push('ยา (Class M) มีวันหมดอายุ — ต้องคุม lot'); }
  if ((+it.moq || 0) > 0 && upTo > 0 && +it.moq > upTo) flags.push(`MOQ ${fmt(+it.moq)} มากกว่าระดับสั่ง ${fmt(upTo)} — Auto จะสั่งเกินจริง`);
  let score = Object.values(parts).reduce((a, p) => a + p.v, 0);
  score = gate ? 0 : Math.min(score, cap);
  return { score: Math.round(score * 10) / 10, parts, gate, flags, auto: isAutoPO(it), missing: Object.entries(parts).filter(([, p]) => p.missing).map(([k]) => k) };
}
function apRows() {
  const ctx = { bt: AP_DATA.bt, vendor: apVendorOnTime() };
  const seen = new Map();   // รหัสเดียวหลายคลัง (EKW/TLH) นับเป็น 1 SKU — เอาแถวที่คะแนนสูงสุด
  for (const x of S.rows) {
    const it = x.it;
    if (S.f.co !== 'ALL' && (it.company || 'SLC') !== S.f.co) continue;
    if (it.active === 'INACTIVE' || isEx(it)) continue;
    const k = `${it.company || 'SLC'}|${it.code}`, s = apScore(x, ctx);
    const prev = seen.get(k);
    if (!prev || s.score > prev.s.score) seen.set(k, { x, s });
  }
  return [...seen.values()];
}
/** เกจครึ่งวงกลม (SVG ล้วน) — เข็ม = ตอนนี้ · ขีดทอง = เป้า · ขีดเขียวประ = ถ้าทำทุกตัวที่ได้ ≥ 8 */
function apGauge(cur, target, proj) {
  const W = 320, cx = 160, cy = 160, R = 125, w = 24;
  const pt = (p, rr) => { const a = Math.PI * (1 - Math.max(0, Math.min(1, p))); return [cx + rr * Math.cos(a), cy - rr * Math.sin(a)]; };
  const arc = (p0, p1, color) => { const [x0, y0] = pt(p0, R), [x1, y1] = pt(p1, R);
    return `<path d="M${x0.toFixed(1)},${y0.toFixed(1)} A${R},${R} 0 0 1 ${x1.toFixed(1)},${y1.toFixed(1)}" fill="none" stroke="${color}" stroke-width="${w}"/>`; };
  const tick = (p, color, dash, label) => { const [a, b] = pt(p, R - w / 2 - 4), [c, d] = pt(p, R + w / 2 + 6), [lx, ly] = pt(p, R + w / 2 + 20);
    return `<line x1="${a.toFixed(1)}" y1="${b.toFixed(1)}" x2="${c.toFixed(1)}" y2="${d.toFixed(1)}" stroke="${color}" stroke-width="3" ${dash ? 'stroke-dasharray="4 3"' : ''}/><text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" font-size="11" text-anchor="middle" fill="${color}" font-weight="700">${label}</text>`; };
  const [nx, ny] = pt(cur, R - 34);
  // ตัวเลขใหญ่อยู่ "ใต้" จุดหมุนเข็ม (ไม่งั้นเข็มทับตัวเลข) · viewBox เผื่อขอบบนให้ป้าย "เป้า" ไม่โดนตัด
  return `<svg viewBox="-10 -30 ${W + 20} 280" style="width:100%;max-width:380px;display:block;margin:0 auto" role="img" aria-label="Auto ตอนนี้ ${fmt(cur * 100, 0)}% เป้า ${fmt(target * 100, 0)}%">
    ${arc(0, 1, 'var(--none-bg)')}${arc(0, Math.min(cur, 1), 'var(--blue)')}
    ${proj > cur ? arc(cur, Math.min(proj, 1), 'rgba(18,163,107,.35)') : ''}
    ${tick(target, '#d4a017', false, 'เป้า ' + fmt(target * 100, 0) + '%')}
    ${proj > cur ? tick(Math.min(proj, 1), 'var(--good)', true, fmt(proj * 100, 0) + '%') : ''}
    <line x1="${cx}" y1="${cy}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="var(--ink, #1f2d33)" stroke-width="4" stroke-linecap="round"/>
    <circle cx="${cx}" cy="${cy}" r="9" fill="var(--ink, #1f2d33)"/>
    <text x="${cx}" y="${cy + 50}" font-size="36" font-weight="800" text-anchor="middle" fill="var(--blue-700)">${fmt(cur * 100, 1)}%</text>
    <text x="${cx}" y="${cy + 72}" font-size="12" text-anchor="middle" fill="var(--muted, #6b7f86)">Auto ตอนนี้ · เป้า ${fmt(target * 100, 0)}%</text>
    <text x="${cx - R}" y="${cy + 20}" font-size="10" text-anchor="middle" fill="var(--muted, #6b7f86)">0%</text>
    <text x="${cx + R}" y="${cy + 20}" font-size="10" text-anchor="middle" fill="var(--muted, #6b7f86)">100%</text>
  </svg>`;
}
const AP_COLS = [
  { key: 'score', label: 'คะแนน', num: true, get: o => o.s.score },
  { key: 'status', label: 'สถานะ', num: true, get: o => 3 - AP_BANDS.indexOf(apBand(o.s.score)) },
  { key: 'code', label: 'SKU / ชื่อ', get: o => o.x.it.code },
  { key: 'cls', label: 'Class', get: o => o.x.it.class || '' },
  { key: 'cv', label: 'ความนิ่ง (CV)', num: true, get: o => o.x.r.stats?.cv ?? 99 },
  { key: 'ai', label: 'AI แม่น', num: true, get: o => o.s.parts.ai.v },
  { key: 'lt', label: 'LT', num: true, get: o => o.x.r.ltBase ?? o.x.r.lt ?? 0 },
  { key: 'vendor', label: 'ผู้ขายตรงเวลา', num: true, get: o => o.s.parts.vendor.v },
  { key: 'space', label: 'พื้นที่คลัง', num: true, get: o => o.s.parts.space.v },
  { key: 'val', label: 'มูลค่า/ด.', num: true, get: o => (o.x.r.avg || 0) * (+o.x.it.cost || 0) },
];
// ---- นำเข้าเพดานคลัง / MOQ / ขนาดบรรจุ / VED จาก Excel (5 พ.ย. 2569) ----
// อ่านไฟล์ทีม (Master Special หรือไฟล์ตามแบบที่ขอ) → จับคู่ด้วยรหัส (SLC-MASTER-INV / รหัสสินค้า / New Inventory ID) กับบริษัทที่เลือก
// → แสดงพรีวิว "ใหม่ / เปลี่ยน / เท่าเดิม" ก่อน → กดยืนยันถึงเขียน · ช่องว่าง/0/'-' = ข้าม (ไม่ล้างค่าเดิม)
const AP_IMP_COLS = {
  code: ['รหัสสินค้า', 'SLC-MASTER-INV', 'New Inventory ID', 'Code'],
  whs_max: ['เพดานคลัง', 'Max WHS Capacity', 'WHS Max Capacity', 'WHS Max'],
  moq: ['MOQ'], pack_qty: ['ขนาดบรรจุ', 'Pack size', 'Pack'], ved: ['VED', 'VED (V/E/D)'],
};
function apImpRead(wb) {
  const norm = v => String(v ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
  for (const name of wb.SheetNames) {
    const aoa = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '', raw: true });
    for (let hr = 0; hr < Math.min(8, aoa.length); hr++) {
      const hdr = aoa[hr].map(norm), idx = {};
      for (const [k, names] of Object.entries(AP_IMP_COLS)) for (const nm of names) { const i = hdr.indexOf(norm(nm)); if (i >= 0 && idx[k] === undefined) idx[k] = i; }
      const codeCols = AP_IMP_COLS.code.map(n => hdr.indexOf(norm(n))).filter(i => i >= 0);
      if (!codeCols.length || !['whs_max', 'moq', 'pack_qty', 'ved'].some(k => idx[k] !== undefined)) continue;
      const rows = [];
      for (const r of aoa.slice(hr + 1)) {
        const keys = codeCols.map(i => String(r[i] ?? '').trim()).filter(Boolean);
        if (!keys.length) continue;
        const rec = { keys };
        for (const k of ['whs_max', 'moq', 'pack_qty']) if (idx[k] !== undefined) { const v = Number(r[idx[k]]); if (isFinite(v) && v > 0 && String(r[idx[k]]).trim() !== '') rec[k] = v; }
        if (idx.ved !== undefined) { const v = String(r[idx.ved] ?? '').trim().toUpperCase().charAt(0); if ('VED'.includes(v) && v) rec.ved = v; }
        rows.push(rec);
      }
      return { sheet: name, cols: Object.keys(idx).filter(k => k !== 'code'), rows };
    }
  }
  return null;
}
let AP_IMP = null;
async function apImportPrep(file, el) {
  const out = $('#apImpOut', el);
  try {
    if (!window.XLSX) throw new Error('ยังโหลดตัวอ่าน Excel ไม่เสร็จ ลองใหม่อีกครั้ง');
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const d = apImpRead(wb);
    if (!d) throw new Error('ไม่พบหัวคอลัมน์ที่รู้จัก — ต้องมีคอลัมน์รหัส (SLC-MASTER-INV / รหัสสินค้า) และอย่างน้อย 1 อย่างในนี้: เพดานคลัง / MOQ / ขนาดบรรจุ / VED');
    const co = S.f.co === 'ALL' ? 'SLC' : S.f.co;
    const byKey = new Map();
    for (const it of S.items) { if ((it.company || 'SLC') !== co) continue; for (const k of [it.code, it.inv_id]) if (k) { const a = byKey.get(String(k).trim()) || []; if (!a.includes(it)) a.push(it); byKey.set(String(k).trim(), a); } }
    const plan = [], stat = { whs_max: [0, 0, 0], moq: [0, 0, 0], pack_qty: [0, 0, 0], ved: [0, 0, 0] };   // [ใหม่, เปลี่ยน, เท่าเดิม]
    let nomatch = 0; const seen = new Set();
    for (const rec of d.rows) {
      const hit = rec.keys.map(k => byKey.get(k)).find(Boolean);
      if (!hit) { nomatch++; continue; }
      for (const it of hit) {
        const id = `${it.whs}|${it.code}`; if (seen.has(id)) continue; seen.add(id);
        const fields = {}; let ved = null;
        for (const k of ['whs_max', 'moq', 'pack_qty']) if (rec[k] !== undefined) {
          const old = +it[k] || 0; stat[k][old ? (old === rec[k] ? 2 : 1) : 0]++;
          if (old !== rec[k]) fields[k] = rec[k];
        }
        if (rec.ved) { const old = it.s?.ved || null; stat.ved[old ? (old === rec.ved ? 2 : 1) : 0]++; if (old !== rec.ved) ved = rec.ved; }
        if (Object.keys(fields).length || ved) plan.push({ it, fields, ved });
      }
    }
    AP_IMP = { plan, co };
    const LBL = { whs_max: 'เพดานคลัง', moq: 'MOQ', pack_qty: 'ขนาดบรรจุ', ved: 'VED' };
    out.innerHTML = `<div class="callout"><b>${esc(file.name)}</b> · แผ่น ${esc(d.sheet)} · บริษัท ${esc(co)} · พบ ${fmt(d.rows.length)} รหัส จับคู่ไม่เจอ ${fmt(nomatch)}
      <table class="tbl" style="margin:6px 0"><thead><tr><th>ช่อง</th><th class="num">ใหม่</th><th class="num">เปลี่ยนค่า</th><th class="num">เท่าเดิม</th></tr></thead><tbody>
      ${d.cols.map(k => `<tr><td>${LBL[k]}</td><td class="num">${fmt(stat[k][0])}</td><td class="num">${fmt(stat[k][1])}</td><td class="num">${fmt(stat[k][2])}</td></tr>`).join('')}</tbody></table>
      ${plan.length ? `<button class="btn btn-sm btn-primary" id="apImpGo">✅ นำเข้า ${fmt(plan.length)} แถว</button>` : '<span class="muted">ไม่มีอะไรต้องเปลี่ยน</span>'}
      <span class="muted"> ช่องว่าง / 0 / "-" ในไฟล์จะถูกข้าม ไม่ล้างค่าเดิม</span></div>`;
    $('#apImpGo', el)?.addEventListener('click', () => apImportGo(el));
  } catch (e) { out.innerHTML = `<div class="callout" style="color:var(--critical)">${esc(e.message)}</div>`; }
}
async function apImportGo(el) {
  const btn = $('#apImpGo', el), out = $('#apImpOut', el); btn.disabled = true;
  try {
    const { plan, co } = AP_IMP;
    const rows = plan.filter(p => Object.keys(p.fields).length).map(p => ({ company: p.it.company || co, whs: p.it.whs, code: p.it.code, fields: p.fields }));
    let upd = 0;
    for (let i = 0; i < rows.length; i += 400) { const r = await api('/api/items/fields-import', { method: 'POST', body: { rows: rows.slice(i, i + 400) } }); upd += r.updated || 0; }
    const byVed = { V: [], E: [], D: [] };
    for (const p of plan) if (p.ved) byVed[p.ved].push(p.it.code);
    let nv = 0;
    for (const [v, codes] of Object.entries(byVed)) if (codes.length) nv += await rvBulk({ [co]: [...new Set(codes)] }, { ved: v });
    toast(`นำเข้าแล้ว ✓ ฟิลด์ ${fmt(upd)} แถว · VED ${fmt(nv)} แถว`, 4000);
    AP_IMP = null; await loadData(); viewAutoPo(el);
  } catch (e) { btn.disabled = false; out.insertAdjacentHTML('beforeend', `<div style="color:var(--critical)">${esc(e.message)}</div>`); }
}
function viewAutoPo(el) {
  if (!AP_DATA.ready) apLoad(el);
  const allActive = apRows();
  // ตัวหาร 3 แบบ: all = Active + INACTIVE (ไม่นับ EX) · active · use = Active ที่มียอดใช้
  const seenAct = new Set(allActive.map(o => `${o.x.it.company || 'SLC'}|${o.x.it.code}`)), inact = new Set(); let autoInact = 0;
  for (const x of S.rows) { const it = x.it; if (S.f.co !== 'ALL' && (it.company || 'SLC') !== S.f.co) continue; if (isEx(it)) continue;
    const k = `${it.company || 'SLC'}|${it.code}`; if (seenAct.has(k) || inact.has(k)) continue; inact.add(k); if (isAutoPO(it)) autoInact++; }
  const useRows = allActive.filter(o => o.x.r.avg > 0);
  if (!AP_BASES[AP.base]) AP.base = 'use';
  const all = AP.base === 'use' ? useRows : allActive;
  const base = AP.base === 'all' ? allActive.length + inact.size : all.length;
  const autoN = all.filter(o => o.s.auto).length + (AP.base === 'all' ? autoInact : 0);
  const autoNoUse = allActive.filter(o => o.s.auto && !(o.x.r.avg > 0)).length;
  const cand = all.filter(o => !o.s.auto);
  const nGo = cand.filter(o => o.s.score >= 8).length, nOk = cand.filter(o => o.s.score >= 6 && o.s.score < 8).length;
  const target = (+S.global.autoTarget || 55) / 100;
  const deadline = S.global.autoDeadline || '2026-12-31';
  const cur = base ? autoN / base : 0, proj = base ? (autoN + nGo) / base : 0, proj2 = base ? (autoN + nGo + nOk) / base : 0;
  const need = Math.max(0, Math.ceil(target * base) - autoN);
  const daysLeft = Math.max(0, Math.ceil((new Date(deadline + 'T23:59:59') - new Date()) / 864e5));
  const perWeek = daysLeft > 0 ? Math.ceil(need / Math.max(daysLeft / 7, 1)) : need;
  const riskyAuto = allActive.filter(o => o.s.auto && o.s.score < 5);
  const miss = { vendor: cand.filter(o => o.s.missing.includes('vendor')).length, space: cand.filter(o => o.s.missing.includes('space')).length };
  // ---- ตาราง ----
  const q = AP.q.trim().toLowerCase();
  let list = AP.tab === 'auto' ? allActive.filter(o => o.s.auto) : AP.tab === 'risky' ? riskyAuto : AP.tab === 'all' ? all : cand;
  if (AP.band) list = list.filter(o => apBand(o.s.score).k === AP.band);
  if (q) list = list.filter(o => `${o.x.it.code} ${o.x.it.inv_id} ${o.x.it.name} ${o.x.it.supplier}`.toLowerCase().includes(q));
  const col = AP_COLS.find(c => c.key === AP.sortK) || AP_COLS[0];
  list.sort((a, b) => { const va = col.get(a), vb = col.get(b); return (col.num ? (va - vb) : String(va).localeCompare(String(vb))) * AP.sortDir || b.s.score - a.s.score; });
  const PS = AP.exportAll ? 1e9 : 100, pages = Math.max(1, Math.ceil(list.length / PS)); AP.page = Math.min(AP.page, pages - 1);
  const shown = list.slice(AP.page * PS, AP.page * PS + PS);
  const bar = s => { const b = apBand(s); return `<div style="display:flex;align-items:center;gap:6px"><b style="min-width:30px;color:${b.color}">${fmt(s, 1)}</b><div style="flex:1;min-width:60px;height:7px;background:var(--none-bg);border-radius:4px"><div style="width:${s * 10}%;height:100%;background:${b.color};border-radius:4px"></div></div></div>`; };
  const cell = (p, extra = '') => `<span class="small${p.missing ? ' muted' : ''}" title="${esc(p.txt)}">${esc(p.txt)}${extra}</span>`;
  const rowHtml = o => { const { x, s } = o, it = x.it, b = apBand(s.score);
    const why = s.gate ? `<div class="small" style="color:var(--critical)">⛔ ${esc(s.gate)}</div>` : s.flags.length ? `<div class="small muted">⚠ ${s.flags.map(esc).join(' · ')}</div>` : '';
    return `<tr class="row" data-key="${esc((it.company || 'SLC') + '|' + it.whs + '|' + it.code)}">
      <td style="min-width:110px">${bar(s.score)}</td>
      <td style="white-space:nowrap"><span class="small" style="color:${b.color};font-weight:600">${esc(b.lbl)}</span></td>
      <td><b>${esc(it.code)}</b> ${s.auto ? '<span class="tag tag-po">Auto แล้ว</span>' : ''}<div class="small muted">${esc(it.name)}</div>${why}</td>
      <td>${esc(it.class || '–')}</td>
      <td>${cell(s.parts.cv)}<br>${cell(s.parts.reg)}</td>
      <td>${cell(s.parts.ai)}</td><td>${cell(s.parts.lt)}</td><td>${cell(s.parts.vendor)}</td><td>${cell(s.parts.space)}</td>
      <td class="num small">${fmtBaht((x.r.avg || 0) * (+it.cost || 0))}</td></tr>`; };
  const th = c => `<th class="${c.num ? 'num ' : ''}sortable" data-k="${c.key}">${c.label}${AP.sortK === c.key ? (AP.sortDir > 0 ? ' ▲' : ' ▼') : ''}</th>`;
  const tab = (k, l, n) => `<button data-t="${k}" class="${AP.tab === k ? 'on' : ''}">${l} <span class="small">(${fmt(n)})</span></button>`;
  el.innerHTML = `
  <div class="page-head"><div><h2>🤖 Auto PR/PO</h2><p class="muted">คะแนนความพร้อมของแต่ละ SKU (0–10) ว่าควรเปลี่ยนเป็นสั่งอัตโนมัติไหม + ความคืบหน้าสู่เป้า ${fmt(target * 100, 0)}%</p></div>
    <div style="display:flex;gap:8px;align-items:center">${coSeg()}</div></div>
  ${AP_DATA.ready ? '' : '<div class="callout" style="margin-bottom:12px">⏳ กำลังโหลดผลทดสอบ AI รายตัว + ประวัติส่งของของผู้ขาย… (คะแนนจะอัปเดตเอง)</div>'}
  <div class="grid grid-2" style="margin-bottom:12px">
    <div class="card"><h3>🎯 ความคืบหน้าโปรเจกต์ Auto PR/PO</h3>
      ${apGauge(cur, target, proj)}
      <p class="small" style="text-align:center;margin:4px 0 0">Auto แล้ว <b>${fmt(autoN)}</b> จาก <b>${fmt(base)}</b> SKU ·
        เป้า ${fmt(target * 100, 0)}% = <b>${fmt(Math.ceil(target * base))}</b> SKU ภายใน ${fmtDate(deadline)}</p>
      <p class="small" style="text-align:center;margin:6px 0 0">นับ % จาก
        <select id="apBase">${Object.entries(AP_BASES).map(([k, l]) => `<option value="${k}"${AP.base === k ? ' selected' : ''}>${l}</option>`).join('')}</select></p>
      <p class="small muted" style="text-align:center;margin:4px 0 0">${Object.entries({ all: allActive.length + inact.size, active: allActive.length, use: useRows.length }).map(([k, n]) => `${k === AP.base ? '<b>' : ''}${AP_BASES[k].replace(/ \(.*\)$/, '')} ${fmt(n)}${k === AP.base ? '</b>' : ''}`).join(' · ')}
        ${autoNoUse ? `<br>Auto แต่ไม่มียอดใช้ ${fmt(autoNoUse)} SKU (อยู่ในแท็บ 🚨 — ควรทบทวนว่าจำเป็นต้องเป็น Auto ไหม)` : ''}</p>
      <p class="small muted" style="text-align:center;margin:4px 0 0">ขีดเขียวประ = ถ้าเปลี่ยนทุกตัวที่ได้ ≥ 8 คะแนน จะไปถึง <b style="color:var(--good)">${fmt(proj * 100, 1)}%</b>
        · รวมกลุ่ม 6–8 ด้วย = ${fmt(proj2 * 100, 1)}%</p>
      ${isPlanner() ? `<div style="display:flex;gap:8px;justify-content:center;align-items:center;margin-top:10px;flex-wrap:wrap" class="small">
        เป้า <input type="number" id="apTarget" min="1" max="100" value="${fmt(target * 100, 0)}" style="width:64px">% ·
        ภายใน <input type="date" id="apDeadline" value="${esc(deadline)}"> <button class="btn btn-sm" id="apSave">💾 บันทึกเป้า</button></div>` : ''}
    </div>
    <div class="card"><h3>📌 ต้องทำอีกเท่าไร</h3>
      <div class="kpis" style="grid-template-columns:repeat(2,minmax(0,1fr));margin:8px 0">
        <div class="kpi"><div class="l">ยังขาดอีก</div><div class="v" style="font-size:26px;font-weight:800;color:${need ? 'var(--critical)' : 'var(--good)'}">${fmt(need)} <small>SKU</small></div><div class="s small muted">เหลือเวลา ${fmt(daysLeft)} วัน</div></div>
        <div class="kpi"><div class="l">ต้องเปลี่ยนสัปดาห์ละ</div><div class="v" style="font-size:26px;font-weight:800">${fmt(perWeek)} <small>SKU</small></div><div class="s small muted">ถ้าเริ่มสัปดาห์นี้</div></div>
        <div class="kpi" data-ap="go"><div class="l" style="color:var(--good)">● พร้อมทำทันที (≥ 8)</div><div class="v" style="font-size:22px;font-weight:700">${fmt(nGo)}</div></div>
        <div class="kpi" data-ap="ok"><div class="l" style="color:var(--blue-550)">● ทำได้ ตรวจก่อน (6–8)</div><div class="v" style="font-size:22px;font-weight:700">${fmt(nOk)}</div></div>
      </div>
      ${need > nGo + nOk ? `<p class="small" style="color:var(--critical);margin:6px 0 0">⚠ ต่อให้เปลี่ยนทุกตัวที่ได้ ≥ 6 คะแนน (${fmt(nGo + nOk)} SKU) ก็ยังไม่ถึงเป้า — ขาดอีก ${fmt(need - nGo - nOk)} SKU ต้องเพิ่มข้อมูล (เพดานคลัง/ประวัติผู้ขาย) หรือทบทวนเป้า</p>` :
        `<p class="small" style="color:var(--good);margin:6px 0 0">✓ มีตัวเลือกพอถึงเป้าแล้ว — ไล่เปลี่ยนจากคะแนนสูงสุดลงมา</p>`}
      ${riskyAuto.length ? `<p class="small" style="margin:8px 0 0">🚨 <b>${fmt(riskyAuto.length)}</b> SKU เป็น Auto อยู่แล้วแต่ได้คะแนนต่ำกว่า 5 — ควรทบทวนว่าควรเป็น Auto ต่อไหม <a href="#" id="apRisky">ดูรายการ</a></p>` : ''}
      <p class="small muted" style="margin:8px 0 0">ข้อมูลที่ยังขาด (ได้คะแนนกลาง ๆ ไปก่อน): ไม่มีเพดานคลัง <b>${fmt(miss.space)}</b> SKU · ไม่มีประวัติ PO ผู้ขาย <b>${fmt(miss.vendor)}</b> SKU — กรอกเพดานคลังได้ที่การ์ด Master ในหน้ารายละเอียด SKU หรือนำเข้าทีเดียวจาก Excel</p>
      ${isPlanner() ? `<div style="margin-top:8px"><label class="btn btn-sm" id="apImpBtn">📥 นำเข้าเพดานคลัง / MOQ / ขนาดบรรจุ / VED จาก Excel<input type="file" id="apImpFile" accept=".xlsx,.xlsm" hidden></label></div><div id="apImpOut" class="small" style="margin-top:8px"></div>` : ''}
    </div>
  </div>
  <div class="card" style="margin-bottom:12px"><h3>🧮 คะแนนคิดยังไง (เต็ม 10)</h3>
    <div class="small" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:6px 16px;margin-top:6px">
      <div><b>${AP_W.cv}</b> · ความนิ่งของยอดใช้ — <b>CV</b> = SD ÷ ค่าเฉลี่ย (X &lt; 0.5 · Y 0.5–1 · Z ≥ 1) ใช้แทน SD เพราะ SD มีหน่วยตามยอดใช้</div>
      <div><b>${AP_W.ai}</b> · AI ทายแม่นไหม — ความแม่นราย SKU จากทดสอบย้อนหลัง 7 เดือน (โมเดลเดิม ไม่ต้องเทรนใหม่)</div>
      <div><b>${AP_W.reg}</b> · ความสม่ำเสมอ — ใช้กี่เดือนจาก 12 (ของที่ใช้เป็นช่วง ๆ ระบบพลาดง่าย)</div>
      <div><b>${AP_W.lt}</b> · Lead time — สั้น = พลาดแล้วแก้ทันในรอบถัดไป</div>
      <div><b>${AP_W.vendor}</b> · ผู้ขายส่งตรงเวลา — จากประวัติ PO 24 เดือน (ระบบอัตโนมัติพึ่งผู้ขายที่เชื่อถือได้)</div>
      <div><b>${AP_W.space}</b> · พื้นที่คลัง — ระดับสั่งถึงต้องไม่เกินเพดานคลัง</div>
      <div><b>${AP_W.risk}</b> · ความเสี่ยงถ้าพลาด — ของชั้น C (ถูก) พลาดแล้วเจ็บน้อย ปล่อยระบบได้ก่อน</div>
      <div class="muted">⛔ ได้ 0: ไม่มีการใช้ · Make-to-order · Class S (สั่งตามเคส) · เพดาน 7: ยา Class M · เพดาน 5: ประวัติ &lt; 6 เดือน</div>
    </div></div>
  <div class="toolbar">
    <div class="seg" id="apTabs">${tab('cand', 'ผู้สมัคร (ยังไม่ Auto)', cand.length)}${tab('auto', 'Auto แล้ว', autoN)}${tab('risky', '🚨 Auto แต่คะแนนต่ำ', riskyAuto.length)}${tab('all', 'ทั้งหมด', base)}</div>
    <select id="apBand"><option value="">ทุกช่วงคะแนน</option>${AP_BANDS.map(b => `<option value="${b.k}"${AP.band === b.k ? ' selected' : ''}>${b.lbl} (${b.min}${b.k === 'go' ? '+' : '–' + (AP_BANDS[AP_BANDS.indexOf(b) - 1]?.min ?? 10)})</option>`).join('')}</select>
    <input type="search" id="apQ" placeholder="ค้นหา รหัส / ชื่อ / ผู้ขาย…" value="${esc(AP.q)}">
  </div>
  <div class="tbl-wrap"><table class="tbl" data-xtitle="${esc(({ cand: 'ผู้สมัคร Auto', auto: 'Auto แล้ว', risky: 'Auto แต่คะแนนต่ำ', all: 'ทั้งหมด' })[AP.tab] + (AP.band ? ' · ' + apBand(AP.band === 'go' ? 9 : AP.band === 'ok' ? 7 : AP.band === 'wait' ? 5 : 0).lbl : ''))}"><thead><tr>${AP_COLS.map(th).join('')}</tr></thead>
    <tbody>${shown.map(rowHtml).join('') || '<tr><td colspan="10" class="muted">ไม่มีรายการ</td></tr>'}</tbody></table></div>
  <div class="pager"><span class="muted small">แสดง ${fmt(list.length ? AP.page * PS + 1 : 0)}–${fmt(Math.min(list.length, AP.page * PS + PS))} จาก ${fmt(list.length)} SKU</span>
    <button class="btn btn-sm" id="apPrev" ${AP.page ? '' : 'disabled'}>‹ ก่อนหน้า</button> หน้า ${AP.page + 1}/${pages} <button class="btn btn-sm" id="apNext" ${AP.page < pages - 1 ? '' : 'disabled'}>ถัดไป ›</button></div>
  <p class="small muted" style="margin-top:10px">หน้านี้ให้คะแนนและนับเท่านั้น <b>ไม่ได้เปลี่ยน Class ใน Odoo</b> — Auto = Class ที่ขึ้นต้นด้วย AR ใน Odoo ·
    นับ 1 รหัส = 1 SKU (รหัสเดียวหลายคลังนับครั้งเดียว) · ไม่นับ INACTIVE และรหัส EX* · ที่มาของตัวเลข: evaluate() ตัวเดียวกับทั้งเว็บ + backtest_detail.json + ประวัติ PO ผู้ขาย</p>`;
  bindCoSeg(el, () => { AP.page = 0; viewAutoPo(el); });
  $('#apBase', el).onchange = e => { AP.base = e.target.value; try { localStorage.setItem('dp-ap-base', AP.base); } catch {} AP.page = 0; viewAutoPo(el); };
  if ($('#apImpFile', el)) $('#apImpFile', el).onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) apImportPrep(f, el); };
  $('#apTabs', el).onclick = e => { const t = e.target.closest('button')?.dataset.t; if (!t) return; AP.tab = t; AP.page = 0; viewAutoPo(el); };
  $('#apBand', el).onchange = e => { AP.band = e.target.value; AP.page = 0; viewAutoPo(el); };
  $('#apQ', el).oninput = e => { AP.q = e.target.value; AP.page = 0; clearTimeout(AP.t); AP.t = setTimeout(() => { viewAutoPo(el); const i = $('#apQ', el); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250); };
  $$('th.sortable', el).forEach(h => h.onclick = () => { const k = h.dataset.k; AP.sortDir = AP.sortK === k ? -AP.sortDir : -1; AP.sortK = k; viewAutoPo(el); });
  $$('[data-ap]', el).forEach(k => k.onclick = () => { AP.tab = 'cand'; AP.band = k.dataset.ap; AP.page = 0; viewAutoPo(el); });
  $('#apRisky', el)?.addEventListener('click', e => { e.preventDefault(); AP.tab = 'risky'; AP.band = ''; viewAutoPo(el); });
  $('#apPrev', el).onclick = () => { AP.page--; viewAutoPo(el); };
  $('#apNext', el).onclick = () => { AP.page++; viewAutoPo(el); };
  $$('tr.row', el).forEach(tr => tr.onclick = () => openDrawer(tr.dataset.key));
  if ($('#apSave', el)) $('#apSave', el).onclick = async () => {
    const t = Math.max(1, Math.min(100, +$('#apTarget', el).value || 55)), d = $('#apDeadline', el).value || '2026-12-31';
    try { const r = await api('/api/settings', { method: 'PUT', body: { autoTarget: t, autoDeadline: d } }); S.global = r.global; toast('บันทึกเป้าแล้ว ✓'); viewAutoPo(el); } catch (e) { toast(e.message); }
  };
}

const VIEWS = { autopo: viewAutoPo, dashboard: viewDashboard, skus: viewSkus, branches: viewBranches, propose: viewPropose, promo: viewPromo, events: viewEvents, kpi: viewKpi, stats: viewStats, score: viewScore, hoard: viewHoard, mainwatch: viewMainWatch, monthplan: viewMonthPlan, potrack: viewPoTrack, doctrace: viewDocTrace, prodtrace: viewProdTrace, ic: viewIc, heads: viewHeads, clearance: viewClearance, findings: viewFindings, feedback: viewFeedback, expiry: viewExpiry, vendors: viewVendors, import: viewImport, settings: viewSettings, logs: viewLogs, guide: viewGuide };
function route() {
  const name = (location.hash.replace('#/', '') || 'dashboard').split('?')[0];
  const fn = VIEWS[name] || viewDashboard;
  $$('.sidebar nav a').forEach(a => a.classList.toggle('active', a.dataset.view === name));
  $(`.sidebar nav a[data-view="${name}"]`)?.closest('.nav-grp')?.classList.remove('closed');   // กลุ่มเมนูของหน้าที่เปิดอยู่ต้องกางเสมอ
  if ((name === 'import' || name === 'logs') && !isPlanner()) { location.hash = '#/dashboard'; return; }
  destroyCharts();
  fn($('#main'));
  if (S.dataError) $('#main').insertAdjacentHTML('afterbegin', dataErrorBanner());
  else if (!['guide', 'settings', 'import', 'logs'].includes(name)) { const b = staleBanner(name); if (b) $('#main').insertAdjacentHTML('afterbegin', b); }
  mountPageTools(name);
  window.scrollTo(0, 0);
}

/* ==========================================================================
   ⇩ Export รายงาน + 📧 ส่งเมล — ทุกหน้า (23 ก.ย. 2569)
   เจ้าของ: "ทำให้กด Export report ทุกหน้าให้ได้หน่อย พร้อมปุ่มส่งเมลด้วย"
   วิธี: แถบลอย #pageTools มุมขวาล่าง ติดตั้งใน route() หลังทุกหน้า render (ไม่ต้องแก้ทีละ view · หน้าใหม่ในอนาคตได้เอง)
   Export = อ่านสิ่งที่ "เห็นอยู่บนจอ" จาก DOM ของ #main: หัวเรื่อง/คำอธิบาย · ไทล์/การ์ดตัวเลข (.tile .fact .kpi) · ทุก <table>
     → Excel ผ่าน SheetJS (vendor/xlsx มีอยู่แล้ว): ชีต "สรุป" + 1 ชีตต่อตาราง (ชื่อจากหัวการ์ด/หัวข้อที่อยู่ใกล้ที่สุด)
     ช่องกรอก (input/select) ในตารางเอาค่าที่กรอกอยู่ · ปุ่ม/ไอคอน/sparkline ตัดทิ้ง · ตัวเลข "1,234" แปลงเป็นตัวเลขจริง
     = ตารางที่ถูกกรอง/เรียงอยู่ตอนนั้นเป๊ะ (ตัวเลขเดียวกับบนจอ — กฎข้อ 1 ไม่คำนวณใหม่)
   Email = draftMailDialog ชุดเดียวกับโปรพิเศษ/งานพิเศษ (dp ส่งเองไม่ได้ → คัดลอก / เปิดโปรแกรมอีเมล · mailto แนบไฟล์ไม่ได้ จึงบอกให้แนบไฟล์ที่ export)
     เนื้อหา = หัวเรื่อง + ไทล์ + ตาราง (ไม่เกิน 40 แถว/ตาราง) · ผู้รับตั้งต้น FOCUS_TO แก้ได้ · log POST /api/notify kind PAGE_REPORT
   ไม่แสดงที่หน้า อัปเดตข้อมูล / ตั้งค่า / คู่มือ (ไม่ใช่รายงาน) · ไม่ยิง API ตอน export (ไม่กินโควตา D1) */
const PAGE_LABEL = { autopo: 'Auto PR/PO', dashboard: 'ภาพรวม', skus: 'รายการ SKU', branches: 'การเบิกรายสาขา', propose: 'เสนอซื้อ (AI)', promo: 'โปรพิเศษ', events: 'งานพิเศษ', kpi: 'KPI', stats: 'ความแม่นของ AI', score: 'กระดานคะแนน AI', hoard: 'สาขาตุน · คลังขาด', mainwatch: 'คลังหลักใกล้หมด', monthplan: 'แผนสั่งล่วงหน้า 1 เดือน', potrack: 'Tracking PO', doctrace: 'ค้นหา PR/PO', prodtrace: 'สินค้านี้สั่งไปหรือยัง', ic: 'ซื้อขายระหว่างบริษัท', heads: 'หัว · เครื่อง',
  clearance: 'ระบายของใกล้หมดอายุ', findings: 'บันทึกสิ่งที่พบ', feedback: 'เสียงจากหน้างาน', expiry: 'วันหมดอายุ', vendors: 'ผู้ขาย', logs: 'Log การใช้งาน' };
const PAGE_TOOLS_HIDE = new Set(['import', 'settings', 'guide']);
function mountPageTools(name) {
  $('#pageTools')?.remove();
  if (PAGE_TOOLS_HIDE.has(name)) return;
  const bar = document.createElement('div'); bar.id = 'pageTools'; bar.className = 'page-tools';
  bar.innerHTML = `<button class="btn btn-sm" id="ptXlsx" title="ดาวน์โหลดสิ่งที่เห็นบนหน้านี้ (ไทล์ + ทุกตาราง ตามที่กรอง/เรียงอยู่) เป็น Excel">⇩ Export หน้านี้</button>
    <button class="btn btn-sm btn-primary" id="ptMail" title="ร่างอีเมลสรุปหน้านี้ (ระบบส่งเองไม่ได้ — เปิดโปรแกรมอีเมลให้ แนบไฟล์ Excel เอง)">📧 ส่งเมล</button>`;
  document.body.appendChild(bar);
  $('#ptXlsx').onclick = () => { try { exportPageXlsx(name); } catch (e) { toast('Export ไม่สำเร็จ: ' + e.message, 5000); } };
  $('#ptMail').onclick = () => { try { pageMailDialog(name); } catch (e) { toast('ร่างอีเมลไม่สำเร็จ: ' + e.message, 5000); } };
}
const pgText = el => (el ? el.innerText || el.textContent || '' : '').replace(/\s+/g, ' ').trim();
/** โคลนตารางแล้วทำให้เป็นข้อความล้วน: input/select → ค่าที่กรอก · ตัดปุ่ม/ไอคอน/กราฟ · <br> → " · " */
function cleanTableClone(tbl) {
  const c = tbl.cloneNode(true);
  c.querySelectorAll('input,select,textarea').forEach(i => {
    let v = i.type === 'checkbox' ? (i.checked ? '✓' : '') : i.tagName === 'SELECT' ? (i.options[i.selectedIndex]?.text || i.value) : i.value;
    i.replaceWith(document.createTextNode(v ?? ''));
  });
  c.querySelectorAll('button,svg,canvas,.spark,.caret,.caret-sp,img').forEach(x => x.remove());
  c.querySelectorAll('br').forEach(b => b.replaceWith(document.createTextNode(' · ')));
  c.querySelectorAll('th,td').forEach(td => { const t = pgText(td); td.textContent = t; });
  return c;
}
/** ชื่อของตาราง = หัวการ์ด/หัวข้อที่อยู่ก่อนหน้าใกล้ที่สุด (h2/h3/.card-head) — ไม่มี = ตารางที่ N */
function tableTitle(tbl, i) {
  if (tbl.dataset?.xtitle) return tbl.dataset.xtitle;   // หน้าที่ตั้งชื่อชีตเอง (Auto PR/PO)
  let el = tbl;
  while (el && el !== document.body) {
    let sib = el.previousElementSibling;
    while (sib) { const h = sib.matches('h2,h3,h4,.card-head') ? sib : sib.querySelector?.('h3,h2,.card-head b'); if (h && pgText(h)) return pgText(h); sib = sib.previousElementSibling; }
    el = el.parentElement;
    if (el && el.matches('.card')) { const h = el.querySelector('h3,h2'); if (h && pgText(h)) return pgText(h); }
  }
  return `ตารางที่ ${i + 1}`;
}
/** เก็บข้อมูลหน้าปัจจุบันจาก DOM: {title, sub, facts:[[label,value,note]], tables:[{title, rows:[[...]]}]} */
function collectPage(name) {
  const main = $('#main');
  const title = pgText(main.querySelector('.page-head h2')) || PAGE_LABEL[name] || pgText(main.querySelector('h2')) || name;   // หน้าภาพรวมมี hero-band 'สวัสดี ทีม…' ก่อน page-head → ใช้ชื่อหน้าแทน
  const sub = pgText(main.querySelector('.page-head p, .hero-band p'));
  const facts = [];
  main.querySelectorAll('.tile, .fact, .kpi, .prtile, .stat').forEach(t => {
    const l = pgText(t.querySelector('.l, .label')), v = pgText(t.querySelector('.n, .v, .value, .num')), sN = pgText(t.querySelector('.sub, .s'));
    if (l || v) facts.push([l, v, sN]);
  });
  const filt = [...main.querySelectorAll('.seg .on, .seg .active, .prtab.on, .chip.on, button.on')].map(pgText).filter(Boolean);
  const tables = [...main.querySelectorAll('table')].filter(t => t.querySelector('tbody tr')).map((t, i) => {
    const c = cleanTableClone(t);
    const rows = [...c.querySelectorAll('tr')].filter(tr => !tr.closest('tfoot') || true).map(tr => [...tr.children].map(td => {
      const txt = td.textContent.trim();
      const num = txt.replace(/[฿,\s]/g, '');           // "฿1,234" / "1,234.5" → ตัวเลข · อย่างอื่นคงข้อความ
      return /^-?\d+(\.\d+)?%?$/.test(num) && !/%$/.test(num) && txt !== '' ? +num : txt;
    }));
    return { title: tableTitle(t, i), rows };
  });
  return { title, sub, facts, filters: filt, tables, when: new Date(), co: S.f?.co || '' };
}
const sheetName = (t, used) => { let n = t.replace(/[\\\/\?\*\[\]:]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 28) || 'ตาราง'; let k = n, i = 2; while (used.has(k)) k = `${n} ${i++}`; used.add(k); return k; };
function exportPageXlsx(name) {
  // หน้า Auto PR/PO แบ่งหน้าละ 100 แถว แต่ Export ต้องได้ "ทุกรายการ" ตามแท็บ/ตัวกรอง/การเรียงที่เลือกอยู่ (5 พ.ย. 2569)
  if (name === 'autopo' && !AP.exportAll) {
    const main = $('#main'), keep = AP.page;
    AP.exportAll = true; viewAutoPo(main);
    try { return exportPageXlsx(name); }
    finally { AP.exportAll = false; AP.page = keep; viewAutoPo(main); }
  }
  if (!window.XLSX) throw new Error('ยังโหลดตัวสร้าง Excel ไม่เสร็จ ลองใหม่อีกครั้ง');
  const pg = collectPage(name);
  const wb = XLSX.utils.book_new(); const used = new Set();
  const head = [['Demand Planning Dashboard (SLC) — ' + pg.title], [pg.sub], [`ส่งออกเมื่อ ${pg.when.toLocaleString('th-TH')} · บริษัท ${pg.co || 'ทั้งหมด'} · โดย ${S.me?.team || ''}${pg.filters.length ? ' · ตัวกรอง: ' + pg.filters.join(' / ') : ''}`], [],
    ['ตัวเลขบนหน้า', 'ค่า', 'หมายเหตุ'], ...pg.facts, [], ['ตาราง', 'จำนวนแถว'], ...pg.tables.map(t => [t.title, Math.max(0, t.rows.length - 1)])];
  const ws0 = XLSX.utils.aoa_to_sheet(head); ws0['!cols'] = [{ wch: 44 }, { wch: 22 }, { wch: 60 }];
  XLSX.utils.book_append_sheet(wb, ws0, sheetName('สรุป', used));
  for (const t of pg.tables) {
    const ws = XLSX.utils.aoa_to_sheet([[t.title], ...t.rows]);
    ws['!cols'] = (t.rows[0] || []).map((_, i) => ({ wch: Math.min(48, Math.max(10, ...t.rows.slice(0, 60).map(r => String(r[i] ?? '').length + 2))) }));
    XLSX.utils.book_append_sheet(wb, ws, sheetName(t.title, used));
  }
  const fn = `dp_${name}_${pg.when.toISOString().slice(0, 10)}.xlsx`;
  XLSX.writeFile(wb, fn);
  toast(`ดาวน์โหลด ${fn} แล้ว (${pg.tables.length} ตาราง)`, 4000);
  return fn;
}
/** อีเมลสรุปหน้า — ข้อความล้วน อ่านใน Outlook ได้ · ตารางไม่เกิน 40 แถว (ที่เหลือบอกว่าอยู่ในไฟล์ Excel) */
function pageMailText(pg) {
  const L = [];
  L.push(`เรียน ทุกท่าน`, ``, `ทีม Finance and Demand Planning ขอส่งสรุปหน้า “${pg.title}” จาก Demand Planning Dashboard (${BOT_NAME}) ณ วันที่ ${thToday()}${pg.co ? ` · บริษัท ${COMPANY_LBL[pg.co] || pg.co}` : ''}${pg.filters.length ? ` · ตัวกรอง: ${pg.filters.join(' / ')}` : ''}`, ``);
  if (pg.sub) L.push(pg.sub, ``);
  if (pg.facts.length) { L.push(`■ ตัวเลขสำคัญ`); for (const [l, v, sN] of pg.facts) L.push(`   • ${l}: ${v}${sN ? ` (${sN})` : ''}`); L.push(``); }
  for (const t of pg.tables) {
    const body = t.rows.slice(1); if (!body.length) continue;
    L.push(`■ ${t.title} (${fmt(body.length)} แถว)`);
    const hdr = t.rows[0] || [];
    for (const r of body.slice(0, 40)) L.push(`   • ` + r.map((c, i) => (hdr[i] && c !== '' ? `${hdr[i]}: ` : '') + (typeof c === 'number' ? c.toLocaleString('en-US') : c)).filter(x => x && !/: $/.test(x)).join(' · '));
    if (body.length > 40) L.push(`   … และอีก ${fmt(body.length - 40)} แถว (ดูครบในไฟล์ Excel ที่แนบ)`);
    L.push(``);
  }
  L.push(`ไฟล์ Excel ฉบับเต็ม: กดปุ่ม “⇩ Export หน้านี้” แล้วแนบมากับอีเมลนี้`, ``, `ขอแสดงความนับถือ`, `ทีม Finance and Demand Planning`);
  return L.join('\n');
}
function pageMailDialog(name) {
  const pg = collectPage(name);
  const subject = `[${BOT_NAME}] ${pg.title}${pg.co ? ` · ${COMPANY_LBL[pg.co] || pg.co}` : ''} — ${thToday()}`;
  const body = pageMailText(pg);
  if (body.length > 60000) toast('เนื้อหายาวมาก โปรแกรมอีเมลบางตัวอาจตัด — แนะนำแนบไฟล์ Excel', 6000);
  draftMailDialog({ title: `📧 ส่งเมลสรุปหน้า “${pg.title}”`, to: [...FOCUS_TO], subject, body, kind: 'PAGE_REPORT', company: pg.co, scope: name,
    totals: { facts: pg.facts.length, tables: pg.tables.length, rows: pg.tables.reduce((a, t) => a + Math.max(0, t.rows.length - 1), 0) }, n: pg.tables.length, editableTo: true, exportBtn: () => exportPageXlsx(name) });
}
// แถบแจ้งเตือนตอนดึงข้อมูลจากเซิร์ฟเวอร์ไม่ได้ — แยกให้ชัดจากกรณี "ยังไม่มีข้อมูล"
/** 30 ก.ย. 2569 — ย้ายมารันในเครื่อง เริ่มจาก backup 10 ก.ย. → ถ้าบอทยังไม่เคยส่งข้อมูลเข้าเครื่องนี้ หลายแท็บจะดูเหมือน "ตาย"
 *  (วันหมดอายุ/ระบายของ = ไม่มี lot · เบิกรายสาขา = ไม่มี branch_json · AI = ไม่มีค่าพยากรณ์) — บอกตรงๆ ว่าขาดอะไร + ทำอะไร */
function staleBanner(name) {
  const age = S.odooLast ? (Date.now() - Date.parse(S.odooLast)) / 864e5 : null;
  const miss = [];
  if (age === null) miss.push('ข้อมูลจาก Odoo ยังไม่เคยเข้ามาในเครื่องนี้ — ตัวเลขทั้งหมดยังเป็น <b>backup 10 ก.ย. 2569</b>');
  else if (age > 2) miss.push(`ข้อมูลจาก Odoo เข้ามาล่าสุด <b>${fmtDate(S.odooLast)}</b> (${fmt(age)} วันก่อน)`);
  if (!S.lotsAny && ['expiry', 'clearance', 'dashboard', 'skus'].includes(name)) miss.push('ยังไม่มีข้อมูล lot / วันหมดอายุ → แท็บ ⏳ วันหมดอายุ และ 🏷️ ระบายของ ยังว่าง');
  if (!S.fcAny && ['propose', 'stats', 'dashboard', 'kpi', 'score'].includes(name)) miss.push('ยังไม่มีค่าพยากรณ์จากโมเดล AI → แท็บ 🛒 เสนอซื้อ (AI) ยังว่าง (ต้องรัน <code>push_to_dp.py</code>)');
  if (!miss.length) return '';
  return `<div class="callout warn" id="staleBanner" style="margin-bottom:14px"><b>⚠ ข้อมูลยังไม่ครบ</b><ul style="margin:6px 0 6px 18px;padding:0">${miss.map(m => `<li>${m}</li>`).join('')}</ul>
    <span class="small">วิธีแก้: เปิด <b>RUN.bat</b> ของ Auto_Approve_Odoo (บอทจะเปิดหน้าเว็บนี้ให้เองแล้วส่งข้อมูลเข้า) · คำสั่ง PowerShell ทั้งหมดอยู่ที่ <a href="#/guide" onclick="setTimeout(()=>document.getElementById('gdaily')?.scrollIntoView(),300)">คู่มือ → 🗓 อัปเดตข้อมูลประจำวัน</a></span></div>`;
}
function dataErrorBanner() {
  const m = String(S.dataError || '');
  const quota = /daily row read limit|exceeded D1/i.test(m);
  return `<div class="callout crit" style="margin-bottom:14px">
    <b>⚠ ตอนนี้ดึงข้อมูลจากเซิร์ฟเวอร์ไม่ได้ — ไม่ใช่ข้อมูลหาย</b>
    ${quota ? `<div style="margin-top:6px">ฐานข้อมูล <b>D1 ชนโควตาการอ่านของแผนฟรี (5 ล้านแถว/วัน)</b>
        ข้อมูลทั้งหมดยังอยู่ครบ · โควตารีเซ็ตเวลา <b>00:00 UTC = 07:00 น. ตามเวลาไทย</b>
        <div class="small" style="margin-top:4px">ระหว่างนี้ทุกหน้าจะว่าง แต่ไม่มีอะไรเสียหาย · ถ้าต้องใช้งานทันทีต้องอัปเกรดแผน Cloudflare</div></div>`
      : `<div style="margin-top:6px">ลองกดโหลดหน้าใหม่อีกครั้ง ถ้ายังไม่หายให้ส่งข้อความข้างล่างนี้ให้ผู้ดูแล</div>`}
    <div class="small muted" style="margin-top:6px"><code>${esc(m)}</code></div>
    <div style="margin-top:8px"><button class="btn btn-sm" onclick="location.reload()">↻ ลองใหม่</button>
      <a class="btn btn-sm btn-ghost" href="/api/health?db=1" target="_blank">ดูสถานะฐานข้อมูล</a></div>
  </div>`;
}
// 18 พ.ย. 2569: เดิมทำลายทุกกราฟตอนหน้าหลักวาดใหม่ (เปลี่ยนหน้า/โหลดข้อมูลรอบใหม่/รีเฟรช) → กราฟใน drawer ที่เปิดค้าง (รายเดือน/รายสัปดาห์/รายวัน/Product Move) หายเหลือแต่กรอบ
//   → ข้ามกราฟที่อยู่ใน drawer ขณะ drawer ยังเปิด (drawer ปิดเองจะ destroy ของมันอยู่แล้ว)
function destroyCharts() {
  const drOpen = !!($('#drawer') && !$('#drawer').classList.contains('hidden'));
  for (const k in S.charts) { const c = S.charts[k]; if (drOpen && c?.canvas && c.canvas.isConnected && c.canvas.closest('#drawer')) continue; c?.destroy(); delete S.charts[k]; }
}

// ---------- หัวตารางที่กดเรียงได้ (ใช้ร่วมกันทุกหน้า) ----------
// ⚠️ 19 ก.ย. 2569 (รอบเย็น): เจ้าของขอ "กด Sorting ได้หน่อย" ทั้งที่ตาราง SKU **เรียงได้อยู่แล้ว**
// ทดสอบแล้วกดหัวคอลัมน์ก็เรียงจริง — ปัญหาคือ **ไม่มีอะไรบอกว่ากดได้** (ลูกศรขึ้นเฉพาะคอลัมน์ที่เรียงอยู่)
// บทเรียน: ฟีเจอร์ที่มองไม่เห็น = ฟีเจอร์ที่ไม่มี · ทุกหัวตารางที่เรียงได้ต้องมีลูกศรจางๆ กำกับเสมอ
// ใช้คู่กับ CSS คลาส .sortable / .sorted / .sort-ind
function sortTh(key, label, cur, dir, num, title) {
  const on = cur === key;
  const ind = on ? (dir > 0 ? '▲' : '▼') : '⇅';
  return `<th data-k="${esc(key)}" class="sortable ${num ? 'num' : ''} ${on ? 'sorted' : ''}"
    title="${esc(title || 'กดเพื่อเรียงตาม' + label + ' · กดซ้ำเพื่อกลับด้าน')}">${esc(label)}<span class="sort-ind">${ind}</span></th>`;
}
/** ผูกการกดหัวตาราง — เก็บคีย์/ทิศทางไว้ใน state ที่ส่งมา แล้วเรียก cb() วาดใหม่ */
function bindSortTh(scope, state, cb, keyField = 'sort', dirField = 'dir') {
  $$('th.sortable', scope).forEach(th => th.onclick = () => {
    const k = th.dataset.k; if (!k) return;
    if (state[keyField] === k) state[dirField] *= -1; else { state[keyField] = k; state[dirField] = -1; }
    cb();
  });
}

// ---------- shared pieces ----------
function chip(level, label) { const L = LEVELS[level] || LEVELS.grey; return `<span class="chip lv-${L.key}">${esc(label || L.label)}</span>`; }
function statusTag(row) {
  const st = row.eff; const auto = row.r.status;
  const cls = st === 'PLAN' || st === 'PO_LATE' ? 'tag-crit' : st === 'WAIT_PO' ? 'tag-po' : st === 'OVER' ? 'tag-po' : st === 'DEAD' ? 'tag-warn' : '';
  const manual = row.it.manual_status ? ' title="กำหนดเองโดยทีม (ระบบแนะนำ: ' + esc(STATUS_LABEL[auto] || auto) + ')"' : '';
  return `<span class="tag ${cls}"${manual}>${esc(st === 'NONE' ? '—' : st)}</span>`;
}
/** ⚖️ ไอคอนในตาราง — สาขาตุน · คลังขาด (r.hoard จาก calc.js) */
function hoardIcon(r) {
  const h = r?.hoard; if (!h) return '';
  return ` <span class="hoard-ico" title="⚖️ สาขาตุน · คลังขาด — คลังหลักใช้ได้ ${fmt(h.mainDays)} วัน (ไม่ถึง LT) แต่สาขาถือของพอใช้ ${fmt(h.branchDays)} วัน · เกิน ${fmt(h.keepDays / 30)} เดือน = ${fmt(h.excess)} (${fmtBaht(h.excessValue)}) · ควรดึงเข้าคลัง ${fmt(h.move)}${h.poDup ? ` · มี PO ค้างซ้อน ${fmt(h.poDup)}` : ''}">⚖️</span>`;
}
function sparkline(vals, w = 96, h = 26, color = '#2eaeca') {
  if (!vals?.length) return '';
  const max = Math.max(...vals, 1); const n = vals.length; const bw = w / n;
  const bars = vals.map((v, i) => { const bh = Math.max(1, (v / max) * (h - 2)); return `<rect x="${(i * bw + 1).toFixed(1)}" y="${(h - bh).toFixed(1)}" width="${Math.max(1, bw - 2).toFixed(1)}" height="${bh.toFixed(1)}" rx="1" fill="${i === n - 1 ? color : '#bfe9f1'}"/>`; }).join('');
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">${bars}</svg>`;
}
function covBar(r) {
  if (r.covDays === null) return '<span class="muted">∞</span>';
  const max = Math.max(r.yellowDays * 1.5, 30); const pct = Math.min(100, r.covDays / max * 100);
  return `<div style="display:flex;align-items:center;gap:6px"><div class="bar" style="width:70px"><i style="width:${pct}%;background:${LEVELS[r.level].color}"></i></div><span class="tnum">${fmt(r.covMonths, 1)} ด.</span></div>`;
}
/** 20 ต.ค.: ซิลิโคนเต้านม (Mentor Smooth / Motiva) = Make-to-order — LT สั้น ของแพง ไม่สต็อก → ซ่อนจากรายการ SKU (ติ๊กเปิด/ปิดได้ จำค่าในเครื่อง) */
const MTO_PATS = ['mentor', 'motiva'];
const isMto = it => { const n = String(it?.name || '').toLowerCase(); return MTO_PATS.some(p => n.includes(p)); };
// 20 ต.ค. 2569: รหัสขึ้นต้น EX (ค่าใช้จ่าย/ของไม่ใช่สต็อก) — เจ้าของไม่ดู · ติ๊กซ่อนได้ในหน้าเสนอซื้อ (AI) + ตาม PO (ค่าเริ่มต้น = ซ่อน)
const isEx = it => /^EX/i.test(String(it?.inv_id || it?.code || '').trim()) || /^EX/i.test(String(it?.code || '').trim());
const exHide = () => { try { return localStorage.getItem('dp-hide-ex') !== '0'; } catch { return true; } };
// 🏷️ 13 พ.ย. 2569 — ตัวกรอง Class หน้าเสนอซื้อ (AI): ซ่อน Class ที่ไม่สั่ง (ค่าเริ่มต้น E + Assembly) · เก็บในเครื่อง (localStorage dp-pr-clsoff)
const clsKey = it => String(it.class || '').trim().toUpperCase() || '(ไม่มี Class)';
const clsOffSet = () => { try { const v = localStorage.getItem('dp-pr-clsoff'); return new Set(v === null ? ['E', 'ASSEMBLY'] : JSON.parse(v)); } catch { return new Set(['E', 'ASSEMBLY']); } };
const clsOff = it => clsOffSet().has(clsKey(it));
const mtoHide = () => { try { return localStorage.getItem('dp-hide-mto') !== '0'; } catch { return true; } };   // ค่าเริ่มต้น = ซ่อน
// 🔢 ตัวกรองตัวเลข AVG/ด. (2 พ.ย. 2569 · เจ้าของ: "ขอตัว Filter Avg/ด เพิ่มหน่อย ว่า >, < หรือ Not Equal")
//   เทียบกับ r.avg ซึ่ง evaluate() ปัดมาแล้ว 1 ตำแหน่ง → "เท่ากับ/ไม่เท่ากับ" ใช้ค่าคลาด 0.05 (ครึ่งหนึ่งของ 0.1)
//   ไม่งั้น 0.2 ที่จริงเป็น 0.15000000000000002 จะไม่มีวันเท่ากับเลขที่พิมพ์ — กับดักเลขทศนิยมมาตรฐาน
const AVG_OPS = [['gt', '>', 'มากกว่า'], ['gte', '≥', 'มากกว่าหรือเท่ากับ'], ['lt', '<', 'น้อยกว่า'],
                 ['lte', '≤', 'น้อยกว่าหรือเท่ากับ'], ['eq', '=', 'เท่ากับ'], ['ne', '≠', 'ไม่เท่ากับ']];
const AVG_EPS = 0.05;
function avgPass(avg, op, val) {
  if (!op || val === '' || val === null || val === undefined) return true;
  const v = +val; if (!isFinite(v)) return true;
  const x = +avg || 0;
  switch (op) {
    case 'gt':  return x > v;
    case 'gte': return x >= v - AVG_EPS;
    case 'lt':  return x < v;
    case 'lte': return x <= v + AVG_EPS;
    case 'eq':  return Math.abs(x - v) < AVG_EPS;
    case 'ne':  return Math.abs(x - v) >= AVG_EPS;
    default:    return true;
  }
}
function filteredRows(forSkus = false) {
  const f = S.f; const hideMto = forSkus && mtoHide(); const q = f.q.trim().toLowerCase();
  return S.rows.filter(({ it, r, eff }) => {
    if (f.co !== 'ALL' && (it.company || 'SLC') !== f.co) return false;
    if (hideMto && isMto(it)) return false;
    if (forSkus && exHide() && isEx(it)) return false;   // ☑ 25 ต.ค. 2569: ซ่อนรหัส EX* (ตั้งค่าเดียวกับหน้าเสนอซื้อ/ตามของ)
    if (f.whs !== 'ALL' && it.whs !== f.whs) return false;
    if (f.cls.length && !f.cls.includes(it.class)) return false;
    if (f.level.length && !f.level.includes(r.level)) return false;
    if (f.status.length && !f.status.includes(eff)) return false;
    if (f.pattern && r.stats.pattern !== f.pattern) return false;
    if (f.trend && r.stats.trend !== f.trend && r.stats.spike !== f.trend) return false;
    if (f.supplier.length && !f.supplier.includes(it.supplier)) return false;
    if (f.branchOnly && !(r.sohMain === 0 && r.sohBranch > 0)) return false;
    if (f.poLate && !poDueInfo(it, r)?.late) return false;
    if (f.teamOvr && !teamOvrOf(it)) return false;
    if (f.hoard && !r.hoard) return false;
    if (f.usageGap && !usageGap(r).any) return false;
    if (f.auto === 'auto' && !isAutoPO(it)) return false;
    if (f.auto === 'manual' && isAutoPO(it)) return false;
    if (f.conf) { const k = confOf(it).k; if (f.conf === 'good' ? !(k === 'high' || k === 'mid') : k !== f.conf) return false; }   // 🎯 25 ต.ค. 2569
    if (f.abc && (r.abc + r.xyz) !== f.abc) return false;
    if (!avgPass(r.avg, f.avgOp, f.avgVal)) return false;   // 🔢 AVG/ด. (2 พ.ย. 2569)
    if (forSkus && q && !(`${it.code} ${it.inv_id} ${it.name} ${it.supplier}`.toLowerCase().includes(q))) return false;   // คำค้นเป็นของหน้า SKU เท่านั้น — หน้าภาพรวมไม่มีช่องค้นหา ห้ามกรองซ่อนด้วยคำค้นเก่า (20 ต.ค.)
    return true;
  });
}
// เดือนที่มีข้อมูลของแต่ละบริษัท — SLC เก็บมา 12 เดือน ส่วน Lumie เพิ่งเริ่ม (ดู settings.monthsBy ฝั่ง server)
function monthsOf(co) {
  const by = S.monthsBy || {};
  if (co && co !== 'ALL' && by[co]) return by[co];
  // "ทั้งหมด" หรือยังไม่รู้บริษัท → ใช้ชุดที่ยาวที่สุดเป็น label กลาง (กราฟต่อ SKU ใช้ของบริษัทตัวเองอยู่แล้ว)
  const all = Object.values(by).filter(a => a?.length);
  return all.sort((a, b) => b.length - a.length)[0] || S.months || [];
}
const COMPANY_LBL = { SLC: 'SLC', Lumie: 'Lumie' };
function companies() { return uniq(S.items.map(i => i.company || 'SLC')); }
/** แถบเลือกบริษัท — ขึ้นเฉพาะตอนที่มีข้อมูลมากกว่า 1 บริษัทในระบบ (ก่อน import Lumie จะไม่มีอะไรเปลี่ยน) */
function coSeg() {
  const keys = companies();
  if (keys.length < 2) return '';
  return `<div class="seg co-seg" id="coSeg" title="เลือกบริษัทที่จะดู">${[...keys.map(k => [k, COMPANY_LBL[k] || k]), ['ALL', 'ทั้ง 2 บริษัท']]
    .map(([k, l]) => `<button data-k="${k}" class="${S.f.co === k ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>`;
}
function bindCoSeg(el, cb) {
  $('#coSeg', el)?.addEventListener('click', e => {
    const k = e.target.dataset.k; if (!k) return;
    S.f.co = k; S.months = monthsOf(k); S.page = 0; cb();
  });
}
function whsSeg(onChange) {
  const LBL = { EKW: 'คลัง EKW', TLH: 'รพ. TLH', Both: 'ทั้งสอง', 'ยาควบคุม': 'ยาควบคุม', INACTIVE: 'Inactive' };
  const keys = uniq(S.rows.map(x => x.it.whs)).filter(k => k !== 'INACTIVE' || S.showAll);
  return `<div class="seg" id="whsSeg">${[['ALL', 'ทั้งหมด'], ...keys.map(k => [k, LBL[k] || k])].map(([k, l]) => `<button data-k="${k}" class="${S.f.whs === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
}
function bindWhsSeg(el, cb) { $('#whsSeg', el)?.addEventListener('click', e => { const k = e.target.dataset.k; if (!k) return; S.f.whs = k; cb(); }); }
function selectOpts(list, cur, all = 'ทั้งหมด') { return `<option value="">${all}</option>` + list.map(v => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(v)}</option>`).join(''); }
const uniq = (arr) => [...new Set(arr.filter(Boolean))].sort();

// ---------- multi-select filter dropdown (checkbox popover) ----------
let openMsfId = null;
function msDropdown(id, options, selected, allLabel) {
  const opts = options.map(o => typeof o === 'string' ? { value: o, label: o } : o);
  const label = !selected.length ? allLabel : selected.length === 1 ? (opts.find(o => o.value === selected[0])?.label ?? selected[0]) : `${allLabel.replace(/^ทุก\s*/, '')} (${selected.length})`;
  return `<div class="msf" data-msf-id="${esc(id)}">
    <button type="button" class="btn msf-btn"><span class="msf-label">${esc(label)}</span> <span class="msf-caret">▾</span></button>
    <div class="msf-pop ${openMsfId === id ? '' : 'hidden'}">
      <label class="msf-opt msf-all"><input type="checkbox" data-all ${!selected.length ? 'checked' : ''}> <b>${esc(allLabel)}</b></label>
      ${opts.map(o => `<label class="msf-opt"><input type="checkbox" value="${esc(o.value)}" ${selected.includes(o.value) ? 'checked' : ''}> ${o.dot ? `<i class="msf-dot" style="background:${o.dot}"></i>` : ''}${esc(o.label)}</label>`).join('')}
    </div>
  </div>`;
}
/** wires one msDropdown up: key = field name on `f` (an array), onChange = called after every change (re-render results) */
function bindMsf(el, id, f, key, allLabel, opts, onChange) {
  const box = el.querySelector(`.msf[data-msf-id="${id}"]`); if (!box) return;
  const btn = box.querySelector('.msf-btn'), pop = box.querySelector('.msf-pop'), labelEl = box.querySelector('.msf-label');
  const allCb = pop.querySelector('[data-all]'); const itemCbs = [...pop.querySelectorAll('input[type=checkbox]:not([data-all])')];
  const refreshLabel = () => { const sel = f[key]; labelEl.textContent = !sel.length ? allLabel : sel.length === 1 ? (opts.find(o => (o.value ?? o) === sel[0])?.label ?? sel[0]) : `${allLabel.replace(/^ทุก\s*/, '')} (${sel.length})`; };
  btn.onclick = e => { e.stopPropagation(); const willOpen = openMsfId !== id; $$('.msf-pop').forEach(p => p.classList.add('hidden')); openMsfId = willOpen ? id : null; if (willOpen) pop.classList.remove('hidden'); };
  pop.onclick = e => e.stopPropagation();
  allCb.onchange = () => { f[key] = []; itemCbs.forEach(cb => cb.checked = false); allCb.checked = true; refreshLabel(); onChange(); };
  itemCbs.forEach(cb => cb.onchange = () => {
    if (cb.checked) { if (!f[key].includes(cb.value)) f[key].push(cb.value); }
    else f[key] = f[key].filter(v => v !== cb.value);
    allCb.checked = f[key].length === 0;
    refreshLabel(); onChange();
  });
}

// ============================================================
//  VIEW: Dashboard
// ============================================================
// ---------- ตัวกรองเพิ่มเติม (พับเก็บได้) — 30 ก.ย. 2569 ----------
// เจ้าของ: "UI มันดู complicate ไปหน่อย" → แถวบนเหลือแค่ตัวกรองที่ใช้บ่อย (บริษัท · คลัง · สี · Class/Status/ค้นหา)
// ที่เหลือพับไว้ใต้ปุ่ม "ตัวกรองเพิ่มเติม (N)" · N = จำนวนตัวกรองที่ตั้งอยู่ในแถวที่พับ · มีค่าติดอยู่ = เปิดให้เองเสมอ (กันกรองอยู่แล้วมองไม่เห็น)
// ไม่ได้ตัดตัวกรองไหนทิ้ง (กฎ: อย่าเอาของออกโดยไม่ถามเจ้าของ) · จำสถานะเปิด/ปิดไว้ใน S.adv ระหว่างที่เปิดหน้าอยู่
const avgFilterOn = f => !!(f.avgOp && f.avgVal !== '' && f.avgVal !== null && f.avgVal !== undefined);
const skuAdvCount = f => [f.pattern, f.trend, f.supplier.length, f.auto, f.conf, f.branchOnly, f.poLate, f.usageGap, f.abc, f.teamOvr, f.hoard, avgFilterOn(f)].filter(Boolean).length;
const dashAdvCount = () => [S.f.cls.length, S.f.status.length, S.f.supplier.length, S.f.auto, S.showAll, S.f.abc, S.f.usageGap, S.f.poLate, S.f.teamOvr, S.f.hoard, avgFilterOn(S.f)].filter(Boolean).length;
const advOpen = (page, n) => n > 0 || !!(S.adv && S.adv[page]);
const advToggle = (page, n) => `<button class="btn btn-sm adv-btn${advOpen(page, n) ? ' on' : ''}" id="advBtn" title="แสดง/ซ่อนตัวกรองที่ใช้ไม่บ่อย">⚙ ตัวกรองเพิ่มเติม<span class="adv-n${n ? '' : ' hidden'}">${n}</span> <span class="caret">${advOpen(page, n) ? '▴' : '▾'}</span></button>`;
function bindAdvToggle(el, page) {
  const b = $('#advBtn', el), box = $('#advF', el); if (!b || !box) return;
  b.onclick = () => { const open = box.classList.toggle('hidden') === false; S.adv = { ...(S.adv || {}), [page]: open }; b.classList.toggle('on', open); b.querySelector('.caret').textContent = open ? '▴' : '▾'; };
}
function updAdvCount(el, n) { const c = $('#advBtn .adv-n', el); if (c) { c.textContent = n; c.classList.toggle('hidden', !n); } }

function viewDashboard(el) {
  const rows = filteredRows();
  const cnt = Object.fromEntries(LEVEL_KEYS.map(k => [k, rows.filter(x => x.r.level === k).length]));
  const plan = rows.filter(x => x.eff === 'PLAN');
  const planValue = plan.reduce((a, x) => a + (x.r.suggestValue || 0), 0);
  const waitPO = rows.filter(x => x.eff === 'WAIT_PO');
  const dead = rows.filter(x => x.eff === 'DEAD'); const deadValue = dead.reduce((a, x) => a + x.r.value, 0);
  const over = rows.filter(x => x.r.level === 'blue'); const overValue = over.reduce((a, x) => a + x.r.value, 0);
  const exp = rows.filter(x => x.r.expQty > 0);
  const invValue = rows.reduce((a, x) => a + x.r.value, 0);
  // rank by impact: red first, then monthly usage value (AVG × cost), then usage volume, then coverage
  const impact = x => x.r.avg * (x.it.cost || 0);
  const critical = rows.filter(x => x.r.level === 'red' || x.r.level === 'orange').sort((a, b) => LEVELS[a.r.level].order - LEVELS[b.r.level].order || impact(b) - impact(a) || b.r.avg - a.r.avg || (a.r.covDays ?? 9e9) - (b.r.covDays ?? 9e9)).slice(0, 15);
  const spikes = rows.filter(x => x.r.stats.spike === 'spike' && x.r.avg >= 2 && x.r.stats.last >= 5).sort((a, b) => b.r.stats.lastRatio - a.r.stats.lastRatio).slice(0, 8);
  const runOutSoon = rows.filter(x => x.r.covDays !== null && x.r.covDays <= 30 && x.r.avg > 0).length;
  const poDue = rows.map(x => poDueInfo(x.it, x.r)).filter(Boolean);
  const poLateN = poDue.filter(d => d.late).length;
  const poNearN = poDue.filter(d => !d.late && d.days <= 3).length;
  // ✎ ทีมยกเว้นด้วยหมายเหตุ (3 ต.ค. 2569) — นับทุกตัวที่การยกเว้นยังมีผล · แยกตัวที่ระบบคำนวณได้แดง/ส้ม/เหลือง + ตัวที่จะหมดอายุใน 7 วัน
  const ovrRows = rows.filter(x => teamOvrOf(x.it));
  const ovrRisk = ovrRows.filter(x => x.r.ovr).length;
  const ovrSoon = ovrRows.filter(x => x.it.nt.until && noteDaysLeft(x.it.nt.until) <= 7).length;
  const ovrNoEnd = ovrRows.filter(x => !x.it.nt.until).length;
  // ⚖️ สาขาตุน · คลังขาด (5 ต.ค. 2569) — r.hoard จาก calc.js evaluate (ตัวเดียวกับทั้งเว็บ)
  const hoardRows = rows.filter(x => x.r.hoard && !(mtoHide() && isMto(x.it)));
  const hoardVal = hoardRows.reduce((a, x) => a + x.r.hoard.excessValue, 0);
  const hoardPo = hoardRows.filter(x => x.r.hoard.poDup > 0);
  const hoardPoVal = hoardPo.reduce((a, x) => a + x.r.hoard.poDupValue, 0);
  const gaps = rows.map(x => usageGap(x.r));
  const gapAvgN = gaps.filter(g => g.avgGap).length;
  const gapMaxN = gaps.filter(g => g.maxGap).length;
  const noStock = rows.filter(x => x.r.avg > 0 && x.r.sohAll === 0 && x.r.po === 0);
  const dq = noStock.length > rows.length * 0.1 ? `<div class="callout warn" style="margin-bottom:14px">⚠ <b>ตรวจสอบข้อมูล:</b> ${noStock.length} SKU มีการใช้ทุกเดือนแต่ SOH = 0 ทุกที่เก็บและไม่มี PO (${noStock.filter(x => x.it.whs === 'TLH').length} รายการเป็น TLH) — ควรตรวจสอบว่า SOH ในไฟล์ครบทุกที่เก็บหรือไม่ (รายการเหล่านี้ถูกจัดเป็นวิกฤต) <a href="#/skus" data-nostock>ดูรายการ</a></div>` : '';

  const scored = rows.filter(x => x.r.avg > 0); const health = scored.length ? Math.round(scored.filter(x => ['green', 'yellow'].includes(x.r.level)).length / scored.length * 100) : 0;
  el.innerHTML = `
  <div class="hero-band"><div><h2>สวัสดี ทีม ${esc(S.me.team)} ✨</h2><p>วันนี้มี <b>${plan.length}</b> SKU ที่ต้องเปิด PR/PO และ <b>${critical.length ? rows.filter(x => x.r.level === 'red').length : 0}</b> SKU วิกฤต · ข้อมูล ณ ${fmtDate(S.asOf)}</p></div><div class="score"><b>${health}%</b><span>Stock health (SKU ที่พอใช้)</span></div></div>
  <div class="page-head"><div><h2>ภาพรวมสถานะสต็อก</h2><p class="muted">${rows.length.toLocaleString()} SKU${S.showAll ? ' (รวม INACTIVE)' : ' (เฉพาะ ACTIVE)'}${S.f.level.length || S.f.status.length || S.f.cls.length || S.f.supplier.length ? ' · กรองอยู่' : ''}</p></div>
    <div class="toolbar" style="margin:0">${coSeg()}${whsSeg()}
      ${msDropdown('dLevel', LEVEL_KEYS.map(k => ({ value: k, label: LEVELS[k].label, dot: LEVELS[k].color })), S.f.level, 'ทุกสี')}
      ${advToggle('dashboard', dashAdvCount())}
      <button class="btn btn-sm btn-ghost" id="fClear">ล้าง</button></div></div>
  <div class="toolbar adv-filters${advOpen('dashboard', dashAdvCount()) ? '' : ' hidden'}" id="advF">
      ${msDropdown('dCls', uniq(S.rows.map(x => x.it.class)), S.f.cls, 'ทุก Class')}
      ${msDropdown('dStatus', ST_ALL, S.f.status, 'ทุก Status')}
      ${msDropdown('dSup', uniq(S.rows.map(x => x.it.supplier)), S.f.supplier, 'ทุก Supplier')}
      <select id="fAutoD"><option value="">Auto PO + ทั่วไป</option><option value="manual" ${S.f.auto === 'manual' ? 'selected' : ''}>เฉพาะ non-Auto PO</option><option value="auto" ${S.f.auto === 'auto' ? 'selected' : ''}>เฉพาะ Auto PO</option></select>
      <select id="fActive"><option value="0" ${!S.showAll ? 'selected' : ''}>เฉพาะ ACTIVE</option><option value="1" ${S.showAll ? 'selected' : ''}>รวม INACTIVE</option></select>
      ${S.f.abc ? `<span class="tag tag-po" title="ตัวกรอง ABC×XYZ ที่ยังติดอยู่">ABC×XYZ = ${esc(S.f.abc)} <a href="#" id="fAbcClearD">×</a></span>` : ''}
      ${S.f.usageGap ? '<span class="tag tag-po">📦 คลังน้อยกว่าการใช้ <a href="#" id="fGapClearD">×</a></span>' : ''}
      ${S.f.poLate ? '<span class="tag tag-po">⏰ PO เกินกำหนดส่ง <a href="#" id="fPoClearD">×</a></span>' : ''}
      ${S.f.teamOvr ? '<span class="tag tag-po">✎ ทีมยกเว้นอยู่ <a href="#" id="fOvrClearD">×</a></span>' : ''}
      ${S.f.hoard ? '<span class="tag tag-po">⚖️ สาขาตุน · คลังขาด <a href="#" id="fHoardClearD">×</a></span>' : ''}
  </div>
  ${dq}${S.rows.length || S.dataError ? '' : '<div class="callout warn">ยังไม่มีข้อมูลในระบบ — เปิดโปรแกรม <b>Auto_Approve_Odoo</b> บนเครื่องที่ล็อกอิน Odoo ไว้ ข้อมูลจะถูกส่งเข้ามาเองภายในไม่กี่วินาที (ถ้าจำเป็นจริงๆ ยังนำเข้าจากไฟล์ได้ที่หน้า "ตั้งค่า")</div>'}
  <div class="tiles">
    ${LEVEL_KEYS.map(k => `<div class="tile" data-level="${k}" style="--tile-color:${LEVELS[k].color}"><div class="n">${cnt[k].toLocaleString()}</div><div class="l">${LEVELS[k].label}</div><div class="sub">${tileHint(k)}</div></div>`).join('')}
  </div>
  <div class="kpis">
    <div class="kpi" data-go="teamOvr=1" title="SKU ที่ทีมใส่หมายเหตุให้เป็น ✅ ปกติ หรือ ⛔ HOLD และการยกเว้นยังไม่หมดอายุ — กดเพื่อดูรายการในหน้ารายการ SKU"><div class="n">${ovrRows.length} <small class="muted">SKU</small></div><div class="l">✎ ทีมยกเว้นอยู่ · ระบบว่าวิกฤต/ใกล้หมด <b>${ovrRisk}</b> · หมดอายุใน 7 วัน <b>${ovrSoon}</b>${ovrNoEnd ? ` · ไม่มีวันหมดอายุ <b>${ovrNoEnd}</b>` : ''}</div></div>
    <div class="kpi" data-go="hoard=1" title="คลังหลักเหลือใช้ไม่ถึง Lead time แต่สาขาถือของไว้เกิน ${fmt(S.global.hoardMonths ?? 2)} เดือนของการใช้ — ควรดึงของคืน/โอนระหว่างสาขาก่อนสั่งซื้อ · กดเพื่อดูรายการ"><div class="n">${hoardRows.length} <small class="muted">SKU</small></div><div class="l">⚖️ สาขาตุน · คลังขาด · ของเกินที่สาขา ≈ <b>${fmtBaht(hoardVal)}</b>${hoardPo.length ? ` · มี PO ค้างซ้อน <b>${hoardPo.length}</b> ตัว (${fmtBaht(hoardPoVal)})` : ''}</div></div>
    <div class="kpi" data-go="status=PLAN"><div class="n">${plan.length} <small class="muted">SKU</small></div><div class="l">ต้อง PLAN สั่งซื้อ · มูลค่าที่แนะนำ ≈ <b>${fmtBaht(planValue)}</b></div></div>
    <div class="kpi" data-go="status=WAIT_PO"><div class="n">${waitPO.length} <small class="muted">SKU</small></div><div class="l">รอส่ง (มี PO ค้าง) · หมดภายใน 30 วัน: <b>${runOutSoon}</b> SKU</div></div>
    <div class="kpi" data-go="status=DEAD"><div class="n">${fmtBaht(deadValue + overValue)}</div><div class="l">เงินจมใน Dead stock (${dead.length}) + สต็อกเกิน (${over.length}) · สต็อกรวม ${fmtBaht(invValue)}</div></div>
    <div class="kpi" data-go="poLate=1" title="นับเฉพาะ SKU ที่มี PO ค้างส่งจริง (PO Outstanding > 0) และ วันที่สั่ง + Lead time เลยวันนี้แล้ว"><div class="n">${poLateN} <small class="muted">SKU</small></div><div class="l">⏰ PO เกินกำหนดส่ง — ควรตาม vendor · ใกล้ครบกำหนด (≤3 วัน): <b>${poNearN}</b> SKU</div></div>
    <div class="kpi" data-go="usageGap=1" title="เทียบกับของในคลังหลักเท่านั้น (SOH WHS = EKW + TLH) ไม่นับของที่สาขา/PHM · AVG = ค่าเฉลี่ยการใช้ต่อเดือน · MAX = เดือนที่ใช้เยอะที่สุดในช่วงที่ดู"><div class="n">${gapAvgN} <small class="muted">SKU</small></div><div class="l">📦 ของในคลังน้อยกว่าการใช้ 1 เดือน (AVG &gt; SOH WHS) · ไม่พอถ้าเจอเดือนพีค (MAX): <b>${gapMaxN}</b> SKU</div></div>
  </div>
  <div class="grid grid-2">
    <div class="card"><h3>🔥 ต้องจัดการก่อน (15 อันดับ) <span class="small muted">เรียงตามมูลค่าการใช้</span></h3><div class="tbl-wrap"><table><thead><tr><th>สถานะ</th><th>SKU</th><th class="num">AVG/ด.</th><th class="num">คงเหลือ</th><th class="num">เหลือใช้</th><th class="num">LT</th><th class="num">แนะนำสั่ง</th></tr></thead><tbody>
      ${critical.map(x => `<tr class="row" data-key="${x.it.company || 'SLC'}|${x.it.whs}|${x.it.code}"><td>${chip(x.r.level)}</td><td class="name" title="${esc(x.it.name)}"><b>${esc(x.it.code)}</b> <span class="tag">${esc(x.it.whs)}</span>${x.it.note ? ` <span title="ความคิดเห็น: ${esc(x.it.note).slice(0, 160)}">💬</span>` : ''}${x.it.nt ? ` <span title="หมายเหตุทีมล่าสุด (${esc(x.it.nt.author)} · ${fmtDate(x.it.nt.at)}): ${esc(x.it.nt.text).slice(0, 160)}">📝</span>` : ''}${hoardIcon(x.r)}<br><span class="small muted">${esc(x.it.name)}</span></td><td class="num">${fmt(x.r.avg)}</td><td class="num">${fmt(x.r.available)}${x.r.po ? `<br><span class="small tag-po tag">+PO ${fmt(x.r.po)}</span>` : ''}</td><td class="num">${x.r.covDays === null ? '∞' : fmt(x.r.covDays) + ' วัน'}</td><td class="num">${x.r.lt} วัน</td><td class="num"><b>${fmt(x.r.suggestQty)}</b> ${esc(x.it.uom)}</td></tr>`).join('') || '<tr><td colspan="7" class="muted">ไม่มีรายการวิกฤต 🎉</td></tr>'}
    </tbody></table></div></div>
    <div style="display:grid;gap:14px">
      <div class="card"><h3>สถานะแยกตาม Class</h3><div class="chart-box" style="height:260px"><canvas id="chClass"></canvas></div>
        <div class="legend" style="margin-top:8px">${LEVEL_KEYS.map(k => `<span style="--c:${LEVELS[k].color}">${LEVELS[k].label}</span>`).join('')}</div></div>
      <div class="card"><h3>⚡ การใช้พุ่งผิดปกติเดือนล่าสุด</h3><div class="list">
        ${spikes.map(x => `<div class="list-row" data-key="${x.it.company || 'SLC'}|${x.it.whs}|${x.it.code}"><div><div class="t">${esc(x.it.name)}</div><div class="m">${esc(x.it.code)} · ${esc(x.it.whs)} · เดือนล่าสุด ${fmt(x.r.stats.last)} vs เฉลี่ย ${fmt(x.r.avg)}</div></div><div><b class="tr-up">×${fmt(x.r.stats.lastRatio, 1)}</b> ${sparkline(x.it.u, 80, 22, '#f07b4f')}</div></div>`).join('') || '<div class="muted">ไม่พบ spike</div>'}
      </div></div>
    </div>
  </div>
  <div class="card" style="margin-top:14px"><h3>📅 ของใกล้หมดอายุ (Near expired)</h3><p class="small muted">${exp.length} SKU มีของใกล้หมดอายุ · ควรเบิกใช้ก่อน / ไม่ควรสั่งเพิ่มถ้าของเหล่านี้ยังพอใช้</p>
    <div class="tbl-wrap" style="max-height:260px"><table><thead><tr><th>SKU</th><th>ชื่อ</th><th class="num">ใกล้หมดอายุ</th><th class="num">คงเหลือรวม</th><th class="num">AVG/ด.</th><th>สถานะ</th></tr></thead><tbody>
    ${exp.sort((a, b) => b.r.expQty * (b.it.cost || 0) - a.r.expQty * (a.it.cost || 0)).slice(0, 30).map(x => `<tr class="row" data-key="${x.it.company || 'SLC'}|${x.it.whs}|${x.it.code}"><td><b>${esc(x.it.code)}</b> <span class="tag">${esc(x.it.whs)}</span></td><td class="name">${esc(x.it.name)}</td><td class="num"><b>${fmt(x.r.expQty)}</b> ${x.it.cost ? `<span class="small muted">(${fmtBaht(x.r.expQty * x.it.cost)})</span>` : ''}</td><td class="num">${fmt(x.r.available)}</td><td class="num">${fmt(x.r.avg)}</td><td>${chip(x.r.level)}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">ไม่มี</td></tr>'}
    </tbody></table></div></div>`;

  bindWhsSeg(el, () => viewDashboard(el)); bindCoSeg(el, () => viewDashboard(el));
  for (const [id, key] of [['fAbcClearD', 'abc'], ['fGapClearD', 'usageGap'], ['fPoClearD', 'poLate'], ['fOvrClearD', 'teamOvr'], ['fHoardClearD', 'hoard']]) {
    const a = $('#' + id, el); if (a) a.onclick = e => { e.preventDefault(); S.f[key] = key === 'abc' ? '' : false; viewDashboard(el); };
  }
  const dRerender = () => viewDashboard(el);
  bindAdvToggle(el, 'dashboard');
  bindMsf(el, 'dCls', S.f, 'cls', 'ทุก Class', uniq(S.rows.map(x => x.it.class)), dRerender);
  bindMsf(el, 'dLevel', S.f, 'level', 'ทุกสี', LEVEL_KEYS.map(k => ({ value: k, label: LEVELS[k].label })), dRerender);
  bindMsf(el, 'dStatus', S.f, 'status', 'ทุก Status', ST_ALL, dRerender);
  bindMsf(el, 'dSup', S.f, 'supplier', 'ทุก Supplier', uniq(S.rows.map(x => x.it.supplier)), dRerender);
  $('#fAutoD', el).onchange = e => { S.f.auto = e.target.value; viewDashboard(el); };
  $('#fActive', el).onchange = async e => { S.showAll = e.target.value === '1'; await loadData(); viewDashboard(el); };
  $('#fClear', el).onclick = () => { S.f = { co: S.f.co, whs: 'ALL', q: '', cls: [], level: [], status: [], pattern: '', supplier: [], branchOnly: false, poLate: false, usageGap: false, trend: '', auto: '', abc: '', avgOp: '', avgVal: '' }; viewDashboard(el); };
  $$('.tile', el).forEach(t => t.onclick = () => { S.f.level = [t.dataset.level]; S.f.status = []; location.hash = '#/skus'; });
  $$('.kpi', el).forEach(k => k.onclick = () => { const [a, b] = k.dataset.go.split('='); S.f.level = []; S.f.status = []; S.f.poLate = false; S.f.usageGap = false; S.f.teamOvr = false; S.f.hoard = false; if (a === 'status') S.f.status = [b]; if (a === 'teamOvr') S.f.teamOvr = true; if (a === 'hoard') { location.hash = '#/hoard'; return; } if (a === 'poLate') S.f.poLate = true; if (a === 'usageGap') S.f.usageGap = true; location.hash = '#/skus'; });
  $$('[data-key]', el).forEach(r => r.onclick = () => openDrawer(r.dataset.key));
  $('[data-nostock]', el)?.addEventListener('click', () => { S.f = { ...S.f, level: ['red'], status: [], q: '' }; });

  // class × level chart
  const classes = uniq(rows.map(x => x.it.class));
  const ctx = $('#chClass', el);
  if (ctx && window.Chart) {
    S.charts.cls = new Chart(ctx, {
      type: 'bar',
      data: { labels: classes, datasets: LEVEL_KEYS.map(k => ({ label: LEVELS[k].label, data: classes.map(c => rows.filter(x => x.it.class === c && x.r.level === k).length), backgroundColor: LEVELS[k].color, borderRadius: 3, borderSkipped: false, barPercentage: .7 })) },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { mode: 'index' } }, scales: { x: { stacked: true, grid: { display: false }, ticks: { color: '#898781', font: { size: 11 } } }, y: { stacked: true, grid: { color: '#e1e0d9' }, ticks: { color: '#898781' }, border: { display: false } } } },
    });
  }
}
function tileHint(k) { return { red: 'ของหมดก่อนที่จะสั่งใหม่ทัน', orange: 'ต่ำกว่า LT + safety', yellow: 'ใกล้ถึงจุดสั่ง (ROP)', green: 'ครอบคลุม LT+safety+รอบสั่ง', blue: 'เกินเพดานสต็อก', grey: 'ไม่มีการใช้ในช่วงที่ดู' }[k]; }

// ============================================================
//  Lot / วันหมดอายุ (จาก Odoo ผ่าน Auto_Approve_Odoo → ปุ่ม 🚀 ส่งขึ้น dp หรือลากไฟล์เข้าหน้าอัปเดตข้อมูล)
// ============================================================
const LOT_WARN_DAYS = 90, LOT_WATCH_DAYS = 180;   // เกณฑ์เดียวกับแท็บ ⏳ วันหมดอายุ ของ Auto_Approve_Odoo (config.yaml → expiry)
// สรุป lot ของ SKU นี้ — จับคู่ด้วย code (SLC-MASTER-INV) ก่อน ไม่เจอค่อยใช้ inv_id (= default_code ของ Odoo, สินค้า Lumie/สินค้าใหม่)
// เซลล์คอลัมน์ "พยากรณ์" — โชว์ค่าจากโมเดลและส่วนต่างจากค่าเฉลี่ยย้อนหลัง (ที่มาที่ไปต้องเห็นได้เสมอ)
/* 🏆 26 ต.ค. 2569 — สลับราย SKU อัตโนมัติ (เจ้าของ: "ตัวไหนสูตรปกติแม่นกว่าก็ใช้ปกติ ตัวไหน AI แม่นกว่าก็ใช้ AI")
   ใช้ตรรกะกระดานคะแนนเดิมทั้งหมด (score.js buildScore → bySku.champ = skuChampion เกณฑ์เข้ม) ไม่มีสูตรใหม่
   แหล่ง: "ของจริง" (fc_history ↔ ยอดจริง) ถ้า SKU นั้นมีเดือนให้คะแนนพอ (enough) ไม่งั้นใช้ผลทดสอบย้อนหลัง (backtest_detail*.json)
   ผล → it.champ = {m:'old'|'naive', src, acc} · calc.js evaluate() ใช้เฉพาะ SKU ที่กำลังจะใช้ค่าพยากรณ์ · ปิดได้ที่ ตั้งค่า (skuChampion) */
const CHAMP = { at: 0 };
async function applyChampions() {
  for (const it of S.items) it.champ = null;
  if (S.global && S.global.skuChampion === false) return;
  const cos = [...new Set(S.items.filter(it => it.fc_next != null).map(it => it.company || 'SLC'))];
  for (const co of cos) {
    const items = S.items.filter(it => (it.company || 'SLC') === co);
    let bt = null, live = null;
    try { const b = await loadBtCo(co); const rows = btRows(b?.data, {}); if (rows.length) bt = new Map(buildScore(rows).bySku.map(x => [x.k, x])); } catch { }
    try {
      const h = await loadFcHist(co, Date.now() - CHAMP.at > 300000);
      const lr = liveRows((h.rows || []).map(([month, code, fc, abc]) => ({ month, code, fc, abc })), items, monthsOf(co));
      if (lr.rows.length) live = new Map(buildScore(lr.rows).bySku.map(x => [x.k, x]));
    } catch { }
    for (const it of items) {
      const k = `${it.whs}|${it.code}`, l = live?.get(k), b = bt?.get(k);
      const f = l && l.enough ? Object.assign({ src: 'live' }, l) : b && b.enough ? Object.assign({ src: 'bt' }, b) : null;
      if (f && (f.champ === 'old' || f.champ === 'naive')) it.champ = { m: f.champ, src: f.src, acc: f.acc, months: f.months };
    }
  }
  CHAMP.at = Date.now();
}
const CHAMP_LBL = { old: 'สูตรเดิม (ค่าเฉลี่ย)', naive: 'เท่าเดือนก่อน' };
function champTxt(r) {
  const c = r && r.champ; if (!c) return '';
  const p = v => v == null ? '–' : `${fmt(v * 100, 0)}%`;
  return `🏆 SKU นี้ <b>${CHAMP_LBL[c.m]}</b> แม่นกว่า AI (${c.src === 'live' ? 'ของจริง' : 'ทดสอบย้อนหลัง'} ${c.months || ''} เดือนล่าสุด: AI ${p(c.acc?.ai)} · เดิม ${p(c.acc?.old)} · เดือนก่อน ${p(c.acc?.naive)}) → ใช้ ${CHAMP_LBL[c.m]} ${fmt(r.avg, 1)}/เดือน แทนค่าพยากรณ์ ${fmt(r.fc, 1)}`;
}
// 📅 26 ต.ค. 2569: พยากรณ์เดือนที่ 2 (fc_next2 · ml/horizon2.py) — ดูล่วงหน้า ไม่เข้าสูตร
const fc2Ok = it => it.fc_next2 != null && it.fc_month2;
function fcCell(x) {
  const fc = x.it.fc_next;
  if (fc === null || fc === undefined) return '<span class="muted" title="ยังไม่มีค่าพยากรณ์ของ SKU นี้ — รัน forecast.py แล้ว push เข้ามา">–</span>';
  const base = x.r.avgHist ?? 0;
  const d = base > 0 ? (fc / base - 1) * 100 : null;
  const cls = d === null ? 'muted' : Math.abs(d) < 15 ? 'muted' : d > 0 ? 'tr-up' : 'tr-down';
  const abc = x.it.fc_abc ? ` <span class="tag" title="ชั้น ABC ตามมูลค่าการใช้ (A = 80% แรกของมูลค่า)">${esc(x.it.fc_abc)}</span>` : '';
  const ch = x.r.champ ? ` <span class="tag tag-warn" style="font-size:10px" title="${esc(champTxt(x.r).replace(/<[^>]+>/g, ''))}">ใช้${x.r.champ.m === 'old' ? 'เดิม' : 'เดือนก่อน'}</span>` : '';
  const n2 = fc2Ok(x.it) ? `<br><span class="small muted" title="พยากรณ์ล่วงหน้าเดือน ${esc(fmtYM(x.it.fc_month2))} (ดูแนวโน้ม — ไม่เข้าสูตรสั่งซื้อ)">${esc(fmtYM(x.it.fc_month2))} ${fmt(x.it.fc_next2, 1)}</span>` : '';
  return `${fmt(fc, 1)}${abc}${ch}${d === null ? '' : `<br><span class="small ${cls}" title="ต่างจากค่าเฉลี่ยย้อนหลัง ${fmt(base, 1)}">${d > 0 ? '+' : ''}${fmt(d, 0)}%</span>`}${n2}`;
}
function lotsOf(it) { const co = it.company || 'SLC'; return S.lots[`${co}|${it.code}`] || (it.inv_id ? S.lots[`${co}|inv:${it.inv_id}`] : null) || null; }
// นับจาก "วันนี้จริง" ไม่ใช่วันที่ข้อมูล (asOf) — วันหมดอายุเดินตามปฏิทินไม่รอไฟล์ Master
function lotDays(exp) { if (!exp) return null; const d = new Date(exp); if (isNaN(d)) return null; return Math.round((d - new Date(new Date().toISOString().slice(0, 10))) / 864e5); }
function lotLevel(days) { return days == null ? 'none' : days < 0 ? 'expired' : days <= LOT_WARN_DAYS ? 'soon' : days <= LOT_WATCH_DAYS ? 'watch' : 'ok'; }
const LOT_LBL = { expired: 'หมดอายุแล้ว', soon: `ใกล้หมดอายุ (≤${LOT_WARN_DAYS} วัน)`, watch: `เฝ้าระวัง (≤${LOT_WATCH_DAYS} วัน)`, ok: 'ปกติ', none: 'ไม่มีวันหมดอายุ' };
function lotCell(it) {
  const l = lotsOf(it); if (!l) return '<span class="muted" title="ยังไม่มีข้อมูล lot ของสินค้านี้จาก Odoo (กด 🚀 ส่งขึ้น dp ใน Auto_Approve_Odoo — ถ้าจำเป็นยังลากไฟล์ expiry_dp_*.csv เข้าได้ที่หน้า ตั้งค่า)">–</span>';
  const days = lotDays(l.min_exp), lv = lotLevel(days);
  const cls = lv === 'expired' ? 'tag-crit' : lv === 'soon' ? 'tag-warn' : lv === 'watch' ? 'tag-po' : 'tag-ok';
  const txt = days == null ? '–' : days < 0 ? `หมดแล้ว ${-days} วัน` : `${days} วัน`;
  const tip = `${l.n} lot · ${fmt(l.qty)} ชิ้น (ทุก location)${l.expired_qty ? ` · หมดอายุแล้ว ${fmt(l.expired_qty)}` : ''}${l.soon_qty ? ` · หมดใน ${LOT_WARN_DAYS} วัน ${fmt(l.soon_qty)}` : ''} — ${LOT_LBL[lv]} · คลิกแถวดูรายล็อต`;
  return `<span class="tag ${cls}" title="${esc(tip)}">${esc(fmtDate(l.min_exp))}</span><br><span class="small muted">${txt} · ${l.n} lot${l.expired_qty ? ` · <span class="tr-down">หมดแล้ว ${fmt(l.expired_qty)}</span>` : ''}</span>`;
}

// ============================================================
//  VIEW: SKU table
// ============================================================
const COLS = [
  { key: 'level', label: 'สถานะ', get: x => LEVELS[x.r.level].order, render: x => chip(x.r.level) + (x.r.pooled ? ` <span class="tag tag-po" title="ครอบคลุมโดยกลุ่มสินค้าทดแทน (ตัวเดี่ยว: ${LEVELS[x.r.ownLevel].label})">⇄</span>` : x.r.pool ? ' <span class="tag" title="มีกลุ่มทดแทน">⇄</span>' : '') },
  { key: 'img', label: '', get: x => x.it.has_img ? 0 : 1, render: x => `<span class="row-icon" title="${esc(CATEGORY_LABEL[categoryOf(x.it.name, x.it.class)])}${x.it.has_img ? ' · มีรูปจริง' : ''}">${iconFor(x.it.name, x.it.class)}${x.it.has_img ? '<i class="has-img">📷</i>' : ''}</span>` },
  { key: 'co', label: 'บริษัท', get: x => x.it.company || 'SLC', render: x => `<span class="tag tag-co">${esc(COMPANY_LBL[x.it.company] || x.it.company || 'SLC')}</span>`, title: 'บริษัทเจ้าของสต็อกแถวนี้ — มาจาก Odoo (5 บริษัท) หรือจากไฟล์ Master ถ้านำเข้าด้วยไฟล์' },
  { key: 'whs', label: 'WHS', get: x => x.it.whs, render: x => `<span class="tag">${esc(x.it.whs)}</span>` },
  { key: 'code', label: 'SKU / ชื่อ', get: x => x.it.code, render: x => `<b>${esc(x.it.code)}</b>${x.custom ? ' <span title="มีการตั้งค่าเฉพาะ SKU นี้">✎</span>' : ''}${x.it.has_img ? ' <span title="มีรูปสินค้า">📷</span>' : ''}${x.it.note ? ` <span title="ความคิดเห็น: ${esc(x.it.note).slice(0, 160)}">💬</span>` : ''}${x.it.nt ? ` <span title="หมายเหตุทีมล่าสุด (${esc(x.it.nt.author)} · ${fmtDate(x.it.nt.at)}): ${esc(x.it.nt.text).slice(0, 160)}">📝</span>` : ''}${hoardIcon(x.r)}${prLogTag(x.it)}<br><span class="small muted" title="${esc(descOf(x.it))}">${esc(x.it.name)}</span>`, cls: 'name' },
  { key: 'class', mHide: true, label: 'Class', get: x => x.it.class, render: x => `${esc(x.it.class)}${isAutoPO(x.it) ? ' <span class="tag tag-po" title="Auto PO — Odoo สั่งเองตาม reordering rule">auto</span>' : ''}` },
  { key: 'trend', label: '12 เดือน', get: x => x.r.stats.trendPct, render: x => `${sparkline(x.it.u)}<span class="small tr-${x.r.stats.trend}">${TREND_ICON[x.r.stats.trend]} ${x.r.stats.trendPct > 0 ? '+' : ''}${fmt(x.r.stats.trendPct)}%${x.r.stats.spike === 'spike' ? ' ⚡' : x.r.stats.spike === 'drop' ? ' ▽' : ''}</span>` },
  { key: 'avg', label: 'AVG/ด.', num: true, get: x => x.r.avg, render: x => { const g = usageGap(x.r); return fmt(x.r.avg, 1) + (g.avgGap ? ` <span class="tr-down" title="ของในคลังหลัก (SOH WHS ไม่นับสาขา/PHM) = ${fmt(g.soh)} น้อยกว่าการใช้เฉลี่ยต่อเดือน ${fmt(x.r.avg, 1)} — ไม่พอใช้ 1 เดือน">📦</span>` : g.maxGap ? ` <span class="muted" title="ของในคลังหลัก (SOH WHS) = ${fmt(g.soh)} พอสำหรับเดือนปกติ แต่ไม่พอถ้าเจอเดือนที่ใช้เยอะสุด (MAX ${fmt(x.r.stats.max)})">📦</span>` : ''); }, title: 'ค่าเฉลี่ยการใช้ต่อเดือน · 📦 = ของในคลังหลักน้อยกว่าการใช้ (แดง = ไม่พอแม้แต่เดือนปกติ)' },
  { key: 'fc', mHide: true, label: 'พยากรณ์', num: true, get: x => x.it.fc_next ?? -1, render: x => fcCell(x),
    title: 'ค่าพยากรณ์เดือนหน้าจากโมเดล DP-Forecast (โปรเจกต์ ml) · ตัวเลขเล็กคือส่วนต่างจากค่าเฉลี่ยย้อนหลัง — ยังไม่ถูกใช้คำนวณจนกว่าจะเปิดสวิตช์ที่หน้าตั้งค่า' },
  { key: 'available', label: 'คงเหลือ', num: true, get: x => x.r.available, render: x => `${fmt(x.r.available)}${x.r.sohBranch ? `<br><span class="small ${x.r.sohMain === 0 ? 'tr-down' : 'muted'}" title="${x.r.sohMain === 0 ? 'คลังหลัก (WHS) ไม่มีของเลย ของทั้งหมดอยู่ที่สาขา' : 'มีของอยู่ที่สาขาด้วย'}">${x.r.sohMain === 0 ? '⚠ ' : ''}สาขา ${fmt(x.r.sohBranch)}${x.r.sohMain === 0 ? ' เท่านั้น' : ''}</span>` : ''}` },
  { key: 'po', mHide: true, label: 'PO ค้าง', num: true, get: x => x.r.po, render: x => x.r.po ? `<span class="tag tag-po">${fmt(x.r.po)}</span>` : '<span class="muted">–</span>', title: 'ของที่สั่งแล้วยังไม่ได้รับ = สั่ง − รับแล้ว จาก purchase.order.line ใน Odoo (ดูคำอธิบายในคู่มือ)' },
  { key: 'lots', label: 'หมดอายุ (lot)', get: x => { const l = lotsOf(x.it); const d = l ? lotDays(l.min_exp) : null; return d == null ? 1e9 : d; }, render: x => lotCell(x.it), title: 'วันหมดอายุที่ใกล้ที่สุดของ lot ที่ยังมีของ (จาก Odoo Stock on hand ทุก location) · แดง = หมดอายุแล้วแต่ยังมีของ · ส้ม ≤90 วัน · ฟ้า ≤180 วัน — คลิกแถวเพื่อดูรายล็อต' },
  { key: 'covDays', label: 'เหลือใช้', num: true, get: x => x.r.covDays ?? 1e9, render: x => covBar(x.r) },
  { key: 'runOut', mHide: true, label: 'หมดวันที่', get: x => x.r.runOut || '9999', render: x => `<span class="small">${fmtDate(x.r.runOut)}</span>` },
  { key: 'lt', mHide: true, label: 'LT', num: true, get: x => x.r.lt, render: x => `${x.r.lt}<span class="small muted">d</span>` },
  { key: 'prDate', mHide: true, label: 'วันที่สั่ง', get: x => x.it.pr_date || '9999', render: x => x.it.pr_date ? `<span class="small">${fmtDate(x.it.pr_date)}</span>${x.it.pr_po ? `<br><span class="small muted">${esc(x.it.pr_po)}${x.it.pr_qty ? ' · ' + fmt(x.it.pr_qty) : ''}</span>` : ''}` : '<span class="muted">–</span>', title: 'วันที่เปิด PR/PO ล่าสุด (คอลัมน์ Date ในไฟล์)' },
  { key: 'eta', mHide: true, label: 'คาดว่าของเข้า', get: x => etaOf(x) || '9999', render: x => { const e = etaOf(x); if (!e) return '<span class="muted">–</span>'; const d = poDueInfo(x.it, x.r); const late = !!d?.late; const fromOdoo = !!x.it.pr_eta; return `<span class="small ${late ? 'tr-down' : ''}" title="${fromOdoo ? 'วันที่ Odoo ยืนยัน (sync ล่าสุด)' : `ประมาณจากวันที่สั่ง + Lead time ${x.r.ltBase ?? x.r.lt} วัน`}${late ? ' — มี PO ค้างส่งจริงและเลยกำหนดแล้ว ควรตาม vendor' : !d ? ' — ไม่มี PO ค้างส่งแล้ว (อาจได้ของแล้ว/ยกเลิก)' : ''}">${fmtDate(e)}${fromOdoo ? ' <span class="muted" style="font-size:.85em">(Odoo)</span>' : ''}${late ? ' ⚠' : ''}</span>`; }, title: 'วันที่ Odoo ยืนยัน ถ้ามี sync ล่าสุด ไม่งั้นประมาณจากวันที่สั่ง + Lead time (⚠ = มี PO ค้างส่งจริงและเลยกำหนด)' },
  { key: 'rop', mHide: true, label: 'ROP', num: true, get: x => x.r.rop, render: x => fmt(x.r.rop), title: 'จุดสั่งซื้อ = ใช้/วัน × LT + safety' },
  { key: 'unitCost', label: 'ต้นทุน/หน่วย', num: true, get: x => x.it.cost || 0, render: x => x.it.cost ? `<span class="small">${x.it.cost_src === 'shot' ? fmtPx(x.it.cost) + '/shot' : fmtBaht(x.it.cost)}</span>${x.it.cost_src && x.it.cost_src !== 'std' ? ' ' + costSrcTag(x.it) : ''}` : '<span class="muted" title="ไม่มีต้นทุนใน Odoo เลย (Cost/เฉลี่ย/PO/ผู้ขาย)">–</span>', title: 'ต้นทุนต่อหน่วยจาก Odoo — ลำดับ: ช่อง Cost → ต้นทุนเฉลี่ย → PO ล่าสุด (ป้ายสีส้ม) → ราคาผู้ขาย · ป้าย "ต่อ shot" = ปากกาที่ทีมตั้งให้คิดต่อ shot · ชี้ที่ป้ายเพื่อดูที่มา' },
  { key: 'suggestQty', label: 'แนะนำสั่ง', num: true, get: x => x.r.suggestQty, render: x => { if (!x.r.suggestQty) return '<span class="muted">–</span>'; const pk = packText(x.it, x.r.suggestQty); return `<b>${fmt(x.r.suggestQty)}</b> <span class="small muted">${esc(x.it.uom)}</span>${x.r.capped ? ' <span class="tag tag-warn" title="ติดเพดานความจุ">cap</span>' : ''}${pk ? `<br><span class="small" style="color:var(--blue-700)">${pk}</span>` : ''}`; }, title: 'จำนวนที่ควรสั่ง (หน่วยที่ระบบนับ) · บรรทัดล่างคือจำนวนหน่วยสั่งซื้อจริง เช่น ขวด/กล่อง/แพ็ค' },
  { key: 'suggestValue', mHide: true, label: 'มูลค่าที่ต้องจ่าย (สั่งครั้งนี้)', num: true, get: x => x.r.suggestValue, render: x => x.r.suggestValue ? `<span class="small">${fmtBaht(x.r.suggestValue)}</span>` : '<span class="muted">–</span>', title: 'ราคา/หน่วย × จำนวนที่แนะนำสั่ง' },
  { key: 'status', label: 'Status', get: x => x.eff, render: x => statusTag(x) },
  { key: 'cv', mHide: true, label: 'ผันผวน (CV)', num: true, get: x => x.r.stats.cv, render: x => x.r.avg > 0 ? `<span class="tnum">${fmt(x.r.stats.cv, 2)}</span> <span class="tag ${x.r.xyz === 'X' ? 'tag-ok' : x.r.xyz === 'Y' ? 'tag-warn' : 'tag-crit'}">${x.r.xyz} ${x.r.xyz === 'X' ? 'นิ่ง' : x.r.xyz === 'Y' ? 'แกว่ง' : 'ผันผวน'}</span>` : '<span class="muted">–</span>', title: 'CV = SD ÷ AVG · X < 0.5 นิ่ง · Y 0.5–1 แกว่ง · Z > 1 ผันผวน' },
  { key: 'abc', mHide: true, label: 'ABC', get: x => (x.r.abc || 'Z') + (x.r.xyz || 'Z'), render: x => x.r.abc ? `<span class="tag">${x.r.abc}${x.r.xyz}</span>` : '<span class="muted">–</span>', title: 'A/B/C = สัดส่วนมูลค่าการใช้ · X/Y/Z = ความผันผวน' },
  { key: 'pattern', mHide: true, label: 'รูปแบบ', get: x => x.r.stats.pattern, render: x => `<span class="small">${esc(PATTERN_LABEL[x.r.stats.pattern].split(' ')[0])}</span>` },
  { key: 'supplier', mHide: true, label: 'Supplier', get: x => x.it.supplier, render: x => `<span class="small">${esc(x.it.supplier)}</span>` },
];
/* 🛒 25 ต.ค. 2569 — ป้าย "เปิด PR แล้ว" + Log ต่อ SKU (เจ้าของ: "ตัวที่เปิด PR ไปแล้วโดยระบบ มี Remark ว่าเปิดไปแล้ววันไหน เป็น Log จะได้ไม่เปิดซ้ำ")
   ที่มา = ตาราง pr_queue (ทุกช่องทาง: หน้า SKU / เสนอซื้อ (AI) / โปร / งานพิเศษ) ผ่าน GET /api/pr-queue?limit=2000 · ไม่นับรายการที่คนยกเลิก
   key = company|code · ป้ายโชว์รายการล่าสุด: done = เปิดแล้ว (วันที่บอทเปิด + เลข PR) · queued/sent = อยู่ในคิว · failed = ล้มเหลว
   ซ่อนป้ายถ้ารายการล่าสุดเก่ากว่า PRLOG_DAYS วัน (Log เต็มยังดูได้ใน tooltip/drawer) · โหลดใหม่ทุก 60 วินาทีเมื่อเปิดหน้า */
const PRLOG = { at: 0, map: {} }, PRLOG_DAYS = 60;
const prLogStale = () => Date.now() - PRLOG.at > 60000;
function buildPrLog(rows) {
  const m = {};
  for (const x of rows || []) { if (x.status === 'cancelled') continue; (m[`${x.company || 'SLC'}|${x.code}`] = m[`${x.company || 'SLC'}|${x.code}`] || []).push(x); }
  for (const k in m) m[k].sort((a, b) => (b.id || 0) - (a.id || 0));
  PRLOG.map = m; PRLOG.at = Date.now();
}
async function loadPrLog() { const q = await api('/api/pr-queue?limit=2000'); buildPrLog(q.rows); return q; }
const prLogOf = it => PRLOG.map[`${it.company || 'SLC'}|${it.code}`] || [];
const prDay = x => String((x.status === 'done' ? (x.updated_at || x.created_at) : x.created_at) || '').slice(0, 10);
function prLogLine(x) {
  return `${fmtDate(prDay(x))} · ${fmt(x.qty)} ${x.uom || ''} · ${PRQ_LBL[x.status] || x.status}${x.odoo_pr ? ' · ' + x.odoo_pr : ''}${x.created_by ? ' · โดย ' + x.created_by : ''}`;
}
/* 📝 17 พ.ย. 2569 — PR ที่ "เปิดแล้วแต่ยังไม่มี PO ตามมา" (เจ้าของ: ทีม DPM เปิด PR ไปแล้วหลายวันแต่ผู้อนุมัติไม่กด Approve — ขอเห็นเลข PR + วันที่เปิด)
   ที่มา = pr_queue สถานะ done (เลข PR = odoo_pr · วันที่เปิด = prDay) · dp ไม่รู้สถานะ Approve ใน Odoo โดยตรง จึงใช้ "ยังไม่มี PO ค้างของ SKU นั้นที่วันสั่ง ≥ วันเปิด PR" แทน
   (PR อนุมัติ → กลายเป็น PO → โผล่ในรายการ PO ค้างของบอท) · นับย้อนหลังไม่เกิน PRW_DAYS วัน · PR ที่เปิดเองใน Odoo (ไม่ผ่าน dp) ไม่อยู่ในรายการนี้ */
const PRW_DAYS = 45;
const prAge = x => { const d = prDay(x); return d ? Math.max(0, Math.round((Date.parse(thTodayISO() + 'T00:00:00Z') - Date.parse(d + 'T00:00:00Z')) / 864e5)) : 0; };
function prWaiting(it, poLines) {
  const mine = prLogOf(it).filter(x => x.status === 'done' && prAge(x) <= PRW_DAYS);
  if (!mine.length) return [];
  const lastPo = (poLines || []).reduce((m, o) => { const d = String(o.date_order || '').slice(0, 10); return d > m ? d : m; }, '');
  return mine.filter(x => !lastPo || prDay(x) > lastPo);
}
const prAgeTxt = n => n <= 0 ? 'วันนี้' : `${fmt(n)} วันแล้ว`;
const prAgeCls = n => n >= 7 ? 'bad' : 'muted';
const prAgeSt = n => n >= 3 && n < 7 ? 'color:#d9760a;' : '';
function prWaitHtml(it) {
  const w = prWaiting(it, PO_REFS[(it.company || 'SLC') + '|' + it.code]); if (!w.length) return '';
  return w.slice(0, 3).map(x => `<div class="small ${prAgeCls(prAge(x))}" style="${prAgeSt(prAge(x))}" title="PR ที่ DPM เปิดแล้ว แต่ยังไม่เห็น PO ตามมา — ผู้อนุมัติอาจยังไม่กด Approve · โดย ${esc(x.created_by || '-')}">📝 ${esc(x.odoo_pr || 'PR (ไม่มีเลข)')} · เปิด ${esc(fmtDate(prDay(x)))} · <b>${prAgeTxt(prAge(x))}</b> · ${fmt(x.qty)} ${esc(x.uom || '')} · รอ Approve/ออก PO</div>`).join('');
}
/** 📝 17 พ.ย. 2569 — การ์ด "PR ที่เปิดแล้ว" ในหน้า SKU (เจ้าของ: จะได้รู้ว่าเปิดเรียบร้อยแล้ว จะได้ไม่เบิ้ล) — Log เดียวกับป้าย/คอลัมน์ (PRLOG ← pr_queue ไม่นับที่ยกเลิก) */
function prCardHtml(it) {
  const log = prLogOf(it);
  if (!log.length) return `<h3>📝 PR <span class="small muted">(ที่เปิดผ่าน dp)</span></h3><p class="small muted" style="margin:6px 0 0">ยังไม่เคยเปิด PR ของ SKU นี้ผ่าน dp ${prLogStale() ? '(กำลังโหลด…)' : ''} · PR ที่คนเปิดเองใน Odoo ไม่แสดงที่นี่ — เช็คใน Odoo ก่อนเปิดซ้ำ</p>`;
  const wait = new Set(prWaiting(it, PO_REFS[(it.company || 'SLC') + '|' + it.code]));
  const live = log.filter(x => (x.status === 'queued' || x.status === 'sent') || (x.status === 'done' && prAge(x) <= PRW_DAYS));
  const head = live.length ? `<span class="tag tag-warn" style="font-size:11px">⚠ มี PR เปิดไว้แล้ว ${live.length} ใบ — ตรวจก่อนเปิดซ้ำ</span>` : '<span class="small muted">ไม่มี PR ค้างในช่วง ' + PRW_DAYS + ' วัน</span>';
  return `<h3>📝 PR ที่เปิดแล้ว ${head}</h3><div class="tbl-wrap"><table><thead><tr><th>เลข PR</th><th>เปิดเมื่อ</th><th class="num">จำนวน</th><th>สถานะ</th><th>โดย</th></tr></thead><tbody>
    ${log.slice(0, 10).map(x => { const w = wait.has(x), a = prAge(x);
      const st = x.status === 'done' ? (w ? `<span class="${prAgeCls(a)}" style="${prAgeSt(a)}"><b>รอ Approve/ออก PO · ${prAgeTxt(a)}</b></span>` : '<span class="muted">เปิดแล้ว · มี PO ตามมา/เก่ากว่า ' + PRW_DAYS + ' วัน</span>') : esc(PRQ_LBL[x.status] || x.status);
      return `<tr><td>${x.odoo_pr ? `<a href="#/doctrace?q=${encodeURIComponent(x.odoo_pr)}" class="doc-lnk" title="🔎 ดู Timeline PR → PO → รับของ" onclick="event.stopPropagation()"><b>${esc(x.odoo_pr)}</b></a>` : '–'}</td><td>${esc(fmtDate(prDay(x)))}</td><td class="num">${fmt(x.qty)} <span class="small muted">${esc(x.uom || '')}</span></td><td class="small">${st}</td><td class="small">${esc(x.created_by || '–')}</td></tr>`; }).join('')}
  </tbody></table></div>${log.length > 10 ? `<p class="small muted">… อีก ${log.length - 10} รายการ</p>` : ''}`;
}
function renderPrCard(it) {
  const box = $('#drPr'); if (!box) return;
  box.innerHTML = prCardHtml(it);
  if (prLogStale() && !PRLOG.busy) { PRLOG.busy = true; loadPrLog().then(() => { PRLOG.busy = false; const b = $('#drPr'); if (b) b.innerHTML = prCardHtml(it); }).catch(() => { PRLOG.busy = false; }); }
}
function prLogTag(it) {
  const log = prLogOf(it); if (!log.length) return '';
  const x = log[0], d = prDay(x), age = d ? (Date.now() - new Date(d)) / 864e5 : 0;
  if (age > PRLOG_DAYS && x.status !== 'queued' && x.status !== 'sent') return '';
  const tip = 'ประวัติเปิด PR (ใหม่ → เก่า):\n' + log.slice(0, 10).map(prLogLine).join('\n') + (log.length > 10 ? `\n… อีก ${log.length - 10} รายการ` : '');
  const [cls, txt] = x.status === 'done' ? ['tag-po', `🛒 เปิด PR แล้ว ${fmtDate(d)}${x.odoo_pr ? ' · ' + x.odoo_pr : ''}`]
    : x.status === 'failed' ? ['tag-crit', `⚠ เปิด PR ล้มเหลว ${fmtDate(d)}`]
    : ['tag-warn', `⏳ อยู่ในคิว PR (${fmtDate(d)})`];
  return ` <span class="tag ${cls}" style="font-size:10px;white-space:nowrap" title="${esc(tip)}">${esc(txt)}</span>`;
}
function viewSkus(el) {
  const f = S.f;
  el.innerHTML = `
  <div class="page-head"><div><h2>รายการ SKU</h2><p class="muted">คลิกแถวเพื่อดูกราฟ แก้ตัวเลข และให้ระบบคำนวณใหม่ทันที</p></div>
    <div style="display:flex;gap:8px"><button class="btn" id="btnBuy" title="ส่งออกรายการที่กรองอยู่ (เช่น กรอง วิกฤต) เป็น Excel พร้อมสรุปจำนวน/มูลค่า ส่งทีมจัดซื้อได้เลย">📗 Excel ส่งจัดซื้อ</button><button class="btn" id="btnCsv">⇩ Export CSV</button><label class="chk small"><input type="checkbox" id="chkAll" ${S.showAll ? 'checked' : ''}> รวม INACTIVE</label></div></div>
  <div class="toolbar">
    <input type="search" id="fq" placeholder="ค้นหา รหัส / ชื่อ / supplier…" value="${esc(f.q)}">
    ${coSeg()}${whsSeg()}
    ${msDropdown('sLevel', LEVEL_KEYS.map(k => ({ value: k, label: LEVELS[k].label })), f.level, 'ทุกสี')}
    ${msDropdown('sStatus', ST_ALL, f.status, 'ทุก Status')}
    ${msDropdown('sCls', uniq(S.rows.map(x => x.it.class)), f.cls, 'ทุก Class')}
    ${advToggle('skus', skuAdvCount(f))}
    <button class="btn btn-sm btn-ghost" id="fClear">ล้างตัวกรอง</button>
    <label class="chk small" title="Mentor / Motiva (ซิลิโคนเต้านม) สั่งทำตามออเดอร์ (Make-to-order) ไม่สต็อก — ซ่อนไว้ไม่ให้ปนกับของที่ต้องเติม"><input type="checkbox" id="fMto"${mtoHide() ? ' checked' : ''}> ซ่อนซิลิโคน (Make-to-order)<span class="muted" id="fMtoN"></span></label>
    <label class="chk small" title="ซ่อนรหัสสินค้าที่ขึ้นต้นด้วย EX (ของใช้สิ้นเปลือง/ไม่ใช่ของสต็อก) — ตั้งค่าเดียวกับหน้าเสนอซื้อ (AI) และหน้าตามของ"><input type="checkbox" id="fEx"${exHide() ? ' checked' : ''}> ซ่อนรหัส EX<span class="muted" id="fExN"></span></label>
  </div>
  <div class="toolbar adv-filters${advOpen('skus', skuAdvCount(f)) ? '' : ' hidden'}" id="advF">
    <select id="fPattern"><option value="">ทุกรูปแบบ</option>${Object.entries(PATTERN_LABEL).map(([k, v]) => `<option value="${k}" ${f.pattern === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
    <select id="fTrend"><option value="">ทุก trend</option><option value="up" ${f.trend === 'up' ? 'selected' : ''}>↗ ขาขึ้น</option><option value="down" ${f.trend === 'down' ? 'selected' : ''}>↘ ขาลง</option><option value="spike" ${f.trend === 'spike' ? 'selected' : ''}>⚡ พุ่งเดือนล่าสุด</option><option value="drop" ${f.trend === 'drop' ? 'selected' : ''}>▽ ร่วงเดือนล่าสุด</option></select>
    ${msDropdown('sSup', uniq(S.rows.map(x => x.it.supplier)), f.supplier, 'ทุก Supplier')}
    <select id="fAuto"><option value="">Auto PO + ทั่วไป</option><option value="manual" ${f.auto === 'manual' ? 'selected' : ''}>เฉพาะ non-Auto PO</option><option value="auto" ${f.auto === 'auto' ? 'selected' : ''}>เฉพาะ Auto PO (Class AR*)</option></select>
    <select id="fConf" title="ความมั่นใจของ AI ต่อค่าพยากรณ์ของ SKU (อิงผล backtest ของกลุ่มรูปแบบการใช้ + ตัวคูณเผื่อ — ตัวเดียวกับหน้าเสนอซื้อ (AI))"><option value="">🎯 ทุกความมั่นใจ AI</option>${[['high', 'มั่นใจสูง'], ['mid', 'มั่นใจปานกลาง'], ['low', 'มั่นใจต่ำ'], ['good', 'สูง + ปานกลาง'], ['none', 'ไม่มีค่าพยากรณ์']].map(([v, l]) => `<option value="${v}"${f.conf === v ? ' selected' : ''}>${l}</option>`).join('')}</select>
    <span class="avg-f" title="กรองด้วยค่าเฉลี่ยการใช้ต่อเดือน (คอลัมน์ AVG/ด.) · ค่าที่ใช้เทียบคือตัวเดียวกับที่แสดงในตาราง (ปัด 1 ตำแหน่ง) · = และ ≠ เผื่อความคลาด 0.05">
      <select id="fAvgOp" style="min-width:130px"><option value="">AVG/ด. ทั้งหมด</option>${AVG_OPS.map(([v, sym, lbl]) => `<option value="${v}"${f.avgOp === v ? ' selected' : ''}>AVG/ด. ${sym} (${lbl})</option>`).join('')}</select>
      <input type="number" id="fAvgVal" step="any" placeholder="เลข" value="${esc(f.avgVal ?? '')}" style="width:88px${f.avgOp ? '' : ';display:none'}">
      ${avgFilterOn(f) ? '<a href="#" id="fAvgClear" class="small" title="ล้างตัวกรอง AVG/ด." style="margin-left:4px">×</a>' : ''}
    </span>
    ${f.abc ? `<span class="tag tag-po">ABC×XYZ = ${esc(f.abc)} <a href="#" id="fAbcClear">×</a></span>` : ''}
    <label class="chk small" title="คลังหลัก (WHS) ไม่มีของเลย ของทั้งหมดอยู่ที่สาขาเท่านั้น"><input type="checkbox" id="fBranch" ${f.branchOnly ? 'checked' : ''}> ⚠ อยู่ที่สาขาเท่านั้น</label>
    <label class="chk small" title="มี PO ค้างส่งจริง และวันที่สั่ง + Lead time เลยวันนี้ไปแล้ว — ควรตาม vendor"><input type="checkbox" id="fPoLate" ${f.poLate ? 'checked' : ''}> ⏰ PO เกินกำหนดส่ง</label>
    <label class="chk small" title="ทีมใส่หมายเหตุให้เป็น ✅ ปกติ / ⛔ HOLD และยังไม่หมดอายุ"><input type="checkbox" id="fTeamOvr" ${f.teamOvr ? 'checked' : ''}> ✎ ทีมยกเว้นอยู่</label>
    <label class="chk small" title="คลังหลักเหลือใช้ไม่ถึง Lead time แต่สาขาถือของไว้เกิน ${fmt(S.global.hoardMonths ?? 2)} เดือน — ควรดึงคืน/โอนก่อนสั่งซื้อ"><input type="checkbox" id="fHoard" ${f.hoard ? 'checked' : ''}> ⚖️ สาขาตุน · คลังขาด</label>
    <label class="chk small" title="ของในคลังหลัก (SOH WHS = EKW+TLH) น้อยกว่าการใช้เฉลี่ยต่อเดือน (AVG) หรือน้อยกว่าเดือนที่ใช้เยอะสุด (MAX)"><input type="checkbox" id="fGap" ${f.usageGap ? 'checked' : ''}> 📦 คลังน้อยกว่าการใช้</label>
  </div>
  <div id="inaBox"></div>
  <div id="catBox"></div>
  <div id="selBar" class="selbar hidden"></div>
  <div class="tbl-wrap" id="tblWrap"></div><div class="pager" id="pager"></div>`;
  // 16 ต.ค.: SKU ที่ INACTIVE แต่ยังมีของ — ค้นหารหัส/ชื่อแล้วไม่เจอในรายการ ACTIVE ให้บอกว่ามีอยู่ใน INACTIVE (ไม่งั้นเหมือนข้อมูลหาย)
  const renderIna = () => {
    const box = $('#inaBox', el); if (!box) return;
    const hint = (S.inactiveHint || []).filter(h => f.co === 'ALL' || !f.co || h.company === f.co);
    const q = String(f.q || '').trim().toLowerCase();
    const hit = !S.showAll && q.length >= 2 ? hint.filter(h => `${h.code} ${h.name}`.toLowerCase().includes(q)) : [];
    const live = !S.showAll && !q ? hint.filter(h => h.use3 > 0) : [];
    box.innerHTML = hit.length ? `<div class="callout warn" style="margin:8px 0">🔎 ไม่ได้ถูกซ่อน/หาย — พบ <b>${fmt(hit.length)}</b> รายการที่ตรงกับคำค้น แต่ทีมตั้งสถานะเป็น <b>INACTIVE</b> เลยไม่แสดงในรายการ (ใน Odoo ยังมีของ):
        <ul style="margin:4px 0 6px 18px;padding:0">${hit.slice(0, 8).map(h => `<li><b>${esc(h.code)}</b> ${esc(h.name)} <span class="muted small">(${esc(h.company)} · มีของรวม ${fmt(h.stock)} · เบิก 3 เดือน ${fmt(h.use3, 0)})</span></li>`).join('')}</ul>
        <button class="btn btn-sm" id="inaShow">แสดงรายการ INACTIVE</button></div>`
      : live.length ? `<div class="small muted" style="margin:6px 0">⚠ มี <b>${fmt(live.length)}</b> SKU ที่ตั้งเป็น INACTIVE แต่ยังมีของและมีการเบิกใน 3 เดือนล่าสุด — <a href="#" id="inaShow">ดูโดยรวม INACTIVE</a> แล้วตรวจสถานะ</div>` : '';
    const b = $('#inaShow', box); if (b) b.onclick = async e => { e.preventDefault(); S.showAll = true; await loadData(); viewSkus(el); };
  };
  // 20 ต.ค.: ค้นแค็ตตาล็อกสินค้าทั้งหมดจาก Odoo — สินค้าที่ไม่มีสต็อก/ยอดใช้/PO ไม่มีแถวใน dp (บอทไม่ส่งเป็น SKU) จึงเคยค้นไม่เจอ
  let catTimer = 0, catSeq = 0;
  const renderCat = () => {
    const box = $('#catBox', el); if (!box) return;
    const q = String(f.q || '').trim();
    clearTimeout(catTimer);
    if (q.length < 2) { box.innerHTML = ''; return; }
    catTimer = setTimeout(async () => {
      const my = ++catSeq;
      let rows = [];
      try { rows = await api('/api/catalog?q=' + encodeURIComponent(q) + (f.co && f.co !== 'ALL' ? '&company=' + encodeURIComponent(f.co) : '')); } catch { rows = []; }
      if (my !== catSeq) return;
      const inTbl = r => S.rows.some(x => x.it.code === r.code && (x.it.company || 'SLC') === r.company && `${x.it.code} ${x.it.inv_id} ${x.it.name} ${x.it.supplier}`.toLowerCase().includes(q.toLowerCase()));
      const miss = (rows || []).filter(r => !(r.inDp && r.inDp !== 'INACTIVE' && inTbl(r)));   // ซ่อนเฉพาะตัวที่อยู่ในตารางข้างล่างแล้ว
      box.innerHTML = miss.length ? `<div class="callout" style="margin:8px 0">📚 พบใน Odoo <b>${fmt(miss.length)}</b> รายการที่ไม่อยู่ในตารางนี้ — ไม่มีสต็อก/ยอดใช้/PO ในรอบข้อมูล (dp ไม่สร้างเป็น SKU) หรือถูกตั้ง INACTIVE
        <ul style="margin:4px 0 0 18px;padding:0">${miss.slice(0, 12).map(r => `<li><b>${esc(r.inv_id || r.code)}</b> ${esc(r.name || '')} <span class="muted small">(${esc(r.company)} · ${r.inDp === 'INACTIVE' ? 'INACTIVE — ติ๊ก "รวม INACTIVE"' : r.inDp ? 'มีใน dp แล้ว — ชื่อในตารางยังเป็นชื่อเดิม ค้นด้วยรหัส' : 'ไม่มีใน dp'})</span> <a href="#" class="catq" data-q="${esc(r.inv_id || r.code)}">ค้นรหัสนี้</a></li>`).join('')}</ul>${miss.length > 12 ? '<div class="small muted">… และอื่นๆ — พิมพ์คำค้นให้เจาะจงขึ้น</div>' : ''}</div>` : '';
      box.querySelectorAll('.catq').forEach(x => x.onclick = e => { e.preventDefault(); f.q = x.dataset.q; const fq = $('#fq', el); if (fq) fq.value = f.q; rerender(); });
    }, 350);
  };
  const rerender = () => { S.page = 0; renderTable(el); updAdvCount(el, skuAdvCount(f)); renderIna(); renderCat(); };
  bindAdvToggle(el, 'skus');
  $('#fq', el).oninput = e => { f.q = e.target.value; rerender(); };
  bindWhsSeg(el, () => viewSkus(el)); bindCoSeg(el, () => viewSkus(el));
  bindMsf(el, 'sLevel', f, 'level', 'ทุกสี', LEVEL_KEYS.map(k => ({ value: k, label: LEVELS[k].label })), rerender);
  bindMsf(el, 'sStatus', f, 'status', 'ทุก Status', ST_ALL, rerender);
  bindMsf(el, 'sCls', f, 'cls', 'ทุก Class', uniq(S.rows.map(x => x.it.class)), rerender);
  bindMsf(el, 'sSup', f, 'supplier', 'ทุก Supplier', uniq(S.rows.map(x => x.it.supplier)), rerender);
  for (const [id, key] of [['fPattern', 'pattern'], ['fTrend', 'trend']]) $('#' + id, el).onchange = e => { f[key] = e.target.value; rerender(); };
  $('#fBranch', el).onchange = e => { f.branchOnly = e.target.checked; rerender(); };
  $('#fPoLate', el).onchange = e => { f.poLate = e.target.checked; rerender(); };
  $('#fTeamOvr', el).onchange = e => { f.teamOvr = e.target.checked; rerender(); };
  $('#fHoard', el).onchange = e => { f.hoard = e.target.checked; rerender(); };
  $('#fGap', el).onchange = e => { f.usageGap = e.target.checked; rerender(); };
  $('#fAuto', el).onchange = e => { f.auto = e.target.value; rerender(); };
  $('#fConf', el).onchange = e => { f.conf = e.target.value; rerender(); };
  // 🔢 AVG/ด. — เปลี่ยนเครื่องหมายแล้ววาดใหม่ (ช่องตัวเลขโผล่/หาย) · พิมพ์เลขใช้ input เพื่อกรองทันทีโดยไม่เสียโฟกัส
  $('#fAvgOp', el).onchange = e => { f.avgOp = e.target.value; if (!f.avgOp) f.avgVal = ''; viewSkus(el); };
  $('#fAvgVal', el).oninput = e => { f.avgVal = e.target.value; rerender(); updAdvCount(el, skuAdvCount(f)); };
  $('#fAvgClear', el) && ($('#fAvgClear', el).onclick = e => { e.preventDefault(); f.avgOp = ''; f.avgVal = ''; viewSkus(el); });
  $('#fAbcClear', el) && ($('#fAbcClear', el).onclick = e => { e.preventDefault(); f.abc = ''; viewSkus(el); });
  $('#fClear', el).onclick = () => { S.f = { co: S.f.co, whs: 'ALL', q: '', cls: [], level: [], status: [], pattern: '', supplier: [], branchOnly: false, poLate: false, usageGap: false, trend: '', auto: '', abc: '', avgOp: '', avgVal: '' }; viewSkus(el); };
  $('#chkAll', el).onchange = async e => { S.showAll = e.target.checked; await loadData(); viewSkus(el); };
  { const n = S.rows.filter(x => (f.co === 'ALL' || (x.it.company || 'SLC') === f.co) && isMto(x.it)).length; const sp = $('#fMtoN', el); if (sp) sp.textContent = n ? ` (${fmt(n)})` : ''; }
  { const n = S.rows.filter(x => (f.co === 'ALL' || (x.it.company || 'SLC') === f.co) && isEx(x.it)).length; const sp = $('#fExN', el); if (sp) sp.textContent = n ? ` (${fmt(n)})` : ''; }
  $('#fEx', el).onchange = e => { try { localStorage.setItem('dp-hide-ex', e.target.checked ? '1' : '0'); } catch {} rerender(); };
  if (prLogStale()) loadPrLog().then(() => { if (location.hash.startsWith('#/skus')) renderTable(el); }).catch(() => {});   // 🛒 ป้ายเปิด PR แล้ว
  $('#fMto', el).onchange = e => { try { localStorage.setItem('dp-hide-mto', e.target.checked ? '1' : '0'); } catch {} rerender(); const n = $('#fMtoN', el); void n; };
  $('#btnCsv', el).onclick = () => exportCsv(sortedRows());
  $('#btnBuy', el).onclick = () => { const note = [f.co !== 'ALL' ? 'บริษัท ' + f.co : '', f.level.length ? 'สี ' + f.level.map(k => LEVELS[k].label).join('/') : '', f.status.length ? 'Status ' + f.status.join('/') : '', f.cls.length ? 'Class ' + f.cls.join('/') : '', f.q ? 'ค้น "' + f.q + '"' : ''].filter(Boolean).join(' · ');
    exportBuyXlsx(sortedRows().map(x => ({ it: x.it, r: x.r, qty: Math.round(x.r.suggestQty || 0) })), 'รายการ SKU', note); };
  renderTable(el); renderIna(); renderCat();
}
function sortedRows() {
  const col = COLS.find(c => c.key === S.sort.key) || COLS[8];
  const rows = filteredRows(true);
  rows.sort((a, b) => { const va = col.get(a), vb = col.get(b); if (va !== vb) return (va > vb ? 1 : -1) * S.sort.dir; const ca = a.r.covDays ?? 1e9, cb = b.r.covDays ?? 1e9; if (ca !== cb) return ca - cb; return b.r.value - a.r.value; });
  return rows;
}
// ค่าที่เลือกได้ของ Type (คลัง) และสถานะใช้งาน — ต้องตรงกับ WHS_VALUES/TEAM_FIELDS.active ใน src/index.js
const WHS_OPTS = ['EKW', 'TLH', 'Both', 'PHM'];
const ACTIVE_OPTS = ['ACTIVE', 'INACTIVE', 'ยาควบคุม', 'PHARMA'];
const selKey = it => `${it.company || 'SLC'}|${it.whs}|${it.code}`;
// ---------- ตรึงคอลัมน์ซ้ายของตาราง SKU ----------
// เจ้าของขอเอง 19 ก.ย. 2569: "แถวทางขวามันยาวไป ทำเป็นตัวเลื่อนให้หน่อย"
// ตารางนี้มี 26 คอลัมน์ กว้างเกินจอทุกเครื่อง · ของเดิม .tbl-wrap มี overflow:auto อยู่แล้ว
// แต่แถบเลื่อนแนวนอนไปอยู่ "ใต้แถวที่ 100" คือต้องเลื่อนลงสุดหน้าก่อนถึงจะเจอ — เท่ากับไม่มี
// แก้สองชั้น: (1) จำกัดความสูงกล่องตาราง แถบเลื่อนจึงติดอยู่ในจอเสมอ (CSS #tblWrap)
//            (2) ตรึงคอลัมน์ซ้ายถึงช่อง "SKU / ชื่อ" ไว้ เลื่อนไปขวาแล้วยังรู้ว่าดูตัวไหนอยู่
// ระยะ left ของแต่ละคอลัมน์วัดจากตารางจริงหลังวาดเสร็จ ไม่ fix ค่าไว้ เพราะความกว้างเปลี่ยนตามข้อมูล
// (ช่องติ๊กมีเฉพาะสิทธิ์ planner · คอลัมน์ m-hide ถูกซ่อนบนจอเล็ก — ทั้งสองอย่างทำให้ค่าคงที่ใช้ไม่ได้)
const FREEZE_UPTO = ['selcol', 'level', 'img', 'co', 'whs', 'code'];
function freezeSkuCols(el) {
  const tbl = $('#tblWrap table', el); if (!tbl) return;
  const wrap = $('#tblWrap', el);
  tbl.querySelectorAll('.frozen').forEach(c => { c.classList.remove('frozen', 'frozen-edge'); c.style.left = ''; });
  if (window.innerWidth < 900) { wrap.classList.remove('has-frozen'); return; }   // จอเล็กตรึงแล้วเหลือที่ดูไม่พอ
  const headCells = [...tbl.tHead.rows[0].cells];
  const idx = [];
  for (const key of FREEZE_UPTO) {
    const i = headCells.findIndex(th => th.classList.contains(key === 'selcol' ? 'selcol' : 'c-' + key));
    if (i >= 0 && getComputedStyle(headCells[i]).display !== 'none') idx.push(i);
  }
  if (!idx.length) { wrap.classList.remove('has-frozen'); return; }
  const last = idx[idx.length - 1];
  for (const i of idx) {
    const left = headCells[i].offsetLeft;
    for (const row of tbl.rows) {
      const c = row.cells[i]; if (!c) continue;
      c.classList.add('frozen'); if (i === last) c.classList.add('frozen-edge');
      c.style.left = left + 'px';
    }
  }
  wrap.classList.add('has-frozen');
}

function renderTable(el) {
  const rows = sortedRows();
  const start = S.page * S.pageSize; const pageRows = rows.slice(start, start + S.pageSize);
  const canSel = isPlanner();   // ทีมที่ดูอย่างเดียวไม่ต้องมีช่องติ๊ก จะได้ไม่เข้าใจผิดว่าแก้ได้
  const allOnPage = canSel && pageRows.length > 0 && pageRows.every(x => S.sel.has(selKey(x.it)));
  $('#tblWrap', el).innerHTML = `<table class="sku-tbl"><thead><tr>${canSel ? `<th class="selcol"><input type="checkbox" id="selAll" ${allOnPage ? 'checked' : ''} title="เลือก/ไม่เลือกทุกแถวในหน้านี้"></th>` : ''}${COLS.map(c => { const on = S.sort.key === c.key; const ind = on ? (S.sort.dir > 0 ? '▲' : '▼') : '⇅';
      return `<th data-key="${c.key}" class="c-${c.key} sortable ${c.num ? 'num' : ''} ${c.mHide ? 'm-hide' : ''} ${on ? 'sorted' : ''}" title="${esc(c.title ? c.title + ' · กดเพื่อเรียง' : 'กดเพื่อเรียงตาม' + c.label)}">${c.label}<span class="sort-ind">${ind}</span></th>`; }).join('')}</tr></thead>
    <tbody>${pageRows.map(x => { const k = selKey(x.it); return `<tr class="row ${S.sel.has(k) ? 'picked' : ''}" data-key="${k}">${canSel ? `<td class="selcol"><input type="checkbox" class="rowsel" data-key="${k}" ${S.sel.has(k) ? 'checked' : ''}></td>` : ''}${COLS.map(c => `<td class="c-${c.key} ${c.num ? 'num' : ''} ${c.mHide ? 'm-hide' : ''} ${c.cls || ''}">${c.render(x)}</td>`).join('')}</tr>`; }).join('') || `<tr><td colspan="${COLS.length + (canSel ? 1 : 0)}" class="muted">ไม่พบรายการ</td></tr>`}</tbody></table>`;
  freezeSkuCols(el);
  const pages = Math.max(1, Math.ceil(rows.length / S.pageSize));
  $('#pager', el).innerHTML = `<span>แสดง ${rows.length ? start + 1 : 0}–${Math.min(rows.length, start + S.pageSize)} จาก ${rows.length.toLocaleString()} SKU</span>
    <span><button class="btn btn-sm" id="pgPrev" ${S.page === 0 ? 'disabled' : ''}>‹ ก่อนหน้า</button> หน้า ${S.page + 1}/${pages} <button class="btn btn-sm" id="pgNext" ${S.page >= pages - 1 ? 'disabled' : ''}>ถัดไป ›</button></span>`;
  $$('th.sortable', el).forEach(th => th.onclick = () => { const k = th.dataset.key; if (!k) return; if (S.sort.key === k) S.sort.dir *= -1; else { S.sort.key = k; S.sort.dir = 1; } renderTable(el); });
  $$('tr.row', el).forEach(tr => tr.onclick = () => openDrawer(tr.dataset.key));
  $$('.rowsel', el).forEach(cb => {
    cb.onclick = e => {   // ต้องกัน event ไม่ให้ทะลุไปเปิด drawer ของแถวนั้น
      e.stopPropagation();
      const k = cb.dataset.key; if (cb.checked) S.sel.add(k); else S.sel.delete(k);
      cb.closest('tr').classList.toggle('picked', cb.checked);
      const boxes = $$('.rowsel', el); const sa = $('#selAll', el);
      if (sa) sa.checked = boxes.length > 0 && boxes.every(b => b.checked);
      renderSelBar(el);
    };
  });
  $('#selAll', el) && ($('#selAll', el).onchange = e => {
    for (const x of pageRows) { const k = selKey(x.it); if (e.target.checked) S.sel.add(k); else S.sel.delete(k); }
    renderTable(el);
  });
  renderSelBar(el);
  $('#pgPrev', el).onclick = () => { S.page--; renderTable(el); window.scrollTo(0, 0); };
  $('#pgNext', el).onclick = () => { S.page++; renderTable(el); window.scrollTo(0, 0); };
}
// แถบ "เลือกไว้ n รายการ" — โผล่เฉพาะตอนมีของเลือกจริง จะได้ไม่กินที่หน้าจอเปล่าๆ
function renderSelBar(el) {
  const bar = $('#selBar', el); if (!bar) return;
  const n = S.sel.size;
  if (!n || !isPlanner()) { bar.classList.add('hidden'); bar.innerHTML = ''; return; }
  const total = filteredRows(true).length;
  bar.classList.remove('hidden');
  bar.innerHTML = `<span>เลือกไว้ <b>${fmt(n)}</b> รายการ</span>
    <button class="btn btn-sm" id="selAllFiltered">เลือกทั้งหมดที่กรองไว้ (${fmt(total)})</button>
    <button class="btn btn-sm btn-ghost" id="selClear">ล้างที่เลือก</button>
    <button class="btn btn-sm btn-primary" id="selEdit" style="margin-left:auto">✏️ แก้ค่าหลายตัว (${fmt(n)})</button>`;
  $('#selAllFiltered', el).onclick = () => { for (const x of filteredRows(true)) S.sel.add(selKey(x.it)); renderTable(el); };
  $('#selClear', el).onclick = () => { S.sel.clear(); renderTable(el); };
  $('#selEdit', el).onclick = () => openBulkEdit(el);
}
// ---------- แก้หลาย SKU พร้อมกัน (เฟส 2 · 17 ก.ย. 2569) ----------
// เหตุผลที่ต้องมี: เดิมการแก้ Class/MOQ ทีละหลายร้อยแถวทำใน Excel ทีเดียวจบ ถ้าเว็บแก้ได้ทีละตัวอย่างเดียว
// การเลิกอัปโหลดไฟล์ Master จะกลายเป็นการถอยหลัง — ตัวนี้จึงเป็นเงื่อนไขของการปิดไฟล์ Excel จริงๆ
// **ไม่มี Type (whs) ในนี้โดยตั้งใจ** — การเปลี่ยน Type คือการย้ายกุญแจหลัก ซึ่งชนกับแถวที่มีอยู่ได้ ต้องทำทีละตัว
const BULK_FIELDS = [
  { k: 'class',       label: 'Class',                type: 'text',   hint: 'AR* = Auto PO' },
  { k: 'lt_days',     label: 'Lead time (วัน)',       type: 'number' },
  { k: 'moq',         label: 'MOQ',                  type: 'number' },
  { k: 'mult',        label: 'สั่งเป็นทวีคูณของ',       type: 'number' },
  { k: 'whs_max',     label: 'เพดานคลัง (WHS Max)',   type: 'number' },
  { k: 'capacity',    label: 'Capacity ผู้ขาย',        type: 'number' },
  { k: 'active',      label: 'สถานะใช้งาน',            type: 'select', opts: ACTIVE_OPTS },
];
function openBulkEdit(el) {
  const keys = [...S.sel].map(k => { const [company, whs, code] = k.split('|'); return { company, whs, code }; });
  if (!keys.length) return;
  const sample = [...S.sel].slice(0, 8).map(k => k.split('|')[2]);
  const wrap = document.createElement('div');
  wrap.className = 'bulk-wrap';
  wrap.innerHTML = `<div class="bulk-backdrop"></div>
  <div class="bulk-modal card" role="dialog" aria-modal="true">
    <h3>✏️ แก้ค่าหลายตัวพร้อมกัน <span class="small muted">${fmt(keys.length)} SKU</span></h3>
    <p class="small muted" style="margin:0 0 10px">ติ๊กเฉพาะช่องที่ต้องการเปลี่ยน — ช่องที่ไม่ติ๊กจะไม่ถูกแตะเลย · <b>ติ๊กแล้วเว้นว่าง = ล้างค่าให้เป็นว่าง</b><br>
      ตัวอย่างที่เลือกไว้: ${sample.map(c => `<code>${esc(c)}</code>`).join(' ')}${keys.length > sample.length ? ` …และอีก ${fmt(keys.length - sample.length)}` : ''}<br>
      <b>Type (คลัง) เปลี่ยนหมู่ไม่ได้</b> เพราะเป็นกุญแจหลักของแถว ต้องเปิดทีละตัวที่การ์ด "ข้อมูลหลักของ SKU"</p>
    <form id="bulkForm" onsubmit="return false">
      ${BULK_FIELDS.map(f => `<div class="bulk-row">
        <label class="chk"><input type="checkbox" class="bulk-on" data-k="${f.k}"> <span>${esc(f.label)}</span></label>
        ${f.type === 'select'
          ? `<select name="${f.k}" disabled>${f.opts.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join('')}</select>`
          : `<input type="${f.type}" name="${f.k}" ${f.type === 'number' ? 'min="0"' : 'maxlength="500"'} placeholder="${esc(f.hint || '')}" disabled>`}
      </div>`).join('')}
    </form>
    <div class="callout warn hidden" id="bulkPreview" style="margin-top:10px"></div>
    <div class="form-actions" style="margin-top:12px">
      <button class="btn btn-ghost" id="bulkCancel">ยกเลิก</button>
      <button class="btn btn-primary" id="bulkGo" disabled>บันทึก</button>
    </div>
  </div>`;
  document.body.appendChild(wrap);
  const close = () => wrap.remove();
  wrap.querySelector('.bulk-backdrop').onclick = close;
  wrap.querySelector('#bulkCancel').onclick = close;
  const form = wrap.querySelector('#bulkForm');
  const readBulk = () => {
    const out = {};
    for (const cb of wrap.querySelectorAll('.bulk-on')) if (cb.checked) out[cb.dataset.k] = form.elements[cb.dataset.k].value;
    return out;
  };
  const refresh = () => {
    for (const cb of wrap.querySelectorAll('.bulk-on')) form.elements[cb.dataset.k].disabled = !cb.checked;
    const f = readBulk(); const ks = Object.keys(f);
    wrap.querySelector('#bulkGo').disabled = !ks.length;
    const pv = wrap.querySelector('#bulkPreview');
    if (!ks.length) { pv.classList.add('hidden'); return; }
    pv.classList.remove('hidden');
    pv.innerHTML = `จะเปลี่ยน <b>${fmt(keys.length)}</b> SKU: ` + ks.map(k => {
      const lbl = BULK_FIELDS.find(x => x.k === k).label;
      return `<b>${esc(lbl)}</b> → ${f[k] === '' ? '<i>(ว่าง)</i>' : `<code>${esc(f[k])}</code>`}`;
    }).join(' · ');
  };
  wrap.addEventListener('input', refresh); wrap.addEventListener('change', refresh); refresh();
  wrap.querySelector('#bulkGo').onclick = async () => {
    const fields = readBulk();
    const btn = wrap.querySelector('#bulkGo'); btn.disabled = true; btn.textContent = 'กำลังบันทึก…';
    try {
      const r = await api('/api/items/fields-bulk', { method: 'POST', body: { keys, fields } });
      close(); S.sel.clear();
      await loadData(); route();
      toast(`แก้ ${fmt(r.updated)} จาก ${fmt(r.requested)} SKU แล้ว ✓ ดูย้อนหลังได้ที่เมนู "ประวัติ"`, 4000);
    } catch (e) { btn.disabled = false; btn.textContent = 'บันทึก'; toast('บันทึกไม่สำเร็จ: ' + e.message, 4000); }
  };
}
function exportCsv(rows) {
  const head = ['Company', 'WHS', 'Code', 'Inventory ID', 'Name', 'Class', 'UoM', 'Supplier', 'Level', 'Status', 'Manual status', 'Sheet status', 'AVG/month', 'Available', 'Branch', 'PO outstanding', 'Coverage days', 'Coverage months', 'Run-out date', 'LT days', 'Safety days', 'ROP', 'Order-up-to', 'Suggest qty', 'Suggest value', 'Cost', 'Trend %', 'Pattern', 'CV', 'Note',
    'MOQ', 'Mult', 'WHS max', 'Capacity', 'Active', 'Team note (latest)', 'Team note by/date', 'Team exemption until',
    'Hoard: branch excess qty', 'Hoard: branch excess value', 'Hoard: move to WHS', 'Hoard: PO overlap qty'];
  const lines = [head.join(',')].concat(rows.map(({ it, r, eff }) => [it.company || 'SLC', it.whs, it.code, it.inv_id, it.name, it.class, it.uom, it.supplier, LEVELS[r.level].label, eff, it.manual_status || '', it.sheet_status, r.avg, r.available, r.sohBranch, r.po, r.covDays ?? '', r.covMonths ?? '', r.runOut || '', r.lt, r.safetyDays, r.rop, r.orderUpTo, r.suggestQty, r.suggestValue, it.cost || '', r.stats.trendPct, r.stats.pattern, r.stats.cv, it.note || '',
      it.moq ?? '', it.mult ?? '', it.whs_max ?? '', it.capacity ?? '', it.active || '', it.nt?.text || '', it.nt ? `${it.nt.author} ${String(it.nt.at || '').slice(0, 10)}` : '', teamOvrOf(it) ? (it.nt.until || 'ไม่หมดอายุ') : '',
      r.hoard?.excess ?? '', r.hoard?.excessValue ?? '', r.hoard?.move ?? '', r.hoard?.poDup ?? ''].map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')));
  const blob = new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `demand-plan-${S.asOf || 'export'}.csv`; a.click();
}

// 📗 Excel ส่งทีมจัดซื้อ (20 ต.ค. 2569) — ชีต "สรุป" (จำนวน SKU/มูลค่าแยกตามความเร่งด่วน) + ชีต "รายการ" (รหัส/ชื่อ/ผู้ขาย/คงเหลือ/PO/จำนวนที่ควรสั่ง/ราคา/มูลค่า)
//   list = [{ it, r, qty }] — qty = จำนวนที่จะสั่ง (หน้าเสนอซื้อใช้ค่าที่ทีมแก้ · หน้า SKU ใช้ค่าที่ระบบแนะนำ)
async function exportBuyXlsx(list, title, filterNote = '') {
  if (!window.XLSX) { toast('ยังโหลดตัวสร้าง Excel ไม่เสร็จ ลองใหม่อีกครั้ง'); return; }
  if (!list.length) { toast('ไม่มีรายการให้ส่งออก'); return; }
  // เลข PO ที่ค้างอยู่ (ถ้า dp มีข้อมูล) — แนบให้ทีมจัดซื้อรู้ว่ามี PO ค้างใบไหนแล้ว
  const poOf = new Map();
  for (const co of [...new Set(list.map(x => x.it.company || 'SLC'))]) {
    try { for (const o of await api('/api/open-pos?company=' + encodeURIComponent(co))) { const k = co + '|' + (o.code || o.inv_id); (poOf.get(k) || poOf.set(k, []).get(k)).push(`${o.po} (${fmt(o.outstanding ?? o.line_qty)})`); if (o.inv_id) poOf.set(co + '|' + o.inv_id, poOf.get(k)); } } catch { }
  }
  const sorted = list.slice().sort((a, b) => (LEVELS[a.r.level].order - LEVELS[b.r.level].order) || ((b.qty * (+b.it.cost || 0)) - (a.qty * (+a.it.cost || 0))));
  const head = ['#', 'บริษัท', 'รหัส', 'Inventory ID', 'ชื่อสินค้า', 'Class', 'Auto/Non-Auto', 'ผู้ขาย', 'ความเร่งด่วน', 'คงเหลือพร้อมใช้', 'PO ค้าง (จำนวน)', 'เลข PO ที่ค้าง', 'ใช้เฉลี่ย/เดือน', 'เหลือใช้ (วัน)', 'หมดวันที่', 'LT (วัน)', 'ROP', 'ควรสั่งภายใน', 'จำนวนที่ควรสั่ง', 'หน่วย', 'MOQ', 'ราคา/หน่วย (บาท)', 'มูลค่า (บาท)'];
  const rows = sorted.map((x, i) => { const { it, r } = x; const val = Math.round((+it.cost || 0) * x.qty * 100) / 100;
    const poKey = (it.company || 'SLC') + '|' + (it.code || it.inv_id); const pos = (poOf.get(poKey) || poOf.get((it.company || 'SLC') + '|' + it.inv_id) || []).join(', ');
    return [i + 1, it.company || 'SLC', it.code, it.inv_id || '', it.name || '', it.class || '', isAutoPO(it) ? 'Auto PO' : 'Non-Auto', it.supplier || '', LEVELS[r.level].label,
      Math.round(r.available), Math.round(r.po || 0), pos, Math.round((r.avg || 0) * 10) / 10, r.covDays === null ? '' : Math.round(r.covDays), r.runOut ? String(r.runOut).slice(0, 10) : '', r.lt, Math.round(r.rop || 0),
      r.ovr ? '' : (r.daysToROP === null ? '' : r.daysToROP <= 0 ? 'วันนี้' : String(r.orderBy || '').slice(0, 10)), x.qty, it.uom || '', it.moq || '', it.cost || '', val]; });
  const lv = {}; for (const x of sorted) { const k = LEVELS[x.r.level].label; const o = lv[k] || (lv[k] = { n: 0, v: 0 }); o.n++; o.v += (+x.it.cost || 0) * x.qty; }
  const totV = sorted.reduce((a, x) => a + (+x.it.cost || 0) * x.qty, 0);
  const when = new Date();
  const sum = [[`${title} — ส่งทีมจัดซื้อ`], [`ข้อมูล ณ ${S.asOf || '–'} · สร้างเมื่อ ${when.toLocaleString('th-TH')}`], [filterNote ? `ตัวกรอง: ${filterNote}` : ''], [],
    ['ความเร่งด่วน', 'จำนวน SKU', 'มูลค่าที่ควรสั่ง (บาท)'],
    ...Object.keys(LEVELS).map(k => LEVELS[k].label).filter(l => lv[l]).map(l => [l, lv[l].n, Math.round(lv[l].v)]),
    ['รวม', sorted.length, Math.round(totV)], [], ['หมายเหตุ: จำนวนที่ควรสั่งตามสูตรของระบบ (order-up-to − คงเหลือ − PO ค้าง ปัดตาม MOQ/Multiple) · ทีมจัดซื้อโปรดตรวจก่อนสั่งจริง']];
  const wb = XLSX.utils.book_new();
  const ws0 = XLSX.utils.aoa_to_sheet(sum); ws0['!cols'] = [{ wch: 30 }, { wch: 14 }, { wch: 24 }];
  const ws = XLSX.utils.aoa_to_sheet([head, ...rows]);
  ws['!cols'] = [4, 9, 20, 18, 46, 8, 12, 28, 12, 12, 12, 30, 12, 11, 12, 8, 10, 14, 14, 8, 8, 12, 14].map(w => ({ wch: w }));
  ws['!freeze'] = { xSplit: 0, ySplit: 1 }; ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length, c: head.length - 1 } }) };
  XLSX.utils.book_append_sheet(wb, ws0, 'สรุป'); XLSX.utils.book_append_sheet(wb, ws, 'รายการ');
  XLSX.writeFile(wb, `dp_จัดซื้อ_${when.toISOString().slice(0, 10)}.xlsx`);
  toast(`ส่งออก Excel แล้ว ${fmt(sorted.length)} รายการ`);
}

// ============================================================
//  DRAWER: SKU detail + edit + what-if
// ============================================================
// การ์ดค่าพยากรณ์จากโมเดล ML — โชว์ทั้งค่าโมเดลและค่าเฉลี่ยย้อนหลังคู่กันเสมอ พร้อมบอกว่า "ตอนนี้ระบบใช้ตัวไหนคิด"
const FC_SEG_LBL = { 'Smooth (นิ่ง)': 'นิ่ง — พยากรณ์ได้ดี', 'Intermittent (ใช้เป็นช่วง)': 'ใช้เป็นช่วงๆ',
  'Erratic (แกว่ง)': 'แกว่ง — เชื่อได้ปานกลาง', 'Lumpy (กระโดด)': 'กระโดด — พยากรณ์ไม่ได้ ใช้ min–max แทน' };
// กล่อง "AI แนะนำ" บนสุดของหน้ารายละเอียด SKU — ตอบคำถามเดียว: "ตกลงต้องสั่งไหม เท่าไร"
// ใช้ evaluate() ตัวเดียวกับทั้งระบบ เพียงแต่บังคับเปิดค่าพยากรณ์ (เหมือนหน้า "เสนอซื้อ (AI)")
// ตัวเลขจึงตรงกับที่หน้านั้นเสนอเป๊ะ — ถ้าไม่ตรงแปลว่ามีสูตรซ้อนอยู่ที่ไหนสักแห่ง ให้ตามหาแล้วลบทิ้ง
function aiAdviceBox(it) {
  if (it.fc_next === null || it.fc_next === undefined) return '';
  const cf = confOf(it), ai = aiEval(it);
  const qty = ai.suggestQty, pk = packText(it, qty);
  const L = LEVELS[ai.level] || LEVELS.grey;
  const cov = ai.covDays === null ? '∞' : `${fmt(ai.covDays)} วัน`;
  if (!(qty > 0)) {
    return `<div class="callout ok" style="margin-top:12px"><b>🤖 AI: ยังไม่ต้องสั่งตอนนี้</b> — ของที่มีพอใช้อีก <b>${cov}</b>
      (โมเดลคาดว่าเดือนหน้าใช้ ${fmt(it.fc_next, 0)} ${esc(it.uom || '')}) · จะถึงจุดสั่งซื้อประมาณ ${ai.orderBy ? fmtDate(ai.orderBy) : '–'}</div>`;
  }
  if (cf.k === 'low') {
    return `<div class="callout warn" style="margin-top:12px"><b>🤖 AI: ของกำลังจะไม่พอ (เหลืออีก ${cov}) แต่เชื่อค่าพยากรณ์ตัวนี้ไม่ได้</b>
      <div class="small" style="margin-top:4px">${esc(cf.why)}</div>
      <div class="small" style="margin-top:4px">ให้ใช้ Min/Max ที่ทีมตั้งเองตัดสินแทน · ถ้าจะสั่งตามสูตร จำนวนที่ได้คือ ${fmt(qty)} ${esc(it.uom || '')}</div></div>`;
  }
  const urgent = ai.level === 'red' || ai.level === 'orange';
  // ตัวเลข "แนะนำสั่ง" ในแถบสรุปด้านบนมาจากกฎเดิม (ค่าเฉลี่ยย้อนหลัง) ถ้าสวิตช์ DP-Forecast ยังปิดอยู่
  // จึงต้องบอกความต่างให้ชัด ไม่งั้นผู้ใช้จะเห็น 2 ตัวเลขบนจอเดียวกันแล้วงงว่าอันไหนจริง
  const row0 = S.rows.find(x => x.it === it);
  const oldQ = row0 && row0.r.avgSrc !== 'forecast' ? row0.r.suggestQty : null;
  const dq = (oldQ !== null && oldQ > 0) ? Math.round((qty / oldQ - 1) * 100) : null;
  return `<div class="ai-advice ${urgent ? 'urgent' : ''}" style="margin-top:12px">
    <div class="ai-advice-main">
      <div class="ai-advice-lab">🤖 AI แนะนำให้สั่งตอนนี้ ${chip(ai.level, L.label)} <span class="chip conf-${cf.k}">มั่นใจ${CONF_LBL[cf.k]}</span></div>
      <div class="ai-advice-qty">${fmt(qty)} <small>${esc(it.uom || '')}</small></div>
      ${pk ? `<div class="small muted">${esc(pk)}</div>` : ''}
      ${it.cost ? `<div class="small muted">มูลค่าประมาณ ${fmtBaht(qty * (+it.cost))}</div>` : ''}
    </div>
    <div class="ai-advice-why">
      <div class="small">ของที่มีพอใช้อีก <b>${cov}</b> · Lead time ${fmt(ai.lt)} วัน · โมเดลคาดเดือนหน้าใช้ <b>${fmt(ai.fc, 0)}</b> ${esc(it.uom || '')}${ai.avgHist > 0 ? ` (เฉลี่ยย้อนหลัง ${fmt(ai.avgHist, 0)})` : ''}</div>
      <div class="small muted" style="margin-top:3px">${esc(cf.why)}</div>
      <div class="small muted" style="margin-top:3px">สั่งถึงระดับ ${fmt(ai.orderUpTo)} = ใช้ ${fmt(ai.lt)} วันรอของ + ${fmt(ai.safetyDays)} วันเผื่อ + รอบสั่งถัดไป · ปัด MOQ/จำนวนต่อแพ็คแล้ว</div>
      ${dq === null ? '' : `<div class="small" style="margin-top:3px">เทียบกับกฎเดิมที่ยังใช้อยู่ในช่อง “แนะนำสั่ง” ด้านบน (<b>${fmt(oldQ)}</b>) — AI สั่ง <b class="${dq > 0 ? 'tr-up' : dq < 0 ? 'tr-down' : ''}">${dq > 0 ? 'มากกว่า' : dq < 0 ? 'น้อยกว่า' : 'เท่ากัน'} ${Math.abs(dq)}%</b> เพราะใช้ค่าพยากรณ์และตัวคูณเผื่อจากความคลาดเคลื่อนจริงแทนการเผื่อ 30 วันตายตัว</div>`}
      ${isPlanner() ? `<button class="btn btn-sm btn-primary" id="drAiBasket" style="margin-top:8px">➕ ใส่ตะกร้าเสนอซื้อ</button>
        <span class="small muted" style="margin-left:8px">แล้วไปกดส่งให้บอทเปิด PR ที่เมนู “เสนอซื้อ (AI)”</span>` : ''}
    </div>
  </div>`;
}

/* 📋 รายละเอียดใบ PR ที่คนกรอกตอนกด "เปิด PR" (23 ก.ย. 2569)
   เจ้าของ: "Feature เปิด PR ดีมาก แต่ขอเพิ่ม Detail ตอนเปิด: Date = Today · Urgency = High · Impact = High ·
             Target date default = Today + Lead time แต่ปรับได้ (เผื่ออยากเปิดไวขึ้น) · Delivery Location = EKW-WHS ·
             Note ด้านล่างระบุ 'สินค้าเร่งด่วนพิเศษ' ทำเป็น textbox ให้พิมพ์ได้ และใส่ target date ลงไปด้วย"
   ใช้ร่วมกัน 2 ที่: กล่องเปิด PR จากหน้า SKU (drawerPrDialog) และกล่องส่งเข้าคิวของหน้าเสนอซื้อ (confirmSendPr)
   ค่าที่กรอกติดไปกับทุกแถวใน pr_queue (urgency/impact/target_date/location/pr_note) → บอท pr_create.py เอาไปใส่หัวใบ (urgency/impact/description)
   และบรรทัด (date_required = target date · location_id = Delivery Location ตามชื่อ) · **dp ไม่คุยกับ Odoo เอง** เหมือนเดิม
   วันที่ = เวลาไทย (UTC+7) แบบเดียวกับ pmToday — ห้ามใช้ new Date().toISOString() ตรงๆ (ตอนดึกจะกลายเป็นวันพรุ่งนี้/เมื่อวานตาม UTC) */
const PR_LVL = { high: 'High (สูง)', medium: 'Medium (ปานกลาง)', low: 'Low (ต่ำ)' };
const PR_DEFAULT_LOC = 'EKW-WHS';                       // คลังปลายทางที่ทีมใช้เปิด PR ปกติ (เจ้าของระบุ 23 ก.ย. 2569) — เป็นค่าตั้งต้น แก้ในกล่องได้
const PR_NOTE_DEFAULT = 'สินค้าเร่งด่วนพิเศษ';
const thTodayISO = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const isoPlus = (iso, days) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + Math.max(0, Math.round(+days || 0))); return d.toISOString().slice(0, 10); };
const prNoteAuto = target => `${PR_NOTE_DEFAULT} — ต้องการของภายใน ${fmtDate(target)} (${target})`;
/** HTML ฟอร์มรายละเอียดใบ PR · lt = lead time (วัน) ที่ใช้คิด target date ตั้งต้น · multi = ใช้ในกล่องหลายรายการ (ว่าง = วันนี้ + LT ของแต่ละตัว) */
function prDetailFields({ lt = 0, multi = false, ltMax = null } = {}) {
  const today = thTodayISO(); const target = isoPlus(today, multi ? (ltMax ?? lt) : lt);
  const sel = (id, cur) => `<select id="${id}">${Object.entries(PR_LVL).map(([k, l]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  return `<div class="card" style="margin-top:10px;padding:10px 12px;border-left:3px solid var(--brand)"><b>📋 รายละเอียดใบ PR</b> <span class="small muted">— ค่าเหล่านี้จะไปอยู่บนใบขอซื้อใน Odoo ตามที่กรอก (บอทไม่เดาเอง)</span>
    <div class="form" style="margin-top:8px">
      <label><span>วันที่เปิดใบ (Date)</span><input type="text" value="${fmtDate(today)} (${today})" disabled title="= วันนี้ ตามเวลาไทย (Odoo: date_start)"></label>
      <label><span>Urgency</span>${sel('dprUrg', 'high')}</label>
      <label><span>Impact</span>${sel('dprImp', 'high')}</label>
      <label><span>Target date <span class="small muted">(วันที่ต้องการของ)</span></span><input type="date" id="dprTarget" value="${target}" min="${today}" data-auto="${target}">
        <span class="small muted" id="dprTargetNote">${multi ? `ตั้งต้น = วันนี้ + LT มากสุดของรายการที่เลือก (${fmt(ltMax ?? lt)} วัน) · <b>ล้างช่องนี้ = แต่ละตัวใช้ วันนี้ + LT ของตัวเอง</b> · แก้ให้เร็วขึ้นได้ถ้ารีบ` : `= วันนี้ + Lead time ${fmt(lt)} วัน · แก้ให้เร็วขึ้นได้ถ้ารีบ (บอทใส่ที่ Request Date ของบรรทัด)`}</span></label>
      <label><span>Delivery Location</span><input type="text" id="dprLoc" value="${PR_DEFAULT_LOC}" list="dprLocList" maxlength="80" placeholder="เช่น EKW-WHS"><datalist id="dprLocList"><option value="EKW-WHS"></option><option value="TLH-WHS"></option></datalist>
        <span class="small muted">ชื่อคลังตามที่เห็นในช่อง Delivery Location ของ Odoo (บอทค้นด้วยชื่อนี้ ไม่เจอ = ใช้คลังจากใบล่าสุดของบริษัทแล้วบอกในผล)</span></label>
      <label class="full"><span>Note <span class="small muted">(ไปอยู่แท็บ <b>Notes</b> ของใบ PR ใน Odoo · พิมพ์หลายบรรทัดได้ เช่น แบ่งส่ง 2 Lot / Lot 1 … / Lot 2 …)</span></span><textarea id="dprNote" rows="5" maxlength="1500" data-auto="1" style="width:100%;resize:vertical">${esc(prNoteAuto(target))}</textarea></label>
    </div></div>`;
}
/** ผูก event: เปลี่ยน target date แล้ว note ที่ยังเป็นข้อความอัตโนมัติจะอัปเดตวันที่ตาม (ถ้าคนพิมพ์แก้ note เองแล้ว ไม่ยุ่ง) */
function bindPrDetail() {
  const t = $('#dprTarget'), n = $('#dprNote'); if (!t || !n) return;
  n.addEventListener('input', () => { n.dataset.auto = ''; });
  t.addEventListener('input', () => { if (n.dataset.auto && t.value) n.value = prNoteAuto(t.value); });
}
/** อ่านค่าจากฟอร์ม + ตรวจ · คืน {urgency, impact, target_date, location, pr_note} · target_date เป็น null ได้เฉพาะโหมดหลายรายการ (allowEmptyTarget) */
function readPrDetail({ allowEmptyTarget = false } = {}) {
  const today = thTodayISO();
  const target = ($('#dprTarget')?.value || '').trim();
  if (!target && !allowEmptyTarget) throw new Error('กรอก Target date (วันที่ต้องการของ) ก่อน');
  if (target && !/^\d{4}-\d{2}-\d{2}$/.test(target)) throw new Error('Target date ไม่ถูกต้อง');
  if (target && target < today) throw new Error(`Target date ต้องไม่ก่อนวันนี้ (${fmtDate(today)})`);
  const location = ($('#dprLoc')?.value || '').trim();
  if (!location) throw new Error('กรอก Delivery Location ก่อน (เช่น EKW-WHS)');
  return { urgency: $('#dprUrg')?.value || 'high', impact: $('#dprImp')?.value || 'high', target_date: target || null, location, pr_note: ($('#dprNote')?.value || '').trim().slice(0, 1500) };
}
/** ข้อความสรุปรายละเอียด (ใช้ในเหตุผลของคิว + ตารางคิว) */
const prDetailText = d => d ? [`Urgency ${PR_LVL[d.urgency] ? d.urgency : '-'}`, `Impact ${d.impact || '-'}`, d.target_date ? `Target ${fmtDate(d.target_date)}` : '', d.location ? `📍 ${d.location}` : ''].filter(Boolean).join(' · ') : '';

/* 🛒 เปิด PR จากหน้ารายละเอียด SKU (22 ก.ย. 2569) — เจ้าของ: "ตอนดูราย SKU ให้กดออก PR ได้เลย แล้ววิ่งไป Auto approve ที่ทำไว้แล้ว"
   ใช้คิวเดิม POST /api/pr-queue ชุดเดียวกับหน้า "เสนอซื้อ (AI)" / โปรพิเศษ / งานพิเศษ → บอท Auto_Approve_Odoo แท็บ "🛒 PR รอเปิด" หยิบไปเปิด PR ร่าง + ส่งขออนุมัติ
   → เจ้าของ approve ในแท็บเดิมของบอทตามปกติ · **ยังคงหลัก 2 จังหวะ** (คนกดที่นี่ 1 · คนกดที่บอท 1) ไม่มีอะไรถูกสั่งจากปุ่มนี้ทันที
   จำนวนตั้งต้น = AI แนะนำ (ถ้ามีค่าพยากรณ์) ไม่มีก็กฎเดิม (r.suggestQty) — ทั้งคู่มาจาก evaluate() ตามกฎข้อ 1 · ปัด MOQ/ทวีคูณด้วย orderRound()
   เหตุผลในคิวต้องบอกที่มาทุกตัวเลข (กฎ "ทุกอย่างต้องมีที่มาที่ไป") + ข้อความที่คนพิมพ์เพิ่ม */
function drawerPrDialog(row, btn) {
  const { it, r } = row; const co = it2co(it);
  const hasFc = it.fc_next !== null && it.fc_next !== undefined;
  const ai = hasFc ? aiEval(it) : null, cf = hasFc ? confOf(it) : null;
  const base = ai && ai.suggestQty > 0 ? ai.suggestQty : (r.suggestQty > 0 ? r.suggestQty : (r.minToGreen || 0));
  const q0 = orderRound(it, base);
  const srcQ = ai && ai.suggestQty > 0 ? 'AI แนะนำ' : r.suggestQty > 0 ? 'กฎเดิมแนะนำ' : r.minToGreen ? 'ขั้นต่ำให้เขียว' : 'ยังไม่ถึงจุดสั่ง — กรอกเอง';
  const cov = r.covDays === null ? '∞' : `${fmt(r.covDays)} วัน`;
  const compsFor = qty => compNeeds([{ company: co, code: it.code, qty, name: it.name || it.code }]).filter(n => n.short > 0 && n.row);
  const compHtml = qty => { const comps = compsFor(qty); if (!comps.length) return '';
    return `<div class="callout" style="margin-top:10px"><b>🔗 ของพ่วงที่จะไม่พอ ถ้าสั่ง ${fmt(qty)} — ${fmt(comps.length)} รายการ</b>
      <div class="small muted">คิดจาก จำนวนที่จะสั่ง × อัตราส่วนที่ผูกไว้ − (มีอยู่ + PO ค้าง)</div>
      ${comps.map((n, i) => `<label style="display:flex;gap:8px;align-items:flex-start;margin-top:6px;cursor:pointer"><input type="checkbox" class="pr-comp" data-i="${i}" checked style="margin-top:3px">
        <span><b>${esc(n.row.it.name || n.code)}</b> — ต้องมี ${fmt(n.need, 1)} · มี ${fmt(n.have)}${n.po ? ` +PO ${fmt(n.po)}` : ''} → <b class="bad">ขาด ${fmt(n.short, 1)} → สั่ง ${fmt(n.order)} ${esc(n.row.it.uom || '')}</b></span></label>`).join('')}</div>`; };
  openModal(`🛒 เปิด PR — ${it.name}`, `
    <div class="small muted" style="margin-bottom:8px"><span class="tag tag-co">${esc(COMPANY_LBL[co] || co)}</span> ${esc(it.code)} · ${esc(it.inv_id || '')} · ${esc(it.supplier || 'ไม่ระบุผู้ขาย')} · นับเป็น <b>${esc(it.uom || '–')}</b></div>
    <div class="facts" style="margin-bottom:10px">
      <div class="fact"><div class="l">เหลือใช้</div><div class="v">${cov}</div><div class="s">พร้อมใช้ ${fmt(r.available)} + PO ค้าง ${fmt(r.po)} · LT ${fmt(r.lt)} วัน${ltBufTxt(r)}</div></div>
      <div class="fact"><div class="l">ROP / ใช้เฉลี่ย</div><div class="v">${fmt(r.rop)}</div><div class="s">AVG ${fmt(r.avg, 1)}/เดือน${r.avgSrc === 'forecast' ? ' (พยากรณ์)' : ''}</div></div>
      <div class="fact"><div class="l">🤖 AI แนะนำ</div><div class="v">${ai ? fmt(ai.suggestQty) : '–'}</div><div class="s">${ai ? `มั่นใจ${CONF_LBL[cf.k]} · คาดเดือนหน้า ${fmt(ai.fc, 0)}` : 'ไม่มีค่าพยากรณ์ของ SKU นี้'}</div></div>
      <div class="fact"><div class="l">กฎเดิมแนะนำ</div><div class="v">${fmt(r.suggestQty)}</div><div class="s">${r.minToGreen && r.minToGreen !== r.suggestQty ? `ขั้นต่ำให้เขียว ${fmt(r.minToGreen)}` : 'สั่งถึง order-up-to'}</div></div>
    </div>
    <div class="form">
      <label><span>จำนวนที่จะสั่ง <span class="small muted">(${esc(it.uom || 'หน่วย')} · ตั้งต้นจาก ${srcQ}${q0 > base ? ` ปัดตาม MOQ/ทวีคูณเป็น ${fmt(q0)}` : ''})</span></span>
        <input type="number" id="dprQty" class="qty-in" min="0" step="any" value="${q0 || ''}" placeholder="กรอกจำนวน"></label>
      <label><span>คิดเป็น</span><div id="dprPack" class="small" style="padding:8px 0"></div></label>
      <label class="full"><span>เหตุผลเพิ่มเติม <span class="small muted">(ไม่บังคับ — จะติดไปกับใบ PR ให้บอทและคนอนุมัติเห็น)</span></span><input id="dprWhy" maxlength="120" placeholder="เช่น ลูกค้าจองไว้ / ผู้ขายจะขึ้นราคา / ใช้ในงานอบรม"></label>
    </div>
    ${prDetailFields({ lt: r.ltBase ?? r.lt })}
    <div id="dprComp">${compHtml(q0)}</div>
    <div id="dprInQ" class="small muted" style="margin-top:8px">กำลังตรวจว่ามีในคิวอยู่แล้วหรือยัง…</div>
    <div class="callout warn" style="margin-top:12px"><b>ยังไม่มีอะไรถูกสั่งซื้อ</b> — กดแล้วรายการจะไปรอที่คิว (ดูได้ที่เมนู “เสนอซื้อ (AI)” แท็บคิว) → บอท Auto Approve (RUN.bat ต้องเปิดอยู่) จะ<b>เปิดใบขอซื้อ + ส่งขออนุมัติให้เองภายใน ~1 นาที</b> (ตั้งแต่ 22 ก.ย. 2569 · แท็บ “🛒 PR รอเปิด” ในบอทยังกดเองได้ถ้าปิดโหมดอัตโนมัติ) → คุณกด <b>Approve ในตารางรอ approve ของบอท</b>ตามปกติ — บอทไม่ approve ให้</div>`, [
    { label: 'ยกเลิก', ghost: true },
    { label: 'ส่งเข้าคิวให้บอทเปิด PR', primary: true, run: async () => {
      const qty = +$('#dprQty').value || 0;
      if (!(qty > 0)) throw new Error('กรอกจำนวนที่จะสั่งก่อน');
      const why = ($('#dprWhy').value || '').trim();
      const det = readPrDetail();                       // Urgency/Impact/Target date/Delivery Location/Note — โยน Error ถ้ากรอกไม่ครบ (กล่องยังอยู่)
      const reason = [`[หน้า SKU] สั่ง ${fmt(qty)} ${it.uom || ''}`.trim() + (ai ? ` (AI แนะนำ ${fmt(ai.suggestQty)} มั่นใจ${CONF_LBL[cf.k]} · กฎเดิม ${fmt(r.suggestQty)})` : ` (ไม่มีค่าพยากรณ์ · กฎเดิม ${fmt(r.suggestQty)})`),
        r.covDays === null ? 'ไม่มีการใช้' : `ของที่มีพอใช้อีก ${fmt(r.covDays)} วัน (LT ${fmt(r.lt)} วัน)`,
        `เหลือ ${fmt(r.available)} + PO ค้าง ${fmt(r.po)} · ROP ${fmt(r.rop)} · AVG ${fmt(r.avg, 1)}/เดือน`,
        prDetailText(det),
        why ? `เหตุผล: ${why}` : ''].filter(Boolean).join(' · ');
      const items = [{ company: co, whs: it.whs, code: it.code, inv_id: it.inv_id, name: it.name, uom: it.uom, supplier: it.supplier, qty,
        pack_qty: it.pack_qty ?? null, pack_label: it.pack_label ?? null, reason, fc_next: ai ? ai.fc : null, fc_mult: it.fc_mult ?? null, fc_abc: it.fc_abc ?? null, fc_seg: it.fc_seg ?? null,
        avail: r.available, po_out: r.po, cov_days: r.covDays, suggest_qty: ai ? ai.suggestQty : r.suggestQty, cost: it.cost ?? null, ...det }];
      const comps = compsFor(qty);
      $$('.bulk-modal input.pr-comp:checked').forEach(cb => { const n = comps[+cb.dataset.i]; if (!n) return; const ci = n.row.it, cr = n.row.r;
        items.push({ company: n.company, whs: ci.whs, code: ci.code, inv_id: ci.inv_id, name: ci.name, uom: ci.uom, supplier: ci.supplier, qty: n.order, pack_qty: ci.pack_qty ?? null, pack_label: ci.pack_label ?? null,
          reason: `🔗 ของพ่วงของ ${it.name} (สั่ง ${fmt(qty)} × ${fmt(n.from[0]?.ratio ?? 0, 3)}) → ต้องมี ${fmt(n.need, 1)} · มีอยู่ ${fmt(n.have)} + PO ค้าง ${fmt(n.po)} → ขาด ${fmt(n.short, 1)}` + (n.order > Math.ceil(n.short) ? ` · ปัดขึ้นเป็น ${fmt(n.order)} ตามขั้นต่ำ/ทวีคูณของผู้ขาย` : ''),
          avail: cr.available, po_out: cr.po, cov_days: cr.covDays, suggest_qty: n.order, cost: ci.cost ?? null, ...det }); });
      const res = await api('/api/pr-queue', { method: 'POST', body: { items, note: `จากหน้ารายละเอียด SKU ${it.code}` } });
      PR.queue = null;
      toast(`ส่งเข้าคิวแล้ว ${res.n} รายการ (ชุด ${res.batch}) — บอท Auto Approve จะเปิดใบให้เองภายใน ~1 นาที (RUN.bat ต้องเปิดอยู่) แล้วไปกด Approve ที่บอท`, 7000);
      if (btn) { btn.textContent = '✓ อยู่ในคิวแล้ว'; btn.disabled = true; }
    } },
  ]);
  const qtyEl = $('#dprQty'), packEl = $('#dprPack'), compEl = $('#dprComp');
  const upd = () => { const q = +qtyEl.value || 0; const pk = packText(it, q);
    packEl.innerHTML = q > 0 ? `${pk ? `<b>${esc(pk)}</b> · ` : ''}${it.cost ? `มูลค่าประมาณ <b>${fmtBaht(q * (+it.cost))}</b>` : '<span class="muted">ไม่มีต้นทุน</span>'}${(+it.moq && q < +it.moq) ? ` · <span class="bad">ต่ำกว่า MOQ ${fmt(it.moq)}</span>` : ''}${(+it.mult > 1 && q % +it.mult) ? ` · <span class="bad">ไม่ใช่ทวีคูณของ ${fmt(it.mult)}</span>` : ''}` : '<span class="muted">–</span>';
    compEl.innerHTML = compHtml(q); };
  qtyEl.addEventListener('input', upd); upd(); qtyEl.focus(); qtyEl.select();
  bindPrDetail();
  // มีในคิวอยู่แล้วไหม (ยังไม่ถูกบอทหยิบ/กำลังเปิด) — บอกเพื่อกันสั่งซ้ำ แต่ไม่ห้าม (คนตัดสินเอง)
  api('/api/pr-queue?limit=2000').then(q => { const box = $('#dprInQ'); if (!box) return;
    const dup = (q.rows || []).filter(x => x.code === it.code && (x.company || 'SLC') === co && ['queued', 'sent'].includes(x.status));
    buildPrLog(q.rows);
    const done = prLogOf({ company: co, code: it.code }).filter(x => x.status === 'done' && (Date.now() - new Date(prDay(x))) / 864e5 <= PRLOG_DAYS);
    if (done.length && !dup.length) { box.innerHTML = `<span class="tag tag-po">🛒 เปิด PR ไปแล้ว</span> ${done.slice(0, 3).map(x => esc(prLogLine(x))).join(' / ')} — เช็คก่อนว่าต้องเปิดเพิ่มจริงไหม`; return; }
    box.innerHTML = dup.length ? `<span class="tag tag-warn">มีในคิวอยู่แล้ว</span> ${dup.map(x => `${fmt(x.qty)} ${esc(x.uom || '')} · ชุด ${esc(x.batch)} · ${esc(PRQ_LBL[x.status] || x.status)}`).join(' / ')} — ถ้าส่งอีกจะเป็นอีกใบหนึ่ง` : 'ยังไม่มีสินค้านี้รออยู่ในคิว'; }).catch(() => { const box = $('#dprInQ'); if (box) box.textContent = ''; });
}
// 🗓️ Timeline "ของเหลือ → หมดเมื่อไร → ต้องเปิด PO ภายในวันไหน" (9 พ.ย. 2569 · เจ้าของขอ)
//   อัตราใช้ = r.covPeak.daily (Max รายเดือนใน 3 เดือนล่าสุด ÷30 × (1+covBuffer%)) · จุดเริ่ม = วันที่ข้อมูล (S.asOf) · ของ = r.available (พร้อมใช้)
//   PO ค้าง (r.po) นับเข้าเมื่อถึง ETA (etaOf) — ถ้า ETA เลยแล้ว (late) ไม่นับ เพราะไม่รู้วันมาจริง · เปิด PO ใหม่ล่าสุด = วันของหมดจริง − LT วางแผน (r.lt รวม LT buffer)
function timelineCard(it, r) {
  const head = `<div class="card" style="margin-top:12px;border-left:3px solid var(--blue)"><h3>🗓️ Timeline ของเหลือ → ต้องเปิด PO เมื่อไร <span class="small muted">(ใช้ยอดใช้สูงสุด 3 เดือน +${fmt(r.covPeak ? r.covPeak.buf : 20)}%)</span></h3>`;
  if (!r.covPeak || !(r.covPeak.daily > 0)) return `${head}<p class="small muted" style="margin:0">ไม่มียอดใช้ใน 3 เดือนล่าสุด — คำนวณ timeline ไม่ได้</p></div>`;
  const rate = r.covPeak.daily, avail = Math.max(0, r.available), lt = Math.max(0, r.lt || 0);
  const asOf = S.asOf ? new Date(S.asOf) : new Date();
  const at = d => new Date(asOf.getTime() + d * 86400000);
  const out1 = avail / rate;
  let poDay = null, poLate = false, poQty = r.po > 0 ? r.po : 0;
  if (poQty > 0) { const e = etaOf({ it, r }); if (e) { const d = Math.round((new Date(e) - asOf) / 86400000); if (d < 0) poLate = true; else poDay = d; } }
  let segs = [{ a: 0, b: out1, k: 'ok' }], gap = null, finalOut = out1;
  if (poQty > 0 && poDay !== null) {
    if (poDay <= out1) { finalOut = out1 + poQty / rate; segs = [{ a: 0, b: finalOut, k: 'ok' }]; }
    else { gap = poDay - out1; finalOut = poDay + poQty / rate; segs.push({ a: out1, b: poDay, k: 'gap' }, { a: poDay, b: finalOut, k: 'ok' }); }
  }
  const orderBy = finalOut - lt;               // วันล่าสุดที่ต้องเปิด PO ใหม่ (นับจากวันที่ข้อมูล)
  const arrive = Math.max(0, orderBy) + lt;
  const H = Math.max(30, Math.min(400, Math.ceil(Math.max(finalOut, arrive, poDay || 0) * 1.1)));
  const pct = d => Math.max(0, Math.min(100, d / H * 100)).toFixed(2);
  const col = { ok: 'var(--green,#2e9e6b)', gap: 'var(--critical,#e0475b)' };
  const mk = [
    { n: 1, d: 0, c: '#155f70', t: `วันที่ข้อมูล · มีของ ${fmt(avail)} ${esc(it.uom || '')}` },
    ...(poDay !== null ? [{ n: 2, d: poDay, c: '#7b5fd8', t: `PO ค้าง ${fmt(poQty)} ${esc(it.uom || '')} ถึง` }] : []),
    { n: 3, d: Math.max(0, orderBy), c: orderBy < 0 ? '#e0475b' : '#d99a00', t: orderBy < 0 ? 'ต้องเปิด PO ทันที (เลยกำหนดแล้ว)' : 'เปิด PO ใหม่ได้ช้าสุดวันนี้' },
    { n: 4, d: arrive, c: '#7b5fd8', t: `ของ PO ใหม่ถึง (LT ${fmt(lt)} วัน)` },
    { n: 5, d: finalOut, c: '#e0475b', t: 'ของหมด ถ้าไม่เปิด PO ใหม่' },
  ];
  const bar = `<div style="position:relative;height:16px;margin:26px 8px 10px;background:var(--line,#e6edf0);border-radius:8px">
    ${segs.map(g => `<div style="position:absolute;left:${pct(g.a)}%;width:${(pct(g.b) - pct(g.a)).toFixed(2)}%;top:0;bottom:0;background:${col[g.k]};opacity:${g.k === 'gap' ? 1 : .55};border-radius:8px"></div>`).join('')}
    ${mk.map(m => `<div title="${m.t}" style="position:absolute;left:${pct(m.d)}%;top:-8px;transform:translateX(-50%);width:20px;height:20px;border-radius:50%;background:${m.c};color:#fff;font-size:11px;font-weight:700;line-height:20px;text-align:center;box-shadow:0 0 0 2px var(--card,#fff)">${m.n}</div>`).join('')}</div>`;
  const rows = mk.slice().sort((a, b) => a.d - b.d || a.n - b.n).map(m => `<div style="display:flex;gap:8px;margin-top:4px"><span style="flex:none;width:20px;height:20px;border-radius:50%;background:${m.c};color:#fff;font-size:11px;font-weight:700;line-height:20px;text-align:center">${m.n}</span><span class="small"><b>${esc(fmtDateLong(at(m.d)))}</b> <span class="muted">(${m.d < 0.5 ? 'วันนี้' : 'อีก ' + fmt(m.d) + ' วัน'})</span> — ${m.t}</span></div>`).join('');
  const verdict = orderBy < 0
    ? `<span class="bad"><b>ต้องเปิด PO ทันที</b></span> — ของจะหมดก่อนของใหม่ถึง ถึงเปิดวันนี้ของใหม่จะถึงช้ากว่าของหมดอย่างน้อย ${fmt(-orderBy)} วัน`
    : `ต้อง<b>เปิด PO ภายใน ${esc(fmtDateLong(at(orderBy)))}</b> (อีก ${fmt(orderBy)} วัน) ของใหม่ถึง ${esc(fmtDateLong(at(arrive)))} ก่อนของหมด`;
  const notes = [
    gap ? `<span class="bad">⚠ มีช่วงของขาด ~${fmt(gap)} วัน ก่อน PO ที่ค้างจะมาถึง</span>` : '',
    poLate ? '<span class="bad">⚠ PO ค้างเลยกำหนดถึงแล้ว — ไม่นับเข้า timeline จนกว่าจะรู้วันที่ของมาจริง</span>' : '',
  ].filter(Boolean).join('<br>');
  return `${head}${bar}<div class="small" style="margin:0 0 6px">${verdict}${notes ? '<br>' + notes : ''}</div>${rows}
    <div class="small muted" style="margin-top:8px">อัตราใช้ ${fmt(rate, 2)}/วัน · เริ่มนับจากวันที่ข้อมูล (${esc(fmtDate(asOf))}) · ของพร้อมใช้ ${fmt(avail)} + PO ค้าง ${fmt(poQty)} · ยังไม่รวมของที่สั่งใหม่ · สีเขียว = มีของ · แดง = ของขาด</div></div>`;
}
// ⚖️ จุดดุลยภาพ Demand–Supply (2 พ.ย. 2569 · ml/equilibrium.py) — คำแนะนำ ไม่ทับกฎสั่งซื้อเดิม
// MB(S) = k·P(D>S) = "ประโยชน์ส่วนเพิ่มของหน่วยที่ S" · MC(S) = τ·P(D≤S) = "ต้นทุนส่วนเพิ่ม: ถ้าไม่ขายหน่วยนี้ต้องถือค้างต่อ" (หน่วย = เท่าของต้นทุนถือ 1 เดือน) · จุดตัด = S*
function eqCard(it) {
  let e = null; try { e = it.fc_eq ? JSON.parse(it.fc_eq) : null; } catch { e = null; }
  if (!e || !Array.isArray(e.curve) || e.curve.length < 3) return '';
  const pts = e.curve, W = 300, H = 120, pl = 30, pr = 8, pt = 8, pb = 20;
  const xmax = Math.max(...pts.map(q => q[0]), e.up * 1.05, e.cur * 1.05, 1), ymax = Math.max(...pts.map(q => Math.max(q[1], q[2])), 1);
  const X = v => pl + (W - pl - pr) * v / xmax, Y = v => pt + (H - pt - pb) * (1 - v / ymax);
  const line = i => pts.map((q, j) => `${j ? 'L' : 'M'}${X(q[0]).toFixed(1)},${Y(q[i]).toFixed(1)}`).join(' ');
  const yMid = (() => { // ค่า MB ที่ S* = k·(1−p)  (p = ระดับบริการที่ดุลยภาพ)
    return e.k * (1 - e.p); })();
  const diff = e.cur > 0 ? (e.up / e.cur - 1) * 100 : null;
  const verdict = diff === null ? '' : Math.abs(diff) < 10 ? '<span class="tag">ใกล้เคียงกฎที่ใช้อยู่</span>' : diff > 0 ? '<span class="tag tag-warn">ดุลยภาพแนะนำถือ “มากกว่า” กฎเดิม</span>' : '<span class="tag tag-po">ดุลยภาพแนะนำถือ “น้อยกว่า” กฎเดิม</span>';
  const cashTxt = (e.cash !== null && e.cash !== undefined && e.cash_cur !== null) ? `เงินจมที่ระดับสั่ง: ดุลยภาพ <b>${fmtBaht(e.cash)}</b> vs กฎเดิม <b>${fmtBaht(e.cash_cur)}</b>` : 'ไม่มีต้นทุนต่อหน่วยของ SKU นี้ — ไม่แสดงเงินจม';
  return `<div class="card" style="margin-top:12px;border-left:3px solid var(--blue)"><h3>⚖️ จุดดุลยภาพ Demand–Supply <span class="small muted">คำแนะนำ · ไม่ทับกฎเดิม</span></h3>
    <div class="stock-grid" style="margin-top:8px">
      <div title="ถือสต็อกถึงระดับนี้ — ประโยชน์ของหน่วยสุดท้าย = ต้นทุนถือของมันพอดี">ระดับสั่งถึง (ดุลยภาพ)<b style="color:var(--blue)">${fmt(e.up)}</b><span class="small muted">${esc(it.uom || '')}</span></div>
      <div title="ระดับ order-up-to ที่กฎ ABC เดิมคำนวณ">กฎเดิม<b>${fmt(e.cur)}</b>${diff === null ? '' : `<span class="small muted">${diff > 0 ? '+' : ''}${fmt(diff, 0)}%</span>`}</div>
      <div title="โอกาสที่ของจะพอใช้ที่ระดับดุลยภาพ = 1 − (ต้นทุนถือส่วนเพิ่ม ÷ (ต้นทุนขาด + ต้นทุนถือ))">ระดับบริการที่คุ้ม<b>${fmt(e.p * 100, 0)}%</b></div>
      <div title="ของที่เหลือค้างจะถูกถือนานแค่ไหน (เท่าของ 1 เดือน) — ของขายช้า τ สูง = ถือแพง">τ ถือค้าง<b>${fmt(e.tau, 1)}</b><span class="small muted">เท่าของ 1 เดือน</span></div>
    </div>
    <svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:420px;margin-top:10px" role="img" aria-label="จุดตัดประโยชน์ส่วนเพิ่มกับต้นทุนส่วนเพิ่ม">
      <path d="${line(1)}" fill="none" stroke="var(--green,#16a34a)" stroke-width="2"/>
      <path d="${line(2)}" fill="none" stroke="var(--red,#dc2626)" stroke-width="2"/>
      <line x1="${X(e.up).toFixed(1)}" y1="${pt}" x2="${X(e.up).toFixed(1)}" y2="${H - pb}" stroke="var(--blue,#2563eb)" stroke-dasharray="4 3"/>
      <circle cx="${X(e.up).toFixed(1)}" cy="${Y(yMid).toFixed(1)}" r="4" fill="var(--blue,#2563eb)"/>
      ${e.cur > 0 ? `<line x1="${X(e.cur).toFixed(1)}" y1="${pt}" x2="${X(e.cur).toFixed(1)}" y2="${H - pb}" stroke="currentColor" opacity=".45" stroke-dasharray="2 3"/>` : ''}
      <text x="${pl}" y="${H - 6}" font-size="9" fill="currentColor" opacity=".7">สต็อก (ระดับสั่งถึง) →</text>
      <text x="${W - pr}" y="${pt + 8}" font-size="9" text-anchor="end" fill="var(--green,#16a34a)">━ ประโยชน์ส่วนเพิ่ม (กันขาด)</text>
      <text x="${W - pr}" y="${pt + 19}" font-size="9" text-anchor="end" fill="var(--red,#dc2626)">━ ต้นทุนส่วนเพิ่ม (ถือค้าง)</text>
    </svg>
    <p class="small" style="margin:8px 0 0">${verdict} ${cashTxt}<br><span class="muted">คาดว่าขาด ~${fmt(e.esh, 0)} / เหลือ ~${fmt(e.eex, 0)} ${esc(it.uom || '')} ต่อเดือน ที่ระดับนี้ · ต้นทุนขาด = ${fmt(e.k, 0)}× ต้นทุนถือ 1 เดือน (ต้นทุนถือ ${fmt((e.h || 0.25) * 100, 0)}%/ปี) · เส้นขีดเทา = กฎเดิม · เส้นขีดน้ำเงิน = ดุลยภาพ</span></p>
  </div>`;
}
function fcCard(it, r) {
  const meta = S.fcMeta && S.fcMeta[it.company || 'SLC'];
  if (it.fc_next === null || it.fc_next === undefined) {
    return `<div class="card" style="margin-top:12px"><h3>🤖 ค่าพยากรณ์จากโมเดล</h3>
      <p class="small muted" style="margin:0">ยังไม่มีค่าพยากรณ์ของ SKU นี้${meta ? ` (ข้อมูลชุดล่าสุดคำนวณเมื่อ ${fmtDate(meta.ts)} ครอบคลุม ${fmt(meta.rows)} SKU)` : ''} — โมเดลจะข้าม SKU ที่ไม่มีการใช้เลยใน 13 เดือน</p></div>`;
  }
  const fc = +it.fc_next, hist = r.avgHist ?? 0, d = hist > 0 ? (fc / hist - 1) * 100 : null;
  const lumpy = it.fc_seg === 'Lumpy (กระโดด)';
  const using = r.avgSrc === 'forecast';
  const safetyDays = (it.fc_mult && +it.fc_mult > 1) ? Math.min((+it.fc_mult - 1) * Math.max(r.lt, 1), S.global.forecastSafetyCap ?? 60) : null;
  return `<div class="card" style="margin-top:12px;border-left:3px solid var(--blue)"><h3>🤖 ค่าพยากรณ์จากโมเดล <span class="small muted">DP-Forecast${meta && meta.month ? ` · เดือน ${esc(meta.month)}` : ''}</span></h3>
    <div class="stock-grid" style="margin-top:8px">
      <div title="ค่าที่โมเดลคาดว่าจะใช้เดือนหน้า">โมเดลว่า<b style="color:var(--blue)">${fmt(fc, 1)}</b><span class="small muted">${esc(it.uom || '')}/เดือน</span></div>
      <div title="ค่าเฉลี่ยย้อนหลังตามการตั้งค่าปัจจุบัน — วิธีที่ระบบใช้มาตลอด">ค่าเฉลี่ยย้อนหลัง<b>${fmt(hist, 1)}</b>${d === null ? '' : `<span class="small ${Math.abs(d) < 15 ? 'muted' : d > 0 ? 'tr-up' : 'tr-down'}">ต่างกัน ${d > 0 ? '+' : ''}${fmt(d, 0)}%</span>`}</div>
      <div title="ชั้นตามมูลค่าการใช้: A = 80% แรกของมูลค่า · B ถึง 95% · C ที่เหลือ">ชั้น ABC<b>${esc(it.fc_abc || '–')}</b></div>
      <div title="จำแนกด้วยเกณฑ์ Syntetos–Boylan จากยอดใช้ 13 เดือน (คนละวิธีกับป้าย “รูปแบบการใช้” ด้านบน ซึ่งดูจากแนวโน้ม/ความแกว่ง)">รูปแบบ (โมเดล)<b class="small">${esc(FC_SEG_LBL[it.fc_seg] || it.fc_seg || '–')}</b></div>
      ${it.fc_mult ? `<div title="ตัวคูณเผื่อที่คำนวณจากการกระจายตัวของความคลาดเคลื่อนจริงของโมเดล (conformal) ไม่ใช่สมมติว่าเป็นระฆังคว่ำ">เผื่อ (ตัวคูณ)<b>${fmt(it.fc_mult, 2)}×</b>${safetyDays ? `<span class="small muted">≈ ${fmt(safetyDays, 0)} วัน</span>` : ''}</div>` : ''}
    </div>
    <p class="small ${using ? '' : 'muted'}" style="margin:10px 0 0">
      ${using ? '<b>ตอนนี้ระบบใช้ค่าพยากรณ์นี้คิด</b> AVG / ROP / สี / จำนวนแนะนำสั่ง' : 'ตอนนี้ระบบ<b>ยังคิดจากค่าเฉลี่ยย้อนหลัง</b> — เปิดใช้ค่าพยากรณ์ได้ที่หน้า "ตั้งค่า"'}
      ${lumpy ? '<br><span class="tr-down">⚠ SKU นี้อยู่กลุ่ม “กระโดด” ซึ่งทดสอบแล้วว่าพยากรณ์ไม่ได้ทุกวิธี — อย่าเชื่อตัวเลขนี้ตรงๆ ให้ใช้ Min/Max ที่ตั้งเองแทน</span>' : ''}
    </p>
    <div class="small muted" style="margin-top:8px">ที่มา: โมเดล DP-Forecast (LightGBM + เดือนล่าสุด) โปรเจกต์ <code>ml</code> · ทดสอบย้อนหลัง 7 รอบ ความแม่นยำ 78.8% เทียบค่าเฉลี่ย 12 เดือน 64.1%${meta ? ` · คำนวณเมื่อ ${fmtDate(meta.ts)}` : ''}</div>
  </div>`;
}
// ค่าที่ "ทีม Demand Planning เป็นเจ้าของ" — Odoo ไม่มีเก็บไว้เลย จึงไม่มี import ไหนมาทับ (ดู TEAM_FIELDS ใน src/index.js)
// การ์ดนี้อยู่ **นอก** <form id="drForm"> โดยตั้งใจ: drForm เป็นของ "ปรับค่าเฉพาะ SKU" ซึ่งเขียนลงตาราง sku_settings
// คนละตาราง คนละ endpoint — ถ้าเอามารวมฟอร์มเดียว readForm() จะกวาดช่องพวกนี้ไปปนกับ settings
function masterCard(it) {
  const ro = isPlanner() ? '' : 'disabled';
  const n = v => (v === null || v === undefined || v === '') ? '' : v;
  const pick = (name, cur, vals) => {
    const all = vals.includes(String(cur || '')) || !cur ? vals : [String(cur), ...vals];   // ค่าเก่าที่ไม่อยู่ในรายการ (ข้อมูลเดิมจากชีท) ต้องไม่หายไปเงียบๆ
    return `<select name="${name}" ${ro}>${all.map(v => `<option value="${esc(v)}" ${String(cur || '') === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>`;
  };
  const classes = uniq(S.rows.map(x => x.it.class));
  return `
  <form id="drMasterForm" class="card master-card" style="margin-top:12px" onsubmit="return false">
    <h3>🏷️ ข้อมูลหลักของ SKU <span class="small muted">(ทีมตั้งเอง — Odoo ไม่มีค่าพวกนี้ จึงไม่มีอะไรมาทับ)</span></h3>
    <p class="small muted" style="margin:0 0 8px">ตั้งแต่ 17 ก.ย. 2569 ค่าพวกนี้แก้ที่นี่ได้เลย ไม่ต้องแก้ในไฟล์ Excel แล้ว ทุกการแก้ถูกบันทึกชื่อผู้แก้และค่าเดิมไว้ในประวัติด้านล่าง<br>
    <b>หน่วยของ SKU นี้:</b> ${uomChip(it)}${(() => { const g = readPackFromName(it.name, it.uom); const p = packOf(it);
      if (p && p.src === 'team') return ' · <span class="tr-up">ทีมกรอกขนาดบรรจุไว้แล้ว</span>';
      if (g && p && p.src === 'name' && !p.usable) return ` · <b class="tr-down">หน่วยไม่ตรงกัน</b> — ชื่อสินค้าบอก ${fmt(g.qty)} ${esc(g.unit)} แต่ระบบนับเป็น ${esc(it.uom)} จึงยังแปลงเป็นจำนวน${esc(g.label)}ให้ไม่ได้ ถ้าถูกต้องให้กรอกช่อง "ขนาดบรรจุ" เอง`;
      if (g) return ` · ระบบอ่านจากชื่อสินค้าให้ว่า <b>1 ${esc(g.label)} = ${fmt(g.qty)} ${esc(g.unit)}</b> — ถ้าถูกต้องกรอกยืนยันในช่องด้านล่างเพื่อให้ใช้ได้ถาวร`;
      return ' · <span class="muted">อ่านขนาดบรรจุจากชื่อสินค้าไม่ได้ — กรอกเองได้ที่ช่องด้านล่าง</span>'; })()}
    ${isPlanner() ? '' : '<br><b>ทีมของคุณดูได้อย่างเดียว</b>'}</p>
    <div class="form">
      <label><span>Class <span class="small muted">(A/B/C/M/AR… AR* = Auto PO)</span></span><input name="class" list="clsList" value="${esc(n(it.class))}" ${ro}></label>
      <label><span>Type — คลังที่เก็บ <span class="small muted">(เป็นส่วนหนึ่งของกุญแจหลัก)</span></span>${pick('whs', it.whs, WHS_OPTS)}</label>
      <label><span>Lead time (วัน) <span class="small muted">ค่าหลัก</span></span><input type="number" name="lt_days" min="0" value="${esc(n(it.lt_days))}" ${ro}></label>
      <label><span>MOQ <span class="small muted">สั่งขั้นต่ำ</span></span><input type="number" name="moq" min="0" value="${esc(n(it.moq))}" ${ro}></label>
      <label><span>สั่งเป็นทวีคูณของ</span><input type="number" name="mult" min="0" value="${esc(n(it.mult))}" ${ro}></label>
      <label><span>เพดานคลัง (WHS Max)</span><input type="number" name="whs_max" min="0" value="${esc(n(it.whs_max))}" ${ro}></label>
      <label><span>Capacity ผู้ขาย</span><input type="number" name="capacity" min="0" value="${esc(n(it.capacity))}" ${ro}></label>
      <label><span>ขนาดบรรจุ <span class="small muted">กี่ ${esc(it.uom || 'หน่วย')} ต่อ 1 หน่วยสั่งซื้อ</span></span><input type="number" name="pack_qty" min="0" step="any" value="${esc(n(it.pack_qty))}" placeholder="${(() => { const g = readPackFromName(it.name, it.uom); return g ? g.qty : ''; })()}" ${ro}></label>
      <label><span>ชื่อหน่วยสั่งซื้อ <span class="small muted">เช่น ขวด / กล่อง / แพ็ค / ทิป</span></span><input name="pack_label" maxlength="30" value="${esc(n(it.pack_label))}" placeholder="${(() => { const g = readPackFromName(it.name, it.uom); return g ? g.label : 'ขวด'; })()}" ${ro}></label>
      <label><span>สถานะใช้งาน <span class="small muted">INACTIVE = ซ่อนจากทุกหน้า</span></span>${pick('active', it.active, ACTIVE_OPTS)}</label>
      <p class="full small muted" style="margin:0">📝 ช่อง "หมายเหตุ" / "หมายเหตุการอัปเดต" ย้ายไปอยู่ในการ์ด <b>หมายเหตุทีม</b> ด้านบนแล้ว (3 ต.ค. 2569) — ข้อความเดิมจากชีทอยู่ในรายการ ชื่อผู้ใส่ “ชีทเดิม”</p>
    </div>
    ${penSection(it, ro)}
    <datalist id="clsList">${classes.map(v => `<option value="${esc(v)}">`).join('')}</datalist>
    ${isPlanner() ? `<div class="form-actions" style="margin-top:10px"><span class="small muted" style="margin-right:auto" id="drMasterMsg"></span>
      <button class="btn btn-primary" id="drMasterSave">💾 บันทึกข้อมูลหลัก</button></div>` : ''}
  </form>`;
}
/** 💉 ส่วนปากกาในการ์ดข้อมูลหลัก — อยู่ใน <form id="drMasterForm"> เดียวกัน จึงบันทึกด้วยปุ่ม 💾 เดิม (TEAM_FIELDS) */
function penSection(it, ro) {
  const p = penInfo(it);
  const n = v => (v === null || v === undefined || v === '') ? '' : v;
  const open = !!p;   // ไม่ใช่ปากกา = ยุบไว้ (กางเองได้ถ้าจะตั้ง)
  return `<details id="drPen" ${open ? 'open' : ''} style="margin-top:12px"><summary style="cursor:pointer"><b>💉 ปากกา / แบ่งฉีด — ต้นทุนต่อ shot</b> <span class="small muted">(SLC/Lumie คิดค่าปักปากกาเป็นต่อ shot)</span></summary>
    <div class="small muted" style="margin:6px 0 8px">สูตร: <b>ต้นทุน/shot = ต้นทุนต่อแท่ง ÷ (ปักได้กี่ครั้ง × ปริมาณต่อแท่ง ÷ ปริมาณต่อครั้ง)</b> · ตั้งต้น ปัก 4 ครั้ง · 2.5 ml ต่อครั้ง (เผื่อ golden dose แก้เป็น 5 ได้) · ปริมาณต่อแท่งอ่านจากชื่อสินค้าให้ถ้าไม่กรอก</div>
    <div class="form">
      <label><span>ปักได้กี่ครั้งต่อแท่ง <span class="small muted">ตั้งต้น ${PEN_DEF.uses}</span></span><input type="number" name="pen_uses" min="0" step="1" value="${esc(n(it.pen_uses))}" placeholder="${PEN_DEF.uses}" ${ro}></label>
      <label><span>ปริมาณต่อครั้ง (ml) <span class="small muted">ตั้งต้น ${PEN_DEF.dose}</span></span><input type="number" name="pen_dose" min="0" step="any" value="${esc(n(it.pen_dose))}" placeholder="${PEN_DEF.dose}" ${ro}></label>
      <label><span>ปริมาณต่อแท่ง (ml) <span class="small muted">${p && p.volSrc === 'name' ? 'อ่านจากชื่อสินค้า' : 'ว่าง = อ่านจากชื่อสินค้า'}</span></span><input type="number" name="pen_vol" min="0" step="any" value="${esc(n(it.pen_vol))}" placeholder="${p && p.vol ? p.vol : ''}" ${ro}></label>
      <label><span>ใช้ต้นทุน/shot คิดมูลค่าทุกหน้า <span class="small muted">${/shot/i.test(it.uom || '') ? 'หน่วยนับเป็น Shot อยู่แล้ว' : `⚠ หน่วยนับคือ ${esc(it.uom || '–')} ไม่ใช่ Shot — เปิดแล้วมูลค่าจะต่ำกว่าจริง`}</span></span><select name="pen_apply" ${ro}><option value="0" ${+it.pen_apply === 1 ? '' : 'selected'}>ไม่ (โชว์เฉยๆ)</option><option value="1" ${+it.pen_apply === 1 ? 'selected' : ''}>ใช่ — แทนต้นทุนจาก Odoo</option></select></label>
    </div>
    <div id="drPenCalc" class="callout" style="margin-top:8px"></div>
  </details>`;
}
function renderPenCalc(it, form) {
  const box = $('#drPenCalc'); if (!box) return;
  const tmp = { ...it, cost: it.cost_pen ?? it.cost, cost_pen: it.cost_pen ?? it.cost,
    pen_uses: form.pen_uses.value === '' ? null : +form.pen_uses.value, pen_dose: form.pen_dose.value === '' ? null : +form.pen_dose.value,
    pen_vol: form.pen_vol.value === '' ? null : +form.pen_vol.value, pen_apply: +form.pen_apply.value };
  const p = penInfo({ ...tmp, name: it.name || 'pen' });
  if (!p || !p.costPen) { box.innerHTML = '<span class="muted">ไม่มีต้นทุนต่อแท่งจาก Odoo — คำนวณต่อ shot ไม่ได้</span>'; return; }
  if (!p.shots) { box.innerHTML = `<span class="tr-down">ยังไม่รู้ปริมาณต่อแท่ง (ml)</span> — ชื่อสินค้าไม่มี "(Volume: N ml)" ให้กรอกช่อง "ปริมาณต่อแท่ง" เอง`; return; }
  box.innerHTML = `<div>ต้นทุนต่อแท่ง (Odoo) <b>${fmtBaht(p.costPen)}</b> · ปัก <b>${fmt(p.uses)}</b> ครั้ง × แบ่งฉีด <b>${fmt(p.vol, 2)} ÷ ${fmt(p.dose, 2)} = ${fmt(p.perPen, 2)}</b> ครั้ง = <b>${fmt(p.shots, 2)} shot/แท่ง</b></div>
    <div style="font-size:18px;margin-top:4px">ต้นทุนต่อ shot = <b>${fmtPx(p.costShot)}</b> <span class="small muted">(${fmtBaht(p.costPen)} ÷ ${fmt(p.shots, 2)})</span></div>
    <div class="small muted" style="margin-top:4px">${p.apply ? '✓ กำลังใช้ค่านี้แทนต้นทุนจาก Odoo ในทุกหน้า (ป้าย "ต่อ shot")' : 'ยังโชว์เฉยๆ — เลือก "ใช่" แล้วบันทึก ถ้าจะให้มูลค่าทุกหน้าคิดต่อ shot'}${p.volSrc === 'name' ? ' · ปริมาณต่อแท่งอ่านจากชื่อสินค้า' : ''}</div>`;
}
/** ป้ายที่มาของต้นทุน (21 ก.ย. 2569) — ทุกตัวเลขเงินต้องบอกได้ว่ามาจากไหน */
const COST_SRC = { std: ['Odoo', 'ช่อง Cost บนฟอร์มสินค้าใน Odoo (standard_price)'], avg: ['เฉลี่ย', 'ต้นทุนเฉลี่ยจาก stock valuation ใน Odoo (avg_cost)'],
  po: ['PO ล่าสุด', 'ราคาที่จ่ายจริงในใบสั่งซื้อล่าสุด ÷ จำนวนหน่วยสินค้า (ไม่รวม VAT) — Odoo ไม่ได้ตั้งช่อง Cost ไว้'],
  vendor: ['ผู้ขาย', 'ราคาในรายการผู้ขาย (supplierinfo) — Odoo ไม่ได้ตั้งช่อง Cost และไม่เคยมี PO'], sheet: ['ชีท', 'จากไฟล์ Master/ต้นทุนที่เคยอัปโหลด'],
  shot: ['ต่อ shot', 'ต้นทุนต่อ shot ที่คำนวณจากต้นทุนต่อแท่ง ÷ (ครั้งที่ปัก × ปริมาณ ÷ ปริมาณต่อครั้ง) — ตั้งค่าที่การ์ด 💉 ปากกา ในหน้ารายละเอียด SKU'] };
/* ==========================================================================
   💉 ปากกา / แบ่งฉีด — ต้นทุนต่อ shot (22 ก.ย. 2569)
   เจ้าของ: "SLC กับ Lumie คิดค่าปักปากกาเป็นต่อ Shot — ปากกา Wegovy ต้นทุน 7,479/แท่ง ปริมาณ 10 ml
             1) ปากกา 1 ด้าม ฉีดได้ 4 ครั้ง  2) 10 ml แบ่งฉีด 2.5 ml ได้ 4 ครั้ง  → ต้นทุน/shot = 7,479 ÷ (4 × 4) = 468"
   สูตร (ตามที่เจ้าของกำหนด — ห้ามเปลี่ยนเอง):  shot ต่อแท่ง = ปักได้กี่ครั้ง × (ml ต่อแท่ง ÷ ml ต่อครั้ง)
                                             ต้นทุน/shot = ต้นทุนต่อแท่ง (Odoo) ÷ shot ต่อแท่ง
   ค่าตั้งต้น: ปัก 4 ครั้ง (เผื่อ golden dose = 5 กรอกได้) · 2.5 ml ต่อครั้ง · ml ต่อแท่งอ่านจากชื่อสินค้า "(Volume: 10 ml)" ถ้าไม่กรอก
   pen_apply = 1 → loadData() สลับ it.cost เป็นต้นทุน/shot (เก็บของเดิมไว้ที่ it.cost_pen) ทุกหน้าที่คูณมูลค่าจึงเปลี่ยนตามที่เดียว
   ========================================================================== */
const PEN_DEF = { uses: 4, dose: 2.5 };
const PEN_NAME_RX = /wegovy|mounjaro|saxenda|ozempic|semaglutide|tirzepatide|liraglutide|\bpen\b|ปากกา/i;
function penVolFromName(name) { const m = String(name || '').match(/volume\s*:\s*([\d.]+)\s*ml/i); return m ? +m[1] : null; }
function penInfo(it) {
  const set = it.pen_uses != null || it.pen_dose != null || it.pen_vol != null || +it.pen_apply === 1;
  const looks = PEN_NAME_RX.test(it.name || '');
  if (!set && !looks) return null;
  const volName = penVolFromName(it.name);
  const vol = it.pen_vol != null && +it.pen_vol > 0 ? +it.pen_vol : volName;
  const uses = it.pen_uses != null && +it.pen_uses > 0 ? +it.pen_uses : PEN_DEF.uses;
  const dose = it.pen_dose != null && +it.pen_dose > 0 ? +it.pen_dose : PEN_DEF.dose;
  const costPen = it.cost_pen != null ? +it.cost_pen : +it.cost || 0;
  const perPen = vol > 0 && dose > 0 ? vol / dose : null;                 // แบ่งฉีดได้กี่ครั้งจากปริมาณ
  const shots = perPen ? uses * perPen : null;                            // shot ต่อแท่ง
  const costShot = shots && costPen > 0 ? costPen / shots : null;
  const uomShot = /shot/i.test(String(it.uom || ''));
  return { isPen: set || looks, vol, volSrc: it.pen_vol != null && +it.pen_vol > 0 ? 'team' : volName ? 'name' : null, uses, dose, perPen, shots, costPen, costShot, uomShot,
    apply: +it.pen_apply === 1 && !!costShot,
    formula: shots ? `${fmtBaht(costPen)} ÷ (${fmt(uses)} × ${fmt(vol, 2)} ÷ ${fmt(dose, 2)}) = ${fmtBaht(costPen)} ÷ ${fmt(shots, 2)} shot = ${fmtPx(costShot)}/shot` : 'ยังไม่รู้ปริมาณต่อแท่ง (ml) — กรอกในช่อง' };
}
/** สลับ it.cost เป็นต้นทุน/shot เมื่อ pen_apply = 1 (idempotent — เก็บต้นทุนต่อแท่งจาก Odoo ไว้ที่ it.cost_pen) */
function applyPenCost(it) {
  if (it.cost_pen == null) { it.cost_pen = it.cost; it.cost_src_odoo = it.cost_src === 'shot' ? null : (it.cost_src || null); }   // จำของเดิมจาก Odoo ไว้ก่อนสลับ
  const p = penInfo(it);
  if (p && p.apply) { it.cost = Math.round(p.costShot * 10000) / 10000; it.cost_src = 'shot'; }
  else if (it.cost_src === 'shot') { it.cost = it.cost_pen; it.cost_src = it.cost_src_odoo || null; }
  return it;
}
function costSrcTag(it) {
  if (!it.cost) return '';
  const k = it.cost_src || (it.updated_at && it.updated_at < '2026-09-17' ? 'sheet' : 'std');
  const [lbl, tip] = COST_SRC[k] || [k, ''];
  const extra = k === 'shot' ? ` · ${(penInfo(it) || {}).formula || ''}` : it.cost_po && k !== 'po' ? ` · PO ล่าสุด ${fmtBaht(it.cost_po)}${it.cost_po_date ? ' (' + fmtDate(it.cost_po_date) + ')' : ''}` : (k === 'po' && it.cost_po_date ? ` · ${fmtDate(it.cost_po_date)}${it.cost_po_ref ? ' ' + it.cost_po_ref : ''}` : '');
  return `<span class="tag ${k === 'std' || k === 'avg' ? '' : 'tag-warn'}" style="font-size:10px" title="${esc(tip + extra)}">${esc(lbl)}</span>`;
}
// 20 ต.ค. 2569: การ์ดใต้รูป — Class (Auto/Non-Auto) + รูปแบบการใช้จากโมเดล
// 🧭 22 ต.ค. 2569: วิธีซื้อตาม Class — ค่ามาจาก evaluate() (r.policy / r.policyWhy / r.mm) ไม่คิดซ้ำที่นี่
const POLICY_TAG = { fc: 'tag-po', minmax: 'tag-warn', drug: 'tag-warn', case: '', legacy: '' };
function policyHtml(it, r) {
  if (!r || !r.policy) return '';
  const m = r.mm, u = esc(it.uom || '');
  const nums = r.policy === 'fc' ? (r.champ ? `ใช้ ${CHAMP_LBL[r.champ.m]} ${fmt(r.avg, 1)} ${u}/เดือน (คะแนนราย SKU)` : r.avgSrc === 'forecast' ? `ใช้ค่าพยากรณ์ ${fmt(r.avg, 1)} ${u}/เดือน (ค่าเฉลี่ยเดิม ${fmt(r.avgHist, 1)})` : 'ยังไม่มีค่าพยากรณ์ → ใช้ค่าเฉลี่ยเดิมไปก่อน')
    : r.policy === 'case' ? 'ไม่สำรอง · ไม่แนะนำสั่ง (เปิด PR เมื่อมีเคส)'
    : m ? `Min ${fmt(m.min)} · Max ${fmt(m.max)} ${u}${m.shelfCap != null ? ` · เพดานอายุยา ${fmt(m.shelfCap)} (อายุตอนรับเข้า ~${fmt(m.shelfDays / 30, 0)} เดือน)` : (r.policy === 'drug' ? ' · <span class="muted">ยังไม่มีข้อมูลอายุ lot → ยังไม่มีเพดาน</span>' : '')}` : '';
  return `<div class="l" style="margin-top:8px">🧭 วิธีซื้อ</div>
    <div class="v" style="font-size:14px"><span class="tag ${POLICY_TAG[r.policy] || ''}" style="font-size:11px" title="${esc(r.policyWhy || '')}">${esc(POLICY_LABEL[r.policy] || r.policy)}</span></div>
    <div class="s">${nums}</div>${r.champ ? `<div class="s" style="font-size:11px;color:var(--warn,#b26a00)">${champTxt(r)}</div>` : ''}<div class="s muted" style="font-size:11px">${esc(r.policyWhy || '')}</div>`;
}
// 🔺 24 ต.ค. 2569: บอกว่าตอนนี้เข้มกี่ขั้น — เกณฑ์ด้านล่างเป็นของระดับ "ปกติ" · เส้นจริงต่อ SKU ดู r.redDays/orangeDays/yellowDays
// ⏱️ 24 ต.ค. 2569: LT วางแผน (r.lt) ≠ LT จริง (r.ltBase) เมื่อเปิดเผื่อ Lead time
function ltBufTxt(r) { return r && r.ltBase != null && r.ltBase !== r.lt ? ` <span class="small muted" title="Lead time จริง ${r.ltBase} วัน + เผื่อ ${r.ltBuffer}% (ตั้งค่า → เผื่อ Lead time)">(จริง ${r.ltBase} +${r.ltBuffer}%)</span>` : ''; }
function alertShiftNote(g) {
  const s = +(g.alertShift ?? 1) || 0;
  if (!s) return '';
  return `<div class="small" style="background:var(--warn-bg,#fff4e5);border-radius:8px;padding:8px 10px;margin:6px 0 10px">🔺 ตอนนี้ตั้ง <b>เข้มขึ้น ${s} ขั้น</b> — ${s >= 2 ? 'เฝ้าดูเดิมกลายเป็นวิกฤต · ไว้ใจได้ที่ใกล้เส้นกลายเป็นระวัง' : s >= 1 ? 'ระวังเดิมกลายเป็นวิกฤต · เฝ้าดูเดิมกลายเป็นระวัง · เฝ้าดูใหม่ = ไว้ใจได้ที่เหลือไม่ถึงอีก 1 รอบสั่ง' : 'เส้นแบ่งเลื่อนขึ้นครึ่งทางระหว่างขั้น'} · เกณฑ์ด้านล่างคือระดับ "ปกติ" · Min/Max เลื่อนตามบันได ½Min → Min → กลาง → Max</div>`;
}
function classPatternCard(it, r) {
  const auto = isAutoPO(it), cls = String(it.class || '').trim();
  const seg = it.fc_seg ? (FC_SEG_LBL[it.fc_seg] || it.fc_seg) : null;
  return `<div class="fact" style="padding:10px 12px;text-align:left">
    <div class="l">Class</div>
    <div class="v" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">${cls ? esc(cls) : '–'} <span class="tag ${auto ? 'tag-po' : ''}" style="font-size:11px">${auto ? 'Auto PO' : 'Non-Auto'}</span></div>
    <div class="s">${auto ? 'Odoo สั่งเองตาม reordering rule (AR*)' : 'ทีมต้องตัดสินใจสั่งเอง'}</div>
    <div class="l" style="margin-top:8px">รูปแบบการใช้ (โมเดล)</div>
    <div class="v" style="font-size:14px">${seg ? esc(seg) : '<span class="muted">โมเดลยังไม่ส่งมา</span>'}</div>
    ${it.fc_seg ? `<div class="s muted">${esc(it.fc_seg)}</div>` : ''}
    ${policyHtml(it, r)}
  </div>`;
}
// 20 ต.ค. 2569: การ์ด ROP บอกตรงๆ ว่าตอนนี้ต่ำ/สูงกว่า ROP กี่ % (พร้อมใช้ = คลัง+สาขา ไม่รวม PO · อีกบรรทัดรวม PO แล้ว)
function ropGapHtml(r) {
  if (!(r.rop > 0)) return '';
  const one = (v, lbl) => { const g = v - r.rop, pc = Math.abs(g) / r.rop * 100; const bad = g < 0;
    return `<span style="color:${bad ? 'var(--critical)' : 'var(--ok,#12a36b)'};font-weight:700">${lbl}${bad ? 'ต่ำกว่า' : g === 0 ? 'เท่ากับ' : 'สูงกว่า'} ROP ${g === 0 ? '' : fmt(pc, 1) + '%'}</span> <span class="muted">(${g < 0 ? '−' : '+'}${fmt(Math.abs(g))})</span>`; };
  const b = ropBuf(), rb = Math.round(r.rop * (1 + b / 100));
  return one(r.available, 'ตอนนี้') + (r.po > 0 ? `<br>${one(r.available + r.po, 'รวม PO แล้ว')}` : '') + (b > 0 ? `<br><span class="muted">เส้นสั่งก่อนถึง ROP (+${fmt(b)}%) = ${fmt(rb)} · ${r.available < rb ? 'ตอนนี้ยังต่ำกว่าเส้นนี้' : 'ตอนนี้สูงกว่าเส้นนี้'}</span>` : '');
}
function openDrawer(key) {
  const [company, whs, code] = key.split('|');
  const row = S.rows.find(x => (x.it.company || 'SLC') === company && x.it.whs === whs && x.it.code === code); if (!row) return;
  const it = row.it; S.drKey = key;
  const coPath = encodeURIComponent(company);
  const dr = $('#drawer'); dr.classList.remove('hidden'); $('#drawerBackdrop').classList.remove('hidden');
  const g = S.global; const s = it.s || {};
  const opt = (v, cur, l) => `<option value="${v}" ${String(cur) === String(v) ? 'selected' : ''}>${l}</option>`;
  dr.innerHTML = `
  <div class="drawer-head"><div><div class="small muted"><span class="tag tag-co">${esc(COMPANY_LBL[it.company] || it.company || 'SLC')}</span> ${esc(it.whs)} · ${esc(it.code)} · ${esc(it.inv_id)} · Class ${esc(it.class)}${prLogTag(it)}</div><h2>${esc(it.name)}</h2><div class="small" style="color:var(--ink-2);margin:2px 0 4px" title="ชื่อเต็มแบบเดียวกับช่อง Description ใน Odoo: [Inventory ID] [รหัส SLC-MASTER-INV] ชื่อสินค้า">📝 <span class="muted">Description:</span> <b id="drDesc" style="font-weight:500">${esc(descOf(it))}</b> <button type="button" class="btn btn-sm btn-ghost" id="drDescCopy" title="คัดลอกชื่อเต็ม" style="padding:0 6px;font-size:11px">📋</button></div><div class="small muted">${esc(it.supplier || '')} · ${uomChip(it)}${it.cost ? ` · ต้นทุน ${it.cost_src === 'shot' ? fmtPx(it.cost) : fmtBaht(it.cost)}/${esc(it.uom)} ${costSrcTag(it)}${it.cost_src === 'shot' ? ` <span class="small muted">(แท่งละ ${fmtBaht(it.cost_pen)})</span>` : ''}` : ' · <span class="tag tag-crit" title="Odoo ไม่มีต้นทุน (Cost = 0), ไม่มีต้นทุนเฉลี่ย, ไม่เคยมี PO และไม่มีราคาผู้ขายในหน่วยเดียวกัน">ไม่มีต้นทุน</span>'}${it.moq ? ` · MOQ ${fmt(it.moq)}` : ''}${it.mult ? ` · ทวีคูณ ${fmt(it.mult)}` : ''}</div></div><div style="display:flex;gap:8px;align-items:flex-start;flex-shrink:0">${isPlanner() ? `<button class="btn btn-primary" id="drOpenPr" title="ส่งสินค้าตัวนี้เข้าคิวให้บอท Auto Approve เปิด PR ใน Odoo — กดยืนยันจำนวนก่อน ยังไม่มีอะไรถูกสั่งทันที">🛒 เปิด PR</button><button class="btn" id="drIc" title="ขอซื้อสินค้าตัวนี้จากบริษัทในเครือ — เปิด SO (ผู้ขาย) + PR (บริษัทนี้) คู่กัน">🔁 ซื้อจากบริษัทในเครือ</button>` : ''}<button class="btn btn-ghost" id="drClose" title="ปิด (หรือกดปุ่ม Esc)">✕ ปิด</button></div></div>
  <div class="drawer-inner">
  <div class="media-row">
    <div class="media-col" style="flex:none;width:200px;display:flex;flex-direction:column;gap:10px">
    <div class="media-box" id="drMedia" style="width:100%"><div class="media-ph">📦<br><span class="small">ยังไม่มีรูป</span></div></div>
    ${classPatternCard(it, row.r)}
    </div>
    <div style="flex:1;min-width:0"><div id="drSummary"></div></div>
  </div>
  ${aiAdviceBox(it)}
  ${promoDrawerNote(it)}
  <div class="card" style="margin-top:12px"><h3>การใช้รายเดือน <span id="drCurSw" class="small" style="float:right;font-weight:400"></span></h3><div class="chart-box"><canvas id="drChart"></canvas></div><div id="drStats" class="small muted" style="margin-top:6px"></div></div>
  <div class="card" id="drDaily" style="margin-top:12px"></div>
  <div class="card" id="drMoves" style="margin-top:12px"></div>
  <div class="dgrid">
  <div class="dcol">
  ${fcCard(it, row.r)}
  ${timelineCard(it, row.r)}
  <div class="card" style="margin-top:12px"><h3>📉 คาดการณ์สต็อกล่วงหน้า <span class="small muted">(Stock runway — ใช้ AVG ปัจจุบัน)</span> <label class="small muted" style="float:right;font-weight:400" title="เส้นเหลือง = ROP + buffer — จุดที่ควรเริ่มสั่งก่อนถึง ROP จริง เผื่อของมาช้า/ใช้เกินคาด (ใส่ 0 = ซ่อนเส้น)">Buffer เหนือ ROP <input type="number" id="drBuf" min="0" max="100" step="5" style="width:54px;padding:1px 4px"> %</label></h3><div class="chart-box" style="height:260px"><canvas id="drProj"></canvas></div>
    <div class="legend" style="margin-top:8px" id="drProjLegend"></div></div>
  <div class="card" style="margin-top:12px"><h3>สต็อกตามที่เก็บ${(num0(it.soh_ekw) + num0(it.soh_tlh)) === 0 && (num0(it.soh_branch) + num0(it.soh_tlh_branch) + num0(it.soh_phm)) > 0 ? ' <span class="tag tag-warn" title="คลังหลักไม่มีของเลย ของทั้งหมดอยู่ที่สาขา/PHM">⚠ อยู่ที่สาขาเท่านั้น</span>' : ''}</h3><div class="stock-grid">
    <div>คลัง (WHS)<b style="${num0(it.soh_ekw) === 0 ? 'color:var(--muted)' : ''}">${fmt(it.soh_ekw)}</b>${num0(it.res_main) > 0 ? `<span class="small muted" title="ของที่ถูกจองในคลัง EKW (Reserved ใน Odoo) — ยังอยู่ในคลังจริง จึงนับเป็นคลังหลักด้วย (ตั้งค่า: นับของที่ถูกจองในคลังหลัก)">+ จอง ${fmt(it.res_main)}</span>` : ''}</div><div>สาขา (Branch)<b style="${num0(it.soh_branch) > 0 ? 'color:var(--critical)' : ''}">${fmt(it.soh_branch)}</b></div><div>PHM<b>${fmt(it.soh_phm)}</b></div>${num0(it.soh_rho) > 0 ? `<div title="location ที่ลงท้าย RHO / SHO (EKW-CNI/RHO, EKW-CNI/SHO = ของส่งเคลม/รอคืน Supplier) ไม่นับเป็นของพร้อมใช้ — ไม่รวมในคงเหลือ/สี/แนะนำสั่ง · บอทตัดทุก location ที่ลงท้าย RHO/SHO ให้เอง — ถ้าอยากตัดชื่ออื่นเพิ่ม ใส่ที่ config.yaml → master_sync.exclude_locations">🚫 รอคืน/เคลม (RHO·SHO)<b style="color:var(--muted)">${fmt(it.soh_rho)}</b></div>` : ''}${it.soh_tlh || it.soh_tlh_branch ? `<div>รพ. TLH<b>${fmt(it.soh_tlh)}</b></div><div>TLH-Branch<b>${fmt(it.soh_tlh_branch)}</b></div>` : ''}
    <div title="${it.exp_src === 'lot' ? 'นับจากรายล็อตจริงใน Odoo: หมดอายุแล้วแต่ยังมีของ + จะหมดภายใน 90 วัน' : 'จากคอลัมน์ AI ของไฟล์ Master ครั้งล่าสุด (SKU นี้ยังไม่มีข้อมูล lot จาก Odoo)'}">ใกล้หมดอายุ <span class="small muted">${it.exp_src === 'lot' ? '(lot)' : '(ชีท)'}</span><b style="color:${it.exp_qty ? 'var(--critical)' : 'inherit'}">${fmt(it.exp_qty)}</b></div><div title="ของที่สั่งแล้วยังไม่ได้รับ = สั่ง − รับแล้ว จาก purchase.order.line ใน Odoo">PO ค้างส่ง<b style="color:var(--blue)">${fmt((it.po_out_ekw || 0) + (it.po_out_tlh || 0))}</b></div>
    ${+it.reserved > 0 ? `<div title="ของที่ถูกจองไว้ในใบเบิก/ใบส่งที่ยังไม่เสร็จ (stock.quant.reserved_quantity) — ตัวเลขคงเหลือทุกช่องข้างบนเป็น Available = On hand − จองแล้ว ตามหน้า Stock on hand ของ Odoo (23 ก.ย. 2569)">จองแล้ว (Odoo)<b style="color:var(--muted)">${fmt(it.reserved)}</b><span class="small muted">On hand ${fmt(num0(it.soh_ekw) + num0(it.soh_branch) + num0(it.soh_tlh) + num0(it.soh_tlh_branch) + num0(it.soh_phm) + +it.reserved)}</span></div>` : ''}
    ${it.pr_po ? `<div title="เลขที่ใบ PR/PO ล่าสุด · จำนวนที่สั่ง · วันที่สั่ง (ที่มา: บอทส่งจาก Odoo purchase.order ถ้ามีป้าย Odoo ที่ช่องคาดว่าของเข้า — ไม่งั้นมาจากคอลัมน์ PR & PO ในไฟล์ Master ที่ทีมกรอก)">PR/PO ล่าสุด<b class="small">${esc(it.pr_po)}</b><span class="small muted">${fmt(it.pr_qty)} · สั่ง ${fmtDate(it.pr_date)}</span></div>` : ''}
    ${poEtaCell(it, row.r)}
    ${it.whs_max ? `<div>เพดานคลัง<b>${fmt(it.whs_max)}</b></div>` : ''}
  </div>${poEtaNote(it, row.r)}</div>
  <div class="card" style="margin-top:12px" id="drPr">${prCardHtml(it)}</div>
  <div class="card hidden" style="margin-top:12px" id="drPos"></div>
  <div class="card" style="margin-top:12px" id="drLots"><h3>⏳ Lot / วันหมดอายุ <span class="small muted">(จาก Odoo Stock on hand)</span></h3><div class="small muted">กำลังโหลด…</div></div>
  <div class="card" style="margin-top:12px" id="drComp"></div>
  ${headRuleOf(it) ? '<div class="card" style="margin-top:12px" id="drHead"><h3>🔧 เครื่อง & หัว รายสาขา</h3><div class="small muted">กำลังโหลด…</div></div>' : ''}
  <div class="card" style="margin-top:12px" id="drHoard"><h3>⚖️ ของอยู่ที่สาขาไหน</h3><div class="small muted">กำลังโหลด…</div></div>
  <div class="card" style="margin-top:12px" id="drSubs"></div>
  </div>
  <div class="dcol">
  <div class="card note-card" style="margin-top:12px" id="drNotes"><h3>📝 หมายเหตุทีม <span class="small muted">(ใส่วันที่ + ชื่อผู้ใส่ · เลือกเปลี่ยน status ได้)</span></h3><div class="small muted">กำลังโหลด…</div></div>
  <details id="drAdv" style="margin-top:12px"><summary class="btn btn-ghost" style="display:inline-flex;cursor:pointer" title="ข้อมูลหลัก (Class/เพดานคลัง/INACTIVE …) · ปรับค่าเฉพาะ SKU (Safety/Min-Max/Status ตั้งเอง …)">⚙️ ตั้งค่าขั้นสูง <span class="small muted">(ข้อมูลหลัก · ปรับค่าเฉพาะ SKU · Status ตั้งเอง)</span></summary>
  ${masterCard(it)}
  <form id="drForm">
  <div class="card comment-card" style="display:none"><h3>💬 ความคิดเห็น / เหตุผลพิเศษ</h3>
    <p class="small muted" style="margin:0 0 8px">เช่น สินค้านี้วิกฤตแต่มีเหตุผลพิเศษว่าทำไม (นอกเหนือจากสินค้าทดแทน) — ทีมอื่นที่มาดูจะได้รู้ว่าเกิดอะไรขึ้น</p>
    ${isPlanner() ? '' : '<div class="viewer-note" style="margin-bottom:8px">ทีมของคุณดูได้อย่างเดียว — พิมพ์ดูได้ แต่บันทึกไม่ได้</div>'}
    <textarea name="note" rows="3" style="width:100%;resize:vertical" placeholder="เช่น supplier ส่งช้าช่วงปีใหม่ / รอ QC ล็อตใหม่ / โปรฯ 100 แถม 5">${esc(it.note || '')}</textarea>
    ${isPlanner() ? `<div style="margin-top:8px;display:flex;gap:8px;align-items:center"><button type="button" class="btn btn-primary btn-sm" id="drCmtSave" disabled>💾 บันทึกความคิดเห็น</button><span class="small muted" id="drCmtHint">พิมพ์แล้วกดบันทึก — ระบบเก็บวัน/เวลา/ผู้บันทึกลง log ให้เอง</span></div>` : ''}
    <div class="small muted" id="drNoteMeta" style="margin-top:6px">${it.k_updated_by ? `บันทึกล่าสุดโดย <b>${esc(it.k_updated_by)}</b> · ${fmtDate(it.k_updated_at)} ${new Date(it.k_updated_at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}` : 'ยังไม่เคยมีใครบันทึกความคิดเห็นสำหรับ SKU นี้'}</div>
    <div class="small" id="drCmtLog" style="margin-top:8px;border-top:1px dashed var(--line,#d9e7ea);padding-top:6px"></div>
  </div>
  <div class="card" style="margin-top:12px"><h3>ปรับค่าเฉพาะ SKU นี้ <span class="small muted">(ว่าง = ใช้ค่ากลาง)</span></h3>
    <div class="form" style="margin-top:8px">
      <label><span>Lead time (วัน) <b>ค่าหลัก ${it.lt_days}</b></span><input type="number" name="ltDays" value="${s.ltDays ?? ''}" placeholder="${it.lt_days}"></label>
      <label><span>Safety stock (วัน) <b>กลาง ${g.safetyDays}</b></span><input type="number" name="safetyDays" value="${s.safetyDays ?? ''}" placeholder="${g.safetyDays}"></label>
      <label><span>วิธีคิด AVG</span><select name="avgMethod">${opt('', s.avgMethod ?? '', `ค่ากลาง (${g.avgMethod})`)}${opt('mean', s.avgMethod, 'เฉลี่ยธรรมดา')}${opt('weighted', s.avgMethod, 'ถ่วงน้ำหนักเดือนล่าสุด')}${opt('trimmed', s.avgMethod, 'ตัดสูงสุด/ต่ำสุดทิ้ง')}${opt('median', s.avgMethod, 'มัธยฐาน')}${opt('max3', s.avgMethod, 'เฉลี่ย 3 เดือนสูงสุด (เผื่อเยอะ)')}</select></label>
      <label><span>ช่วงเดือนที่ใช้เฉลี่ย <b>กลาง ${g.avgWindow}</b></span><select name="avgWindow">${opt('', s.avgWindow ?? '', `ค่ากลาง (${g.avgWindow} เดือน)`)}${[3, 6, 9, 12].map(n => opt(n, s.avgWindow, n + ' เดือน')).join('')}</select></label>
      <label><span>วิธีคิด Safety</span><select name="safetyMethod">${opt('', s.safetyMethod ?? '', `ค่ากลาง (${g.safetyMethod === 'stat' ? 'สถิติ' : 'จำนวนวัน'})`)}${opt('days', s.safetyMethod, 'จำนวนวัน')}${opt('stat', s.safetyMethod, 'สถิติ (service level)')}</select></label>
      <label><span>Service level (เมื่อใช้สถิติ)</span><select name="serviceLevel">${opt('', s.serviceLevel ?? '', `ค่ากลาง (${g.serviceLevel * 100}%)`)}${[0.8, 0.85, 0.9, 0.95, 0.975, 0.99].map(v => opt(v, s.serviceLevel, v * 100 + '%')).join('')}</select></label>
      <label><span>รอบการสั่ง (วัน) <b>กลาง ${g.reviewDays}</b></span><input type="number" name="reviewDays" value="${s.reviewDays ?? ''}" placeholder="${g.reviewDays}"></label>
      <label><span>เพดานสต็อก (เดือน) <b>กลาง ${g.maxMonths}</b></span><input type="number" name="maxMonths" value="${s.maxMonths ?? ''}" placeholder="${g.maxMonths}"></label>
      <label title="VED = ความสำคัญเชิงบริการ (คนละเรื่องกับ ABC ซึ่งดูมูลค่า) · Vital = ขาดแล้วทำหัตถการไม่ได้ ต้องเผื่อสูงแม้ของจะถูก · ใช้จัดกลุ่มรอบสั่ง และส่งให้โมเดล ml ตั้งต้นทุนการขาด — ไม่เข้าสูตรคำนวณโดยตรง"><span>🏷️ VED (ความสำคัญ)</span><select name="ved">${opt('', s.ved ?? '', 'ไม่ระบุ')}${opt('V', s.ved, 'V — Vital (ขาดแล้วหัตถการล้ม)')}${opt('E', s.ved, 'E — Essential')}${opt('D', s.ved, 'D — Desirable')}</select></label>
      <label title="ค่ากลาง = ตาม Class อัตโนมัติ (หน้า ตั้งค่า → วิธีซื้อตาม Class)"><span>🧭 วิธีซื้อ <b>${esc(POLICY_LABEL[row.r.policy] || '–')}</b></span><select name="buyPolicy">${opt('', s.buyPolicy ?? '', 'ตาม Class (อัตโนมัติ)')}${['fc', 'minmax', 'drug', 'case', 'legacy'].map(k => opt(k, s.buyPolicy, POLICY_LABEL[k])).join('')}</select></label>
      <label><span>Min qty (บังคับ ROP ไม่ต่ำกว่า)</span><input type="number" name="minQty" value="${s.minQty ?? ''}" placeholder="–"></label>
      <label><span>Max qty (เพดานสั่งถึง)</span><input type="number" name="maxQty" value="${s.maxQty ?? ''}" placeholder="–"></label>
      <label><span>นับสต็อกสาขาเป็นของพร้อมใช้</span><select name="includeBranch">${opt('', s.includeBranch ?? '', `ค่ากลาง (${g.includeBranch ? 'นับ' : 'ไม่นับ'})`)}${opt('true', s.includeBranch, 'นับ')}${opt('false', s.includeBranch, 'ไม่นับ')}</select></label>
      <label><span>ไม่นับเดือนที่ใช้ 0 ตอนเฉลี่ย</span><select name="excludeZeroMonths">${opt('', s.excludeZeroMonths ?? '', `ค่ากลาง (${g.excludeZeroMonths ? 'ใช่' : 'ไม่'})`)}${opt('true', s.excludeZeroMonths, 'ใช่ (สินค้าใช้เป็นช่วงๆ)')}${opt('false', s.excludeZeroMonths, 'ไม่')}</select></label>
      <label><span>Status ที่ทีมตัดสินใจ <b>ระบบแนะนำ: <span id="drAuto"></span></b></span><select name="manual_status">${opt('', it.manual_status ?? '', 'ตามระบบ (auto)')}${ST_ALL.map(v => opt(v, it.manual_status, v)).join('')}</select></label>
      <label><span>What-if: ถ้าสั่งเพิ่ม (จำนวน)</span><input type="number" name="whatif" placeholder="เช่น ${fmt(row.r.suggestQty) || 100}"></label>
    </div>
  </div>
  </form>
  <div id="drWhatIf"></div>
  <div class="form-actions"><span class="small muted" style="margin-right:auto">${it.k_updated_by ? `แก้ล่าสุดโดย ${esc(it.k_updated_by)} · ${fmtDate(it.k_updated_at)}` : ''}</span>
    ${isPlanner() ? `<button class="btn btn-ghost btn-danger" id="drReset">รีเซ็ตเป็นค่ากลาง</button><button class="btn btn-primary" id="drSave">💾 บันทึก</button>` : ''}</div>
  </details>
  <div class="card" style="margin-top:12px" id="drBranch"><h3>🏬 การเบิกรายสาขา</h3><div class="small muted">กำลังโหลด…</div></div>
  <div class="card" style="margin-top:12px"><h3>ประวัติการแก้ไข SKU นี้</h3><div id="drLogs" class="small muted">กำลังโหลด…</div></div>
  </div></div></div>`;

  const close = () => { document.removeEventListener('keydown', onEsc); dr.classList.add('hidden'); $('#drawerBackdrop').classList.add('hidden'); S.charts.dr?.destroy(); delete S.charts.dr; S.charts.proj?.destroy(); delete S.charts.proj; S.charts.mv?.destroy(); delete S.charts.mv; S.charts.dw?.destroy(); delete S.charts.dw; S.charts.dd?.destroy(); delete S.charts.dd; };
  $('#drClose').onclick = close; $('#drawerBackdrop').onclick = close;
  // เต็มหน้าจอแล้วไม่มี "ข้างนอก" ให้คลิกปิด → ผูก Esc ไว้แทน (ถอด listener ตอนปิดกันซ้อนกันหลายตัว)
  // Esc ปิดกล่อง (openModal) ที่ซ้อนอยู่ก่อน — ไม่ปิด drawer ไปพร้อมกัน (22 ก.ย. 2569: กด Esc ในกล่องเปิด PR แล้ว drawer หายทั้งแผง)
  const onEsc = e => { if (e.key === 'Escape' && !$('#drawer').classList.contains('hidden') && !document.querySelector('.bulk-wrap')) close(); };
  document.addEventListener('keydown', onEsc);
  const form = $('#drForm');
  const readForm = () => {
    const fd = new FormData(form); const out = {};
    for (const [k, v] of fd.entries()) { if (k === 'note' || k === 'manual_status' || k === 'whatif') continue; if (v === '') continue; out[k] = (v === 'true') ? true : (v === 'false') ? false : (isNaN(+v) ? v : +v); }
    return out;
  };
  const preview = () => {
    const cfg = mergeSettings(S.global, readForm());
    const r = evaluate(it, it.u, cfg, S.asOf ? new Date(S.asOf) : new Date());
    applyTeamOvr(it, r, form.manual_status.value || null);
    applyHeadCap(it, r);
    renderSummary(it, r, form.manual_status.value);
    drawProjection(it, r, cfg, +form.whatif.value || 0);
    $('#drAuto').textContent = STATUS_LABEL[r.status] || r.status;
    const wq = +form.whatif.value || 0;
    const box = $('#drWhatIf');
    if (wq > 0 && r.daily > 0) {
      const newPos = r.position + wq; const days = newPos / r.daily; const lvl = days < r.redDays ? 'red' : days < r.orangeDays ? 'orange' : days < r.yellowDays ? 'yellow' : days > cfg.maxMonths * 30 ? 'blue' : 'green';
      box.innerHTML = `<div class="callout ${lvl === 'green' ? 'ok' : lvl === 'red' ? 'crit' : 'warn'}" style="margin-top:8px">ถ้าสั่งเพิ่ม <b>${fmt(wq)} ${esc(it.uom)}</b>${it.cost ? ` (≈ ${fmtBaht(wq * it.cost)})` : ''} → สต็อก+PO จะเป็น <b>${fmt(newPos)}</b> = ใช้ได้ <b>${fmt(days)} วัน (${fmt(days / 30, 1)} เดือน)</b> ${chip(lvl)} ${lvl === 'blue' ? '⚠ เกินเพดานสต็อก — ลดจำนวนลง' : lvl === 'green' ? '✓ เหมาะสม' : lvl === 'yellow' ? 'พอถึงรอบสั่งหน้า แต่ยังไม่ถึง order-up-to (แนะนำ ' + fmt(r.suggestQty) + ')' : '⚠ ยังไม่พอ ควรสั่งอย่างน้อย ' + fmt(r.minToGreen)}</div>`;
    } else box.innerHTML = '';
    return r;
  };
  form.addEventListener('input', preview);
  preview();
  drawChart(it, row.r);
  loadMedia(it);
  renderSubs(row);
  renderLots(it, coPath, whs, code);
  renderOpenPos(it, coPath, whs, code);
  renderNotes(it, coPath, whs, code, key);
  renderBranchCard(it, coPath, whs, code);
  renderCompCard(it);
const loadDrLogs = () => {
    return api(`/api/items/${coPath}/${whs}/${code}/logs`).then(logs => { $('#drLogs').innerHTML = logs.length ? logs.map(l => `<div>${fmtDate(l.ts)} ${new Date(l.ts).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })} · <b>${esc(l.team)}</b> · ${esc(l.action)} · <code>${esc(l.detail).slice(0, 160)}</code></div>`).join('') : 'ยังไม่เคยแก้ไข'; 
    const cm = logs.filter(l => l.action === 'SKU_COMMENT').map(l => { let d = {}; try { d = JSON.parse(l.detail || '{}'); } catch {} return { ...l, d }; });
    const box = $('#drCmtLog'); if (box) box.innerHTML = cm.length ? `<div class="muted" style="margin-bottom:4px">🕘 ประวัติความคิดเห็น (${cm.length})</div>` + cm.slice(0, 10).map(l => `<div style="margin:3px 0"><span class="muted">${fmtDate(l.ts)} ${new Date(l.ts).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' })} · <b>${esc(l.team)}</b></span><br>${l.d.to ? esc(l.d.to) : '<i class="muted">(ลบข้อความ)</i>'}</div>`).join('') : '';
  }).catch(() => {});
};
loadDrLogs();

  { const mf = $('#drMasterForm'); if (mf && mf.pen_uses) { const f = () => renderPenCalc(it, mf); ['pen_uses', 'pen_dose', 'pen_vol', 'pen_apply'].forEach(k => mf[k].addEventListener('input', f)); f(); } }
  const prBtn = $('#drOpenPr');
  if (prBtn) prBtn.onclick = () => drawerPrDialog(row, prBtn);
  { const ib = $('#drIc'); if (ib) ib.onclick = () => { icAdd(it, Math.max(1, Math.round((row.r && row.r.suggestQty) || 1))); $('#drClose').click(); location.hash = '#/ic'; }; }
  { const cp = $('#drDescCopy'); if (cp) cp.onclick = async () => { try { await navigator.clipboard.writeText(descOf(it)); toast('คัดลอกชื่อเต็มแล้ว ✓'); } catch { toast('คัดลอกไม่ได้ — เลือกข้อความแล้วกด Ctrl+C แทน', 4000); } }; }
  loadSkuPrices(it).then(() => { if ($('#drawer').classList.contains('hidden') || S.drKey !== key) return; fillPxFacts(it, S.drLastR || row.r); });

  const aiBtn = $('#drAiBasket');
  if (aiBtn) aiBtn.onclick = () => {
    const k = selKey(it);
    PR.sel.add(k); PR.qty.set(k, aiEval(it).suggestQty);
    toast('ใส่ตะกร้าแล้ว ✓ ไปที่เมนู “เสนอซื้อ (AI)” เพื่อส่งให้บอทเปิด PR', 4000);
    aiBtn.textContent = '✓ อยู่ในตะกร้าแล้ว'; aiBtn.disabled = true;
    // ถ้ากำลังอยู่หน้า "เสนอซื้อ (AI)" ให้วาดหน้าข้างล่างใหม่ด้วย จะได้เห็นแถบตะกร้าทันทีที่ปิดหน้ารายละเอียด
    if (location.hash.startsWith('#/propose')) route();
  };

  if (isPlanner()) {
    $('#drMasterSave').onclick = async () => {
      const fd = new FormData($('#drMasterForm'));
      const fields = {}; let newWhs = it.whs;
      for (const [k, v] of fd.entries()) { if (k === 'whs') { newWhs = v; continue; } fields[k] = v; }   // ค่าว่าง = สั่งล้างเป็น NULL (ฝั่ง server แปลงให้)
      if (newWhs !== it.whs && !confirm(`ย้าย Type ของ ${it.code} จาก ${it.whs} → ${newWhs} ?\n\nType เป็นส่วนหนึ่งของกุญแจหลัก การย้ายจะพาค่าที่ตั้งเฉพาะ SKU และรูปไปด้วย\nถ้ามีแถวรหัสนี้ที่ Type ${newWhs} อยู่แล้ว ระบบจะไม่รวมแถวให้ ต้องจัดการเอง`)) return;
      const btn = $('#drMasterSave'); btn.disabled = true;
      try {
        const r = await api(`/api/items/${coPath}/${whs}/${code}/fields`, { method: 'PUT', body: { fields, whs: newWhs } });
        Object.assign(it, r.fields); it.whs = r.whs; applyPenCost(it);
        if (r.moved) { toast(`ย้าย Type เป็น ${r.whs} แล้ว ✓`); close(); await loadData(); route(); return; }
        recompute();
        toast(r.changed.length ? `บันทึกข้อมูลหลักแล้ว ✓ (${r.changed.length} ช่อง) — คำนวณใหม่แล้ว` : 'ไม่มีช่องไหนเปลี่ยน');
        close(); route();
      } catch (e) { toast('บันทึกไม่สำเร็จ: ' + e.message); btn.disabled = false; }
    };
    {
      const ta = form.note, btn = $('#drCmtSave'); let saved = ta.value || '';
      ta.addEventListener('input', () => { btn.disabled = (ta.value || '') === saved; });
      btn.onclick = async () => {
        btn.disabled = true;
        try {
          const r = await api(`/api/items/${coPath}/${whs}/${code}/comment`, { method: 'PUT', body: { note: ta.value } });
          if (r.unchanged) { toast('ข้อความเหมือนเดิม — ไม่ได้บันทึกซ้ำ'); return; }
          saved = ta.value || ''; it.note = r.note; it.k_updated_by = r.by; it.k_updated_at = r.at;
          const d = new Date(r.at);
          $('#drNoteMeta').innerHTML = `บันทึกล่าสุดโดย <b>${esc(r.by)}</b> · ${fmtDate(r.at)} ${d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
          toast('บันทึกความคิดเห็นแล้ว ✓'); loadDrLogs();
        } catch (e) { toast('บันทึกไม่สำเร็จ: ' + e.message); btn.disabled = false; }
      };
    }
    $('#drSave').onclick = async () => {
      try {
        const body = { settings: readForm(), manual_status: form.manual_status.value || null, note: form.note.value || null };
        await api(`/api/items/${coPath}/${whs}/${code}/settings`, { method: 'PUT', body });
        it.s = body.settings; it.manual_status = body.manual_status; it.note = body.note; it.k_updated_by = S.me.team; it.k_updated_at = new Date().toISOString();
        recompute(); toast('บันทึกแล้ว ✓'); close(); route();
      } catch (e) { toast('บันทึกไม่สำเร็จ: ' + e.message); }
    };
    $('#drReset').onclick = async () => {
      if (!confirm('ล้างค่าที่ตั้งเฉพาะ SKU นี้ กลับไปใช้ค่ากลาง?')) return;
      await api(`/api/items/${coPath}/${whs}/${code}/settings`, { method: 'DELETE' });
      it.s = {}; it.manual_status = null; it.note = null; recompute(); toast('รีเซ็ตแล้ว'); close(); route();
    };
  }
}
// 14 ต.ค. 2569 (เจ้าของ: "ตรง lot ทำให้ ยืด/หุบได้หน่อย") — กดหัวการ์ดหุบทั้งการ์ด · กดหัวกลุ่ม (หมดอายุแล้ว/ใกล้หมดอายุ/…) หุบทีละกลุ่ม · จำไว้ในเครื่อง
const LOT_UI = (() => { let hide = false, grp = {}; try { hide = localStorage.getItem('dp-lots-hide') === '1'; grp = JSON.parse(localStorage.getItem('dp-lots-grp') || '{}') || {}; } catch { } return { hide, grp }; })();
const lotUiSave = () => { try { localStorage.setItem('dp-lots-hide', LOT_UI.hide ? '1' : ''); localStorage.setItem('dp-lots-grp', JSON.stringify(LOT_UI.grp)); } catch { } };
// อ้างอิงเลข PO ข้างตัวเลข "PO ค้าง/+PO" (เจ้าของขอ Reference) — เติมหลัง /open-pos โหลดเสร็จ · กด = เลื่อนไปการ์ด 🚚 + คัดลอกเลข PO
const PO_REFS = {};
function poRefsHtml(it) {
  const d = PO_REFS[(it.company || 'SLC') + '|' + it.code]; if (!d || !d.length) return '';
  return d.map(o => `<a href="#drPos" class="po-ref" data-po="${esc(o.po)}" title="กดเพื่อคัดลอกเลข PO และดูรายละเอียด" style="font-weight:600">${esc(o.po)}</a>${o.exact && o.outstanding ? ` <span class="small muted">(${fmt(o.outstanding)})</span>` : ''}`).join(' · ');
}
function bindPoRefs() {
  $$('#drawer .po-ref').forEach(a => a.onclick = ev => {
    ev.preventDefault(); try { navigator.clipboard.writeText(a.dataset.po).then(() => toast(`คัดลอก ${a.dataset.po} แล้ว — วางค้นใน Odoo ได้เลย`), () => { }); } catch { }
    const c = $('#drPos'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
}
// 📦 PO รับของเข้าคลังแล้วแต่ยังไม่กดรับใน Odoo (27 ต.ค. 2569) — ดูคำอธิบายที่ /api/po-received ใน src/index.js
//   ย้ายจำนวนที่ทีมกดจาก po_out_ekw/po_out_tlh → soh_ekw/soh_tlh ของแถว SKU นั้น "ก่อน" evaluate() (ไม่แตะสูตร) · ไม่เกินยอด PO ค้างที่ยืนยันแล้ว
//   it.po_recv = { qty, marks[] } ไว้โชว์ป้าย/การ์ด · S.poRecvIdx = company|po|code (หรือ inv_id) → เครื่องหมาย (ใช้ซ่อนใบที่กดแล้วออกจากแท็บ ตาม PO / เร่งส่ง)
S.poRecv = []; S.poRecvIdx = new Map();
async function applyPoReceived() {
  let rows = []; try { rows = await api('/api/po-received'); } catch { rows = []; }
  S.poRecv = Array.isArray(rows) ? rows : []; S.poRecvIdx = new Map();
  if (!S.poRecv.length) return;
  const byKey = new Map();
  for (const m of S.poRecv) {
    for (const k of [m.code ? `${m.company}|c|${m.code}` : '', m.inv_id ? `${m.company}|i|${m.inv_id}` : '']) {
      if (!k) continue; (byKey.get(k) || byKey.set(k, []).get(k)).push(m);
    }
    for (const k of [m.code, m.inv_id]) if (k) S.poRecvIdx.set(`${m.company}|${m.po}|${k}`, m);
  }
  for (const it of S.items) {
    const co = it.company || 'SLC';
    const ms = new Map();
    for (const m of [...(byKey.get(`${co}|c|${it.code}`) || []), ...(it.inv_id ? byKey.get(`${co}|i|${it.inv_id}`) || [] : [])]) ms.set(m.id, m);
    if (!ms.size) continue;
    const e = +it.po_out_ekw || 0, t = +it.po_out_tlh || 0;
    let q = Math.min([...ms.values()].reduce((a, m) => a + (+m.qty || 0), 0), e + t);
    if (!(q > 0)) continue;
    const fromE = Math.min(q, e), fromT = q - fromE;
    it.po_recv = { qty: q, rawPo: e + t, marks: [...ms.values()] };
    it.po_out_ekw = e - fromE; it.po_out_tlh = t - fromT;
    it.soh_ekw = (+it.soh_ekw || 0) + fromE; it.soh_tlh = (+it.soh_tlh || 0) + fromT;
  }
}
const poRecvMark = (it, po) => { for (const k of [it.code, it.inv_id]) { if (!k) continue; const m = S.poRecvIdx.get(`${it.company || 'SLC'}|${po}|${k}`); if (m) return m; } return null; };
function poRecvDialog(it, o) {
  const out = o.exact ? (+o.outstanding || 0) : (+o.line_qty || 0);
  let last = ''; try { last = localStorage.getItem('dp-note-author') || ''; } catch { }
  const today = new Date().toISOString().slice(0, 10);
  openModal(`📦 ${o.po} — รับของแล้ว (ยังไม่กดรับใน Odoo)`,
    `<p class="small muted">ใช้เมื่อของเข้าคลังจริงแล้ว แต่ใบรับใน Odoo ยังไม่ Done · dp จะย้ายจำนวนนี้จาก "PO ค้าง" ไปนับเป็น<b>สต็อกพร้อมใช้</b>ในการวางแผน (<b>ไม่แก้อะไรใน Odoo</b> — ยังต้องไปกดรับใน Odoo เอง) · พอ Odoo รับแล้ว เครื่องหมายนี้จะหมดอายุเอง</p>
     <label class="small">จำนวนที่รับแล้ว (${esc(it.uom || '')}) — ค้างอยู่ ${fmt(out)}<input id="prQty" type="number" min="0" step="any" value="${out}" style="width:100%"></label>
     <label class="small">วันที่ของเข้าคลัง<input id="prDate" type="date" value="${today}" style="width:100%"></label>
     <label class="small">หมายเหตุ (ไม่บังคับ — เช่น เลขใบส่งของ / ใครรับ)<input id="prNote" type="text" maxlength="200" style="width:100%"></label>
     <label class="small">✍️ ผู้กด <select id="prAuthor" style="width:100%"><option value="">— เลือกชื่อ —</option>${noteAuthors().map(a => `<option${a === last ? ' selected' : ''}>${esc(a)}</option>`).join('')}</select></label>`,
    [{ label: 'ยกเลิก', ghost: true },
    {
      label: '📦 ยืนยัน: รับของแล้ว', primary: true, run: async () => {
        const qty = +document.getElementById('prQty').value, author = document.getElementById('prAuthor').value;
        if (!(qty > 0)) throw new Error('ใส่จำนวนที่รับ (มากกว่า 0)');
        if (!author) throw new Error('เลือกชื่อผู้กดก่อน');
        try { localStorage.setItem('dp-note-author', author); } catch { }
        await api('/api/po-received', { method: 'POST', body: { company: it.company || 'SLC', po: o.po, code: it.code, inv_id: it.inv_id || '', qty, received_date: document.getElementById('prDate').value, note: document.getElementById('prNote').value, author } });
        const key = S.drKey; await loadData(); if (key) openDrawer(key);
        toast('บันทึกแล้ว — ย้ายไปเป็นสต็อกในการวางแผน');
      }
    }]);
}
async function poRecvUndo(it, m) {
  let au = ''; try { au = localStorage.getItem('dp-note-author') || ''; } catch { }
  await api(`/api/po-received/${m.id}?author=${encodeURIComponent(au)}`, { method: 'DELETE' });
  const key = S.drKey; await loadData(); if (key) openDrawer(key);
  toast('ยกเลิกแล้ว — กลับไปนับเป็น PO ค้างตามเดิม');
}
// การ์ด "🚚 PO ค้าง" (20 ต.ค. 2569) — เลข PO ที่ยังรับของไม่ครบ + วันนัดส่ง + เลยกำหนดกี่วัน + ประวัติความตรงเวลา · ดึงสดจาก /open-pos
//   กดเลข PO = คัดลอก (วางค้นใน Odoo › Purchase) · ปุ่มเปิด Odoo เปิดหน้ารายการใบสั่งซื้อ (dp ยังไม่มี id ของใบใน Odoo จึงลิงก์ตรงเข้าใบไม่ได้)
async function renderOpenPos(it, coPath, whs, code) {
  const box = $('#drPos'); if (!box) return;
  const need = (+it.po_out_ekw || 0) + (+it.po_out_tlh || 0);   // ยอดที่ยืนยันด้วยเลข PO (ที่ dp ใช้คำนวณ)
  const odooN = it.po_out_odoo != null ? +it.po_out_odoo : need;   // ยอดที่บอทรายงานจาก Odoo เดิม (อาจรวมบรรทัดเก่า/ปลอม)
  let d = null;
  try { d = await api(`/api/items/${coPath}/${whs}/${code}/open-pos?inv=${encodeURIComponent(it.inv_id || '')}`); } catch { d = null; }
  if (!$('#drPos') || !d) return;
  const open = d.open || [], hist = d.hist || [];
  PO_REFS[(it.company || 'SLC') + '|' + it.code] = open;
  $$('#drawer .po-refs').forEach(e => e.innerHTML = poRefsHtml(it));
  $$('#drawer .po-refs-t').forEach(e => e.innerHTML = poRefsHtml(it));
  $$('#drawer .pr-wait').forEach(e => e.innerHTML = prWaitHtml(it));
  renderPrCard(it);
  bindPoRefs();
  if (!open.length && !(need > 0) && !(odooN > 0)) { box.classList.add('hidden'); return; }
  const base = S.asOf ? new Date(S.asOf) : new Date();
  const dayDiff = s => Math.round((new Date(String(s).slice(0, 10)) - base) / 86400000);
  const odoo = (d.odooUrl || 'https://odoo.slc-group.com').replace(/\/$/, '') + '/web#model=purchase.order&view_type=list';
  const uom = esc(it.uom || '');
  let known = 0;
  const rowsH = open.map(o => {
    const out = o.exact ? o.outstanding : null; if (out) known += out;
    let st = '<span class="muted">ไม่มีวันนัดส่ง</span>', col = 'var(--muted)';
    if (o.date_planned) {
      const k = dayDiff(o.date_planned);
      if (k < 0) { st = `<b>เลยกำหนด ${fmt(-k)} วัน</b>`; col = 'var(--critical)'; }
      else if (k === 0) { st = '<b>ครบกำหนดวันนี้</b>'; col = 'var(--warn, #b45309)'; }
      else { st = `อีก ${fmt(k)} วัน`; col = 'var(--blue)'; }
    }
    const qtyTxt = o.exact ? `ค้าง <b>${fmt(out)}</b> / สั่ง ${fmt(o.line_qty)} ${uom}${o.doc_received ? ` (รับแล้ว ${fmt(o.doc_received)})` : ''}`
      : `สั่ง ${fmt(o.line_qty)} ${uom} <span class="muted" title="ใบนี้มี ${o.lines_n} บรรทัด · Odoo ส่งยอดรับแล้วมาเป็นรวมทุกบรรทัด จึงแยกเฉพาะ SKU นี้ไม่ได้">· ใบหลายบรรทัด ยังรับไม่ครบ</span>`;
    const pm = poRecvMark(it, o.po);
    const pmH = pm ? `<div class="small" style="margin-top:4px;color:var(--blue)">📦 <b>ทีมแจ้งว่ารับของแล้ว ${fmt(pm.qty)} ${uom}</b>${pm.received_date ? ' · เข้าคลัง ' + esc(fmtDate(pm.received_date)) : ''} · ${esc(pm.author || '')} กดเมื่อ ${esc(fmtDate(String(pm.marked_at).slice(0, 10)))}${pm.note ? ' · ' + esc(pm.note) : ''}<br><span class="muted">dp นับเป็นสต็อกแล้ว — อย่าลืมไปกดรับใน Odoo</span>${isPlanner() ? ` <button type="button" class="btn btn-sm po-recv-undo" data-id="${pm.id}" style="padding:1px 8px">↩ ยกเลิก</button>` : ''}</div>`
      : (isPlanner() ? `<div style="margin-top:4px"><button type="button" class="btn btn-sm po-recv-btn" data-po="${esc(o.po)}" style="padding:1px 8px" title="ของเข้าคลังแล้วแต่ยังไม่กดรับใน Odoo — ให้ dp นับเป็นสต็อกแทน PO ค้าง">📦 รับของแล้ว (ยังไม่กดใน Odoo)</button></div>` : '');
    return `<tr><td><a href="#" class="po-copy" data-po="${esc(o.po)}" title="กดเพื่อคัดลอกเลข PO แล้วไปค้นใน Odoo"><b>${esc(o.po)}</b></a><div class="small muted">${esc(o.partner || '')}</div></td>
      <td class="small">${qtyTxt}${pmH}</td><td class="small">สั่ง ${esc(fmtDate(o.date_order))}</td>
      <td class="small" style="color:${col}">${o.date_planned ? 'นัดส่ง ' + esc(fmtDate(o.date_planned)) + '<br>' : ''}${st}</td></tr>`;
  }).join('');
  const lates = hist.map(h => +h.late_days).filter(x => isFinite(x));
  const avgLate = lates.length ? Math.round(lates.reduce((a, b) => a + b, 0) / lates.length * 10) / 10 : null;
  const histH = hist.length ? `<p class="small muted" style="margin:8px 0 0">📊 ใบล่าสุดที่รับครบ ${hist.length} ใบ: ${hist.map(h => `${esc(h.po)} ${h.late_days == null ? '–' : (+h.late_days > 0 ? `<span style="color:var(--critical)">ช้า ${fmt(h.late_days)} ว.</span>` : 'ตรงเวลา')}`).join(' · ')}${avgLate != null ? ` — เฉลี่ย ${avgLate > 0 ? 'ช้า ' + avgLate : 'ตรงเวลา'} ${avgLate > 0 ? 'วัน' : ''}` : ''}</p>` : '';
  const gap = odooN - known;
  const gapH = odooN > 0 && Math.abs(gap) > 0.5 && (!open.length || open.every(o => o.exact))
    ? `<p class="small" style="margin:8px 0 0;color:var(--warn, #b45309)">ℹ️ บอทรายงานจาก Odoo ว่าค้าง <b>${fmt(odooN)}</b> ${uom} แต่ที่ยืนยันด้วยเลข PO ได้ <b>${fmt(known)}</b> — dp ใช้เฉพาะยอดที่มีเลข PO (ส่วนต่าง ${fmt(gap)} ไม่มีเลขใบ จึงไม่นับ) ถ้าเจอใบจริงใน Odoo › Purchase ที่ไม่อยู่ในรายการนี้ แจ้งผู้ดูแลได้</p>` : '';
  box.classList.remove('hidden');
  box.innerHTML = `<h3>🚚 PO ค้าง <span class="small muted">(ยืนยันด้วยเลข PO ${fmt(need)} ${uom}${it.po_recv ? ` · ไม่นับ ${fmt(it.po_recv.qty)} ที่ทีมแจ้งว่ารับแล้ว` : ''} · กดเลข PO เพื่อคัดลอก)</span> <a class="small" href="${esc(odoo)}" target="_blank" rel="noopener" style="float:right">เปิด Odoo ›</a></h3>
    ${open.length ? `<div style="overflow-x:auto"><table class="tbl" style="width:100%"><tbody>${rowsH}</tbody></table></div>`
      : `<p class="small muted" style="margin:6px 0 0">บอทรายงานว่ามี PO ค้าง ${fmt(odooN)} ${uom} แต่ dp ไม่พบเลข PO ที่ยังรอรับของ SKU นี้ จึงไม่นับเป็น PO ค้าง (บอทยังไม่ได้ส่งหรือใบยังไม่ confirm) — ลองค้นใน Odoo › Purchase ด้วยชื่อสินค้า</p>`}
    ${gapH}${histH}`;
  $$('#drPos .po-recv-btn').forEach(b => b.onclick = () => { const o = open.find(x => x.po === b.dataset.po); if (o) poRecvDialog(it, o); });
  $$('#drPos .po-recv-undo').forEach(b => b.onclick = async () => { const m = S.poRecv.find(x => x.id === +b.dataset.id); if (m) { try { await poRecvUndo(it, m); } catch (e) { toast('ไม่สำเร็จ: ' + e.message, 5000); } } });
  $$('#drPos .po-copy').forEach(a => a.onclick = ev => {
    ev.preventDefault(); const po = a.dataset.po;
    const done = () => toast ? toast(`คัดลอก ${po} แล้ว — วางค้นใน Odoo ได้เลย`) : 0;
    try { navigator.clipboard.writeText(po).then(done, () => { }); } catch { }
  });
}
// ตาราง lot รายละเอียดใน drawer — ดึงสดจาก /api/items/.../lots (จับคู่ด้วย code หรือ inv_id) แยกกลุ่มตามสถานะหมดอายุ
async function renderLots(it, coPath, whs, code) {
  const box = $('#drLots'); if (!box) return;
  const head = `<h3>⏳ Lot / วันหมดอายุ <span class="small muted">(จาก Odoo Stock on hand ทุก location)</span></h3>`;
  let rows = [];
  try { rows = await api(`/api/items/${coPath}/${whs}/${code}/lots?inv=${encodeURIComponent(it.inv_id || '')}`); } catch { rows = []; }
  if (!$('#drLots')) return;
  const meta = S.lotsMeta && S.lotsMeta[it.company || 'SLC'];
  if (!rows.length) { box.innerHTML = head + `<p class="small muted" style="margin:6px 0 0">${meta ? 'ไม่มี lot ที่มีของสำหรับสินค้านี้ในข้อมูลชุดล่าสุด (' + fmtDate(meta.ts) + ')' : 'ยังไม่เคยนำเข้าข้อมูล lot ของบริษัทนี้ — กดปุ่ม "🚀 ส่งขึ้น dp" ในแท็บ ⏳ วันหมดอายุ ของ Auto_Approve_Odoo (หรือลากไฟล์ expiry_dp_*.csv เข้าที่หน้า "ตั้งค่า" → นำเข้าจากไฟล์)'}</p>`; return; }
  // --- ยุบเป็น 1 บรรทัดต่อ lot (ของ lot เดียวกันมักกระจายอยู่หลายสาขา) แล้วกางดูรายสาขาได้ ---
  const byLot = new Map();
  for (const l of rows) {
    const key = String(l.lot || '—');
    let g = byLot.get(key);
    if (!g) { g = { lot: key, locs: [], qty: 0, reserved: 0, exps: new Set(), mfgs: new Set(), ins: [] }; byLot.set(key, g); }
    g.locs.push(l); g.qty += +l.qty || 0; g.reserved += +l.reserved || 0;
    if (l.exp) g.exps.add(l.exp);
    if (l.mfg) g.mfgs.add(l.mfg);
    if (l.in_date) g.ins.push(l.in_date);
  }
  const lots = [...byLot.values()].map(g => {
    const exp = g.exps.size ? [...g.exps].sort()[0] : null;      // ถ้า lot เดียวกันมีวันหมดอายุไม่ตรงกัน (ข้อมูลเพี้ยน) ใช้วันที่ใกล้สุด
    const days = lotDays(exp);
    g.locs.sort((a, b) => String(a.location).localeCompare(String(b.location)));
    g.ins.sort();
    return { ...g, exp, days, lv: lotLevel(days), mfg: g.mfgs.size ? [...g.mfgs].sort()[0] : null,
             inFrom: g.ins[0] || null, inTo: g.ins[g.ins.length - 1] || null, mixed: g.exps.size > 1 };
  }).sort((a, b) => (a.exp || '9999') < (b.exp || '9999') ? -1 : (a.exp || '9999') > (b.exp || '9999') ? 1 : 0);
  const grouped = {}; for (const g of lots) (grouped[g.lv] = grouped[g.lv] || []).push(g);
  const total = rows.reduce((a, l) => a + (+l.qty || 0), 0);
  const chipOf = lv => `<span class="tag ${lv === 'expired' ? 'tag-crit' : lv === 'soon' ? 'tag-warn' : lv === 'watch' ? 'tag-po' : lv === 'ok' ? 'tag-ok' : ''}">${LOT_LBL[lv]}</span>`;
  const leftCell = d => d == null ? '<span class="muted">–</span>' : d < 0 ? `<b class="tr-down">-${-d}</b>` : d <= LOT_WARN_DAYS ? `<b style="color:var(--serious)">${d}</b>` : String(d);
  const headT = `<h3 id="drLotsHd" class="lot-hd" title="กดเพื่อหุบ/ขยายการ์ดนี้"><span class="caret">${LOT_UI.hide ? '▸' : '▾'}</span> ⏳ Lot / วันหมดอายุ <span class="small muted">(จาก Odoo Stock on hand ทุก location)</span>
    <span id="drLotsSum" class="small muted${LOT_UI.hide ? '' : ' hidden'}">· ${lots.length} lot · รวม ${fmt(total)} ${esc(it.uom || '')}${grouped.expired ? ` · <b class="tr-down">หมดอายุแล้ว ${grouped.expired.length} lot</b>` : ''}</span></h3>`;
  let html = headT + `<div id="drLotsBody"${LOT_UI.hide ? ' class="hidden"' : ''}><div class="small muted" style="margin:4px 0 8px;display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <span>${lots.length} lot · ${rows.length} บรรทัด (lot × location) · รวม ${fmt(total)} ${esc(it.uom || '')}${meta ? ` · ข้อมูล lot ณ ${fmtDate(meta.ts)}` : ''} · นับวันจากวันนี้</span>
      <button class="btn" id="drLotsGrp" style="margin-left:auto" title="หุบ/กางทุกกลุ่มสถานะ">▴ หุบทุกกลุ่ม</button>
      <button class="btn" id="drLotsAll">▾ กางทุก lot</button></div>
    <div class="tbl-wrap"><table><thead><tr><th>Lot</th><th>Location</th><th class="num">จำนวน</th><th>วันผลิต</th><th>วันหมดอายุ</th><th class="num">เหลือ (วัน)</th><th>รับเข้า</th></tr></thead><tbody>`;
  let k = 0;
  for (const lv of ['expired', 'soon', 'watch', 'ok', 'none']) {
    const g = grouped[lv]; if (!g) continue;
    const off = !!LOT_UI.grp[lv];
    html += `<tr class="lot-grp" data-g="${lv}" title="กดเพื่อหุบ/กางกลุ่มนี้"><td colspan="7" style="background:var(--surface-2,#f3f7f9)"><span class="caret">${off ? '▸' : '▾'}</span> ${chipOf(lv)} <span class="small muted">${g.length} lot · ${fmt(g.reduce((a, x) => a + x.qty, 0))} ชิ้น</span></td></tr>`;
    for (const L of g) {
      const many = L.locs.length > 1; const key = 'lk' + (k++);
      const inTxt = !L.inFrom ? '' : L.inFrom === L.inTo ? fmtDate(L.inFrom) : `${fmtDate(L.inFrom)} – ${fmtDate(L.inTo)}`;
      html += `<tr class="lot-row${many ? ' can-open' : ''}${off ? ' grp-off' : ''}" data-g="${lv}" data-lk="${key}" title="${many ? 'คลิกเพื่อดูรายสาขา' : esc(L.locs[0].location)}">
        <td>${many ? '<span class="caret">▸</span> ' : '<span class="caret-sp"></span>'}<b>${esc(L.lot)}</b>${L.mixed ? ' <span class="tag tag-warn small" title="lot นี้มีวันหมดอายุไม่ตรงกันในแต่ละสาขา">วันหมดอายุไม่ตรงกัน</span>' : ''}</td>
        <td>${many ? `<span class="tag">${L.locs.length} location</span>` : `<span class="tag">${esc(L.locs[0].location)}</span>`}</td>
        <td class="num"><b>${fmt(L.qty)}</b>${L.reserved ? `<br><span class="small muted">จอง ${fmt(L.reserved)}</span>` : ''}</td>
        <td class="small">${fmtDate(L.mfg)}</td><td class="small">${fmtDate(L.exp)}</td><td class="num">${leftCell(L.days)}</td><td class="small muted">${inTxt}</td></tr>`;
      if (many) for (const l of L.locs) {
        html += `<tr class="lot-sub hidden${off ? ' grp-off' : ''}" data-g="${lv}" data-lk="${key}"><td class="small muted" style="padding-left:26px">↳</td>
          <td><span class="tag">${esc(l.location)}</span></td><td class="num">${fmt(l.qty)}${l.reserved ? `<br><span class="small muted">จอง ${fmt(l.reserved)}</span>` : ''}</td>
          <td class="small">${fmtDate(l.mfg)}</td><td class="small">${fmtDate(l.exp)}</td><td class="num small muted">${lotDays(l.exp) ?? '–'}</td><td class="small muted">${fmtDate(l.in_date)}</td></tr>`;
      }
    }
  }
  box.innerHTML = html + '</tbody></table></div></div>';
  {
    const hdEl = $('#drLotsHd'), bodyEl = $('#drLotsBody'), sumEl = $('#drLotsSum');
    if (hdEl) hdEl.onclick = () => {
      LOT_UI.hide = !LOT_UI.hide; lotUiSave();
      bodyEl.classList.toggle('hidden', LOT_UI.hide); sumEl.classList.toggle('hidden', !LOT_UI.hide);
      hdEl.querySelector('.caret').textContent = LOT_UI.hide ? '▸' : '▾';
    };
    const lvs = Object.keys(grouped), grpBtn = $('#drLotsGrp');
    const syncGrp = lv => {
      const off = !!LOT_UI.grp[lv];
      $$(`#drLots tr[data-g="${lv}"]:not(.lot-grp)`).forEach(tr => tr.classList.toggle('grp-off', off));
      const c = $(`#drLots tr.lot-grp[data-g="${lv}"] .caret`); if (c) c.textContent = off ? '▸' : '▾';
      if (grpBtn) grpBtn.textContent = lvs.every(l => LOT_UI.grp[l]) ? '▾ กางทุกกลุ่ม' : '▴ หุบทุกกลุ่ม';
    };
    $$('#drLots tr.lot-grp').forEach(tr => tr.onclick = () => { const lv = tr.dataset.g; LOT_UI.grp[lv] = !LOT_UI.grp[lv]; lotUiSave(); syncGrp(lv); });
    if (grpBtn) {
      grpBtn.textContent = lvs.every(l => LOT_UI.grp[l]) ? '▾ กางทุกกลุ่ม' : '▴ หุบทุกกลุ่ม';
      grpBtn.onclick = () => { const off = !lvs.every(l => LOT_UI.grp[l]); lvs.forEach(l => { LOT_UI.grp[l] = off; }); lotUiSave(); lvs.forEach(syncGrp); };
    }
  }
  const setOpen = (key, open) => {
    $$(`#drLots tr.lot-sub[data-lk="${key}"]`).forEach(tr => tr.classList.toggle('hidden', !open));
    const c = $(`#drLots tr.lot-row[data-lk="${key}"] .caret`); if (c) { c.textContent = open ? '▾' : '▸'; c.parentElement.parentElement.classList.toggle('open', open); }
  };
  $$('#drLots tr.lot-row.can-open').forEach(tr => tr.onclick = () => setOpen(tr.dataset.lk, !tr.classList.contains('open')));
  const btn = $('#drLotsAll');
  if (btn) btn.onclick = () => {
    const open = btn.dataset.on !== '1'; btn.dataset.on = open ? '1' : '';
    btn.textContent = open ? '▴ ย่อทุก lot' : '▾ กางทุก lot';
    $$('#drLots tr.lot-row.can-open').forEach(tr => setOpen(tr.dataset.lk, open));
  };
}
/* 💵 ราคาซื้อเฉลี่ย/หน่วย + มูลค่าที่แนะนำสั่ง — ในแถบสรุปของหน้า SKU (23 ก.ย. 2569)
   เจ้าของ: "หน้า SKU เพิ่ม card ราคาเฉลี่ย และราคาทั้งหมดที่แนะนำให้สั่งซื้อ = จำนวนแนะนำ × ราคาเฉลี่ย"
   ที่มา: po_prices (บรรทัด PO ที่ยืนยันแล้ว 12 เดือน บอทส่งจาก Odoo) → priceStats() ตัวเดียวกับหน้าผู้ขาย (เฉลี่ยธรรมดาต่อใบ ไม่ถ่วงจำนวน — ตรวจย้อนได้)
   ไม่มี PO เลย → ถอยไปใช้ต้นทุนในระบบ (items.cost) และ**บอกชัดว่าใช้อะไร** · ไม่มีทั้งคู่ = "–" ไม่เดา · จำนวนที่คูณ = r.suggestQty ตัวเดียวกับช่อง "แนะนำสั่ง" ข้างๆ (กฎข้อ 1: ตัวเลขมาจาก evaluate())
   โหลดครั้งเดียวต่อ SKU (S.px) · renderSummary วาดช่องว่างไว้ก่อน แล้ว fillPxFacts เติมเมื่อโหลดเสร็จ / ทุกครั้งที่คำนวณใหม่ */
async function loadSkuPrices(it) {
  const k = `${it.company || 'SLC'}|${it.code}`;
  if (S.px[k]) return S.px[k];
  try {
    const r = await api('/api/prices/query', { method: 'POST', body: { company: it.company || 'SLC', keys: [it.code, it.inv_id].filter(Boolean) } });
    const lines = (r.rows || []).filter(l => l.key === it.code || (it.inv_id && l.key === it.inv_id));
    S.px[k] = { lines, st: priceStats(lines), meta: r.meta || null, error: r.error || null };
  } catch (e) { S.px[k] = { lines: [], st: null, meta: null, error: e.message }; }
  return S.px[k];
}
/** ราคาที่ใช้คูณ: เฉลี่ยจาก PO ถ้ามี → ไม่มีใช้ต้นทุนในระบบ → ไม่มีเลย = null (บอกที่มาเสมอ) */
function avgPxOf(it) {
  const px = S.px[`${it.company || 'SLC'}|${it.code}`];
  if (px && px.st) return { px: px.st.avg, src: 'po', st: px.st, meta: px.meta, lines: px.lines };
  if (+it.cost > 0) return { px: +it.cost, src: 'cost', st: null, loaded: !!px };
  return { px: null, src: null, st: null, loaded: !!px };
}
function fillPxFacts(it, r) {
  const a = $('#drPxAvg'), b = $('#drPxVal'); if (!a || !b) return;
  const cMax = $('#drPxMax'), cMin = $('#drPxMin'), cMode = $('#drPxMode');
  const p = avgPxOf(it); const q = r ? r.suggestQty : 0;
  const poRef = l => l ? `<b>${esc(l.po || '–')}</b> · ${fmtDate(l.d)}${l.partner ? ` · ${esc(l.partner)}` : ''}` : '';
  // 💵 สถิติราคา 4 การ์ด (2 ต.ค. 2569 เจ้าของขอ: Mean / Max / Min / Mode + เลข PO อ้างอิง) — กดการ์ดไหนก็ได้เพื่อดูประวัติรายใบ
  if (p.src === 'po') {
    const st = p.st, t = PX_TREND[st.trend.k] || PX_TREND.one;
    a.innerHTML = `<div class="l">ราคาเฉลี่ย (Mean)/หน่วย <span class="small muted">PO</span></div><div class="v">${fmtPx(st.avg)}</div><div class="s">${fmt(st.n)} ใบ · ${fmtDate(st.firstD)}–${fmtDate(st.lastD)} · ล่าสุด ${fmtPx(st.last)} (${esc(st.lastPo || '–')}) <span class="${t[1]}">${t[0]}${st.trend.pct !== null ? ` ${st.trend.pct > 0 ? '+' : ''}${fmt(st.trend.pct * 100, 1)}%` : ''}</span>${+it.cost > 0 && Math.abs(st.avg / +it.cost - 1) >= 0.05 ? ` · <span class="${st.avg > +it.cost ? 'tr-down' : 'tr-up'}">${st.avg > +it.cost ? '+' : ''}${fmt((st.avg / +it.cost - 1) * 100, 0)}% vs ต้นทุนในระบบ</span>` : ''}</div>`;
    a.title = `เฉลี่ยธรรมดาต่อใบจากบรรทัด PO ที่ยืนยันแล้ว (ต่อ 1 ${it.uom || 'หน่วย'} ไม่รวม VAT) · มัธยฐาน ${fmtPx(st.median)} · คลิกเพื่อดูทุกใบ`;
    if (cMax) cMax.innerHTML = `<div class="l">ราคาสูงสุด (Max)</div><div class="v">${fmtPx(st.max)}</div><div class="s">${poRef(st.maxL)}${st.avg > 0 ? ` · ${st.max >= st.avg ? '+' : ''}${fmt((st.max / st.avg - 1) * 100, 0)}% จากเฉลี่ย` : ''}</div>`;
    if (cMin) cMin.innerHTML = `<div class="l">ราคาต่ำสุด (Min)</div><div class="v">${fmtPx(st.min)}</div><div class="s">${poRef(st.minL)}${st.avg > 0 ? ` · ${fmt((st.min / st.avg - 1) * 100, 0)}% จากเฉลี่ย` : ''}</div>`;
    if (cMode) cMode.innerHTML = st.mode
      ? `<div class="l">ราคาที่ซื้อบ่อยสุด (Mode)</div><div class="v">${fmtPx(st.mode.v)}</div><div class="s">ซ้ำ ${fmt(st.mode.n)} จาก ${fmt(st.n)} ใบ · ${st.mode.pos.slice(0, 4).map(x => `<b>${esc(x)}</b>`).join(', ')}${st.mode.pos.length > 4 ? ` +${st.mode.pos.length - 4}` : ''}</div>`
      : `<div class="l">ราคาที่ซื้อบ่อยสุด (Mode)</div><div class="v muted">–</div><div class="s">${st.n > 1 ? `ราคาไม่ซ้ำกันเลยทั้ง ${fmt(st.n)} ใบ` : 'มี PO ใบเดียว'} · ใบล่าสุด <b>${esc(st.lastPo || '–')}</b></div>`;
    const sp = { mine: p.lines || [], others: [], use: p.lines || [], foreign: false };
    for (const el of [a, cMax, cMin, cMode]) if (el) { el.style.cursor = 'pointer'; el.onclick = () => priceHistoryDialog(it, sp, it.supplier || ''); }
  } else {
    const msg = p.loaded ? 'ไม่มีบรรทัด PO ใน 12 เดือน' : 'กำลังโหลด PO…';
    if (p.src === 'cost') {
      a.innerHTML = `<div class="l">ราคาเฉลี่ย (Mean)/หน่วย</div><div class="v">${fmtPx(p.px)}</div><div class="s">${msg} · ใช้ต้นทุนในระบบ ${costSrcTag(it)}</div>`;
      a.title = 'ยังไม่มีราคาจาก PO ของสินค้านี้ในรอบ 12 เดือน จึงแสดงต้นทุนต่อหน่วยที่ระบบใช้ (items.cost) แทน';
    } else {
      a.innerHTML = `<div class="l">ราคาเฉลี่ย (Mean)/หน่วย</div><div class="v muted">–</div><div class="s">${p.loaded ? 'ไม่มี PO และไม่มีต้นทุนในระบบ' : 'กำลังโหลด…'}</div>`;
      a.title = '';
    }
    for (const [el, l] of [[cMax, 'ราคาสูงสุด (Max)'], [cMin, 'ราคาต่ำสุด (Min)'], [cMode, 'ราคาที่ซื้อบ่อยสุด (Mode)']]) if (el) { el.innerHTML = `<div class="l">${l}</div><div class="v muted">–</div><div class="s">${msg}</div>`; el.onclick = null; el.style.cursor = ''; }
  }
  const val = p.px !== null && q > 0 ? q * p.px : null;
  let aiLine = '';
  if (it.fc_next !== null && it.fc_next !== undefined && p.px !== null && !(r && r.ovr)) { try { const ai = aiEval(it); if (ai && ai.suggestQty > 0 && ai.suggestQty !== q) aiLine = ` · AI แนะนำ ${fmt(ai.suggestQty)} → <b>${fmtBaht(ai.suggestQty * p.px)}</b>`; } catch { /* ไม่มีค่าพยากรณ์ */ } }
  b.innerHTML = `<div class="l">มูลค่าที่แนะนำสั่ง</div><div class="v" style="color:${val ? 'var(--critical)' : 'inherit'}">${val === null ? (q > 0 ? '–' : '฿0') : fmtBaht(val)}</div><div class="s">${q > 0 ? `${fmt(q)} ${esc(it.uom || '')} × ${p.px !== null ? fmtPx(p.px) : '?'}${p.src === 'po' ? ' (เฉลี่ย PO)' : p.src === 'cost' ? ' (ต้นทุนในระบบ)' : ''}` : (r && r.ovr ? 'ทีมยกเว้นด้วยหมายเหตุ' : 'ยังไม่ถึงจุดสั่ง')}${aiLine}</div>`;
  b.title = 'จำนวนแนะนำสั่ง (จาก evaluate() ปัด MOQ/ทวีคูณแล้ว) × ราคาซื้อเฉลี่ยต่อหน่วย';
}
function renderSummary(it, r, manual) {
  S.drLastR = r;
  const eff = manual || r.status;
  const lvlTxt = lv => esc(LEVELS[lv]?.label || lv);
  // 📏 27 ต.ค. 2569: สัดส่วน = คงเหลือ(วัน) ÷ เกณฑ์ของสีนั้น (<1 = ต่ำกว่าเกณฑ์ · เหลือ 88 ÷ เกณฑ์ 99 = 0.89) · ตัวเลขทั้งหมดมาจาก evaluate() (r.*) ไม่คิดสูตรใหม่
  //   ข้อความเกณฑ์แยกเป็น LT + safety (+ รอบทบทวน เมื่อ alertShift ยกเส้นขึ้น) ให้บวกตรง — เดิมเขียน "LT 39 + safety 30 = 99" ซึ่งผิด (99 = 39+30+รอบทบทวน 30)
  const rd = x => Math.round(+x || 0);
  const brk = T => { if (r.mm) return `${rd(T)} วัน (เส้นของ Min/Max)`; T = rd(T); const lt = rd(r.lt), sf = rd(r.safetyDays), rest = T - lt; const sfp = Math.min(sf, Math.max(rest, 0)); let t = `LT ${lt}`; if (sfp > 0) t += ` + safety ${sfp}`; if (rest - sfp > 0) t += ` + รอบทบทวน ${rest - sfp}`; return `${t} = ${T} วัน`; };
  const rt = T => (+T > 0 && r.covDays !== null && r.covDays !== undefined) ? ` · สัดส่วน ${fmt(r.covDays)} ÷ ${fmt(rd(T))} = ${(r.covDays / rd(T)).toFixed(2)}` : '';
  // 🔻 3 พ.ย. 2569 — แดงได้ 2 ทาง: (ก) ต่ำกว่าเกณฑ์วิกฤตเดิม (ข) สัดส่วนต่อเกณฑ์ระวังต่ำกว่าเส้น critRatio
  //    ต้องบอกคนละข้อความ ไม่งั้นคนอ่านแล้วงง (ของที่ยังเหลือมากกว่า Lead time แต่ขึ้นแดง)
  const critU = r.critUnit === 'qty' ? (it.uom || 'หน่วย') : 'วัน';
  const whyRatio = `คงเหลือ ${fmt(r.critNow)} ${esc(critU)} ÷ เกณฑ์ระวัง ${fmt(r.critBase)} ${esc(critU)}${r.critUnit === 'qty' ? ' (เส้นของ Min/Max)' : ''} = ${(r.ratio ?? 0).toFixed(2)} — ต่ำกว่าเส้น ${r.critRatio} จึงนับเป็นวิกฤต (แก้เส้นนี้ได้ที่ ตั้งค่า)`;
  const why = lv => r.avg <= 0 ? 'ไม่มีการใช้ในช่วงที่ดู' : lv === 'red' ? (r.critByRatio ? whyRatio : (r.alertShift > 0 ? `คงเหลือใช้ได้ ${r.covDays} วัน ต่ำกว่าเกณฑ์วิกฤต ${brk(r.redDays)} (เข้มขึ้น ${r.alertShift} ขั้น)` : `คงเหลือใช้ได้ ${r.covDays} วัน น้อยกว่า Lead time ${r.lt} วัน — ถ้าสั่งวันนี้ของก็มาไม่ทัน`) + rt(r.redDays)) : lv === 'orange' ? `คงเหลือใช้ได้ ${r.covDays} วัน ต่ำกว่าเกณฑ์ระวัง ${brk(r.orangeDays)}${rt(r.orangeDays)}` : lv === 'yellow' ? `ใกล้ถึงจุดสั่ง — เหลือ ${r.covDays} วัน (เกณฑ์เขียว ${r.yellowDays} วัน)${rt(r.yellowDays)}` : lv === 'blue' ? `สต็อกเกินเพดาน ${S.global.maxMonths} เดือน — ชะลอการสั่ง` : `พอใช้ ${r.covDays} วัน ครอบคลุม LT + safety + รอบสั่ง (${r.yellowDays} วัน)${rt(r.yellowDays)}`;
  // 📝 ทีมยกเว้นด้วยหมายเหตุ → บอกทั้งสิ่งที่ทีมตัดสินใจ และสิ่งที่ระบบคำนวณได้ (ห้ามซ่อนตัวเลขระบบ)
  const reason = r.ovr
    ? `ทีมตัดสินใจแล้วจากหมายเหตุ${r.ovr.text ? ` — “${esc(r.ovr.text)}”` : ' (ไม่ได้ระบุเหตุผล)'} · <b>${esc(r.ovr.author)}</b> ${fmtDate(r.ovr.at)} · ⏰ ${esc(untilTxt(r.ovr.until))}<br><span class="small">ระบบคำนวณได้ ${chip(r.ovrFrom)} ${esc(why(r.ovrFrom))}${r.ovrQty ? ` · ระบบแนะนำสั่ง ${fmt(r.ovrQty)} ${esc(it.uom || '')}` : ''}</span>`
    : esc(why(r.level));
  // พร้อมใช้: แยกคลัง (EKW/TLH) กับสาขา (Branch + TLH-Branch + PHM) — ตัวเดียวกับ calc.js (sohMain / sohBranch)
  const cfgNow = mergeSettings(S.global, it.s);
  const mainLbl = it.whs === 'TLH' ? 'คลัง TLH' : it.whs === 'EKW' ? 'คลัง EKW' : 'คลัง';
  const st = r.stats || {};
  const sdLo = Math.max(0, (st.mean ?? r.avg) - (st.std ?? 0)), sdHi = (st.mean ?? r.avg) + (st.std ?? 0);
  const moqV = num0(it.moq);
  $('#drSummary').innerHTML = `
    <div class="callout ${r.ovr ? 'ok' : r.level === 'green' ? 'ok' : r.level === 'red' ? 'crit' : r.level === 'orange' || r.level === 'yellow' ? 'warn' : ''}">${chip(r.level, r.ovr ? 'ปกติ (ทีมยกเว้น)' : undefined)} &nbsp;<b>${esc(STATUS_LABEL[eff] || eff)}</b>${manual ? ' <span class="small">(ทีมกำหนดเอง)</span>' : ''} — ${reason}
      ${r.po > 0 ? `<br>มี PO ค้าง ${fmt(r.po)} <span class="po-refs">${poRefsHtml(it)}</span> → เมื่อของมาจะใช้ได้ ${fmt(r.covDaysPO)} วัน ${chip(r.levelPO)}` : ''}
</div>${hoardCallout(it, r)}${headCallout(it, r)}
    <div class="facts">
      <div class="fact"><div class="l">ใช้เฉลี่ย/เดือน</div><div class="v">${fmt(r.avg, 1)}</div><div class="s">${fmt(r.daily, 2)}/วัน · ${r.newMode && r.avgSrc === 'history' ? `<span title="SKU ใหม่: ยอดตั้งแต่วันขายครั้งแรก ${esc(fmtDate(r.newMode.first))} (${fmt(r.newMode.total, 1)} หน่วย) ÷ ${r.newMode.days} วัน × 30 — ไม่นับวันก่อนขาย แต่นับวันที่ขายแล้วไม่มียอด">SKU ใหม่ · ${r.newMode.days} วันตั้งแต่ขายครั้งแรก</span>` : r.dailyAvg && r.avgSrc === 'history' ? `<span title="ยอดใช้รายวันทั้งบริษัท ${r.dailyAvg.days} วันล่าสุด (ถึง ${esc(fmtDate(r.dailyAvg.asof))}) รวม ${fmt(r.dailyAvg.total, 1)} ÷ ${r.dailyAvg.days} วัน × 30 · เปลี่ยนจำนวนวัน/ปิดได้ที่หน้า ตั้งค่า">เฉลี่ยรายวัน ${r.dailyAvg.days} วันล่าสุด</span> <span class="muted">(AVG ${cfgNow.avgWindow} ด. = ${fmt(r.dailyAvg.monthAvg, 1)})</span>` : (r.stats?.n || 0) > 0 && r.stats.n < cfgNow.avgWindow ? `นับตั้งแต่เริ่มมีการใช้ ${r.stats.n} เดือน` : `${cfgNow.avgWindow} เดือนล่าสุด`}</div></div>
      <div class="fact" id="drAvail"><div class="l">พร้อมใช้ (+PO)</div><div class="v">${fmt(r.available)} <span class="small muted">+${fmt(r.po)}</span></div><div class="s po-refs-t">${r.po > 0 ? poRefsHtml(it) : ''}</div><div class="s pr-wait">${prWaitHtml(it)}</div>${it.po_recv ? `<div class="s" style="color:var(--blue)" title="ทีมกด 'รับของแล้ว' ในการ์ด PO ค้าง — ของเข้าคลังจริงแต่ใบรับใน Odoo ยังไม่ Done">📦 รวมของที่รับแล้วแต่ยังไม่กดใน Odoo ${fmt(it.po_recv.qty)}</div>` : ''}<div class="s"><span title="${esc(mainLbl)} = SOH คลังหลัก (Odoo)">🏭 ${esc(mainLbl)} <b>${fmt(r.sohMain)}</b>${r.resMain > 0 ? ` <span class="small muted">(รวมจอง ${fmt(r.resMain)})</span>` : ''}${r.excMain > 0 ? ` <span class="small muted" title="ของที่ location ลงท้าย SHO (รอเคลม) ไม่นับเป็นคลังหลัก">(ตัด SHO ${fmt(r.excMain)})</span>` : ''}</span> · <span title="สาขา = Branch + TLH-Branch + PHM${cfgNow.includeBranch ? '' : ' — ตอนนี้ตั้งค่าไม่นับเป็นของพร้อมใช้'}">🏬 สาขา <b style="${r.sohBranch > 0 ? 'color:var(--critical)' : ''}">${fmt(r.sohBranch)}</b>${cfgNow.includeBranch ? '' : ' (ไม่นับ)'}</span><br>มูลค่า ${fmtBaht(r.value)}</div></div>
      <div class="fact"><div class="l">เหลือใช้ (เผื่อช่วงใช้หนัก)</div>${r.covPeak ? `<div class="v">${fmt(r.covPeak.days)} วัน</div><div class="s">หมด <b>${esc(fmtDateLong(r.covPeak.runOut))}</b><br>${r.covPeak.src === 'avg' ? `ใช้ AVG ${fmt(r.covPeak.base, 2)}/วัน (สูงกว่าเดือนสูงสุด 3 เดือน ${fmt(r.covPeak.peakM)}/ด.)` : `ใช้สูงสุด ${fmt(r.covPeak.peakM)}/เดือน (3 เดือนล่าสุด)`} +${fmt(r.covPeak.buf)}% = ${fmt(r.covPeak.daily, 2)}/วัน · ${fmt(r.available)} ÷ ${fmt(r.covPeak.daily, 2)} = ${fmt(r.covPeak.days)} วัน${r.covDays !== null ? ` · ตามค่าเฉลี่ย ${fmt(r.covDays)} วัน (${esc(fmtDate(r.runOut))})` : ''}</div>`
        : `<div class="v">${r.covDays === null ? '∞' : fmt(r.covDays) + ' วัน'}</div><div class="s">${r.runOut ? `หมด ${esc(fmtDateLong(r.runOut))}` : 'ไม่มีการใช้ใน 3 เดือนล่าสุด'}</div>`}</div>
      ${covAllFact(r)}
      <div class="fact"><div class="l">ควรสั่งภายใน</div><div class="v">${r.ovr ? '–' : r.daysToROP === null ? '–' : r.daysToROP <= 0 ? 'วันนี้!' : fmt(r.daysToROP) + ' วัน'}</div><div class="s">${r.ovr ? 'ทีมยกเว้นด้วยหมายเหตุ' : fmtDate(r.orderBy)}</div></div>
      <div class="fact"><div class="l">ROP (จุดสั่ง)</div><div class="v">${fmt(r.rop)}</div><div class="s">= ${fmt(r.daily, 2)} × LT ${r.lt}${ltBufTxt(r)} + SS ${fmt(r.safety)}</div><div class="s" id="drRopGap">${ropGapHtml(r)}</div></div>
      <div class="fact"><div class="l">Order-up-to</div><div class="v">${fmt(r.orderUpTo)}</div><div class="s">LT + รอบสั่ง + safety</div></div>
      <div class="fact"><div class="l">แนะนำสั่ง</div><div class="v" style="color:${r.suggestQty ? 'var(--critical)' : 'inherit'}">${fmt(r.suggestQty)} ${esc(it.uom)}</div><div class="s">${r.ovr ? `ทีมยกเว้น (ระบบว่า ${fmt(r.ovrQty)})` : `${packText(it, r.suggestQty) ? `<b>${packText(it, r.suggestQty)}</b> · ` : ''}${r.suggestValue ? fmtBaht(r.suggestValue) : ''} ${r.capped ? '· ติดเพดาน' : ''} ${r.minToGreen && r.minToGreen !== r.suggestQty ? `· ขั้นต่ำให้เขียว ${fmt(r.minToGreen)}` : ''}`}</div></div>
      <div class="fact"><div class="l">รูปแบบการใช้</div><div class="v small" style="font-size:13px">${esc(PATTERN_LABEL[r.stats.pattern])}</div><div class="s">CV ${fmt(r.stats.cv, 2)} · ${TREND_ICON[r.stats.trend]} ${r.stats.trendPct > 0 ? '+' : ''}${r.stats.trendPct}% ${SPIKE_LABEL[r.stats.spike]}</div></div>
      <div class="fact" title="ส่วนเบี่ยงเบนมาตรฐานของยอดใช้รายเดือน (ช่วงเดียวกับที่คิด AVG) — ยิ่งสูงยิ่งแกว่ง · ตัวเดียวกับที่ใช้คิด Safety แบบสถิติ (z × σ × √LT)"><div class="l">Standard deviation (SD)</div><div class="v">${fmt(st.std, 1)} <span class="small muted">/เดือน</span></div><div class="s">ปกติใช้ราว ${fmt(sdLo, 1)}–${fmt(sdHi, 1)}/เดือน (AVG ± 1 SD) · CV ${fmt(st.cv, 2)}</div></div>
      <div class="fact" id="drAiAcc"><div class="l">🎯 ความแม่นของ AI</div><div class="v muted">…</div><div class="s">กำลังโหลดผลทดสอบย้อนหลัง</div></div>
      <div class="fact" id="drMoq" title="MOQ = จำนวนสั่งซื้อขั้นต่ำต่อครั้ง · จำนวนแนะนำสั่งจะถูกปัดขึ้นให้ไม่ต่ำกว่านี้ (ค่าเดียวกับช่อง MOQ ในการ์ดข้อมูลหลัก)"><div class="l">MOQ (สั่งขั้นต่ำ)</div>
        ${isPlanner() ? `<div class="v" style="display:flex;gap:6px;align-items:center"><input type="number" min="0" id="drMoqIn" value="${moqV || ''}" placeholder="–" style="width:90px;font-size:18px;font-weight:700;padding:2px 6px"><button type="button" class="btn btn-sm btn-primary" id="drMoqSave">บันทึก</button></div>` : `<div class="v">${moqV ? fmt(moqV) : '–'}</div>`}
        <div class="s">${moqV ? `${esc(it.uom || '')} · แนะนำสั่งปัดขึ้นเป็นอย่างน้อย ${fmt(moqV)}` : 'ยังไม่ได้ตั้ง — ใส่ตัวเลขแล้วกดบันทึก'}${num0(it.mult) > 1 ? ` · ทวีคูณ ${fmt(it.mult)}` : ''}</div></div>
      <div class="fact" id="drLt" title="Lead time = จำนวนวันตั้งแต่สั่งจนของเข้า · ค่าเดียวกับช่อง Lead time ในการ์ดข้อมูลหลัก (ค่าหลักของ SKU) · ระบบเผื่อเพิ่มตาม % ที่ตั้งค่า (ตั้งค่า → เผื่อ Lead time) แล้วเอาไปคิด ROP / วิกฤต / แนะนำสั่ง"><div class="l">⏱ Lead time (LT)</div>
        ${isPlanner() ? `<div class="v" style="display:flex;gap:6px;align-items:center"><input type="number" min="0" max="3650" step="1" id="drLtIn" value="${num0(it.lt_days) || ''}" placeholder="–" style="width:90px;font-size:18px;font-weight:700;padding:2px 6px"><span class="small muted">วัน</span><button type="button" class="btn btn-sm btn-primary" id="drLtSave">บันทึก</button></div>` : `<div class="v">${num0(it.lt_days) ? fmt(num0(it.lt_days)) + ' วัน' : '–'}</div>`}
        <div class="s">${num0(it.lt_days) ? `ใช้คำนวณจริง <b>${r.lt} วัน</b>${r.ltBase != null && r.ltBase !== r.lt ? ` (${r.ltBase} +${r.ltBuffer}% เผื่อ)` : ''}` : 'ยังไม่ได้ตั้ง (คิดเป็น 0 วัน) — ใส่ตัวเลขแล้วกดบันทึก'}${it.s && it.s.ltDays !== undefined && it.s.ltDays !== null && it.s.ltDays !== '' ? `<br><span style="color:var(--critical)" title="ช่อง Lead time ในการ์ด 'ปรับค่าเฉพาะ SKU นี้' ตั้งทับอยู่ — ค่านี้จึงไม่มีผลจนกว่าจะล้างช่องนั้น">⚠ ค่าเฉพาะ SKU ทับอยู่ = ${esc(String(it.s.ltDays))} วัน</span>${isPlanner() ? ` <button type="button" class="btn btn-sm" id="drLtClr" title="ลบค่า Lead time เฉพาะ SKU ออก (ไม่แตะค่าอื่นของ SKU นี้) ให้ใช้ค่าหลักด้านบน">ล้างค่าทับ</button>` : ''}` : ''}</div></div>
      <div class="fact" id="drPxVal"></div>
      <div class="fact px-fact" id="drPxAvg"></div>
      <div class="fact px-fact" id="drPxMax"></div>
      <div class="fact px-fact" id="drPxMin"></div>
      <div class="fact px-fact" id="drPxMode"></div>
    </div>`; bindPoRefs();
  fillPxFacts(it, r);
  fillAiAcc(it);
  renderMoves(it);
  bindMoqFact(it);
  bindLtFact(it);
}
// 🏬 14 ธ.ค. 2569 — เจ้าของ: "ขอเพิ่ม Card กรณีที่รวมของในสาขาไปด้วย ว่าจะเหลือใช้กี่วัน" (การ์ดเดิมนับเฉพาะคลังหลัก)
//   (คลังหลัก + สาขา + TLH-Branch + PHM) ÷ ใช้ต่อวัน (r.daily ตัวเดียวกับทุกการ์ด) · บรรทัดรอง = รวม PO ค้างด้วย · ดูอย่างเดียว ไม่เข้าสูตรสี/แนะนำสั่ง
function covAllFact(r) {
  const all = (+r.sohMain || 0) + (+r.sohBranch || 0), d = +r.daily || 0, po = +r.po || 0;
  const days = d > 0 ? all / d : null, dPo = d > 0 ? (all + po) / d : null;
  const end = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  return `<div class="fact" id="drCovAll" title="นับของที่อยู่ตามสาขาด้วย (สมมติว่าโอนกลับมาใช้ได้ทั้งหมด) — การ์ดเหลือใช้เดิมนับเฉพาะคลังหลัก"><div class="l">เหลือใช้ (รวมของที่สาขา)</div>
    <div class="v">${days === null ? (all > 0 ? '∞' : '0 วัน') : fmt(days) + ' วัน'}</div>
    <div class="s">${days !== null ? `หมด <b>${esc(fmtDateLong(end(days)))}</b><br>` : ''}🏭 ${fmt(r.sohMain)} + 🏬 สาขา ${fmt(r.sohBranch)} = ${fmt(all)}${d > 0 ? ` ÷ ${fmt(d, 2)}/วัน` : ''}${po > 0 && dPo !== null ? `<br>รวม PO ค้าง +${fmt(po)} → <b>${fmt(dPo)} วัน</b> (${esc(fmtDate(end(dPo)))})` : ''}</div></div>`;
}
// MOQ บนการ์ดสรุป → PUT /fields {moq} ตัวเดียวกับการ์ด "ข้อมูลหลัก" (TEAM_FIELDS) · บันทึกแล้วเปิด drawer ใหม่ให้ทุกตัวเลขคิดใหม่
function bindMoqFact(it) {
  const btn = $('#drMoqSave'), inp = $('#drMoqIn'); if (!btn || !inp) return;
  inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); btn.click(); } };
  btn.onclick = async () => {
    const raw = inp.value.trim(); const v = raw === '' ? null : +raw;
    if (v !== null && (!isFinite(v) || v < 0)) return toast('MOQ ต้องเป็นตัวเลข 0 ขึ้นไป');
    if ((v || 0) === num0(it.moq)) return toast('MOQ เท่าเดิม');
    btn.disabled = true;
    try {
      await api(`/api/items/${encodeURIComponent(it.company || 'SLC')}/${it.whs}/${it.code}/fields`, { method: 'PUT', body: { fields: { moq: v } } });
      it.moq = v; recompute(); toast(`บันทึก MOQ ${v === null ? '(ล้าง)' : fmt(v)} แล้ว ✓ — คำนวณใหม่แล้ว`);
      const k = S.drKey; route(); if (k) openDrawer(k);
    } catch (e) { toast('บันทึก MOQ ไม่สำเร็จ: ' + e.message); btn.disabled = false; }
  };
}
// Lead time บนการ์ดสรุป (6 พ.ย. 2569) → PUT /fields {lt_days} ตัวเดียวกับช่อง Lead time ในการ์ด "ข้อมูลหลัก" (TEAM_FIELDS · บอทแตะ lt_days เฉพาะตอน insert SKU ใหม่)
function bindLtFact(it) {
  const btn = $('#drLtSave'), inp = $('#drLtIn'); if (!btn || !inp) return;
  const clr = $('#drLtClr');
  if (clr) clr.onclick = async () => {
    if (!confirm(`ล้างค่า Lead time เฉพาะ SKU (${it.s.ltDays} วัน) แล้วใช้ค่าหลัก ${num0(it.lt_days) || 0} วัน แทน?\n(ไม่แตะค่าอื่นที่ตั้งเฉพาะ SKU นี้)`)) return;
    clr.disabled = true;
    try {
      await api(`/api/items/${encodeURIComponent(it.company || 'SLC')}/${it.whs}/${it.code}/settings/clear`, { method: 'PUT', body: { key: 'ltDays' } });
      if (it.s) delete it.s.ltDays; recompute(); toast('ล้างค่า Lead time เฉพาะ SKU แล้ว ✓ — ใช้ค่าหลักแทน');
      const k = S.drKey; route(); if (k) openDrawer(k);
    } catch (e) { toast('ล้างไม่สำเร็จ: ' + e.message); clr.disabled = false; }
  };
  inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); btn.click(); } };
  btn.onclick = async () => {
    const raw = inp.value.trim(); const v = raw === '' ? null : +raw;
    if (v !== null && (!isFinite(v) || v < 0 || v > 3650)) return toast('Lead time ต้องเป็นตัวเลข 0–3650 วัน');
    if ((v || 0) === num0(it.lt_days)) return toast('Lead time เท่าเดิม');
    btn.disabled = true;
    try {
      await api(`/api/items/${encodeURIComponent(it.company || 'SLC')}/${it.whs}/${it.code}/fields`, { method: 'PUT', body: { fields: { lt_days: v } } });
      it.lt_days = v; recompute(); toast(`บันทึก Lead time ${v === null ? '(ล้าง)' : fmt(v) + ' วัน'} แล้ว ✓ — คำนวณใหม่แล้ว`);
      const k = S.drKey; route(); if (k) openDrawer(k);
    } catch (e) { toast('บันทึก Lead time ไม่สำเร็จ: ' + e.message); btn.disabled = false; }
  };
}
// 📝 หมายเหตุทีม (2 ต.ค. 2569) — ประวัติรายการ (ไม่ทับกัน) · วันที่ = เวลาที่บันทึก · ผู้ใส่เลือกจากรายชื่อ (ตั้งค่า → noteAuthors)
//   เลือก status มากับหมายเหตุได้ → เซิร์ฟเวอร์เขียน manual_status ให้ · OK/HOLD = ปรับสีเป็นปกติ (applyTeamOvr)
async function renderNotes(it, coPath, whs, code, key) {
  const box = $('#drNotes'); if (!box) return;
  const head = '<h3>📝 หมายเหตุทีม <span class="small muted">(ใส่วันที่ + ชื่อผู้ใส่ · เลือกเปลี่ยน status ได้)</span></h3>';
  let rows = [];
  try { rows = await api(`/api/items/${coPath}/${whs}/${code}/notes`); } catch (e) { box.innerHTML = head + `<div class="small muted">โหลดหมายเหตุไม่ได้: ${esc(e.message)}</div>`; return; }
  if (S.drKey !== key || !$('#drNotes')) return;
  rows.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || '') || b.id - a.id);   // เรียงตามวันที่ (หมายเหตุจากชีทได้วันที่จากข้อความ)
  let lastAuthor = ''; try { lastAuthor = localStorage.getItem('dp-note-author') || ''; } catch {}
  const authors = noteAuthors();
  const ovr = teamOvrOf(it);
  const effId = it.nt?.id;
  const stTag = st => st ? `<span class="tag ${NOTE_OVR.includes(st) ? 'tag-po' : st === 'AUTO' ? '' : 'tag-warn'}">${esc(NOTE_ST[st] || st)}</span>` : '';
  const timeOf = n => n.team === 'migrate' ? '' : ' ' + new Date(n.created_at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
  const list = rows.length ? rows.map(n => `<div class="note-row${n.id === effId ? ' latest' : ''}">
      <div class="note-meta"><b>${esc(n.author)}</b>${n.team === 'migrate' ? ' <span class="tag" title="ย้ายมาจากช่องหมายเหตุของชีท Master อัตโนมัติ (3 ต.ค. 2569) · วันที่อ่านจากต้นข้อความถ้ามี">📥 ย้ายจากชีท</span>' : ''} · ${fmtDate(n.created_at)}${timeOf(n)} ${stTag(n.status)}${NOTE_OVR.includes(n.status) ? ` <span class="small ${n.until && n.until < thTodayISO() ? 'tr-down' : 'muted'}">⏰ ${esc(untilTxt(n.until))}</span>` : ''}${n.id === effId ? ' <span class="small muted">ใช้อยู่</span>' : ''}
        ${isPlanner() ? `<button type="button" class="btn btn-sm btn-ghost note-del" data-id="${n.id}" title="ลบหมายเหตุนี้ (ข้อความเดิมยังอยู่ใน log)" style="float:right;padding:0 6px">✕</button>` : ''}</div>
      <div class="note-text">${n.text ? esc(n.text) : '<span class="muted">(ไม่ได้ระบุเหตุผล — บันทึกเฉพาะ status)</span>'}</div></div>`).join('') : '<div class="small muted">ยังไม่มีหมายเหตุ</div>';
  const expiredNote = it.nt && it.nt.expired && NOTE_OVR.includes(it.nt.status);
  box.innerHTML = head + `
    ${ovr ? `<div class="callout ok" style="margin:0 0 8px">✎ ตอนนี้ SKU นี้ <b>${esc(NOTE_ST[ovr.status])}</b> ตามหมายเหตุของ <b>${esc(ovr.author)}</b> · ⏰ <b>${esc(untilTxt(ovr.until))}</b> — สีที่ระบบคำนวณยังดูได้ที่กล่องด้านบน · ยกเลิกก่อนกำหนด: เลือก “${esc(NOTE_ST.AUTO)}” แล้วบันทึก</div>`
      : expiredNote ? `<div class="callout warn" style="margin:0 0 8px">⏰ การยกเว้น “${esc(NOTE_ST[it.nt.status])}” ของ ${esc(it.nt.author)} หมดอายุเมื่อ ${fmtDate(it.nt.until)} — กลับไปใช้ status ตามระบบแล้ว · ถ้ายังต้องยกเว้น บันทึกหมายเหตุใหม่</div>` : ''}
    ${isPlanner() ? `<div class="note-form">
      <div class="form" style="grid-template-columns:1fr 1.4fr 1fr">
        <label><span>ผู้ใส่หมายเหตุ</span><select id="ntAuthor"><option value="">— เลือกชื่อ —</option>${authors.map(a => `<option ${a === lastAuthor ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select></label>
        <label><span>เปลี่ยน Status เป็น</span><select id="ntStatus">${[['', NOTE_ST['']], ...ST_ALL.map(k => [k, k]), ['AUTO', NOTE_ST.AUTO]].map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select></label>
        <label id="ntUntilWrap" style="opacity:.45" title="ใช้กับ ✅ ปกติ / ⛔ HOLD เท่านั้น — หมดแล้วกลับไปใช้ status ตามระบบเอง"><span>⏰ ยกเว้นถึง</span><select id="ntUntil" disabled>${Object.entries(NOTE_UNTIL).map(([k, l]) => `<option value="${k}">${esc(l)}${k !== 'custom' && k !== 'none' ? ` (${fmtDate(noteUntilISO(k))})` : ''}</option>`).join('')}</select>
          <input type="date" id="ntUntilDate" min="${thTodayISO()}" style="display:none;margin-top:4px"></label>
      </div>
      <div class="note-quick">${NOTE_QUICK.map(q => `<button type="button" class="chip-btn" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>
      <textarea id="ntText" rows="2" maxlength="1000" style="width:100%;resize:vertical" placeholder="เช่น วิกฤต แต่ผู้บริหารไม่ให้สั่ง เพราะจะเปลี่ยนไปใช้ยี่ห้ออื่น"></textarea>
      <div style="display:flex;gap:8px;align-items:center;margin-top:6px"><span class="small muted" style="margin-right:auto">วันที่ = เวลาที่กดบันทึก · ✅ ปกติ / ⛔ HOLD = เปลี่ยนสีเป็นปกติและไม่เสนอซื้อ จนถึงวันที่เลือก</span><button type="button" class="btn btn-primary btn-sm" id="ntSave">💾 บันทึกหมายเหตุ</button></div>
    </div>` : '<div class="viewer-note" style="margin-bottom:8px">ทีมของคุณดูได้อย่างเดียว</div>'}
    <div class="note-list">${list}</div>`;
  if (!isPlanner()) return;
  const syncUntil = () => {
    const on = NOTE_OVR.includes($('#ntStatus').value);
    $('#ntUntil').disabled = !on; $('#ntUntilWrap').style.opacity = on ? '1' : '.45';
    $('#ntUntilDate').style.display = on && $('#ntUntil').value === 'custom' ? '' : 'none';
  };
  $('#ntStatus').onchange = syncUntil; $('#ntUntil').onchange = syncUntil; syncUntil();
  box.querySelectorAll('.chip-btn').forEach(b => b.onclick = () => { const t = $('#ntText'); t.value = t.value ? `${t.value.trim()} · ${b.dataset.q}` : b.dataset.q; t.focus(); });
  const reload = async msg => { await loadData(); toast(msg, 4000); route(); openDrawer(key); };
  $('#ntSave').onclick = async () => {
    const author = $('#ntAuthor').value, status = $('#ntStatus').value, text = $('#ntText').value.trim();
    if (!author) return toast('เลือกชื่อผู้ใส่หมายเหตุก่อน');
    if (!text && !status) return toast('พิมพ์หมายเหตุ หรือเลือก status ก่อนบันทึก');   // 9 พ.ย.: เลือก status แล้วไม่ต้องพิมพ์ก็ได้
    let until = '';
    if (NOTE_OVR.includes(status)) {
      until = noteUntilISO($('#ntUntil').value, $('#ntUntilDate').value);
      if ($('#ntUntil').value === 'custom' && !until) return toast('เลือกวันหมดอายุของการยกเว้นก่อน');
    }
    $('#ntSave').disabled = true;
    try {
      await api(`/api/items/${coPath}/${whs}/${code}/notes`, { method: 'POST', body: { author, text, status, until } });
      try { localStorage.setItem('dp-note-author', author); } catch {}
      await reload(NOTE_OVR.includes(status) ? `บันทึกแล้ว ✓ — ${NOTE_ST[status]} · ${untilTxt(until || null)}` : 'บันทึกหมายเหตุแล้ว ✓');
    } catch (e) { toast('บันทึกไม่สำเร็จ: ' + e.message); $('#ntSave').disabled = false; }
  };
  box.querySelectorAll('.note-del').forEach(b => b.onclick = async () => {
    if (!confirm('ลบหมายเหตุนี้? (ข้อความเดิมยังเก็บอยู่ใน log)')) return;
    try { await api(`/api/items/${coPath}/${whs}/${code}/notes/${b.dataset.id}`, { method: 'DELETE' }); await reload('ลบหมายเหตุแล้ว'); }
    catch (e) { toast('ลบไม่สำเร็จ: ' + e.message); }
  });
}
// 🎯 ความแม่นของ AI ราย SKU = ผล backtest 7 เดือนของสินค้านี้ (backtest_detail.json · สูตร WAPE ตัวเดียวกับ btSkuAcc/การ์ดโมเดล)
//   + ระดับความมั่นใจ (confOf — ตัวเดียวกับหน้าเสนอซื้อ) · ไม่มีผลทดสอบ = บอกตรงๆ ไม่เดา
// ผลทดสอบย้อนหลังรายบริษัท (3 ต.ค. 2569): SLC = /data/backtest_detail.json (ไฟล์เดิม — การ์ดโมเดลในคู่มือใช้ตัวนี้)
//   บริษัทอื่น = /data/backtest_detail_<company ตัวเล็ก>.json (เช่น backtest_detail_lumie.json) ที่ export_backtest_detail.py เขียนให้ตอน run_all ของบริษัทนั้น
//   ต้องเช็ค content-type (ไฟล์ไม่มี → เซิร์ฟเวอร์ตอบหน้า index.html) และ _meta.company ต้องตรง ไม่งั้นถือว่าไม่มี — ห้ามเอาผล SLC ไปโชว์เป็นของ Lumie
const BTC = {};
async function loadBtCo(co) {
  co = co || 'SLC';
  if (co === 'SLC') { const d = await loadBtDetail(); return d ? { data: d, byCode: BT.byCode || {} } : null; }
  if (BTC[co] !== undefined) return BTC[co] instanceof Promise ? await BTC[co] : BTC[co];
  BTC[co] = (async () => {
    try {
      const r = await fetch(`/data/backtest_detail_${String(co).toLowerCase()}.json`, { cache: 'no-cache' });
      if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) return null;
      const j = await r.json();
      if (!j || !Array.isArray(j.skus) || !Array.isArray(j.months) || String(j._meta?.company || '').toLowerCase() !== String(co).toLowerCase()) return null;
      const byCode = {}; for (const x of j.skus) (byCode[x.c] = byCode[x.c] || []).push(x);
      return { data: j, byCode };
    } catch { return null; }
  })();
  BTC[co] = await BTC[co];
  return BTC[co];
}
function fillAiAcc(it) {
  const el = $('#drAiAcc'); if (!el) return;
  const key = S.drKey, co = it.company || 'SLC';
  const paint = bt => {
    if (S.drKey !== key || !$('#drAiAcc')) return;
    const d = bt?.data || null;
    const cf = confOf(it);
    const conf = cf.k === 'none' ? '' : `<span class="chip conf-${cf.k}">มั่นใจ${CONF_LBL[cf.k]}</span>`;
    const rows = bt ? (bt.byCode[it.code] || []) : [];
    const s = rows.find(x => x.w === it.whs) || rows[0];
    const M = d?.months?.length || 0;
    const acc = s ? btSkuAcc(s, 'p', M) : null;
    const pct = v => v === null ? '–' : v < 0 ? '&lt; 0%' : `${fmt(v * 100, 0)}%`;
    if (acc === null) {
      $('#drAiAcc').innerHTML = `<div class="l">🎯 ความแม่นของ AI</div><div class="v" style="font-size:16px">${conf || '<span class="muted">–</span>'}</div><div class="s">${s ? 'ช่วงทดสอบไม่มีการใช้เลย วัดความแม่นไม่ได้' : !d ? `ยังไม่มีผลทดสอบย้อนหลังของ ${esc(co)} — รัน run_all.py ของบริษัทนี้ (ดูคู่มือ 🗓)` : 'SKU นี้ไม่อยู่ในชุดทดสอบย้อนหลัง'}${cf.k !== 'none' ? ` · ${esc(cf.why)}` : ''}</div>`;
      $('#drAiAcc').title = '';
      return;
    }
    const a12 = btSkuAcc(s, 'a', M), nv = btSkuAcc(s, 'n', M);
    const col = acc >= 0.7 ? 'var(--good, #12a36b)' : acc >= 0.4 ? 'inherit' : 'var(--critical)';
    const shortHist = co !== 'SLC' ? ` · <span class="tr-down" title="ประวัติของบริษัทนี้ยังสั้น ผลทดสอบเชื่อได้น้อยกว่า SLC">ประวัติสั้น</span>` : '';
    // 4 ต.ค. 2569: ชิป "มั่นใจ…" (confOf) วัดความกว้างของช่วงเผื่อของ "กลุ่ม" ไม่ใช่ความแม่นของ SKU นี้
    // เจ้าของเจอ AI 44% < สูตรเดิม 48% แต่ชิปขึ้น "มั่นใจสูง" → เพิ่มชิปผลแข่ง · กติการายตัวเดียวกับกระดานคะแนน (score.js skuChampion:
    // ชนะ AI ≥ 10 จุด + ใช้จริง ≥ 6 หน่วย + ชนะรายเดือนมากกว่า) คิดจาก M เดือนที่โชว์บนการ์ดนี้
    const one = buildScore(btRows({ months: d.months.slice(0, M), skus: [s] }), { window: M }).bySku[0];
    const champ = one && one.enough ? one.champ : 'ai';
    const vs = champ === 'ai'
      ? (acc >= (a12 ?? -9) && acc >= (nv ?? -9) ? '<span class="chip sc-win" title="AI แม่นที่สุดในสามวิธีของ SKU นี้">🏆 AI แม่นสุด</span>' : `<span class="chip sc-tie" title="วิธีอื่นแม่นกว่า AI แต่ยังไม่ขาดพอ (ต้องชนะ ≥ ${fmt(SC_SKU_MARGIN * 100)} จุด · ใช้จริง ≥ ${SC_SKU_MIN_Y} หน่วย · ชนะรายเดือนมากกว่า) — ใช้ AI ต่อได้">≈ สูสีกับวิธีอื่น</span>`)
      : `<span class="chip sc-lose" title="${esc(SC_LBL[champ])} แม่นกว่า AI ≥ ${fmt(SC_SKU_MARGIN * 100)} จุด และชนะรายเดือนมากกว่าในช่วงทดสอบ — ดูหน้า 🏆 กระดานคะแนน AI">แนะนำ: ${esc(SC_SHORT[champ])}แม่นกว่า</span>`;
    const confG = cf.k === 'none' ? '' : `<span class="chip conf-${cf.k}" title="ความมั่นใจของ “กลุ่มรูปแบบการใช้” (ความกว้างของช่วงเผื่อ) — ไม่ใช่ความแม่นของ SKU นี้ · ${esc(cf.why)}">กลุ่มมั่นใจ${CONF_LBL[cf.k]}</span>`;
    $('#drAiAcc').innerHTML = `<div class="l">🎯 ความแม่นของ AI <span class="small muted">(SKU นี้${co !== 'SLC' ? ` · ${esc(co)}` : ''})</span></div><div class="v" style="color:${col}">${pct(acc)} ${vs}</div><div class="s">ทดสอบย้อนหลัง ${M} เดือน${shortHist} · สูตรเดิม (เฉลี่ย 12 ด.) ${pct(a12)} · เดาเท่าเดือนก่อน ${pct(nv)} ${confG}</div>`;
    $('#drAiAcc').title = `ความแม่น = 1 − Σ|จริง − ทาย| ÷ Σจริง ของสินค้านี้ ${M} เดือน (${d.months[0]}–${d.months[M - 1]}) · ตัวเลขจริง ${fmt(acc * 100, 1)}%${acc < 0 ? ' (ติดลบ = ทายพลาดรวมกันมากกว่ายอดใช้จริง)' : ''} · ระดับความมั่นใจของกลุ่ม: ${cf.why}`;
  };
  loadBtCo(co).then(paint).catch(() => paint(null));
}
// 21 ต.ค. 2569: เดือนปัจจุบัน (เดือนถัดจากเดือนปิดล่าสุด) บนกราฟ — เลือกได้ Actual ถึงวันนี้ / Forecast เต็มเดือน / ทั้งคู่
//   Actual = ยอดเบิกตั้งแต่วันที่ 1 ถึงล่าสุดที่บอทส่ง (/mtd) · Forecast = DP-Forecast (it.fc_next, เดือน it.fc_month) · ไม่ปนเข้า AVG/ROP
const curMode = () => { try { const v = localStorage.getItem('dp-cur-mode'); return ['both', 'actual', 'fc'].includes(v) ? v : 'both'; } catch { return 'both'; } };
const MTD = new Map();

/* ==========================================================================
   📆 กราฟรายสัปดาห์ + รายวัน (6 พ.ย. 2569) — กดแท่งเดือนในกราฟรายเดือนเพื่อกรอง · กดแท่งสัปดาห์เพื่อเจาะเป็นรายวัน
   --------------------------------------------------------------------------
   เจ้าของ: "เพิ่มกราฟราย week and day แบบ interactive กดกราฟเดือน Nov แล้วกรอง WK, day ให้เลย"
   ข้อมูล: usage_daily (บอทดึง stock.move.line done → ลูกค้า รายวัน ย้อนหลัง 24 เดือน · นิยามเดียวกับรายเดือน → Σ รายวัน = แท่งเดือน)
   สัปดาห์ = จันทร์–อาทิตย์ (ISO) · เลือกเดือนแล้วสัปดาห์ที่คาบเกี่ยวนับเฉพาะวันที่อยู่ในเดือน (สีอ่อน = นับบางส่วน) เพื่อให้ผลรวมตรงเดือน
   ไม่ปนเข้า AVG/ROP/สถานะใด ๆ — ใช้ดูอย่างเดียว (กฎข้อ 1: ไม่มีสูตรใหม่ · เส้นประ AVG/วัน = r.avg ÷ 30 จาก evaluate())
   ========================================================================== */
const DAILY = new Map();
const DY = { key: '', month: '', week: '' };
const dyP = n => String(n).padStart(2, '0');
const dyDate = s => new Date(s + 'T00:00:00Z');
const dyISO = d => `${d.getUTCFullYear()}-${dyP(d.getUTCMonth() + 1)}-${dyP(d.getUTCDate())}`;
const dyAdd = (s, n) => { const d = dyDate(s); d.setUTCDate(d.getUTCDate() + n); return dyISO(d); };
const dyMon = s => dyAdd(s, -((dyDate(s).getUTCDay() + 6) % 7));
const dyWkNo = s => { const d = dyDate(s); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7) + 3); const t = new Date(Date.UTC(d.getUTCFullYear(), 0, 4)); return 1 + Math.round(((d - t) / 864e5 - 3 + ((t.getUTCDay() + 6) % 7)) / 7); };
const dyShort = s => `${+s.slice(8)}/${+s.slice(5, 7)}`;
const dyMonthEnd = ym => dyAdd(dyISO(new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 1))), -1);
const dyDays = (a, b) => { const o = []; for (let d = a; d <= b; d = dyAdd(d, 1)) o.push(d); return o; };
function dySelect(it, r, month, week = '') {
  DY.key = (it.company || 'SLC') + '|' + it.whs + '|' + it.code; DY.month = month; DY.week = week;
  drawChart(it, r);   // วาดกราฟเดือนใหม่ให้ไฮไลต์ + เรียก renderDaily ต่อให้เอง
}
/* 📈 17 พ.ย. 2569 — อัตราพยากรณ์ต่อวัน + ความแม่น (การ์ดรายสัปดาห์·รายวัน) */
const dyNextYM = ym => { let y = +ym.slice(0, 4), m = +ym.slice(5, 7) + 1; if (m > 12) { m = 1; y++; } return `${y}-${dyP(m)}`; };
function dyRate(it, r) {
  const fcM = String(it.fc_month || '').slice(0, 7), has = it.fc_next !== null && it.fc_next !== undefined && /^\d{4}-\d{2}$/.test(fcM);
  const avgDay = r.avg > 0 ? r.avg / 30 : 0, dim = ym => +dyMonthEnd(ym).slice(8);
  const n2 = has && it.fc_next2 !== null && it.fc_next2 !== undefined ? +it.fc_next2 : null;
  const monthQ = ym => !has ? null : ym <= fcM ? +it.fc_next : ym === dyNextYM(fcM) ? (n2 ?? +it.fc_next) : (n2 ?? +it.fc_next);
  const rate = d => { const ym = d.slice(0, 7), q = monthQ(ym); return q === null ? avgDay : Math.max(0, q) / dim(ym); };
  const sum = (a, b) => { let s = 0; for (let x = a; x <= b; x = dyAdd(x, 1)) s += rate(x); return s; };
  return { has, fcM, rate, sum, src: has ? `AI ${fmtYM(fcM)}${n2 !== null ? ' + ' + fmtYM(dyNextYM(fcM)) : ''}` : 'ไม่มีค่าพยากรณ์ AI — ใช้ AVG/วัน' };
}
const FCH = {};
async function loadFch(co) {
  if (FCH[co] !== undefined) return FCH[co] instanceof Promise ? await FCH[co] : FCH[co];
  FCH[co] = (async () => { try { const j = await api(`/api/fc-history?company=${encodeURIComponent(co)}`); const m = new Map(); for (const [mo, code, fc] of j.rows || []) { if (!m.has(code)) m.set(code, {}); m.get(code)[String(mo).slice(0, 7)] = +fc; } return m; } catch { return new Map(); } })();
  FCH[co] = await FCH[co]; return FCH[co];
}
// ความแม่น = 1 − |จริง − พยากรณ์| ÷ จริง (ต่ำสุด 0) · 15 วัน = เดือนนี้ตั้งแต่วันที่ 1 ถึงข้อมูลล่าสุด (พยากรณ์เดือนนี้ × วันที่ผ่าน ÷ วันในเดือน)
//   2 เดือน = เดือนที่ปิดแล้วที่เคยมีพยากรณ์ (fc_history) ล่าสุด 2 เดือน + ผลทดสอบย้อนหลังของ SKU (backtest_detail)
async function dyAccFill(it, r, map, asof, fr) {
  const key = S.drKey, co = it.company || 'SLC';
  const accOf = (a, f) => a > 0 ? Math.max(0, 1 - Math.abs(a - f) / a) : null;
  const pc = v => v === null ? '–' : `${fmt(v * 100, 0)}%`;
  const col = v => v === null ? '' : v >= 0.8 ? 'color:var(--good,#12a36b)' : v >= 0.6 ? 'color:#d9760a' : 'color:var(--critical,#e0475b)';
  const [fch, bt] = await Promise.all([loadFch(co), loadBtCo(co).catch(() => null)]);
  if (S.drKey !== key || !$('#dyAcc')) return;
  const h = fch.get(it.code) || {}, curYM = asof.slice(0, 7), el = +asof.slice(8), dimC = +dyMonthEnd(curYM).slice(8);
  let A = 0; for (let x = curYM + '-01'; x <= asof; x = dyAdd(x, 1)) A += map.get(x) || 0;
  const fcCur = h[curYM] ?? (fr.has && fr.fcM === curYM ? +it.fc_next : null);
  const F15 = fcCur === null ? null : fcCur * el / dimC, a15 = F15 === null ? null : accOf(A, F15);
  const ms = monthsOf(co).map(m => String(m).slice(0, 7));
  const past = Object.keys(h).filter(m => m < curYM && ms.includes(m)).sort().slice(-2).map(m => ({ m, f: h[m], a: +it.u[ms.indexOf(m)] || 0 }));
  const sa = past.reduce((s, x) => s + x.a, 0), sf = past.reduce((s, x) => s + Math.abs(x.a - x.f), 0), aM = sa > 0 ? Math.max(0, 1 - sf / sa) : null;
  const rows = bt ? (bt.byCode[it.code] || []) : [], s = rows.find(x => x.w === it.whs) || rows[0], M = bt?.data?.months?.length || 0;
  const aBt = s ? btSkuAcc(s, 'p', M) : null;
  const t15 = F15 === null ? '<span class="muted">ไม่มีค่าพยากรณ์ของเดือนนี้</span>'
    : `<b style="${col(a15)}">${pc(a15)}</b> <span class="muted">(1–${el} ${esc(fmtYM(curYM))}: พยากรณ์ ${fmt(F15, 1)} vs จริง ${fmt(A, 1)}${el < 7 ? ' · เพิ่งเริ่มเดือน เชื่อได้น้อย' : ''})</span>`;
  const t2 = past.length ? `<b style="${col(aM)}">${pc(aM)}</b> <span class="muted">(${past.map(x => `${esc(fmtYM(x.m))} พยากรณ์ ${fmt(x.f, 1)} vs จริง ${fmt(x.a, 1)}`).join(' · ')})</span>` : '<span class="muted">ยังไม่มีเดือนที่ปิดแล้วให้เทียบ</span>';
  const tb = aBt === null ? '' : ` · ทดสอบย้อนหลัง ${M} เดือน <b style="${col(Math.max(0, aBt))}">${aBt < 0 ? '&lt; 0%' : pc(aBt)}</b>`;
  $('#dyAcc').innerHTML = `🎯 <b>ความแม่นของพยากรณ์</b> · 15 วัน: ${t15}<br>🎯 2 เดือน (รายเดือน): ${t2}${tb}${fr.has ? '' : ' · <span class="tr-down">SKU นี้ไม่มีค่าพยากรณ์ AI — เส้น Forecast ใช้ AVG/วัน</span>'}`;
}
/* 🔀 17 พ.ย. 2569 — Product Move: ของเข้า/ออกคลังหลัก EKW (stock.move.line จริงจาก Odoo ผ่านบอท · GET /moves) */
const MOVES = new Map(), MV = { mode: 'week' };
// 18 พ.ย. 2569: Data label บนแท่ง Product Move — ตัวเลขในแท่ง (ขาว) ถ้าแท่งสูงพอ ไม่งั้นวางเหนือ/ใต้แท่ง · ไม่โชว์ 0 · ปัดทศนิยมตามจำนวน
const mvLbl = { id: 'mvLbl', afterDatasetsDraw(ch) {
  const c = ch.ctx, txtCol = getComputedStyle(document.body).color || '#333'; c.save(); c.font = '600 10px system-ui,sans-serif'; c.textAlign = 'center';
  ch.data.datasets.forEach((ds, di) => { const meta = ch.getDatasetMeta(di); if (meta.hidden) return;
    meta.data.forEach((b, i) => { const v = ds.data[i]; if (!v) return; const t = fmt(Math.abs(v), Math.abs(v) < 10 && Math.abs(v) % 1 ? 1 : 0), h = Math.abs(b.base - b.y);
      if (h >= 13) { c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.fillText(t, b.x, (b.y + b.base) / 2); }
      else { c.fillStyle = txtCol; c.textBaseline = v > 0 ? 'bottom' : 'top'; c.fillText(t, b.x, v > 0 ? b.y - 2 : b.y + 2); } }); });
  c.restore(); } };
const MV_K = { in_po: ['รับจากผู้ขาย', '#12a36b'], in_tr: ['โอนเข้าจากสาขา/คลังอื่น', '#7fd1a8'], in_adj: ['เข้าอื่นๆ/ปรับเพิ่ม', '#b9c7cc'],
  out_use: ['ออกให้ลูกค้า/ใช้', '#e0475b'], out_tr: ['โอนออกไปสาขา/คลังอื่น', '#f07b4f'], out_ret: ['คืนผู้ขาย', '#8e5cd9'], out_adj: ['ออกอื่นๆ/ปรับลด', '#8a9aa0'] };
function renderMoves(it) {
  const box = $('#drMoves'); if (!box) return;
  const key = S.drKey, dk = (it.company || 'SLC') + '|' + it.code;
  if (MOVES.get(dk)?._ts && Date.now() - MOVES.get(dk)._ts > 15 * 60e3) MOVES.delete(dk);   // 14 ธ.ค.: แคชหมดอายุ 15 นาที (บอทส่งชุดใหม่ทุกเช้า)
  const d = MOVES.get(dk);
  const head = `<h3>🔀 Product Move — ของเข้า / ออกคลังหลัก (EKW) <span class="small muted">(stock.move จาก Odoo · ไม่นับย้ายภายใน EKW · RHO/SHO นับเป็นนอกคลัง)</span>
    <span class="seg" id="mvMode" style="float:right">${[['week', 'รายสัปดาห์ (7 WK)'], ['day', 'รายวัน (15 วัน)']].map(([k, l]) => `<button type="button" data-k="${k}" class="${MV.mode === k ? 'on' : ''}">${l}</button>`).join('')}</span></h3>`;
  if (d === undefined) {
    MOVES.set(dk, null);
    api(`/api/items/${encodeURIComponent(it.company || 'SLC')}/${encodeURIComponent(it.whs)}/${encodeURIComponent(it.code)}/moves?inv=${encodeURIComponent(it.inv_id || '')}`)
      .then(x => { MOVES.set(dk, { ...x, _ts: Date.now() }); if (S.drKey === key) renderMoves(it); }).catch(e => { MOVES.set(dk, { has: false, rows: [], err: e.message || String(e), _ts: Date.now() - 14.5 * 60e3 }); if (S.drKey === key) renderMoves(it); });
  }
  if (!d) { box.innerHTML = head + '<p class="small muted">⏳ กำลังโหลด…</p>'; return; }
  if (d.err) { box.innerHTML = head + `<p class="small" style="margin:6px 0 0">⚠ โหลด Product Move ไม่สำเร็จ (${esc(d.err)}) <button type="button" class="btn btn-sm" id="mvRetry">↻ ลองใหม่</button></p>`; $('#mvRetry', box).onclick = () => { MOVES.delete(dk); renderMoves(it); }; return; }
  if (!d.has) { box.innerHTML = head + '<p class="small muted" style="margin:6px 0 0">ยังไม่มีข้อมูล Product Move — ต้องอัปเดตบอท Auto_Approve_Odoo (รุ่น 17 พ.ย. 2569) แล้วเปิด RUN.bat กด 🔄 ส่งขึ้น dp 1 รอบ</p>'; S.charts.mv?.destroy(); return; }
  // 18 พ.ย. 2569: เจ้าของขอ รายวัน = ย้อนหลัง 15 วัน · รายสัปดาห์ = 7 สัปดาห์ (รวมสัปดาห์ปัจจุบัน) — ข้อมูลเก็บ 120 วันเหมือนเดิม แค่โชว์สั้นลง · ยอดรวม/ตาราง = เฉพาะช่วงที่โชว์
  const to = d.asof || thTodayISO();
  const from = MV.mode === 'week' ? dyAdd(dyMon(to), -6 * 7) : dyAdd(to, -14);
  const keyOf = x => MV.mode === 'week' ? dyMon(x) : x;
  const buckets = []; if (MV.mode === 'week') { for (let m = from; m <= to; m = dyAdd(m, 7)) buckets.push(m); } else buckets.push(...dyDays(from, to));
  const ix = new Map(buckets.map((b, i) => [b, i])), ser = {}, tot = {};
  for (const k of Object.keys(MV_K)) { ser[k] = buckets.map(() => 0); tot[k] = 0; }
  for (const [day, k, q] of d.rows) { const i = ix.get(keyOf(day)); if (i === undefined || !ser[k]) continue; ser[k][i] += q; tot[k] += q; }
  const tin = ['in_po', 'in_tr', 'in_adj'].reduce((a, k) => a + tot[k], 0), tout = ['out_use', 'out_tr', 'out_ret', 'out_adj'].reduce((a, k) => a + tot[k], 0);
  const uom = esc(it.uom || '');
  box.innerHTML = head + `<div class="small muted" style="margin:2px 0 6px">${MV.mode === 'week' ? '7 สัปดาห์ล่าสุด' : '15 วันล่าสุด'} (${esc(fmtDate(from))} – ${esc(fmtDate(to))}) · เข้า <b style="color:#12a36b">${fmt(tin, 1)}</b> · ออก <b style="color:#e0475b">${fmt(tout, 1)}</b> ${uom} · สุทธิ <b>${fmt(tin - tout, 1)}</b> · แท่งบน = เข้า · แท่งล่าง = ออก · กดชื่อในคำอธิบายเพื่อซ่อน/แสดง</div>
    <div style="position:relative;height:260px"><canvas id="drMv"></canvas></div>
    <div class="tbl-wrap" style="margin-top:8px"><table><thead><tr>${Object.entries(MV_K).map(([k, [l, c]]) => `<th class="num"><i style="display:inline-block;width:9px;height:9px;background:${c};border-radius:2px"></i> ${esc(l)}</th>`).join('')}</tr></thead>
    <tbody><tr>${Object.keys(MV_K).map(k => `<td class="num">${tot[k] ? fmt(tot[k], 1) : '<span class="muted">–</span>'}</td>`).join('')}</tr></tbody></table></div>`;
  $$('#mvMode button', box).forEach(b => b.onclick = () => { MV.mode = b.dataset.k; renderMoves(it); });
  if (!window.Chart) return;
  S.charts.mv?.destroy();
  S.charts.mv = new Chart($('#drMv'), { type: 'bar',
    data: { labels: buckets.map(b => MV.mode === 'week' ? `WK${dyWkNo(b)} ${dyShort(b)}` : dyShort(b)),
      datasets: Object.entries(MV_K).map(([k, [l, c]]) => ({ label: l, data: ser[k].map(v => k.startsWith('out') ? -v : v), backgroundColor: c, stack: 's', borderRadius: 2 })) },
    plugins: [mvLbl],
    options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
      plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 } } },
        tooltip: { filter: x => x.raw !== 0, callbacks: { title: t => MV.mode === 'week' ? `สัปดาห์เริ่ม ${fmtDate(buckets[t[0].dataIndex])}` : fmtDate(buckets[t[0].dataIndex]), label: x => `${x.dataset.label}: ${fmt(Math.abs(x.raw), 1)}` } } },
      scales: { x: { stacked: true, grid: { display: false }, ticks: { font: { size: 11 }, maxRotation: 0, autoSkip: false } }, y: { stacked: true, grace: '10%', ticks: { precision: 0, callback: v => fmt(Math.abs(v)) } } } } });
}
function renderDaily(it, r) {
  const box = $('#drDaily'); if (!box) return;
  const key = (it.company || 'SLC') + '|' + it.whs + '|' + it.code;
  if (DY.key !== key) { DY.key = key; DY.month = ''; DY.week = ''; }
  const head = `<h3>📆 รายสัปดาห์ · รายวัน <span class="small muted">(กดแท่งเดือนด้านบน หรือแท่งสัปดาห์ เพื่อเจาะลง · กดซ้ำ = ล้าง)</span></h3>`;
  const dk = (it.company || 'SLC') + '|' + it.code;
  if (DAILY.get(dk)?._ts && Date.now() - DAILY.get(dk)._ts > 15 * 60e3) DAILY.delete(dk);
  const d = DAILY.get(dk);
  if (d === undefined) {
    DAILY.set(dk, null);
    api(`/api/items/${encodeURIComponent(it.company || 'SLC')}/${encodeURIComponent(it.whs)}/${encodeURIComponent(it.code)}/daily?inv=${encodeURIComponent(it.inv_id || '')}`)
      .then(x => { DAILY.set(dk, { ...x, _ts: Date.now() }); if (S.drKey === key || (S.drKey && S.drKey.endsWith('|' + it.code))) renderDaily(it, r); })
      .catch(e => { DAILY.set(dk, { has: false, rows: [], err: e.message || String(e), _ts: Date.now() - 14.5 * 60e3 }); if (S.drKey === key || (S.drKey && S.drKey.endsWith('|' + it.code))) renderDaily(it, r); });
  }
  if (!d) { box.innerHTML = head + `<p class="small muted" style="margin:6px 0 0">⏳ กำลังโหลดยอดรายวัน…</p>`; return; }
  if (d.err) { box.innerHTML = head + `<p class="small" style="margin:6px 0 0">⚠ โหลดยอดรายวันไม่สำเร็จ (${esc(d.err)}) <button type="button" class="btn btn-sm" id="dyRetry">↻ ลองใหม่</button></p>`; $('#dyRetry', box).onclick = () => { DAILY.delete(dk); renderDaily(it, r); }; S.charts.dw?.destroy(); S.charts.dd?.destroy(); return; }
  if (!d.has) {
    box.innerHTML = head + `<p class="small muted" style="margin:6px 0 0">ยังไม่มียอดเบิกรายวันของบริษัทนี้ — ต้องเปิด RUN.bat (Auto_Approve_Odoo รุ่น 6 พ.ย. ขึ้นไป) กด 🔄 ส่งขึ้น dp ให้ดึงยอดรายวัน (รอบแรกย้อนหลัง 24 เดือน ใช้เวลานานกว่าปกติ)</p>`;
    S.charts.dw?.destroy(); S.charts.dd?.destroy(); return;
  }
  const map = new Map(d.rows);
  const asof = d.asof;
  const curYM = asof.slice(0, 7);
  // ---- ช่วงของแต่ละกราฟ ----
  let wFrom, wTo, mFrom = null, mTo = null;
  if (DY.month) { mFrom = DY.month + '-01'; mTo = dyMonthEnd(DY.month); if (mTo > asof) mTo = asof; wFrom = mFrom; wTo = mTo; }
  else { wTo = asof; wFrom = dyAdd(dyMon(asof), -25 * 7); }
  const weeks = []; for (let m = dyMon(wFrom); m <= wTo; m = dyAdd(m, 7)) {
    const a = m < wFrom && DY.month ? wFrom : m, b = dyAdd(m, 6) > wTo ? wTo : dyAdd(m, 6);
    let q = 0; for (let x = a; x <= b; x = dyAdd(x, 1)) q += map.get(x) || 0;
    weeks.push({ mon: m, a, b, q, part: DY.month ? (m < mFrom || dyAdd(m, 6) > mTo) : false, no: dyWkNo(m) });
  }
  if (DY.week && !weeks.some(w => w.mon === DY.week)) DY.week = '';
  let dFrom, dTo;
  if (DY.week) { dFrom = DY.week; dTo = dyAdd(DY.week, 6); if (dTo > asof) dTo = asof; }
  else if (DY.month) { dFrom = mFrom; dTo = mTo; }
  else { dTo = asof; dFrom = dyAdd(asof, -30); }
  const days = dyDays(dFrom, dTo).map(x => ({ d: x, q: map.get(x) || 0, we: [0, 6].includes(dyDate(x).getUTCDay()) }));
  // 📈 17 พ.ย. 2569 — เส้น Trend + Forecast ล่วงหน้า (เฉพาะมุมมอง "ทั้งหมด"): รายวัน +15 วัน · รายสัปดาห์ +2 เดือน
  //   อัตราพยากรณ์ต่อวัน = ค่าพยากรณ์ AI ของเดือนนั้น ÷ จำนวนวันในเดือน (fc_month → fc_next · เดือนถัดไป → fc_next2 · ไกลกว่านั้น = ต่อด้วยเดือนสุดท้ายที่มี)
  //   ไม่มีค่าพยากรณ์ AI → ใช้ AVG/วัน (r.avg ÷ 30) · Trend = ค่าเฉลี่ยเคลื่อนที่ (รายวัน 7 วัน · รายสัปดาห์ 4 สัปดาห์) · ใช้ดูอย่างเดียว ไม่เข้าสูตร
  const fut = !DY.month;
  const fr = dyRate(it, r);
  if (fut) {
    for (const x of days) x.ma = (() => { let s = 0; for (let k = 0; k < 7; k++) s += map.get(dyAdd(x.d, -k)) || 0; return s / 7; })();
    for (let k = 1; k <= 15; k++) { const d2 = dyAdd(asof, k); days.push({ d: d2, q: null, fc: fr.rate(d2), fut: true, we: [0, 6].includes(dyDate(d2).getUTCDay()) }); }
    const curMon = dyMon(asof), horizon = dyAdd(asof, 61);
    weeks.forEach((w, i) => { const sl = weeks.slice(Math.max(0, i - 3), i + 1); w.ma = sl.reduce((a, z) => a + z.q, 0) / sl.length; });
    const cw = weeks.find(w => w.mon === curMon);
    if (cw) { let add = 0; for (let x = dyAdd(asof, 1); x <= dyAdd(curMon, 6); x = dyAdd(x, 1)) add += fr.rate(x); cw.fc = cw.q + add; cw.cur = true; }
    for (let m = dyAdd(curMon, 7); m <= horizon; m = dyAdd(m, 7)) { let f = 0; for (let x = m; x <= dyAdd(m, 6); x = dyAdd(x, 1)) f += fr.rate(x); weeks.push({ mon: m, a: m, b: dyAdd(m, 6), q: null, fc: f, fut: true, no: dyWkNo(m) }); }
  }
  // ---- ชิปตัวกรอง ----
  const mLbl = DY.month ? fmtYM(DY.month) : '';
  const wk = DY.week ? weeks.find(w => w.mon === DY.week) : null;
  const crumb = `<span class="small" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:4px 0 8px">
    <button type="button" class="btn btn-sm${!DY.month ? ' btn-primary' : ''}" data-dy="all">ทั้งหมด (26 สัปดาห์ล่าสุด · 31 วันล่าสุด)</button>
    ${DY.month ? `<span>›</span><button type="button" class="btn btn-sm${!DY.week ? ' btn-primary' : ''}" data-dy="month">${esc(mLbl)}</button>` : ''}
    ${wk ? `<span>›</span><button type="button" class="btn btn-sm btn-primary" data-dy="week">WK ${wk.no} (${dyShort(wk.mon)}–${dyShort(dyAdd(wk.mon, 6))})</button>` : ''}
    <span class="muted">ข้อมูลล่าสุด ${esc(fmtDate(asof))}</span></span>`;
  box.innerHTML = head + crumb + `
    ${fut ? `<div id="dyAcc" class="small" style="margin:0 0 8px;padding:6px 10px;border-radius:8px;background:var(--bg2,#f3f8fa)">🎯 กำลังคำนวณความแม่นของพยากรณ์…</div>` : ''}
    <div class="small muted">รายสัปดาห์ (จันทร์–อาทิตย์)${fut ? ` · ต่อ <b>Forecast 2 เดือน</b> (${esc(fr.src)})` : ''}${DY.month ? ` — ${esc(mLbl)} · สีอ่อน = สัปดาห์คาบเกี่ยวเดือน นับเฉพาะวันในเดือน` : ''}</div>
    <div id="dyLgW" class="small muted" style="margin:2px 0 4px"></div><div id="drWkSc" style="overflow-x:auto;overflow-y:hidden;padding-bottom:4px"><div id="drWkIn" style="position:relative;height:230px"><canvas id="drWk"></canvas></div></div>
    <div class="small muted" style="margin-top:8px">รายวัน — ${DY.week ? `WK ${wk.no}` : DY.month ? esc(mLbl) : `31 วันล่าสุด + <b>Forecast 15 วัน</b> (${esc(fr.src)})`} · แท่งสีอ่อน = เสาร์–อาทิตย์</div>
    <div id="dyLgD" class="small muted" style="margin:2px 0 4px"></div><div id="drDaySc" style="overflow-x:auto;overflow-y:hidden;padding-bottom:4px"><div id="drDayIn" style="position:relative;height:230px"><canvas id="drDay"></canvas></div></div>
    <div id="dyStats" class="small muted" style="margin-top:6px"></div>`;
  box.querySelectorAll('[data-dy]').forEach(b => b.onclick = () => {
    const k = b.dataset.dy;
    if (k === 'all') { DY.month = ''; DY.week = ''; drawChart(it, r); }
    else if (k === 'month') { DY.week = ''; renderDaily(it, r); }
    else renderDaily(it, r);
  });
  if (!window.Chart) return;
  S.charts.dw?.destroy(); S.charts.dd?.destroy();
  // กว้างตามจำนวนแท่ง: เห็นพร้อมกันสูงสุด WK 15 / วัน 30 แท่ง เกินนั้นเลื่อนซ้าย-ขวา (เปิดมาที่ปลายขวา = ข้อมูลล่าสุด)
  const DY_MAXW = 40, DY_MAXD = 50;   // 17 พ.ย. 2569: การ์ดเต็มความกว้างจอ → เห็นทั้ง 26 สัปดาห์ + 2 เดือนล่วงหน้า / 31 วัน + 15 วัน โดยไม่ต้องเลื่อน
  const dySize = (id, n, mx) => { const inn = $('#' + id + 'In'), sc = $('#' + id + 'Sc'); inn.style.width = n > mx ? (n / mx * 100) + '%' : '100%'; requestAnimationFrame(() => { sc.scrollLeft = sc.scrollWidth; }); };
  dySize('drWk', weeks.length, DY_MAXW); dySize('drDay', days.length, DY_MAXD);
  // ตัวเลขบนแท่ง (จำนวนเต็ม ไม่โชว์ 0) — plugin เล็กในไฟล์ ไม่พึ่ง chartjs-plugin-datalabels
  const dyLbl = { id: 'dyLbl', afterDatasetsDraw(ch) {
    const m = ch.getDatasetMeta(0), ds = ch.data.datasets[0], c = ch.ctx; c.save(); c.font = '600 10px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'bottom'; c.fillStyle = getComputedStyle(document.body).color || '#333';
    m.data.forEach((b, i) => { const v = ds.data[i]; if (!(v > 0)) return; c.fillText(Math.round(v).toLocaleString('en-US'), b.x, b.y - 2); }); c.restore(); } };
  const dyLg = (el, a, avgTxt, trTxt) => { el.innerHTML = `<span><i style="display:inline-block;width:10px;height:10px;background:#2eaeca;border-radius:2px"></i> ${a}</span>${avgTxt ? ` · <span><i style="display:inline-block;width:14px;border-top:2px dashed #f07b4f;vertical-align:middle"></i> ${avgTxt}</span>` : ''}${fut ? ` · <span><i style="display:inline-block;width:14px;border-top:2px solid #155f70;vertical-align:middle"></i> Trend (${trTxt})</span> · <span><i style="display:inline-block;width:14px;border-top:2px dashed #8e5cd9;vertical-align:middle"></i> Forecast (${esc(fr.src)})</span>` : ''}`; };
  const avgDay = r.avg > 0 ? r.avg / 30 : 0;
  dyLg($('#dyLgW'), 'ใช้ต่อสัปดาห์', avgDay > 0 ? `AVG/สัปดาห์ ${fmt(avgDay * 7, 1)}` : '', 'เฉลี่ย 4 สัปดาห์');
  dyLg($('#dyLgD'), 'ใช้ต่อวัน', avgDay > 0 ? `AVG/วัน ${fmt(avgDay, 2)} (รายเดือน ÷ 30)` : '', 'เฉลี่ย 7 วัน');
  const trW = fut ? [{ type: 'line', label: 'Trend (เฉลี่ย 4 สัปดาห์)', data: weeks.map(w => w.ma ?? null), borderColor: '#155f70', borderWidth: 2, pointRadius: 0, tension: .3, spanGaps: false },
    { type: 'line', label: `Forecast (${fr.src})`, data: weeks.map(w => w.fc ?? null), borderColor: '#8e5cd9', backgroundColor: 'rgba(142,92,217,.12)', fill: true, borderWidth: 2, borderDash: [5, 4], pointRadius: 2, tension: .2 }] : [];
  const trD = fut ? [{ type: 'line', label: 'Trend (เฉลี่ย 7 วัน)', data: days.map(x => x.ma ?? null), borderColor: '#155f70', borderWidth: 2, pointRadius: 0, tension: .3 },
    { type: 'line', label: `Forecast (${fr.src})`, data: days.map(x => x.fc ?? null), borderColor: '#8e5cd9', backgroundColor: 'rgba(142,92,217,.12)', fill: true, borderWidth: 2, borderDash: [5, 4], pointRadius: 2, tension: .2 }] : [];
  const tipTitle = x => dyDate(x).toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric', month: 'short', year: '2-digit', timeZone: 'UTC' });
  S.charts.dw = new Chart($('#drWk'), {
    type: 'bar',
    data: { labels: weeks.map(w => `${w.fut ? '◇' : ''}WK${w.no} ${dyShort(w.a)}`),
      datasets: [
        { type: 'bar', label: 'ใช้ต่อสัปดาห์', data: weeks.map(w => w.q), borderRadius: 3, borderSkipped: false,
          backgroundColor: weeks.map(w => w.mon === DY.week ? '#155f70' : w.part ? '#9fdbe9' : '#2eaeca'), borderColor: weeks.map(w => w.mon === DY.week ? '#f07b4f' : 'transparent'), borderWidth: 2 },
        ...(avgDay > 0 ? [{ type: 'line', label: `AVG/สัปดาห์ ${fmt(avgDay * 7, 1)}`, data: weeks.map(() => avgDay * 7), borderColor: '#f07b4f', borderWidth: 2, pointRadius: 0, borderDash: [6, 4] }] : []), ...trW] },
    plugins: [dyLbl],
    options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
      plugins: { legend: { display: false }, tooltip: { callbacks: { title: it2 => { const w = weeks[it2[0].dataIndex]; return `WK ${w.no} · ${dyShort(w.a)}–${dyShort(w.b)}${w.part ? ' (นับเฉพาะวันในเดือน)' : ''}`; } } } },
      scales: { x: { grid: { display: false }, ticks: { font: { size: 10 }, maxRotation: 60, autoSkip: false } }, y: { beginAtZero: true, grace: '12%', ticks: { precision: 0 } } },
      onClick: (ev, _e, ch) => { const els = ch.getElementsAtEventForMode(ev, 'index', { intersect: false }, true); if (!els.length) return; const w = weeks[els[0].index]; if (w.fut) return; DY.week = DY.week === w.mon ? '' : w.mon; renderDaily(it, r); },
      onHover: (ev, el) => { ev.native && (ev.native.target.style.cursor = el.length ? 'pointer' : 'default'); } } });
  S.charts.dd = new Chart($('#drDay'), {
    type: 'bar',
    data: { labels: days.map(x => (x.fut ? '◇' : '') + dyShort(x.d)),
      datasets: [
        { type: 'bar', label: 'ใช้ต่อวัน', data: days.map(x => x.q), borderRadius: 3, borderSkipped: false, backgroundColor: days.map(x => x.we ? '#9fdbe9' : '#2eaeca') },
        ...(avgDay > 0 ? [{ type: 'line', label: `AVG/วัน ${fmt(avgDay, 2)} (รายเดือน ÷ 30)`, data: days.map(() => avgDay), borderColor: '#f07b4f', borderWidth: 2, pointRadius: 0, borderDash: [6, 4] }] : []), ...trD] },
    plugins: [dyLbl],
    options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
      plugins: { legend: { display: false }, tooltip: { callbacks: { title: it2 => tipTitle(days[it2[0].dataIndex].d) } } },
      scales: { x: { grid: { display: false }, ticks: { font: { size: 10 }, maxRotation: 60, autoSkip: false } }, y: { beginAtZero: true, grace: '12%', ticks: { precision: 0 } } } } });
  // ---- สถิติ + ตรวจว่าตรงกับรายเดือน ----
  if (fut) dyAccFill(it, r, map, asof, fr);
  const actD = days.filter(x => !x.fut);
  const tot = actD.reduce((a, x) => a + x.q, 0), used = actD.filter(x => x.q > 0).length, peak = actD.reduce((a, x) => x.q > a.q ? x : a, { q: 0, d: '' });
  let chk = '';
  if (DY.month && !DY.week) {
    const ms = monthsOf(it.company || 'SLC').map(m => String(m).slice(0, 7)), ix = ms.indexOf(DY.month);
    if (ix >= 0) { const mq = +it.u[ix] || 0, diff = Math.abs(tot - mq); chk = ` · ${diff < 0.01 ? '✓ ตรงกับแท่งรายเดือน' : `⚠ รายเดือน ${fmt(mq, 1)} ต่างจากผลรวมรายวัน ${fmt(tot, 1)} (ข้อมูลคนละรอบส่ง? ส่งรายวันใหม่ด้วย RUN.bat)`}`; }
    else if (DY.month === curYM) chk = ' · เดือนปัจจุบัน (ยังไม่ปิด)';
  }
  $('#dyStats').innerHTML = `รวม <b>${fmt(tot, 1)}</b> ${esc(it.uom || '')} ใน ${fmt(actD.length)} วัน${fut ? ` · Forecast 15 วันข้างหน้า <b>${fmt(days.filter(x => x.fut).reduce((a, x) => a + x.fc, 0), 1)}</b> · 2 เดือนข้างหน้า <b>${fmt(fr.sum(dyAdd(asof, 1), dyAdd(asof, 61)), 1)}</b>` : ''} · มียอด ${fmt(used)} วัน${peak.q > 0 ? ` · วันสูงสุด ${esc(dyShort(peak.d))} = ${fmt(peak.q, 1)}` : ''}${chk}`;
}
function drawChart(it, r) {
  const ctx = $('#drChart'); if (!ctx || !window.Chart) return;
  S.charts.dr?.destroy();
  const ms = monthsOf(it.company || 'SLC');
  const labels = ms.map(fmtYM);   // เดือนของบริษัทนั้น (SLC/Lumie เก็บข้อมูลคนละช่วง)
  const winStart = Math.max(0, it.u.length - (mergeSettings(S.global, it.s).avgWindow || 12));
  // เดือนปัจจุบัน = เดือนถัดจากเดือนปิดล่าสุด
  const last = String(ms[ms.length - 1] || ''); let curYM = '';
  if (/^\d{4}-\d{2}/.test(last)) { let y = +last.slice(0, 4), m = +last.slice(5, 7) + 1; if (m > 12) { m = 1; y++; } curYM = `${y}-${String(m).padStart(2, '0')}`; }
  const key = (it.company || 'SLC') + '|' + it.code, mtd = MTD.get(key);
  const fcOk = curYM && it.fc_next != null && String(it.fc_month || '').slice(0, 7) === curYM;
  const mtdOk = curYM && mtd && String(mtd.month).slice(0, 7) === curYM;
  const mode = curMode();
  const showA = mode !== 'fc' && mtdOk, showF = mode !== 'actual' && fcOk;
  const sw = $('#drCurSw');
  if (sw) {
    sw.innerHTML = curYM ? ['actual:ใช้ไปแล้วถึงวันนี้', 'fc:Forecast เต็มเดือน', 'both:ทั้งคู่'].map(x => { const [k, l] = x.split(':'); return `<button type="button" class="btn btn-sm${mode === k ? ' btn-primary' : ''}" data-curm="${k}" style="padding:1px 8px">${l}</button>`; }).join(' ') : '';
    sw.querySelectorAll('[data-curm]').forEach(b => b.onclick = () => { try { localStorage.setItem('dp-cur-mode', b.dataset.curm); } catch { } drawChart(it, r); });
  }
  if (curYM && !MTD.has(key)) {          // ยังไม่เคยโหลด MTD ของ SKU นี้ → โหลดแล้ววาดใหม่ (ครั้งเดียว)
    MTD.set(key, null);
    api(`/api/items/${encodeURIComponent(it.company || 'SLC')}/${encodeURIComponent(it.whs)}/${encodeURIComponent(it.code)}/mtd?inv=${encodeURIComponent(it.inv_id || '')}`)
      .then(d => { MTD.set(key, d || false); if (S.drKey && S.drKey.endsWith('|' + it.code)) drawChart(it, r); }).catch(() => MTD.set(key, false));
  }
  const allLabels = curYM ? [...labels, fmtYM(curYM) + ' ◔'] : labels;
  const n = labels.length, pad = v => [...it.u.map(() => null), v];
  const ds = [
    { type: 'bar', label: 'ใช้จริง (เดือนที่ปิดแล้ว)', data: curYM ? [...it.u, null] : it.u, backgroundColor: [...it.u.map((_, i) => i >= winStart ? '#2eaeca' : '#c9ecf4'), '#2eaeca'], borderRadius: 4, borderSkipped: false, barPercentage: .65, grouped: false, order: 2 },
  ];
  if (showA) ds.push({ type: 'bar', label: `เดือนนี้ใช้ไปแล้ว ถึง ${fmtDate(mtd.asof)}`, data: pad(mtd.qty), backgroundColor: '#155f70', borderRadius: 4, borderSkipped: false, barPercentage: showF ? .3 : .65, grouped: false, order: 0 });
  if (showF) ds.push({ type: 'bar', label: `Forecast เต็มเดือน (${fmt(it.fc_next, 1)})`, data: pad(it.fc_next), backgroundColor: 'rgba(240,123,79,.55)', borderColor: '#f07b4f', borderWidth: 1.5, borderRadius: 4, borderSkipped: false, barPercentage: .65, grouped: false, order: 1 });
  // 📅 26 ต.ค. 2569: เดือนถัดไป (fc_next2) ต่อท้ายเมื่อดูแบบ Forecast/ทั้งคู่ — แท่งเส้นประ = ดูล่วงหน้า ไม่เข้าสูตร
  if (curYM && mode !== 'actual' && fc2Ok(it)) {
    let y = +curYM.slice(0, 4), m = +curYM.slice(5, 7) + 1; if (m > 12) { m = 1; y++; }
    const ym2 = `${y}-${String(m).padStart(2, '0')}`;
    if (String(it.fc_month2).slice(0, 7) === ym2) {
      allLabels.push(fmtYM(ym2) + ' ⟶');
      for (const d of ds) { d.data = [...d.data, null]; if (Array.isArray(d.backgroundColor)) d.backgroundColor = [...d.backgroundColor, '#2eaeca']; }
      ds.push({ type: 'bar', label: `Forecast ${fmtYM(ym2)} (${fmt(it.fc_next2, 1)})`, data: [...allLabels.slice(0, -1).map(() => null), it.fc_next2], backgroundColor: 'rgba(240,123,79,.22)', borderColor: '#f07b4f', borderWidth: 1.5, borderDash: [4, 3], borderRadius: 4, borderSkipped: false, barPercentage: .65, grouped: false, order: 1 });
    }
  }
  ds.push({ type: 'line', label: `AVG ${fmt(r.avg, 1)}`, data: allLabels.map(() => r.avg), borderColor: '#f07b4f', borderWidth: 2, pointRadius: 0, borderDash: [6, 4] });
  // 6 พ.ย. 2569: กดแท่งเดือน → กรองกราฟรายสัปดาห์/รายวันด้านล่าง (กดซ้ำ = ล้าง) · แท่งที่เลือกมีขอบเข้ม
  const dkey = (it.company || 'SLC') + '|' + it.whs + '|' + it.code;
  const selIdx = DY.key === dkey && DY.month ? (ms.findIndex(m => String(m).slice(0, 7) === DY.month) >= 0 ? ms.findIndex(m => String(m).slice(0, 7) === DY.month) : (DY.month === curYM ? n : -1)) : -1;
  if (selIdx >= 0) for (const d of ds) if (d.type === 'bar' && (d === ds[0] || String(d.label).startsWith('เดือนนี้ใช้ไปแล้ว'))) { d.borderColor = allLabels.map((_, i) => i === selIdx ? '#f07b4f' : 'transparent'); d.borderWidth = 3; }
  S.charts.dr = new Chart(ctx, {
    data: { labels: allLabels, datasets: ds },
    options: { onClick: (ev, _el, ch) => { const els = ch.getElementsAtEventForMode(ev, 'index', { intersect: false }, true); if (!els.length) return; const i = els[0].index; const ym = i < n ? String(ms[i]).slice(0, 7) : (i === n ? curYM : ''); if (ym) dySelect(it, r, DY.key === dkey && DY.month === ym ? '' : ym); },
      onHover: (ev, el) => { ev.native && (ev.native.target.style.cursor = el.length ? 'pointer' : 'default'); }, responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } } }, scales: { x: { grid: { display: false }, ticks: { color: '#898781', font: { size: 11 } } }, y: { beginAtZero: true, grid: { color: '#e4eef0' } } } },
  });
  renderDaily(it, r);
  const st = r.stats;
  const curNote = (curYM && (mtdOk || fcOk)) ? ` · <b>${esc(fmtYM(curYM))}</b>: ${mtdOk ? `เบิกแล้ว ${fmt(mtd.qty, 1)} (ถึง ${esc(fmtDate(mtd.asof))})` : ''}${mtdOk && fcOk ? ' · ' : ''}${fcOk ? `AI คาดเต็มเดือน ${fmt(it.fc_next, 1)}` : ''}${mtdOk && fcOk && it.fc_next > 0 ? ` (เบิกแล้ว ${fmt(mtd.qty / it.fc_next * 100, 0)}% ของคาด)` : ''}` : '';
  $('#drStats').innerHTML = `สูงสุด ${fmt(st.max)} · ต่ำสุด ${fmt(st.min)} · SD ${fmt(st.std, 1)} · เดือนที่ใช้ 0: ${st.zeroMonths} · เดือนล่าสุด ${fmt(st.last)} (${fmt(st.lastRatio, 2)}× ของ AVG) · แถบสีเข้ม = ช่วงที่ใช้คิด AVG${curNote}`;
}


/* ==========================================================================
   🏬 การเบิกรายสาขา  (21 ก.ย. 2569)
   --------------------------------------------------------------------------
   เจ้าของ: "ดึง Demand ของ Inventory ใน Odoo ได้ไหม อยากดูจากการเบิกของแต่ละสาขา"
   ที่มา: stock.move.line ที่ปลายทางเป็นลูกค้า (นิยามเดียวกับ "การใช้ต่อเดือน" ที่ผ่านการพิสูจน์แล้ว)
   group เพิ่มด้วย location ต้นทาง = สาขาที่ให้บริการ → บอทส่งมาเป็น items.branch_json ต่อ SKU
   ⚠️ Σ ทุกสาขา = usage ของ SKU เสมอ — ตัวเลขที่นี่กับ AVG/ROP มาจากก้อนเดียวกัน ไม่มีสูตรที่สอง
   ข้อมูลรายสาขาไม่ได้อยู่ใน /api/items (ก้อนใหญ่) → ดึงตอนเปิด drawer / เปิดหน้านี้เท่านั้น
   ========================================================================== */
const BR = { co: null, data: null, sort: 'value', dir: -1, pick: null, detail: null, loading: false };
/** ชื่อ location → รหัสสาขา + ประเภท เช่น "CLP-CNI/PRO" → {branch:'CLP', kind:'CNI'} */
const BR_KIND = { CNI: 'คลินิก', HCN: 'Hair', SRN: 'Wellness', LUM: 'Lumie', CLA: 'Claire', PHM: 'ห้องยา', WHS: 'คลัง', HOS: 'รพ.' };
function brParse(name) {
  const head = String(name || '').split('/')[0];
  const [b, k] = head.split('-');
  return { branch: b || head, kind: k || '', kindLbl: BR_KIND[k] || k || '' };
}
const brSum = a => (a || []).reduce((x, y) => x + (+y || 0), 0);
const brLastN = (a, n) => (a || []).slice(-n);
/** แนวโน้ม 3 เดือนล่าสุด เทียบ 3 เดือนก่อนหน้า (null = ข้อมูลไม่พอ) */
function brTrend(a) {
  if (!a || a.length < 6) return null;
  const last = brSum(brLastN(a, 3)), prev = brSum(a.slice(-6, -3));
  return prev > 0 ? last / prev - 1 : (last > 0 ? 1 : null);
}

/** การ์ดใน drawer ของ SKU */
async function renderBranchCard(it, coPath, whs, code) {
  const box = $('#drBranch'); if (!box) return;
  const head = `<h3>🏬 การเบิกรายสาขา <span class="small muted">(location ต้นทางของของที่ออกไปหาลูกค้า · จาก Odoo)</span></h3>`;
  let br = {}, stock = null;
  try { const d = await api(`/api/items/${coPath}/${whs}/${code}/branches`); br = d.branches || {}; stock = d.stock ?? null; } catch { br = {}; }
  if (!$('#drBranch')) return;
  renderHoardCard(it, S.drLastR, stock, br);
  renderHeadCard(it, S.drLastR, stock, br);
  const months = monthsOf(it.company || 'SLC');
  const rows = Object.entries(br).map(([n, a]) => ({ n, a, tot: brSum(a), l3: brSum(brLastN(a, 3)), last: +(a[a.length - 1] || 0), tr: brTrend(a) }))
    .filter(r => r.tot > 0).sort((a, b) => b.tot - a.tot);
  if (!rows.length) {
    box.innerHTML = head + `<p class="small muted" style="margin:6px 0 0">${it.hasBr === false || !it.hasBr
      ? 'ยังไม่มีข้อมูลรายสาขาของ SKU นี้ — ต้องเปิด RUN.bat (Auto_Approve_Odoo รุ่น 21 ก.ย. ขึ้นไป) ให้ส่งข้อมูลรอบใหม่ก่อน'
      : 'SKU นี้ไม่มีการเบิกจากสาขาไหนเลยในช่วงที่ดู'}</p>`;
    return;
  }
  const total = rows.reduce((x, r) => x + r.tot, 0);
  const usageTot = brSum(it.u);
  const mismatch = usageTot > 0 && Math.abs(total - usageTot) / usageTot > 0.02;
  const lbl = months.slice(-3).map(fmtYM);
  box.innerHTML = head + `
    <div class="small muted" style="margin:4px 0 6px">${fmt(rows.length)} สาขา · รวม ${fmt(total, 1)} ${esc(it.uom || '')} ใน ${fmt(months.length)} เดือน
      ${mismatch ? `<span class="bad">· ⚠ ไม่เท่ายอดใช้รวม ${fmt(usageTot, 1)} — ข้อมูลรายสาขาอาจเป็นคนละรอบกับยอดรวม (เปิด RUN.bat ส่งใหม่)</span>` : ''}</div>
    <div class="tbl-wrap"><table class="small"><thead><tr><th>สาขา</th><th class="num">${esc(lbl[0] || '')}</th><th class="num">${esc(lbl[1] || '')}</th><th class="num">${esc(lbl[2] || '')}</th>
      <th class="num" title="รวมทุกเดือนที่มีข้อมูล">รวม</th><th class="num">สัดส่วน</th><th class="num" title="3 เดือนล่าสุด เทียบ 3 เดือนก่อนหน้า">แนวโน้ม</th></tr></thead><tbody>
      ${rows.map((r, i) => { const p = brParse(r.n); const l3 = brLastN(r.a, 3); while (l3.length < 3) l3.unshift(null);
        return `<tr class="${i >= DR_TOP ? 'more-row hidden' : ''}"><td><b>${esc(brFull(p.branch))}</b> <span class="muted">${esc(p.kindLbl)}</span><div class="muted" style="font-size:11px"><code>${esc(r.n)}</code></div></td>
          <td class="num">${fmt(l3[0], 1)}</td><td class="num">${fmt(l3[1], 1)}</td><td class="num">${fmt(l3[2], 1)}</td>
          <td class="num"><b>${fmt(r.tot, 1)}</b></td><td class="num">${fmt(r.tot / total * 100)}%</td>
          <td class="num ${r.tr === null ? 'muted' : r.tr > 0.2 ? 'bad' : ''}">${r.tr === null ? '–' : (r.tr > 0 ? '+' : '') + fmt(r.tr * 100) + '%'}</td></tr>`; }).join('')}
    </tbody></table></div>
    ${moreBtn(rows.length, 'สาขา')}
    <p class="small muted" style="margin:6px 0 0">สาขาที่กินสัดส่วนมากและแนวโน้มขึ้นแรง = จุดที่ควรเผื่อสต็อกไว้ที่สาขานั้น (ของอยู่คลังกลางแต่ต้องไปให้ถึงสาขาทัน)</p>`;
  bindMoreRows(box);
}

/* ==========================================================================
   ⚖️ สาขาตุน · คลังขาด (5 ต.ค. 2569)
   เจ้าของ: "สาขาเอาของไปตุน ของในคลังไม่มี ทำให้ต้องสั่งของเข้ามาติดคลัง เสียตัง"
   ตัดสินใน calc.js evaluate() → r.hoard (ตัวเดียวทั้งเว็บ) · ที่นี่แค่แสดงผล + แตกรายสาขาจาก brstock_json
   ไม่เปลี่ยนสี/status/แนะนำสั่ง (เจ้าของเลือก "ป้ายแยก + แนะนำโอน")
   ========================================================================== */
const HD = { co: null, data: {}, loading: {}, sort: 'excessValue', dir: -1, q: '', po: false };
const HD_BR = { sort: 'v', dir: -1, pick: null, full: false, hide: (() => { try { return localStorage.getItem('dp-hdbr-hide') === '1'; } catch { return false; } })() };   // full = ดูถึง 30 สาขา · hide = หุบการ์ด (จำไว้ในเครื่อง)  // branch hoard sorting + filter by branch
const hoardKeepM = () => num0(S.global.hoardMonths ?? 2);
/** สต็อก/การเบิกรายสาขาทั้งบริษัท (โหลดครั้งเดียวต่อบริษัท ต่อการโหลดข้อมูล) */
async function loadBrStock(co) {
  if (HD.data[co]) return HD.data[co];
  if (!HD.loading[co]) HD.loading[co] = api(`/api/brstock?company=${encodeURIComponent(co)}`).then(d => (HD.data[co] = d)).finally(() => { delete HD.loading[co]; });
  return HD.loading[co];
}
/** แตกรายสาขา: stock {loc: qty} + เบิกเฉลี่ย {loc: /เดือน} → แถวเรียงตามของเกินมากสุด
 *  เกินต่อสาขา = มีของ − เบิก/เดือนของสาขานั้น × hoardMonths (สาขาที่ไม่เบิกเลย = ของทั้งหมดเกิน) */
/** ปุ่ม "แสดงทั้งหมด" ของการ์ดใน drawer — แถวที่เกิน Top N ใส่ class `more-row hidden` (ใช้ class ไม่ใช่ attribute) */
const DR_TOP = 5;
const moreBtn = (n, unit) => n > DR_TOP ? `<div class="dr-more-wrap"><button type="button" class="btn btn-sm btn-ghost dr-more" data-n="${n}" data-u="${esc(unit)}">▾ แสดงทั้งหมด (${fmt(n)} ${esc(unit)})</button></div>` : '';
function bindMoreRows(box) {
  $$('.dr-more', box).forEach(b => b.onclick = () => {
    const rows = $$('tr.more-row', b.closest('.card')); if (!rows.length) return;
    const hide = !rows[0].classList.contains('hidden');
    rows.forEach(r => r.classList.toggle('hidden', hide));
    b.textContent = hide ? `▾ แสดงทั้งหมด (${fmt(b.dataset.n)} ${b.dataset.u})` : `▴ ย่อเหลือ Top ${DR_TOP}`;
  });
}
/** 🔍 ขยายรูปสินค้า (กดรูปใน drawer) — กดที่ไหนก็ได้/Esc เพื่อปิด · Esc ปิดแค่รูป ไม่ปิด drawer */
function openLightbox(src) {
  if (!src) return;
  const ov = document.createElement('div'); ov.className = 'lightbox';
  ov.innerHTML = `<img src="${esc(src)}" alt=""><button type="button" class="lb-x" aria-label="ปิด">✕</button>`;
  const off = () => { document.removeEventListener('keydown', onKey, true); ov.remove(); };
  const onKey = e => { if (e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); off(); } };
  ov.onclick = off; document.addEventListener('keydown', onKey, true);
  document.body.appendChild(ov);
}
function hoardBranches(stock, use, cost) {
  const keep = hoardKeepM();
  return Object.entries(stock || {}).map(([loc, q]) => {
    q = +q || 0; const u = +((use || {})[loc] || 0);
    const months = u > 0 ? q / u : null;
    const ex = Math.max(0, Math.floor(q - u * keep));
    return { loc, p: brParse(loc), q, u, months, ex, exV: ex * (+cost || 0) };
  }).filter(b => b.q > 0).sort((a, b) => b.ex - a.ex || b.q - a.q);
}
/** แบ่งการเบิกจาก branch_json (12 เดือน) → เฉลี่ย 3 เดือนล่าสุดต่อ location (แบบเดียวกับ /api/brstock) */
const brUse3 = br => Object.fromEntries(Object.entries(br || {}).map(([loc, a]) => { const l = (a || []).slice(-3); return [loc, l.length ? brSum(l) / l.length : 0]; }).filter(([, v]) => v > 0));
/** กล่องใต้สถานะใน drawer */
function hoardCallout(it, r) {
  const h = r.hoard; if (!h) return '';
  const uom = esc(it.uom || '');
  return `<div class="callout hoard" style="margin-top:8px">⚖️ <b>สาขาตุน · คลังขาด</b> — 🏭 คลังหลักมี ${fmt(r.sohMain)} ใช้ได้ <b>${fmt(h.mainDays)} วัน</b> (ไม่ถึง LT ${fmt(r.lt)} วัน) แต่ 🏬 สาขาถือไว้ ${fmt(r.sohBranch)} = พอใช้ <b>${fmt(h.branchDays)} วัน</b>
    <br>เกินกว่าที่สาขาควรมี (${fmt(h.keepDays / 30)} เดือน) <b>${fmt(h.excess)} ${uom}</b> ≈ <b>${fmtBaht(h.excessValue)}</b>
    · 👉 <b>ดึงคืน/โอนเข้าคลัง ${fmt(h.move)} ${uom}</b>${h.move ? ` (${fmtBaht(h.moveValue)})` : ''} ก่อนเปิด PR
    ${h.poDup ? `<br>⚠ มี PO ค้าง ${fmt(r.po)} — ในนั้น <b>${fmt(h.poDup)}</b> (${fmtBaht(h.poDupValue)}) ซ้อนกับของเกินที่สาขา ตรวจว่ายังต้องรับจริงไหม` : ''}
    ${h.buyDup ? `<br>⚠ จำนวนแนะนำสั่ง ${fmt(r.suggestQty)} — <b>${fmt(h.buyDup)}</b> (${fmtBaht(h.buyDupValue)}) โอนจากสาขาแทนได้` : ''}
    <div class="small muted" style="margin-top:4px">สี/Status/แนะนำสั่งยังคิดตามสูตรเดิม · ป้ายนี้บอกว่าควรโอนก่อนซื้อ · สาขาไหนถือของ ดูการ์ด "⚖️ ของอยู่ที่สาขาไหน" ด้านล่าง · ปรับเกณฑ์ได้ที่ ตั้งค่า → สาขาถือของเกิน (เดือน)</div></div>`;
}
/** การ์ด "⚖️ ของอยู่ที่สาขาไหน" ใน drawer */
function renderHoardCard(it, r, stock, br) {
  const box = $('#drHoard'); if (!box) return;
  const h = r?.hoard;
  const head = `<h3>⚖️ ของอยู่ที่สาขาไหน ${h ? '<span class="tag tag-warn">สาขาตุน · คลังขาด</span>' : ''} <span class="small muted">(Available ต่อ location จาก Odoo)</span></h3>`;
  if (!stock) {
    box.innerHTML = head + `<p class="small muted" style="margin:6px 0 0">${r?.sohBranch > 0 ? `สาขารวมมี ${fmt(r.sohBranch)} ${esc(it.uom || '')} แต่ยังไม่รู้ว่าอยู่สาขาไหน — ` : ''}ข้อมูลสต็อกรายสาขาเริ่มเก็บ 5 ต.ค. 2569 · ต้องเปิด <b>RUN.bat</b> (Auto_Approve_Odoo รุ่นใหม่) ให้ส่งข้อมูลรอบใหม่ 1 ครั้ง</p>`;
    return;
  }
  const rows = hoardBranches(stock, brUse3(br), it.cost);
  if (!rows.length) { box.innerHTML = head + '<p class="small muted" style="margin:6px 0 0">ไม่มีของค้างที่สาขาไหนเลย — ของทั้งหมดอยู่คลังหลัก</p>'; return; }
  const keep = hoardKeepM(); const uom = esc(it.uom || '');
  const tot = rows.reduce((a, b) => a + b.q, 0), totEx = rows.reduce((a, b) => a + b.ex, 0);
  box.innerHTML = head + `
    <div class="small muted" style="margin:4px 0 6px">${fmt(rows.length)} location · รวม ${fmt(tot)} ${uom} · เกิน ${fmt(keep)} เดือนของการเบิกของสาขานั้นเอง รวม <b>${fmt(totEx)}</b> ${uom} (${fmtBaht(totEx * (+it.cost || 0))})</div>
    <div class="tbl-wrap"><table class="small"><thead><tr><th>สาขา</th><th class="num">มีของ</th><th class="num" title="เฉลี่ย 3 เดือนล่าสุดของ location นี้">เบิก/เดือน</th><th class="num">พอใช้</th><th class="num" title="มีของ − เบิก/เดือน × ${fmt(keep)} เดือน">ดึงคืนได้</th><th class="num">มูลค่า</th></tr></thead><tbody>
      ${rows.map((b, i) => `<tr class="${i >= DR_TOP ? 'more-row hidden' : ''}"><td><b>${esc(brFull(b.p.branch))}</b> <span class="muted">${esc(b.p.kindLbl)}</span><div class="muted" style="font-size:11px"><code>${esc(b.loc)}</code></div></td>
        <td class="num">${fmt(b.q)}</td><td class="num">${b.u ? fmt(b.u, 1) : '<span class="muted">ไม่เบิก</span>'}</td>
        <td class="num ${b.months === null || b.months > keep ? 'bad' : ''}">${b.months === null ? '∞' : fmt(b.months, 1) + ' ด.'}</td>
        <td class="num">${b.ex ? `<b>${fmt(b.ex)}</b>` : '–'}</td><td class="num">${b.exV ? fmtBaht(b.exV) : '–'}</td></tr>`).join('')}
    </tbody></table></div>
    ${moreBtn(rows.length, 'location')}
    <p class="small muted" style="margin:6px 0 0">"ดึงคืนได้" คิดจากการเบิกของ<b>สาขานั้นเอง</b> (ตัวเลขรวมจึงอาจไม่เท่ากับ "เกิน" ในกล่องด้านบน ซึ่งคิดจากการใช้ของทั้ง SKU) · สาขาที่มีของแต่ไม่เบิกเลย = ดึงคืนได้ทั้งหมด</p>`;
  bindMoreRows(box);
}
// ============================================================
//  🔧 หัว · เครื่อง (6 ต.ค. 2569) — ของที่ซื้อเป็น "หัว" แต่ใช้/วางแผนเป็น "Shot" (MPT, Ulthera, Volnewmer …)
// ============================================================
// เจ้าของ: "เวลาสั่งซื้อเราจะสั่งเป็นหัว แต่ละหัวมีการใช้งานเป็น Shot … แต่ละสาขามีเลข usage เป็น shot จริง แต่หัวไม่พอ"
//          "เครื่อง MPT ทีม Operation บอกจะให้ Stock ทุกสาขา 27 สาขา แต่เครื่องจริงมีแค่ 20 เครื่อง ก็ไม่มีประโยชน์ที่จะซื้อ 27 หัว"
//          "ดูว่าแต่ละสาขาที่มีเครื่องมันเหลือเท่าไร เช่น MPT … สาขา xxx เหลือ 600 Shot แปลว่ารีบสั่งเลย"
// กติกา (เจ้าของเลือก 6 ต.ค.): จับคู่เครื่อง↔หัวด้วยตารางตั้งค่า (S.global.headRules) · เป้า 1 ใช้อยู่ + 1 สำรอง ต่อเครื่องต่อ SKU (per = 2)
//   · Shot/หัว อ่านจากชื่อสินค้า "Volume: 20080 SH" (= packOf ตัวเดียวกับทั้งเว็บ · ทีมใส่ทับต่อ SKU ได้ที่ช่องขนาดบรรจุ)
//   · เครื่อง = asset ที่ Running ใน Odoo (บอท asset_sync.py) · สาขา = รหัสใน [ ] ของ analytic = prefix ของ location
// ผลต่อ "แนะนำสั่ง": ปัดเป็นหัวเต็ม และ**ไม่เกินเพดาน** = เครื่อง × หัวต่อเครื่อง + สำรองคลัง − (ของทุกที่ + PO ค้าง) — ไม่เปลี่ยนสี/Status
//   ยังไม่มีข้อมูลเครื่อง (บอทรุ่นเก่า) = ไม่คุม · ปิดได้ที่หน้า 🔧 หัว · เครื่อง (S.global.headCap = false)
const HDR = { co: null, exp: '', ok: false, pick: [], show: '', br: '', sort: '', dir: -1 };   // br = กรองสาขา · sort '' = ลำดับเดิม (เร่งด่วนก่อน)
const lcs = v => String(v || '').toLowerCase();
// กฎที่บันทึกไว้ก่อน 7 ต.ค. (headRulesV < 2) ยังไม่มี shots / Ulthera / Volnewmer → เติมจากค่าตั้งต้นให้ (ยังไม่บันทึกจนกด 💾)
//   จำผลไว้ต่อ object S.global เพื่อให้ rule ตัวเดิม (เทียบ ===) ทั้งรอบ
let _hrMemo = { g: null, list: [] };
function allHeadRules() {
  const g = S.global || {};
  if (_hrMemo.g === g) return _hrMemo.list;
  let list = (Array.isArray(g.headRules) ? g.headRules : DEFAULT_SETTINGS.headRules).map(r => ({ ...r }));
  if ((+g.headRulesV || 0) < 2) {
    for (const d of DEFAULT_SETTINGS.headRules) {
      const ex = list.find(r => lcs(r.head).trim() === lcs(d.head).trim() && (r.co || '') === (d.co || ''));
      if (!ex) list.push({ ...d });
      else if (!(+ex.shots > 0)) ex.shots = d.shots;
    }
  }
  // V3 (8 ต.ค.): เจ้าของแก้ MPT จาก 20,800 (พิมพ์ผิด) เป็น 20,080 — กฎที่บันทึก 20,800 ไว้ก่อนหน้า แก้ให้เอง
  if ((+g.headRulesV || 0) < 3) for (const r of list) if (lcs(r.head).includes('mpt') && +r.shots === 20800) r.shots = 20080;
  // V4 (14 ต.ค.): เจ้าของระบุจำนวนเครื่อง MPT จริง (Odoo นับไม่ตรง ยังหาสาเหตุอยู่) → SLC 21 · Lumie 5 ใส่ในช่อง fix ต่อบริษัท
  //   กฎ MPT ที่ยังไม่มี fix: ไม่ระบุบริษัท → แยกเป็น SLC + Lumie · ระบุบริษัทแล้ว → ใส่ fix ให้ · มีกฎบริษัทเดียว → เติมอีกบริษัทให้ (ลบ/แก้ได้ที่หน้า 🔧)
  if ((+g.headRulesV || 0) < 4) {
    const FIX = { SLC: 21, Lumie: 5 }, out = [];
    for (const r of list) {
      if (lcs(r.head).includes('mpt') && !(+r.fix > 0)) {
        if (!r.co) { for (const k of Object.keys(FIX)) out.push({ ...r, co: k, fix: FIX[k] }); continue; }
        if (FIX[r.co]) { out.push({ ...r, fix: FIX[r.co] }); continue; }
      }
      out.push(r);
    }
    const mpt = out.filter(r => lcs(r.head).includes('mpt'));
    for (const k of Object.keys(FIX)) if (mpt.length && !mpt.some(r => r.co === k)) out.push({ ...mpt[0], co: k, fix: FIX[k] });
    list = out;
  }
  _hrMemo = { g, list };
  return list;
}
const headRules = () => allHeadRules().filter(r => r && String(r.head || '').trim() && String(r.machine || '').trim());
function headRuleOf(it) {
  if (lcs(it.uom).trim() !== 'shot') return null;   // หัว = สินค้าที่นับเป็น Shot เท่านั้น (กัน Coupling gel / Return Pad ที่ชื่อมี VOLNEWMER)
  const co = it.company || 'SLC', n = lcs(it.name);
  return headRules().find(r => (!r.co || r.co === co) && n.includes(lcs(r.head).trim())) || null;
}
function machinesOf(rule, co) {
  return (S.assets || []).filter(a => (a.company || 'SLC') === co && lcs(a.name).includes(lcs(rule.machine).trim())
    && (!String(rule.profile || '').trim() || lcs(a.profile).includes(lcs(rule.profile).trim())));
}
function shotsPerHead(it) { const p = packOf(it); return p && p.qty > 1 ? p.qty : null; }
function applyHeadCap(it, r) {
  r.head = null;
  const rule = headRuleOf(it); if (!rule) return r;
  const co = it.company || 'SLC', ms = machinesOf(rule, co), spH = shotsPerHead(it);
  const per = Math.max(0, +rule.per || 0), spare = Math.max(0, +rule.spare || 0);
  const fixed = +rule.fix > 0, nMach = fixed ? Math.round(+rule.fix) : ms.length;   // fix = จำนวนเครื่องที่เจ้าของกำหนด (ทับจำนวนที่พบใน Odoo)
  const byBr = {}; for (const a of ms) { const b = String(a.branch || '').toUpperCase() || '?'; byBr[b] = (byBr[b] || 0) + 1; }
  const hold = r.sohAll + r.po;
  const h = { rule, spH, machines: nMach, found: ms.length, fixed, byBr, branches: Object.keys(byBr).filter(b => b !== '?').length, per, spare,
    capHeads: nMach * per + spare, holdHeads: spH ? hold / spH : null, wantHeads: null, buyHeads: null, from: null, capped: false,
    active: !!(spH && nMach && S.global?.headCap !== false) };
  if (h.active && r.suggestQty > 0) {
    const want = Math.ceil(r.suggestQty / spH - 1e-9);
    const room = Math.max(0, Math.floor((h.capHeads * spH - hold) / spH + 1e-9));
    const buy = Math.min(want, room);
    h.from = r.suggestQty; h.wantHeads = want; h.buyHeads = buy; h.capped = buy < want;
    r.suggestQty = buy * spH; r.suggestValue = Math.round(r.suggestQty * (+it.cost || 0));
  }
  r.head = h; return r;
}
const headTxt = (q, spH) => !spH ? fmt(q) : (() => { const f = Math.floor(q / spH + 1e-9), rem = Math.round(q - f * spH); return `${fmt(f)} หัว${rem > 0 ? ` + ${fmt(rem)}` : ''}`; })();
const HEAD_ST = {
  none: { t: '🔴 มีเครื่อง ไม่มีหัว', c: 'bad', o: 0 },
  urgent: { t: '🔴 ด่วน — เหลือไม่ถึง LT', c: 'bad', o: 1 },
  soon: { t: '🟠 เตรียมสั่ง/โอน', c: 'warn', o: 2 },
  nomachine: { t: '⚪ ไม่มีเครื่อง — ดึงคืน', c: '', o: 3 },
  usenomachine: { t: '❔ มีการเบิกแต่ไม่พบเครื่อง', c: '', o: 4 },
  ok: { t: '🟢 พอ', c: '', o: 5 },
};
/** แตกรายสาขา: เครื่อง (asset) + ของที่สาขา (branch_stock) + เบิก/เดือน (3 เดือนล่าสุด) → สถานะต่อสาขา
 *  ด่วน = มีเครื่อง และของที่สาขาใช้ได้ไม่ถึง LT ของ SKU (ไม่มีประวัติเบิก → เหลือ < 10% ของ 1 หัว) */
function headBranchRows(it, r, stock, use3) {
  const h = r?.head; if (!h) return [];
  const map = {}; const get = b => map[b] || (map[b] = { b, m: 0, q: 0, u: 0 });
  for (const [b, n] of Object.entries(h.byBr)) if (b !== '?') get(b).m = n;
  for (const [loc, q] of Object.entries(stock || {})) get(brParse(loc).branch.toUpperCase()).q += +q || 0;
  for (const [loc, u] of Object.entries(use3 || {})) { const b = brParse(loc).branch.toUpperCase(); if (b === 'EKW' || b === 'TLH') continue; get(b).u += +u || 0; }
  const lt = Math.max(1, r.lt || 0), spH = h.spH;
  return Object.values(map).filter(o => o.m || o.q > 0 || o.u > 0).map(o => {
    const days = o.u > 0 ? o.q / (o.u / 30) : null;
    let st = 'ok';
    if (o.m && o.q <= 0 && o.u > 0) st = 'none';     // มีเครื่อง + สาขานี้ใช้ SKU นี้ แต่ไม่มีของ (ไม่ใช้ Depth นี้เลย = ไม่ต้องเตือน)
    else if (o.m && days !== null && days < lt) st = 'urgent';
    else if (o.m && days === null && spH && o.q > 0 && o.q < spH * 0.1) st = 'urgent';   // ไม่มีประวัติเบิก แต่หัวที่เหลือใกล้หมด
    else if (o.m && days !== null && days < lt + 30) st = 'soon';
    else if (!o.m && o.q > 0) st = 'nomachine';
    else if (!o.m && o.u > 0) st = 'usenomachine';
    return { ...o, days, st };
  }).sort((a, b) => HEAD_ST[a.st].o - HEAD_ST[b.st].o || (a.days ?? 1e9) - (b.days ?? 1e9) || b.m - a.m);
}
/** กล่องใต้สถานะใน drawer */
function headCallout(it, r) {
  const h = r.head; if (!h) return '';
  if (!h.machines) return `<div class="callout warn" style="margin-top:8px">🔧 <b>หัว · เครื่อง</b> (${esc(h.rule.machine)}) — ยังไม่พบเครื่องที่ Running ใน Odoo ${S.assets?.length ? 'ที่ตรงกับคำค้นในตาราง 🔧 หัว · เครื่อง' : '(บอทยังไม่ได้ส่งรายการเครื่อง — กด 🔄 ส่งทั้งหมดขึ้น dp อีกครั้ง ด้วยบอทรุ่นใหม่)'} · ยังไม่คุมจำนวนหัว</div>`;
  if (!h.spH) return `<div class="callout warn" style="margin-top:8px">🔧 <b>หัว · เครื่อง</b> — มีเครื่อง ${fmt(h.machines)} เครื่อง แต่ยังไม่รู้ว่า 1 หัวกี่ Shot (ชื่อสินค้าไม่มี "Volume: … SH") — ใส่ที่ช่อง "ขนาดบรรจุ" ของ SKU นี้</div>`;
  return `<div class="callout ${h.capped ? 'warn' : ''}" style="margin-top:8px">🔧 <b>หัว · เครื่อง</b> — 1 หัว = ${fmt(h.spH)} ${esc(it.uom || 'Shot')} · เครื่อง Running <b>${fmt(h.machines)}</b> เครื่อง${h.fixed ? ` <span class="tag tag-warn" title="เจ้าของกำหนดจำนวนเครื่องเอง (ทับจำนวนที่พบใน Odoo Assets) — แก้ที่หน้า 🔧 หัว · เครื่อง ช่อง 'เครื่อง (กำหนดเอง)'">กำหนดเอง · Odoo พบ ${fmt(h.found)}</span>` : ` ใน ${fmt(h.branches)} สาขา`}
    · เพดาน ${fmt(h.machines)} × ${fmt(h.per)}${h.spare ? ` + สำรองคลัง ${fmt(h.spare)}` : ''} = <b>${fmt(h.capHeads)} หัว</b> · มีอยู่ (ทุกที่ + PO) ≈ <b>${fmt(h.holdHeads, 1)} หัว</b>
    ${h.from !== null ? `<br>แนะนำสั่ง: สูตรเดิม ${fmt(h.from)} ≈ ${fmt(h.wantHeads)} หัว → <b>${fmt(h.buyHeads)} หัว</b> (${fmt(h.buyHeads * h.spH)})${h.capped ? ' — <b>ตัดลงเพราะเกินจำนวนเครื่อง</b>' : ''}` : ''}
    ${!h.active ? '<br><span class="small muted">ปิดการคุมจำนวนหัวอยู่ (หน้า 🔧 หัว · เครื่อง)</span>' : ''}</div>`;
}
/** การ์ด "🔧 เครื่อง & หัว รายสาขา" ใน drawer */
function renderHeadCard(it, r, stock, br) {
  const box = $('#drHead'); if (!box) return;
  const h = r?.head; if (!h) { box.remove(); return; }
  const head = `<h3>🔧 เครื่อง & หัว รายสาขา <span class="small muted">(เครื่อง Running จาก Odoo Assets · ของที่สาขา · เบิกเฉลี่ย 3 เดือน)</span></h3>`;
  const rows = headBranchRows(it, r, stock, brUse3(br));
  if (!rows.length) { box.innerHTML = head + `<p class="small muted" style="margin:6px 0 0">${stock ? 'ยังไม่มีเครื่อง/ของ/การเบิกที่สาขาไหนเลย' : 'ยังไม่มีสต็อกรายสาขา — กด 🔄 ส่งทั้งหมดขึ้น dp อีกครั้ง'}</p>`; return; }
  const uom = esc(it.uom || 'Shot');
  const n = k => rows.filter(x => x.st === k).length;
  box.innerHTML = head + `
    <div class="small muted" style="margin:4px 0 6px">${n('none') + n('urgent') ? `<b class="bad">ด่วน ${fmt(n('none') + n('urgent'))} สาขา</b> · ` : ''}${n('soon') ? `เตรียม ${fmt(n('soon'))} · ` : ''}${n('nomachine') ? `ไม่มีเครื่องแต่มีหัว ${fmt(n('nomachine'))} · ` : ''}LT ${fmt(r.lt)} วัน${h.spH ? ` · 1 หัว = ${fmt(h.spH)} ${uom}` : ''}</div>
    <div class="tbl-wrap"><table class="small"><thead><tr><th>สาขา</th><th class="num">เครื่อง</th><th class="num">มีของ (${uom})</th><th class="num">เบิก/เดือน</th><th class="num">พอใช้</th><th>สถานะ</th></tr></thead><tbody>
    ${rows.map((o, i) => `<tr class="${i >= DR_TOP ? 'more-row hidden' : ''}"><td><b>${esc(brFull(o.b))}</b></td><td class="num">${o.m ? fmt(o.m) : '<span class="muted">–</span>'}</td>
      <td class="num">${fmt(o.q)}${h.spH && o.q > 0 ? `<div class="muted" style="font-size:11px">${headTxt(o.q, h.spH)}</div>` : ''}</td>
      <td class="num">${o.u ? fmt(o.u, 0) : '<span class="muted">–</span>'}</td><td class="num">${o.days === null ? '–' : fmt(o.days) + ' วัน'}</td>
      <td class="${HEAD_ST[o.st].c}">${HEAD_ST[o.st].t}</td></tr>`).join('')}
    </tbody></table></div>${moreBtn(rows.length, 'สาขา')}
    <p class="small muted" style="margin:6px 0 0">"มีของ" = Available ที่ location ของสาขา (ไม่รวมคลัง EKW) · ${h.spH ? '"N หัว + M" = หัวเต็ม + Shot ที่เหลือในหัวที่เปิดใช้ (ประมาณจากยอดรวม — Odoo ไม่ได้แยก Shot ต่อหัว) · ' : ''}ด่วน = มีเครื่องแต่ของที่สาขาใช้ได้ไม่ถึง LT</p>`;
  bindMoreRows(box);
}
/* ==========================================================================
   🗂️ สถานะ + ความเห็นรายแถว (6 ต.ค. 2569)
   เจ้าของ: "แก้ไข Update สถานะได้ พร้อม Comment กด save ได้ — บันทึกด้วยว่าใคร comment เป็น log"
   ใช้ 3 หน้า: 🔧 หัว·เครื่อง (สาขาที่ต้องจัดการ) · ⏳ วันหมดอายุ · 🏷️ ระบายของใกล้หมดอายุ
   เก็บที่ตาราง row_actions (server: PUT /api/row-actions) + activity_log (ROW_ACTION: ค่าเดิม→ใหม่ · ผู้ใส่ · ทีมที่ login · เวลา)
   ไม่แตะการคำนวณ/สี/แนะนำสั่ง — เป็นแค่บันทึกของทีมว่าแถวนี้ "รออะไรอยู่"
   ========================================================================== */
const RA_ST = { head: ['ไม่ใช้แล้ว', 'รอโอน/ดึงคืน', 'มี PO แล้ว', 'อื่นๆ'], expiry: ['รอทำลาย', 'รอส่งคืน', 'อื่นๆ'], clear: ['รอทำลาย', 'รอส่งคืน', 'อื่นๆ'] };   // ต้องตรงกับ RA_SCOPES ใน src/index.js
const RA = { c: {}, t: {}, loading: {} };
const raK = (co, key) => co + '\u0001' + key;
const raFresh = scope => !!RA.c[scope] && Date.now() - RA.t[scope] < 60000;
const raGet = (scope, co, key) => RA.c[scope]?.get(raK(co, key)) || null;
function raLoad(scope) {
  if (!RA.loading[scope]) RA.loading[scope] = api(`/api/row-actions?scope=${scope}`).then(d => {
    const m = new Map(); for (const r of d.rows || []) m.set(raK(r.company, r.key), r); RA.c[scope] = m;
  }).catch(() => { RA.c[scope] = RA.c[scope] || new Map(); }).finally(() => { RA.t[scope] = Date.now(); delete RA.loading[scope]; });
  return RA.loading[scope];
}
const raDT = ts => { try { return new Date(ts).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch { return ts || ''; } };
const raAuthor = () => { try { return localStorage.getItem('dp-note-author') || ''; } catch { return ''; } };
/** ช่องเลือกชื่อผู้ใส่ความเห็น (ใช้ร่วมกันทั้งหน้า · จำชื่อล่าสุดไว้ในเครื่อง) */
const raAuthorSel = () => isPlanner() ? `<label class="small">✍️ ผู้ใส่ความเห็น <select class="ra-author"><option value="">— เลือกชื่อ —</option>${noteAuthors().map(a => `<option>${esc(a)}</option>`).join('')}</select></label>` : '';
/** ตัวกรอง "ทีมระบุ" — '' = ทั้งหมด · '_none' = ยังไม่ระบุ · อื่นๆ = ตรงสถานะนั้น */
const raFilterSel = (id, scope, cur) => `<select id="${id}" title="กรองตามสถานะที่ทีมระบุไว้"><option value="">ทีมระบุ: ทั้งหมด</option><option value="_none"${cur === '_none' ? ' selected' : ''}>ยังไม่ระบุ</option>${RA_ST[scope].map(k => `<option${cur === k ? ' selected' : ''}>${esc(k)}</option>`).join('')}</select>`;
const raMatch = (scope, co, key, f) => { if (!f) return true; const r = raGet(scope, co, key); return f === '_none' ? !r?.status : r?.status === f; };
function raCell(scope, co, key, label) {
  if (!RA.c[scope]) return `<td class="ra-cell small muted">กำลังโหลด…</td>`;
  const r = raGet(scope, co, key);
  const by = `<div class="ra-by small muted">${r ? `${esc(r.author || r.team || '')} · ${esc(raDT(r.updated_at))}` : ''}</div>`;
  if (!isPlanner()) return `<td class="ra-cell small">${r?.status ? `<span class="tag tag-warn">${esc(r.status)}</span>` : '<span class="muted">–</span>'}${r?.note ? `<div>${esc(r.note)}</div>` : ''}${by}</td>`;
  return `<td class="ra-cell${r?.status ? ' ra-set' : ''}" data-ra-scope="${scope}" data-ra-co="${esc(co)}" data-ra-key="${esc(key)}" data-ra-label="${esc(label)}">
    <div class="ra-row"><select class="ra-st"><option value="">— สถานะ —</option>${RA_ST[scope].map(k => `<option${r?.status === k ? ' selected' : ''}>${esc(k)}</option>`).join('')}</select>
      <input class="ra-note" maxlength="2000" placeholder="ความเห็น…" value="${esc(r?.note || '')}">
      <button class="btn btn-sm ra-save" disabled title="บันทึก (Enter ในช่องความเห็นก็ได้)">💾</button>
      <button class="btn btn-ghost btn-sm ra-hist" title="ดูประวัติว่าใครบันทึกอะไรเมื่อไร">📜</button></div>${by}</td>`;
}
/** ถามชื่อผู้ใส่ความเห็น (ใช้เมื่อหน้านั้นไม่มีช่องเลือกชื่อ) — จำไว้ใน localStorage dp-note-author */
function raAskAuthor() {
  return new Promise(res => {
    let done = false; const fin = v => { if (!done) { done = true; res(v); } };
    openModal('✍️ ใครเป็นผู้ใส่ความเห็น?', `<p class="small muted">เลือกชื่อของคุณ (ระบบจำไว้ในเครื่องนี้ ไม่ถามอีก)</p><select id="raAskSel" style="width:100%"><option value="">— เลือกชื่อ —</option>${noteAuthors().map(a => `<option>${esc(a)}</option>`).join('')}</select>`, [
      { label: 'ยกเลิก', ghost: true, run: async () => fin('') },
      { label: 'ตกลง', primary: true, run: async () => { const v = document.getElementById('raAskSel')?.value || ''; if (!v) throw new Error('เลือกชื่อก่อน'); try { localStorage.setItem('dp-note-author', v); } catch {} fin(v); } },
    ]);
    const mo = new MutationObserver(() => { if (!document.getElementById('raAskSel')) { mo.disconnect(); fin(''); } }); mo.observe(document.body, { childList: true, subtree: true });   // ปิดกล่อง (Esc/คลิกนอก) = ยกเลิก
  });
}
function bindRA(root) {
  const au = $('.ra-author', root);
  if (au) { au.value = raAuthor(); au.onchange = () => { try { localStorage.setItem('dp-note-author', au.value); } catch {} }; }
  $$('.ra-cell[data-ra-key]', root).forEach(td => {
    const { raScope: scope, raCo: co, raKey: key, raLabel: label } = td.dataset;
    const st = $('.ra-st', td), nt = $('.ra-note', td), sv = $('.ra-save', td), by = $('.ra-by', td);
    td.onclick = e => e.stopPropagation();   // แถวคลิกแล้วเปิด drawer — ช่องนี้ต้องไม่เปิด
    st.onchange = () => { sv.disabled = false; }; nt.oninput = () => { sv.disabled = false; };
    nt.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); if (!sv.disabled) sv.click(); } };
    sv.onclick = async () => {
      let author = ($('.ra-author', root)?.value) || raAuthor();
      if (!author) author = await raAskAuthor();   // 14 ต.ค.: ตารางสาขาไม่มีช่องเลือกชื่อแล้ว → ถามครั้งเดียวตอนบันทึก แล้วจำไว้
      if (!author) return;
      sv.disabled = true;
      try {
        const res = await api('/api/row-actions', { method: 'PUT', body: { scope, company: co, key, status: st.value, note: nt.value, author, label } });
        const m = RA.c[scope] || (RA.c[scope] = new Map());
        if (!st.value && !nt.value.trim()) { m.delete(raK(co, key)); by.textContent = ''; }
        else if (!res.unchanged) { m.set(raK(co, key), { scope, company: co, key, status: res.status, note: res.note, author, team: res.team, updated_at: res.updated_at }); by.textContent = `${author} · ${raDT(res.updated_at)}`; }
        td.classList.toggle('ra-set', !!st.value);
        toast('บันทึกแล้ว ✓');
      } catch (e) { sv.disabled = false; toast('บันทึกไม่สำเร็จ: ' + e.message, 4500); }
    };
    $('.ra-hist', td).onclick = async () => {
      let rows = []; try { rows = await api(`/api/row-actions/history?scope=${scope}&company=${encodeURIComponent(co)}&key=${encodeURIComponent(key)}`); } catch (e) { toast('โหลดประวัติไม่สำเร็จ: ' + e.message, 4000); return; }
      const lines = rows.map(r => { let d = {}; try { d = JSON.parse(r.detail); } catch {} const f = d.from || {}, t = d.to || {};
        return `<tr><td class="small">${esc(raDT(r.ts))}</td><td>${esc(d.author || '–')}<div class="small muted">login: ${esc(r.team || '')}</div></td>
          <td class="small">${esc(f.status || '–')} → <b>${esc(t.status || '–')}</b></td><td class="small" style="white-space:normal">${f.note ? `<span class="muted">${esc(f.note)}</span><br>↓<br>` : ''}${esc(t.note || '–')}</td></tr>`; }).join('');
      openModal('📜 ประวัติ — ' + (label || key), rows.length ? `<div class="tbl-wrap" style="max-height:60vh"><table class="small"><thead><tr><th>เมื่อ</th><th>ผู้ใส่</th><th>สถานะ</th><th>ความเห็น (เดิม → ใหม่)</th></tr></thead><tbody>${lines}</tbody></table></div>` : '<p class="muted">ยังไม่เคยมีการบันทึกรายการนี้</p>', [{ label: 'ปิด', ghost: true }]);
    };
  });
}

const HR_COLS = [
  { k: 'b', label: 'สาขา', get: o => brFull(o.b).toLowerCase() },
  { k: 'sku', label: 'SKU', get: o => String(o.x.it.code).toLowerCase() },
  { k: 'm', label: 'เครื่อง', num: true, get: o => o.m },
  { k: 'q', label: 'มีของ', num: true, get: o => o.q },
  { k: 'u', label: 'เบิก/เดือน', num: true, get: o => o.u },
  { k: 'days', label: 'พอใช้', num: true, get: o => o.days ?? 1e9 },
  { k: 'st', label: 'สถานะ', get: o => -HEAD_ST[o.st].o, title: 'เรียงจากเร่งด่วนมากไปน้อย (กดซ้ำเพื่อกลับด้าน)' },
];
const HDS = { sort: '', dir: -1, lv: '', pick: [], open: new Set() };   // pick = เลือก SKU เฉพาะตัว (หลายตัวได้) · open = SKU ที่กางดูสาขาอยู่   // ตาราง "ต่อ SKU (หัว)" · sort '' = ลำดับเดิม (ถูกตัดเพดานก่อน แล้วตามการใช้)
const HS_COLS = [
  { k: 'code', label: 'SKU / ชื่อ', get: x => String(x.it.code).toLowerCase() },
  { k: 'level', label: 'สถานะ', get: x => -(LEVELS[x.r.level]?.order ?? 9), title: 'สีสถานะของ SKU (แดง→เทา) · กดเพื่อเรียงจากวิกฤตก่อน' },
  { k: 'sp', label: 'Shot/หัว', num: true, get: x => x.r.head.spH || 0 },
  { k: 'mach', label: 'เครื่อง', num: true, get: x => x.r.head.machines },
  { k: 'cap', label: 'เพดาน (หัว)', num: true, get: x => x.r.head.machines ? x.r.head.capHeads : -1, title: 'เครื่อง × หัว/เครื่อง + สำรองคลัง' },
  { k: 'hold', label: 'มีอยู่ ≈ หัว', num: true, get: x => x.r.head.holdHeads ?? -1, title: 'ของทุกที่ (คลัง + สาขา) + PO ค้าง' },
  { k: 'avg', label: 'ใช้/เดือน', num: true, get: x => x.r.avg },
  { k: 'from', label: 'แนะนำ (สูตรเดิม)', num: true, get: x => x.r.head.from !== null ? x.r.head.from : x.r.suggestQty },
  { k: 'buy', label: 'แนะนำ (หัว)', num: true, get: x => x.r.head.buyHeads ?? -1 },
];
/** 15 ต.ค.: ตัวเลือก "รวม/ไม่รวมของหมดอายุ" — ไม่รวม = ลบ lot ที่ exp <= วันนี้ (qty − reserved) ออกจากสต็อกรายสาขา */
HD.lots = HD.lots || {};
async function loadExpLots(co) {
  if (HD.lots[co]) return HD.lots[co];
  const d = await api(`/api/lots?company=${encodeURIComponent(co)}&days=0`);
  const m = {};   // code → { location → qty หมดอายุ }
  for (const l of d.rows || []) { const q = Math.max(0, (+l.qty || 0) - (+l.reserved || 0)); if (q <= 0) continue; const c = (m[l.code] ||= {}); c[l.location] = (c[l.location] || 0) + q; }
  return (HD.lots[co] = { m, n: (d.rows || []).length });
}
/** สต็อกรายสาขาของ SKU หลังปรับตามตัวเลือกหมดอายุ ({loc: qty}) */
function hdStock(co, code, s) {
  if (HDR.exp !== 'excl') return s || {};
  const ex = HD.lots[co]?.m?.[code]; if (!ex) return s || {};
  const out = { ...(s || {}) };
  for (const [loc, q] of Object.entries(ex)) {
    let k = loc in out ? loc : Object.keys(out).find(x => brParse(x).branch.toUpperCase() === brParse(loc).branch.toUpperCase());
    if (k) out[k] = Math.max(0, out[k] - q);
  }
  return out;
}
const hdExpSel = id => `<select id="${id}" title="ของที่หมดอายุแล้ว (exp ≤ วันนี้) นับเป็นของที่ใช้ได้ไหม"><option value="">รวมของหมดอายุ</option><option value="excl"${HDR.exp === 'excl' ? ' selected' : ''}>ไม่รวมของหมดอายุ</option></select>`;
/** หน้า 🔧 หัว · เครื่อง */
function viewHeads(el) {
  if (!HDR.co || !companies().includes(HDR.co)) HDR.co = S.f.co !== 'ALL' && companies().includes(S.f.co) ? S.f.co : (companies()[0] || 'SLC');
  const co = HDR.co, rules = allHeadRules();
  const list = S.rows.filter(x => (x.it.company || 'SLC') === co && x.r.head);
  const data = HD.data[co];
  if (HDR.exp === 'excl' && !HD.lots[co]) { loadExpLots(co).then(() => { if (location.hash.startsWith('#/heads') && $('#hrCo')) viewHeads(el); }).catch(() => { HDR.exp = ''; toast('โหลดข้อมูล lot ไม่ได้ — กลับไปแบบรวมของหมดอายุ'); if ($('#hrCo')) viewHeads(el); }); }
  const brRows = [], brOk = [];   // brOk = แถวสถานะปกติ (15 ต.ค.: ติ๊ก "แสดงแถวที่ปกติด้วย")
  if (data?.rows) for (const x of list) {
    const d = data.rows[x.it.code]; if (!d) continue;
    for (const o of headBranchRows(x.it, x.r, hdStock(co, x.it.code, d.s), d.u)) (o.st !== 'ok' ? brRows : brOk).push({ x, ...o });
  }
  const _bs = (a, b) => HEAD_ST[a.st].o - HEAD_ST[b.st].o || (a.days ?? 1e9) - (b.days ?? 1e9);
  brRows.sort(_bs); brOk.sort(_bs);
  const brAll = HDR.ok ? [...brRows, ...brOk] : brRows;
  if (!HDR.ok && HDR.show === 'ok') HDR.show = '';
  if (!raFresh('head')) raLoad('head').then(() => { if (location.hash.startsWith('#/heads') && $('#hrCo')) viewHeads(el); });
  const brKey = o => `${o.x.it.code}|${o.b}`;
  const brOpts = [...new Set(brAll.map(o => o.b))].sort((a, b) => brFull(a).localeCompare(brFull(b)));
  if (HDR.br && !brOpts.includes(HDR.br)) HDR.br = '';
  let shown = brAll.filter(o => (!HDR.show || o.st === HDR.show) && (!HDR.br || o.b === HDR.br) && (!HDR.pick.length || HDR.pick.includes(o.x.it.code)));
  const hrc = HR_COLS.find(c => c.k === HDR.sort);
  if (hrc) shown = [...shown].sort((a, b) => { const p = hrc.get(a), q = hrc.get(b); return (p > q ? 1 : p < q ? -1 : 0) * HDR.dir; });
  // ตาราง "ต่อ SKU (หัว)": กรองตามสถานะ SKU (สีเดียวกับทั้งเว็บ) หรือ "ถูกตัดเพราะเกินจำนวนเครื่อง" + เรียงตามคอลัมน์
  HDS.pick = HDS.pick.filter(c => list.some(x => x.it.code === c));      // 14 ต.ค.: เลือก SKU เฉพาะตัว (เปลี่ยนบริษัทแล้วรหัสที่ไม่อยู่ในบริษัทนี้ถูกตัดทิ้ง)
  const pickOpts = [...list].sort((p, q) => String(p.it.code).localeCompare(String(q.it.code))).map(x => ({ value: x.it.code, label: `${x.it.code} · ${x.it.name}` }));
  HDR.pick = HDR.pick.filter(c => list.some(x => x.it.code === c));      // 15 ต.ค.: ตัวกรอง SKU ของตารางสาขา
  let skuList = list.filter(x => (!HDS.pick.length || HDS.pick.includes(x.it.code)) && (!HDS.lv || (HDS.lv === '_cap' ? x.r.head.capped : x.r.level === HDS.lv)));
  const hsc = HS_COLS.find(c => c.k === HDS.sort);
  skuList = hsc ? skuList.sort((a, b) => { const p = hsc.get(a), q = hsc.get(b); return (p > q ? 1 : p < q ? -1 : 0) * HDS.dir; })
                : skuList.sort((a, b) => (b.r.head.capped - a.r.head.capped) || (b.r.avg - a.r.avg));
  const urgent = brRows.filter(o => o.st === 'none' || o.st === 'urgent').length;
  const capped = list.filter(x => x.r.head.capped);
  const savedV = capped.reduce((a, x) => a + (x.r.head.wantHeads - x.r.head.buyHeads) * x.r.head.spH * (+x.it.cost || 0), 0);
  const coAssets = (S.assets || []).filter(a => (a.company || 'SLC') === co);
  const ed = isPlanner();
  // 14 ต.ค.: กดแถว SKU (ปุ่ม ▸) กางดูว่า SKU นี้มีของ/เครื่องอยู่สาขาไหนบ้าง — ใช้ข้อมูลเดียวกับการ์ดรายสาขาใน drawer (headBranchRows)
  const hsSubBody = x => {
    if (!data) return '<span class="muted">กำลังโหลดสต็อกรายสาขา…</span>';
    if (!data.has) return '<span class="muted">ยังไม่มีสต็อกรายสาขา — กด 🔄 ส่งทั้งหมดขึ้น dp อีกครั้ง</span>';
    const d = data.rows?.[x.it.code], h = x.r.head, uom = esc(x.it.uom || 'Shot');
    const rs = d ? headBranchRows(x.it, x.r, hdStock(co, x.it.code, d.s), d.u).sort((p, q) => q.q - p.q || q.m - p.m) : [];
    if (!rs.length) return '<span class="muted">SKU นี้ไม่มีของ/เครื่อง/การเบิกที่สาขาไหนเลย (ของทั้งหมดอยู่คลังหลัก)</span>';
    const have = rs.filter(o => o.q > 0), tot = have.reduce((s, o) => s + o.q, 0);
    return `<div class="small muted" style="margin:2px 0 6px">มีของที่ <b>${fmt(have.length)}</b> สาขา · รวม ${fmt(tot)} ${uom}${h.spH ? ` ≈ ${headTxt(tot, h.spH)}` : ''} · พบเครื่อง Running ใน Odoo ${fmt(rs.filter(o => o.m).length)} สาขา${h.fixed ? ` · จำนวนเครื่องที่ใช้คิด <b>${fmt(h.machines)}</b> (กำหนดเอง)` : ''}</div>
    <table class="small hs-subtbl"><thead><tr><th>สาขา</th><th class="num">เครื่อง</th><th class="num">มีของ (${uom})</th><th class="num">เบิก/เดือน</th><th class="num">พอใช้</th><th>สถานะ</th></tr></thead><tbody>
    ${rs.map(o => `<tr><td><b>${esc(brFull(o.b))}</b></td><td class="num">${o.m ? fmt(o.m) : '<span class="muted">–</span>'}</td>
      <td class="num">${o.q > 0 ? fmt(o.q) : '<span class="muted">0</span>'}${h.spH && o.q > 0 ? `<div class="muted" style="font-size:11px">${headTxt(o.q, h.spH)}</div>` : ''}</td>
      <td class="num">${o.u ? fmt(o.u, 0) : '<span class="muted">–</span>'}</td><td class="num">${o.days === null ? '–' : fmt(o.days) + ' วัน'}</td>
      <td class="${HEAD_ST[o.st].c}">${HEAD_ST[o.st].t}</td></tr>`).join('')}</tbody></table>`;
  };
  // 14 ต.ค.: แถว 🔴 (ไม่มีของ Depth นี้) → บอกว่าสาขานี้ยังมีหัวเครื่องเดียวกันที่ Depth อื่นอยู่เท่าไร (กรณี CEV: Odoo เห็นหัว 19K แต่เป็น Depth 1.5 ไม่ใช่ 2.0/3.0/4.5 ที่ถูกเบิก)
  const depthOf = x => (String(x.it.name).match(/Depth:\s*([\d.]+\s*\w*)/i) || [])[1] || String(x.it.code);
  const otherDepth = o => {
    if (!data?.rows || (o.st !== 'none' && o.st !== 'urgent')) return '';
    const parts = [];
    for (const y of list) {
      if (y.it.code === o.x.it.code || y.r.head.rule !== o.x.r.head.rule) continue;
      const d = data.rows[y.it.code]; if (!d) continue;
      let q = 0; for (const [loc, v] of Object.entries(hdStock(co, y.it.code, d.s))) if (brParse(loc).branch.toUpperCase() === o.b) q += +v || 0;
      if (q > 0) parts.push({ lbl: depthOf(y), q });
    }
    if (!parts.length) return '';
    return `<div class="small warn" style="margin-top:3px" title="ของเครื่องเดียวกัน แต่เป็นคนละ Depth/รุ่น — ใช้แทนกันไม่ได้ถ้าหัวคนละ Depth">ℹ️ สาขานี้มีหัวรุ่นอื่น: ${parts.sort((a, b) => b.q - a.q).map(p => `${esc(p.lbl)} ${fmt(p.q)}`).join(' · ')} ${esc(o.x.it.uom || 'Shot')}</div>`;
  };
  const hsSub = x => `<tr class="hs-sub"><td></td><td colspan="9">${hsSubBody(x)}</td></tr>`;
  const ruleRow = (r, i) => `<tr data-i="${i}">
    <td><select data-f="co" ${ed ? '' : 'disabled'}><option value="">ทุกบริษัท</option>${companies().map(k => `<option ${r.co === k ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select></td>
    <td><input data-f="machine" value="${esc(r.machine || '')}" placeholder="เช่น MPT" ${ed ? '' : 'disabled'}></td>
    <td><input data-f="profile" value="${esc(r.profile || '')}" placeholder="(ว่าง = ทุก Profile)" ${ed ? '' : 'disabled'}></td>
    <td><input data-f="head" value="${esc(r.head || '')}" placeholder="เช่น Cartridge MPT" ${ed ? '' : 'disabled'}></td>
    <td><input data-f="shots" type="number" min="0" step="1" value="${esc(r.shots ?? '')}" placeholder="จากชื่อ" style="width:90px" ${ed ? '' : 'disabled'}></td>
    <td><input data-f="per" type="number" min="0" step="1" value="${esc(r.per ?? 2)}" style="width:70px" ${ed ? '' : 'disabled'}></td>
    <td><input data-f="spare" type="number" min="0" step="1" value="${esc(r.spare ?? 0)}" style="width:70px" ${ed ? '' : 'disabled'}></td>
    <td><input data-f="fix" type="number" min="0" step="1" value="${esc(r.fix ?? '')}" placeholder="ตาม Odoo" style="width:84px" ${ed ? '' : 'disabled'}></td>
    <td class="num">${(() => { const ms = machinesOf(r, r.co || co), f = +r.fix > 0; return `<b>${fmt(ms.length)}</b> <span class="muted small">/ ${fmt(new Set(ms.map(a => a.branch).filter(Boolean)).size)} สาขา</span>${f && ms.length !== +r.fix ? `<div class="small warn" title="ระบบใช้ ${fmt(+r.fix)} เครื่อง (กำหนดเอง) · Odoo นับได้ ${fmt(ms.length)}">Odoo ${ms.length < +r.fix ? 'น้อยกว่า' : 'มากกว่า'}ที่กำหนด ${fmt(Math.abs(ms.length - r.fix))}</div>` : ''}`; })()}</td>
    <td class="num">${fmt(S.rows.filter(x => x.r.head?.rule === r).length)}</td>
    <td>${ed ? `<button class="btn btn-ghost btn-sm" data-del="${i}">✕</button>` : ''}</td></tr>`;
  el.innerHTML = `
  <div class="page-head"><div><h2>🔧 หัว · เครื่อง</h2>
    <p class="muted">ของที่<b>ซื้อเป็นหัว</b> แต่ใช้เป็น Shot — ดูว่าสาขาที่มีเครื่องเหลือ Shot เท่าไร และ<b>ไม่ซื้อหัวเกินจำนวนเครื่อง</b> (เครื่อง = asset Running ใน Odoo)</p></div>
    <div class="seg" id="hrCo">${companies().map(k => `<button data-k="${k}" class="${co === k ? 'on' : ''}">${esc(COMPANY_LBL[k] || k)}</button>`).join('')}</div></div>
  ${!S.assets?.length ? `<div class="callout warn" style="margin-bottom:12px">ยังไม่มีรายการเครื่องจาก Odoo — อัปเดตบอท Auto Approve รุ่นใหม่ (มี <code>asset_sync.py</code>) แล้วกด <b>🔄 ส่งทั้งหมดขึ้น dp อีกครั้ง</b> · ระหว่างนี้ยังไม่คุมจำนวนหัว</div>` : ''}
  <div class="kpis">
    <div class="kpi"><div class="n">${fmt(list.length)} <small class="muted">SKU</small></div><div class="l">หัวที่จับคู่กับเครื่องแล้ว (${esc(COMPANY_LBL[co] || co)})</div></div>
    <div class="kpi" id="hrUrg" title="กดเพื่อกรอง"><div class="n ${urgent ? 'bad' : ''}">${fmt(urgent)} <small class="muted">สาขา×SKU</small></div><div class="l">🔴 มีเครื่องแต่หัวหมด / เหลือไม่ถึง LT</div></div>
    <div class="kpi"><div class="n">${fmt(capped.length)} <small class="muted">SKU</small></div><div class="l">แนะนำสั่งถูกตัดเพราะเกินจำนวนเครื่อง ≈ <b>${fmtBaht(savedV)}</b></div></div>
    <div class="kpi"><div class="n">${fmt(coAssets.length)} <small class="muted">เครื่อง</small></div><div class="l">asset Running ทั้งหมดใน Odoo${coAssets[0]?.ts ? ` · ${fmtDate(coAssets[0].ts)}` : ''}</div></div>
  </div>

  <div class="card" style="margin-top:12px"><h3>🔗 จับคู่เครื่อง ↔ หัว <span class="small muted">(คำค้นไม่สนตัวพิมพ์ · หัว = คำในชื่อ SKU · เครื่อง = คำในชื่อ Asset)</span></h3>
    <div class="tbl-wrap"><table class="small" id="hrRules"><thead><tr><th>บริษัท</th><th>คำในชื่อเครื่อง</th><th title="กรองเพิ่มด้วย Asset Profile เช่น MEDICAL — กันอุปกรณ์เสริมที่ชื่อคล้ายกัน">Profile มีคำว่า</th><th>คำในชื่อหัว (SKU)</th><th class="num" title="ว่าง = อ่านจากชื่อสินค้า · ทีมใส่ขนาดบรรจุต่อ SKU ทับได้">Shot/หัว</th><th class="num" title="ต่อเครื่อง ต่อ SKU (ต่อ Depth) · 2 = ใช้อยู่ 1 + สำรอง 1">หัว/เครื่อง</th><th class="num" title="หัวสำรองที่คลังเพิ่มจากเพดาน (ต่อ SKU)">สำรองคลัง</th><th class="num" title="จำนวนเครื่องที่เจ้าของระบุเอง — ถ้าใส่ ระบบใช้ตัวเลขนี้คิดเพดานแทนจำนวนที่พบใน Odoo (ว่าง = ใช้ตาม Odoo) · ใช้ระหว่างรอแก้ข้อมูลเครื่องใน Odoo">เครื่อง (กำหนดเอง)</th><th class="num">เครื่องที่พบใน Odoo</th><th class="num">SKU</th><th></th></tr></thead>
    <tbody>${rules.map(ruleRow).join('') || `<tr><td colspan="11" class="muted">ยังไม่มีกฎ</td></tr>`}</tbody></table></div>
    ${ed ? `<div class="toolbar" style="margin-top:8px"><button class="btn btn-ghost btn-sm" id="hrAdd">＋ เพิ่มเครื่อง</button><button class="btn btn-primary btn-sm" id="hrSave">💾 บันทึก</button>
      <label class="chk small"><input type="checkbox" id="hrCap" ${S.global?.headCap !== false ? 'checked' : ''}> คุม "แนะนำสั่ง" ไม่ให้เกินจำนวนเครื่อง × หัว/เครื่อง (ปัดเป็นหัวเต็ม)</label></div>` : ''}
    <details style="margin-top:8px"><summary class="small">ดูรายการเครื่อง Running ของ ${esc(COMPANY_LBL[co] || co)} (${fmt(coAssets.length)})</summary>
      <div class="tbl-wrap" style="max-height:260px"><table class="small"><thead><tr><th>Asset</th><th>ชื่อ</th><th>Profile</th><th>Analytic</th><th>สาขา</th></tr></thead><tbody>
      ${coAssets.map(a => `<tr><td><code>${esc(a.code)}</code></td><td>${esc(a.name)}</td><td class="muted">${esc(a.profile || '')}</td><td class="muted">${esc(a.analytic || '')}</td><td><b>${esc(a.branch ? brFull(a.branch) : '?')}</b></td></tr>`).join('')}
      </tbody></table></div></details></div>

  <div class="card" style="margin-top:12px"><h3>📦 ต่อ SKU (หัว) <span class="small muted">${fmt(skuList.length)}${skuList.length !== list.length ? ` / ${fmt(list.length)}` : ''} SKU · กดหัวคอลัมน์เพื่อเรียง</span></h3>
    <div class="toolbar">${msDropdown('hsPick', pickOpts, HDS.pick, 'ทุก SKU')}${hdExpSel('hsExp')}<select id="hsLv" title="กรองตามสถานะของ SKU"><option value="">ทุกสถานะ (${fmt(list.length)})</option>
      ${LEVEL_KEYS.filter(k => list.some(x => x.r.level === k)).map(k => `<option value="${k}"${HDS.lv === k ? ' selected' : ''}>${esc(LEVELS[k].label)} (${fmt(list.filter(x => x.r.level === k).length)})</option>`).join('')}
      <option value="_cap"${HDS.lv === '_cap' ? ' selected' : ''}>✂ ถูกตัดเพราะเกินจำนวนเครื่อง (${fmt(capped.length)})</option></select>
      ${HDS.sort || HDS.lv || HDS.pick.length ? '<button class="btn btn-ghost btn-sm" id="hsReset">✕ ล้างการกรอง/เรียง</button>' : ''}
      <button class="btn btn-ghost btn-sm" id="hsOpenAll" title="กาง/หุบการ์ดสาขาของทุกแถวที่แสดง" style="margin-left:auto">↕ กาง/หุบสาขาทุกแถว</button></div>
    <div class="tbl-wrap"><table class="small" id="hsTbl"><thead><tr>
    <th class="hs-x" title="กดลูกศรเพื่อดูว่าอยู่สาขาไหนบ้าง"></th>${HS_COLS.map(c => sortTh(c.k, c.label, HDS.sort, HDS.dir, c.num, c.title)).join('')}</tr></thead><tbody>
    ${skuList.map(x => { const h = x.r.head; return `<tr class="row" data-key="${x.it.company || 'SLC'}|${x.it.whs}|${x.it.code}">
      <td class="hs-x"><button type="button" class="btn btn-ghost btn-sm hs-tg" data-code="${esc(x.it.code)}" title="ดูว่า SKU นี้อยู่สาขาไหนบ้าง">${HDS.open.has(String(x.it.code)) ? '▾' : '▸'}</button></td>
      <td class="name"><b>${esc(x.it.code)}</b><br><span class="small muted">${esc(x.it.name)}</span></td>
      <td>${chip(x.r.level)}</td>
      <td class="num">${h.spH ? fmt(h.spH) : '<span class="bad" title="ใส่ขนาดบรรจุของ SKU">?</span>'}${(() => { const p = packOf(x.it); return p?.src === 'head' && p.nameQty && p.nameQty !== p.qty ? `<div class="small warn" title="ใช้ตัวเลขในตาราง (เจ้าของกำหนด) แทนชื่อสินค้า · ถ้า Tip นี้ไม่เท่ากับตัวอื่น ใส่ขนาดบรรจุต่อ SKU ทับได้">ชื่อเขียน ${fmt(p.nameQty)}</div>` : p?.src === 'team' ? '<div class="small muted">ทีมใส่เอง</div>' : ''; })()}</td><td class="num">${fmt(h.machines)}</td>
      <td class="num">${h.machines ? fmt(h.capHeads) : '–'}</td><td class="num">${h.holdHeads === null ? '–' : fmt(h.holdHeads, 1)}</td><td class="num">${fmt(x.r.avg, 0)}</td>
      <td class="num">${h.from !== null ? fmt(h.from) : fmt(x.r.suggestQty)}</td>
      <td class="num">${h.buyHeads !== null ? `<b>${fmt(h.buyHeads)}</b> หัว${h.capped ? ` <span class="tag tag-warn" title="อยากได้ ${fmt(h.wantHeads)} หัว แต่เกินเพดาน">ตัดจาก ${fmt(h.wantHeads)}</span>` : ''}` : '<span class="muted">–</span>'}</td></tr>${HDS.open.has(String(x.it.code)) ? hsSub(x) : ''}`; }).join('') || `<tr><td colspan="10" class="muted">${list.length ? 'ไม่มี SKU ตามสถานะที่เลือก' : 'ไม่มี SKU ที่ชื่อตรงกับคำในชื่อหัว'}</td></tr>`}
  </tbody></table></div></div>

  <div class="card" style="margin-top:12px"><h3>🏬 สาขาที่ต้องจัดการ <span class="small muted">(เครื่อง Running · ของที่สาขา · เบิกเฉลี่ย 3 เดือน)</span></h3>
    <div class="toolbar"><select id="hrShow"><option value="">${HDR.ok ? 'ทุกสถานะ' : 'ทุกสถานะที่ต้องจัดการ'} (${fmt(brAll.length)})</option>${['none', 'urgent', 'soon', 'nomachine', 'usenomachine', ...(HDR.ok ? ['ok'] : [])].map(k => `<option value="${k}" ${HDR.show === k ? 'selected' : ''}>${HEAD_ST[k].t} (${fmt(brAll.filter(o => o.st === k).length)})</option>`).join('')}</select>
      <select id="hrBr" title="กรองตามสาขา"><option value="">ทุกสาขา</option>${brOpts.map(b => `<option value="${esc(b)}"${HDR.br === b ? ' selected' : ''}>${esc(brFull(b))}</option>`).join('')}</select>
      ${msDropdown('hrPick', pickOpts, HDR.pick, 'ทุก SKU')}${hdExpSel('hrExp')}
      <label class="chk small" title="รวมแถวที่สถานะปกติ (🟢 พอ) ด้วย — ปกติตารางนี้โชว์เฉพาะแถวที่ต้องจัดการ"><input type="checkbox" id="hrOk"${HDR.ok ? ' checked' : ''}> แสดงแถวที่ปกติด้วย</label>
      ${HDR.sort || HDR.show || HDR.br || HDR.pick.length || HDR.ok ? '<button class="btn btn-ghost btn-sm" id="hrReset">✕ ล้างการกรอง/เรียง</button>' : ''}
      <span class="small muted" style="margin-left:auto">${fmt(shown.length)} แถว</span></div>
    ${!data ? '<p class="muted">กำลังโหลดสต็อกรายสาขา…</p>' : !data.has ? '<p class="muted">ยังไม่มีสต็อกรายสาขา — กด 🔄 ส่งทั้งหมดขึ้น dp อีกครั้ง</p>' : `
    <div class="tbl-wrap" style="max-height:520px"><table class="small" id="hrTbl"><thead><tr>${HR_COLS.map(c => sortTh(c.k, c.label, HDR.sort, HDR.dir, c.num, c.title)).join('')}<th title="ทีมระบุสถานะ + ความเห็น แล้วกด 💾 · ระบบบันทึกว่าใครใส่เมื่อไร">สถานะที่ทีมระบุ / ความเห็น</th></tr></thead><tbody>
    ${shown.slice(0, 500).map(o => `<tr class="row" data-key="${o.x.it.company || 'SLC'}|${o.x.it.whs}|${o.x.it.code}"><td><b>${esc(o.b)}</b></td><td><b>${esc(o.x.it.code)}</b> <span class="muted">${esc(o.x.it.name)}</span>${otherDepth(o)}</td>
      <td class="num">${o.m ? fmt(o.m) : '–'}</td><td class="num">${fmt(o.q)}${o.x.r.head.spH && o.q > 0 ? `<div class="muted" style="font-size:11px">${headTxt(o.q, o.x.r.head.spH)}</div>` : ''}</td>
      <td class="num">${o.u ? fmt(o.u, 0) : '–'}</td><td class="num">${o.days === null ? '–' : fmt(o.days) + ' วัน'}</td><td class="${HEAD_ST[o.st].c}">${HEAD_ST[o.st].t}</td>
      ${raCell('head', co, brKey(o), `${o.x.it.code} ${o.x.it.name} @ ${brFull(o.b)}`)}</tr>`).join('') || '<tr><td colspan="8" class="muted">ไม่มีสาขาที่ตรงเงื่อนไข</td></tr>'}
    </tbody></table></div>`}
    <p class="small muted" style="margin:6px 0 0">ด่วน = มีเครื่องแต่ของที่สาขาใช้ได้ไม่ถึง LT ของ SKU · เตรียม = ไม่ถึง LT + 30 วัน · "N หัว + M" ประมาณจากยอดรวม (Odoo ไม่ได้แยก Shot ต่อหัว) · ไม่มีเครื่องแต่มีหัว = ควรดึงคืน/โอนไปสาขาที่มีเครื่อง</p></div>`;
  $('#hrCo', el).onclick = e => { const k = e.target.dataset.k; if (!k) return; HDR.co = k; viewHeads(el); };
  for (const id of ['hrExp', 'hsExp']) $('#' + id, el).onchange = e => { HDR.exp = e.target.value; viewHeads(el); };
  $('#hrOk', el).onchange = e => { HDR.ok = e.target.checked; viewHeads(el); };
  $('#hrShow', el).onchange = e => { HDR.show = e.target.value; viewHeads(el); };
  $('#hrBr', el).onchange = e => { HDR.br = e.target.value; viewHeads(el); };
  const _hr = $('#hrReset', el); if (_hr) _hr.onclick = () => { HDR.sort = ''; HDR.show = ''; HDR.br = ''; HDR.pick = []; HDR.ok = false; viewHeads(el); };
  $('#hsLv', el).onchange = e => { HDS.lv = e.target.value; viewHeads(el); };
  const _hs = $('#hsReset', el); if (_hs) _hs.onclick = () => { HDS.sort = ''; HDS.lv = ''; HDS.pick = []; viewHeads(el); };
  bindMsf(el, 'hrPick', HDR, 'pick', 'ทุก SKU', pickOpts, () => viewHeads(el));
  bindMsf(el, 'hsPick', HDS, 'pick', 'ทุก SKU', pickOpts, () => viewHeads(el));
  {
    const hsX = new Map(skuList.map(x => [String(x.it.code), x]));
    $$('.hs-tg', el).forEach(b => b.onclick = e => {
      e.stopPropagation();
      const code = b.dataset.code, tr = b.closest('tr'), nxt = tr.nextElementSibling, x = hsX.get(code); if (!x) return;
      if (HDS.open.has(code)) { HDS.open.delete(code); if (nxt?.classList.contains('hs-sub')) nxt.remove(); b.textContent = '▸'; }
      else { HDS.open.add(code); tr.insertAdjacentHTML('afterend', hsSub(x)); b.textContent = '▾'; }
    });
    const _oa = $('#hsOpenAll', el);
    if (_oa) _oa.onclick = () => { const all = skuList.length && skuList.every(x => HDS.open.has(String(x.it.code))); for (const x of skuList) all ? HDS.open.delete(String(x.it.code)) : HDS.open.add(String(x.it.code)); viewHeads(el); };
  }
  if ($('#hsTbl', el)) bindSortTh($('#hsTbl', el), HDS, () => viewHeads(el));
  if ($('#hrTbl', el)) bindSortTh($('#hrTbl', el), HDR, () => viewHeads(el));   // ตารางสาขามีเฉพาะเมื่อโหลดสต็อกรายสาขาแล้ว
  bindRA(el);
  $('#hrUrg', el).onclick = () => { HDR.show = HDR.show === 'urgent' ? '' : 'urgent'; viewHeads(el); };
  $$('tr[data-key]', el).forEach(r => r.onclick = () => openDrawer(r.dataset.key));
  if (ed) {
    const readRules = () => $$('#hrRules tbody tr[data-i]', el).map(tr => {
      const g = f => $(`[data-f="${f}"]`, tr).value.trim();
      return { co: g('co'), machine: g('machine'), profile: g('profile'), head: g('head'), shots: +g('shots') > 0 ? +g('shots') : null, per: Math.max(0, +g('per') || 0), spare: Math.max(0, +g('spare') || 0), fix: +g('fix') > 0 ? Math.round(+g('fix')) : null };
    });
    const tmp = rs => { S.global = { ...S.global, headRules: rs, headRulesV: 4 }; viewHeads(el); };
    $('#hrAdd', el).onclick = () => tmp([...readRules(), { co, machine: '', profile: '', head: '', shots: null, per: 2, spare: 0, fix: null }]);
    $$('[data-del]', el).forEach(b => b.onclick = () => { const rs = readRules(); rs.splice(+b.dataset.del, 1); tmp(rs); });
    $('#hrSave', el).onclick = async () => {
      const rs = readRules().filter(r => r.machine && r.head);
      try { const r = await api('/api/settings', { method: 'PUT', body: { headRules: rs, headRulesV: 4, headCap: $('#hrCap', el).checked } }); S.global = r.global; recompute(); toast('บันทึกแล้ว ✓ คำนวณแนะนำสั่งใหม่'); viewHeads(el); }
      catch (e) { toast('บันทึกไม่สำเร็จ: ' + e.message, 4000); }
    };
  }
  if (!data && list.length) loadBrStock(co).catch(e => { HD.data[co] = { has: false, rows: {}, err: String(e?.message || e) }; })
    .then(() => { if (location.hash.startsWith('#/heads') && $('#hrCo')) viewHeads(el); });
}

/** หน้า ⚖️ สาขาตุน · คลังขาด */
function viewHoard(el) {
  // 🔍 6 ต.ค. 2569 — พิมพ์ค้นหาไม่ต่อเนื่อง: หน้านี้วาดใหม่ทั้งหน้า (ตอนพิมพ์ + ตอนข้อมูลรายสาขาโหลดเสร็จแบบ async)
  //   → ช่องค้นหาถูกสร้างใหม่แล้วเสีย focus กลางคำ · จำ focus/ตำแหน่ง cursor ไว้ แล้วคืนให้หลังวาดเสมอ (ทุกทางที่เรียก viewHoard)
  const _ae = document.activeElement;
  const _keep = _ae && _ae.id === 'hdQ' ? [_ae.selectionStart, _ae.selectionEnd] : null;
  if (!HD.co || !companies().includes(HD.co)) HD.co = S.f.co !== 'ALL' && companies().includes(S.f.co) ? S.f.co : (companies()[0] || 'SLC');
  const keep = hoardKeepM();
  const all = S.rows.filter(x => (x.it.company || 'SLC') === HD.co && x.r.hoard && !(mtoHide() && isMto(x.it)));
  const q = HD.q.trim().toLowerCase();
  const list = all.filter(x => (!HD.po || x.r.hoard.poDup > 0) && (!q || `${x.it.code} ${x.it.inv_id || ''} ${x.it.name} ${x.it.supplier || ''}`.toLowerCase().includes(q)));
  const sumV = all.reduce((a, x) => a + x.r.hoard.excessValue, 0), moveV = all.reduce((a, x) => a + x.r.hoard.moveValue, 0);
  const po = all.filter(x => x.r.hoard.poDup > 0), poV = po.reduce((a, x) => a + x.r.hoard.poDupValue, 0);
  const red = all.filter(x => x.r.sohMain <= 0).length;
  const cols = [
    { k: 'code', label: 'SKU / ชื่อ', get: x => x.it.code },
    { k: 'avg', label: 'ใช้/เดือน', num: true, get: x => x.r.avg },
    { k: 'mainDays', label: '🏭 คลัง (วัน)', num: true, get: x => x.r.hoard.mainDays, title: 'ของในคลังหลักใช้ได้กี่วัน (เทียบ LT)' },
    { k: 'branchDays', label: '🏬 สาขา (วัน)', num: true, get: x => x.r.hoard.branchDays, title: 'ของที่สาขารวมกันใช้ได้กี่วัน' },
    { k: 'excess', label: 'เกินที่สาขา', num: true, get: x => x.r.hoard.excess },
    { k: 'excessValue', label: 'มูลค่าเกิน', num: true, get: x => x.r.hoard.excessValue },
    { k: 'move', label: '👉 ดึงเข้าคลัง', num: true, get: x => x.r.hoard.move, title: 'ให้คลังพอถึง LT + safety (ไม่เกินของที่เกินที่สาขา)' },
    { k: 'poDupValue', label: 'PO ค้างซ้อน', num: true, get: x => x.r.hoard.poDupValue },
    { k: 'top', label: 'สาขาที่ถือมากสุด', get: x => x.top?.ex || 0 },
  ];
  const data = HD.data[HD.co];
  for (const x of list) {
    const d = data?.rows?.[x.it.code];
    x.top = d ? hoardBranches(d.s, d.u, x.it.cost)[0] || null : null;
  }
  const col = cols.find(c => c.k === HD.sort) || cols[5];
  list.sort((a, b) => { const p = col.get(a), q2 = col.get(b); return (p > q2 ? 1 : p < q2 ? -1 : 0) * HD.dir; });

  // ถ้ากรองตามสาขา → ระบุในช่องค้นหา
  const filteredList = HD_BR.pick ? list.filter(x => {
    const d = data?.rows?.[x.it.code]; if (!d) return false;
    for (const b of hoardBranches(d.s, d.u, x.it.cost)) if (b.p.branch === HD_BR.pick) return true;
    return false;
  }) : list;

  // สรุปรายสาขา: Σ ของที่ดึงคืนได้ (คิดจากการเบิกของสาขานั้นเอง) เฉพาะ SKU ที่ติดป้าย
  const byBr = {};
  if (data?.has) for (const x of all) {
    const d = data.rows?.[x.it.code]; if (!d) continue;
    for (const b of hoardBranches(d.s, d.u, x.it.cost)) {
      if (!b.ex) continue;
      const k = b.p.branch; const o = byBr[k] || (byBr[k] = { k, kind: new Set(), skus: 0, ex: 0, v: 0 });
      o.kind.add(b.p.kindLbl); o.skus++; o.v += b.exV;
    }
  }
  const brList = Object.values(byBr);
  const brCol = HD_BR_COLS.find(c => c.k === HD_BR.sort) || HD_BR_COLS[3];
  brList.sort((a, b) => { const x = brCol.get(a), y = brCol.get(b); return (x > y ? 1 : x < y ? -1 : 0) * HD_BR.dir; });

  el.innerHTML = `
  <div class="page-head"><div><h2>⚖️ สาขาตุน · คลังขาด</h2>
    <p class="muted">คลังหลักเหลือใช้ไม่ถึง Lead time แต่สาขาถือของไว้เกิน <b>${fmt(keep)} เดือน</b> ของการใช้ → ถ้าสั่งซื้อเพิ่ม ของจะมากองที่คลัง ทั้งที่ของยังค้างที่สาขา · <b>ดึงคืน/โอนระหว่างสาขาก่อนเปิด PR</b></p></div>
    <div class="seg" id="hdCo">${companies().map(k => `<button data-k="${k}" class="${HD.co === k ? 'on' : ''}">${esc(COMPANY_LBL[k] || k)}</button>`).join('')}</div></div>
  <div class="kpis">
    <div class="kpi"><div class="n">${fmt(all.length)} <small class="muted">SKU</small></div><div class="l">ติดป้าย · คลังหลักไม่มีของเลย <b>${fmt(red)}</b></div></div>
    <div class="kpi"><div class="n">${fmtBaht(sumV)}</div><div class="l">ของที่สาขาถือเกิน ${fmt(keep)} เดือน (มูลค่าตามต้นทุน)</div></div>
    <div class="kpi"><div class="n">${fmtBaht(moveV)}</div><div class="l">👉 ควรดึงเข้าคลัง (พอให้คลังถึง LT + safety)</div></div>
    <div class="kpi" id="hdPoK" title="กดเพื่อดูเฉพาะตัวที่มี PO ค้างซ้อน"><div class="n">${fmt(po.length)} <small class="muted">SKU</small></div><div class="l">มี PO ค้างซ้อนกับของเกินที่สาขา ≈ <b>${fmtBaht(poV)}</b> — ตรวจว่ายังต้องรับจริงไหม</div></div>
  </div>
  ${data && !data.has ? `<div class="callout warn" style="margin:12px 0">ยังไม่มีสต็อก<b>รายสาขา</b>ของ ${esc(COMPANY_LBL[HD.co] || HD.co)} — รายการด้านล่างคิดจากยอดรวมสาขาได้แล้ว แต่ยังบอกไม่ได้ว่าสาขาไหนถือของ · เปิด <b>RUN.bat</b> (Auto_Approve_Odoo รุ่น 5 ต.ค. 2569) ให้ส่งข้อมูลรอบใหม่ 1 ครั้ง</div>` : ''}
  ${hoardBrCard(brList, keep)}
  <div class="toolbar" style="margin-top:12px"><input id="hdQ" placeholder="ค้นหา SKU / ชื่อ / ผู้ขาย" value="${esc(HD.q)}" style="min-width:240px">
    <label class="chk small"><input type="checkbox" id="hdPo" ${HD.po ? 'checked' : ''}> เฉพาะที่มี PO ค้างซ้อน</label>
    <label class="chk small" title="Mentor / Motiva = Make-to-order ไม่สต็อก (ตั้งค่าเดียวกับหน้ารายการ SKU)"><input type="checkbox" id="hdMto" ${mtoHide() ? 'checked' : ''}> 🧴 ซ่อนซิลิโคน (Make-to-order)</label>
    ${HD_BR.pick ? `<span class="tag" id="hdBrTag">🏬 ${esc(brFull(HD_BR.pick))}</span><button class="btn btn-ghost btn-sm" id="hdClearBr">✕ ล้าง</button>` : ''}
    <span class="small muted">${fmt(filteredList.length)} รายการ · กดสาขาเพื่อกรอง</span></div>
  <div class="card"><div class="tbl-wrap"><table><thead><tr>${cols.map(c => `<th class="sortable${c.num ? ' num' : ''}" data-k="${c.k}"${c.title ? ` title="${esc(c.title)}"` : ''}>${esc(c.label)}${HD.sort === c.k ? (HD.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr></thead><tbody>
    ${filteredList.slice(0, 400).map(x => { const h = x.r.hoard, uom = esc(x.it.uom || '');
      return `<tr class="row" data-key="${x.it.company || 'SLC'}|${x.it.whs}|${x.it.code}">
      <td class="name"><b>${esc(x.it.code)}</b> <span class="tag">${esc(x.it.whs)}</span> ${chip(x.r.level)}<br><span class="small muted">${esc(x.it.name)}</span></td>
      <td class="num">${fmt(x.r.avg, 1)}</td>
      <td class="num ${x.r.sohMain <= 0 ? 'bad' : ''}">${fmt(h.mainDays)} <span class="small muted">/ LT ${fmt(x.r.lt)}</span><br><span class="small muted">${fmt(x.r.sohMain)} ${uom}</span></td>
      <td class="num">${fmt(h.branchDays)}<br><span class="small muted">${fmt(x.r.sohBranch)} ${uom}</span></td>
      <td class="num"><b>${fmt(h.excess)}</b> ${uom}</td><td class="num">${fmtBaht(h.excessValue)}</td>
      <td class="num"><b>${fmt(h.move)}</b> ${uom}</td>
      <td class="num">${h.poDup ? `${fmt(h.poDup)}<br><span class="small">${fmtBaht(h.poDupValue)}</span>` : '–'}</td>
      <td>${x.top ? `<b>${esc(brFull(x.top.p.branch))}</b> <span class="small muted">${esc(x.top.p.kindLbl)}</span><br><span class="small">${fmt(x.top.q)} · ${x.top.months === null ? 'ไม่เบิก' : fmt(x.top.months, 1) + ' ด.'}</span>` : `<span class="small muted">${data ? (data.has ? '–' : 'รอข้อมูลรายสาขา') : 'กำลังโหลด…'}</span>`}</td></tr>`; }).join('') || `<tr><td colspan="${cols.length}" class="muted">ไม่มี SKU ที่เข้าเงื่อนไข 🎉</td></tr>`}
    ${filteredList.length > 400 ? `<tr><td colspan="${cols.length}" class="muted">แสดง 400 จาก ${fmt(filteredList.length)} — ค้นหาเพื่อกรอง</td></tr>` : ''}
  </tbody></table></div></div>
  <div class="callout" style="margin-top:12px"><b>วิธีคิด</b> (ตัวเดียวกับป้าย ⚖️ ทั้งเว็บ · <code>calc.js → r.hoard</code>): ติดป้ายเมื่อ <b>คลังหลัก ÷ ใช้ต่อวัน &lt; LT</b> และ <b>สาขารวม ÷ ใช้ต่อวัน &gt; ${fmt(keep)} เดือน</b>
    · เกินที่สาขา = สาขารวม − ใช้ต่อวัน × ${fmt(keep * 30)} วัน · ดึงเข้าคลัง = ให้คลังพอถึง LT + safety (ไม่เกินของที่เกิน) · PO ค้างซ้อน = min(PO ค้าง, ของเกิน)
    · <b>ไม่เปลี่ยนสี / Status / แนะนำสั่ง</b> · เกณฑ์ ${fmt(keep)} เดือนแก้ได้ที่ ตั้งค่า</div>`;
  $('#hdCo', el).onclick = e => { const k = e.target.dataset.k; if (!k) return; HD.co = k; HD_BR.pick = null; viewHoard(el); };
  if (_keep) { const i = $('#hdQ', el); i.focus(); try { i.setSelectionRange(_keep[0], _keep[1]); } catch {} }
  // พิมพ์ต่อเนื่อง: หน่วง 150 ms แล้วค่อยวาด (ไม่วาดทุกตัวอักษร) · ระหว่างประกอบคำด้วย IME ไม่วาด
  $('#hdQ', el).oninput = e => { HD.q = e.target.value; if (e.isComposing) return; clearTimeout(HD._qt); HD._qt = setTimeout(() => { if ($('#hdQ', el)) viewHoard(el); }, 150); };
  $('#hdQ', el).addEventListener('compositionend', e => { HD.q = e.target.value; viewHoard(el); });
  $('#hdPo', el).onchange = e => { HD.po = e.target.checked; viewHoard(el); };
  $('#hdMto', el).onchange = e => { try { localStorage.setItem('dp-hide-mto', e.target.checked ? '1' : '0'); } catch { } viewHoard(el); };
  $('#hdPoK', el).onclick = () => { HD.po = !HD.po; viewHoard(el); };
  // ปุ่ม ✕ ล้าง มีเฉพาะตอนเลือกสาขา — เดิมไม่เช็ค null → error ตรงนี้ทำให้บรรทัดถัดไปไม่ทำงานเลย
  //   (เรียงหัวตาราง/กดแถว/โหลดสต็อกรายสาขา → คอลัมน์ "สาขาที่ถือมากสุด" ค้าง "กำลังโหลด…") — แก้ 6 ต.ค. 2569
  const _clr = $('#hdClearBr', el); if (_clr) _clr.onclick = () => { HD_BR.pick = null; viewHoard(el); };
  // branch summary table sorting + filtering
  if ($('#hdBrTbl', el)) bindSortTh($('#hdBrTbl', el), HD_BR, () => viewHoard(el));
  const _bt = $('#hdBrToggle', el); if (_bt) _bt.onclick = () => { HD_BR.hide = !HD_BR.hide; try { localStorage.setItem('dp-hdbr-hide', HD_BR.hide ? '1' : '0'); } catch {} viewHoard(el); };
  const _bm = $('#hdBrMore', el); if (_bm) _bm.onclick = () => { HD_BR.full = !HD_BR.full; viewHoard(el); };   // ตารางสาขามีเฉพาะเมื่อมีสต็อกรายสาขา
  $$('tr[data-br]', el).forEach(r => r.onclick = () => { HD_BR.pick = r.dataset.br; viewHoard(el); });
  // SKU table
  bindSortTh(el, HD, () => viewHoard(el));
  $$('tr[data-key]', el).forEach(r => r.onclick = () => openDrawer(r.dataset.key));
  // โหลดไม่สำเร็จ → จำว่า "ไม่มีข้อมูล" (เดิมกลืน error แล้วยิงซ้ำทุกครั้งที่พิมพ์ + คอลัมน์ค้าง "กำลังโหลด…" ตลอด)
  if (!data && all.length) loadBrStock(HD.co).catch(e => { HD.data[HD.co] = { has: false, rows: {}, err: String(e?.message || e) }; })
    .then(() => { if (location.hash.startsWith('#/hoard') && $('#hdCo')) viewHoard(el); });
}

/* ==========================================================================
   🏭 คลังหลักใกล้หมด (10 พ.ย. 2569 · เจ้าของ: "พยายามไม่ให้สินค้าไม่มีเหลือในคลัง บางตัวกระจายไปสาขาหมด แต่ไม่เหลือในคลัง
       Track ตัวนี้ แยกอีก tab และให้ AI ช่วยเสนอซื้อ")
   ดูเฉพาะสต็อกคลังหลัก (r.sohMain = EKW+TLH) ไม่รวมสาขา · อัตราใช้ = Max รายเดือน 3 เดือนล่าสุด ÷30 ×(1+covBuffer%) (r.covPeak.daily)
     วิกฤต   = คลังหลักหมด หรือ ใช้ได้ < LT วางแผน (r.lt) → สั่งวันนี้ก็มาไม่ทัน
     เฝ้าระวัง = ใช้ได้ < LT + Safety (วัน)                → ถึงจุดต้องสั่ง
   เสนอซื้อ: AI (aiEval = สูตรเดิม + ค่าพยากรณ์) · "เติมคลังหลัก" = อัตราใช้ × (LT+Safety) − คลังหลัก − PO ค้าง (กรณีสูตรเดิมนับของสาขาจนได้ 0)
   จำนวนที่จะสั่งตั้งต้น = max(AI, เติมคลังหลัก) แก้ได้ · ติ๊กแล้ว "ส่งเข้าคิว PR" (confirmSendPr ตัวเดียวกับหน้าเสนอซื้อ)
   **ไม่เปลี่ยนสี/Status หลักของระบบ** — เป็นมุมมองแยก
   ========================================================================== */
const MW = { co: null, lv: 'all', q: '', zeroBr: false, noPo: false, sort: 'lv', dir: 1, qty: new Map(), sel: new Set() };
function mainWatchRows(co) {
  const out = [];
  // ETA = นัดส่งเร็วสุดของบรรทัด PO ค้างจริง (/api/open-pos — โหลดชุดเดียวกับแท็บ 🚚 Tracking PO) ถ้ายังไม่มี ใช้ etaOf (pr_eta/pr_date + LT)
  const etaBy = new Map();
  for (const o of PT.data[co] || []) { const e = o.date_planned ? String(o.date_planned).slice(0, 10) : null; if (!e) continue;
    for (const k of [o.code && 'c|' + o.code, o.inv_id && 'i|' + o.inv_id]) if (k && (!etaBy.has(k) || e < etaBy.get(k))) etaBy.set(k, e); }
  for (const x of S.rows) {
    const it = x.it, r = x.r;
    if ((it.company || 'SLC') !== co) continue;
    if (it.active === 'INACTIVE') continue;
    if (mtoHide() && isMto(it)) continue;
    if (exHide() && isEx(it)) continue;
    const rate = r.covPeak && r.covPeak.daily > 0 ? r.covPeak.daily : (r.daily > 0 ? r.daily : 0);
    if (!(rate > 0)) continue;
    const main = Math.max(0, +r.sohMain || 0), lt = Math.max(0, +r.lt || 0), sd = Math.max(0, +r.safetyDays || 0);
    const days = main / rate;
    const lv = main <= 0 || days < lt ? 'crit' : days < lt + sd ? 'watch' : null;
    if (!lv) continue;
    const ai = aiEval(it);
    const refill = Math.max(0, Math.ceil(rate * (lt + sd) - main - (+r.po || 0)));
    const eta = r.po > 0 ? (etaBy.get('c|' + it.code) || (it.inv_id && etaBy.get('i|' + it.inv_id)) || etaOf({ it, r })) : null;
    const etaD = eta && S.asOf ? Math.round((new Date(eta) - new Date(S.asOf)) / 864e5) : null;
    out.push({ it, r: ai, base: r, key: selKey(it), cf: confOf(it), lv, rate, main, days, lt, sd, refill, eta, etaD,
      poOk: r.po > 0 && etaD !== null && etaD >= 0 && etaD <= days,
      sugg: Math.max(ai.suggestQty || 0, refill), ovr: !!teamOvrOf(it) });
  }
  return out;
}
const MW_COLS = [
  { k: 'lv', label: 'ระดับ', get: x => (x.lv === 'crit' ? 0 : 1) * 1e6 + x.days },
  { k: 'code', label: 'SKU / ชื่อ', get: x => x.it.code },
  { k: 'days', label: '🏭 คลังหลัก (วัน)', num: true, get: x => x.days, title: 'ของในคลังหลัก ÷ อัตราใช้ (Max 3 เดือน +buffer)' },
  { k: 'br', label: '🏬 สาขา', num: true, get: x => +x.base.sohBranch || 0, title: 'ของที่สาขารวมกัน (ดึงคืนได้ก่อนสั่ง ดูแท็บ ⚖️)' },
  { k: 'rate', label: 'ใช้/วัน', num: true, get: x => x.rate },
  { k: 'po', label: 'PO ค้าง · ETA', num: true, get: x => +x.base.po || 0 },
  { k: 'ai', label: '🤖 AI แนะนำ', num: true, get: x => x.r.suggestQty || 0, title: 'aiEval — สูตรเดิม + ค่าพยากรณ์ของโมเดล' },
  { k: 'refill', label: 'เติมคลังหลัก', num: true, get: x => x.refill, title: 'อัตราใช้ × (LT + Safety) − คลังหลัก − PO ค้าง' },
  { k: 'qty', label: 'จะสั่ง', num: true, get: x => mwQty(x) },
  { k: 'val', label: 'มูลค่า', num: true, get: x => mwQty(x) * (+x.it.cost || 0) },
];
const mwQty = x => { const v = MW.qty.get(x.key); return v === undefined ? x.sugg : v; };
function viewMainWatch(el) {
  const _ae = document.activeElement, _keep = _ae && _ae.id === 'mwQ' ? [_ae.selectionStart, _ae.selectionEnd] : null;
  if (!MW.co || !companies().includes(MW.co)) MW.co = S.f.co !== 'ALL' && companies().includes(S.f.co) ? S.f.co : (companies()[0] || 'SLC');
  if (!PT.data[MW.co] && !MW._ld) { MW._ld = true; loadPoTrack(MW.co).catch(() => { PT.data[MW.co] = []; }).then(() => { MW._ld = false; if (location.hash.startsWith('#/mainwatch')) viewMainWatch(el); }); }
  const all = mainWatchRows(MW.co);
  const q = MW.q.trim().toLowerCase();
  const list = all.filter(x => (MW.lv === 'all' || x.lv === MW.lv) && (!MW.zeroBr || (x.main <= 0 && x.base.sohBranch > 0)) && (!MW.noPo || !(x.base.po > 0))
    && (!q || `${x.it.code} ${x.it.inv_id || ''} ${x.it.name} ${x.it.supplier || ''}`.toLowerCase().includes(q)));
  const col = MW_COLS.find(c => c.k === MW.sort) || MW_COLS[0];
  list.sort((a, b) => { const p = col.get(a), q2 = col.get(b); return (p > q2 ? 1 : p < q2 ? -1 : 0) * MW.dir; });
  const nCrit = all.filter(x => x.lv === 'crit').length, nWatch = all.length - nCrit;
  const nZero = all.filter(x => x.main <= 0).length, nZeroBr = all.filter(x => x.main <= 0 && x.base.sohBranch > 0).length;
  const nNoPo = all.filter(x => x.lv === 'crit' && !(x.base.po > 0)).length;
  const selRows = list.filter(x => MW.sel.has(x.key) && mwQty(x) > 0);
  const selV = selRows.reduce((a, x) => a + mwQty(x) * (+x.it.cost || 0), 0);
  const lvTag = x => x.lv === 'crit' ? '<span class="chip lv-red">วิกฤต</span>' : '<span class="chip lv-orange">เฝ้าระวัง</span>';
  el.innerHTML = `
  <div class="page-head"><div><h2>🏭 คลังหลักใกล้หมด</h2>
    <p class="muted">ดูเฉพาะของใน<b>คลังหลัก</b> (ไม่นับสาขา) · อัตราใช้ = ยอดใช้เดือนสูงสุด 3 เดือนล่าสุด ÷30 +buffer · <b class="bad">วิกฤต</b> = คลังหมด/ใช้ได้ไม่ถึง LT · <b>เฝ้าระวัง</b> = ไม่ถึง LT + Safety</p></div>
    <div class="seg" id="mwCo">${companies().map(k => `<button data-k="${k}" class="${MW.co === k ? 'on' : ''}">${esc(COMPANY_LBL[k] || k)}</button>`).join('')}</div></div>
  <div class="kpis">
    <div class="kpi" data-lv="crit" style="cursor:pointer"><div class="n bad">${fmt(nCrit)} <small class="muted">SKU</small></div><div class="l">🔴 วิกฤต · คลังหลักเป็น 0 <b>${fmt(nZero)}</b></div></div>
    <div class="kpi" data-lv="watch" style="cursor:pointer"><div class="n">${fmt(nWatch)} <small class="muted">SKU</small></div><div class="l">🟠 เฝ้าระวัง</div></div>
    <div class="kpi" id="mwZeroK" style="cursor:pointer" title="กดเพื่อกรอง"><div class="n">${fmt(nZeroBr)} <small class="muted">SKU</small></div><div class="l">คลังหมด แต่สาขายังมีของ → ดึงคืน/โอนก่อน</div></div>
    <div class="kpi" id="mwNoPoK" style="cursor:pointer" title="กดเพื่อกรอง"><div class="n bad">${fmt(nNoPo)} <small class="muted">SKU</small></div><div class="l">วิกฤตและยังไม่มี PO ค้าง</div></div>
  </div>
  <div class="toolbar" style="margin-top:12px">
    <div class="seg" id="mwLv">${[['all', 'ทั้งหมด'], ['crit', '🔴 วิกฤต'], ['watch', '🟠 เฝ้าระวัง']].map(([k, l]) => `<button data-k="${k}" class="${MW.lv === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <input id="mwQ" placeholder="ค้นหา SKU / ชื่อ / ผู้ขาย" value="${esc(MW.q)}" style="min-width:220px">
    <label class="chk small"><input type="checkbox" id="mwZero" ${MW.zeroBr ? 'checked' : ''}> คลังหมด แต่สาขามีของ</label>
    <label class="chk small"><input type="checkbox" id="mwNoPo" ${MW.noPo ? 'checked' : ''}> ยังไม่มี PO ค้าง</label>
    <span class="small muted">${fmt(list.length)} รายการ</span>
    ${isPlanner() ? `<button class="btn btn-primary btn-sm" id="mwSend" ${selRows.length ? '' : 'disabled'} style="margin-left:auto">🛒 ส่งเข้าคิว PR ${fmt(selRows.length)} รายการ${selRows.length ? ' · ' + fmtBaht(selV) : ''}</button>` : ''}</div>
  <div class="card"><div class="tbl-wrap"><table id="mwTbl"><thead><tr>${isPlanner() ? '<th><input type="checkbox" id="mwAll" title="เลือกทั้งหมดที่เห็น"></th>' : ''}${MW_COLS.map(c => `<th class="sortable${c.num ? ' num' : ''}" data-k="${c.k}"${c.title ? ` title="${esc(c.title)}"` : ''}>${esc(c.label)}${MW.sort === c.k ? (MW.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr></thead><tbody>
    ${list.slice(0, 500).map(x => { const it = x.it, b = x.base, uom = esc(it.uom || ''), qv = mwQty(x);
      return `<tr class="row" data-key="${x.key}">
      ${isPlanner() ? `<td class="nodrawer"><input type="checkbox" class="mw-sel" data-k="${esc(x.key)}" ${MW.sel.has(x.key) ? 'checked' : ''}></td>` : ''}
      <td>${lvTag(x)}${x.ovr ? '<br><span class="tag" title="ทีมใส่หมายเหตุ ปกติ/HOLD ไว้">📝 ทีมยกเว้น</span>' : ''}</td>
      <td class="name"><b>${esc(it.code)}</b> <span class="tag">${esc(it.whs)}</span><br><span class="small muted">${esc(it.name)}</span>${it.supplier ? `<br><span class="small muted">${esc(it.supplier)}</span>` : ''}</td>
      <td class="num ${x.main <= 0 ? 'bad' : ''}"><b>${fmt(x.days)}</b> <span class="small muted">/ LT ${fmt(x.lt)}${x.sd ? ' +S ' + fmt(x.sd) : ''}</span><br><span class="small muted">${fmt(x.main)} ${uom} · หมด ${esc(fmtDate(new Date(new Date(S.asOf || Date.now()).getTime() + x.days * 864e5)))}</span></td>
      <td class="num">${b.sohBranch > 0 ? `<b>${fmt(b.sohBranch)}</b> ${uom}${b.hoard ? '<br><span class="small">⚖️ ดึงคืนได้ ' + fmt(b.hoard.move) + '</span>' : ''}` : '<span class="muted">0</span>'}</td>
      <td class="num">${fmt(x.rate, 2)}</td>
      <td class="num">${b.po > 0 ? `<b>${fmt(b.po)}</b> ${uom}<br><span class="small ${x.etaD !== null && x.etaD < 0 ? 'bad' : x.poOk ? '' : 'bad'}">${x.eta ? (x.etaD < 0 ? 'เลยกำหนด ' + fmt(-x.etaD) + ' วัน' : 'ETA ' + esc(fmtDate(x.eta)) + (x.poOk ? ' ✓ ทัน' : ' ✗ ไม่ทัน')) : 'ไม่ทราบ ETA'}</span>` : '<span class="bad">–</span>'}</td>
      <td class="num">${fmt(x.r.suggestQty || 0)}<br><span class="small muted" title="${esc(x.cf.why)}">${x.cf.k === 'high' ? 'มั่นใจสูง' : x.cf.k === 'mid' ? 'มั่นใจกลาง' : x.cf.k === 'low' ? 'มั่นใจต่ำ' : 'ไม่มีพยากรณ์'}</span></td>
      <td class="num">${fmt(x.refill)}</td>
      <td class="num nodrawer">${isPlanner() ? `<input type="number" class="mw-qty" data-k="${esc(x.key)}" min="0" step="1" value="${qv}" style="width:76px;text-align:right">` : fmt(qv)} <span class="small muted">${uom}</span></td>
      <td class="num">${fmtBaht(qv * (+it.cost || 0))}</td></tr>`; }).join('') || `<tr><td colspan="${MW_COLS.length + 1}" class="muted">ไม่มีรายการ 🎉</td></tr>`}
    ${list.length > 500 ? `<tr><td colspan="${MW_COLS.length + 1}" class="muted">แสดง 500 จาก ${fmt(list.length)} — ค้นหาเพื่อกรอง</td></tr>` : ''}
  </tbody></table></div></div>
  <div class="callout" style="margin-top:12px"><b>วิธีคิด</b>: คลังหลัก (วัน) = ของในคลังหลัก ÷ อัตราใช้ (Max รายเดือน 3 เดือนล่าสุด ÷30 × ${fmt(100 + (S.global.covBuffer ?? 20))}%) ·
    LT = Lead time วางแผน (รวม LT buffer) · S = Safety (วัน) · <b>AI แนะนำ</b> = ยอดเสนอซื้อของ AI (สูตรเดิม + ค่าพยากรณ์ — อาจเป็น 0 ถ้าสูตรนับของที่สาขารวมไว้)
    · <b>เติมคลังหลัก</b> = อัตราใช้ × (LT + S) − คลังหลัก − PO ค้าง · จะสั่ง (ตั้งต้น) = ค่าที่มากกว่า · <b>ไม่เปลี่ยนสี/Status หลัก</b> · ก่อนสั่ง ดูคอลัมน์ 🏬 สาขา — ถ้ามีของ โอนคืนเข้าคลังก่อนถูกกว่า</div>`;
  $('#mwCo', el).onclick = e => { const k = e.target.dataset.k; if (!k) return; MW.co = k; MW.sel.clear(); viewMainWatch(el); };
  $('#mwLv', el).onclick = e => { const k = e.target.dataset.k; if (!k) return; MW.lv = k; viewMainWatch(el); };
  $$('.kpi[data-lv]', el).forEach(k => k.onclick = () => { MW.lv = MW.lv === k.dataset.lv ? 'all' : k.dataset.lv; viewMainWatch(el); });
  $('#mwZeroK', el).onclick = () => { MW.zeroBr = !MW.zeroBr; viewMainWatch(el); };
  $('#mwNoPoK', el).onclick = () => { MW.noPo = !MW.noPo; if (MW.noPo) MW.lv = 'crit'; viewMainWatch(el); };
  $('#mwZero', el).onchange = e => { MW.zeroBr = e.target.checked; viewMainWatch(el); };
  $('#mwNoPo', el).onchange = e => { MW.noPo = e.target.checked; viewMainWatch(el); };
  $('#mwQ', el).oninput = e => { MW.q = e.target.value; if (e.isComposing) return; clearTimeout(MW._qt); MW._qt = setTimeout(() => { if ($('#mwQ', el)) viewMainWatch(el); }, 150); };
  $('#mwQ', el).addEventListener('compositionend', e => { MW.q = e.target.value; viewMainWatch(el); });
  if (_keep) { const i = $('#mwQ', el); i.focus(); try { i.setSelectionRange(_keep[0], _keep[1]); } catch { } }
  bindSortTh($('#mwTbl', el), MW, () => viewMainWatch(el));
  $$('.nodrawer', el).forEach(td => td.onclick = e => e.stopPropagation());
  $$('.mw-sel', el).forEach(cb => cb.onchange = () => { cb.checked ? MW.sel.add(cb.dataset.k) : MW.sel.delete(cb.dataset.k); viewMainWatch(el); });
  $$('.mw-qty', el).forEach(i => i.onchange = () => { MW.qty.set(i.dataset.k, Math.max(0, Math.round(+i.value || 0))); MW.sel.add(i.dataset.k); viewMainWatch(el); });
  const ca = $('#mwAll', el); if (ca) { ca.checked = list.length > 0 && list.every(x => MW.sel.has(x.key)); ca.onchange = () => { list.forEach(x => ca.checked ? MW.sel.add(x.key) : MW.sel.delete(x.key)); viewMainWatch(el); }; }
  $$('tr[data-key]', el).forEach(r => r.onclick = () => openDrawer(r.dataset.key));
  const sb = $('#mwSend', el); if (sb) sb.onclick = () => {
    for (const x of selRows) PR.qty.set(x.key, mwQty(x));     // confirmSendPr อ่านจำนวนจาก PR.qty (ล้างให้หลังส่ง)
    confirmSendPr(el, selRows, () => { MW.sel.clear(); MW.qty.clear(); viewMainWatch(el); });
  };
}

/* ==========================================================================
   🚚 Tracking PO (10 พ.ย. 2569 · เจ้าของ: "Tracking PO ที่กำลังจะเข้ามา, PO ที่ Late ทำเป็นตาราง และเส้น timeframe เอาไปคุยกับคลังกับจัดซื้อ")
   ข้อมูล: GET /api/open-pos?company= (บรรทัด PO×SKU ที่ยังรับไม่ครบ — ชุดเดียวกับการ์ด 🚚 PO ค้าง) + /api/po-received (ทีมแจ้งรับแล้ว)
   จับกับ SKU (S.rows) ด้วย code/inv_id → ชื่อ/หน่วย/ต้นทุน/วันของหมด (r.covPeak.runOut ถ้ามี ไม่งั้น r.runOut)
   สถานะตาม ETA เทียบวันนี้ (เวลาไทย): late / ≤7 / ≤14 / ≤30 / >30 / ไม่มี ETA · ⚠ ของหมดก่อนของมา = วันของหมด < ETA
   Timeline (Gantt): แถบ วันสั่ง → ETA · เลยกำหนดแล้วแถบแดงยืดถึงวันนี้ · เส้นวันนี้ · ◆ วันของหมด · ช่วง ±30/60/90 วัน
   Export: ปุ่ม Excel มุมบนของทุกหน้า (exportPageXlsx เก็บทุก <table> — ตารางราย PO + สรุปผู้ขาย)
   ========================================================================== */
const PT = { co: null, data: {}, recv: {}, f: 'open', q: '', vendor: '', win: 60, sort: 'eta', dir: 1, gantt: true };
const PT_ST = { late: { l: 'เลยกำหนด', c: 'lv-red' }, d7: { l: 'เข้าใน 7 วัน', c: 'lv-orange' }, d14: { l: 'เข้าใน 14 วัน', c: 'lv-yellow' }, d30: { l: 'เข้าใน 30 วัน', c: 'lv-green' }, later: { l: 'เกิน 30 วัน', c: 'lv-blue' }, none: { l: 'ไม่มี ETA', c: 'lv-grey' } };
async function loadPoTrack(co) {
  const [po, rc] = await Promise.all([api('/api/open-pos?company=' + encodeURIComponent(co)), api('/api/po-received?company=' + encodeURIComponent(co)).catch(() => [])]);
  PT.data[co] = po || []; PT.recv[co] = rc || [];
  try { await loadPrLog(); } catch (e) { console.warn('loadPrLog', e); }   // 📝 PR ที่เปิดแล้ว
}
function poTrackRows(co) {
  const today = thTodayISO(), t0 = Date.parse(today + 'T00:00:00Z');
  const byCode = new Map(), byInv = new Map();
  for (const x of S.rows) { if ((x.it.company || 'SLC') !== co) continue; if (x.it.code && !byCode.has(x.it.code)) byCode.set(x.it.code, x); if (x.it.inv_id && !byInv.has(x.it.inv_id)) byInv.set(x.it.inv_id, x); }
  const rcv = new Map(); for (const m of PT.recv[co] || []) { const k = m.po + '|' + (m.code || m.inv_id); rcv.set(k, (rcv.get(k) || 0) + (+m.qty || 0)); }
  return (PT.data[co] || []).map(o => {
    const x = (o.code && byCode.get(o.code)) || (o.inv_id && byInv.get(o.inv_id)) || null;
    const eta = o.date_planned ? String(o.date_planned).slice(0, 10) : null;
    const od = o.date_order ? String(o.date_order).slice(0, 10) : null;
    const d = eta ? Math.round((Date.parse(eta + 'T00:00:00Z') - t0) / 864e5) : null;
    const st = d === null ? 'none' : d < 0 ? 'late' : d <= 7 ? 'd7' : d <= 14 ? 'd14' : d <= 30 ? 'd30' : 'later';
    const runOut = x ? (x.r.covPeak ? x.r.covPeak.runOut.toISOString().slice(0, 10) : x.r.runOut) : null;
    const qty = o.outstanding === null || o.outstanding === undefined ? null : +o.outstanding;
    return { o, x, eta, od, d, st, runOut, qty, recv: rcv.get(o.po + '|' + (o.code || o.inv_id)) || 0,
      outFirst: !!(runOut && eta && runOut < eta), val: qty !== null && x ? qty * (+x.it.cost || 0) : null };
  });
}
/* ==========================================================================
   🔎 ค้นหา PR / PO + Timeline (18 พ.ย. 2569 · เจ้าของ: "Search หา PO/PR number ดู Timeline จาก PR ถึงส่งของจนจบ ใช้เวลาตั้งแต่วันไหนถึงวันไหน
   Approve โดยใคร รวมกี่วัน — อยากรู้ว่ามันไปติดตรงไหน จากใคร วันไหน เวลาไหน")
   ข้อมูลสดจาก Odoo ผ่านบอท (GET /api/doc-trace → บอท /api/doc_trace · odoo/doc_trace.py) · เวลาไทย · ไม่เก็บลงฐาน dp
   ========================================================================== */
const DT = { q: '', data: null, loading: false, err: '', key: '', wait: '' };
/* 14 ธ.ค. 2569 — เรียกบอท (ค้นหา PR/PO · สินค้านี้สั่งไปหรือยัง) แล้ว "รอให้เอง" ถ้าบอทไม่ว่าง (503 / busy) — ลองใหม่อัตโนมัติ 4 ครั้ง (5 · 10 · 15 · 20 วิ)
   เดิมขึ้นข้อความ "รอ 1–2 นาทีแล้วกดค้นหาอีกครั้ง" ให้คนกดเอง · onWait(n, msg) ใช้โชว์สถานะ · alive() = false เมื่อคนค้นคำใหม่แล้ว (เลิกรอของเก่า) */
async function botCall(path, onWait, alive = () => true) {
  const waits = [5000, 10000, 15000, 20000], sleep = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; ; i++) {
    let r;
    try { r = await fetch(path, { credentials: 'same-origin' }); }
    catch (e) { if (i < 2 && alive()) { onWait && onWait(i + 1, 'เชื่อมต่อ dp ไม่ได้ชั่วคราว'); await sleep(3000); continue; } throw new Error('เชื่อมต่อ dp ไม่ได้ — หน้าต่าง Start-Dashboard ยังเปิดอยู่ไหม'); }
    if (r.status === 401) { showLogin(); throw new Error('unauthorized'); }
    const j = await r.json().catch(() => ({ error: `HTTP ${r.status}` }));
    if ((r.status === 503 || j.busy) && i < waits.length && alive()) { onWait && onWait(i + 1, j.error || 'บอทไม่ว่าง'); await sleep(waits[i]); if (!alive()) return { stale: true }; continue; }
    if (!r.ok && !j.error) j.error = r.statusText || `HTTP ${r.status}`;
    return j;
  }
}
const DT_KIND = { PR: ['📝 PR', '#2eaeca'], PO: ['🧾 PO', '#8e5cd9'], GR: ['📦 รับของ', '#12a36b'], BILL: ['💵 บิล', '#f07b4f'] };
const dtRecent = () => { try { return JSON.parse(localStorage.getItem('dp-dt-recent') || '[]'); } catch { return []; } };
const dtGap = h => h === null || h === undefined ? '' : h < 1 ? `${fmt(h * 60, 0)} นาที` : h < 48 ? `${fmt(h, 1)} ชม.` : `${fmt(h / 24, 1)} วัน`;
async function dtRun(el, q, pick) {
  q = String(q || '').trim(); if (q.length < 3) { toast('พิมพ์เลข PR/PO อย่างน้อย 3 ตัวอักษร'); return; }
  const key = q + '|' + (pick || '') + '|' + Date.now();
  DT.q = q; DT.loading = true; DT.err = ''; DT.wait = ''; DT.key = key; viewDocTrace(el, true);
  const alive = () => DT.key === key;
  try {
    const d = await botCall(`/api/doc-trace?q=${encodeURIComponent(q)}${pick ? '&pick=' + encodeURIComponent(pick) : ''}`,
      (n, msg) => { if (!alive()) return; DT.wait = `⏳ ${msg} · ลองใหม่ให้อัตโนมัติ (ครั้งที่ ${n}/4) ไม่ต้องกดซ้ำ`; if (location.hash.startsWith('#/doctrace')) viewDocTrace(el, true); }, alive);
    if (!alive() || d.stale) return;
    DT.data = d; DT.err = d && d.error ? d.error : ''; DT.wait = '';
    if (d && !d.error && d.selected) { try { const r = dtRecent().filter(x => x !== d.selected.name); r.unshift(d.selected.name); localStorage.setItem('dp-dt-recent', JSON.stringify(r.slice(0, 10))); } catch { } }
  } catch (e) { if (!alive()) return; DT.data = null; DT.err = e.message || String(e); DT.wait = ''; }
  DT.loading = false;
  if (location.hash.startsWith('#/doctrace')) viewDocTrace(el, true);
}
// 18 พ.ย. 2569: เส้น Timeline เดียว PR เปิด → อนุมัติครบ → เปิด PO → ยืนยัน PO → รับของครั้งแรก → รับครบ · รวมกี่วัน · ตอนนี้อยู่ขั้นไหน (เจ้าของ: เอาแค่ ขั้นตอน + Timeline เหตุการณ์ + เส้นนี้)
function dtLine(d) {
  const M = d.milestones || {}, nodes = [['pr_create', 'เปิด PR'], ['pr_approved', 'อนุมัติ PR ครบ'], ['po_create', 'เปิด PO'], ['po_confirm', 'ยืนยัน PO'], ['gr_first', 'รับของครั้งแรก'], ['gr_last', 'รับของครบ']];
  const dOf = s => s ? Date.parse(s.replace(' ', 'T') + ':00+07:00') : null;
  const cur = nodes.findIndex(([k]) => !M[k]);
  const waits = d.stuck && d.stuck.waiting && d.stuck.waiting.length ? d.stuck.waiting.map(w => `${esc(w.user || '?')}${w.what ? ' (' + esc(w.what) + ')' : ''}`).join(', ') : '';
  let prevT = null;
  const cells = nodes.map(([k, l], i) => {
    const m = M[k], tt = m ? dOf(m.th) : null, gap = tt && prevT ? (tt - prevT) / 864e5 : null; if (tt) prevT = tt;
    const done = !!m, isCur = i === cur;
    const dot = `<div style="width:22px;height:22px;border-radius:50%;margin:0 auto;border:3px solid ${done ? '#12a36b' : isCur ? '#e0475b' : '#c9d6da'};background:${done ? '#12a36b' : isCur ? '#fff' : '#fff'};${isCur ? 'box-shadow:0 0 0 5px rgba(224,71,91,.18)' : ''};display:flex;align-items:center;justify-content:center;color:#fff;font-size:12px;font-weight:700">${done ? '✓' : ''}</div>`;
    return `<div style="flex:1;min-width:110px;text-align:center;position:relative">
      ${i ? `<div style="position:absolute;top:10px;right:50%;width:100%;height:3px;background:${done ? '#12a36b' : '#dfe8eb'};z-index:0"></div>` : ''}
      ${i && gap !== null ? `<div class="small" style="position:absolute;top:-16px;right:calc(50% + 6px);width:calc(100% - 12px);text-align:center;font-weight:700;color:#155f70">${fmt(gap, 1)} ว.</div>` : ''}
      <div style="position:relative;z-index:1">${dot}</div>
      <div style="margin-top:6px;font-weight:700;${isCur ? 'color:#e0475b' : done ? '' : 'color:var(--muted,#8a9aa0)'}">${esc(l)}</div>
      <div class="small muted">${m ? esc(m.th) : isCur ? '<b class="bad">กำลังรอ</b>' : '–'}</div>
      ${m && m.who ? `<div class="small">${esc(m.who)}</div>` : ''}
      ${isCur && waits ? `<div class="small bad">รอ ${waits}</div>` : ''}</div>`;
  }).join('');
  const now = cur < 0 ? 'จบแล้ว — รับของครบ' : `${esc(nodes[cur][1])}${d.stuck && d.stuck.state ? ` · ${esc(d.stuck.doc)} สถานะ ${esc(d.stuck.state)}` : ''}${d.stuck && d.stuck.days != null ? ` · ค้างมา ${d.stuck.days} วัน` : ''}`;
  return `<div class="card" style="margin-top:12px"><h3>🧭 เปิด PR → รับของเข้า <span class="small muted">(${esc(d.selected.kind)} ${esc(d.selected.name)})</span>
      <span style="float:right;font-size:15px">รวม <b class="${d.finished ? '' : 'bad'}">${d.total_days ?? '–'} วัน</b> ${d.finished ? '' : '<span class="small muted">(นับถึงตอนนี้)</span>'}</span></h3>
    <div class="small" style="margin:2px 0 18px">ตอนนี้: <b style="color:${cur < 0 ? '#12a36b' : '#e0475b'}">${now}</b> · เริ่ม ${esc(d.start_th || '–')}${d.finished ? ' · จบ ' + esc(d.end_th) : ''}</div>
    <div style="overflow-x:auto"><div style="display:flex;min-width:680px;padding-top:14px">${cells}</div></div></div>`;
}
function viewDocTrace(el, internal) {
  const hq = decodeURIComponent((location.hash.split('?q=')[1] || '').split('&')[0] || '');
  if (!internal && hq && hq !== DT.q) { dtRun(el, hq); return; }
  const d = DT.data, rec = dtRecent();
  const evs = d && d.events ? d.events : [], maxGap = evs.reduce((m, e) => Math.max(m, e.gap_h || 0), 0);
  const stepsW = d && d.steps ? d.steps.map(s => ({ ...s, w: s.days ?? s.open_days ?? 0 })) : [];
  const sumW = stepsW.reduce((a, s) => a + s.w, 0) || 1;
  const segCol = ['#2eaeca', '#f0b429', '#8e5cd9', '#12a36b', '#7fd1a8'];
  el.innerHTML = `
  <div class="page-head"><div><h2>🔎 ค้นหา PR / PO — Timeline</h2>
    <p class="muted">พิมพ์เลข PR หรือ PO (บางส่วนได้) ดูทั้งสาย PR → อนุมัติ → PO → ยืนยัน → รับของ → บิล ว่าใช้กี่วัน ใครกดเมื่อไร และตอนนี้ติดที่ใคร · ข้อมูลสดจาก Odoo ผ่านบอท (ต้องเปิด RUN.bat)</p></div></div>
  <div class="toolbar"><input id="dtQ" placeholder="เช่น PR2611-0010 หรือ PO2611-0146" value="${esc(DT.q)}" style="min-width:300px;font-size:15px">
    <button class="btn btn-primary" id="dtGo" ${DT.loading ? 'disabled' : ''}>${DT.loading ? '⏳ กำลังค้นใน Odoo…' : '🔎 ค้นหา'}</button>
    ${rec.length ? `<span class="small muted">ล่าสุด:</span> ${rec.map(x => `<button class="btn btn-sm btn-ghost dt-rec" data-q="${esc(x)}">${esc(x)}</button>`).join('')}` : ''}</div>
  ${DT.wait && DT.loading ? `<div class="callout" style="margin-top:12px;border-left-color:#f0b429">${esc(DT.wait)}</div>` : ''}
  ${!DT.loading && DT.data && (DT.data.partial || []).length ? `<div class="callout" style="margin-top:12px;border-left-color:#f0b429">⚠ Odoo ตอบช้าบางส่วน ข้ามไปก่อน: ${esc(DT.data.partial.join(' · '))} — Timeline อาจขาดชื่อคนกด/เวลาอนุมัติบางขั้น · กด ค้นหา อีกครั้งเพื่อลองเติม</div>` : ''}
  ${DT.err ? `<div class="callout" style="margin-top:12px;border-left-color:var(--critical,#e0475b)">⚠ ${esc(DT.err)} <button class="btn btn-sm" id="dtRetry" style="margin-left:8px">↻ ลองใหม่</button></div>` : ''}
  ${d && d.need_pick ? `<div class="card" style="margin-top:12px"><h3>เจอหลายเอกสาร — เลือกใบที่จะดู</h3><div style="display:flex;flex-wrap:wrap;gap:6px">${d.matches.map(m => `<button class="btn btn-sm dt-pick" data-pick="${esc(m.model + ':' + m.id)}">${esc(m.kind)} <b>${esc(m.name)}</b> <span class="small muted">${esc(m.state || '')} · ${esc(m.created_th || '')}</span></button>`).join('')}</div></div>` : ''}
  ${d && d.selected ? `
  ${dtLine(d)}
  <div class="card" style="margin-top:12px"><h3>⏱️ แต่ละขั้นใช้กี่วัน <span class="small muted">(ความยาวแถบ = สัดส่วนเวลา · ขั้นที่ยังไม่จบ = นับถึงตอนนี้ ลายทาง)</span></h3>
    <div style="display:flex;height:30px;border-radius:8px;overflow:hidden;margin:6px 0 10px">${stepsW.map((s, i) => `<div title="${esc(s.label)}: ${s.days ?? s.open_days ?? '–'} วัน" style="flex:${Math.max(s.w, sumW * 0.04)};background:${segCol[i % 5]};${s.days === null ? 'background-image:repeating-linear-gradient(45deg,rgba(255,255,255,.35) 0 6px,transparent 6px 12px);' : ''}color:#fff;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;white-space:nowrap;overflow:hidden">${s.days ?? s.open_days ?? '–'} ว.</div>`).join('')}</div>
    <div class="tbl-wrap"><table><thead><tr><th>ขั้น</th><th>ตั้งแต่</th><th>ถึง</th><th class="num">วัน</th></tr></thead><tbody>
      ${stepsW.map((s, i) => `<tr><td><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${segCol[i % 5]}"></i> ${esc(s.label)}</td><td>${esc(s.from_th || '–')}</td><td>${s.to_th ? esc(s.to_th) : '<span class="bad">ยังไม่ถึง</span>'}</td><td class="num">${s.days !== null ? `<b>${s.days}</b>` : s.open_days !== null ? `<b class="bad">${s.open_days}+</b>` : '–'}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">ไม่มีข้อมูลขั้นตอน</td></tr>'}
    </tbody></table></div></div>
  <div class="card" style="margin-top:12px"><h3>🗓️ Timeline ทุกเหตุการณ์ <span class="small muted">(เวลาไทย · แถวแดง = ช่วงรอนานสุด)</span></h3><div class="tbl-wrap"><table id="dtTbl"><thead><tr><th>วัน-เวลา</th><th>เอกสาร</th><th>เหตุการณ์</th><th>โดย</th><th class="num">ห่างจากก่อนหน้า</th></tr></thead><tbody>
    ${evs.map(e => `<tr style="${maxGap > 0 && e.gap_h === maxGap ? 'background:rgba(224,71,91,.08)' : ''}"><td style="white-space:nowrap">${esc(e.th)}</td><td><span class="tag" style="background:${DT_KIND[e.kind]?.[1] || '#999'};color:#fff">${esc(e.kind)}</span> ${esc(e.doc)}</td><td>${esc(e.label)}${e.extra ? ` <span class="small muted">${esc(e.extra)}</span>` : ''}</td><td>${e.who ? `<b>${esc(e.who)}</b>` : '<span class="muted">–</span>'}</td><td class="num ${maxGap > 0 && e.gap_h === maxGap ? 'bad' : ''}">${esc(dtGap(e.gap_h))}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">ไม่มีเหตุการณ์</td></tr>'}
  </tbody></table></div><p class="small muted" style="margin-top:6px">ผู้กด = ผู้เขียนข้อความเปลี่ยนสถานะใน chatter ของ Odoo · ถ้าว่าง = Odoo ไม่ได้บันทึกประวัติขั้นนั้น (ใช้วันที่จากเอกสารแทน)</p></div>` : (!DT.loading && !DT.err && !d ? '<p class="muted" style="padding:16px">พิมพ์เลข PR/PO แล้วกด ค้นหา · กดเลข PR/PO ในแท็บ Tracking PO / การ์ด PR ในหน้า SKU ก็มาที่นี่ได้</p>' : '')}`;
  const go = () => { const v = $('#dtQ', el).value.trim(); if (location.hash !== '#/doctrace?q=' + encodeURIComponent(v)) history.replaceState(null, '', '#/doctrace?q=' + encodeURIComponent(v)); dtRun(el, v); };
  $('#dtGo', el).onclick = go;
  const _rt = $('#dtRetry', el); if (_rt) _rt.onclick = go;
  $('#dtQ', el).onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) go(); };
  $$('.dt-rec', el).forEach(b => b.onclick = () => { $('#dtQ', el).value = b.dataset.q; go(); });
  $$('.dt-pick', el).forEach(b => b.onclick = () => dtRun(el, DT.q, b.dataset.pick));
  if (!DT.loading && !d) $('#dtQ', el).focus();
}
/* ==========================================================================
   📦 สินค้านี้สั่งไปหรือยัง (18 พ.ย. 2569 · เจ้าของ: "Search ชื่อ Product แล้วรู้เลยว่ามีเปิด PR ไปไหม เป็น PO ยัง
   เช่น Nabota 200 U แล้วรู้เลยว่า Lot ล่าสุดเข้ามาครบแล้ว จะสั่งใหม่ก็เปิดเพิ่ม")
   สดจาก Odoo ผ่านบอท (GET /api/prod-trace → บอท /api/product_trace · odoo/doc_trace.product_trace) · ย้อนหลัง 365 วัน (เลือกได้)
   ========================================================================== */
const PT2 = { q: '', days: 365, data: null, loading: false, err: '', wait: '', key: '' };
const PT2_V = { po_open: '#2eaeca', po_wait: '#f0b429', pr_open: '#f07b4f', clear: '#12a36b', none: '#8a9aa0' };
async function pt2Run(el, q, pick) {
  q = String(q || '').trim(); if (q.length < 2 && !pick) { toast('พิมพ์ชื่อหรือรหัสสินค้าอย่างน้อย 2 ตัวอักษร'); return; }
  const key = q + '|' + (pick || '') + '|' + Date.now(), alive = () => PT2.key === key;
  PT2.q = q; PT2.loading = true; PT2.err = ''; PT2.wait = ''; PT2.key = key; viewProdTrace(el, true);
  try {
    const d = await botCall(`/api/prod-trace?q=${encodeURIComponent(q)}&days=${PT2.days}${pick ? '&pick=' + encodeURIComponent(pick) : ''}`,
      (n, msg) => { if (!alive()) return; PT2.wait = `⏳ ${msg} · ลองใหม่ให้อัตโนมัติ (ครั้งที่ ${n}/4) ไม่ต้องกดซ้ำ`; if (location.hash.startsWith('#/prodtrace')) viewProdTrace(el, true); }, alive);
    if (!alive() || d.stale) return;
    PT2.data = d; PT2.err = d && d.error ? d.error : ''; PT2.wait = '';
  } catch (e) { if (!alive()) return; PT2.data = null; PT2.err = e.message || String(e); PT2.wait = ''; }
  PT2.loading = false; if (location.hash.startsWith('#/prodtrace')) viewProdTrace(el, true);
}
function pt2Sku(p) {   // จับคู่สินค้า Odoo กับ SKU ใน dp (inv_id = default_code · code = ref_old_id) → ปุ่มเปิดหน้า SKU (มีปุ่มเปิด PR)
  if (!p) return null;
  return S.rows.find(x => (p.code && x.it.inv_id === p.code) || (p.ref && x.it.code === p.ref) || (p.code && x.it.code === p.code)) || null;
}
function viewProdTrace(el, internal) {
  const hq = decodeURIComponent((location.hash.split('?q=')[1] || '').split('&')[0] || '');
  if (!internal && hq && hq !== PT2.q) { pt2Run(el, hq); return; }
  const d = PT2.data, dl = uniq(S.items.map(it => it.name).filter(Boolean)).slice(0, 4000);
  const docLnk = n => `<a href="#/doctrace?q=${encodeURIComponent(n)}" title="🔎 ดู Timeline เอกสารนี้"><b>${esc(n)}</b></a>`;
  const sku = d && d.product ? pt2Sku(d.product) : null;
  el.innerHTML = `
  <div class="page-head"><div><h2>📦 สินค้านี้สั่งไปหรือยัง</h2>
    <p class="muted">พิมพ์ชื่อหรือรหัสสินค้า (เช่น Nabota 200) → ดูว่ามี PR / PO ค้างไหม · ของเข้าครั้งล่าสุดเมื่อไร Lot อะไร · ควรเปิด PR ใหม่หรือยัง · ข้อมูลสดจาก Odoo ผ่านบอท (ต้องเปิด RUN.bat)</p></div></div>
  <div class="toolbar"><input id="ptQ2" list="ptDl" placeholder="ชื่อหรือรหัสสินค้า เช่น Nabota 200 U" value="${esc(PT2.q)}" style="min-width:340px;font-size:15px"><datalist id="ptDl">${dl.map(n => `<option value="${esc(n)}"></option>`).join('')}</datalist>
    <select id="ptDays">${[90, 180, 365, 730].map(n => `<option value="${n}" ${PT2.days === n ? 'selected' : ''}>ย้อนหลัง ${n} วัน</option>`).join('')}</select>
    <button class="btn btn-primary" id="ptGo2" ${PT2.loading ? 'disabled' : ''}>${PT2.loading ? '⏳ กำลังค้นใน Odoo…' : '🔎 ค้นหา'}</button></div>
  ${PT2.wait && PT2.loading ? `<div class="callout" style="margin-top:12px;border-left-color:#f0b429">${esc(PT2.wait)}</div>` : ''}
  ${PT2.err ? `<div class="callout" style="margin-top:12px;border-left-color:var(--critical,#e0475b)">⚠ ${esc(PT2.err)} <button class="btn btn-sm" id="ptRetry" style="margin-left:8px">↻ ลองใหม่</button></div>` : ''}
  ${d && d.need_pick ? `<div class="card" style="margin-top:12px"><h3>เจอหลายสินค้า — เลือกตัวที่จะดู</h3><div style="display:flex;flex-direction:column;gap:4px">${d.matches.map(m => `<button class="btn btn-sm pt-pick" data-pick="${m.id}" style="text-align:left;justify-content:flex-start"><b>${esc(m.name || '')}</b> <span class="small muted">${esc([m.code, m.ref, m.uom, m.company].filter(Boolean).join(' · '))}</span></button>`).join('')}</div></div>` : ''}
  ${d && d.product ? `
  <div class="card" style="margin-top:12px;border-left:5px solid ${PT2_V[d.verdict.k] || '#999'}">
    <div style="display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap"><div style="flex:1;min-width:260px">
      <h3 style="margin:0 0 4px">${esc(d.product.name || '')} <span class="small muted">${esc(d.product.code || '')}${d.product.uom ? ' · ' + esc(d.product.uom) : ''}</span></h3>
      <div style="font-size:16px;font-weight:700;color:${PT2_V[d.verdict.k] || 'inherit'}">${esc(d.verdict.txt)}</div>
      <div class="small muted" style="margin-top:4px">ย้อนหลัง ${fmt(d.days)} วัน · PR ${fmt(d.prs.length)} · PO ${fmt(d.pos.length)} · รับของ ${fmt(d.receipts.length)} ครั้ง · ข้อมูล ณ ${esc(d.generated_th || '')}</div></div>
      ${sku ? `<div><button class="btn btn-primary" id="ptOpenSku">📋 เปิดหน้า SKU (เปิด PR ได้)</button><div class="small muted" style="margin-top:4px">${chip(sku.r.level)} พร้อมใช้ ${fmt(sku.r.available)} · PO ค้าง ${fmt(sku.r.po)}</div></div>` : '<div class="small muted">ไม่พบ SKU นี้ใน dp</div>'}</div></div>
  <div class="card" style="margin-top:12px"><h3>📝 PR <span class="small muted">(${fmt(d.prs.length)} ใบ · ใหม่ → เก่า)</span></h3><div class="tbl-wrap"><table><thead><tr><th>เลข PR</th><th>เปิดเมื่อ</th><th>โดย</th><th class="num">จำนวน</th><th>สถานะ PR</th><th>ผล</th></tr></thead><tbody>
    ${d.prs.map(r => `<tr style="${r.open ? 'background:rgba(240,123,79,.08)' : ''}"><td>${docLnk(r.name)}</td><td>${esc(r.created_th)}</td><td class="small">${esc(r.by || '–')}</td><td class="num">${r.qty != null ? fmt(r.qty) : '–'}</td><td class="small">${esc(r.state_lbl || '')}</td><td class="small ${r.open ? 'bad' : ''}">${esc(r.status)}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">ไม่มี PR ในช่วงนี้</td></tr>'}
  </tbody></table></div></div>
  <div class="card" style="margin-top:12px"><h3>🧾 PO <span class="small muted">(${fmt(d.pos.length)} บรรทัด · ใหม่ → เก่า)</span></h3><div class="tbl-wrap"><table><thead><tr><th>เลข PO</th><th>วันสั่ง</th><th>ผู้ขาย</th><th class="num">สั่ง</th><th class="num">รับแล้ว</th><th class="num">ค้างรับ</th><th>นัดส่ง</th><th>ผล</th></tr></thead><tbody>
    ${d.pos.map(r => `<tr style="${r.open ? 'background:rgba(46,174,202,.08)' : ''}"><td>${docLnk(r.name)}</td><td>${esc(r.date_th)}</td><td class="small">${esc(r.vendor || '–')}</td><td class="num">${fmt(r.ordered)} <span class="small muted">${esc(r.uom || '')}</span></td><td class="num">${fmt(r.received)}</td><td class="num ${r.outstanding > 0 ? 'bad' : ''}">${r.outstanding > 0 ? fmt(r.outstanding) : '–'}</td><td class="small">${esc(r.planned_th || '–')}</td><td class="small ${r.open ? 'bad' : ''}">${esc(r.status)}</td></tr>`).join('') || '<tr><td colspan="8" class="muted">ไม่มี PO ในช่วงนี้</td></tr>'}
  </tbody></table></div></div>
  <div class="card" style="margin-top:12px"><h3>📦 ของเข้าคลัง (รับของ) <span class="small muted">(ล่าสุดก่อน · สูงสุด 50 ครั้ง)</span></h3><div class="tbl-wrap"><table><thead><tr><th>วันที่รับ</th><th class="num">จำนวน</th><th>Lot</th><th>ใบรับ</th><th>จาก (PO)</th><th>เข้าคลัง</th></tr></thead><tbody>
    ${d.receipts.map((r, i) => `<tr style="${i === 0 ? 'font-weight:600' : ''}"><td>${esc(r.date_th)}${i === 0 ? ' <span class="tag tag-po">ล่าสุด</span>' : ''}</td><td class="num">${fmt(r.qty)}</td><td class="small">${esc((r.lots || []).join(', ') || '–')}</td><td class="small">${esc(r.picking || '')}</td><td class="small">${r.origin ? docLnk(r.origin) : '–'}</td><td class="small">${esc(r.dest || '')}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">ไม่มีของเข้าในช่วงนี้</td></tr>'}
  </tbody></table></div></div>` : (!PT2.loading && !PT2.err && !d ? '<p class="muted" style="padding:16px">พิมพ์ชื่อหรือรหัสสินค้าแล้วกด ค้นหา (มีรายชื่อสินค้าใน dp ให้เลือกตอนพิมพ์)</p>' : '')}`;
  const go = () => { const v = $('#ptQ2', el).value.trim(); history.replaceState(null, '', '#/prodtrace?q=' + encodeURIComponent(v)); pt2Run(el, v); };
  $('#ptGo2', el).onclick = go;
  const _rt2 = $('#ptRetry', el); if (_rt2) _rt2.onclick = go;
  $('#ptQ2', el).onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) go(); };
  $('#ptDays', el).onchange = e => { PT2.days = +e.target.value; if (PT2.q) pt2Run(el, PT2.q, d && d.product ? String(d.product.id) : null); };
  $$('.pt-pick', el).forEach(b => b.onclick = () => pt2Run(el, PT2.q, b.dataset.pick));
  const os = $('#ptOpenSku', el); if (os && sku) os.onclick = () => openDrawer(selKey(sku.it));
  if (!PT2.loading && !d) $('#ptQ2', el).focus();
}
/* ==========================================================================
   🔁 ซื้อขายระหว่างบริษัทในเครือ (24 พ.ย. 2569 · เจ้าของ: "Lumie ขอซื้อของจาก SLC หรือ SLC ขอซื้อจาก Lumie
   ต้องเปิดทั้ง SO และ PR คู่กัน · Lumie ไม่มี VAT แต่ SLC มี VAT · ราคา = ต้นทุน + Markup 3%")
   ผู้ขาย = SO ร่าง (ใบเสนอราคา ให้ฝ่ายขายกดยืนยันเอง) · ผู้ซื้อ = PR ส่งขออนุมัติ · ผ่านบอท (POST /api/ic → บอท /api/ic_order)
   ราคาในหน้านี้ = ประมาณจากต้นทุนใน dp · ตัวเลขจริงคิดจาก standard_price ใน Odoo ตอนกด "ตรวจก่อน" (บอทคืนมาแสดงแทน)
   ========================================================================== */
const IC = { seller: 'SLC', buyer: 'Lumie', lines: [], note: '', target: '', res: null, resKey: '', busy: false, err: '', log: null, showCfg: false };
const IC_COS = ['SLC', 'Claire', 'AAS', 'InterLab', 'Lumie', 'LumieLab'];
const IC_LBL = { Lumie: 'Lumie House', LumieLab: 'Lumie Lab' };   // ชื่อเต็มของบริษัท Lumie 2 แห่ง (Lumie House ไม่จด VAT · Lumie Lab จด VAT)
const icN = c => IC_LBL[c] || c;
const fmt2 = v => (v === null || v === undefined || isNaN(v)) ? '–' : (+v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function icCfg() {
  const g = S.global || {};
  const vat = { ...DEFAULT_SETTINGS.icVat, ...(g.icVat || {}) };
  if (!g.icVatV2) vat.LumieLab = true;   // 24 พ.ย. 2569: เจ้าของยืนยัน Lumie Lab จด VAT · Lumie House (Lumie) ไม่จด — ค่าที่เคยบันทึกก่อนหน้านี้ตั้ง LumieLab ผิดเป็นไม่จด
  return { markup: +(g.icMarkup ?? 3), vatRate: +(g.icVatRate ?? 7), vat, costInclVat: g.icCostInclVat !== false };
}
function icSellerItem(bi, seller) {   // สินค้าเดียวกันในบริษัทผู้ขาย: inv_id (default_code) → รหัส → ชื่อ
  const pool = S.items.filter(x => (x.company || 'SLC') === seller);
  return pool.find(x => bi.inv_id && x.inv_id === bi.inv_id) || pool.find(x => x.code === bi.code) || pool.find(x => x.name && x.name === bi.name) || null;
}
function icAdd(it, qty) {
  if (!it) return;
  IC.buyer = it.company || 'SLC';
  if (IC.seller === IC.buyer) IC.seller = IC.buyer === 'SLC' ? 'Lumie' : 'SLC';
  const k = selKey(it);
  const ex = IC.lines.find(l => l.key === k);
  if (ex) { if (qty) ex.qty = qty; } else IC.lines.push({ key: k, qty: Math.max(1, Math.round(qty || 1)), mk: icCfg().markup, price: '' });
  IC.res = null;
}
function icRows() {
  const cf = icCfg(), sv = !!cf.vat[IC.seller], bv = !!cf.vat[IC.buyer];
  return IC.lines.map(l => {
    const bi = S.items.find(x => selKey(x) === l.key) || null;
    const si = bi ? icSellerItem(bi, IC.seller) : null;
    const cost = si ? (+si.cost || 0) : 0;
    const mk = l.mk === '' || l.mk == null || isNaN(+l.mk) ? cf.markup : +l.mk;   // Markup % รายบรรทัด (ค่าเริ่ม = ตั้งค่ากลาง 3%)
    const p = icPrice(cost, { markup: mk, sellerVat: sv, buyerVat: bv, vatRate: cf.vatRate, costInclVat: cf.costInclVat });
    const unit = p.base > 0 ? p.unit : (l.price !== '' && !isNaN(+l.price) ? Math.round(+l.price * 100) / 100 : 0);   // พิมพ์ราคาเองได้เฉพาะตอนไม่มีต้นทุน
    const vat = sv ? unit * cf.vatRate / 100 : 0, q = +l.qty || 0;
    return { l, bi, si, cost, mk, base: p.base, unit, vat, q, ex: unit * q, vt: vat * q, buyerCost: (bv || !sv) ? unit * q : (unit + vat) * q };
  });
}
function icPayloadLines(rows) {
  return rows.filter(r => r.bi && r.q > 0).map(r => ({ code: r.bi.code, inv_id: r.bi.inv_id || null, whs: r.bi.whs, name: r.bi.name, qty: r.q,
    s_code: r.si ? r.si.code : r.bi.code, s_inv_id: r.si ? (r.si.inv_id || null) : (r.bi.inv_id || null), markup: r.mk, price: r.base > 0 || r.l.price === '' ? null : +r.l.price }));
}
async function icLoadLog(el) {
  try { IC.log = (await api('/api/ic/log')).rows || []; } catch { IC.log = []; }
  if (location.hash.startsWith('#/ic')) viewIc(el);
}
async function icRun(el, dry) {
  const rows = icRows(), lines = icPayloadLines(rows);
  if (!lines.length) { toast('ยังไม่มีรายการสินค้า'); return; }
  const key = JSON.stringify([IC.seller, IC.buyer, lines, icCfg()]);
  if (!dry) {
    if (IC.resKey !== key || !IC.res || !IC.res.ok || !IC.res.dry_run) { toast('กด 🔍 ตรวจก่อน กับรายการชุดนี้ก่อน แล้วค่อยเปิดจริง', 4000); return; }
    if (!confirm(`เปิดใบจริงใน Odoo?\n\n• SO (ร่าง) ที่ ${icN(IC.seller)} ขายให้ ${icN(IC.buyer)}\n• PR ที่ ${icN(IC.buyer)} แล้วส่งขออนุมัติ\n\nรวม ${fmt2(IC.res.total_ex)} บาท${IC.res.total_vat ? ` + VAT ${fmt2(IC.res.total_vat)}` : ' (ไม่มี VAT)'}`)) return;
  }
  IC.busy = true; IC.err = ''; viewIc(el);
  try {
    const d = await api('/api/ic', { method: 'POST', body: { seller: IC.seller, buyer: IC.buyer, lines, markup: icCfg().markup, vat: icCfg().vat, vat_rate: icCfg().vatRate, cost_incl_vat: icCfg().costInclVat, note: IC.note, target_date: IC.target || null, dry_run: dry } });
    IC.res = d; IC.resKey = key; IC.err = d && d.ok === false ? (d.error || 'ไม่สำเร็จ') : '';
    if (!dry && d.so_name) { toast(`เปิดแล้ว ✓ ${d.so_name} + ${d.pr_name || '(PR ไม่สำเร็จ)'}`, 6000); IC.lines = []; IC.log = null; }
  } catch (e) { IC.res = null; IC.err = e.message || String(e); }
  IC.busy = false; if (location.hash.startsWith('#/ic')) viewIc(el);
}
function viewIc(el) {
  const cf = icCfg(), sv = !!cf.vat[IC.seller], bv = !!cf.vat[IC.buyer], ro = !isPlanner();
  const cos = uniq([...IC_COS.filter(c => S.items.some(x => (x.company || 'SLC') === c)), 'SLC', 'Lumie', IC.seller, IC.buyer]);
  if (!IC.target) { const d = new Date(Date.now() + 7 * 864e5); IC.target = d.toISOString().slice(0, 10); }
  const rows = icRows(), res = IC.res;
  const tEx = rows.reduce((a, r) => a + r.ex, 0), tVat = rows.reduce((a, r) => a + r.vt, 0), tBuyer = rows.reduce((a, r) => a + r.buyerCost, 0);
  const coOpt = cur => cos.map(c => `<option value="${esc(c)}" ${c === cur ? 'selected' : ''}>${esc(icN(c))} ${cf.vat[c] ? '(จด VAT)' : '(ไม่จด VAT)'}</option>`).join('');
  const dl = S.items.filter(x => (x.company || 'SLC') === IC.buyer).slice(0, 5000);
  const vatTxt = sv ? (bv ? `${icN(IC.seller)} ออกใบกำกับภาษี + VAT ${cf.vatRate}% · ${icN(IC.buyer)} ขอคืนเป็นภาษีซื้อได้ → ต้นทุนจริงของผู้ซื้อ = ราคาไม่รวม VAT`
      : `${icN(IC.seller)} ต้องเก็บ VAT ${cf.vatRate}% (ภาษีขาย) · ${icN(IC.buyer)} ไม่จด VAT ขอคืนไม่ได้ → VAT เป็นต้นทุนของ ${icN(IC.buyer)}`)
    : `${icN(IC.seller)} ไม่จด VAT → ห้ามเก็บ VAT / ห้ามออกใบกำกับภาษี · ออกใบเสร็จ/ใบส่งของธรรมดา · ${icN(IC.buyer)} ไม่มีภาษีซื้อให้ขอคืน${cf.costInclVat ? '' : ` · ต้นทุนของ ${icN(IC.seller)} บวก VAT ${cf.vatRate}% ที่จ่ายผู้ขายต้นทางก่อนคิด markup`}`;
  const R = res && res.lines ? res : null;   // ผลจากบอท (ราคาจากต้นทุนจริงใน Odoo)
  el.innerHTML = `
  <div class="page-head"><div><h2>🔁 ซื้อขายระหว่างบริษัทในเครือ</h2>
    <p class="muted">เปิด <b>SO (ร่าง)</b> ที่บริษัทผู้ขาย + <b>PR</b> ที่บริษัทผู้ซื้อ (ส่งขออนุมัติ) คู่กันในครั้งเดียว · ราคาขาย = ต้นทุนของผู้ขาย × (1 + Markup %) คำนวณอัตโนมัติ (ค่าเริ่ม ${fmt(cf.markup, 2)}% แก้รายบรรทัดได้) · VAT ตามสถานะจด VAT ของผู้ขาย · ผ่านบอท (ต้องเปิด RUN.bat)</p></div></div>
  <div class="card"><div class="toolbar" style="flex-wrap:wrap;gap:8px">
    <label class="small">ผู้ขาย (ออก SO) <select id="icSeller">${coOpt(IC.seller)}</select></label>
    <button class="btn btn-sm" id="icSwap" title="สลับผู้ขาย ↔ ผู้ซื้อ">⇄</button>
    <label class="small">ผู้ซื้อ (เปิด PR) <select id="icBuyer">${coOpt(IC.buyer)}</select></label>
    <span class="spacer"></span><button class="btn btn-sm" id="icCfgBtn">⚙️ Markup / VAT</button></div>
    ${IC.showCfg ? `<div class="callout" style="margin-top:8px"><div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center">
      <label class="small">Markup % เริ่มต้น <input id="icMk" type="number" step="0.1" value="${cf.markup}" style="width:70px" ${ro ? 'disabled' : ''}></label>
      <label class="small">VAT % <input id="icVr" type="number" step="0.1" value="${cf.vatRate}" style="width:60px" ${ro ? 'disabled' : ''}></label>
      <span class="small">จด VAT: ${IC_COS.map(c => `<label style="margin-right:8px"><input type="checkbox" class="ic-vat" data-co="${c}" ${cf.vat[c] ? 'checked' : ''} ${ro ? 'disabled' : ''}> ${esc(icN(c))}</label>`).join('')}</span>
      <label class="small">ต้นทุนของผู้ขายที่ไม่จด VAT <select id="icIncl" ${ro ? 'disabled' : ''}><option value="1" ${cf.costInclVat ? 'selected' : ''}>รวม VAT แล้ว (บวก markup ตรงๆ)</option><option value="0" ${cf.costInclVat ? '' : 'selected'}>ยังไม่รวม → × (1+VAT%) ก่อน</option></select></label>
      ${ro ? '' : '<button class="btn btn-sm btn-primary" id="icCfgSave">บันทึก</button>'}</div>
      <div class="small muted" style="margin-top:4px">ใช้กับทุกคน (ตั้งค่ากลาง) · ให้ฝ่ายบัญชียืนยันว่า Odoo ของบริษัทที่ไม่จด VAT เก็บต้นทุนรวม VAT ที่จ่ายไปหรือไม่</div></div>` : ''}
    <div class="callout" style="margin-top:8px;border-left-color:${sv ? 'var(--blue)' : '#8a9aa0'}">🧾 <b>VAT:</b> ${esc(vatTxt)}</div>
    <div class="toolbar" style="margin-top:8px"><input id="icQ" list="icDl" placeholder="เพิ่มสินค้าของ ${esc(IC.buyer)} — พิมพ์รหัสหรือชื่อ" style="min-width:360px">
      <datalist id="icDl">${dl.map(x => `<option value="${esc(x.code)} · ${esc(x.name || '')}"></option>`).join('')}</datalist>
      <input id="icQty" type="number" min="1" value="1" style="width:80px"><button class="btn" id="icAdd">＋ เพิ่ม</button></div>
    <div class="tbl-wrap" style="margin-top:8px"><table><thead><tr><th>สินค้า (${esc(icN(IC.buyer))})</th><th>ที่ ${esc(icN(IC.seller))}</th><th class="num">ต้นทุนผู้ขาย</th><th class="num">จำนวน</th><th class="num" title="ใส่ % ที่บวกจากต้นทุนผู้ขาย — ราคาขายคำนวณให้อัตโนมัติ">Markup %</th><th class="num">ราคาขาย/หน่วย (ไม่รวม VAT)</th><th class="num">VAT/หน่วย</th><th class="num">รวม (ไม่รวม VAT)</th><th class="num">ต้นทุนผู้ซื้อ</th><th></th></tr></thead><tbody>
      ${rows.map((r, i) => `<tr><td><b>${esc(r.bi ? r.bi.code : r.l.key)}</b><br><span class="small muted">${esc(r.bi ? r.bi.name : 'ไม่พบใน dp')}</span></td>
        <td class="small">${r.si ? `${esc(r.si.code)}<br><span class="muted">มีของ ${fmt((+r.si.soh_ekw || 0))} ${esc(r.si.uom || '')}</span>` : '<span class="bad">⚠ ไม่พบใน dp — บอทจะหาใน Odoo ด้วย inv_id</span>'}</td>
        <td class="num">${r.cost ? fmt2(r.cost) : (r.si ? '<span class="bad" title="ต้นทุนใน dp = 0 — บอทจะอ่านต้นทุนจริงจาก Odoo ตอนกดตรวจ ถ้ายังเป็น 0 ให้พิมพ์ราคาเอง">⚠ 0</span>' : '–')}</td>
        <td class="num"><input type="number" min="0" class="ic-qty" data-i="${i}" value="${r.l.qty}" style="width:80px"></td>
        <td class="num"><input type="number" step="0.1" min="0" class="ic-mk" data-i="${i}" value="${r.mk}" style="width:70px" title="Markup % ของบรรทัดนี้ (ค่าเริ่ม ${cf.markup}%) — เปลี่ยนแล้วราคาขายคำนวณใหม่ทันที"></td>
        <td class="num">${r.base > 0 ? `<b>${fmt2(r.unit)}</b><div class="small muted">${fmt2(r.base)} × ${fmt(1 + r.mk / 100, 4)}</div>` : `<input type="number" step="0.01" class="ic-px" data-i="${i}" value="${r.l.price}" placeholder="พิมพ์ราคา" style="width:100px" title="ไม่มีต้นทุนใน dp — พิมพ์ราคาเอง หรือกดตรวจก่อนให้บอทใช้ต้นทุนจาก Odoo">`}</td>
        <td class="num">${sv ? fmt2(r.vat) : '–'}</td><td class="num">${fmt2(r.ex)}</td><td class="num">${fmt2(r.buyerCost)}</td>
        <td><button class="btn btn-sm btn-ghost ic-del" data-i="${i}" title="ลบ">✕</button></td></tr>`).join('') || '<tr><td colspan="10" class="muted">ยังไม่มีรายการ — เพิ่มจากช่องด้านบน หรือกด 🔁 ในหน้า SKU</td></tr>'}
      ${rows.length ? `<tr style="font-weight:700"><td colspan="7">รวม (ประมาณจากต้นทุนใน dp)</td><td class="num">${fmt2(tEx)}</td><td class="num">${fmt2(tBuyer)}</td><td></td></tr>
      <tr><td colspan="7" class="small">VAT ${sv ? cf.vatRate + '%' : '— ไม่มี'}</td><td class="num">${fmt2(tVat)}</td><td colspan="2"></td></tr>
      <tr style="font-weight:700"><td colspan="7">ยอดที่ ${esc(icN(IC.buyer))} ต้องจ่าย ${esc(icN(IC.seller))}</td><td class="num">${fmt2(tEx + tVat)}</td><td colspan="2"></td></tr>` : ''}
    </tbody></table></div>
    <div class="toolbar" style="margin-top:8px;flex-wrap:wrap;gap:8px"><label class="small">ต้องการของวันที่ <input type="date" id="icDate" value="${esc(IC.target)}"></label>
      <input id="icNote" placeholder="หมายเหตุ (ไปที่ Note ของ PR)" value="${esc(IC.note)}" style="min-width:320px">
      <span class="spacer"></span>
      ${ro ? '<span class="small muted">ทีมของคุณดูได้อย่างเดียว</span>' : `<button class="btn" id="icDry" ${IC.busy || !rows.length ? 'disabled' : ''}>${IC.busy ? '⏳ กำลังคุยกับ Odoo…' : '🔍 ตรวจก่อน (ยังไม่เปิดใบ)'}</button>
      <button class="btn btn-primary" id="icGo" ${IC.busy || !(res && res.ok && res.dry_run) ? 'disabled' : ''} title="ต้องกดตรวจก่อนให้ผ่านก่อน">✅ เปิด SO + PR จริง</button>`}</div>
  </div>
  ${IC.err ? `<div class="callout" style="margin-top:12px;border-left-color:var(--critical,#e0475b)">⚠ ${esc(IC.err)}</div>` : ''}
  ${R ? `<div class="card" style="margin-top:12px;border-left:5px solid ${R.dry_run ? '#f0b429' : (R.ok ? '#12a36b' : '#e0475b')}">
    <h3>${R.dry_run ? '🔍 ผลตรวจ (ยังไม่ได้เปิดใบ) — ราคาจากต้นทุนจริงใน Odoo' : (R.ok ? '✅ เปิดแล้ว' : '⚠ เปิดไม่ครบ')}</h3>
    ${!R.dry_run ? `<div style="font-size:15px;margin-bottom:6px">SO <b>${esc(R.so_name || '–')}</b> (${esc(R.so_state || '')}) ที่ ${esc(R.seller)} · PR ${R.pr_name ? `<a href="#/doctrace?q=${encodeURIComponent(R.pr_name)}"><b>${esc(R.pr_name)}</b></a>` : '<b>–</b>'} ที่ ${esc(R.buyer)} <span class="small muted">${esc(R.pr_submit || '')}</span></div>` : ''}
    <div class="small muted">ลูกค้าใน SO: ${esc(R.partner || '–')} · ภาษีขาย: ${esc(R.tax || 'ไม่มี (ล้างภาษีทุกบรรทัด)')} · Markup ${uniq((R.lines || []).map(x => x.markup != null ? fmt(x.markup, 2) + '%' : '')).join(' / ') || fmt(R.markup, 2) + '%'}</div>
    <div class="tbl-wrap" style="margin-top:6px"><table><thead><tr><th>สินค้า (Odoo ${esc(R.seller)})</th><th class="num">จำนวน</th><th class="num">ต้นทุน Odoo</th><th class="num">Markup</th><th class="num">ราคา/หน่วย</th><th class="num">VAT/หน่วย</th><th class="num">รวมไม่รวม VAT</th><th class="num">VAT</th><th class="num">รวมทั้งสิ้น</th></tr></thead><tbody>
      ${R.lines.map(x => `<tr><td><b>${esc(x.code || '')}</b> <span class="small muted">${esc(x.name || '')}</span></td><td class="num">${fmt(x.qty, 2)} <span class="small muted">${esc(x.uom || '')}</span></td><td class="num">${fmt2(x.cost)}</td><td class="num">${x.markup != null ? fmt(x.markup, 2) + '%' : '–'}</td><td class="num">${fmt2(x.unit)}</td><td class="num">${fmt2(x.vat)}</td><td class="num">${fmt2(x.line_ex)}</td><td class="num">${fmt2(x.line_vat)}</td><td class="num">${fmt2(x.line_incl)}</td></tr>`).join('')}
      <tr style="font-weight:700"><td colspan="6">รวม</td><td class="num">${fmt2(R.total_ex)}</td><td class="num">${fmt2(R.total_vat)}</td><td class="num">${fmt2(R.total_incl)}</td></tr></tbody></table></div>
    <div class="small" style="margin-top:4px">ต้นทุนของ ${esc(R.buyer)} (ใช้ตั้งราคา/คิดกำไร): <b>${fmt2(R.buyer_cost)}</b>${R.so_amount ? ` · ยอดใน SO จริง: ${fmt2(R.so_amount.untaxed)} + VAT ${fmt2(R.so_amount.tax)} = ${fmt2(R.so_amount.total)}` : ''}</div>
    ${(R.warn || []).length ? `<div class="callout" style="margin-top:6px">${R.warn.map(w => '• ' + esc(w)).join('<br>')}</div>` : ''}
    ${R.error ? `<div class="bad" style="margin-top:6px">${esc(R.error)}</div>` : ''}</div>` : ''}
  <div class="card" style="margin-top:12px"><h3>📜 ประวัติ <span class="small muted">(200 ครั้งล่าสุด)</span></h3><div class="tbl-wrap"><table><thead><tr><th>เวลา</th><th>ผู้ขาย → ผู้ซื้อ</th><th>SO</th><th>PR</th><th class="num">รายการ</th><th class="num">ไม่รวม VAT</th><th class="num">VAT</th><th>ผู้กด</th><th>หมายเหตุ</th></tr></thead><tbody>
    ${IC.log === null ? '<tr><td colspan="9" class="muted">กำลังโหลด…</td></tr>' : (IC.log.map(x => { let n = 0; try { n = JSON.parse(x.lines_json || '[]').length; } catch { } return `<tr><td class="small">${esc(fmtDate(x.ts))}</td><td>${esc(x.seller)} → ${esc(x.buyer)}</td><td><b>${esc(x.so_name || '–')}</b></td><td>${x.pr_name ? `<a href="#/doctrace?q=${encodeURIComponent(x.pr_name)}"><b>${esc(x.pr_name)}</b></a>` : '–'}</td><td class="num">${n}</td><td class="num">${fmt2(x.total_ex)}</td><td class="num">${fmt2(x.total_vat)}</td><td class="small">${esc(x.team || '')}</td><td class="small ${x.ok ? 'muted' : 'bad'}">${esc(x.msg || (x.ok ? '' : 'ไม่ครบ'))}</td></tr>`; }).join('') || '<tr><td colspan="9" class="muted">ยังไม่เคยเปิด</td></tr>')}
  </tbody></table></div></div>`;
  const re = () => viewIc(el);
  $('#icSeller', el).onchange = e => { IC.seller = e.target.value; if (IC.seller === IC.buyer) IC.buyer = cos.find(c => c !== IC.seller); IC.res = null; re(); };
  $('#icBuyer', el).onchange = e => { const nb = e.target.value; if (nb !== IC.buyer) IC.lines = []; IC.buyer = nb; if (IC.seller === IC.buyer) IC.seller = cos.find(c => c !== IC.buyer); IC.res = null; re(); };
  $('#icSwap', el).onclick = () => {   // สลับ: รายการเดิมย้ายไปหาสินค้าตัวเดียวกันในบริษัทผู้ซื้อใหม่
    const ns = IC.buyer, nb = IC.seller;
    IC.lines = IC.lines.map(l => { const bi = S.items.find(x => selKey(x) === l.key); const ni = bi ? icSellerItem(bi, nb) : null; return ni ? { ...l, key: selKey(ni), price: '' } : null; }).filter(Boolean);
    IC.seller = ns; IC.buyer = nb; IC.res = null; re();
  };
  $('#icCfgBtn', el).onclick = () => { IC.showCfg = !IC.showCfg; re(); };
  const cs = $('#icCfgSave', el); if (cs) cs.onclick = async () => {
    const vat = {}; $$('.ic-vat', el).forEach(c => vat[c.dataset.co] = c.checked);
    const body = { icVatV2: true, icMarkup: Math.max(0, +$('#icMk', el).value || 0), icVatRate: Math.max(0, +$('#icVr', el).value || 0), icVat: vat, icCostInclVat: $('#icIncl', el).value === '1' };
    try { const r = await api('/api/settings', { method: 'PUT', body }); S.global = r.global; IC.res = null; toast('บันทึก Markup / VAT แล้ว ✓'); re(); } catch (e) { toast(e.message); }
  };
  const add = () => {
    const v = $('#icQ', el).value.trim(); if (!v) return;
    const code = v.split(' · ')[0].trim();
    const it = S.items.find(x => (x.company || 'SLC') === IC.buyer && (x.code === code || x.inv_id === code)) || S.items.find(x => (x.company || 'SLC') === IC.buyer && (x.name || '').toLowerCase().includes(v.toLowerCase()));
    if (!it) { toast('ไม่พบสินค้านี้ใน ' + IC.buyer); return; }
    icAdd(it, +$('#icQty', el).value || 1); re();
  };
  $('#icAdd', el).onclick = add;
  $('#icQ', el).onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) add(); };
  $$('.ic-qty', el).forEach(i => i.onchange = () => { IC.lines[+i.dataset.i].qty = Math.max(0, +i.value || 0); IC.res = null; re(); });
  $$('.ic-mk', el).forEach(i => i.oninput = () => {   // พิมพ์ % แล้วราคาขาย/ยอดรวมขยับทันที (ไม่วาดใหม่ทั้งหน้า กันช่องหลุดโฟกัส)
    const l = IC.lines[+i.dataset.i]; l.mk = i.value === '' ? '' : Math.max(0, +i.value); IC.res = null;
    const r = icRows()[+i.dataset.i], tds = i.closest('tr').querySelectorAll('td'), sv2 = !!icCfg().vat[IC.seller];
    if (r.base > 0) tds[5].innerHTML = `<b>${fmt2(r.unit)}</b><div class="small muted">${fmt2(r.base)} × ${fmt(1 + r.mk / 100, 4)}</div>`;
    tds[6].textContent = sv2 ? fmt2(r.vat) : '–'; tds[7].textContent = fmt2(r.ex); tds[8].textContent = fmt2(r.buyerCost);
    const go = $('#icGo', el); if (go) go.disabled = true;
  });
  $$('.ic-mk', el).forEach(i => i.onchange = () => re());
  $$('.ic-px', el).forEach(i => i.onchange = () => { IC.lines[+i.dataset.i].price = i.value === '' ? '' : Math.max(0, +i.value); IC.res = null; re(); });
  $$('.ic-del', el).forEach(b => b.onclick = () => { IC.lines.splice(+b.dataset.i, 1); IC.res = null; re(); });
  $('#icDate', el).onchange = e => { IC.target = e.target.value; };
  $('#icNote', el).oninput = e => { IC.note = e.target.value; };
  const dry = $('#icDry', el); if (dry) dry.onclick = () => icRun(el, true);
  const go = $('#icGo', el); if (go) go.onclick = () => icRun(el, false);
  if (IC.log === null) icLoadLog(el);
}
function prWaitRows(co) {
  const byCode = new Map(), byInv = new Map();
  for (const o of PT.data[co] || []) { if (o.code) (byCode.get(o.code) || byCode.set(o.code, []).get(o.code)).push(o); if (o.inv_id) (byInv.get(o.inv_id) || byInv.set(o.inv_id, []).get(o.inv_id)).push(o); }
  const out = [];
  for (const x of S.rows) {
    const it = x.it; if ((it.company || 'SLC') !== co) continue;
    const pos = [...(byCode.get(it.code) || []), ...(it.inv_id ? byInv.get(it.inv_id) || [] : [])];
    for (const p of prWaiting(it, pos)) out.push({ x, it, r: x.r, p, age: prAge(p), day: prDay(p) });
  }
  return out.sort((a, b) => b.age - a.age || (+b.p.qty || 0) * (+b.it.cost || 0) - (+a.p.qty || 0) * (+a.it.cost || 0));
}
const PT_COLS = [
  { k: 'st', label: 'สถานะ', get: z => ({ late: 0, d7: 1, d14: 2, d30: 3, later: 4, none: 5 })[z.st] * 1e5 + (z.d ?? 9e4) },
  { k: 'po', label: 'เลข PO', get: z => z.o.po || '' },
  { k: 'vendor', label: 'ผู้ขาย', get: z => z.o.partner || '' },
  { k: 'sku', label: 'SKU / ชื่อ', get: z => z.o.code || z.o.inv_id || '' },
  { k: 'qty', label: 'ค้างรับ', num: true, get: z => z.qty ?? -1 },
  { k: 'od', label: 'วันสั่ง', get: z => z.od || '' },
  { k: 'eta', label: 'นัดส่ง (ETA)', get: z => z.eta || '9999' },
  { k: 'd', label: 'อีก/เลย (วัน)', num: true, get: z => z.d ?? 9e4 },
  { k: 'runOut', label: 'ของหมด', get: z => z.runOut || '9999', title: 'วันที่ของ (พร้อมใช้) หมด ตามอัตราใช้ Max 3 เดือน +buffer' },
  { k: 'val', label: 'มูลค่าค้าง', num: true, get: z => z.val ?? -1 },
];
function viewPoTrack(el) {
  const _ae = document.activeElement, _keep = _ae && _ae.id === 'ptQ' ? [_ae.selectionStart, _ae.selectionEnd] : null;
  if (!PT.co || !companies().includes(PT.co)) PT.co = S.f.co !== 'ALL' && companies().includes(S.f.co) ? S.f.co : (companies()[0] || 'SLC');
  if (!PT.data[PT.co]) {
    el.innerHTML = '<div class="page-head"><div><h2>🚚 Tracking PO</h2></div></div><p class="muted" style="padding:16px">กำลังโหลด PO ค้าง…</p>';
    loadPoTrack(PT.co).catch(e => { PT.data[PT.co] = []; toast('โหลด PO ไม่สำเร็จ: ' + e.message, 5000); })
      .then(() => { if (location.hash.startsWith('#/potrack')) viewPoTrack(el); });
    return;
  }
  const all = poTrackRows(PT.co);
  const vendors = uniq(all.map(z => z.o.partner || '').filter(Boolean)).sort();
  const q = PT.q.trim().toLowerCase();
  const fOk = z => PT.f === 'open' ? true : PT.f === 'soon' ? ['d7', 'd14'].includes(z.st) : PT.f === 'risk' ? z.outFirst : z.st === PT.f;
  const list = all.filter(z => fOk(z) && (!PT.vendor || z.o.partner === PT.vendor)
    && (!q || `${z.o.po} ${z.o.partner || ''} ${z.o.code || ''} ${z.o.inv_id || ''} ${z.x ? z.x.it.name : ''}`.toLowerCase().includes(q)));
  const col = PT_COLS.find(c => c.k === PT.sort) || PT_COLS[6];
  list.sort((a, b) => { const p = col.get(a), q2 = col.get(b); return (p > q2 ? 1 : p < q2 ? -1 : 0) * PT.dir; });
  const cnt = k => all.filter(z => z.st === k).length, sumV = arr => arr.reduce((a, z) => a + (z.val || 0), 0);
  const late = all.filter(z => z.st === 'late'), soon = all.filter(z => ['d7', 'd14'].includes(z.st)), risk = all.filter(z => z.outFirst);
  const nPo = new Set(all.map(z => z.o.po)).size;
  // สรุปผู้ขาย (คุยกับจัดซื้อ)
  const byV = {};
  for (const z of all) { const k = z.o.partner || '(ไม่ระบุ)'; const o = byV[k] || (byV[k] = { k, po: new Set(), n: 0, late: 0, maxLate: 0, val: 0, risk: 0 }); o.po.add(z.o.po); o.n++; o.val += z.val || 0; if (z.st === 'late') { o.late++; o.maxLate = Math.max(o.maxLate, -z.d); } if (z.outFirst) o.risk++; }
  const vList = Object.values(byV).sort((a, b) => b.late - a.late || b.maxLate - a.maxLate || b.val - a.val);
  const today = thTodayISO(), t0 = Date.parse(today + 'T00:00:00Z'), W = PT.win;
  const dOf = s => s ? Math.round((Date.parse(s + 'T00:00:00Z') - t0) / 864e5) : null;
  const pct = d => ((Math.max(-W, Math.min(W, d)) + W) / (2 * W) * 100).toFixed(2);
  const ganttRows = list.filter(z => z.eta || z.od).slice(0, 80);
  const bar = z => {
    const a = z.od ? dOf(z.od) : (z.d ?? 0) - 1, b = z.d ?? 0, late = z.st === 'late';
    const L = pct(Math.min(a, b)), R = pct(late ? 0 : b);
    const ro = z.runOut ? dOf(z.runOut) : null;
    return `<div style="position:absolute;left:${L}%;width:${Math.max(0.6, R - L).toFixed(2)}%;top:5px;height:12px;border-radius:6px;background:${late ? 'var(--critical,#e0475b)' : z.st === 'd7' ? '#f07b4f' : z.st === 'd14' ? '#d99a00' : '#2eaeca'};opacity:.85" title="${esc(z.o.po)} · สั่ง ${esc(fmtDate(z.od))} → ETA ${esc(fmtDate(z.eta))}"></div>
      ${late && z.d !== null ? `<div style="position:absolute;left:${pct(b)}%;top:3px;width:2px;height:16px;background:#7a1f2b" title="ETA เดิม ${esc(fmtDate(z.eta))}"></div>` : ''}
      ${ro !== null && ro >= -W && ro <= W ? `<div style="position:absolute;left:${pct(ro)}%;top:2px;transform:translateX(-50%);color:#e0475b;font-size:13px;line-height:18px" title="ของหมด ${esc(fmtDate(z.runOut))}">◆</div>` : ''}`;
  };
  const ticks = []; for (let d = -W; d <= W; d += W >= 90 ? 30 : W >= 60 ? 15 : 7) ticks.push(d);
  const prw = prWaitRows(PT.co), prwOld = prw.filter(z => z.age >= 7).length, prwV = prw.reduce((a, z) => a + (+z.p.qty || 0) * (+z.it.cost || 0), 0);
  el.innerHTML = `
  <div class="page-head"><div><h2>🚚 Tracking PO</h2>
    <p class="muted">PO ที่ยังรับของไม่ครบ (ราย PO × SKU จาก Odoo ผ่านบอท) · เรียงตามนัดส่ง · ปุ่ม Excel มุมบนได้ทั้งตารางราย PO และสรุปผู้ขาย ไว้คุยกับคลัง/จัดซื้อ</p></div>
    <div class="seg" id="ptCo">${companies().map(k => `<button data-k="${k}" class="${PT.co === k ? 'on' : ''}">${esc(COMPANY_LBL[k] || k)}</button>`).join('')}</div></div>
  <div class="kpis">
    <div class="kpi" data-f="open" style="cursor:pointer"><div class="n">${fmt(all.length)} <small class="muted">บรรทัด</small></div><div class="l">PO ค้าง ${fmt(nPo)} ใบ · ${fmtBaht(sumV(all))}</div></div>
    <div class="kpi" data-f="late" style="cursor:pointer"><div class="n bad">${fmt(late.length)} <small class="muted">บรรทัด</small></div><div class="l">🔴 เลยกำหนด · ${fmtBaht(sumV(late))}</div></div>
    <div class="kpi" data-f="soon" style="cursor:pointer"><div class="n">${fmt(soon.length)} <small class="muted">บรรทัด</small></div><div class="l">🟠 จะเข้าใน 14 วัน — แจ้งคลังเตรียมรับ</div></div>
    <div class="kpi" data-f="risk" style="cursor:pointer"><div class="n bad">${fmt(risk.length)} <small class="muted">บรรทัด</small></div><div class="l">⚠ ของหมดก่อนของมา — เร่งผู้ขาย</div></div>
  </div>
  <div class="card" style="margin-top:12px;${prw.length ? 'border-left:4px solid var(--critical,#e0475b)' : ''}"><h3>📝 PR ที่เปิดแล้ว แต่ยังไม่มี PO ตามมา <span class="small muted">(ผู้อนุมัติอาจยังไม่กด Approve · ${fmt(prw.length)} รายการ · ${fmtBaht(prwV)}${prwOld ? ` · <b class="bad">เกิน 7 วัน ${fmt(prwOld)}</b>` : ''})</span></h3>
    ${prw.length ? `<div class="tbl-wrap"><table id="prwTbl"><thead><tr><th>เลข PR</th><th>SKU / ชื่อ</th><th>ผู้ขาย</th><th class="num">จำนวน</th><th>เปิดเมื่อ</th><th class="num">รอมา</th><th>โดย</th><th>สถานะสต็อก</th><th>ของหมด</th></tr></thead><tbody>
      ${prw.slice(0, 300).map(z => `<tr class="row" data-key="${selKey(z.it)}"><td>${z.p.odoo_pr ? `<a href="#/doctrace?q=${encodeURIComponent(z.p.odoo_pr)}" class="doc-lnk" title="🔎 ดู Timeline PR → PO → รับของ" onclick="event.stopPropagation()"><b>${esc(z.p.odoo_pr)}</b></a>` : '–'}</td><td class="name"><b>${esc(z.it.code)}</b><br><span class="small muted">${esc(z.it.name)}</span></td><td class="small">${esc(z.it.supplier || '–')}</td>
        <td class="num">${fmt(z.p.qty)} <span class="small muted">${esc(z.it.uom || '')}</span></td><td>${esc(fmtDate(z.day))}</td><td class="num ${prAgeCls(z.age)}" style="${prAgeSt(z.age)}"><b>${prAgeTxt(z.age)}</b></td><td class="small">${esc(z.p.created_by || '–')}</td><td>${chip(z.r.level)}</td><td class="small">${esc(fmtDate(z.r.covPeak ? z.r.covPeak.runOut.toISOString().slice(0, 10) : z.r.runOut))}</td></tr>`).join('')}
    </tbody></table></div><p class="small muted" style="margin-top:6px">นับ PR ที่ DPM เปิดผ่าน dp ภายใน ${PRW_DAYS} วัน และ SKU นั้นยังไม่มี PO ค้างที่วันสั่ง ≥ วันเปิด PR · แถวแดง = รอเกิน 7 วัน (ส่งต่อให้ผู้อนุมัติ) · กดแถวเพื่อดู SKU · PR ที่เปิดเองใน Odoo ไม่อยู่ในรายการนี้</p>` : '<p class="small muted">ไม่มี PR ค้างอนุมัติ ✓ (ทุก PR ที่เปิดผ่าน dp มี PO ตามมาแล้ว หรือเกิน ' + PRW_DAYS + ' วัน)</p>'}
  </div>
  <div class="toolbar" style="margin-top:12px">
    <div class="seg" id="ptF">${[['open', 'ทั้งหมด'], ['late', `เลยกำหนด ${cnt('late')}`], ['d7', `≤7 วัน ${cnt('d7')}`], ['d14', `8–14 วัน ${cnt('d14')}`], ['d30', `15–30 วัน ${cnt('d30')}`], ['later', `>30 วัน ${cnt('later')}`], ['none', `ไม่มี ETA ${cnt('none')}`], ['risk', `⚠ หมดก่อนมา ${risk.length}`]].map(([k, l]) => `<button data-k="${k}" class="${PT.f === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <select id="ptV"><option value="">ผู้ขายทั้งหมด (${vendors.length})</option>${vendors.map(v => `<option ${PT.vendor === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>
    <input id="ptQ" placeholder="ค้นหา PO / SKU / ชื่อ / ผู้ขาย" value="${esc(PT.q)}" style="min-width:220px">
    <button class="btn btn-ghost btn-sm" id="ptReload" title="โหลด PO ค้างใหม่จากเซิร์ฟเวอร์">↻ โหลดใหม่</button>
    <span class="small muted">${fmt(list.length)} บรรทัด</span></div>
  <div class="card" style="margin-top:12px"><h3>🗓️ Timeline PO <span class="small muted">(แถบ = วันสั่ง → นัดส่ง · แดง = เลยกำหนดแล้ว ยืดถึงวันนี้ · ◆ = วันของหมด · แสดง ${fmt(ganttRows.length)} บรรทัดแรกตามการเรียง)</span>
    <span style="float:right" class="seg" id="ptWin">${[30, 60, 90].map(w => `<button data-w="${w}" class="${W === w ? 'on' : ''}">±${w} วัน</button>`).join('')}</span></h3>
    ${ganttRows.length ? `<div style="overflow-x:auto"><div style="min-width:720px">
      <div style="display:grid;grid-template-columns:260px 1fr;gap:0 8px;align-items:center">
        <div></div><div style="position:relative;height:18px">${ticks.map(d => `<span class="small muted" style="position:absolute;left:${pct(d)}%;transform:translateX(-50%);white-space:nowrap">${d === 0 ? '<b>วันนี้</b>' : esc(fmtDate(new Date(t0 + d * 864e5)))}</span>`).join('')}</div>
        ${ganttRows.map(z => `<div class="small" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border-top:1px solid var(--line,#eef2f4);padding:3px 0" title="${esc((z.x ? z.x.it.name : '') + ' · ' + (z.o.partner || ''))}"><b>${esc(z.o.po)}</b> · ${esc(z.o.code || z.o.inv_id || '')} <span class="muted">${esc(z.x ? z.x.it.name : '')}</span></div>
          <div style="position:relative;height:22px;border-top:1px solid var(--line,#eef2f4);background:linear-gradient(to right,transparent calc(${pct(0)}% - 1px),#155f70 calc(${pct(0)}% - 1px),#155f70 calc(${pct(0)}% + 1px),transparent calc(${pct(0)}% + 1px))">${bar(z)}</div>`).join('')}
      </div></div></div>` : '<p class="small muted">ไม่มี PO ที่มีวันที่ในตัวกรองนี้</p>'}
  </div>
  <div class="card" style="margin-top:12px"><h3>📋 รายการ PO ค้าง (ราย PO × SKU)</h3><div class="tbl-wrap"><table id="ptTbl"><thead><tr>${PT_COLS.map(c => `<th class="sortable${c.num ? ' num' : ''}" data-k="${c.k}"${c.title ? ` title="${esc(c.title)}"` : ''}>${esc(c.label)}${PT.sort === c.k ? (PT.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr></thead><tbody>
    ${list.slice(0, 1000).map(z => { const uom = esc(z.x ? z.x.it.uom || '' : '');
      return `<tr class="row" ${z.x ? `data-key="${selKey(z.x.it)}"` : ''}>
      <td><span class="chip ${PT_ST[z.st].c}">${PT_ST[z.st].l}</span>${z.outFirst ? '<br><span class="small bad">⚠ หมดก่อนมา</span>' : ''}${z.recv ? `<br><span class="tag" title="ทีมกดแจ้งว่ารับของแล้ว แต่ Odoo ยังไม่ปิด">📦 แจ้งรับแล้ว ${fmt(z.recv)}</span>` : ''}</td>
      <td><a href="#/doctrace?q=${encodeURIComponent(z.o.po)}" class="doc-lnk" title="🔎 ดู Timeline PR → PO → รับของ" onclick="event.stopPropagation()"><b>${esc(z.o.po)}</b></a></td><td class="small">${esc(z.o.partner || '–')}</td>
      <td class="name"><b>${esc(z.o.code || z.o.inv_id || '')}</b>${z.x ? ` ${chip(z.x.r.level)}<br><span class="small muted">${esc(z.x.it.name)}</span>` : '<br><span class="small muted">ไม่พบใน dp</span>'}</td>
      <td class="num">${z.qty === null ? '–' : `<b>${fmt(z.qty)}</b> ${uom}`}${z.o.line_qty ? `<br><span class="small muted">สั่ง ${fmt(z.o.line_qty)}</span>` : ''}</td>
      <td class="small">${esc(fmtDate(z.od))}</td><td class="small"><b>${esc(fmtDate(z.eta))}</b></td>
      <td class="num ${z.st === 'late' ? 'bad' : ''}">${z.d === null ? '–' : z.d < 0 ? 'เลย ' + fmt(-z.d) : z.d === 0 ? 'วันนี้' : fmt(z.d)}</td>
      <td class="small ${z.outFirst ? 'bad' : ''}">${esc(fmtDate(z.runOut))}</td>
      <td class="num">${fmtBaht(z.val)}</td></tr>`; }).join('') || `<tr><td colspan="${PT_COLS.length}" class="muted">ไม่มีรายการ</td></tr>`}
    ${list.length > 1000 ? `<tr><td colspan="${PT_COLS.length}" class="muted">แสดง 1,000 จาก ${fmt(list.length)}</td></tr>` : ''}
  </tbody></table></div></div>
  <div class="card" style="margin-top:12px"><h3>🤝 สรุปตามผู้ขาย <span class="small muted">(เรียง: เลยกำหนดมาก → มาก่อน · กดชื่อเพื่อกรอง)</span></h3><div class="tbl-wrap"><table id="ptVTbl"><thead><tr>
    <th>ผู้ขาย</th><th class="num">PO (ใบ)</th><th class="num">บรรทัด</th><th class="num">เลยกำหนด</th><th class="num">ช้าสุด (วัน)</th><th class="num">⚠ หมดก่อนมา</th><th class="num">มูลค่าค้าง</th></tr></thead><tbody>
    ${vList.map(v => `<tr class="row" data-vendor="${esc(v.k)}"><td><b>${esc(v.k)}</b></td><td class="num">${fmt(v.po.size)}</td><td class="num">${fmt(v.n)}</td><td class="num ${v.late ? 'bad' : ''}">${fmt(v.late)}</td><td class="num">${v.maxLate ? fmt(v.maxLate) : '–'}</td><td class="num ${v.risk ? 'bad' : ''}">${fmt(v.risk)}</td><td class="num">${fmtBaht(v.val)}</td></tr>`).join('')}
  </tbody></table></div></div>
  <div class="callout" style="margin-top:12px"><b>ที่มา</b>: PO ค้างรับรายบรรทัดจาก Odoo (บอทส่งทุกเช้า — ชุดเดียวกับการ์ด 🚚 PO ค้าง ในลิ้นชัก) · ETA = Expected Arrival ของบรรทัด PO · ค้างรับ = สั่ง − รับแล้ว
    · ของหมด = ของพร้อมใช้ ÷ อัตราใช้ (Max 3 เดือน +buffer) · "แจ้งรับแล้ว" = ทีมกดในลิ้นชักว่าของเข้าแล้ว แต่ใน Odoo ยังไม่กดรับ</div>`;
  $('#ptCo', el).onclick = e => { const k = e.target.dataset.k; if (!k) return; PT.co = k; PT.vendor = ''; viewPoTrack(el); };
  $('#ptF', el).onclick = e => { const k = e.target.dataset.k; if (!k) return; PT.f = k; viewPoTrack(el); };
  $$('.kpi[data-f]', el).forEach(k => k.onclick = () => { PT.f = k.dataset.f; viewPoTrack(el); });
  $('#ptWin', el).onclick = e => { const w = +e.target.dataset.w; if (!w) return; PT.win = w; viewPoTrack(el); };
  $('#ptV', el).onchange = e => { PT.vendor = e.target.value; viewPoTrack(el); };
  $('#ptReload', el).onclick = () => { delete PT.data[PT.co]; viewPoTrack(el); };
  $('#ptQ', el).oninput = e => { PT.q = e.target.value; if (e.isComposing) return; clearTimeout(PT._qt); PT._qt = setTimeout(() => { if ($('#ptQ', el)) viewPoTrack(el); }, 150); };
  $('#ptQ', el).addEventListener('compositionend', e => { PT.q = e.target.value; viewPoTrack(el); });
  if (_keep) { const i = $('#ptQ', el); i.focus(); try { i.setSelectionRange(_keep[0], _keep[1]); } catch { } }
  bindSortTh($('#ptTbl', el), PT, () => viewPoTrack(el));
  $$('#ptTbl tr[data-key]', el).forEach(r => r.onclick = () => openDrawer(r.dataset.key));
  $$('#prwTbl tr[data-key]', el).forEach(r => r.onclick = () => openDrawer(r.dataset.key));
  $$('tr[data-vendor]', el).forEach(r => r.onclick = () => { PT.vendor = PT.vendor === r.dataset.vendor ? '' : r.dataset.vendor; viewPoTrack(el); window.scrollTo({ top: 0, behavior: 'smooth' }); });
}

/* ==========================================================================
   📅 แผนสั่งล่วงหน้า 1 เดือน (11 พ.ย. 2569 · เจ้าของ: "Forecast ล่วงหน้ายาว 1 เดือนว่าต้องสั่งกี่ชิ้น แล้วค่อยสั่งแซมเสริม
       เพื่อลดค่าขนส่ง และให้ Supplier เตรียมของให้พร้อมส่ง ลด Lead time")
   แนวคิด = Blanket order / Scheduled release: บอกผู้ขายยอดทั้งเดือนล่วงหน้า แล้วแบ่งส่งเป็นรอบ (1/2/4 รอบ) รวมทุก SKU ของผู้ขายเดียวกันส่งพร้อมกัน
   ต่อ SKU: ใช้ 30 วัน (D30) = ค่าพยากรณ์ AI เดือนหน้า (it.fc_next · confOf ≠ none/low) ไม่มีก็ Max รายเดือน 3 เดือน ×(1+covBuffer%) · rate = D30/30
   ต่อผู้ขาย: รอบแรกส่งวันที่ D0 = LT จริง (r.ltBase) ที่ยาวสุดของ SKU ที่ต้องสั่ง → รอบ k ส่งวันที่ d_k = D0 + (k−1)×30/N · แผนครอบคลุมถึง D0+30
   จำนวนรอบ k (สะสม): q_k = ปัด( rate × d_{k+1} + Safety − (พร้อมใช้ + PO ค้าง) − Σ รอบก่อน )  (d_{N+1} = D0+30 · Safety = rate × r.safetyDays)
     ปัดขึ้นตาม it.mult · ถ้า 0<q<it.moq ยกเป็น moq (รอบถัดไปลดลงเองเพราะคิดแบบสะสม)
   ⚠ ขาดก่อนรอบแรก = (พร้อมใช้ + PO ค้าง) < rate × D0 → ต้อง "สั่งแซม/เร่ง" แยก (ดูแท็บ 🏭 คลังหลักใกล้หมด)
   ส่งรอบแรกเข้าคิว PR ได้ (confirmSendPr) · Export Excel มุมบน = ตารางสรุปผู้ขาย + ตารางราย SKU ส่งให้ Supplier เตรียมของ
   **ไม่เปลี่ยนสี/Status/ยอดแนะนำสั่งเดิม** — เป็นแผนแยก
   ========================================================================== */
const MP = { co: null, n: 2, q: '', sup: '', sel: new Set(), sort: 'sup', dir: 1, onlyGap: false };
function monthPlan(co, N) {
  const today = thTodayISO(), t0 = Date.parse(today + 'T00:00:00Z');
  const cand = [];
  for (const x of S.rows) {
    const it = x.it, r = x.r;
    if ((it.company || 'SLC') !== co || it.active === 'INACTIVE') continue;
    if (mtoHide() && isMto(it)) continue;
    if (exHide() && isEx(it)) continue;
    if (teamOvrOf(it)) continue;
    const cf = confOf(it), fcOk = cf.k !== 'none' && cf.k !== 'low' && +it.fc_next > 0;
    const peak = r.covPeak ? r.covPeak.daily * 30 : 0;
    const d30 = fcOk ? +it.fc_next : peak;
    if (!(d30 > 0)) continue;
    cand.push({ it, base: r, cf, key: selKey(it), src: fcOk ? 'ai' : 'max', d30, rate: d30 / 30, have: Math.max(0, +r.available || 0) + Math.max(0, +r.po || 0),
      safety: d30 / 30 * Math.max(0, +r.safetyDays || 0), lt: Math.max(0, +(r.ltBase ?? r.lt) || 0), sup: it.supplier || '(ไม่ระบุผู้ขาย)' });
  }
  // 13 พ.ย. 2569 (policy F ใน Backtest): รอบแรกของแต่ละ SKU = Lead time ของ SKU นั้นเอง (ไม่รอ SKU ที่ LT ยาวสุดของผู้ขาย)
  // วันสั่งของผู้ขายเดียวกันยังเป็นวันเดียวกัน (รวมคันส่ง) — D0 เก็บ LT ต่ำสุด–สูงสุดไว้แสดงในสรุปผู้ขาย
  const D0 = {}, D0min = {};
  const gap = 30 / N, out = [];
  for (const c of cand) {
    const d0 = c.lt;
    const mult = +c.it.mult > 0 ? +c.it.mult : 0, moq = +c.it.moq > 0 ? +c.it.moq : 0;
    const qs = []; let cum = 0;
    for (let k = 1; k <= N; k++) {
      const dNext = k === N ? d0 + 30 : d0 + k * gap;
      let q = Math.ceil(c.rate * dNext + c.safety - c.have - cum - 1e-9);
      if (q > 0) { if (mult) q = Math.ceil(q / mult) * mult; if (moq && q < moq) q = moq; } else q = 0;
      qs.push(q); cum += q;
    }
    if (!(cum > 0)) continue;
    const short = c.have < c.rate * d0 ? Math.ceil(d0 - c.have / c.rate) : 0;
    out.push({ ...c, r: aiEval(c.it), d0, qs, total: cum, short, cost: +c.it.cost || 0, val: cum * (+c.it.cost || 0) });
    D0[c.sup] = Math.max(D0[c.sup] || 0, d0); D0min[c.sup] = Math.min(D0min[c.sup] ?? 1e9, d0);
  }
  const iso = d => new Date(t0 + Math.round(d) * 864e5).toISOString().slice(0, 10);
  const dates = (sup, lt) => Array.from({ length: N }, (_, i) => iso((lt || 0) + i * gap));   // วันที่ของแต่ละรอบ = วันที่ของถึง (LT + i×ช่วง) · ส่ง lt=0 = วันสั่ง
  return { rows: out, dates, D0, D0min };
}
function viewMonthPlan(el) {
  const _ae = document.activeElement, _keep = _ae && _ae.id === 'mpQ' ? [_ae.selectionStart, _ae.selectionEnd] : null;
  if (!MP.co || !companies().includes(MP.co)) MP.co = S.f.co !== 'ALL' && companies().includes(S.f.co) ? S.f.co : (companies()[0] || 'SLC');
  const N = MP.n, plan = monthPlan(MP.co, N), all = plan.rows;
  const bySup = {};
  for (const x of all) { const o = bySup[x.sup] || (bySup[x.sup] = { k: x.sup, n: 0, rv: Array(N).fill(0), val: 0, short: 0, ai: 0 }); o.n++; o.val += x.val; x.qs.forEach((q, i) => o.rv[i] += q * x.cost); if (x.short) o.short++; if (x.src === 'ai') o.ai++; }
  const sups = Object.values(bySup).sort((a, b) => b.val - a.val);
  const q = MP.q.trim().toLowerCase();
  const list = all.filter(x => (!MP.sup || x.sup === MP.sup) && (!MP.onlyGap || x.short > 0) && (!q || `${x.it.code} ${x.it.inv_id || ''} ${x.it.name} ${x.sup}`.toLowerCase().includes(q)));
  const cols = [
    { k: 'sup', label: 'ผู้ขาย', get: x => x.sup + '|' + String(1e12 - x.val).padStart(13, '0') },
    { k: 'code', label: 'SKU / ชื่อ', get: x => x.it.code },
    { k: 'd30', label: 'ใช้ 30 วัน', num: true, get: x => x.d30, title: '🤖 = ค่าพยากรณ์ AI เดือนหน้า · Max = เดือนสูงสุด 3 เดือน +buffer' },
    { k: 'have', label: 'มีอยู่ + PO', num: true, get: x => x.have },
    ...Array.from({ length: N }, (_, i) => ({ k: 'r' + i, label: `รอบ ${i + 1}`, num: true, get: x => x.qs[i] })),
    { k: 'total', label: 'รวมทั้งเดือน', num: true, get: x => x.total },
    { k: 'val', label: 'มูลค่า', num: true, get: x => x.val },
  ];
  const col = cols.find(c => c.k === MP.sort) || cols[0];
  list.sort((a, b) => { const p = col.get(a), q2 = col.get(b); return (p > q2 ? 1 : p < q2 ? -1 : 0) * MP.dir; });
  const sumV = all.reduce((a, x) => a + x.val, 0), r1V = all.reduce((a, x) => a + x.qs[0] * x.cost, 0), nShort = all.filter(x => x.short).length, nAi = all.filter(x => x.src === 'ai').length;
  const selRows = list.filter(x => MP.sel.has(x.key) && x.qs[0] > 0), selV = selRows.reduce((a, x) => a + x.qs[0] * x.cost, 0);
  const dShort = s => fmtDate(s);
  el.innerHTML = `
  <div class="page-head"><div><h2>📅 แผนสั่งล่วงหน้า 1 เดือน</h2>
    <p class="muted">บอกผู้ขายยอดทั้งเดือนล่วงหน้า แล้วแบ่งส่งเป็นรอบ — รวมทุก SKU ของผู้ขายเดียวกันส่งพร้อมกัน (ลดค่าขนส่ง) และให้ผู้ขายเตรียมของรอ (ลด Lead time รอบถัดไป)</p></div>
    <div class="seg" id="mpCo">${companies().map(k => `<button data-k="${k}" class="${MP.co === k ? 'on' : ''}">${esc(COMPANY_LBL[k] || k)}</button>`).join('')}</div></div>
  <div class="kpis">
    <div class="kpi"><div class="n">${fmtBaht(sumV)}</div><div class="l">ยอดสั่งทั้งเดือน · ${fmt(all.length)} SKU · ${fmt(sups.length)} ผู้ขาย</div></div>
    <div class="kpi"><div class="n">${fmtBaht(r1V)}</div><div class="l">รอบ 1 (ต้องเปิด PR/PO ตอนนี้)</div></div>
    <div class="kpi" id="mpGapK" style="cursor:pointer" title="กดเพื่อกรอง"><div class="n bad">${fmt(nShort)} <small class="muted">SKU</small></div><div class="l">⚠ ของจะขาดก่อนรอบแรกมาถึง → สั่งแซม/เร่ง</div></div>
    <div class="kpi"><div class="n">${fmt(nAi)} <small class="muted">/ ${fmt(all.length)}</small></div><div class="l">🤖 ใช้ค่าพยากรณ์ AI (ที่เหลือใช้ Max 3 เดือน)</div></div>
  </div>
  <div class="toolbar" style="margin-top:12px">
    <span class="small muted">แบ่งส่ง</span><div class="seg" id="mpN">${[1, 2, 4].map(n => `<button data-n="${n}" class="${N === n ? 'on' : ''}">${n} รอบ/เดือน</button>`).join('')}</div>
    <select id="mpSup"><option value="">ผู้ขายทั้งหมด (${sups.length})</option>${sups.map(s => `<option value="${esc(s.k)}" ${MP.sup === s.k ? 'selected' : ''}>${esc(s.k)} · ${fmtBaht(s.val)}</option>`).join('')}</select>
    <input id="mpQ" placeholder="ค้นหา SKU / ชื่อ / ผู้ขาย" value="${esc(MP.q)}" style="min-width:220px">
    <label class="chk small"><input type="checkbox" id="mpGap" ${MP.onlyGap ? 'checked' : ''}> เฉพาะที่ขาดก่อนรอบแรก</label>
    <span class="small muted">${fmt(list.length)} รายการ</span>
    ${isPlanner() ? `<button class="btn btn-primary btn-sm" id="mpSend" ${selRows.length ? '' : 'disabled'} style="margin-left:auto">🛒 ส่งรอบ 1 เข้าคิว PR ${fmt(selRows.length)} รายการ${selRows.length ? ' · ' + fmtBaht(selV) : ''}</button>` : ''}</div>
  <div class="card" style="margin-top:12px"><h3>🤝 สรุปตามผู้ขาย <span class="small muted">(กดแถวเพื่อดูเฉพาะผู้ขายนั้น · วันที่ = วันที่ควรสั่งของแต่ละรอบ — SKU ของเจ้าเดียวกันสั่งวันเดียวกัน)</span></h3><div class="tbl-wrap"><table id="mpSTbl"><thead><tr>
    <th>ผู้ขาย</th><th class="num">SKU</th><th class="num">รอบแรกถึงใน (วัน)</th>${Array.from({ length: N }, (_, i) => `<th class="num">รอบ ${i + 1}</th>`).join('')}<th class="num">รวมทั้งเดือน</th><th class="num">⚠ ขาดก่อนรอบแรก</th></tr></thead><tbody>
    ${sups.map(s => { const ds = plan.dates(s.k, 0); return `<tr class="row ${MP.sup === s.k ? 'row-hi' : ''}" data-sup="${esc(s.k)}"><td><b>${esc(s.k)}</b></td><td class="num">${fmt(s.n)}</td><td class="num">${plan.D0min[s.k] === plan.D0[s.k] ? fmt(plan.D0[s.k]) : fmt(plan.D0min[s.k]) + '–' + fmt(plan.D0[s.k])}</td>
      ${s.rv.map((v, i) => `<td class="num">${fmtBaht(v)}<br><span class="small muted">สั่ง ${esc(dShort(ds[i]))}</span></td>`).join('')}<td class="num"><b>${fmtBaht(s.val)}</b></td><td class="num ${s.short ? 'bad' : ''}">${s.short ? fmt(s.short) : '–'}</td></tr>`; }).join('') || `<tr><td colspan="${N + 5}" class="muted">ไม่มีรายการที่ต้องสั่งใน 1 เดือนข้างหน้า</td></tr>`}
  </tbody></table></div></div>
  <div class="card" style="margin-top:12px"><h3>📋 แผนราย SKU</h3><div class="tbl-wrap"><table id="mpTbl"><thead><tr>${isPlanner() ? '<th><input type="checkbox" id="mpAll" title="เลือกทั้งหมดที่เห็น"></th>' : ''}${cols.map(c => `<th class="sortable${c.num ? ' num' : ''}" data-k="${c.k}"${c.title ? ` title="${esc(c.title)}"` : ''}>${esc(c.label)}${MP.sort === c.k ? (MP.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr></thead><tbody>
    ${list.slice(0, 600).map(x => { const it = x.it, uom = esc(it.uom || ''), ds = plan.dates(x.sup, x.d0), dso = plan.dates(x.sup, 0);
      return `<tr class="row" data-key="${x.key}">
      ${isPlanner() ? `<td class="nodrawer">${x.qs[0] > 0 ? `<input type="checkbox" class="mp-sel" data-k="${esc(x.key)}" ${MP.sel.has(x.key) ? 'checked' : ''}>` : ''}</td>` : ''}
      <td class="small">${esc(x.sup)}</td>
      <td class="name"><b>${esc(it.code)}</b> <span class="tag">${esc(it.whs)}</span> ${chip(x.base.level)}${isAutoPO(it) ? ' <span class="tag" title="Class AR* — Odoo สั่งเองตาม reordering rule">Auto</span>' : ''}<br><span class="small muted">${esc(it.name)}</span>${x.short ? `<br><span class="small bad">⚠ ของจะขาด ~${fmt(x.short)} วันก่อนรอบแรก — สั่งแซม/เร่ง</span>` : ''}</td>
      <td class="num">${fmt(x.d30)} <span class="small muted">${uom}</span><br><span class="small muted" title="${esc(x.cf.why)}">${x.src === 'ai' ? '🤖 AI' : 'Max 3 ด.'} · ${fmt(x.rate, 2)}/วัน</span></td>
      <td class="num">${fmt(x.have)}<br><span class="small muted">${fmt(x.base.available)} + PO ${fmt(x.base.po)}</span></td>
      ${x.qs.map((q2, i) => `<td class="num">${q2 ? `<b>${fmt(q2)}</b>` : '<span class="muted">–</span>'}<br><span class="small muted" title="สั่ง ${esc(dShort(dso[i]))}">ถึง ${esc(dShort(ds[i]))}</span></td>`).join('')}
      <td class="num"><b>${fmt(x.total)}</b> <span class="small muted">${uom}</span></td><td class="num">${fmtBaht(x.val)}</td></tr>`; }).join('') || `<tr><td colspan="${cols.length + 1}" class="muted">ไม่มีรายการ</td></tr>`}
    ${list.length > 600 ? `<tr><td colspan="${cols.length + 1}" class="muted">แสดง 600 จาก ${fmt(list.length)} — เลือกผู้ขาย/ค้นหาเพื่อกรอง (Export Excel ได้เฉพาะที่แสดง)</td></tr>` : ''}
  </tbody></table></div></div>
  <div class="callout" style="margin-top:12px"><b>วิธีคิด</b>: ใช้ 30 วัน = ค่าพยากรณ์ AI เดือนหน้า (เฉพาะ SKU ที่ AI มั่นใจกลาง/สูง) ไม่มีก็ใช้ยอดเดือนสูงสุด 3 เดือนล่าสุด +${fmt(S.global.covBuffer ?? 20)}%
    · รอบแรกของแต่ละ SKU = Lead time ของ SKU นั้นเอง (ไม่รอตัวที่ LT ยาวสุด) · วันที่สั่งของผู้ขายเดียวกันเป็นวันเดียวกัน · รอบถัดไปห่างกัน ${fmt(30 / N, 1)} วัน · แผนครอบคลุม 30 วันนับจากรอบแรก
    · จำนวนแต่ละรอบ = ให้ของพอถึงรอบถัดไป + Safety − (พร้อมใช้ + PO ค้าง) − ที่สั่งรอบก่อน · ปัดตามทวีคูณ/ขั้นต่ำ (MOQ) ของ SKU ถ้าตั้งไว้
    · SKU ที่ทีมใส่หมายเหตุ ปกติ/HOLD ไม่อยู่ในแผน · <b>ไม่เปลี่ยนสี/Status/ยอดแนะนำสั่งเดิม</b> · ปุ่ม Excel มุมบน = ไฟล์ส่งให้ผู้ขายเตรียมของ</div>`;
  $('#mpCo', el).onclick = e => { const k = e.target.dataset.k; if (!k) return; MP.co = k; MP.sup = ''; MP.sel.clear(); viewMonthPlan(el); };
  $('#mpN', el).onclick = e => { const n = +e.target.dataset.n; if (!n) return; MP.n = n; if (/^r\d/.test(MP.sort)) MP.sort = 'sup'; viewMonthPlan(el); };
  $('#mpSup', el).onchange = e => { MP.sup = e.target.value; viewMonthPlan(el); };
  $('#mpGap', el).onchange = e => { MP.onlyGap = e.target.checked; viewMonthPlan(el); };
  $('#mpGapK', el).onclick = () => { MP.onlyGap = !MP.onlyGap; viewMonthPlan(el); };
  $('#mpQ', el).oninput = e => { MP.q = e.target.value; if (e.isComposing) return; clearTimeout(MP._qt); MP._qt = setTimeout(() => { if ($('#mpQ', el)) viewMonthPlan(el); }, 150); };
  $('#mpQ', el).addEventListener('compositionend', e => { MP.q = e.target.value; viewMonthPlan(el); });
  if (_keep) { const i = $('#mpQ', el); i.focus(); try { i.setSelectionRange(_keep[0], _keep[1]); } catch { } }
  bindSortTh($('#mpTbl', el), MP, () => viewMonthPlan(el));
  $$('tr[data-sup]', el).forEach(r => r.onclick = () => { MP.sup = MP.sup === r.dataset.sup ? '' : r.dataset.sup; viewMonthPlan(el); });
  $$('.nodrawer', el).forEach(td => td.onclick = e => e.stopPropagation());
  $$('.mp-sel', el).forEach(cb => cb.onchange = () => { cb.checked ? MP.sel.add(cb.dataset.k) : MP.sel.delete(cb.dataset.k); viewMonthPlan(el); });
  const ca = $('#mpAll', el); if (ca) { const able = list.filter(x => x.qs[0] > 0); ca.checked = able.length > 0 && able.every(x => MP.sel.has(x.key)); ca.onchange = () => { able.forEach(x => ca.checked ? MP.sel.add(x.key) : MP.sel.delete(x.key)); viewMonthPlan(el); }; }
  $$('#mpTbl tr[data-key]', el).forEach(r => r.onclick = () => openDrawer(r.dataset.key));
  const sb = $('#mpSend', el); if (sb) sb.onclick = () => {
    for (const x of selRows) PR.qty.set(x.key, x.qs[0]);
    confirmSendPr(el, selRows, () => { MP.sel.clear(); viewMonthPlan(el); });
  };
}

/** หน้า 🏬 เบิกรายสาขา */
function viewBranches(el) {
  // ค่าเริ่มต้นตามบริษัทที่เลือกอยู่ในหน้าอื่น · แต่ถ้าผู้ใช้กดสลับในหน้านี้แล้ว ให้จำไว้ (อย่ารีเซ็ตทุกครั้งที่วาดใหม่)
  if (!BR.co || !companies().includes(BR.co)) BR.co = S.f.co !== 'ALL' && companies().includes(S.f.co) ? S.f.co : (companies()[0] || 'SLC');
  el.innerHTML = `
  <div class="page-head"><div><h2>การเบิกรายสาขา 🏬</h2>
    <p class="muted">ของที่แต่ละสาขาเบิกออกไปให้ลูกค้าจริง (จาก Odoo) — ดูว่า demand อยู่ที่สาขาไหน กี่ชิ้น กี่บาท และกำลังขึ้นหรือลง</p></div>
    <div class="seg" id="brCo">${companies().map(k => `<button data-k="${k}" class="${BR.co === k ? 'on' : ''}">${esc(COMPANY_LBL[k] || k)}</button>`).join('')}</div>
  </div>
  <div class="callout" style="margin-bottom:12px"><b>ที่มาของตัวเลข:</b> <code>stock.move.line</code> ที่ปลายทางเป็นลูกค้า (นิยามเดียวกับ "การใช้ต่อเดือน" ที่พิสูจน์กับไฟล์ Master แล้ว 92.6%)
    แยกตาม location ต้นทาง = สาขาที่ให้บริการ · <b>รวมทุกสาขา = ยอดใช้ของ SKU</b> ตัวเดียวกับที่ใช้คิด AVG/ROP ทั้งเว็บ
    · มูลค่า = จำนวน × ต้นทุนต่อหน่วยปัจจุบัน · ไม่รวมการโอนคลัง→สาขา (นั่นคือการเติมสต็อก ไม่ใช่ demand)</div>
  <div id="brBody"><div class="card"><p class="muted">กำลังโหลด…</p></div></div>`;
  $('#brCo', el).onclick = e => { const k = e.target.dataset.k; if (!k) return; BR.co = k; BR.pick = null; BR.detail = null; viewBranches(el); };
  renderBranches(el);
}
/** การ์ด "สาขาที่ถือของเกินมากที่สุด" — ยืด/หุบได้ (6 ต.ค. 2569: เจ้าของว่า "ดูห่างจนน่ากลัว ทำให้ ยืด หุบ ได้")
 *  ค่าเริ่มต้นโชว์ 8 สาขาแรก ตารางแคบชิดซ้าย · ▾ แสดงทั้งหมด = 30 สาขา (เลื่อนในกรอบ) · ▾ หุบ = เหลือแต่หัวการ์ด (จำไว้ในเครื่อง) */
function hoardBrCard(brList, keep) {
  if (!brList.length) return '';
  const hide = HD_BR.hide, full = HD_BR.full, cap = full ? 30 : 8, tot = brList.reduce((a, b) => a + b.v, 0);
  return `<div class="card hd-br-card" style="margin-top:12px">
    <div class="hd-br-head"><h3 style="margin:0">🏬 สาขาที่ถือของเกินมากที่สุด</h3>
      <span class="small muted">${fmt(brList.length)} สาขา · รวม ${fmtBaht(tot)}</span><span class="spacer"></span>
      ${!hide && brList.length > 8 ? `<button class="btn btn-ghost btn-sm" id="hdBrMore">${full ? '▴ แสดงน้อยลง' : `▾ แสดงทั้งหมด (${Math.min(30, brList.length)})`}</button>` : ''}
      <button class="btn btn-ghost btn-sm" id="hdBrToggle" title="หุบ/ขยายการ์ดนี้">${hide ? '▸ ขยาย' : '▾ หุบ'}</button></div>
    ${hide ? '' : `<p class="small muted" style="margin:4px 0 6px">เฉพาะ SKU ที่ติดป้าย · เกินกว่าการเบิก ${fmt(keep)} เดือนของสาขานั้นเอง · กดสาขาเพื่อกรองรายการด้านล่าง · กดหัวคอลัมน์เพื่อเรียง</p>
    <div class="tbl-wrap" style="max-height:${full ? '420px' : 'none'}"><table class="small hd-br-tbl" id="hdBrTbl"><thead><tr>${HD_BR_COLS.map(c => sortTh(c.k, c.label, HD_BR.sort, HD_BR.dir, c.num)).join('')}</tr></thead><tbody>
    ${brList.slice(0, cap).map(b => `<tr class="row ${HD_BR.pick === b.k ? 'sel' : ''}" data-br="${esc(b.k)}" style="cursor:pointer"><td><b>${esc(brFull(b.k))}</b>${brHasName(b.k) ? ` <span class="muted small">${esc(b.k)}</span>` : ''}</td><td class="muted">${esc([...b.kind].filter(Boolean).join(', '))}</td><td class="num">${fmt(b.skus)}</td><td class="num"><b>${fmtBaht(b.v)}</b></td></tr>`).join('')}
    ${brList.length > cap ? `<tr><td colspan="4" class="muted">…และอีก ${fmt(brList.length - cap)} สาขา</td></tr>` : ''}
    </tbody></table></div>`}</div>`;
}
/** branch hoard (⚖️ สาขาตุน) table columns for sorting */
const HD_BR_COLS = [
  { k: 'k', label: 'สาขา', get: r => brFull(r.k).toLowerCase() },
  { k: 'kind', label: 'ประเภท', get: r => [...r.kind].filter(Boolean).join(', ').toLowerCase() },
  { k: 'skus', label: 'SKU', num: true, get: r => r.skus },
  { k: 'v', label: 'มูลค่า', num: true, get: r => r.v },
];

const BR_COLS = [
  { k: 'name',  label: 'สาขา',            get: r => r.name.toLowerCase() },
  { k: 'kind',  label: 'ประเภท',          get: r => r.p.kind },
  { k: 'skus',  label: 'SKU ที่เบิก',      num: true, get: r => r.skus },
  { k: 'qty',   label: 'จำนวนรวม',        num: true, get: r => r.qty },
  { k: 'value', label: 'มูลค่ารวม',       num: true, get: r => r.value, title: 'จำนวน × ต้นทุนต่อหน่วย' },
  { k: 'l3',    label: 'มูลค่า 3 เดือนล่าสุด', num: true, get: r => r.l3 },
  { k: 'share', label: 'สัดส่วน',          num: true, get: r => r.value },
  { k: 'trend', label: 'แนวโน้ม',          num: true, get: r => r.tr ?? -9, title: '3 เดือนล่าสุด เทียบ 3 เดือนก่อนหน้า (มูลค่า)' },
];
async function renderBranches(el) {
  const body = $('#brBody', el);
  let d;
  try { d = await api(`/api/branches?company=${encodeURIComponent(BR.co)}`); } catch (e) { body.innerHTML = `<div class="card"><p class="bad">โหลดไม่สำเร็จ: ${esc(e.message)}</p></div>`; return; }
  if (!$('#brBody', el)) return;
  BR.data = d.summary;
  if (!d.summary || !Object.keys(d.summary.branches || {}).length) {
    body.innerHTML = `<div class="card"><p><b>ยังไม่มีข้อมูลรายสาขาของ ${esc(COMPANY_LBL[BR.co] || BR.co)}</b></p>
      <p class="muted">ข้อมูลชุดนี้เพิ่งเริ่มเก็บ 21 ก.ย. 2569 — ต้องเปิด <b>RUN.bat</b> ของ Auto_Approve_Odoo (รุ่นใหม่) ให้ส่ง Master รอบใหม่ขึ้นมาก่อน 1 ครั้ง
      ${d.companies?.length ? `· ตอนนี้มีของ: ${d.companies.map(esc).join(', ')}` : ''}</p></div><div id="brSvcList" style="margin-top:12px"></div>`;
    renderBranchSvcList($('#brSvcList', body), BR.co);
    return;
  }
  const months = d.summary.months || [];
  const rows = Object.entries(d.summary.branches).map(([name, o]) => ({
    name, p: brParse(name), skus: o.skus, qty: brSum(o.qty), value: brSum(o.value), l3: brSum(brLastN(o.value, 3)),
    tr: brTrend(o.value), qtyArr: o.qty, valArr: o.value }));
  const totV = rows.reduce((a, r) => a + r.value, 0);
  const col = BR_COLS.find(c => c.k === BR.sort) || BR_COLS[4];
  rows.sort((a, b) => { const x = col.get(a), y = col.get(b); return (x > y ? 1 : x < y ? -1 : 0) * BR.dir; });
  const kinds = uniq(rows.map(r => r.p.kind)).filter(Boolean);
  body.innerHTML = `
  <div class="kpi-grid" style="margin-bottom:12px">
    <div class="kpi-card"><div class="l">สาขา/จุดที่มีการเบิก</div><div class="v">${fmt(rows.length)}</div><div class="s muted">${kinds.map(k => `${BR_KIND[k] || k} ${rows.filter(r => r.p.kind === k).length}`).join(' · ')}</div></div>
    <div class="kpi-card"><div class="l">มูลค่าที่เบิกออก ${fmt(months.length)} เดือน</div><div class="v">${fmtBaht(totV)}</div><div class="s muted">${fmtYM(months[0])} – ${fmtYM(months[months.length - 1])}</div></div>
    <div class="kpi-card"><div class="l">สาขาอันดับ 1</div><div class="v" style="font-size:20px">${esc(brFull([...rows].sort((a, b) => b.value - a.value)[0]?.p.branch || '–'))}</div><div class="s muted">${fmt([...rows].sort((a, b) => b.value - a.value)[0]?.value / totV * 100)}% ของมูลค่าทั้งหมด</div></div>
    <div class="kpi-card"><div class="l">ข้อมูลรอบล่าสุด</div><div class="v" style="font-size:20px">${fmtDate(d.summary.ts)}</div><div class="s muted">จาก ${fmt(d.summary.skuRows)} SKU ที่มีข้อมูลรายสาขา</div></div>
  </div>
  <div class="card" style="margin-bottom:12px"><h3>มูลค่าการเบิกรายเดือน — 8 สาขาแรก</h3><div style="height:260px"><canvas id="brChart"></canvas></div></div>
  <div class="card">
    <div class="card-head"><h3>ทุกสาขา <span class="muted">${fmt(rows.length)}</span></h3><span class="spacer"></span><span class="small muted">กดชื่อสาขาเพื่อดู SKU ที่เบิก · กดหัวคอลัมน์เพื่อเรียง</span></div>
    <div class="tbl-wrap"><table><thead><tr>${BR_COLS.map(c => sortTh(c.k, c.label, BR.sort, BR.dir, c.num, c.title)).join('')}</tr></thead><tbody>
      ${rows.map(r => `<tr class="row ${BR.pick === r.name ? 'sel' : ''}" data-br="${esc(r.name)}" style="cursor:pointer">
        <td><b>${esc(brFull(r.p.branch))}</b> <span class="muted small"><code>${esc(r.name)}</code></span></td>
        <td>${esc(r.p.kindLbl || '–')}</td>
        <td class="num">${fmt(r.skus)}</td><td class="num">${fmt(r.qty)}</td>
        <td class="num"><b>${fmtBaht(r.value)}</b></td><td class="num">${fmtBaht(r.l3)}</td>
        <td class="num">${fmt(r.value / totV * 100, 1)}%</td>
        <td class="num ${r.tr === null ? 'muted' : r.tr > 0.2 ? 'bad' : r.tr < -0.2 ? 'muted' : ''}">${r.tr === null ? '–' : (r.tr > 0 ? '+' : '') + fmt(r.tr * 100) + '%'}</td></tr>`).join('')}
    </tbody></table></div>
  </div>
  <div id="brDetail" style="margin-top:12px"></div>`;
  bindSortTh(body, BR, () => renderBranches(el));
  $$('tr[data-br]', body).forEach(tr => tr.onclick = () => { BR.pick = tr.dataset.br; renderBranchDetail(el); $$('tr[data-br]', body).forEach(x => x.classList.toggle('sel', x.dataset.br === BR.pick)); });
  drawBranchChart(rows, months);
  if (BR.pick) renderBranchDetail(el);
}
function drawBranchChart(rows, months) {
  const ctx = $('#brChart'); if (!ctx || !window.Chart) return;
  killChart('br');
  const top = [...rows].sort((a, b) => b.value - a.value).slice(0, 8);
  const palette = ['#2eaeca', '#f07b4f', '#8e6bd6', '#3fb27f', '#e0b13a', '#d65a8e', '#5b7fd6', '#8a8f98'];
  S.charts.br = new Chart(ctx, {
    type: 'bar',
    data: { labels: months.map(fmtYM), datasets: top.map((r, i) => ({ label: brFull(r.p.branch) + (r.p.kind ? '-' + r.p.kind : ''), data: r.valArr, backgroundColor: palette[i % palette.length], stack: 's' })) },
    options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `${c.dataset.label}: ${fmtBaht(c.raw)}` } } },
      scales: { x: { stacked: true, grid: { display: false }, ticks: { color: '#898781', font: { size: 11 } } }, y: { stacked: true, beginAtZero: true, grid: { color: '#e1e0d9' }, border: { display: false }, ticks: { color: '#898781', callback: v => fmt(v / 1000) + 'K' } } } },
  });
}
async function renderBranchDetail(el) {
  const box = $('#brDetail', el); if (!box || !BR.pick) return;
  box.innerHTML = `<div class="card"><p class="muted">กำลังโหลด SKU ของ ${esc(BR.pick)}…</p></div>`;
  let d;
  try { d = await api(`/api/branches/${encodeURIComponent(BR.co)}/${encodeURIComponent(BR.pick)}`); } catch (e) { box.innerHTML = `<div class="card"><p class="bad">${esc(e.message)}</p></div>`; return; }
  if (!$('#brDetail', el) || BR.pick !== d.branch) return;
  const months = BR.data?.months || [];
  const rows = d.rows.map(r => {
    const row = S.rows.find(x => (x.it.company || 'SLC') === BR.co && x.it.code === r.code && x.it.whs === r.whs) || S.rows.find(x => (x.it.company || 'SLC') === BR.co && x.it.code === r.code);
    const tot = brSum(r.u);
    return { ...r, tot, val: tot * (+r.cost || 0), l3: brSum(brLastN(r.u, 3)), tr: brTrend(r.u), row,
      share: row ? tot / Math.max(1e-9, brSum(row.it.u)) : null };
  }).sort((a, b) => b.val - a.val);
  const totV = rows.reduce((a, r) => a + r.val, 0);
  const p = brParse(d.branch), lbl = months.slice(-3).map(fmtYM);
  box.innerHTML = `<div class="card" style="border-left:3px solid var(--brand)">
    <div class="card-head"><h3>🏬 ${esc(brFull(p.branch))} <span class="muted">${esc(p.kindLbl)} · <code>${esc(d.branch)}</code></span> — ${fmt(rows.length)} SKU · ${fmtBaht(totV)}</h3>
      <span class="spacer"></span><button class="btn btn-ghost btn-sm" id="brClose">✕ ปิด</button></div>
    <p class="small muted" style="margin:0 0 8px">กดชื่อสินค้าเพื่อเปิดหน้า SKU (ROP / trend) · "สัดส่วนของ SKU" = สาขานี้กินกี่ % ของยอดใช้ทั้งหมดของ SKU นั้น (สูง = สาขานี้คือผู้ใช้หลัก ถ้าสต็อกที่นี่ขาด ยอดรวมจะหายไปด้วย)</p>
    <div class="tbl-wrap"><table><thead><tr><th>สินค้า</th><th class="num">${esc(lbl[0] || '')}</th><th class="num">${esc(lbl[1] || '')}</th><th class="num">${esc(lbl[2] || '')}</th>
      <th class="num">รวม</th><th class="num">มูลค่า</th><th class="num">สัดส่วนของ SKU</th><th class="num">แนวโน้ม</th><th>สถานะสต็อก</th></tr></thead><tbody>
      ${rows.slice(0, 200).map(r => { const l3 = brLastN(r.u, 3); while (l3.length < 3) l3.unshift(null); const key = r.row ? `${r.row.it.company || 'SLC'}|${r.row.it.whs}|${r.row.it.code}` : '';
        return `<tr>
        <td>${key ? `<a class="br-open" href="javascript:void 0" data-key="${esc(key)}"><b>${esc(r.name || r.code)}</b> ↗</a>` : `<b>${esc(r.name || r.code)}</b>`}<div class="muted small"><code>${esc(r.code)}</code> · ${esc(r.uom || '')}</div></td>
        <td class="num">${fmt(l3[0], 1)}</td><td class="num">${fmt(l3[1], 1)}</td><td class="num">${fmt(l3[2], 1)}</td>
        <td class="num"><b>${fmt(r.tot, 1)}</b></td><td class="num">${fmtBaht(r.val)}</td>
        <td class="num">${r.share === null ? '–' : fmt(Math.min(100, r.share * 100)) + '%'}</td>
        <td class="num ${r.tr === null ? 'muted' : r.tr > 0.2 ? 'bad' : ''}">${r.tr === null ? '–' : (r.tr > 0 ? '+' : '') + fmt(r.tr * 100) + '%'}</td>
        <td>${r.row ? chip(r.row.r.level) + ` <span class="small muted">เหลือใช้ ${r.row.r.covDays === null || r.row.r.covDays === undefined ? '–' : fmt(r.row.r.covDays) + ' วัน'}</span>` : '<span class="muted small">ไม่อยู่ในรายการ SKU</span>'}</td></tr>`; }).join('')}
      ${rows.length > 200 ? `<tr><td colspan="9" class="muted">แสดง 200 จาก ${fmt(rows.length)} SKU</td></tr>` : ''}
    </tbody></table></div></div>`;
  $('#brClose', box).onclick = () => { BR.pick = null; box.innerHTML = ''; $$('tr[data-br]', el).forEach(x => x.classList.remove('sel')); };
  $$('.br-open', box).forEach(a => a.onclick = e => { e.preventDefault(); openDrawer(a.dataset.key); });
  box.insertAdjacentHTML('beforeend', '<div id="brSvc" style="margin-top:12px"></div>');
  renderBranchServices($('#brSvc', box), BR.co, p.branch);
  box.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* ==========================================================================
   🩺 บริการของสาขา (JO Master) × ของที่สาขาเบิก (Odoo) — 30 ก.ย. 2569
   เจ้าของ: "แต่ละสาขามี Service อะไรบ้าง จาก Jo Master และเทียบว่าของที่สาขานั้นเบิก สัมพันธ์กับ Service ที่ให้บริการไหม"
   · บริการ + "ควรใช้ตาม BOM" มาจาก scripts/export_branch_services.py (อ่าน JO + BOM_COGS ในเครื่อง) → ตาราง branch_services
   · เบิกจริง = items.branch_json รวมทุก location ที่ขึ้นต้นด้วยรหัสสาขา (CLP-CNI + CLP-HCN …) — ชุดเดียวกับตารางด้านบน
   · เทียบเฉพาะเดือนที่มีทั้ง 2 ฝั่ง · อัตราส่วน = เบิกจริง ÷ ควรใช้ · 0.7–1.3 = สอดคล้อง (BOM เป็นสูตรมาตรฐาน ไม่ใช่ของจริงทุกเคส)
   ========================================================================== */
const BSV = { cache: {}, filt: 'all', showAll: false, showAllSvc: false };
const BSV_LO = 0.7, BSV_HI = 1.3;
const BSV_V = {
  ok:    { l: '✅ สอดคล้อง', c: '#2f9e6b', t: `เบิกจริงอยู่ในช่วง ${BSV_LO * 100}–${BSV_HI * 100}% ของที่ควรใช้ตาม BOM` },
  over:  { l: '⬆ เบิกเกิน', c: '#d64545', t: `เบิกจริงมากกว่าที่ควรใช้เกิน ${Math.round((BSV_HI - 1) * 100)}% — ของหาย / ใช้เกินสูตร / บริการไม่ได้ลง JO / BOM ไม่ตรงหน้างาน` },
  under: { l: '⬇ เบิกน้อยกว่า', c: '#d98a1f', t: `เบิกจริงน้อยกว่า ${BSV_LO * 100}% ของที่ควรใช้ — ใช้ของทดแทน / เบิกจาก location อื่น / ไม่ได้ตัดเบิกใน Odoo` },
  nosvc: { l: '❓ เบิกแต่ไม่มีบริการ', c: '#8e6bd6', t: 'มีการเบิกออก แต่ไม่มีบริการใน JO ของสาขานี้ที่ BOM ใช้ของตัวนี้ (บริการไม่มีสูตร หรือเป็นของใช้ทั่วไป)' },
  nouse: { l: '⚠ มีบริการแต่ไม่เบิก', c: '#d98a1f', t: 'มีบริการที่ตาม BOM ต้องใช้ของตัวนี้ แต่ไม่มีการเบิกออกจากสาขานี้เลย' },
};
async function renderBranchServices(box, co, branch) {
  if (!box) return;
  const code = String(branch || '').toUpperCase(), ck = co + '|' + code;
  if (!BSV.cache[ck]) box.innerHTML = `<div class="card"><p class="muted">กำลังโหลดบริการของสาขา ${esc(code)}…</p></div>`;
  let d;
  try { d = BSV.cache[ck] || (BSV.cache[ck] = await api(`/api/branch-services/${encodeURIComponent(co)}/${encodeURIComponent(code)}`)); }
  catch (e) { box.innerHTML = `<div class="card"><p class="bad">โหลดบริการไม่สำเร็จ: ${esc(e.message)}</p></div>`; return; }
  const head = `<h3>🩺 บริการของสาขา ${esc(code)} × ของที่เบิก <span class="small muted">(JO Master × BOM เทียบกับการเบิกจริงใน Odoo)</span></h3>`;
  if (!d.data) {
    box.innerHTML = `<div class="card">${head}<p><b>ยังไม่มีข้อมูลบริการของสาขานี้</b></p>
      <p class="small muted">รันคำสั่งนี้ใน PowerShell (ในโฟลเดอร์ <code>demand-planning-dashboard\\dp</code>) แล้วกดชื่อสาขาใหม่ — ขั้นตอนเต็มอยู่ในหน้า "คู่มือ" → 🗓 อัปเดตข้อมูลประจำวัน</p>
      <pre class="small" style="white-space:pre-wrap">python scripts\\export_branch_services.py --pin &lt;PIN ทีม planner&gt;</pre></div>`;
    return;
  }
  const M = d.months || [], BM = d.brMonths || [];
  const common = M.filter(m => BM.includes(m));
  const iM = common.map(m => M.indexOf(m)), iB = common.map(m => BM.indexOf(m));
  const sumM = a => iM.reduce((t, i) => t + (+(a || [])[i] || 0), 0), sumB = a => iB.reduce((t, i) => t + (+(a || [])[i] || 0), 0);
  const svc = (d.data.services || []).map(x => ({ ...x, tot: brSum(x.s), vis: brSum(x.v), l3: brSum(brLastN(x.s, 3)) })).sort((a, b) => b.tot - a.tot);
  // ---- เทียบ ควรใช้ (BOM) vs เบิกจริง (Odoo) ----
  const ex = d.data.expect || {}, byCode = new Map(), rows = new Map();
  for (const [k, e] of Object.entries(ex)) for (const c of e.codes || []) if (!byCode.has(c)) byCode.set(c, k);
  for (const [k, e] of Object.entries(ex)) rows.set(k, { key: k, label: e.label, codes: e.codes || [], alt: !!e.alt, uom: e.uom, qsrc: e.qsrc, via: e.via || [], exp: common.length ? sumM(e.q) : 0, act: 0, items: [] });
  for (const a of d.actual || []) {
    const k = byCode.get(a.inv_id) || byCode.get(a.code) || ('act:' + a.code);
    const r = rows.get(k) || { key: k, label: a.name || a.code, codes: uniq([a.code, a.inv_id].filter(x => x && String(x) !== '0')), alt: false, uom: a.uom, qsrc: '', via: [], exp: 0, act: 0, items: [] };
    r.act += common.length ? sumB(a.u) : 0; r.items.push(a); if (!r.uom) r.uom = a.uom; rows.set(k, r);
  }
  const costOf = r => {
    const it = r.items.find(x => +x.cost); if (it) return +it.cost;
    const x = S.rows.find(y => (y.it.company || 'SLC') === co && r.codes.some(c => c === y.it.inv_id || c === y.it.code));
    return x ? +x.it.cost || 0 : 0;
  };
  const list = [...rows.values()].filter(r => r.exp > 1e-4 || r.act > 1e-4).map(r => {
    const ratio = r.exp > 1e-4 ? r.act / r.exp : null;
    const v = r.exp <= 1e-4 ? 'nosvc' : r.act <= 1e-4 ? 'nouse' : ratio > BSV_HI ? 'over' : ratio < BSV_LO ? 'under' : 'ok';
    const cost = costOf(r);
    return { ...r, ratio, v, cost, gap: Math.abs(r.act - r.exp) * cost, val: Math.max(r.act, r.exp) * cost };
  }).sort((a, b) => b.gap - a.gap || b.val - a.val || b.act - a.act);
  const cnt = k => list.filter(r => r.v === k).length;
  const totVal = list.reduce((a, r) => a + r.val, 0), okVal = list.filter(r => r.v === 'ok').reduce((a, r) => a + r.val, 0);
  const shown = list.filter(r => BSV.filt === 'all' || r.v === BSV.filt);
  const lim = BSV.showAll ? shown : shown.slice(0, 60);
  const svcShow = BSV.showAllSvc ? svc : svc.slice(0, 15);
  const cov = d.data.bom_cover;
  const pctTxt = x => x == null ? '–' : fmt(x * 100) + '%';
  box.innerHTML = `<div class="card" style="border-left:3px solid #8e6bd6">${head}
    <p class="small muted" style="margin:0 0 8px">บริการจาก JO Master ของ <b>${esc(d.data.name || code)}</b> · ${fmtYM(M[0])} – ${fmtYM(M[M.length - 1])} · อัปเดต ${fmtDate(d.updated_at)}
      · ของที่เบิกรวม ${fmt(d.locations.length)} location: ${d.locations.map(l => `<code>${esc(l)}</code>`).join(' ') || '–'}</p>
    ${!common.length ? `<div class="callout warn" style="margin-bottom:10px"><b>ยังเทียบไม่ได้</b> — ${BM.length ? 'เดือนของ JO กับเดือนของข้อมูลเบิกจาก Odoo ไม่ทับกันเลย' : 'ยังไม่มีข้อมูลการเบิกรายสาขาจาก Odoo (เปิด RUN.bat ให้บอทส่งข้อมูลก่อน)'} · ตารางบริการด้านล่างยังดูได้</div>` : ''}
    <div class="kpi-grid" style="margin:8px 0 12px">
      <div class="kpi-card"><div class="l">บริการที่ให้ (${fmt(M.length)} เดือน)</div><div class="v">${fmt(svc.length)}</div><div class="s muted">${fmt(svc.reduce((a, x) => a + x.vis, 0))} เคส · BOM ครอบคลุม ${pctTxt(cov)} ของหน่วยบริการ</div></div>
      <div class="kpi-card"><div class="l">ของที่เบิกสอดคล้องกับบริการ</div><div class="v" id="bsvScore">${totVal ? fmt(okVal / totVal * 100) + '%' : '–'}</div><div class="s muted">ถ่วงด้วยมูลค่า · เทียบ ${fmt(common.length)} เดือนที่มีทั้ง 2 ฝั่ง</div></div>
      <div class="kpi-card"><div class="l">⬆ เบิกเกิน / ⬇ เบิกน้อย</div><div class="v">${fmt(cnt('over'))} / ${fmt(cnt('under'))}</div><div class="s muted">รายการ</div></div>
      <div class="kpi-card"><div class="l">❓ เบิกแต่ไม่มีบริการ / ⚠ มีบริการไม่เบิก</div><div class="v">${fmt(cnt('nosvc'))} / ${fmt(cnt('nouse'))}</div><div class="s muted">รายการ</div></div>
    </div>
    <h4 style="margin:4px 0">บริการที่สาขาทำ <span class="muted small">เรียงตามหน่วยบริการ</span></h4>
    <div class="tbl-wrap"><table id="bsvSvc"><thead><tr><th>บริการ</th><th class="num" title="จำนวนหน่วยบริการ (ครั้ง/line/unit ตาม JO)">หน่วยบริการ</th><th class="num" title="จำนวนเคส (jobUUID)">เคส</th><th class="num">3 เดือนล่าสุด</th><th>BOM</th></tr></thead><tbody>
      ${svcShow.map(x => `<tr><td>${esc(x.name)} <span class="muted small"><code>${esc(x.id)}</code></span></td><td class="num">${fmt(x.tot)}</td><td class="num">${fmt(x.vis)}</td><td class="num">${fmt(x.l3)}</td><td>${x.bom ? '✓' : '<span class="muted small">ไม่มีสูตร</span>'}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">ไม่มีบริการ</td></tr>'}
    </tbody></table></div>
    ${svc.length > 15 ? `<button class="btn btn-ghost btn-sm" id="bsvSvcAll" style="margin-top:6px">${BSV.showAllSvc ? 'ย่อ' : `ดูทั้งหมด ${fmt(svc.length)} บริการ`}</button>` : ''}
    <h4 style="margin:14px 0 4px">ของที่ควรใช้ตามบริการ vs เบิกจริง <span class="muted small">รวม ${fmt(common.length)} เดือน · เรียงตามส่วนต่างเป็นบาทมากสุดก่อน</span></h4>
    <div class="seg" id="bsvF" style="margin:4px 0 8px;flex-wrap:wrap">${[['all', `ทั้งหมด ${list.length}`], ...Object.entries(BSV_V).map(([k, o]) => [k, `${o.l} ${cnt(k)}`])].map(([k, l]) => `<button data-k="${k}" class="${BSV.filt === k ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>
    <div class="tbl-wrap"><table id="bsvCmp"><thead><tr><th>วัสดุ</th><th class="num" title="Σ หน่วยบริการ × วัสดุต่อหน่วยตาม BOM">ควรใช้</th><th class="num" title="ของที่ออกไปหาลูกค้าจาก location ของสาขานี้ (Odoo)">เบิกจริง</th><th class="num">เบิก ÷ ควรใช้</th><th>ผล</th></tr></thead><tbody>
      ${lim.map(r => { const o = BSV_V[r.v]; const a = r.items[0]; const key = a ? `${co}|${a.whs}|${a.code}` : '';
        return `<tr data-v="${r.v}"><td>${key ? `<a class="bsv-open" href="javascript:void 0" data-key="${esc(key)}"><b>${esc(r.label)}</b> ↗</a>` : `<b>${esc(r.label)}</b>`}
          <div class="muted small">${r.codes.slice(0, 3).map(c => `<code>${esc(c)}</code>`).join(' ')}${r.alt ? ' <span title="BOM ให้เลือกใช้ตัวใดตัวหนึ่ง — รวมทุกรหัสในกลุ่ม">(ตัวใดตัวหนึ่ง)</span>' : ''} · ${esc(r.uom || '')}${r.qsrc === 'qty' ? ' · <span title="BOM ไม่มีต้นทุนต่อหน่วยของวัสดุนี้ ใช้ช่อง qty ของ BOM แทน อาจคลาด">≈ ประมาณ</span>' : ''}</div>
          ${r.via.length ? `<div class="muted small" title="${esc(r.via.map(v => v[0] + ': ' + fmt(v[1], 1)).join('\n'))}">จาก: ${esc(r.via.slice(0, 2).map(v => v[0]).join(' · '))}${r.via.length > 2 ? ' …' : ''}</div>` : ''}</td>
          <td class="num">${fmt(r.exp, 1)}</td><td class="num">${fmt(r.act, 1)}</td><td class="num">${pctTxt(r.ratio)}</td>
          <td><span class="small" style="color:${o.c};font-weight:600" title="${esc(o.t)}">${o.l}</span>${r.cost ? `<div class="muted small">ต่าง ≈ ${fmtBaht(r.gap)}</div>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="5" class="muted">ไม่มีรายการ</td></tr>'}
    </tbody></table></div>
    ${shown.length > 60 ? `<button class="btn btn-ghost btn-sm" id="bsvAll" style="margin-top:6px">${BSV.showAll ? 'ย่อ' : `ดูทั้งหมด ${fmt(shown.length)} รายการ`}</button>` : ''}
    <div class="howto mini" style="margin-top:10px"><b>อ่านยังไง</b> · <b>ควรใช้</b> = หน่วยบริการใน JO × วัสดุต่อหน่วยตาม BOM (BOM_COGS) · <b>เบิกจริง</b> = ของที่ออกไปหาลูกค้าจาก location ของสาขานี้ใน Odoo (ชุดเดียวกับตารางด้านบน)
      · เรียงตาม "ต่าง ≈ บาท" มากสุดก่อน = เรื่องที่ควรคุยกับสาขาก่อน · BOM เป็น<b>สูตรมาตรฐาน</b> ไม่ใช่ของจริงทุกเคส จึงให้ช่วง ${BSV_LO * 100}–${BSV_HI * 100}% ถือว่าสอดคล้อง
      · ⬆ เบิกเกิน: ของหาย/ใช้เกินสูตร/บริการไม่ได้ลง JO · ⬇ เบิกน้อย: ใช้ของทดแทน/เบิกจาก location อื่น/ไม่ได้ตัดเบิก · ❓ เบิกแต่ไม่มีบริการ: บริการนั้นไม่มีสูตรใน BOM หรือเป็นของใช้ทั่วไป</div>
  </div>`;
  $$('#bsvF button', box).forEach(b => b.onclick = () => { BSV.filt = b.dataset.k; BSV.showAll = false; renderBranchServices(box, co, code); });
  const t1 = $('#bsvAll', box); if (t1) t1.onclick = () => { BSV.showAll = !BSV.showAll; renderBranchServices(box, co, code); };
  const t2 = $('#bsvSvcAll', box); if (t2) t2.onclick = () => { BSV.showAllSvc = !BSV.showAllSvc; renderBranchServices(box, co, code); };
  $$('.bsv-open', box).forEach(a => a.onclick = e => { e.preventDefault(); openDrawer(a.dataset.key); });
}
/** ยังไม่มีข้อมูลเบิกรายสาขาจาก Odoo → ยังดูบริการของสาขาจาก JO ได้ (แท็บไม่ว่างเปล่า) */
async function renderBranchSvcList(box, co) {
  let d; try { d = await api(`/api/branch-services?company=${encodeURIComponent(co)}`); } catch { return; }
  if (!box || !d.branches?.length) return;
  const rows = [...d.branches].sort((a, b) => b.sessions - a.sessions);
  box.innerHTML = `<div class="card"><h3>🩺 บริการรายสาขาจาก JO Master <span class="muted small">อัปเดต ${fmtDate(d.meta?.ts)}</span></h3>
    <p class="small muted">ข้อมูลเบิกจาก Odoo ยังไม่มา — ดูบริการของแต่ละสาขาไปก่อนได้ (กดชื่อสาขา) · ส่วนเทียบกับของที่เบิกจะขึ้นเองหลังบอทส่งข้อมูล</p>
    <div class="tbl-wrap"><table><thead><tr><th>สาขา</th><th class="num">บริการ</th><th class="num">หน่วยบริการ</th></tr></thead><tbody>
    ${rows.map(r => `<tr class="row" data-bsv="${esc(r.branch)}" style="cursor:pointer"><td><b>${esc(brFull(r.branch))}</b> <span class="muted small">${esc(r.branch)}${r.name && r.name !== r.branch ? ' · ' + esc(r.name) : ''}</span></td><td class="num">${fmt(r.n_services)}</td><td class="num">${fmt(r.sessions)}</td></tr>`).join('')}
    </tbody></table></div><div id="brSvc" style="margin-top:12px"></div></div>`;
  $$('tr[data-bsv]', box).forEach(tr => tr.onclick = () => { $$('tr[data-bsv]', box).forEach(x => x.classList.toggle('sel', x === tr)); renderBranchServices($('#brSvc', box), co, tr.dataset.bsv); });
}


/* ==========================================================================
   🔗 ของพ่วง — ของที่ต้องใช้คู่กันเสมอ  (21 ก.ย. 2569)
   --------------------------------------------------------------------------
   เจ้าของ: "เคสขายปากกาอย่าง Wegovy / Mounjaro มันต้องมีเข็ม Needle 6, 8 ด้วย เพิ่ม feature ที่เอาของพวกนี้ไปรวมด้วย"

   ทำไมต้องให้คนผูกเอง (ตรวจข้อมูลจริง backup 6 ก.ย. 2569 ก่อนทำ):
     · BOM_COGS: สูตร Wegovy 5 เมนู มีแต่ปากกา **ไม่มีเข็มเลย** → ดึงอัตโนมัติจาก BOM ไม่ได้
     · SLC: "Insulin Pen Needle 32G" เริ่มเบิก 0 → ~1,700/เดือน เดือนเดียวกับที่ Mounjaro (Shot) เริ่มขาย = ใช้คู่กันจริง
     · Lumie: Wegovy ออก 823 shot/เดือน แต่เข็มออกแค่ 13 + 297 → เข็มไม่ได้ถูกเบิกออกใน Odoo ครบ
       = ถ้าพึ่ง AVG ของเข็มอย่างเดียว ROP ของเข็มจะต่ำกว่าความจริง — นี่คือเหตุผลที่ต้องมี feature นี้
   ratio = ของพ่วงกี่หน่วย ต่อ 1 หน่วยของตัวหลัก (ตามหน่วยที่ระบบนับ: ปากกา Shot → 1 เข็ม/shot · ปากกา pc 4 dose → 4 เข็ม/pc)
   ใช้ 3 ที่: การ์ดหน้า SKU · หน้าโปรพิเศษ (คูปองปากกา → เข็มอัตโนมัติ) · หน้าเสนอซื้อ (สั่งปากกาแล้วเข็มพอไหม → ส่งเข้าคิวด้วย)
   ========================================================================== */
const rowOf = (company, code) => S.rows.find(x => (x.it.company || 'SLC') === (company || 'SLC') && x.it.code === code);
/** ของพ่วงของสินค้าตัวนี้ (ผูกไว้ตรงๆ) → [{comp_code, ratio, note, row}] */
function compOf(company, code) {
  return (S.companions || []).filter(c => (c.company || 'SLC') === (company || 'SLC') && c.code === code)
    .map(c => ({ ...c, row: rowOf(c.company, c.comp_code) }));
}
/** สินค้าที่ใช้ตัวนี้เป็นของพ่วง (ย้อนกลับ) → [{code, ratio, row}] */
function compRevOf(company, code) {
  return (S.companions || []).filter(c => (c.company || 'SLC') === (company || 'SLC') && c.comp_code === code)
    .map(c => ({ ...c, row: rowOf(c.company, c.code) }));
}
/** ของพ่วงที่ต้องมี เมื่อจะสั่ง/ใช้สินค้าหลักตาม list [{company, code, qty, name}] → รวมต่อของพ่วง
 *  short = ต้องมี − (มีอยู่ + PO ค้าง) — ไม่หัก AVG ปกติของเข็มเอง เพราะจะซ้ำกับที่ ROP ของเข็มดูอยู่แล้ว */
function compNeeds(list) {
  const m = new Map();
  for (const a of list) {
    for (const c of compOf(a.company, a.code)) {
      const k = `${a.company || 'SLC'}|${c.comp_code}`;
      const cur = m.get(k) || { company: a.company || 'SLC', code: c.comp_code, row: c.row, need: 0, from: [] };
      const q = (+a.qty || 0) * (+c.ratio || 0);
      cur.need += q; cur.from.push({ name: a.name, qty: a.qty, ratio: c.ratio, q });
      m.set(k, cur);
    }
  }
  return [...m.values()].map(n => {
    const r = n.row?.r || {}; const have = +r.available || 0, po = +r.po || 0;
    const short = Math.max(0, n.need - have - po);
    return { ...n, have, po, short, order: n.row ? orderRound(n.row.it, short) : Math.ceil(short) };
  });
}
/** การ์ดในหน้า SKU */
function renderCompCard(it) {
  const box = $('#drComp'); if (!box) return;
  const co = it.company || 'SLC';
  const fwd = compOf(co, it.code), rev = compRevOf(co, it.code);
  const me = rowOf(co, it.code);
  const head = `<h3>🔗 ของพ่วง (ใช้คู่กัน) <span class="small muted">เช่น ปากกา → เข็ม</span>
    ${isPlanner() ? `<button class="btn btn-sm planner-only" id="drCompAdd" style="margin-left:auto">＋ ผูกของพ่วง</button>` : ''}</h3>`;
  if (!fwd.length && !rev.length) {
    box.innerHTML = head + `<p class="small muted" style="margin:6px 0 0">ยังไม่มีการผูก — ถ้าสินค้านี้ต้องใช้ของอื่นคู่กันเสมอ (เข็ม สาย ทิป) ผูกไว้ ระบบจะนับของพ่วงให้ทั้งหน้าโปรและหน้าเสนอซื้อ</p>`;
  } else {
    const avgA = +me?.r?.avg || 0;
    box.innerHTML = head + (fwd.length ? `
      <div class="tbl-wrap"><table class="small"><thead><tr><th>ของพ่วง</th><th class="num">ต่อ 1 ${esc(it.uom || 'หน่วย')}</th>
        <th class="num" title="AVG ของสินค้านี้ × อัตราส่วน">ควรใช้/เดือน</th><th class="num" title="AVG จริงของของพ่วงเอง (จาก Odoo)">เบิกจริง/เดือน</th><th>สถานะของพ่วง</th><th></th></tr></thead><tbody>
        ${fwd.map(c => { const r = c.row?.r || {}; const exp = avgA * c.ratio; const act = +r.avg || 0;
          const pct = exp > 0 ? act / exp : null;
          return `<tr><td>${c.row ? `<a class="comp-open" href="javascript:void 0" data-key="${esc(`${co}|${c.row.it.whs}|${c.row.it.code}`)}"><b>${esc(c.row.it.name || c.comp_code)}</b> ↗</a>` : `<b>${esc(c.comp_code)}</b> <span class="bad">ไม่พบในรายการ</span>`}
              <div class="muted"><code>${esc(c.comp_code)}</code>${c.note ? ' · ' + esc(c.note) : ''}</div></td>
            <td class="num">× ${fmt(c.ratio, 3)}</td>
            <td class="num">${fmt(exp, 1)}</td>
            <td class="num">${fmt(act, 1)}${pct !== null ? `<div class="small ${pct < 0.5 ? 'bad' : 'muted'}" title="เบิกจริง ÷ ที่ควรใช้">${fmt(pct * 100)}%${pct < 0.5 ? ' — เบิกออกไม่ครบ?' : ''}</div>` : ''}</td>
            <td>${c.row ? `${chip(r.level)} <span class="small muted">มี ${fmt(r.available)}${r.po ? ` +PO ${fmt(r.po)}` : ''} · เหลือใช้ ${r.covDays === null || r.covDays === undefined ? '∞' : fmt(r.covDays) + ' วัน'}</span>` : '–'}</td>
            <td>${isPlanner() ? `<button class="linkish planner-only comp-del" data-comp="${esc(c.comp_code)}" title="ลบการผูก">✕</button>` : ''}</td></tr>`; }).join('')}
      </tbody></table></div>
      <p class="small muted" style="margin:6px 0 0">"เบิกจริง" ต่ำกว่า "ควรใช้" มาก = ของพ่วงอาจไม่ได้ถูกเบิกออกใน Odoo ทุกครั้ง → AVG/ROP ของของพ่วงเองจะต่ำเกินจริง
        ระบบจึงใช้ค่า "ควรใช้" นี้เป็นตัวช่วยเช็คในหน้าโปรและหน้าเสนอซื้อด้วย</p>` : '')
      + (rev.length ? `<p class="small" style="margin:8px 0 0">↩ สินค้านี้เป็นของพ่วงของ: ${rev.map(c => c.row
          ? `<a class="comp-open" href="javascript:void 0" data-key="${esc(`${co}|${c.row.it.whs}|${c.row.it.code}`)}">${esc(c.row.it.name || c.code)}</a> <span class="muted">(× ${fmt(c.ratio, 3)})</span>`
          : esc(c.code)).join(' · ')}</p>` : '');
  }
  $$('.comp-open', box).forEach(a => a.onclick = e => { e.preventDefault(); $('#drClose').click(); openDrawer(a.dataset.key); });
  $$('.comp-del', box).forEach(b => b.onclick = async () => {
    try { await api('/api/companions/delete', { method: 'POST', body: { company: co, code: it.code, comp_code: b.dataset.comp } }); await reloadCompanions(); renderCompCard(it); toast('ลบการผูกแล้ว'); }
    catch (e) { toast('ลบไม่สำเร็จ: ' + e.message, 4000); }
  });
  $('#drCompAdd', box)?.addEventListener('click', () => compDialog(it));
  $$('.planner-only', box).forEach(x => x.classList.toggle('hidden', !isPlanner()));
}
async function reloadCompanions() {
  const d = await api('/api/items' + (S.showAll ? '?all=1' : ''));
  S.companions = d.companions || [];
}
/** กล่องผูกของพ่วง — เลือกจากสินค้าจริงของบริษัทเดียวกัน (ห้ามพิมพ์รหัสเอง) */
function compDialog(it) {
  const co = it.company || 'SLC';
  const pool = S.items.filter(x => (x.company || 'SLC') === co && x.code !== it.code);
  // ปากกา/ยาฉีด → เดาว่าของพ่วงคือเข็ม จึงเติมคำค้นให้ (แค่คำค้น ไม่ได้ผูกให้)
  const nm = String(it.name || '').toLowerCase();
  const guess = /pen|mounjaro|wegovy|saxenda|ozempic|tirzepatide|semaglutide|ปากกา/.test(nm) ? 'needle' : '';
  openModal(`ผูกของพ่วงให้ “${it.name || it.code}”`, `
    <p class="muted">ใช้ <b>${esc(it.name || it.code)}</b> 1 ${esc(it.uom || 'หน่วย')} ต้องใช้ของพ่วงกี่หน่วย (ตามหน่วยที่ระบบนับของของพ่วง)</p>
    <div class="form"><label style="grid-column:1/-1">ค้นหาของพ่วงใน ${esc(COMPANY_LBL[co] || co)}
      <input id="cp-q" placeholder="พิมพ์รหัสหรือชื่อ เช่น needle, เข็ม" autocomplete="off" value="${esc(guess)}"></label></div>
    <div id="cp-list" class="mini-list" style="max-height:200px;overflow:auto;margin:6px 0"></div>
    <div class="form">
      <label>ของพ่วงที่เลือก<input id="cp-code" readonly placeholder="ยังไม่ได้เลือก"></label>
      <label>จำนวนต่อ 1 ${esc(it.uom || 'หน่วย')}<input id="cp-ratio" type="number" step="0.001" min="0" value="1"></label>
      <label style="grid-column:1/-1">หมายเหตุ<input id="cp-note" placeholder="เช่น 1 shot = 1 เข็ม · ปากกา 4 dose = 4 เข็ม"></label>
    </div><p class="muted" id="cp-hint"></p>`,
    [{ label: 'ยกเลิก', ghost: true }, { label: 'ผูกของพ่วง', primary: true, run: async () => {
      const code = $('#cp-code').value, ratio = +$('#cp-ratio').value;
      if (!code) throw new Error('ยังไม่ได้เลือกของพ่วง');
      if (!(ratio > 0)) throw new Error('จำนวนต่อหน่วยต้องมากกว่า 0');
      await api('/api/companions', { method: 'POST', body: { company: co, code: it.code, comp_code: code, ratio, note: $('#cp-note').value.trim() } });
      await reloadCompanions(); toast('ผูกของพ่วงแล้ว'); renderCompCard(it);
    } }]);
  const draw = () => {
    const q = $('#cp-q').value.trim().toLowerCase();
    const hit = (q ? pool.filter(x => `${x.code} ${x.inv_id || ''} ${x.name || ''}`.toLowerCase().includes(q)) : pool).slice(0, 60);
    $('#cp-list').innerHTML = hit.map(x => `<div class="list-row cp-pick" data-code="${esc(x.code)}" style="cursor:pointer">
      <span class="t"><b>${esc(x.name || x.code)}</b><br><span class="muted"><code>${esc(x.code)}</code> · ${esc(x.uom || '')} · มี ${fmt(rowOf(co, x.code)?.r?.available)}</span></span></div>`).join('')
      || '<div class="muted">ไม่เจอสินค้าที่ตรง</div>';
    $$('.cp-pick').forEach(d => d.onclick = () => { $('#cp-code').value = d.dataset.code; const x = pool.find(p => p.code === d.dataset.code); $('#cp-hint').textContent = x ? `${x.name} · ระบบนับเป็น ${x.uom || '–'}` : ''; });
  };
  $('#cp-q').oninput = draw; draw();
}


/* ==========================================================================
   🎪 งานพิเศษ / Event — งานประชุมวิชาการ, live demo, workshop  (22 ก.ย. 2569)
   --------------------------------------------------------------------------
   เจ้าของ: "มี Special Event เช่นงานประชุมวิชาการของหมอ เราต้องเสียค่า INV บางส่วนและจะไปเรียกเก็บเงิน
             ต้องเช็คว่าของที่จะเอาไปใช้พอไหม" — เขาเคยลองใส่เป็นโปรพิเศษก่อน ซึ่งไม่เข้ากับโมเดลคูปอง × %redeem
   งานพิเศษ = รู้รายการของแน่นอนต่อ "subject/หัตถการ" + รู้วันงาน + รู้ว่าใครรับต้นทุน (เรา / เรียกเก็บ)
   สูตรเดียวของหน้านี้ (evNeeds): ต้องใช้ = Σ qty ทุกบรรทัดของ SKU นั้น · ขาด = max(0, ต้องใช้ − คงเหลือ − PO ค้าง)
   · ต้นทุน = qty × items.cost (ที่มาตามป้ายต้นทุน) · ของพ่วง (🔗) เติมให้เองเหมือนหน้าโปร
   · ตัวเลข "ใช้จริง (done)" ไว้กรอกหลังงาน → ยอดเรียกเก็บจริง = done × cost ของบรรทัด charge = bill
   ========================================================================== */
const EV = { data: null, ev: null, seeding: false };
const EV_KIND = { conference: 'ประชุมวิชาการ', demo: 'Live demo / สาธิต', workshop: 'Workshop / อบรม', other: 'อื่นๆ' };
const EV_STATUS = { planned: 'กำลังเตรียม', done: 'จบงานแล้ว', billed: 'เรียกเก็บแล้ว' };
const EV_CHARGE = { us: 'SLC ออกเอง', bill: 'เรียกเก็บ' };
async function loadEvents(force = false) { if (EV.data && !force) return EV.data; EV.data = await api('/api/events'); return EV.data; }
const evLines = id => (EV.data?.lines || []).filter(l => l.event_id === id);
const evRowOf = (co, code) => S.rows.find(x => (x.it.company || 'SLC') === (co || 'SLC') && (x.it.code === code || x.it.inv_id === code));

/** รวมความต้องการต่อ SKU ของงานหนึ่ง (+ ของพ่วง) — ที่เดียว ห้ามเขียนซ้ำ */
function evNeeds(ev) {
  const map = new Map();
  for (const l of evLines(ev.id)) {
    const row = evRowOf(ev.company, l.code);
    const key = `${ev.company}|${row ? row.it.code : l.code}`;
    const cur = map.get(key) || { company: ev.company, code: row ? row.it.code : l.code, row, need: 0, from: [] };
    cur.need += +l.qty || 0;
    cur.from.push({ subject: l.subject, qty: +l.qty || 0, charge: l.charge });
    map.set(key, cur);
  }
  // 🔗 ของพ่วง — ชั้นเดียว ไม่ไล่ต่อ
  for (const v of [...map.values()]) {
    for (const c of compOf(v.company, v.code)) {
      const q = v.need * (+c.ratio || 0); if (!(q > 0)) continue;
      const k = `${v.company}|${c.comp_code}`;
      const cur = map.get(k) || { company: v.company, code: c.comp_code, row: c.row, need: 0, from: [] };
      cur.need += q; cur.from.push({ via: v.row?.it?.name || v.code, base: v.need, ratio: +c.ratio, qty: q });
      map.set(k, cur);
    }
  }
  const out = [];
  for (const v of map.values()) {
    const r = v.row?.r || {}; const have = +r.available || 0, po = +r.po || 0;
    const short = Math.max(0, v.need - have - po);
    out.push({ ...v, it: v.row?.it || null, r, have, po, short, key: v.row ? `${v.row.it.company || 'SLC'}|${v.row.it.whs}|${v.row.it.code}` : null,
      order: v.row ? orderRound(v.row.it, short) : Math.ceil(short), cost: +v.row?.it?.cost || 0 });
  }
  out.sort((a, b) => b.short - a.short || b.need - a.need);
  return out;
}
/** เงิน 2 ก้อนของงาน: SLC ออกเอง vs เรียกเก็บ (ตามแผน = qty · ตามจริง = done ถ้ากรอกแล้ว) */
function evMoney(ev) {
  const m = { us: 0, bill: 0, usDone: 0, billDone: 0, noCost: 0, lines: 0 };
  for (const l of evLines(ev.id)) {
    const row = evRowOf(ev.company, l.code); const cost = +row?.it?.cost || 0;
    if (!cost) m.noCost++;
    const k = l.charge === 'bill' ? 'bill' : 'us';
    m[k] += (+l.qty || 0) * cost; m[k + 'Done'] += (l.done === null || l.done === undefined ? (+l.qty || 0) : +l.done) * cost; m.lines++;
  }
  return m;
}

/** 💰 ยอดเงินรวมของงาน 1 งาน (22 ก.ย. 2569 — เจ้าของ: "sum ยอด amount ให้หน่อยว่าเท่าไร ใน tab งานพิเศษ") — คิดที่เดียว ใช้ทั้งการ์ด/รายชื่อ/อีเมล
 *  needVal = Σ ต้องใช้ × ต้นทุน · shortVal = Σ ขาด × ต้นทุน · orderVal = Σ (AI แนะนำสั่ง) × ต้นทุน · us/bill จาก evMoney() */
function evTotals(ev) {
  const needs = evNeeds(ev), m = evMoney(ev);
  const needVal = needs.reduce((a, n) => a + n.need * n.cost, 0);
  const shortVal = needs.reduce((a, n) => a + n.short * n.cost, 0);
  const orderVal = needs.reduce((a, n) => a + (n.short > 0 ? n.order * n.cost : 0), 0);
  return { ...m, needs, needVal, shortVal, orderVal, skuN: needs.length, shortN: needs.filter(n => n.short > 0).length, noSku: needs.filter(n => !n.it).length };
}
/** รวมทุกงานที่ยังไม่จบ (status planned) — คืน {n, us, bill, needVal, shortVal, orderVal, noCost, shortN, byCo:{co:{...}}, evs:[{ev, t}]} */
function evGrand(evs, includeDone = false) {
  const g = { n: 0, us: 0, bill: 0, needVal: 0, shortVal: 0, orderVal: 0, noCost: 0, shortN: 0, byCo: {}, evs: [] };
  for (const ev of evs) {
    if (!includeDone && ev.status !== 'planned') continue;
    const t = evTotals(ev); g.evs.push({ ev, t }); g.n++;
    const co = g.byCo[ev.company] || (g.byCo[ev.company] = { n: 0, us: 0, bill: 0, needVal: 0, shortVal: 0, orderVal: 0 });
    for (const k of ['us', 'bill', 'needVal', 'shortVal', 'orderVal']) { g[k] += t[k]; co[k] += t[k]; }
    co.n++; g.noCost += t.noCost; g.shortN += t.shortN;
  }
  return g;
}

function viewEvents(el) {
  el.innerHTML = `
  <div class="page-head"><div><h2>งานพิเศษ / Event 🎪</h2>
    <p class="muted">งานประชุมวิชาการ · live demo · workshop — รายการของที่ต้องเตรียมต่อหัตถการ เช็คว่าพอไหม และใครรับต้นทุน (SLC ออกเอง / เรียกเก็บ)</p></div></div>
  <div class="callout" style="margin-bottom:14px"><b>ต่างจากโปรพิเศษยังไง</b> — โปรพิเศษคือคูปองที่ลูกค้าจะทยอยมาใช้ (ต้องเดา % ที่มาใช้)
    ส่วนงานพิเศษ<b>รู้รายการของแน่นอน</b>ต่อ subject/หัตถการ และรู้วันงาน → คิดตรงๆ ไม่มีข้อสมมติ · ทุกบรรทัดระบุว่า <b>SLC ออกเอง</b> หรือ <b>เรียกเก็บ</b> เพื่อสรุปเป็นเงิน 2 ก้อนให้ Finance</div>
  <div id="evBody"><div class="card"><p class="muted">กำลังโหลด…</p></div></div>`;
  renderEvents(el);
}
async function renderEvents(el) {
  const body = $('#evBody', el);
  try { await loadEvents(); } catch (e) { body.innerHTML = `<div class="card"><p class="bad">โหลดไม่สำเร็จ: ${esc(e.message)}</p></div>`; return; }
  const ev = EV.ev ? (EV.data.events || []).find(x => x.id === EV.ev) : null;
  if (!ev) return renderEventList(el, body);
  renderEvent(el, body, ev);
}
function renderEventList(el, body) {
  const evs = EV.data.events || [];
  // ใส่งานตัวอย่างให้ครั้งเดียวเมื่อยังไม่มีงานเลย (เจ้าของขอ demo 22 ก.ย. 2569) — ฝั่ง server กันซ้ำด้วยธง eventSeeded
  if (!evs.length && isPlanner() && !EV.seeding && !EV.data?.seeded) {
    EV.seeding = true;
    api('/api/events/seed', { method: 'POST', body: EV_SEED_DEMO })
      .then(async j => { if (!j.created) return; await loadEvents(true); toast('ใส่งานตัวอย่าง "ประชุมวิชาการ 3–4 ต.ค." ให้แล้ว — แก้หรือลบได้', 5000); renderEvents(el); })
      .catch(() => {}).finally(() => { EV.seeding = false; });
  }
  const g = evGrand(evs);
  const grand = evs.length ? grandCard(`💰 รวมทุกงานที่ยังไม่จบ <span class="muted">${fmt(g.n)} งาน</span>`, [
      { l: 'SLC ออกเอง', v: fmtBaht(g.us), tip: 'Σ จำนวน × ต้นทุน ของบรรทัดที่ SLC ออกเอง' },
      { l: 'เรียกเก็บ (คิดที่ต้นทุน)', v: fmtBaht(g.bill), tip: 'Σ จำนวน × ต้นทุน ของบรรทัดที่เรียกเก็บ' },
      { l: 'มูลค่าวัสดุทั้งหมด', v: fmtBaht(g.needVal), tip: 'SLC ออกเอง + เรียกเก็บ + ของพ่วง' },
      { l: 'มูลค่าของที่ยังขาด', v: fmtBaht(g.shortVal), cls: g.shortVal > 0 ? 'bad' : '', tip: 'Σ (ต้องใช้ − คงเหลือ − PO ค้าง) × ต้นทุน' },
      { l: 'AI แนะนำให้สั่ง (มูลค่า)', v: fmtBaht(g.orderVal), tip: 'Σ จำนวนที่แนะนำสั่ง (ปัด MOQ/ทวีคูณ) × ต้นทุน' }],
    Object.fromEntries(Object.entries(g.byCo).map(([co, x]) => [co, { fmt: `ออกเอง ${fmtBaht(x.us)} · เรียกเก็บ ${fmtBaht(x.bill)} · ขาด ${fmtBaht(x.shortVal)}` }])),
    `${g.noCost ? `⚠ ${fmt(g.noCost)} บรรทัดไม่มีต้นทุน (ตัวเลขเงินต่ำกว่าจริง) · ` : ''}นับเฉพาะงานสถานะ “วางแผน” · ตัวเลขเดียวกับในแต่ละงาน`,
    'evMailAll', 'ส่งอีเมลสรุปทั้งหมด') : '';
  body.innerHTML = `
  ${grand}
  <div class="card-head" style="margin-bottom:10px"><button class="btn btn-primary planner-only" id="evAdd">＋ เพิ่มงาน</button></div>
  ${evs.length ? `<div class="grid-2">${evs.map(e => {
    const ls = evLines(e.id), t = evTotals(e), needs = t.needs, shortN = t.shortN, m = t;
    const days = e.date_start ? pmDays(pmToday(), e.date_start) : null;
    return `<div class="card pm-camp" data-id="${e.id}" style="cursor:pointer">
      <h3>${esc(e.name)} <span class="chip">${esc(COMPANY_LBL[e.company] || e.company)}</span> <span class="chip">${esc(EV_STATUS[e.status] || e.status)}</span></h3>
      <p class="muted">${esc(EV_KIND[e.kind] || e.kind || '')}${e.date_start ? ' · ' + fmtDate(e.date_start) + (e.date_end && e.date_end !== e.date_start ? ' – ' + fmtDate(e.date_end) : '') : ''}${days !== null && e.status === 'planned' ? (days >= 0 ? ` · <b>อีก ${fmt(days)} วัน</b>` : ` · <span class="bad">ผ่านมาแล้ว ${fmt(-days)} วัน</span>`) : ''}${e.venue ? ' · ' + esc(e.venue) : ''}</p>
      <div class="facts" style="margin-top:8px">
        <div class="fact"><span class="l">รายการของ</span><span class="v">${fmt(ls.length)}</span></div>
        <div class="fact"><span class="l">SKU ที่จะขาด</span><span class="v ${shortN ? 'bad' : ''}">${fmt(shortN)}</span></div>
        <div class="fact"><span class="l">SLC ออกเอง</span><span class="v">${fmtBaht(m.us)}</span></div>
        <div class="fact"><span class="l">เรียกเก็บ</span><span class="v">${fmtBaht(m.bill)}</span></div>
        <div class="fact" title="Σ ขาด × ต้นทุน"><span class="l">มูลค่าที่ขาด</span><span class="v ${t.shortVal > 0 ? 'bad' : ''}">${fmtBaht(t.shortVal)}</span></div>
      </div></div>`; }).join('')}</div>`
    : '<div class="card"><p class="muted">ยังไม่มีงาน — กด "เพิ่มงาน"</p></div>'}`;
  $$('.pm-camp', body).forEach(c => c.onclick = () => { EV.ev = +c.dataset.id; renderEvents(el); });
  $('#evMailAll', body)?.addEventListener('click', () => eventMail(g));
  $('#evAdd', body)?.addEventListener('click', () => evDialog(el, null));
  $$('.planner-only', body).forEach(x => x.classList.toggle('hidden', !isPlanner()));
}
function renderEvent(el, body, ev) {
  const lines = evLines(ev.id), t = evTotals(ev), needs = t.needs, m = t;   // 💰 ยอดเงินคิดที่ evTotals() ที่เดียว (22 ก.ย. 2569)
  const subjects = uniq(lines.map(l => l.subject || '(ไม่ระบุ)'));
  const days = ev.date_start ? pmDays(pmToday(), ev.date_start) : null;
  const shortVal = t.shortVal;
  body.innerHTML = `
  <div class="card-head" style="margin-bottom:10px">
    <button class="btn btn-ghost" id="evBack">← กลับไปรายชื่องาน</button><span class="spacer"></span>
    <button class="btn planner-only" id="evMail" title="ร่างอีเมลสรุปยอดงานนี้ถึง ${esc(FOCUS_TO.join(', '))}">📧 ส่งอีเมลสรุป</button>
    <button class="btn planner-only" id="evEdit">✏️ แก้ข้อมูลงาน</button>
    <button class="btn planner-only" id="evDel">🗑 ลบ</button></div>
  <div class="card">
    <h3>${esc(ev.name)} <span class="chip">${esc(COMPANY_LBL[ev.company] || ev.company)}</span> <span class="chip">${esc(EV_STATUS[ev.status] || ev.status)}</span></h3>
    <p class="muted">${esc(EV_KIND[ev.kind] || ev.kind || '')}${ev.date_start ? ' · วันงาน ' + fmtDate(ev.date_start) + (ev.date_end && ev.date_end !== ev.date_start ? ' – ' + fmtDate(ev.date_end) : '') : ''}${days !== null ? (days >= 0 ? ` · <b>อีก ${fmt(days)} วัน</b>` : ` · ผ่านมาแล้ว ${fmt(-days)} วัน`) : ''}${ev.venue ? ' · ' + esc(ev.venue) : ''}${ev.organizer ? ' · ผู้จัด/เรียกเก็บจาก: ' + esc(ev.organizer) : ''}${ev.note ? '<br>' + esc(ev.note) : ''}</p>
    <div class="facts" style="margin-top:10px">
      <div class="fact"><span class="l">รายการของ</span><span class="v">${fmt(lines.length)}</span></div>
      <div class="fact"><span class="l">SKU ที่ต้องเตรียม</span><span class="v">${fmt(needs.length)}</span></div>
      <div class="fact" title="qty × ต้นทุน/หน่วย ของบรรทัดที่ SLC ออกเอง"><span class="l">ต้นทุนที่ SLC ออกเอง</span><span class="v">${fmtBaht(m.us)}</span></div>
      <div class="fact" title="qty × ต้นทุน/หน่วย ของบรรทัดที่เรียกเก็บ (ตามแผน) · ยอดเรียกเก็บจริงใช้ช่อง 'ใช้จริง' หลังจบงาน"><span class="l">ยอดเรียกเก็บ (ตามแผน)</span><span class="v">${fmtBaht(m.bill)}</span>${m.billDone !== m.bill ? `<span class="small muted">ตามใช้จริง ${fmtBaht(m.billDone)}</span>` : ''}</div>
      <div class="fact" title="Σ ต้องใช้ × ต้นทุน ทุก SKU (SLC ออกเอง + เรียกเก็บ + ของพ่วง)"><span class="l">มูลค่าวัสดุทั้งงาน</span><span class="v">${fmtBaht(t.needVal)}</span></div>
      <div class="fact"><span class="l">มูลค่าของที่ยังขาด</span><span class="v ${shortVal > 0 ? 'bad' : ''}">${fmtBaht(shortVal)}</span></div>
      <div class="fact" title="Σ จำนวนที่แนะนำสั่ง (ปัด MOQ/ทวีคูณ) × ต้นทุน"><span class="l">AI แนะนำให้สั่ง (มูลค่า)</span><span class="v">${fmtBaht(t.orderVal)}</span></div>
    </div>
    ${m.noCost ? `<div class="callout warn" style="margin-top:10px">⚠ มี <b>${fmt(m.noCost)}</b> บรรทัดที่ SKU ไม่มีต้นทุนในระบบ — ตัวเลขเงินข้างบนต่ำกว่าจริง (ดูป้าย "ไม่มีต้นทุน" ในหน้า SKU)</div>` : ''}
  </div>

  <div class="card" style="margin-top:14px">
    <div class="card-head"><h3>รายการของต่อ subject / หัตถการ <span class="muted">${fmt(lines.length)} บรรทัด · ${fmt(subjects.length)} subject</span></h3>
      <span class="spacer"></span><button class="btn planner-only" id="evLineAdd">＋ เพิ่มรายการ</button></div>
    <p class="small muted" style="margin:0 0 8px">"ใช้จริง" กรอกหลังจบงาน (ว่าง = ถือว่าใช้ตามแผน) · "ใครรับต้นทุน": <b>SLC ออกเอง</b> = ค่าใช้จ่ายของเรา · <b>เรียกเก็บ</b> = ออกใบแจ้งหนี้ให้ผู้จัด/แพทย์/subject</p>
    ${subjects.map(sj => { const ls = lines.filter(l => (l.subject || '(ไม่ระบุ)') === sj); const proc = uniq(ls.map(l => l.procedure).filter(Boolean)).join(' · ');
      return `<div style="margin-top:10px"><b>${esc(sj)}</b>${proc ? ` <span class="muted small">— ${esc(proc)}</span>` : ''}
      <div class="tbl-wrap" style="margin-top:4px"><table class="small"><thead><tr><th>สินค้า</th><th class="num">จำนวน</th><th class="num">ใช้จริง</th><th>ใครรับต้นทุน</th><th class="num">ต้นทุน</th><th>หมายเหตุ</th><th></th></tr></thead><tbody>
      ${ls.map(l => { const row = evRowOf(ev.company, l.code); const cost = +row?.it?.cost || 0;
        return `<tr class="${row ? '' : 'row-bad'}"><td>${row ? `<a class="ev-open" href="javascript:void 0" data-key="${esc(`${row.it.company || 'SLC'}|${row.it.whs}|${row.it.code}`)}">${esc(row.it.name || l.code)} ↗</a><div class="muted" style="font-size:11px"><code>${esc(row.it.code)}</code> · ${esc(row.it.uom || '')} · มี ${fmt(row.r.available)}</div>`
                        : `<code>${esc(l.code)}</code> <span class="bad">— ไม่พบรหัสนี้ใน ${esc(ev.company)}</span>`}</td>
          <td class="num"><b>${fmt(l.qty, 2)}</b></td><td class="num">${l.done === null || l.done === undefined ? '<span class="muted">–</span>' : fmt(l.done, 2)}</td>
          <td><span class="tag ${l.charge === 'bill' ? 'tag-warn' : ''}">${esc(EV_CHARGE[l.charge] || l.charge)}</span></td>
          <td class="num">${cost ? fmtBaht((+l.qty || 0) * cost) : '<span class="muted" title="ไม่มีต้นทุน">–</span>'}</td>
          <td class="muted">${esc(l.note || '')}</td>
          <td><button class="btn btn-sm planner-only ev-line-edit" data-id="${l.id}">✏️</button> <button class="btn btn-sm planner-only ev-line-del" data-id="${l.id}">🗑</button></td></tr>`; }).join('')}
      </tbody></table></div></div>`; }).join('') || '<p class="muted">ยังไม่มีรายการ</p>'}
  </div>

  <div class="card" style="margin-top:14px">
    <div class="card-head"><h3>ของที่ต้องเตรียมเพราะงานนี้ <span class="muted">${fmt(needs.length)} SKU</span></h3>
      <span class="spacer"></span><button class="btn btn-primary planner-only" id="evToPr" ${needs.some(n => n.short > 0 && n.it) ? '' : 'disabled'}>🛒 ส่งของที่ขาดเข้าคิวเปิด PR</button></div>
    <div class="tbl-wrap"><table><thead><tr><th>สินค้า <span class="small muted">(กดดู ROP / trend)</span></th><th class="num">ต้องใช้</th><th class="num">คงเหลือ</th><th class="num">PO ค้าง</th><th>พอไหม</th><th class="num">AI แนะนำให้สั่ง</th><th class="num">ใช้/เดือน (ปกติ)</th><th>ที่มา</th></tr></thead><tbody>
      ${needs.map(n => `<tr class="${n.short > 0 ? 'row-bad' : ''}">
        <td>${n.it ? `<a class="ev-open" href="javascript:void 0" data-key="${esc(n.key)}"><b>${esc(n.it.name || n.code)}</b> ↗</a><div class="muted"><code>${esc(n.code)}</code> · ${esc(n.it.uom || '')}</div>` : `<code>${esc(n.code)}</code> <span class="bad">— ไม่พบรหัสนี้ใน ${esc(n.company)}</span>`}</td>
        <td class="num"><b>${fmt(n.need, 2)}</b></td><td class="num">${fmt(n.have, 1)}</td><td class="num">${fmt(n.po, 1)}</td>
        <td>${pmVerdict(n)}</td>
        <td class="num ${n.short > 0 ? 'bad' : ''}">${n.short > 0 ? `<b>${fmt(n.order)}</b> <span class="small muted">${esc(n.it?.uom || '')}</span>${n.cost ? `<div class="small muted">${fmtBaht(n.order * n.cost)}</div>` : ''}` : '<span class="muted">–</span>'}</td>
        <td class="num muted">${fmt(n.r.avg, 1)}</td>
        <td class="muted small">${n.from.map(f => f.via ? `🔗 ของพ่วงของ ${esc(f.via)}: ${fmt(f.base, 2)} × ${fmt(f.ratio, 3)}` : `${esc(f.subject || '(ไม่ระบุ)')}: ${fmt(f.qty, 2)} <span class="tag ${f.charge === 'bill' ? 'tag-warn' : ''}" style="font-size:10px">${esc(EV_CHARGE[f.charge] || '')}</span>`).join('<br>')}</td></tr>`).join('')
        || '<tr><td colspan="8" class="muted">ยังไม่มีรายการ</td></tr>'}
    </tbody></table></div>
    <p class="small muted" style="margin:8px 0 0">ต้องใช้ = Σ จำนวนทุกบรรทัดของ SKU นั้น · ขาด = ต้องใช้ − คงเหลือ − PO ค้าง (ตัวเลขชุดเดียวกับหน้ารายการ SKU) · <b>ยังไม่ได้หักการใช้ปกติของสาขาระหว่างรอถึงวันงาน</b> — ถ้างานอีกหลายสัปดาห์ ให้ดูคอลัมน์ "ใช้/เดือน (ปกติ)" ประกอบ</p>
  </div>`;
  $('#evBack', body).onclick = () => { EV.ev = null; renderEvents(el); };
  $('#evMail', body)?.addEventListener('click', () => eventMail(evGrand([ev], true)));
  $('#evEdit', body)?.addEventListener('click', () => evDialog(el, ev));
  $('#evDel', body)?.addEventListener('click', () => openModal('ลบงาน', `<p>ลบ <b>${esc(ev.name)}</b> พร้อมรายการทั้งหมด? ย้อนกลับไม่ได้</p>`,
    [{ label: 'ยกเลิก', ghost: true }, { label: 'ลบ', primary: true, run: async () => { await api('/api/events/delete', { method: 'POST', body: { kind: 'event', id: ev.id } }); EV.ev = null; await loadEvents(true); toast('ลบแล้ว'); renderEvents(el); } }]));
  $('#evLineAdd', body)?.addEventListener('click', () => evLineDialog(el, ev, null));
  $$('.ev-line-edit', body).forEach(b => b.onclick = () => evLineDialog(el, ev, lines.find(l => l.id === +b.dataset.id)));
  $$('.ev-line-del', body).forEach(b => b.onclick = async () => { await api('/api/events/delete', { method: 'POST', body: { kind: 'line', id: +b.dataset.id } }); await loadEvents(true); renderEvents(el); });
  $$('.ev-open', body).forEach(a => a.onclick = e => { e.preventDefault(); openDrawer(a.dataset.key); });
  $('#evToPr', body)?.addEventListener('click', () => evToQueue(ev, needs.filter(n => n.short > 0 && n.it)));
  $$('.planner-only', body).forEach(x => x.classList.toggle('hidden', !isPlanner()));
}
function evDialog(el, ev) {
  const e = ev || { company: S.f.co === 'ALL' ? 'SLC' : S.f.co, kind: 'conference', status: 'planned' };
  openModal(ev ? 'แก้ข้อมูลงาน' : 'เพิ่มงาน', `<div class="form">
    <label>บริษัท<select id="ev-co">${companies().map(k => `<option value="${k}"${e.company === k ? ' selected' : ''}>${esc(COMPANY_LBL[k] || k)}</option>`).join('')}</select></label>
    <label>ประเภท<select id="ev-kind">${Object.entries(EV_KIND).map(([k, v]) => `<option value="${k}"${e.kind === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
    <label style="grid-column:1/-1">ชื่องาน<input id="ev-name" value="${esc(e.name || '')}" placeholder="เช่น งานประชุมวิชาการหมอ 3–4 ต.ค. 2569"></label>
    <label>วันเริ่ม<input id="ev-ds" type="date" value="${esc(e.date_start || '')}"></label>
    <label>วันจบ<input id="ev-de" type="date" value="${esc(e.date_end || '')}"></label>
    <label>สถานที่<input id="ev-venue" value="${esc(e.venue || '')}"></label>
    <label>ผู้จัด / เรียกเก็บจาก<input id="ev-org" value="${esc(e.organizer || '')}" placeholder="ชื่อผู้จัด แพทย์ หรือบริษัทที่จะออกใบแจ้งหนี้"></label>
    <label>สถานะ<select id="ev-st">${Object.entries(EV_STATUS).map(([k, v]) => `<option value="${k}"${e.status === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
    <label style="grid-column:1/-1">หมายเหตุ<textarea id="ev-note" rows="2">${esc(e.note || '')}</textarea></label></div>`,
    [{ label: 'ยกเลิก', ghost: true }, { label: 'บันทึก', primary: true, run: async () => {
      const body = { id: ev?.id, company: $('#ev-co').value, kind: $('#ev-kind').value, name: $('#ev-name').value.trim(), date_start: $('#ev-ds').value || null, date_end: $('#ev-de').value || null,
        venue: $('#ev-venue').value.trim(), organizer: $('#ev-org').value.trim(), status: $('#ev-st').value, note: $('#ev-note').value.trim() };
      if (!body.name) throw new Error('ยังไม่ได้ใส่ชื่องาน');
      const j = await api('/api/events/event', { method: 'POST', body });
      if (!ev) EV.ev = j.id;
      await loadEvents(true); toast('บันทึกแล้ว'); renderEvents(el);
    } }]);
}
function evLineDialog(el, ev, line) {
  const l = line || { charge: 'us', qty: 1 };
  const co = ev.company || 'SLC';
  const pool = S.items.filter(x => (x.company || 'SLC') === co);
  const subjects = uniq(evLines(ev.id).map(x => x.subject).filter(Boolean));
  openModal(line ? 'แก้รายการ' : 'เพิ่มรายการของ', `<div class="form">
    <label>Subject / หัตถการ<input id="el-sj" list="el-sjl" value="${esc(l.subject || '')}" placeholder="เช่น Female – Subject No. 1"><datalist id="el-sjl">${subjects.map(s => `<option value="${esc(s)}">`).join('')}</datalist></label>
    <label>ชื่อหัตถการ (ถ้ามี)<input id="el-proc" value="${esc(l.procedure || '')}" placeholder="เช่น Ladylift · PRP (O-Shot)"></label>
    ${line ? `<label style="grid-column:1/-1">สินค้า<input id="el-code" value="${esc(l.code)}" readonly></label>` : `<label style="grid-column:1/-1">ค้นหาสินค้าใน ${esc(COMPANY_LBL[co] || co)}<input id="el-q" placeholder="พิมพ์รหัสหรือชื่อ" autocomplete="off"></label>
      <div id="el-list" class="mini-list" style="max-height:180px;overflow:auto;grid-column:1/-1"></div><label style="grid-column:1/-1">สินค้าที่เลือก<input id="el-code" readonly placeholder="ยังไม่ได้เลือก"></label>`}
    <label>จำนวนที่ต้องใช้<input id="el-qty" type="number" step="0.01" min="0" value="${l.qty ?? 1}"></label>
    <label>ใช้จริง (กรอกหลังงาน)<input id="el-done" type="number" step="0.01" min="0" value="${l.done ?? ''}"></label>
    <label>ใครรับต้นทุน<select id="el-ch">${Object.entries(EV_CHARGE).map(([k, v]) => `<option value="${k}"${(l.charge || 'us') === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
    <label>หมายเหตุ<input id="el-note" value="${esc(l.note || '')}"></label></div>`,
    [{ label: 'ยกเลิก', ghost: true }, { label: 'บันทึก', primary: true, run: async () => {
      const code = $('#el-code').value; if (!code) throw new Error('ยังไม่ได้เลือกสินค้า');
      const body = { id: line?.id, event_id: ev.id, subject: $('#el-sj').value.trim(), procedure: $('#el-proc').value.trim(), company: co, code, qty: +$('#el-qty').value || 0,
        done: $('#el-done').value === '' ? null : +$('#el-done').value, charge: $('#el-ch').value, note: $('#el-note').value.trim() };
      await api('/api/events/line', { method: 'POST', body }); await loadEvents(true); toast('บันทึกแล้ว'); renderEvents(el);
    } }]);
  if (!line) {
    const draw = () => { const q = $('#el-q').value.trim().toLowerCase();
      const hit = (q ? pool.filter(x => `${x.code} ${x.inv_id || ''} ${x.name || ''}`.toLowerCase().includes(q)) : pool).slice(0, 60);
      $('#el-list').innerHTML = hit.map(x => `<div class="list-row el-pick" data-code="${esc(x.code)}" style="cursor:pointer"><span class="t"><b>${esc(x.name || x.code)}</b><br><span class="muted"><code>${esc(x.code)}</code> ${esc(x.inv_id || '')} · ${esc(x.uom || '')} · มี ${fmt(evRowOf(co, x.code)?.r?.available)}</span></span></div>`).join('') || '<div class="muted">ไม่เจอ</div>';
      $$('.el-pick').forEach(d => d.onclick = () => { $('#el-code').value = d.dataset.code; }); };
    $('#el-q').oninput = draw; draw();
  }
}
function evToQueue(ev, shorts) {
  if (!shorts.length) return;
  openModal('ส่งเข้าคิวเปิด PR', `<p>จะส่ง <b>${fmt(shorts.length)} รายการ</b> ที่ของขาดสำหรับงาน <b>${esc(ev.name)}</b>${ev.date_start ? ` (${fmtDate(ev.date_start)})` : ''} เข้าคิวให้บอทเปิดใบขอซื้อ</p>
    <div class="mini-list" style="max-height:220px;overflow:auto">${shorts.map(n => `<div class="list-row"><span class="t"><b>${esc(n.it.name)}</b><br><span class="muted"><code>${esc(n.code)}</code> · ขาด ${fmt(n.short, 2)} → <b>สั่ง ${fmt(n.order)}</b> ${esc(n.it.uom || '')}</span></span></div>`).join('')}</div>`,
    [{ label: 'ยกเลิก', ghost: true }, { label: `ส่ง ${shorts.length} รายการ`, primary: true, run: async () => {
      const items = shorts.map(n => ({ company: n.company, whs: n.it.whs, code: n.code, inv_id: n.it.inv_id, name: n.it.name, uom: n.it.uom, supplier: n.it.supplier, qty: n.order,
        pack_qty: n.it.pack_qty, pack_label: n.it.pack_label,
        reason: `🎪 งาน “${ev.name}”${ev.date_start ? ' ' + ev.date_start : ''} — ${n.from.map(f => f.via ? `ของพ่วงของ ${f.via} ${fmt(f.base, 2)} × ${fmt(f.ratio, 3)}` : `${f.subject || 'ไม่ระบุ'} ${fmt(f.qty, 2)}`).join(', ')} → ต้องใช้ ${fmt(n.need, 2)} · มีอยู่ ${fmt(n.have, 1)} + PO ค้าง ${fmt(n.po, 1)} → ขาด ${fmt(n.short, 2)}` + (n.order > Math.ceil(n.short) ? ` · ปัดขึ้นเป็น ${fmt(n.order)} ตามขั้นต่ำ/ทวีคูณของผู้ขาย` : ''),
        avail: n.have, po_out: n.po, cov_days: n.r.covDays, suggest_qty: n.order, cost: n.it.cost }));
      const j = await api('/api/pr-queue', { method: 'POST', body: { items, note: `งาน: ${ev.name}` } });
      toast(`ส่งเข้าคิวแล้ว ${j.n} รายการ (ชุด ${j.batch})`, 5000);
    } }]);
}
/* งานตัวอย่าง — เจ้าของส่งใบเบิกของ 6 หัตถการ (Female 1–4, Male 1–2) มาให้ 22 ก.ย. 2569 · รหัสตามใบเบิก (IN… หรือ inv_id ถ้าไม่มี IN)
   Female No.2 มีหมายเหตุในใบว่า "รายการ 1–5 Subject ซื้อเพิ่มในราคาพนักงาน ไม่เกี่ยวกับอุปกรณ์ที่ใช้ในการอบรม" → charge = bill
   ที่เหลือตั้งเป็น SLC ออกเอง ไว้ก่อน (เจ้าของบอกจะเข้ามาตรวจเอง) */
const EV_SEED_DEMO = {
  company: 'SLC', name: 'งานประชุมวิชาการหมอ 3–4 ตุลาคม 2569', kind: 'conference', date_start: '2026-10-03', date_end: '2026-10-04',
  note: 'ตัวอย่างจากใบเบิกของ 6 หัตถการ (Female Subject 1–4 · Male Subject 1–2) — จำนวนตามช่อง Demand ในใบเบิก · "ใครรับต้นทุน" ตั้งต้นเป็น SLC ออกเอง ยกเว้น Female No.2 รายการ 1–5 ที่ใบเบิกระบุว่า subject ซื้อเองในราคาพนักงาน',
  lines: [
    ...[['FM2-85-E18001-05', 1, 'Ladylift Ring Fiber'], ['FM1-85-G00073-04', 1, 'Disposable Vaginal Speculum S'], ['IN000002363', 3, 'Vacuum Blood Collection Tube (PRP)'], ['IN000000232', 1, 'IV Catheter 24G'],
      ['IN000001207', 0, 'Mirror Cannula 22G — ใบเบิกระบุ 0'], ['IN000000234', 1, 'Universal Set'], ['IN000002145', 2, 'Sterile Water 10 ml']]
      .map(([code, qty, note]) => ({ subject: 'Female – Subject No. 1', procedure: 'Ladylift · PRP Injection (O-Shot)', code, qty, charge: 'us', note })),
    ...[['IN000000149', 10, 'Vitamin C inj.'], ['IN000000144', 2, 'FLUIMUCIL inj.'], ['IN000000225', 1, 'Infusion Set'], ['IN000000166', 1, 'NSS 0.9% 100 ml'], ['IN000000232', 1, 'IV Catheter 24G']]
      .map(([code, qty, note]) => ({ subject: 'Female – Subject No. 2', procedure: 'Vaginal Tightening with Threads · Intimate Area Peels · Neurotoxin 50 unit', code, qty, charge: 'bill', note: note + ' — subject ซื้อเพิ่มราคาพนักงาน (ตามใบเบิก)' })),
    ...[['IN000002551', 2, 'Ultra V Hyal Filler Medium'], ['IN000002552', 2, 'Ultra V Hyal Filler Hard'], ['FM1-85-G00073-04', 1, 'Disposable Vaginal Speculum S'], ['IN000001207', 1, 'Mirror Cannula 22G'],
      ['IN000001208', 4, 'Mirror Cannula 23G'], ['IN000001213', 1, 'Mirror Cannula 27G'], ['IN000000234', 1, 'Universal Set'], ['IN000002145', 3, 'Sterile Water 10 ml']]
      .map(([code, qty, note]) => ({ subject: 'Female – Subject No. 3', procedure: 'HA Filler Vaginal Augmentation · Energy-Based Vaginal Tightening (RF)', code, qty, charge: 'us', note })),
    ...[['IN000002551', 2, 'Ultra V Hyal Filler Medium'], ['IN000002552', 2, 'Ultra V Hyal Filler Hard'], ['FM1-85-G00073-04', 1, 'Disposable Vaginal Speculum S'], ['IN000001211', 5, 'Mirror Cannula 25G'], ['IN000002145', 2, 'Sterile Water 10 ml']]
      .map(([code, qty, note]) => ({ subject: 'Female – Subject No. 4', procedure: 'HA Filler Vaginal Augmentation · Intimate Area Rejuvenation Peels', code, qty, charge: 'us', note })),
    ...[['IN000002363', 2, 'Vacuum Blood Collection Tube (PRP)'], ['IN000000232', 1, 'IV Catheter 24G']]
      .map(([code, qty, note]) => ({ subject: 'Male – Subject No. 1', procedure: 'PRP Injection (P-Shot)', code, qty, charge: 'us', note })),
    ...[['IN000002491', 1, 'Tylenol (pack of 10)'], ['IN000002632', 2.5, 'Amoxicillin/Clavulanate (pack of 4)'], ['IN000002552', 16, 'Ultra V Hyal Filler Hard'], ['IN000001207', 2, 'Mirror Cannula 22G'], ['IN000000190', 1, 'Coban 3"']]
      .map(([code, qty, note]) => ({ subject: 'Male – Subject No. 2', procedure: 'Penile HA Filler Enhancement · Energy-Based Therapy Application', code, qty, charge: 'us', note })),
  ],
};

// ---------- ผู้ขาย: ค่าคงที่ + ตัวช่วยเรื่องดีล ----------
// คีย์คะแนนต้องตรงกับ VENDOR_SCORE_COLS ใน src/index.js เป๊ะๆ (ไม่งั้นบันทึกแล้วค่าหาย)
const SCORE_KEYS = [
  ['s_delivery', 'ส่งของตรงเวลา'],
  ['s_price',    'ราคา / ส่วนลด'],
  ['s_quality',  'คุณภาพของ'],
  ['s_service',  'บริการ / ติดต่อง่าย'],
  ['s_flex',     'ยืดหยุ่น (สั่งด่วน/แก้ของ)'],
];
const DEAL_LBL = { month: 'สิ้นเดือน', quarter: 'สิ้นไตรมาส', half: 'สิ้นครึ่งปี', year: 'สิ้นปี', custom: 'วันที่กำหนดเอง' };
// เส้นตายของดีล — ถ้าทีมกรอกวันที่เองใช้วันนั้น ไม่งั้นคิดจากประเภทดีลให้อัตโนมัติ
function dealDeadline(type, until) {
  if (until) return String(until).slice(0, 10);
  const d = new Date(); const y = d.getFullYear(), m = d.getMonth();
  const end = (yy, mm) => new Date(yy, mm + 1, 0);                    // วันสุดท้ายของเดือน mm
  let t;
  if (type === 'month') t = end(y, m);
  else if (type === 'quarter') t = end(y, Math.floor(m / 3) * 3 + 2);
  else if (type === 'half') t = end(y, m < 6 ? 5 : 11);
  else if (type === 'year') t = end(y, 11);
  else return null;
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
}
// เหลืออีกกี่วันถึงวันนั้น (ติดลบ = เลยมาแล้ว) · null = ไม่มีวันที่
function daysUntil(ymd) {
  if (!ymd) return null;
  const t = new Date(String(ymd).slice(0, 10) + 'T00:00:00');
  if (isNaN(t)) return null;
  const now = new Date(); now.setHours(0, 0, 0, 0);
  return Math.round((t - now) / 86400000);
}

// ---------- ผู้ขาย (Vendor) ----------
// ⚠️ 19 ก.ย. 2569: เคยหายไปทั้งก้อน ทำให้หน้า #/vendors พังเงียบ (ReferenceError: VD is not defined)
// อาการคือ กดแท็บ "ผู้ขาย" แล้วเมนูไฮไลต์ถูก แต่เนื้อหาหน้าเดิมค้างอยู่ เพราะ viewVendors() โยน error ก่อนเขียน innerHTML
// ห้ามลบบล็อกนี้ — viewVendors / renderVendors / vendorRows / openVendor ใช้ทั้งหมด (มีเทสต์ e2e_vendors.py คุมอยู่)
const VD = {
  cache: null,      // { scores, docs, agg, vendorMeta } จาก GET /api/vendors
  q: '',            // คำค้นชื่อผู้ขาย
  sort: 'need',     // คอลัมน์ที่เรียง (ต้องตรงกับ VD_COLS[].k)
  dir: -1,          // -1 = มากไปน้อย
  cover: 3,         // จำนวนเดือนที่ใช้คิดในเครื่องคิดเลขดีล
  loading: false,
  stat: (() => { try { return localStorage.getItem('dp-vd-stat') || 'last'; } catch { return 'last'; } })(),   // สถิติราคาซื้อที่โชว์ในตาราง SKU ของผู้ขาย (22 ก.ย. 2569)
  prices: {},       // cache ราคาซื้อรายบรรทัด: `${company}|${vendor}` → {byKey, meta}
};
/* ==========================================================================
   💵 ราคาซื้อจาก PO รายบรรทัด — ในหน้าผู้ขาย (22 ก.ย. 2569)
   เจ้าของ: "ตอนกดดู SKU ใน Vendor ขอโชว์ราคาว่าขายเท่าไร ดูสถิติว่าขึ้น/ลง/stable และเลือกดู Average, Max, Median, Min"
   ที่มา: po_prices (บอทส่งจาก purchase.order.line ที่ยืนยันแล้ว) · unit = ราคาต่อหน่วยสินค้า ไม่รวม VAT
   สถิติทุกตัวคิดสดฝั่งเบราว์เซอร์จากบรรทัดจริง (priceStats) — ตัวเลขตรวจย้อนได้ทุกใบใน priceHistoryDialog
   ========================================================================== */
const PX_STAT = { last: 'ใบล่าสุด', avg: 'เฉลี่ย', median: 'มัธยฐาน', max: 'สูงสุด', min: 'ต่ำสุด' };
const PX_FLAT = 0.03;   // ±3% = คงที่
const fmtPx = v => (v === null || v === undefined || isNaN(v)) ? '–' : '฿' + (+v).toLocaleString('en-US', { maximumFractionDigits: 2 });   // ราคาต่อหน่วยต้องเห็นทศนิยม (เข็ม/ml ราคาหลักหน่วย) ต่างจาก fmtBaht ที่ปัดเป็นบาทเต็ม
const pxNorm = v => String(v || '').toLowerCase().replace(/\s+/g, ' ').trim();
function priceStats(lines) {
  const L = lines.filter(l => l.unit > 0).slice().sort((a, b) => (a.d || '') < (b.d || '') ? -1 : (a.d || '') > (b.d || '') ? 1 : a.line_id - b.line_id);
  if (!L.length) return null;
  const u = L.map(l => l.unit), srt = u.slice().sort((a, b) => a - b), n = u.length;
  const median = n % 2 ? srt[(n - 1) / 2] : (srt[n / 2 - 1] + srt[n / 2]) / 2;
  const last = L[n - 1], first = L[0];
  let trend = { k: 'one', pct: null, base: null };
  if (n >= 2) {
    const prev = L.slice(Math.max(0, n - 4), n - 1).map(l => l.unit);   // ไม่เกิน 3 ใบก่อนหน้า
    const base = prev.reduce((a, b) => a + b, 0) / prev.length;
    const pct = base > 0 ? last.unit / base - 1 : 0;
    trend = { k: pct > PX_FLAT ? 'up' : pct < -PX_FLAT ? 'down' : 'flat', pct, base, nPrev: prev.length };
  }
  // ใบที่เป็นราคาสูงสุด/ต่ำสุด (เท่ากันหลายใบ = เอาใบล่าสุด) + Mode = ราคาที่ซ้ำมากที่สุด (ปัด 2 ตำแหน่ง · ไม่มีซ้ำ = null · เสมอกัน = ราคาที่ซื้อล่าสุด)
  let maxL = L[0], minL = L[0];
  for (const l of L) { if (l.unit >= maxL.unit) maxL = l; if (l.unit <= minL.unit) minL = l; }
  const grp = new Map();
  L.forEach((l, i) => { const k = Math.round(l.unit * 100) / 100; const g = grp.get(k) || { v: k, n: 0, pos: [], lastI: -1 }; g.n++; if (l.po && !g.pos.includes(l.po)) g.pos.unshift(l.po); g.lastI = i; grp.set(k, g); });
  let mode = null;
  for (const g of grp.values()) if (g.n > 1 && (!mode || g.n > mode.n || (g.n === mode.n && g.lastI > mode.lastI))) mode = g;
  return { n, lines: L, last: last.unit, lastD: last.d, lastPo: last.po, first: first.unit, firstD: first.d,
    avg: u.reduce((a, b) => a + b, 0) / n, median, max: srt[n - 1], min: srt[0], maxL, minL, mode, qty: L.reduce((a, l) => a + (+l.qty || 0), 0), trend };
}
const PX_TREND = { up: ['▲ ขึ้น', 'tr-down'], down: ['▼ ลง', 'tr-up'], flat: ['→ คงที่', 'muted'], one: ['ซื้อครั้งเดียว', 'muted'] };   // ราคาขึ้น = ไม่ดี (แดง) · ลง = ดี (เขียว)
function pxSpark(lines, w = 84, h = 22) {
  const u = lines.map(l => l.unit); if (u.length < 2) return '';
  const mn = Math.min(...u), mx = Math.max(...u), sp = mx - mn || 1;
  const pts = u.map((v, i) => `${(i / (u.length - 1) * (w - 4) + 2).toFixed(1)},${(h - 3 - (v - mn) / sp * (h - 6)).toFixed(1)}`).join(' ');
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="vertical-align:middle"><polyline points="${pts}" fill="none" stroke="var(--brand)" stroke-width="1.5"/><circle cx="${pts.split(' ').pop().split(',')[0]}" cy="${pts.split(' ').pop().split(',')[1]}" r="2" fill="var(--brand)"/></svg>`;
}
function pxLinesFor(it, byKey) { return byKey[it.code] || byKey[it.inv_id] || []; }
/** แยกบรรทัดของผู้ขายรายนี้ออกจากผู้ขายอื่น (ชื่อ partner ใน PO เทียบกับ items.supplier แบบไม่สนตัวพิมพ์/ช่องว่าง) */
function pxSplit(lines, vendor) {
  const v = pxNorm(vendor);
  const mine = lines.filter(l => pxNorm(l.partner) === v), others = lines.filter(l => pxNorm(l.partner) !== v);
  return { mine, others, use: mine.length ? mine : others, foreign: !mine.length && others.length > 0 };
}
async function renderVendorPrices(v, skus) {
  const ck = `${v.company}|${v.vendor}`;
  if (!VD.prices[ck]) {
    const keys = [...new Set(skus.flatMap(x => [x.it.code, x.it.inv_id]).filter(Boolean))];
    try {
      const r = await api('/api/prices/query', { method: 'POST', body: { company: v.company, keys } });
      const byKey = {};
      for (const l of r.rows || []) (byKey[l.key] = byKey[l.key] || []).push(l);
      VD.prices[ck] = { byKey, meta: r.meta, error: r.error || null };
    } catch (e) { VD.prices[ck] = { byKey: {}, meta: null, error: e.message }; }
  }
  if (!$('#vdPriceSum')) return;   // drawer ถูกปิดไปก่อนโหลดเสร็จ
  fillVendorPrices(v, skus);
}
function fillVendorPrices(v, skus) {
  const px = VD.prices[`${v.company}|${v.vendor}`] || { byKey: {}, meta: null };
  const cnt = { up: 0, down: 0, flat: 0, one: 0, none: 0, foreign: 0 };
  for (const x of skus) {
    const cellP = $(`#drawer td.vd-price[data-code="${CSS.escape(x.it.code)}"]`), cellT = $(`#drawer td.vd-trend[data-code="${CSS.escape(x.it.code)}"]`);
    if (!cellP) continue;
    const sp = pxSplit(pxLinesFor(x.it, px.byKey), v.vendor), st = priceStats(sp.use);
    if (!st) { cnt.none++; cellP.innerHTML = '<span class="muted">–</span>'; cellT.innerHTML = '<span class="muted small">ไม่มี PO</span>'; continue; }
    if (sp.foreign) cnt.foreign++;
    cnt[st.trend.k]++;
    const val = st[VD.stat] ?? st.last;
    const vsCost = +x.it.cost > 0 ? (val / +x.it.cost - 1) : null;
    cellP.innerHTML = `<a href="#" class="px-open" style="font-weight:600">${fmtPx(val)}</a>${sp.foreign ? ' <span class="tag tag-warn" style="font-size:10px" title="ไม่มี PO จากผู้ขายรายนี้ — ราคาที่เห็นมาจากผู้ขายอื่น: ' + esc([...new Set(sp.others.map(l => l.partner))].join(', ')) + '">ผู้ขายอื่น</span>' : ''}<br><span class="small muted" title="จำนวนใบ PO ที่ยืนยันแล้ว · ช่วงวันที่">${fmt(st.n)} ใบ · ${fmtDate(st.firstD)}${st.n > 1 ? ' – ' + fmtDate(st.lastD) : ''}</span>${vsCost !== null && Math.abs(vsCost) > PX_FLAT ? `<br><span class="small ${vsCost > 0 ? 'tr-down' : 'tr-up'}" title="เทียบกับต้นทุน/หน่วยที่ระบบใช้อยู่ (${fmtPx(x.it.cost)})">${vsCost > 0 ? '+' : ''}${fmt(vsCost * 100, 0)}% vs ต้นทุนในระบบ</span>` : ''}`;
    const [lbl, cls] = PX_TREND[st.trend.k];
    cellT.innerHTML = `<div style="display:flex;gap:8px;align-items:center"><span class="${cls}" style="white-space:nowrap" title="${st.trend.k === 'one' ? 'มีใบเดียว เทียบไม่ได้' : `ใบล่าสุด ${fmtPx(st.last)} (${fmtDate(st.lastD)}) เทียบเฉลี่ย ${st.trend.nPrev} ใบก่อนหน้า ${fmtPx(st.trend.base)}`}"><b>${lbl}</b>${st.trend.pct !== null && st.trend.k !== 'flat' ? ` <span class="small">${st.trend.pct > 0 ? '+' : ''}${fmt(st.trend.pct * 100, 1)}%</span>` : ''}</span>${pxSpark(st.lines)}</div>`;
    cellP.querySelector('.px-open').onclick = e => { e.preventDefault(); e.stopPropagation(); priceHistoryDialog(x.it, sp, v.vendor); };
  }
  const sum = $('#vdPriceSum'); if (!sum) return;
  const has = skus.length - cnt.none;
  sum.innerHTML = px.error ? `<span class="tr-down">โหลดราคาไม่สำเร็จ: ${esc(px.error)}</span>`
    : !has ? `ยังไม่มีราคาซื้อจาก PO สำหรับสินค้าของผู้ขายนี้${px.meta ? ' (บอทส่งราคาล่าสุด ' + fmtDate(px.meta.ts) + ')' : ' — รอบอท Auto_Approve_Odoo ส่ง "ราคาซื้อรายบรรทัด PO" (เปิด RUN.bat หลัง deploy รอบนี้)'}`
    : `ราคาซื้อ (${esc(PX_STAT[VD.stat])}) จากบรรทัด PO ที่ยืนยันแล้ว ${px.meta ? 'ส่งจาก Odoo ' + fmtDate(px.meta.ts) : ''} · แนวโน้ม: <b class="tr-down">▲ ขึ้น ${fmt(cnt.up)}</b> · <b class="tr-up">▼ ลง ${fmt(cnt.down)}</b> · → คงที่ ${fmt(cnt.flat)} · ซื้อครั้งเดียว ${fmt(cnt.one)} · ไม่มี PO ${fmt(cnt.none)} SKU${cnt.foreign ? ` · <span class="tag tag-warn" style="font-size:10px">ผู้ขายอื่น ${fmt(cnt.foreign)}</span> (ชื่อผู้ขายในระบบไม่ตรงกับใน PO)` : ''}
       <span class="muted">— ราคาต่อ 1 ${esc(skus[0]?.it.uom ? 'หน่วยสินค้า' : 'หน่วย')} ไม่รวม VAT · แนวโน้ม = ใบล่าสุดเทียบเฉลี่ย 3 ใบก่อน (±3% = คงที่)</span>`;
}
function priceHistoryDialog(it, sp, vendor) {
  const all = [...sp.mine, ...sp.others]; const st = priceStats(sp.use);
  if (!st) return;
  const cost = +it.cost > 0 ? +it.cost : null;
  const stat = (l, k) => `<div class="fact"><div class="l">${l}</div><div class="v">${fmtPx(st[k])}</div></div>`;
  openModal(`💵 ประวัติราคาซื้อ — ${it.name}`, `
    <div class="small muted" style="margin-bottom:8px"><span class="tag tag-co">${esc(COMPANY_LBL[it.company] || it.company || 'SLC')}</span> ${esc(it.code)} · ${esc(it.inv_id || '')} · นับเป็น <b>${esc(it.uom || '–')}</b>${cost ? ` · ต้นทุนที่ระบบใช้ ${fmtPx(cost)} ${costSrcTag(it)}` : ''}</div>
    ${sp.foreign ? `<div class="callout warn" style="margin-bottom:8px">ไม่มี PO จาก <b>${esc(vendor)}</b> — ราคาด้านล่างมาจากผู้ขายอื่น (${esc([...new Set(sp.others.map(l => l.partner))].join(', '))}) ชื่อผู้ขายในระบบกับใน PO อาจไม่ตรงกัน</div>` : ''}
    <div class="facts" style="margin-bottom:10px">
      <div class="fact"><div class="l">จำนวนใบ</div><div class="v">${fmt(st.n)}</div><div class="s">${fmtDate(st.firstD)} – ${fmtDate(st.lastD)} · รวม ${fmt(st.qty)} ${esc(it.uom || '')}</div></div>
      <div class="fact"><div class="l">ใบล่าสุด</div><div class="v">${fmtPx(st.last)}</div><div class="s">${esc(st.lastPo || '')} · ${fmtDate(st.lastD)}</div></div>
      ${stat('เฉลี่ย', 'avg')}${stat('มัธยฐาน', 'median')}${stat('ต่ำสุด', 'min')}${stat('สูงสุด', 'max')}
      <div class="fact"><div class="l">แนวโน้ม</div><div class="v ${PX_TREND[st.trend.k][1]}" style="font-size:16px">${PX_TREND[st.trend.k][0]}${st.trend.pct !== null ? ` ${st.trend.pct > 0 ? '+' : ''}${fmt(st.trend.pct * 100, 1)}%` : ''}</div><div class="s">${st.trend.k === 'one' ? 'มีใบเดียว' : `ล่าสุดเทียบเฉลี่ย ${st.trend.nPrev} ใบก่อน (${fmtPx(st.trend.base)})`}</div></div>
      <div class="fact"><div class="l">ครั้งแรก → ล่าสุด</div><div class="v ${st.last > st.first * (1 + PX_FLAT) ? 'tr-down' : st.last < st.first * (1 - PX_FLAT) ? 'tr-up' : ''}" style="font-size:16px">${st.first > 0 ? (st.last / st.first - 1 > 0 ? '+' : '') + fmt((st.last / st.first - 1) * 100, 1) + '%' : '–'}</div><div class="s">${fmtPx(st.first)} → ${fmtPx(st.last)}</div></div>
    </div>
    <div style="margin:0 0 8px">${pxSpark(st.lines, 420, 60)}</div>
    <div class="tbl-wrap" style="max-height:340px;overflow:auto"><table><thead><tr><th>วันที่สั่ง</th><th>ใบ PO</th><th>ผู้ขาย</th><th class="num">จำนวน</th><th class="num">ราคา/หน่วยสินค้า</th><th class="num">ราคา/หน่วยซื้อ</th><th class="num">เทียบใบก่อน</th></tr></thead>
    <tbody>${all.slice().sort((a, b) => (b.d || '') < (a.d || '') ? -1 : (b.d || '') > (a.d || '') ? 1 : b.line_id - a.line_id).map((l, i, arr) => { const prev = arr[i + 1]; const d = prev && prev.unit > 0 ? l.unit / prev.unit - 1 : null;
      return `<tr class="${sp.foreign || pxNorm(l.partner) === pxNorm(vendor) ? '' : 'muted'}"><td class="small">${fmtDate(l.d)}</td><td class="small">${esc(l.po || '')}</td><td class="small">${esc(l.partner || '')}${pxNorm(l.partner) !== pxNorm(vendor) ? ' <span class="tag tag-warn" style="font-size:10px">อื่น</span>' : ''}</td>
        <td class="num small">${fmt(l.qty)}</td><td class="num"><b>${fmtPx(l.unit)}</b></td><td class="num small muted">${l.price_po ? `${fmtPx(l.price_po)}/${esc(l.uom_po || '')}` : '–'}</td>
        <td class="num small ${d === null ? 'muted' : d > PX_FLAT ? 'tr-down' : d < -PX_FLAT ? 'tr-up' : 'muted'}">${d === null ? '–' : (d > 0 ? '+' : '') + fmt(d * 100, 1) + '%'}</td></tr>`; }).join('')}</tbody></table></div>
    <p class="small muted" style="margin:8px 0 0">ที่มา: Odoo purchase.order.line ที่ยืนยันแล้ว (purchase/done) · ราคา/หน่วยสินค้า = ยอดบรรทัด ÷ จำนวนในหน่วยสินค้า ไม่รวม VAT · สถิติทุกตัวคิดจากแถวในตารางนี้${sp.foreign ? '' : sp.others.length ? ` · ผู้ขายอื่นอีก ${fmt(sp.others.length)} ใบ (แถวจาง) ไม่นับในสถิติ` : ''}</p>`,
    [{ label: 'ปิด', ghost: true }]);
}
async function loadVendors() {
  if (VD.loading) return VD.cache;
  VD.loading = true;
  try {
    const d = await api('/api/vendors');
    VD.cache = d;
    // คะแนน/ดีลเก็บเข้า S ให้ vendorRows() หยิบต่อ (key = company|vendor ตัวเดียวกับที่ตารางใช้)
    S.vendorScores = {};
    for (const sc of (d.scores || [])) S.vendorScores[`${sc.company}|${sc.vendor}`] = sc;
    return d;
  } catch (e) {
    VD.cache = { scores: [], docs: [], agg: [], vendorMeta: null, error: e.message };
    S.vendorScores = S.vendorScores || {};
    return VD.cache;
  } finally { VD.loading = false; }
}

// รวมข้อมูลรายผู้ขายจาก S.rows (SKU) + คะแนน/ดีล + ประวัติเอกสาร
function vendorRows() {
  const co = S.f.co === 'ALL' ? null : S.f.co;
  const by = new Map();
  for (const x of S.rows) {
    const c = x.it.company || 'SLC'; if (co && c !== co) continue;
    const name = (x.it.supplier || '').trim() || '(ไม่ระบุผู้ขาย)';
    const k = `${c}|${name}`;
    let v = by.get(k);
    if (!v) { v = { company: c, vendor: name, key: k, skus: [], n: 0, monthlyValue: 0, crit: 0, needQty: 0, needValue: 0, poQty: 0, poValue: 0, ltSum: 0, ltN: 0, lastOrder: '' }; by.set(k, v); }
    v.skus.push(x); v.n++;
    const cost = +x.it.cost || 0;
    v.monthlyValue += (x.r.avg || 0) * cost;
    if (x.r.level === 'red' || x.eff === 'PLAN') v.crit++;
    v.needQty += x.r.suggestQty || 0;
    v.needValue += x.r.suggestValue || 0;
    v.poQty += x.r.po || 0;
    v.poValue += (x.r.po || 0) * cost;
    if ((x.r.ltBase ?? x.r.lt) > 0) { v.ltSum += (x.r.ltBase ?? x.r.lt); v.ltN++; }
    if (x.it.pr_date && x.it.pr_date > v.lastOrder) v.lastOrder = x.it.pr_date;
  }
  const aggBy = {};
  for (const a of (VD.cache?.agg || [])) { const k = `${a.company}|${a.vendor}`; (aggBy[k] = aggBy[k] || {})[a.kind] = a; }
  const out = [...by.values()].map(v => {
    const sc = S.vendorScores?.[v.key] || {};
    const vals = SCORE_KEYS.map(([k]) => sc[k] == null ? 5 : +sc[k]);     // ยังไม่เคยให้คะแนน = 5 เต็ม (ค่าตั้งต้นตามที่เจ้าของสั่ง)
    const po = aggBy[v.key]?.PO, pr = aggBy[v.key]?.PR;
    return {
      ...v, sc, scores: vals, score: vals.reduce((a, b) => a + b, 0) / vals.length,
      scored: SCORE_KEYS.some(([k]) => sc[k] != null),
      lt: v.ltN ? v.ltSum / v.ltN : null,
      onTime: po && po.n_rated ? po.n_on_time / po.n_rated : null,
      avgLate: po ? po.avg_late : null,
      poDocs: po ? po.n : null, prDocs: pr ? pr.n : null,
      spend24: po ? po.amount : null,
      dealType: sc.deal_type || '', dealPct: +sc.deal_pct || 0,
      deadline: sc.deal_type ? dealDeadline(sc.deal_type, sc.deal_until) : null,
    };
  });
  const q = VD.q.toLowerCase().trim();
  return q ? out.filter(v => v.vendor.toLowerCase().includes(q)) : out;
}
const VD_COLS = [
  { k: 'vendor', label: 'ผู้ขาย', get: v => v.vendor, render: v => `<b>${esc(v.vendor)}</b>${v.dealType ? ` <span class="tag tag-po" title="มีดีลส่วนลด ${v.dealPct}% (${DEAL_LBL[v.dealType] || v.dealType})">🎁 ${fmt(v.dealPct)}%</span>` : ''}` },
  { k: 'n', label: 'SKU', num: true, get: v => v.n, render: v => fmt(v.n) },
  { k: 'monthlyValue', label: 'มูลค่าใช้/เดือน', num: true, get: v => v.monthlyValue, render: v => v.monthlyValue ? fmtBaht(v.monthlyValue) : '<span class="muted">–</span>', title: 'ค่าเฉลี่ยการใช้ต่อเดือน × ต้นทุนต่อหน่วย รวมทุก SKU ของผู้ขายนี้ — ใช้จัดลำดับความสำคัญ' },
  { k: 'crit', label: 'วิกฤต', num: true, get: v => v.crit, render: v => v.crit ? `<span class="tag tag-crit">${v.crit}</span>` : '<span class="muted">0</span>', title: 'จำนวน SKU ที่สีแดงหรือสถานะ PLAN' },
  { k: 'need', label: 'ต้องสั่งรอบนี้', num: true, get: v => v.needValue, render: v => v.needValue ? `<b>${fmtBaht(v.needValue)}</b><br><span class="small muted">${fmt(v.needQty)} หน่วย</span>` : '<span class="muted">–</span>', title: 'รวมมูลค่าที่ระบบแนะนำให้สั่งตอนนี้ของ SKU ทั้งหมดจากผู้ขายนี้' },
  { k: 'po', label: 'PO ค้างรับ', num: true, get: v => v.poValue, render: v => v.poValue ? `${fmtBaht(v.poValue)}<br><span class="small muted">${fmt(v.poQty)} หน่วย</span>` : '<span class="muted">–</span>' },
  { k: 'onTime', label: 'ส่งตรงเวลา', num: true, get: v => v.onTime ?? -1, render: v => v.onTime == null ? '<span class="muted" title="ยังไม่มีประวัติ PO จาก Odoo — ให้บอทส่งข้อมูลก่อน">–</span>' : `<span class="${v.onTime >= .9 ? 'tr-up' : v.onTime < .7 ? 'tr-down' : ''}">${fmt(v.onTime * 100)}%</span><br><span class="small muted">${v.poDocs} ใบ${v.avgLate != null ? ` · ช้าเฉลี่ย ${fmt(v.avgLate)} วัน` : ''}</span>`, title: 'สัดส่วนใบ PO ที่ของมาถึงไม่เกินวันที่นัด (จากประวัติ 24 เดือนใน Odoo)' },
  { k: 'lt', label: 'LT เฉลี่ย', num: true, get: v => v.lt ?? 9999, render: v => v.lt == null ? '<span class="muted">–</span>' : `${fmt(v.lt)} วัน` },
  { k: 'score', label: 'คะแนน', num: true, get: v => v.score, render: v => `<span title="${SCORE_KEYS.map(([k, l], i) => `${l} ${v.scores[i]}`).join(' · ')}">${'★'.repeat(Math.round(v.score))}${'☆'.repeat(5 - Math.round(v.score))}</span><br><span class="small ${v.scored ? 'muted' : 'tr-down'}">${fmt(v.score, 1)}/5${v.scored ? '' : ' · ยังไม่ให้คะแนน'}</span>` },
];
function viewVendors(el) {
  const ready = !!VD.cache;
  el.innerHTML = `
  <div class="page-head"><div><h2>ผู้ขาย / Vendor</h2><p class="muted">ใครขายอะไรให้เรา ของค้างเท่าไร ส่งตรงเวลาแค่ไหน และมีดีลอะไรที่ควรใช้</p></div>
    <div style="display:flex;gap:8px"><button class="btn" id="vdCsv">⇩ Export CSV</button></div></div>
  <div class="toolbar">${coSeg()}<input type="search" id="vdq" placeholder="ค้นหาชื่อผู้ขาย…" value="${esc(VD.q)}"></div>
  <div id="vdDeals"></div>
  <div id="vdKpi" class="kpis"></div>
  <div class="tbl-wrap" id="vdTbl">${ready ? '' : '<div class="muted" style="padding:14px">กำลังโหลด…</div>'}</div>
  <p class="small muted" style="margin-top:10px">ที่มา: ชื่อผู้ขายและต้นทุนมาจาก Odoo (ผูกกับสินค้าแต่ละตัว) · ตัวเลข "ต้องสั่งรอบนี้" คำนวณจากสูตรเดียวกับหน้ารายการ SKU ทุกประการ · คะแนนและเงื่อนไขดีลเป็นค่าที่ทีมกรอกเอง${VD.cache?.vendorMeta ? ' · ประวัติ PR/PO จาก Odoo ณ ' + Object.values(VD.cache.vendorMeta).map(m => fmtDate(m.ts)).join(', ') : ' · <b>ยังไม่มีประวัติ PR/PO จาก Odoo</b> (คอลัมน์ “ส่งตรงเวลา” จะว่างจนกว่าบอทจะส่งข้อมูล)'}</p>`;
  bindCoSeg(el, () => viewVendors(el));
  $('#vdq', el).oninput = e => { VD.q = e.target.value; renderVendors(el); };
  $('#vdCsv', el).onclick = () => exportVendorCsv(vendorRows());
  if (!ready) loadVendors().then(() => renderVendors(el)); else renderVendors(el);
}
function renderVendors(el) {
  const rows = vendorRows();
  const col = VD_COLS.find(c => c.k === VD.sort) || VD_COLS[4];
  rows.sort((a, b) => { const x = col.get(a), y = col.get(b); return x === y ? 0 : (x > y ? 1 : -1) * VD.dir; });
  // --- แถบดีลที่ใกล้หมดเวลา ---
  const deals = rows.filter(v => v.dealType && v.deadline).map(v => ({ ...v, left: daysUntil(v.deadline) }))
    .filter(v => v.left != null && v.left >= 0 && v.left <= 120).sort((a, b) => a.left - b.left);
  $('#vdDeals', el).innerHTML = deals.length ? deals.map(v => `
    <div class="callout ${v.left <= 14 ? 'warn' : ''}" style="margin-bottom:10px;display:flex;align-items:center;gap:14px;flex-wrap:wrap">
      <span style="font-size:22px">🎁</span>
      <div style="flex:1;min-width:240px"><b>${esc(v.vendor)}</b> — ส่วนลด <b>${fmt(v.dealPct)}%</b> ถ้าสั่งก่อน <b>${fmtDate(v.deadline)}</b>
        <span class="tag ${v.left <= 14 ? 'tag-crit' : 'tag-po'}">เหลือ ${v.left} วัน</span>
        ${v.sc.deal_note ? `<div class="small muted">${esc(v.sc.deal_note)}</div>` : ''}</div>
      <div class="small" style="text-align:right">ถ้าสั่งตามที่ระบบแนะนำตอนนี้<br><b>${fmtBaht(v.needValue)}</b> → ประหยัด <b class="tr-up">${fmtBaht(v.needValue * v.dealPct / 100)}</b></div>
      <button class="btn btn-sm btn-primary" data-deal="${esc(v.key)}">คิดให้ละเอียด →</button>
    </div>`).join('') : '';
  $$('[data-deal]', el).forEach(b => b.onclick = () => openVendor(b.dataset.deal, 'deal'));
  // --- KPI ---
  const sum = (f) => rows.reduce((a, v) => a + (f(v) || 0), 0);
  const rated = rows.filter(v => v.onTime != null);
  $('#vdKpi', el).innerHTML = `
    <div class="kpi"><div class="l">ผู้ขายทั้งหมด</div><div class="v">${fmt(rows.length)}</div><div class="s">${fmt(sum(v => v.n))} SKU</div></div>
    <div class="kpi"><div class="l">ต้องสั่งรอบนี้</div><div class="v">${fmtBaht(sum(v => v.needValue))}</div><div class="s">${rows.filter(v => v.needValue > 0).length} ผู้ขาย</div></div>
    <div class="kpi"><div class="l">PO ค้างรับ</div><div class="v">${fmtBaht(sum(v => v.poValue))}</div><div class="s">${rows.filter(v => v.poValue > 0).length} ผู้ขาย</div></div>
    <div class="kpi"><div class="l">ส่งตรงเวลาเฉลี่ย</div><div class="v">${rated.length ? fmt(rated.reduce((a, v) => a + v.onTime, 0) / rated.length * 100) + '%' : '–'}</div><div class="s">${rated.length ? `จาก ${rated.length} ผู้ขายที่มีประวัติ` : 'ยังไม่มีประวัติจาก Odoo'}</div></div>`;
  // --- ตาราง ---
  $('#vdTbl', el).innerHTML = `<table><thead><tr>${VD_COLS.map(c => `<th data-k="${c.k}" class="${c.num ? 'num' : ''} ${VD.sort === c.k ? 'sorted' : ''}" title="${esc(c.title || '')}">${c.label}${VD.sort === c.k ? (VD.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(v => `<tr class="row" data-key="${esc(v.key)}">${VD_COLS.map(c => `<td class="${c.num ? 'num' : ''}">${c.render(v)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${VD_COLS.length}" class="muted">ไม่พบผู้ขาย</td></tr>`}</tbody></table>`;
  $$('#vdTbl th', el).forEach(th => th.onclick = () => { const k = th.dataset.k; if (VD.sort === k) VD.dir *= -1; else { VD.sort = k; VD.dir = -1; } renderVendors(el); });
  $$('#vdTbl tr.row', el).forEach(tr => tr.onclick = () => openVendor(tr.dataset.key));
}
function exportVendorCsv(rows) {
  const head = ['Company', 'Vendor', 'SKU', 'Monthly usage value', 'Critical SKU', 'Need now (qty)', 'Need now (value)',
    'PO outstanding (qty)', 'PO outstanding (value)', 'On-time %', 'Avg late days', 'PO docs 24m', 'PR docs 24m',
    'Avg LT', 'Score', ...SCORE_KEYS.map(([, l]) => l), 'Deal', 'Deal %', 'Deal note', 'Note'];
  const lines = [head.join(',')].concat(rows.map(v => [v.company, v.vendor, v.n, Math.round(v.monthlyValue), v.crit,
    Math.round(v.needQty), Math.round(v.needValue), Math.round(v.poQty), Math.round(v.poValue),
    v.onTime == null ? '' : Math.round(v.onTime * 100), v.avgLate == null ? '' : Math.round(v.avgLate),
    v.poDocs ?? '', v.prDocs ?? '', v.lt == null ? '' : Math.round(v.lt), v.score.toFixed(1), ...v.scores,
    DEAL_LBL[v.dealType] || '', v.dealPct || '', v.sc.deal_note || '', v.sc.note || ''
  ].map(x => `"${String(x ?? '').replace(/"/g, '""')}"`).join(',')));
  const url = URL.createObjectURL(new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = `vendors_${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// ---------- หน้ารายละเอียดผู้ขาย (ใช้ drawer เต็มจอตัวเดียวกับ SKU) ----------
function openVendor(key, focus) {
  const v = vendorRows().find(x => x.key === key); if (!v) return;
  const dr = $('#drawer'); dr.classList.remove('hidden'); $('#drawerBackdrop').classList.remove('hidden');
  const ro = !isPlanner();
  const docs = (VD.cache?.docs || []).filter(d => d.company === v.company && (d.vendor || '') === v.vendor);
  const po = docs.filter(d => d.kind === 'PO'), pr = docs.filter(d => d.kind === 'PR');
  const skus = v.skus.slice().sort((a, b) => (b.r.suggestValue || 0) - (a.r.suggestValue || 0) || (b.r.avg * (+b.it.cost || 0)) - (a.r.avg * (+a.it.cost || 0)));
  dr.innerHTML = `
  <div class="drawer-head"><div><div class="small muted"><span class="tag tag-co">${esc(COMPANY_LBL[v.company] || v.company)}</span> ผู้ขาย · ${fmt(v.n)} SKU${v.lt != null ? ` · Lead time เฉลี่ย ${fmt(v.lt)} วัน` : ''}</div>
    <h2>${esc(v.vendor)}</h2>
    <div class="small muted">มูลค่าการใช้ ${fmtBaht(v.monthlyValue)}/เดือน${v.spend24 ? ` · ยอดสั่งซื้อ 24 เดือน ${fmtBaht(v.spend24)}` : ''}${v.onTime != null ? ` · ส่งตรงเวลา ${fmt(v.onTime * 100)}%` : ''}</div></div>
    <button class="btn btn-ghost" id="drClose" title="ปิด (หรือกดปุ่ม Esc)">✕ ปิด</button></div>
  <div class="drawer-inner">
  <div class="kpis" style="margin-bottom:4px">
    <div class="kpi"><div class="l">ต้องสั่งรอบนี้</div><div class="v" style="color:${v.needValue ? 'var(--critical)' : 'inherit'}">${fmtBaht(v.needValue)}</div><div class="s">${fmt(v.needQty)} หน่วย · ${skus.filter(x => x.r.suggestQty > 0).length} SKU</div></div>
    <div class="kpi"><div class="l">PO ค้างรับ</div><div class="v">${fmtBaht(v.poValue)}</div><div class="s">${fmt(v.poQty)} หน่วย</div></div>
    <div class="kpi"><div class="l">SKU วิกฤต</div><div class="v" style="color:${v.crit ? 'var(--critical)' : 'inherit'}">${fmt(v.crit)}</div><div class="s">จาก ${fmt(v.n)} SKU</div></div>
    <div class="kpi"><div class="l">คะแนนรวม</div><div class="v">${fmt(v.score, 1)}<span class="muted" style="font-size:.6em">/5</span></div><div class="s">${v.scored ? 'ทีมให้คะแนนแล้ว' : 'ยังใช้ค่าตั้งต้น 5'}</div></div>
  </div>
  <div class="dgrid">
  <div class="dcol">
    <div class="card" style="margin-top:12px" id="vdDeal"></div>
    <div class="card" style="margin-top:12px"><div class="card-head"><h3 style="margin:0">📦 สินค้าที่ซื้อจากผู้ขายนี้ <span class="small muted">${fmt(v.n)} SKU · เรียงตามมูลค่าที่ต้องสั่ง</span></h3>
      <label class="small" style="display:flex;gap:6px;align-items:center;white-space:nowrap">💵 ราคาซื้อที่โชว์ <select id="vdStat">${Object.entries(PX_STAT).map(([k, l]) => `<option value="${k}" ${VD.stat === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
      <div id="vdPriceSum" class="small muted" style="margin:6px 0 8px">กำลังโหลดราคาซื้อจาก PO…</div>
      <div class="tbl-wrap" style="max-height:560px;overflow:auto"><table><thead><tr><th>สถานะ</th><th>SKU</th><th class="num">ใช้/เดือน</th><th class="num">คงเหลือ</th><th class="num">PO ค้าง</th><th class="num">แนะนำสั่ง</th><th class="num" title="ราคาต่อ 1 หน่วยสินค้า (หน่วยเดียวกับที่ระบบนับ) จากบรรทัด PO ที่ยืนยันแล้วใน Odoo ไม่รวม VAT — เลือกสถิติได้ที่กล่องด้านบน · กดที่ราคาเพื่อดูประวัติทุกใบ">ราคาซื้อ/หน่วย</th><th title="เทียบราคาใบล่าสุดกับค่าเฉลี่ยของ 3 ใบก่อนหน้า: ต่างเกิน ±3% = ขึ้น/ลง ไม่เกิน = คงที่">แนวโน้มราคา</th></tr></thead>
      <tbody>${skus.map(x => `<tr class="row" data-sku="${esc((x.it.company || 'SLC') + '|' + x.it.whs + '|' + x.it.code)}">
        <td>${chip(x.r.level)}</td>
        <td><b class="small">${esc(x.it.code)}</b><br><span class="small muted">${esc(String(x.it.name || '').slice(0, 44))}</span></td>
        <td class="num">${fmt(x.r.avg, 1)}</td><td class="num">${fmt(x.r.available)}</td>
        <td class="num">${x.r.po ? `<span class="tag tag-po">${fmt(x.r.po)}</span>` : '<span class="muted">–</span>'}</td>
        <td class="num">${x.r.suggestQty ? `<b>${fmt(x.r.suggestQty)}</b> <span class="small muted">${esc(x.it.uom || '')}</span>${packText(x.it, x.r.suggestQty) ? `<br><span class="small" style="color:var(--blue-700)">${packText(x.it, x.r.suggestQty)}</span>` : ''}<br><span class="small muted">${fmtBaht(x.r.suggestValue)}</span>` : '<span class="muted">–</span>'}</td>
        <td class="num vd-price" data-code="${esc(x.it.code)}"><span class="muted small">…</span></td><td class="vd-trend" data-code="${esc(x.it.code)}"></td></tr>`).join('')}</tbody></table></div>
      <p class="small muted" style="margin:8px 0 0">คลิกแถวเพื่อเปิดหน้ารายละเอียดของ SKU นั้น · คลิกที่ราคาเพื่อดูประวัติราคาทุกใบ</p></div>
  </div>
  <div class="dcol">
    <div class="card" style="margin-top:12px"><h3>⭐ คะแนนผู้ขาย <span class="small muted">(ทีมให้เอง · เต็ม 5)</span></h3>
      <p class="small muted" style="margin:0 0 10px">ยังไม่มีสูตรคำนวณอัตโนมัติ — ค่าตั้งต้นคือ <b>5 ทุกด้าน</b> ให้ทีมปรับเอง${v.onTime != null ? `<br>ข้อมูลอ้างอิง: ส่งตรงเวลาจริง <b>${fmt(v.onTime * 100)}%</b> จาก ${v.poDocs} ใบ PO${v.avgLate != null ? ` · ช้าเฉลี่ย ${fmt(v.avgLate)} วัน` : ''}` : ''}</p>
      <form id="vdScoreForm" onsubmit="return false"><div class="form">
        ${SCORE_KEYS.map(([k, l]) => `<label><span>${l}</span><select name="${k}" ${ro ? 'disabled' : ''}>${[5, 4, 3, 2, 1, 0].map(n => `<option value="${n}" ${String(v.sc[k] == null ? 5 : +v.sc[k]) === String(n) ? 'selected' : ''}>${n} ${'★'.repeat(n)}</option>`).join('')}</select></label>`).join('')}
        <label class="full"><span>หมายเหตุเกี่ยวกับผู้ขาย</span><input name="note" maxlength="500" value="${esc(v.sc.note || '')}" ${ro ? 'disabled' : ''}></label>
      </div></form>
      <h3 style="margin-top:18px">🎁 ดีล / ส่วนลดพิเศษ</h3>
      <p class="small muted" style="margin:0 0 10px">เช่น Galderma ให้ส่วนลดถ้าสั่งก่อนสิ้นไตรมาส — กรอกไว้แล้วระบบจะนับถอยหลังและคิดให้ว่าควรดึงของอะไรมาสั่งก่อน</p>
      <form id="vdDealForm" onsubmit="return false"><div class="form">
        <label><span>ประเภทดีล</span><select name="deal_type" ${ro ? 'disabled' : ''}>
          <option value="" ${!v.dealType ? 'selected' : ''}>ไม่มีดีล</option>
          ${Object.entries(DEAL_LBL).map(([k, l]) => `<option value="${k}" ${v.dealType === k ? 'selected' : ''}>สั่งก่อน${l}</option>`).join('')}</select></label>
        <label><span>ส่วนลด (%)</span><input type="number" name="deal_pct" min="0" max="100" step="0.5" value="${v.sc.deal_pct ?? ''}" ${ro ? 'disabled' : ''}></label>
        <label><span>ยอดสั่งขั้นต่ำ (บาท)</span><input type="number" name="deal_min" min="0" value="${v.sc.deal_min ?? ''}" ${ro ? 'disabled' : ''}></label>
        <label><span>เส้นตาย <span class="small muted">(ว่าง = คิดจากประเภทดีลให้เอง)</span></span><input type="date" name="deal_until" value="${esc(v.sc.deal_until || '')}" ${ro ? 'disabled' : ''}></label>
        <label class="full"><span>เงื่อนไข / หมายเหตุของดีล</span><input name="deal_note" maxlength="500" value="${esc(v.sc.deal_note || '')}" placeholder="เช่น ลด 7% ถ้าสั่งครบ 500,000 ก่อนสิ้นไตรมาส" ${ro ? 'disabled' : ''}></label>
      </div></form>
      ${ro ? '' : `<div class="form-actions" style="margin-top:12px"><button class="btn btn-primary" id="vdSave">💾 บันทึกคะแนนและดีล</button></div>`}
      <div class="small muted" style="margin-top:8px">${v.sc.updated_by ? `แก้ล่าสุดโดย <b>${esc(v.sc.updated_by)}</b> · ${fmtDate(v.sc.updated_at)}` : 'ยังไม่เคยมีใครบันทึก'}</div>
    </div>
    <div class="card" style="margin-top:12px"><h3>📜 ประวัติ PR / PO <span class="small muted">24 เดือนล่าสุด</span></h3>
      ${docs.length ? `<div class="small muted" style="margin-bottom:8px">PO ${po.length} ใบ${v.spend24 ? ` รวม ${fmtBaht(v.spend24)}` : ''} · PR ${pr.length} ใบ</div>
      <div class="tbl-wrap" style="max-height:420px;overflow:auto"><table><thead><tr><th>เลขที่</th><th>วันที่สั่ง</th><th>สถานะ</th><th class="num">มูลค่า</th><th>รับของ</th></tr></thead>
      <tbody>${docs.slice(0, 200).map(d => `<tr><td><span class="tag ${d.kind === 'PR' ? '' : 'tag-po'}">${esc(d.kind)}</span> <span class="small">${esc(d.doc_no)}</span></td>
        <td class="small">${fmtDate(d.date_order)}</td><td class="small">${esc(d.state || '')}</td>
        <td class="num small">${d.amount ? fmtBaht(d.amount) : '–'}</td>
        <td class="small">${d.date_done ? `${fmtDate(d.date_done)} ${d.on_time ? '<span class="tr-up">ตรงเวลา</span>' : d.on_time === 0 ? `<span class="tr-down">ช้า ${fmt(d.late_days)} วัน</span>` : ''}` : d.date_planned ? `<span class="muted">นัด ${fmtDate(d.date_planned)}</span>` : '<span class="muted">–</span>'}</td></tr>`).join('')}</tbody></table></div>`
        : `<p class="small muted" style="margin:0">ยังไม่มีประวัติ PR/PO จาก Odoo สำหรับผู้ขายนี้<br>ให้รันโปรแกรม <b>Auto_Approve_Odoo</b> เพื่อส่งข้อมูลเข้ามา (ดูคู่มือ) — ตารางอื่นๆ ในหน้านี้ใช้งานได้ตามปกติ</p>`}
    </div>
  </div></div></div>`;
  const close = () => { document.removeEventListener('keydown', onEsc); dr.classList.add('hidden'); $('#drawerBackdrop').classList.add('hidden'); };
  const onEsc = e => { if (e.key === 'Escape' && !dr.classList.contains('hidden') && !document.querySelector('.bulk-wrap')) close(); };   // Esc ปิดกล่อง openModal ที่ซ้อนอยู่ก่อน ไม่ปิดแผงนี้พร้อมกัน
  document.addEventListener('keydown', onEsc);
  $('#drClose').onclick = close; $('#drawerBackdrop').onclick = close;
  $$('#drawer tr[data-sku]').forEach(tr => tr.onclick = () => { close(); openDrawer(tr.dataset.sku); });
  renderDealCalc(v);
  renderVendorPrices(v, skus);
  $('#vdStat').onchange = e => { VD.stat = e.target.value; try { localStorage.setItem('dp-vd-stat', VD.stat); } catch {} fillVendorPrices(v, skus); };
  if (!ro) $('#vdSave').onclick = async () => {
    const body = {};
    for (const [k, val] of new FormData($('#vdScoreForm')).entries()) body[k] = val;
    for (const [k, val] of new FormData($('#vdDealForm')).entries()) body[k] = val;
    try {
      await api(`/api/vendors/${encodeURIComponent(v.company)}/${encodeURIComponent(v.vendor)}`, { method: 'PUT', body });
      await loadVendors(); toast('บันทึกแล้ว ✓'); close(); route();
    } catch (e) { toast('บันทึกไม่สำเร็จ: ' + e.message); }
  };
  if (focus === 'deal') setTimeout(() => $('#vdDeal')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 200);
}
// เครื่องคิด "ดีลสิ้นไตรมาส" — ถ้าจะสั่งตุนก่อนเส้นตาย ควรสั่งอะไรเท่าไร คุ้มไหม และจะบวมแค่ไหน
function renderDealCalc(v) {
  const box = $('#vdDeal'); if (!box) return;
  const deadline = v.deadline, left = daysUntil(deadline);
  if (!v.dealType) {
    box.innerHTML = `<h3>🎁 ดีล / ส่วนลดพิเศษ</h3><p class="small muted" style="margin:0">ยังไม่ได้ตั้งเงื่อนไขดีลของผู้ขายนี้ — กรอกที่การ์ด "🎁 ดีล / ส่วนลดพิเศษ" ทางขวา แล้วระบบจะคำนวณให้ว่าควรดึงของอะไรมาสั่งก่อนเส้นตาย</p>`;
    return;
  }
  const g = S.global, cover = VD.cover;
  // ของที่ควรดึงมาสั่งก่อนเส้นตาย = สั่งให้พอใช้ถึง (Lead time + cover เดือน) แทนที่จะสั่งแค่รอบปกติ
  const items = v.skus.map(x => {
    const r = x.r, it = x.it, cost = +it.cost || 0;
    if (!(r.daily > 0)) return null;
    const target = r.daily * (r.lt + cover * 30) + r.safety;
    const need = orderRound(it, Math.max(0, target - r.position));
    if (!need) return null;
    const after = (r.position + need) / r.daily / 30;
    const l = lotsOf(it);
    // เสี่ยงหมดอายุ: ของที่มีอยู่ตอนนี้ยังมีล็อตใกล้หมดอายุค้างอยู่ แล้วยังจะตุนเพิ่มจนครอบคลุมนานกว่าที่ล็อตนั้นจะหมดอายุ
    const dExp = l && l.min_exp ? lotDays(l.min_exp) : null;
    const expRisk = !!(l && (l.soon_qty > 0 || l.expired_qty > 0) && dExp != null && after * 30 > dExp);
    return { x, need, value: need * cost, extra: need - (r.suggestQty || 0), after, dExp,
             over: after > (g.maxMonths || 6), expRisk };
  }).filter(Boolean).sort((a, b) => b.value - a.value);
  const total = items.reduce((a, i) => a + i.value, 0);
  const save = total * (v.dealPct || 0) / 100;
  const normal = v.needValue, extra = Math.max(0, total - normal);
  // เงินที่จ่ายเร็วขึ้นไม่ได้หายไป แค่จ่ายก่อนกำหนด — ต้นทุนจริงคือ "ดอกเบี้ยของเงินก้อนนั้นระหว่างที่จม"
  // ของทยอยถูกใช้จนหมด เงินจึงจมเฉลี่ยประมาณครึ่งหนึ่งของช่วงที่ตุน → ผลตอบแทนต่อปี = (ส่วนลด ÷ เงินที่จ่ายเร็วขึ้น) ÷ (เดือนที่จมเฉลี่ย ÷ 12)
  const holdMonths = Math.max(0.5, cover / 2);
  const roi = extra > 0 ? (save / extra) / (holdMonths / 12) : null;
  const minOk = !v.sc.deal_min || total >= +v.sc.deal_min;
  const over = items.filter(i => i.over), expR = items.filter(i => i.expRisk);
  box.innerHTML = `<h3>🎁 ดีล ${esc(DEAL_LBL[v.dealType] || v.dealType)} — ส่วนลด ${fmt(v.dealPct)}%
      ${left != null ? `<span class="tag ${left <= 14 ? 'tag-crit' : 'tag-po'}">เหลือ ${left} วัน (ถึง ${fmtDate(deadline)})</span>` : ''}</h3>
    ${v.sc.deal_note ? `<p class="small" style="margin:0 0 10px">${esc(v.sc.deal_note)}</p>` : ''}
    <div class="form" style="margin:10px 0 14px"><label><span>สั่งให้พอใช้ถึงกี่เดือน <span class="small muted">(นอกเหนือจาก Lead time)</span></span>
      <select id="vdCover">${[1, 2, 3, 4, 6].map(n => `<option value="${n}" ${cover === n ? 'selected' : ''}>${n} เดือน</option>`).join('')}</select></label></div>
    <div class="stock-grid">
      <div title="รวมมูลค่าถ้าสั่งตามแผนตุนนี้">ต้องสั่งรวม<b>${fmtBaht(total)}</b><span class="small muted">${items.length} SKU</span></div>
      <div title="ส่วนลดที่จะได้จากดีล">ส่วนลดที่ได้<b class="tr-up">${fmtBaht(save)}</b><span class="small muted">${fmt(v.dealPct)}% ของยอดสั่ง</span></div>
      <div title="ส่วนที่สั่งเกินจากแผนปกติ = เงินที่ต้องจ่ายเร็วขึ้น">จ่ายเร็วขึ้น<b>${fmtBaht(extra)}</b><span class="small muted">แผนปกติ ${fmtBaht(normal)}</span></div>
      <div title="ส่วนลดที่ได้ เทียบกับเงินที่ต้องจ่ายเร็วขึ้นและระยะเวลาที่เงินจม — เอาไปเทียบกับต้นทุนเงินของบริษัทได้ตรงๆ">ผลตอบแทน (ต่อปี)<b class="${roi == null ? '' : roi >= 0.12 ? 'tr-up' : roi < 0.06 ? 'tr-down' : ''}">${roi == null ? '—' : fmt(roi * 100) + '%'}</b><span class="small muted">เงินจมเฉลี่ย ~${fmt(holdMonths, 1)} เดือน</span></div>
    </div>
    ${!minOk ? `<div class="callout warn" style="margin-top:12px">⚠ ยอดสั่ง ${fmtBaht(total)} <b>ยังไม่ถึงขั้นต่ำ ${fmtBaht(+v.sc.deal_min)}</b> ของดีลนี้ — ต้องเพิ่มอีก ${fmtBaht(+v.sc.deal_min - total)} หรือเพิ่มเดือนที่ครอบคลุม</div>` : ''}
    ${over.length ? `<div class="callout warn" style="margin-top:12px">⚠ <b>${over.length} SKU</b> จะมีของเกินเพดาน ${g.maxMonths} เดือนหลังรับของ (มูลค่า ${fmtBaht(over.reduce((a, i) => a + i.value, 0))}) — ${over.slice(0, 5).map(i => esc(i.x.it.code)).join(', ')}${over.length > 5 ? ` และอีก ${over.length - 5}` : ''}</div>` : ''}
    ${expR.length ? `<div class="callout crit" style="margin-top:12px">⛔ <b>${expR.length} SKU</b> มีล็อตใกล้/เลยวันหมดอายุค้างอยู่แล้ว และแผนตุนนี้จะครอบคลุมนานกว่าที่ล็อตนั้นจะหมดอายุ — เสี่ยงใช้ไม่ทัน ควรเคลียร์ของเก่าก่อน: ${expR.slice(0, 5).map(i => `${esc(i.x.it.code)} (หมดอายุใน ${fmt(i.dExp)} วัน)`).join(', ')}${expR.length > 5 ? ` และอีก ${expR.length - 5}` : ''}</div>` : ''}
    <div class="tbl-wrap" style="max-height:420px;overflow:auto;margin-top:12px"><table><thead><tr><th>SKU</th><th class="num">แผนปกติ</th><th class="num">แผนตุน</th><th class="num">มูลค่า</th><th class="num">ครอบคลุมหลังรับ</th></tr></thead>
      <tbody>${items.slice(0, 120).map(i => `<tr class="row" data-sku="${esc((i.x.it.company || 'SLC') + '|' + i.x.it.whs + '|' + i.x.it.code)}">
        <td><b class="small">${esc(i.x.it.code)}</b><br><span class="small muted">${esc(String(i.x.it.name || '').slice(0, 40))}</span></td>
        <td class="num small">${fmt(i.x.r.suggestQty)}</td>
        <td class="num"><b>${fmt(i.need)}</b> <span class="small muted">${esc(i.x.it.uom || '')}</span>${packText(i.x.it, i.need) ? `<br><span class="small" style="color:var(--blue-700)">${packText(i.x.it, i.need)}</span>` : ''}${i.extra > 0 ? `<br><span class="small tr-up">+${fmt(i.extra)}</span>` : ''}</td>
        <td class="num small">${fmtBaht(i.value)}</td>
        <td class="num small ${i.over ? 'tr-down' : ''}">${fmt(i.after, 1)} เดือน${i.expRisk ? ' ⛔' : i.over ? ' ⚠' : ''}</td></tr>`).join('') || `<tr><td colspan="5" class="muted">ไม่มี SKU ที่ต้องสั่งเพิ่มในแผนนี้</td></tr>`}</tbody></table></div>
    <div class="small muted" style="margin-top:10px"><b>วิธีคิด</b> — แผนตุน = ใช้/วัน × (Lead time + ${cover} เดือน) + safety stock − (คงเหลือ + PO ค้าง) แล้วปัดตาม MOQ/ทวีคูณ · ใช้สูตรและค่าตั้งเดียวกับหน้ารายการ SKU ทุกประการ<br>
      <b>"จ่ายเร็วขึ้น"</b> = เงินที่ต้องจ่ายรอบนี้แทนที่จะทยอยจ่ายเดือนถัดๆ ไป ไม่ใช่เงินที่เสียเปล่า · <b>ผลตอบแทนต่อปี</b> = (ส่วนลด ÷ เงินที่จ่ายเร็วขึ้น) ÷ (${fmt(holdMonths, 1)} เดือน ÷ 12)
      → <b>เทียบกับต้นทุนเงินของบริษัท</b> ถ้าสูงกว่าก็คุ้ม ถ้าต่ำกว่าอย่าตุน · ตัวเลขนี้<b>ยังไม่รวม</b>ความเสี่ยงของหมดอายุ ค่าเก็บรักษา และพื้นที่คลัง ซึ่งต้องชั่งใจเพิ่มเอง</div>`;
  $('#vdCover').onchange = e => { VD.cover = +e.target.value; renderDealCalc(v); };
  $$('#vdDeal tr[data-sku]').forEach(tr => tr.onclick = () => { $('#drClose').click(); openDrawer(tr.dataset.sku); });
}

// ============================================================
//  VIEW: Expiry — แท็บ "⏳ วันหมดอายุ" (lot ทุกตัวจาก sku_lots ที่ใกล้หมดอายุ)
// ============================================================
const XP = { co: null, days: '180', loc: '', q: '', risk: false, cache: null, year: '', ra: '' };   // ra = กรองตามสถานะที่ทีมระบุ (รอทำลาย/รอส่งคืน/อื่นๆ)   // year = ปีที่หมดอายุ (พ.ศ. แสดงผล / ค.ศ. ในข้อมูล) · '' = ทุกปี   // state ของแท็บ (คงอยู่ระหว่างสลับหน้า) · cache = ผลล่าสุดจาก /api/lots
const XP_DAYS = [['expired', 'หมดอายุแล้วเท่านั้น'], ['30', '≤ 30 วัน'], ['90', `≤ ${LOT_WARN_DAYS} วัน`], ['180', `≤ ${LOT_WATCH_DAYS} วัน`], ['365', '≤ 1 ปี'], ['all', 'ทุก lot']];
// หา SKU ใน dp ที่ตรงกับแถว lot — code (SLC-MASTER-INV) ก่อน ไม่เจอค่อย inv_id (= product_code ของ Odoo)
function rowOfLot(l) {
  const co = l.company || 'SLC';
  return S.rows.find(x => (x.it.company || 'SLC') === co && l.code && x.it.code === l.code)
    || S.rows.find(x => (x.it.company || 'SLC') === co && l.product_code && x.it.inv_id === l.product_code) || null;
}
// ============================================================
//  🛒 เสนอซื้อ (AI) — 18 ก.ย. 2569
// ============================================================
// เจ้าของสั่ง: "AI ประเมินแล้วว่าสินค้า xxx ขายแน่นอน ให้มีปุ่มกดเปิด PR อัตโนมัติใน Odoo"
// ทางที่เลือก: **dp ไม่คุยกับ Odoo เอง** (คุยไม่ได้ด้วย) → หน้านี้ทำหน้าที่ "ตะกร้า" เท่านั้น
//   คนเลือก/แก้จำนวนที่นี่ → ส่งเข้าคิว (`pr_queue`) → บอท Auto_Approve_Odoo ดึงไปให้คน **กดยืนยันอีกจังหวะ**
//   → เปิด PR เป็น **ร่าง (draft)** ใน Odoo → ส่งเลขที่ PR กลับมา
//   = โครงเดียวกับ Auto Approve PR/PO ที่ใช้อยู่ ทุกการเขียนเข้า Odoo ต้องมีคนกด
// หน้านี้ **ใช้ค่าพยากรณ์ AI เสมอ** แม้สวิตช์ "DP-Forecast" ในหน้าตั้งค่าจะยังปิดอยู่ (ตั้งใจ — ให้ลองดูก่อนเปิดใช้ทั้งระบบ)
const PR = { idle: '', avgMin: null, avgMax: null, _acust: false, covMin: null, covMax: null, q: '', co: null, conf: 'good', auto: '', lvl: '', sel: new Set(), qty: new Map(), tab: 'propose', queue: null, loading: false, sort: 'urgent', dir: -1 };
const FC_OK_SEG = /^(Smooth|Intermittent)/i;
const CONF_LBL = { high: 'สูง', mid: 'ปานกลาง', low: 'ต่ำ', none: 'ไม่มีค่าพยากรณ์', rule: 'ตามกฎเดิม' };
const PRQ_LBL = { queued: 'รอบอทหยิบ', sent: 'บอทหยิบไปแล้ว', done: 'เปิด PR แล้ว', failed: 'ล้มเหลว', cancelled: 'ยกเลิก' };
const PRQ_TAG = { queued: 'tag-po', sent: 'tag-warn', done: '', failed: 'tag-crit', cancelled: '' };

// ประเมินด้วยค่าพยากรณ์ AI (บังคับเปิด) — ยังเรียก evaluate() ตัวเดียวกับทั้งระบบ ไม่มีสูตรซ้อนใน app.js
function aiEval(it) {
  const cfg = mergeSettings(S.global, it.s);
  return evaluate(it, it.u, { ...cfg, useForecast: true, useForecastSafety: true }, S.asOf ? new Date(S.asOf) : new Date());
}
// "AI มั่นใจแค่ไหนว่าของตัวนี้จะขายจริง" — อิงผล backtest ล้วน ไม่ใช่ความรู้สึก
//   กลุ่ม Erratic/Lumpy → backtest ได้ความแม่นยำ 38% และ −5% ตามลำดับ = ใช้ค่าพยากรณ์ตรงๆ ไม่ได้
//   fc_mult = ตัวคูณเผื่อ conformal · ยิ่งต่ำ แปลว่าความคลาดเคลื่อนของกลุ่มนั้นแคบ = เชื่อได้มากกว่า
function confOf(it) {
  const seg = String(it.fc_seg || ''), mult = (it.fc_mult === null || it.fc_mult === undefined) ? null : +it.fc_mult;
  // ⚠️ 19 ก.ย. 2569 — เคยเช็ค `!it.fc_month` ตรงนี้ด้วย ทำให้หน้าเสนอซื้อว่างเปล่าทั้งหน้า
  // ที่มา: push_to_dp.py มี --month ค่าปริยายเป็น '' → dp เก็บ fc_month = '' → ทุก SKU ตกเป็น 'none'
  // ตัวเลขพยากรณ์ที่ส่งมาไม่ได้ผิด แค่ไม่ได้บอกว่าเป็นของเดือนไหน จึงไม่ใช่เหตุผลที่จะทิ้งทั้งแถว
  // (ฝั่งเซิร์ฟเวอร์เติมเดือนถัดไปให้แล้วถ้าไม่ได้ส่งมา — ตรงนี้กันไว้อีกชั้นสำหรับข้อมูลเก่าที่ค้างอยู่)
  if (it.fc_next === null || it.fc_next === undefined)
    return { k: 'none', why: 'โมเดลยังไม่ได้ส่งค่าพยากรณ์ของ SKU นี้มา' };
  if (!FC_OK_SEG.test(seg))
    return { k: 'low', why: `กลุ่ม ${seg || 'ไม่ทราบ'} — backtest บอกว่ากลุ่มนี้พยากรณ์ไม่แม่น ใช้กฎ min–max แทน` };
  const win = (it.u || []).slice(-12), nz = win.filter(v => v > 0).length;
  if (nz < 6) return { k: 'low', why: `ใช้จริงแค่ ${nz} เดือนจาก 12 เดือนล่าสุด — ประวัติสั้นเกินกว่าจะเชื่อ` };
  if (/^Smooth/i.test(seg) && nz >= 10 && mult !== null && mult <= 2.2)
    return { k: 'high', why: `ใช้สม่ำเสมอ ${nz}/12 เดือน · กลุ่ม Smooth (backtest 78.9%) · ตัวคูณเผื่อแค่ ${fmt(mult, 2)}×` };
  if (mult === null || mult <= 3.5)
    return { k: 'mid', why: `ใช้ ${nz}/12 เดือน · กลุ่ม ${seg.split(' ')[0]}${mult !== null ? ` · ตัวคูณเผื่อ ${fmt(mult, 2)}×` : ''}` };
  return { k: 'low', why: `ตัวคูณเผื่อสูงถึง ${fmt(mult, 2)}× — ความคลาดเคลื่อนในอดีตกว้างมาก` };
}
const PR_RULE_RATIO = 0.7;   // 18 พ.ย. 2569: สัดส่วน คงเหลือ ÷ เกณฑ์ (r.ratio) ต่ำกว่านี้ = เข้าเสนอซื้อตามกฎเดิมแม้ AI ไม่เสนอ
const prDataPoor = c => { const m = (S.monthsBy && S.monthsBy[c]) || []; return m.length < 6 || (S.fcAny && !(S.fcMeta && S.fcMeta[c])); };
let _prRowMap = null, _prRowSrc = null;
const prRowOf = it => { if (_prRowSrc !== S.rows) { _prRowSrc = S.rows; _prRowMap = new Map(S.rows.map(x => [x.it, x])); } return _prRowMap.get(it); };
function proposeRows() {
  const co = PR.co || S.f.co;
  const q = PR.q.trim().toLowerCase();
  const out = [];
  for (const it of S.items) {
    if (co !== 'ALL' && (it.company || 'SLC') !== co) continue;
    if (it.active === 'INACTIVE') continue;
    if (mtoHide() && isMto(it)) continue;   // 🧴 Mentor/Motiva = Make-to-order ไม่เสนอซื้อ
    if (exHide() && isEx(it)) continue;     // ☑ ซ่อนรหัส EX*
    if (clsOff(it)) continue;               // 🏷️ ซ่อน Class ที่ไม่สั่ง (E / Assembly …)
    if (teamOvrOf(it)) continue;   // 📝 ทีมใส่หมายเหตุว่า ปกติ/HOLD แล้ว — ไม่เสนอซื้อ
    let cf = confOf(it), r, fb = null;
    // 🅿️ 17 พ.ย. 2569 — บริษัทที่ข้อมูลน้อยจนโมเดล AI พยากรณ์ไม่ได้ (Lumie: ประวัติ <6 เดือน/ไม่มีค่าพยากรณ์) → วิกฤต/ระวัง เข้าเสนอซื้อทั้งหมด
    //   ใช้ยอดแนะนำตามกฎเดิม (ไม่ผูกกับตัวกรองความมั่นใจ) เพราะยอดใช้ Spike เจ้าของจะได้ไม่พลาด
    // 18 พ.ย. 2569: เดิมผูกกับ prDataPoor (ประวัติ <6 เดือน) แต่ Lumie มี monthsBy 12 เดือน + มีค่าพยากรณ์ครบ → ไม่เข้าเงื่อนไข จึงยังว่าง
    //   กติกาใหม่ (เจ้าของ · ทุกบริษัท): SKU ที่ AI ตัดเพราะ ไม่มีค่าพยากรณ์ หรือ ความมั่นใจไม่ผ่านตัวกรอง แต่ตามกฎเดิม "วิกฤต" หรือ สัดส่วน คงเหลือ÷เกณฑ์ < 0.7 → เข้าลิสต์ (ยอดตามกฎเดิม)
    const aiOut = cf.k === 'none' || (PR.conf === 'good' && cf.k === 'low') || (PR.conf === 'high' && cf.k !== 'high') || ((PR.conf === 'mid' || PR.conf === 'low') && cf.k !== PR.conf);
    if (aiOut) {
      const fr = prRowOf(it);
      if (fr && (fr.r.level === 'red' || (fr.r.ratio !== null && fr.r.ratio !== undefined && fr.r.ratio < PR_RULE_RATIO))) fb = fr;
    }
    if (fb) { r = fb.r; cf = { k: 'rule', why: `AI ไม่เสนอ (${cf.k === 'none' ? 'ไม่มีค่าพยากรณ์' : 'ความมั่นใจ' + (CONF_LBL[cf.k] || '') + ' ไม่ผ่านตัวกรอง'}) แต่ตามกฎเดิม ${fb.r.level === 'red' ? 'วิกฤต' : ''}${fb.r.ratio !== null && fb.r.ratio !== undefined ? ` · สัดส่วน ${fmt(fb.r.ratio, 2)}` : ''} — เสนอด้วยยอดตามกฎเดิม เช็คจำนวนก่อนสั่ง` }; }
    else {
      if (cf.k === 'none') continue;
      if (PR.conf === 'good' && cf.k === 'low') continue;
      if (PR.conf === 'high' && cf.k !== 'high') continue;
      if ((PR.conf === 'mid' || PR.conf === 'low') && cf.k !== PR.conf) continue;   // 🎯 25 ต.ค. 2569
      r = aiEval(it);
    }
    if (!(r.suggestQty > 0)) continue;
    if (PR.lvl && r.level !== PR.lvl) continue;
    if (!prCovOk(r)) continue;   // 🗓️ ช่วงพอใช้อีก (วัน)
    if (!prAvgOk(r)) continue;   // 📊 ช่วงใช้เฉลี่ย/เดือน
    if (!prIdleOk(it)) continue; // ⏸️ ไม่มียอดใช้มาแล้วกี่วัน
    if (PR.auto === 'auto' && !isAutoPO(it)) continue;      // Class AR* = Auto PO (Odoo สั่งเองตาม reordering rule)
    if (PR.auto === 'manual' && isAutoPO(it)) continue;
    if (q && !(`${it.code} ${it.inv_id || ''} ${it.name} ${it.supplier || ''}`.toLowerCase().includes(q))) continue;
    const old = evalOf(fb || prRowOf(it) || { r: {} });
    out.push({ it, r, cf, old, fallback: !!fb, key: selKey(it), value: (+it.cost || 0) * r.suggestQty });
  }
  if (PR.sort === 'urgent' && PR.dir === -1) {
    // ค่าเริ่มต้น: วิกฤตก่อน แล้วค่อยเรียงด้วยมูลค่าในระดับเดียวกัน — ของแพงที่จะหมดพร้อมกันควรได้ความสนใจก่อน
    out.sort((a, b) => (LEVELS[a.r.level].order - LEVELS[b.r.level].order) || (b.value - a.value));
    return out;
  }
  const col = PR_COLS.find(c => c.k === PR.sort);
  const f = col ? col.get : (x => x.value);
  out.sort((a, b) => { const x = f(a), y = f(b); return x === y ? 0 : (x > y ? 1 : -1) * PR.dir; });
  return out;
}
const prQty = x => { const v = PR.qty.get(x.key); return v === undefined ? x.r.suggestQty : v; };
function prReason(x) {
  const { it, r } = x;
  const avg12 = r.avgHist, fc = r.fc;
  const d = fc > 0 && avg12 > 0 ? Math.round((fc / avg12 - 1) * 100) : null;
  return [
    r.covDays === null ? 'ไม่มีการใช้' : `ของที่มีพอใช้อีก ${fmt(r.covDays)} วัน (LT ${fmt(r.lt)} วัน)`,
    `AI คาดเดือนหน้าใช้ ${fmt(fc)} ${it.uom || ''}`.trim() + (d === null ? '' : ` (${d >= 0 ? '+' : ''}${d}% เทียบเฉลี่ย 12 เดือน)`),
    `เหลือ ${fmt(r.available)} + PO ค้าง ${fmt(r.po)}`,
    x.cf.why,
  ].join(' · ');
}

/* ==========================================================================
   🎁 โปรพิเศษ / แคมเปญ — "ความต้องการที่ผูกพันแล้ว" (committed demand)  19 ก.ย. 2569
   --------------------------------------------------------------------------
   ทำไมต้องมี: คูปองที่ขายในไลฟ์คือของที่ถูกจองไว้แล้วแต่ยังไม่ถูกเบิก
   โมเดลพยากรณ์เรียนจากการเบิกย้อนหลัง มันจะเห็นก็ต่อเมื่อลูกค้ามา redeem แล้ว = สายไป
   หน้านี้ **ไม่ใช่การพยากรณ์** เป็นการคำนวณตรงๆ จากจำนวนคูปองจริง
   ========================================================================== */
/* ==========================================================================
   📊 KPI · 💡 บันทึกสิ่งที่พบ · 😊 เสียงจากหน้างาน  (19 ก.ย. 2569)
   --------------------------------------------------------------------------
   หลักการ: ตัวเลขทุกตัวในหน้า KPI คำนวณจาก S.rows ชุดเดียวกับหน้ารายการ SKU
   ห้ามเขียนสูตรใหม่ที่นี่ (กฎข้อ 1 ของโปรเจกต์) · KPI เป็นภาพนิ่ง จึงต้องเก็บ
   snapshot รายวันถึงจะทำ trend ได้ — เก็บผ่าน POST /api/kpi/snapshot
   ========================================================================== */
const KP = { data: null, loaded: false, tab: 'kpi', saving: false };
// ⚠️ ต้องมี `loaded` แยกจาก `data` — เทสต์จับได้ 19 ก.ย. 2569 (รอบเย็น)
// เพราะ fillBundledMetrics() สร้าง KP.data ขึ้นมาเองได้ (ใส่ผล backtest สำรองลงไป)
// ถ้า loadKpi() เช็คแค่ `if (KP.data)` มันจะคิดว่าโหลดเสร็จแล้วตั้งแต่ยังไม่เคยยิง /api/kpi เลยสักครั้ง
// → หน้า KPI จะว่างเปล่าตลอดกาลโดยไม่มี error ให้เห็น

/** KPI ณ วันนี้ของบริษัทหนึ่ง — คืนค่าที่เอาไปเก็บ snapshot ได้ตรงๆ */
function kpiNow(co) {
  const rows = S.rows.filter(x => (co === 'ALL' || (x.it.company || 'SLC') === co) && x.it.active !== 'INACTIVE');
  const moving = rows.filter(x => (x.r.avg || 0) > 0);          // เฉพาะของที่มีการใช้จริง
  const outNow = moving.filter(x => (x.r.available || 0) <= 0);  // ของหมดจริง ณ ตอนนี้
  const red = rows.filter(x => x.r.level === 'red').length;
  const stockValue = rows.reduce((a, x) => a + (x.r.available || 0) * (+x.it.cost || 0), 0);
  const useValue = moving.reduce((a, x) => a + (x.r.avg || 0) * (+x.it.cost || 0), 0);   // มูลค่าที่ใช้ต่อเดือน
  let expVal = 0, soonVal = 0;
  for (const x of rows) {
    const l = lotsOf(x.it); if (!l) continue;
    const cost = +x.it.cost || 0;
    expVal += (+l.expired_qty || 0) * cost;
    soonVal += (+l.soon_qty || 0) * cost;
  }
  return {
    skus: rows.length, moving: moving.length, outNow: outNow.length, red,
    fillPct: moving.length ? Math.round((moving.length - outNow.length) / moving.length * 1000) / 10 : null,
    stockValue: Math.round(stockValue), useValue: Math.round(useValue),
    dosDays: useValue > 0 ? Math.round(stockValue / useValue * 30) : null,
    expiredValue: Math.round(expVal), soonValue: Math.round(soonVal),
  };
}

/** ดึงตัวเลข FVA จาก metrics.json ที่ push เข้ามา — "กระบวนการเราดีกว่าเดามั่วแค่ไหน" */
function fvaRows(m) {
  const o = m?.overall; if (!o) return null;
  const pick = (k, label, note) => o[k] ? { key: k, label, note, acc: o[k].Accuracy, bias: o[k].Bias, mase: o[k].MASE } : null;
  return [
    pick('p50', 'โมเดลของเรา', 'ค่าที่ใช้จริงใน dp'),
    pick('ml', 'ML อย่างเดียว', 'ยังไม่รวม calibration'),
    pick('naive', 'เดาว่าเดือนหน้า = เดือนนี้', 'เส้นฐานที่ต้องชนะให้ได้'),
    pick('ma3_b', 'เฉลี่ย 3 เดือน', ''),
    pick('avg12', 'เฉลี่ย 12 เดือน', 'สูตรเดิมของ dp'),
  ].filter(Boolean);
}

async function loadKpi(force = false) {
  if (KP.loaded && !force) return KP.data;
  const d = await api('/api/kpi?days=180');
  KP.data = { ...(KP.data || {}), ...d };     // ของสดทับของสำรอง แต่ไม่ล้างคีย์อื่นที่เคยใส่ไว้
  KP.loaded = true;
  if (d.fcMetrics?.by_origin) KP.data.fcMetricsBundled = null;   // มีของสดแล้ว ป้าย "ฝังมากับเว็บ" ต้องหายไป
  await fillBundledMetrics();
  return KP.data;
}
// ⚠️ 19 ก.ย. 2569 (รอบเย็น) — บทเรียนราคาแพง: เคยวางการเรียก fillBundledMetrics() ไว้ "หลัง" api('/api/kpi')
// ใน loadKpi() เท่านั้น · พอ /api/kpi ล้ม (เน็ตสะดุด / D1 ชนโควตา / 500) ทั้งบรรทัดถูกโยนทิ้ง
// → ผลสำรองที่ฝังมากับเว็บก็ไม่ถูกโหลดตามไปด้วย ทั้งที่มันเป็นไฟล์นิ่งที่ไม่เกี่ยวกับฐานข้อมูลเลย
// เจ้าของจึงยังเห็น "ยังไม่มีผล backtest" ทั้งที่ deploy ไฟล์ไปแล้ว
// กฎ: **ตัวสำรองห้ามผูกชะตากับตัวหลัก** — ต้องโหลดได้เองโดยไม่สน endpoint ไหนทั้งสิ้น
// และเทสต์ต้องล้าง fcMetrics ใน D1 ก่อนเสมอ ไม่งั้นจะผ่านเพราะของสด ไม่ใช่เพราะตัวสำรองทำงาน (เคยผ่านแบบนั้นมาแล้ว)
// ---------- ผล backtest สำรองที่ฝังมากับเว็บ ----------
// ⚠️ 19 ก.ย. 2569: เจ้าของเปิดแท็บ "ความแม่นของ AI" แล้วเจอข้อความ "ยังไม่มีผล backtest — ลากไฟล์ metrics.json มาวาง"
// ทั้งที่ไฟล์อยู่ในเครื่องตัวเองมาตลอด · การบังคับให้นำเข้าเองก่อนถึงจะเห็นกราฟ = ฟีเจอร์ที่ไม่มีใครได้ใช้
// จึงฝังผลรอบล่าสุดไว้ที่ public/data/metrics.json ให้กราฟขึ้นทันทีหลัง deploy
// **ลำดับความสำคัญ: ของที่นำเข้าผ่านหน้า KPI (อยู่ใน D1) ชนะเสมอ** ตัวฝังใช้เฉพาะตอนที่ D1 ยังว่าง
// และต้องติดป้ายบอกที่มาทุกครั้ง ห้ามทำเนียนว่าเป็นข้อมูลสด (กฎ "ทุกอย่างต้องมีที่มาที่ไป")
let _bundled;                       // undefined = ยังไม่เคยลองโหลด · null = ลองแล้วไม่มี · object = ได้ผลมาแล้ว
async function fillBundledMetrics() {
  if (KP.data?.fcMetrics?.by_origin) return;              // มีของสดแล้ว ไม่ต้องใช้ตัวสำรอง
  if (_bundled === undefined) {                           // ยิงเน็ตครั้งเดียวต่อการเปิดหน้าเว็บ แต่ "ยัดค่า" ได้ทุกครั้งที่เรียก
    _bundled = null;
    try {
      const r = await fetch('/data/metrics.json', { cache: 'no-cache' });
      if (r.ok) {
        const ct = r.headers.get('content-type') || '';
        // ⚠️ wrangler ตั้ง not_found_handling = single-page-application ไว้
        // ไฟล์ที่ไม่มีจริงจะได้ index.html กลับมาพร้อมสถานะ 200 — เช็คแค่ r.ok ไม่พอ ต้องดูชนิดด้วย
        if (ct.includes('json')) { const m = await r.json(); if (m && m.by_origin) _bundled = m; }
      }
    } catch (e) { /* ไม่มีไฟล์ก็ปล่อยว่างตามเดิม */ }
  }
  if (!_bundled) return;
  KP.data = KP.data || {};
  KP.data.fcMetrics = _bundled;
  KP.data.fcMetricsTs = null;
  KP.data.fcMetricsBundled = _bundled._bundled || { ts: '', src: 'public/data/metrics.json' };
}

function viewKpi(el) {
  el.innerHTML = `
  <div class="page-head"><div><h2>KPI ทีม Demand Planning 📊</h2>
    <p class="muted">ตัวเลขที่ใช้วัดว่าทีมทำงานได้ดีแค่ไหน — ทุกตัวคำนวณจากสูตรชุดเดียวกับหน้ารายการ SKU</p></div>${coSeg()}</div>
  <div id="kpBody"><div class="card"><p class="muted">กำลังโหลด…</p></div></div>`;
  bindCoSeg(el, () => viewKpi(el));
  renderKpi(el);
}

async function renderKpi(el) {
  const body = $('#kpBody', el);
  try { await loadKpi(); } catch (e) { body.innerHTML = `<div class="card"><p class="bad">โหลดไม่สำเร็จ: ${esc(e.message)}</p></div>`; return; }
  const co = S.f.co, now = kpiNow(co);
  const d = KP.data;
  const snaps = (d.snapshots || []).filter(s => co === 'ALL' || s.company === co);
  const today = new Date().toISOString().slice(0, 10);
  const surv = (d.surveys || []).filter(s => co === 'ALL' || s.company === co);
  const so = (d.stockouts || []).filter(s => co === 'ALL' || s.company === co);
  const soOpen = so.filter(s => s.status === 'open');
  const d30 = new Date(Date.now() - 30 * 86400000).toISOString();
  const so30 = so.filter(s => (s.created_at || '') >= d30);
  const surv90 = surv.filter(s => (s.created_at || '') >= new Date(Date.now() - 90 * 86400000).toISOString());
  const avgScore = surv90.length ? surv90.reduce((a, s) => a + (+s.score || 0), 0) / surv90.length : null;
  const fva = fvaRows(d.fcMetrics);

  const card = (icon, label, value, sub, cls = '') => `<div class="kpi-card ${cls}">
    <div class="l">${icon} ${esc(label)}</div><div class="v">${value}</div><div class="s muted">${sub}</div></div>`;

  body.innerHTML = `
  <div class="kpi-grid">
    ${card('📦', 'ของขาดตอนนี้', `${fmt(now.outNow)} <small class="muted">SKU</small>`,
      `จากของที่มีการใช้ ${fmt(now.moving)} ตัว · fill rate ${now.fillPct === null ? '–' : now.fillPct + '%'}`, now.outNow ? 'bad' : '')}
    ${card('🔴', 'วิกฤต (ของจะหมดก่อนของใหม่มา)', `${fmt(now.red)} <small class="muted">SKU</small>`, 'ของที่ต้องสั่งวันนี้', now.red ? 'warn' : '')}
    ${card('💰', 'เงินจมในสต็อก', fmtBaht(now.stockValue),
      now.dosDays === null ? 'ยังคำนวณไม่ได้' : `พอใช้อีก ~${fmt(now.dosDays)} วัน · ใช้เดือนละ ${fmtBaht(now.useValue)}`)}
    ${card('⏳', 'ของหมดอายุแล้ว (มูลค่า)', fmtBaht(now.expiredValue),
      `ใกล้หมดอายุ ≤90 วันอีก ${fmtBaht(now.soonValue)}`, now.expiredValue > 0 ? 'bad' : '')}
    ${card('🚨', 'ของขาดจนทำงานไม่ได้ (30 วัน)', `${fmt(so30.length)} <small class="muted">ครั้ง</small>`,
      soOpen.length ? `ยังค้างอยู่ ${fmt(soOpen.length)} เรื่อง` : 'ไม่มีเรื่องค้าง', soOpen.length ? 'bad' : '')}
    ${card('😊', 'ความพึงพอใจหน้างาน (90 วัน)', avgScore === null ? '–' : `${fmt(avgScore, 1)}<small class="muted">/10</small>`,
      surv90.length ? `จาก ${fmt(surv90.length)} คำตอบ` : 'ยังไม่มีใครตอบ — ส่งลิงก์หน้า “เสียงจากหน้างาน” ให้ทีม')}
  </div>

  <div class="card" style="margin-top:14px">
    <div class="card-head"><h3>🎯 โมเดลของเราดีกว่าการเดามั่วแค่ไหน <span class="muted">(Forecast Value Added)</span></h3>
      <span class="spacer"></span>
      ${d.fcMetricsTs ? `<span class="muted small">ข้อมูล ณ ${fmtDate(d.fcMetricsTs)}</span>` : ''}
      <label class="btn btn-sm planner-only">📄 วางไฟล์ metrics.json<input type="file" id="kpMetrics" accept=".json" class="hidden"></label></div>
    ${fva ? `<p class="muted">คำถามเดียวที่ KPI ตัวนี้ตอบ: <b>“กระบวนการพยากรณ์ของเรา เพิ่มค่าจากการเดาง่ายๆ ได้จริงไหม”</b>
      ถ้าโมเดลชนะ “เดือนหน้า = เดือนนี้” ไม่ขาด แปลว่ายังไม่คุ้มกับความซับซ้อนที่เพิ่มมา</p>
    <div class="tbl-wrap"><table><thead><tr><th>วิธีพยากรณ์</th><th class="num">ความแม่น</th><th class="num">ดีกว่าเดามั่ว</th><th class="num">เอนขึ้น/ลง</th><th></th></tr></thead><tbody>
      ${(() => { const base = fva.find(x => x.key === 'naive'); return fva.map(x => {
        const gap = base && x.acc != null && base.acc != null ? (x.acc - base.acc) * 100 : null;
        return `<tr class="${x.key === 'p50' ? 'row-hi' : ''}">
        <td>${x.key === 'p50' ? '<b>' + esc(x.label) + '</b>' : esc(x.label)}</td>
        <td class="num">${x.acc == null ? '–' : fmt(x.acc * 100, 1) + '%'}</td>
        <td class="num ${gap > 0 ? 'good' : gap < 0 ? 'bad' : ''}">${gap === null ? '–' : (gap >= 0 ? '+' : '') + fmt(gap, 1) + ' จุด'}</td>
        <td class="num ${Math.abs(x.bias || 0) > 0.1 ? 'bad' : ''}">${x.bias == null ? '–' : (x.bias >= 0 ? '+' : '') + fmt(x.bias * 100, 1) + '%'}</td>
        <td class="muted small">${esc(x.note || '')}</td></tr>`; }).join(''); })()}
    </tbody></table></div>
    <p class="small muted" style="margin-top:8px">“เอนขึ้น/ลง” (bias) สำคัญกว่าความแม่นในทางปฏิบัติ — ถ้าเอนไปทางเดียวทุกเดือน แปลว่าสั่งเกินหรือสั่งขาดอย่างเป็นระบบ แก้ได้ด้วยการปรับค่าเผื่อ ไม่ต้องแก้โมเดล</p>`
    : `<p class="muted">ยังไม่มีผล backtest ในระบบ — รันโมเดลที่โฟลเดอร์ <code>ml</code> แล้วลากไฟล์ <code>metrics.json</code> มาวางที่ปุ่มด้านบน
       <br>ตัวเลขชุดนี้บอกได้ว่า “ลงทุนทำโมเดลแล้วคุ้มไหม” ซึ่งเป็นคำถามแรกที่ผู้บริหารจะถาม</p>`}
  </div>

  <div class="card" style="margin-top:14px">
    <div class="card-head"><h3>แนวโน้ม <span class="muted">${fmt(snaps.length)} วันที่เก็บไว้</span></h3><span class="spacer"></span>
      <button class="btn btn-sm planner-only" id="kpSnap">📌 บันทึกค่าวันนี้</button></div>
    ${snaps.length >= 2
      ? '<div class="chart-box" style="height:260px"><canvas id="kpChart"></canvas></div>'
      : `<p class="muted">ต้องมีอย่างน้อย 2 วันถึงจะวาดกราฟได้ — KPI พวกนี้เป็นภาพนิ่ง ระบบจึงต้องเก็บค่าไว้วันละครั้ง
         ${snaps.some(s => s.d === today) ? '(วันนี้เก็บแล้ว)' : '<b>กด “บันทึกค่าวันนี้” เพื่อเริ่มเก็บ</b>'}</p>`}
    <p class="small muted" style="margin-top:8px">เก็บอัตโนมัติวันละครั้งเมื่อคนในทีม planner เปิดหน้านี้ · ถ้าอยากได้ทุกวันแน่ๆ ให้เปิดหน้านี้ตอนเช้าหลังบอทส่งข้อมูลขึ้น dp แล้ว</p>
  </div>

  ${soOpen.length ? `<div class="card" style="margin-top:14px">
    <div class="card-head"><h3>🚨 เรื่องของขาดที่ยังไม่ได้ปิด <span class="muted">${fmt(soOpen.length)} เรื่อง</span></h3></div>
    <div class="tbl-wrap"><table><thead><tr><th>เมื่อไร</th><th>สาขา/หน่วยงาน</th><th>ของอะไร</th><th>ผลกระทบ</th><th>หมายเหตุ</th><th></th></tr></thead><tbody>
      ${soOpen.slice(0, 30).map(s => `<tr><td class="muted">${fmtDate(s.created_at)}</td>
        <td>${esc(s.branch || '–')}${s.unit ? `<div class="muted small">${esc(s.unit)}</div>` : ''}</td>
        <td><b>${esc(s.item_name || s.code || '–')}</b>${s.code ? `<div class="muted small"><code>${esc(s.code)}</code></div>` : ''}</td>
        <td>${esc(s.impact || '–')}</td><td class="muted small">${esc((s.note || '').slice(0, 120))}</td>
        <td><button class="btn btn-sm planner-only kp-close" data-id="${s.id}">ปิดเรื่อง</button></td></tr>`).join('')}
    </tbody></table></div></div>` : ''}

  <p class="small muted" style="margin-top:12px">ที่มาของตัวเลข: ของขาด/วิกฤต/เงินจม มาจาก <code>evaluate()</code> ชุดเดียวกับหน้ารายการ SKU ·
    ของหมดอายุมาจากรายล็อตจริงใน Odoo · ความพึงพอใจและเรื่องของขาดมาจากที่หน้างานกดรายงานเอง ·
    FVA มาจากผล backtest ของโมเดล</p>`;

  $$('.planner-only', body).forEach(x => x.classList.toggle('hidden', !isPlanner()));
  if (snaps.length >= 2) drawKpiChart(snaps);

  const saveSnap = async (silent = false) => {
    if (KP.saving) return;
    KP.saving = true;
    try {
      const cos = co === 'ALL' ? companies() : [co];
      await api('/api/kpi/snapshot', { method: 'POST', body: { d: today, rows: cos.map(x => ({ company: x, metrics: kpiNow(x) })) } });
      await loadKpi(true); if (!silent) toast('บันทึกค่าวันนี้แล้ว'); renderKpi(el);
    } catch (e) { if (!silent) toast('บันทึกไม่สำเร็จ: ' + e.message, 4000); }
    finally { KP.saving = false; }
  };
  $('#kpSnap', body)?.addEventListener('click', () => saveSnap(false));
  // เก็บให้เองวันละครั้ง — ถ้าไม่มีใครกด trend จะไม่มีวันเกิด
  if (isPlanner() && !snaps.some(s => s.d === today)) saveSnap(true);

  $('#kpMetrics', body)?.addEventListener('change', async e => {
    const f = e.target.files?.[0]; if (!f) return;
    try {
      const m = JSON.parse(await f.text());
      await api('/api/import/forecast-metrics', { method: 'POST', body: { metrics: m, company: co === 'ALL' ? 'SLC' : co } });
      await loadKpi(true); toast('อัปเดตผล backtest แล้ว'); renderKpi(el);
    } catch (err) { toast('อ่านไฟล์ไม่ได้: ' + err.message, 5000); }
  });
  $$('.kp-close', body).forEach(b => b.onclick = () => openModal('ปิดเรื่องของขาด',
    `<div class="form"><label style="grid-column:1/-1">แก้ยังไง / ปิดเพราะอะไร<textarea id="kpNote" rows="2" placeholder="เช่น สั่งด่วนแล้ว ของถึง 22 ก.ย."></textarea></label></div>`,
    [{ label: 'ยกเลิก', ghost: true }, { label: 'ปิดเรื่อง', primary: true, run: async () => {
      await api('/api/feedback/stockout/resolve', { method: 'POST', body: { id: +b.dataset.id, status: 'closed', resolved_note: $('#kpNote').value.trim() } });
      await loadKpi(true); toast('ปิดเรื่องแล้ว'); renderKpi(el);
    } }]));
}

function drawKpiChart(snaps) {
  const ctx = $('#kpChart'); if (!ctx || !window.Chart) return;
  if (S.charts.kpi) S.charts.kpi.destroy();
  const byDate = {};
  for (const s of snaps) {
    const t = byDate[s.d] = byDate[s.d] || { out: 0, red: 0, val: 0, exp: 0 };
    t.out += s.outNow || 0; t.red += s.red || 0; t.val += s.stockValue || 0; t.exp += s.expiredValue || 0;
  }
  const labels = Object.keys(byDate).sort();
  S.charts.kpi = new Chart(ctx, {
    data: {
      labels: labels.map(d => fmtDate(d)),
      datasets: [
        { type: 'line', label: 'ของขาด (SKU)', data: labels.map(d => byDate[d].out), borderColor: '#e0475b', backgroundColor: '#e0475b', tension: .3, yAxisID: 'y' },
        { type: 'line', label: 'วิกฤต (SKU)', data: labels.map(d => byDate[d].red), borderColor: '#f07b4f', backgroundColor: '#f07b4f', tension: .3, yAxisID: 'y' },
        { type: 'line', label: 'เงินจมในสต็อก (฿)', data: labels.map(d => byDate[d].val), borderColor: '#0d92b4', backgroundColor: '#0d92b4', tension: .3, yAxisID: 'y1' },
      ],
    },
    options: {
      responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
      plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 } } } },
      scales: {
        y: { position: 'left', beginAtZero: true, title: { display: true, text: 'จำนวน SKU', font: { size: 10 } }, grid: { color: '#e1e0d9' } },
        y1: { position: 'right', beginAtZero: true, title: { display: true, text: 'บาท', font: { size: 10 } }, grid: { display: false }, ticks: { callback: v => (v / 1e6).toFixed(1) + 'M' } },
        x: { grid: { display: false }, ticks: { font: { size: 10 }, maxRotation: 0, autoSkip: true } },
      },
    },
  });
}

/* ==========================================================================
   🧠 ความแม่นของ AI + การกระจายตัว (bell curve)  — 19 ก.ย. 2569
   --------------------------------------------------------------------------
   เจ้าของขอ 2 อย่างมารวมกัน: (1) หัวหน้าชอบพูดเรื่อง bell curve อยากให้โชว์
   (2) อยากได้แท็บโชว์ผล backtest ของโมเดลแบบที่คนไม่ใช่สายสถิติอ่านรู้เรื่อง
   ทุกกราฟต้องมีบรรทัด "อ่านยังไง" กำกับ — ห้ามปล่อยกราฟลอยๆ ให้คนเดาเอง
   ========================================================================== */
const ST = { sku: null, q: '' };
const normPdf = (x, mu, sd) => sd > 0 ? Math.exp(-((x - mu) ** 2) / (2 * sd * sd)) / (sd * Math.sqrt(2 * Math.PI)) : 0;

/* ==========================================================================
   🏆 กระดานคะแนน AI  (4 ต.ค. 2569)
   --------------------------------------------------------------------------
   เจ้าของ: "Accuracy ไม่ถึง 50% พอไหม · ทำ Reinforcement ให้เรียนรู้ไปเรื่อยๆ และให้ score ได้ไหม"
   คำตอบที่เลือก: ไม่ทำ RL (ข้อมูลรายเดือนสั้น · ผลตอบกลับช้าตาม LT · คนตัดสินใจปนอยู่) → ทำ "วงจรให้คะแนน + แชมป์/ผู้ท้าชิง" แทน
   ทุกเดือนที่ปิด: เทียบค่าที่ AI ส่งไว้ล่วงหน้า (fc_history) กับยอดใช้จริง แล้วเทียบกับสูตรเดิม + เดาเท่าเดือนก่อน
   ตรรกะทั้งหมดอยู่ใน score.js (ไม่มี DOM) — ตรงนี้แค่ดึงข้อมูลและวาด
   2 แหล่งแยกกันเสมอ ห้ามรวม: "ของจริงที่ส่งไป" (live — ตัวจริง) กับ "ทดสอบย้อนหลัง" (bt — จำลองย้อนหลังจาก run_all)
   ========================================================================== */
const SC = { src: 'live', show: 'lose', hist: {} };
async function loadFcHist(co, force) {
  if (!force && SC.hist[co]) return SC.hist[co];
  const j = await api(`/api/fc-history?company=${encodeURIComponent(co)}`);
  SC.hist[co] = j; return j;
}
const scPct = v => v === null || v === undefined ? '–' : v < 0 ? '&lt; 0%' : `${fmt(v * 100, 1)}%`;
const scPts = v => v === null || v === undefined ? '–' : `${v >= 0 ? '+' : ''}${fmt(v * 100, 1)} จุด`;
const scBias = v => v === null || v === undefined ? '–' : `${v >= 0 ? '+' : ''}${fmt(v * 100, 0)}%${Math.abs(v) >= 0.05 ? (v > 0 ? ' (ทายสูงไป)' : ' (ทายต่ำไป)') : ''}`;
const scChamp = m => m === 'ai' ? '<span class="chip sc-win">AI</span>' : `<span class="chip sc-lose">${esc(SC_SHORT[m] || m)}</span>`;
function viewScore(el) {
  const coSel = S.f.co === 'ALL' ? (companies()[0] || 'SLC') : S.f.co;
  el.innerHTML = `
  <div class="page-head"><div><h2>กระดานคะแนน AI 🏆</h2>
    <p class="muted">ทุกเดือนที่ปิด ระบบให้คะแนนว่าใครทายยอดใช้ใกล้ของจริงที่สุด — AI · สูตรเดิม (เฉลี่ย 12 เดือน) · เดาเท่าเดือนก่อน · แล้วบอกว่ากลุ่มไหนควรเชื่อใคร</p></div>${coSeg()}</div>
  ${S.f.co === 'ALL' ? `<div class="callout" style="margin-bottom:12px">กระดานคะแนนดูทีละบริษัท — ตอนนี้แสดง <b>${esc(coSel)}</b> (เลือกบริษัทด้านบนเพื่อเปลี่ยน)</div>` : ''}
  <div class="toolbar" style="margin-bottom:12px"><div class="seg" id="scSrc">
    <button data-s="live" class="${SC.src === 'live' ? 'on' : ''}" title="ค่าที่ AI ส่งเข้า dp ก่อนเดือนนั้นเริ่ม เทียบกับยอดใช้จริงหลังปิดเดือน — คะแนนตัวจริง">✅ ของจริงที่ส่งไป</button>
    <button data-s="bt" class="${SC.src === 'bt' ? 'on' : ''}" title="ผลจำลองย้อนหลังจาก run_all.py (ทำเหมือนย้อนเวลากลับไปทาย) — มีข้อมูลทันทีแต่เป็นการจำลอง">🧪 ทดสอบย้อนหลัง</button></div>
    <span class="small muted" style="margin-left:10px">คะแนนรวม/แชมป์ ดู <b>${SC_WINDOW} เดือนล่าสุด</b> · ผู้ท้าชิงต้องชนะ AI ≥ ${fmt(SC_MARGIN * 100)} จุด (รายกลุ่ม) / ≥ ${fmt(SC_SKU_MARGIN * 100)} จุด (รายตัว)</span></div>
  <div id="scBody"><div class="card"><p class="muted">กำลังโหลด…</p></div></div>`;
  bindCoSeg(el, () => viewScore(el));
  $$('#scSrc button', el).forEach(b => b.onclick = () => { SC.src = b.dataset.s; viewScore(el); });
  renderScore(el, coSel).catch(e => { $('#scBody', el).innerHTML = `<div class="callout warn">โหลดกระดานคะแนนไม่สำเร็จ: ${esc(e.message)}</div>`; });
}
async function renderScore(el, co) {
  const body = $('#scBody', el);
  const items = S.items.filter(it => (it.company || 'SLC') === co);
  const months = monthsOf(co);
  const abcByCode = {}; for (const it of items) if (it.fc_abc && !abcByCode[it.code]) abcByCode[it.code] = it.fc_abc;
  const byKey = new Map(items.map(it => [`${it.whs}|${it.code}`, it]));
  let rows = [], pending = {}, histMeta = [], srcNote = '';
  if (SC.src === 'live') {
    const h = await loadFcHist(co, true);
    histMeta = h.months || [];
    const r = liveRows((h.rows || []).map(([month, code, fc, abc]) => ({ month, code, fc, abc })), items, months);
    rows = r.rows; pending = r.pending;
    srcNote = `ค่าพยากรณ์ที่เก็บไว้: ${histMeta.length ? histMeta.map(m => `${fmtYM(m.month)} (${fmt(m.n)} SKU · ส่ง ${fmtDate(String(m.pushed_at || '').slice(0, 10))})`).join(' · ') : 'ยังไม่มี'} · ยอดใช้จริงถึง ${months.length ? fmtYM(months[months.length - 1]) : '–'}`;
  } else {
    const bt = await loadBtCo(co);
    rows = btRows(bt?.data, abcByCode);
    srcNote = bt?.data ? `ผลทดสอบย้อนหลังของ ${esc(co)} · ${bt.data.months.length} เดือน (${fmtYM(bt.data.months[0])}–${fmtYM(bt.data.months[bt.data.months.length - 1])}) · ${fmt(bt.data.skus.length)} SKU · จาก run_all.py รอบล่าสุด` : '';
  }
  if (!SC.hist[co] && SC.src === 'live') return;
  if (!rows.length) {
    const pend = Object.entries(pending);
    body.innerHTML = `<div class="card">${SC.src === 'live'
      ? `<h3>ยังไม่มีเดือนที่ให้คะแนนได้</h3>
        <p>กระดานแบบ “ของจริง” ต้องมี 2 อย่าง: ① ค่าพยากรณ์ที่ AI <b>ส่งไว้ก่อน</b>เดือนนั้นเริ่ม (<code>push_to_dp.py</code> — ระบบเก็บสำเนาให้เองตั้งแต่ 4 ต.ค. 2569) ② เดือนนั้น<b>ปิดแล้ว</b> และบอทส่งยอดใช้จริงเข้ามา</p>
        ${pend.length ? `<p>รอให้คะแนน: ${pend.map(([m, n]) => `<b>${fmtYM(m)}</b> (${fmt(n)} SKU)`).join(' · ')} — คะแนนจะขึ้นเองเมื่อเดือนนั้นปิดและบอทส่งยอดใช้เข้ามา (ประมาณวันที่ 2 ของเดือนถัดไป)</p>`
          : '<p>ยังไม่มีค่าพยากรณ์ที่เก็บไว้เลย — รอบต่อไปที่รัน <code>push_to_dp.py</code> ระบบจะเริ่มเก็บ</p>'}
        <p class="small muted">ระหว่างรอ ดูแท็บ <b>🧪 ทดสอบย้อนหลัง</b> ได้เลย — คิดแบบเดียวกันจากผลจำลองของ run_all.py</p>`
      : `<p class="muted">ยังไม่มีผลทดสอบย้อนหลังของ ${esc(co)} — รัน <code>python run_all.py</code> ของบริษัทนี้ในโฟลเดอร์ ml (ดูคู่มือ 🗓)</p>`}</div>${scHowto()}`;
    return;
  }
  const sc = buildScore(rows);
  const T = sc.total;
  const cost = k => +(byKey.get(k)?.cost) || 0;
  const name = k => byKey.get(k)?.name || k.split('|')[1];
  const lose = sc.bySku.filter(x => x.champ !== 'ai');
  const skuList = (SC.show === 'lose' ? lose : sc.bySku.filter(x => x.y > 0))
    .map(x => ({ ...x, gain: (x.err.ai - x.err[x.champ === 'ai' ? (x.best || 'ai') : x.champ]) * cost(x.k) }))
    .sort((a, b) => SC.show === 'lose' ? b.gain - a.gain : (b.y * cost(b.k)) - (a.y * cost(a.k))).slice(0, 300);
  const pend = Object.entries(pending);
  body.innerHTML = `
  <div class="kpis">
    <div class="kpi" title="ความแม่น = 1 − Σ|จริง − ทาย| ÷ Σจริง ของทุก SKU รวมกัน (${sc.recent.map(fmtYM).join(', ')})"><div class="n">${scPct(T.acc.ai)} <small class="muted">เกรด ${T.grade.g}</small></div><div class="l">🤖 ความแม่นของ AI · ${esc(T.grade.why)}</div></div>
    <div class="kpi"><div class="n">${scPct(T.acc.old)}</div><div class="l">📐 สูตรเดิม (เฉลี่ย 12 เดือน)</div></div>
    <div class="kpi"><div class="n">${scPct(T.acc.naive)}</div><div class="l">🎲 เดาเท่าเดือนก่อน</div></div>
    <div class="kpi" title="FVA (Forecast Value Added) = ความแม่น AI − ความแม่นสูตรเดิม · บวก = AI เพิ่มค่าจริง"><div class="n">${scPts(T.fva)}</div><div class="l">➕ AI ดีกว่าสูตรเดิม (FVA) · Bias ของ AI ${scBias(T.bias.ai)}</div></div>
    <div class="kpi" title="รายตัว: วิธีอื่นแม่นกว่า AI ≥ ${fmt(SC_SKU_MARGIN * 100)} จุด · ใช้จริงรวม ≥ ${SC_SKU_MIN_Y} หน่วย · ชนะรายเดือนมากกว่า AI · มีข้อมูล ≥ 3 เดือน"><div class="n">${fmt(lose.length)} <small class="muted">/ ${fmt(sc.bySku.filter(x => x.enough).length)} SKU</small></div><div class="l">⚠ SKU ที่วิธีอื่นชนะ AI ขาด — ควรพิจารณาใช้วิธีนั้น</div></div>
  </div>
  <p class="small muted" style="margin:6px 0 12px">${srcNote}${pend.length ? ` · รอให้คะแนน: ${pend.map(([m, n]) => `${fmtYM(m)} (${fmt(n)} SKU)`).join(', ')}` : ''}</p>

  <div class="grid grid-2">
    <div class="card"><h3>📈 คะแนนรายเดือน</h3>
      <div class="chart-box" style="height:230px"><canvas id="scChart"></canvas></div>
      <div class="tbl-wrap" style="margin-top:8px"><table><thead><tr><th>เดือน</th><th class="num">SKU</th><th class="num">AI</th><th class="num">สูตรเดิม</th><th class="num">เดาเท่าเดือนก่อน</th><th class="num">FVA</th><th class="num">Bias AI</th><th>ผู้ชนะ</th></tr></thead><tbody>
      ${sc.byMonth.map(m => `<tr${sc.recent.includes(m.month) ? '' : ' class="muted"'}><td>${fmtYM(m.month)}</td><td class="num">${fmt(m.n)}</td><td class="num"><b>${scPct(m.acc.ai)}</b></td><td class="num">${scPct(m.acc.old)}</td><td class="num">${scPct(m.acc.naive)}</td><td class="num">${scPts(m.fva)}</td><td class="num">${scBias(m.bias.ai)}</td><td>${scChamp(m.best)}</td></tr>`).join('')}
      </tbody></table></div></div>
    <div class="card"><h3>🥇 แชมป์ตามชั้น ABC <span class="small muted">${SC_WINDOW} เดือนล่าสุด</span></h3>
      <div class="tbl-wrap"><table><thead><tr><th>ชั้น</th><th class="num">SKU</th><th class="num">AI</th><th class="num">สูตรเดิม</th><th class="num">เดาเท่าเดือนก่อน</th><th>เกรด AI</th><th>แชมป์</th></tr></thead><tbody>
      ${sc.byAbc.map(a => `<tr title="${esc(a.grade.why)}"><td><b>${esc(a.abc)}</b></td><td class="num">${fmt(new Set(rows.filter(r => r.abc === a.abc && sc.recent.includes(r.month)).map(r => r.k)).size)}</td><td class="num"><b>${scPct(a.acc.ai)}</b></td><td class="num">${scPct(a.acc.old)}</td><td class="num">${scPct(a.acc.naive)}</td><td><span class="chip sc-grade">${a.grade.g}</span></td><td>${scChamp(a.champ)}</td></tr>`).join('')}
      </tbody></table></div>
      <p class="small muted" style="margin-top:8px">ชั้น ABC มาจากโมเดล (มูลค่าการใช้: A = มูลค่าสูงสุด) · “–” = ไม่มีชั้นในข้อมูล · ชั้น A ควรได้เกรด A/B · ชั้น C ของใช้น้อย ความแม่นต่ำเป็นเรื่องปกติ ให้ดูว่า<b>ชนะสูตรเดิมไหม</b>มากกว่าตัวเลข %</p></div>
  </div>

  <div class="card" style="margin-top:14px"><div class="card-head"><h3>🔎 รายสินค้า</h3><span class="spacer"></span>
    <div class="seg" id="scShow"><button data-v="lose" class="${SC.show === 'lose' ? 'on' : ''}">วิธีอื่นชนะ AI (${fmt(lose.length)})</button><button data-v="all" class="${SC.show === 'all' ? 'on' : ''}">ทั้งหมดที่มีการใช้</button></div></div>
    <p class="small muted" style="margin:0 0 8px">${SC.show === 'lose' ? 'เรียงตามมูลค่าความคลาดเคลื่อนที่ลดได้ถ้าใช้วิธีที่ชนะ (หน่วยที่ทายพลาดน้อยลง × ต้นทุน/หน่วย)' : 'เรียงตามมูลค่าการใช้'} · กดแถวเพื่อเปิดหน้า SKU · แสดงสูงสุด 300 แถว</p>
    <div class="tbl-wrap" style="max-height:520px"><table><thead><tr><th>SKU</th><th>ชื่อ</th><th>ABC</th><th class="num">เดือน</th><th class="num">ใช้จริงรวม</th><th class="num">AI</th><th class="num">สูตรเดิม</th><th class="num">เดาเท่าเดือนก่อน</th><th class="num">ชนะรายเดือน (AI/เดิม/เดา)</th><th>แนะนำ</th></tr></thead><tbody>
    ${skuList.map(x => `<tr class="row" data-key="${esc(`${co}|${x.k}`)}"><td>${esc(x.code)}</td><td>${esc(String(name(x.k)).slice(0, 60))}</td><td>${esc(x.abc)}</td><td class="num">${x.months}</td><td class="num">${fmt(x.y, 1)}</td><td class="num"><b>${scPct(x.acc.ai)}</b></td><td class="num">${scPct(x.acc.old)}</td><td class="num">${scPct(x.acc.naive)}</td><td class="num">${x.wins.ai}/${x.wins.old}/${x.wins.naive}</td><td>${x.enough ? scChamp(x.champ) : '<span class="small muted">ข้อมูลน้อย</span>'}</td></tr>`).join('') || '<tr><td colspan="10" class="muted">ไม่มี SKU ที่วิธีอื่นชนะ AI ขาด 🎉</td></tr>'}
    </tbody></table></div></div>
  ${scHowto()}`;
  $$('#scShow button', body).forEach(b => b.onclick = () => { SC.show = b.dataset.v; renderScore(el, co); });
  $$('tr.row[data-key]', body).forEach(tr => tr.onclick = () => openDrawer(tr.dataset.key));
  const ctx = $('#scChart', body);
  if (ctx && window.Chart) {
    killChart('sc');
    const C = { ai: '#2eaeca', old: '#f07b4f', naive: '#898781' };
    S.charts.sc = new Chart(ctx, { type: 'line', data: { labels: sc.byMonth.map(m => fmtYM(m.month)),
      datasets: SC_MODELS.map(m => ({ label: SC_SHORT[m], data: sc.byMonth.map(x => x.acc[m] === null ? null : Math.round(x.acc[m] * 1000) / 10), borderColor: C[m], backgroundColor: C[m], borderWidth: m === 'ai' ? 3 : 2, pointRadius: 3, borderDash: m === 'naive' ? [5, 4] : undefined, tension: .2 })) },
      options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `${c.dataset.label}: ${c.parsed.y}%` } } },
        scales: { x: { grid: { display: false }, ticks: { color: '#898781', font: { size: 11 } } }, y: { grid: { color: '#e1e0d9' }, border: { display: false }, ticks: { color: '#898781', callback: v => v + '%' } } } } });
  }
}
/** กล่อง "ให้คะแนนยังไง" — สอนทีมอ่าน/ให้คะแนนเอง (เนื้อเดียวกับคู่มือ #gscore) */
function scHowto() {
  return `<div class="card howto-card" style="margin-top:14px"><h3>📘 ให้คะแนนยังไง (อ่านก่อนใช้)</h3>
  <p><b>1) คะแนน = ความแม่น</b> = 1 − (ผลรวม |ของจริง − ที่ทาย|) ÷ (ผลรวมของจริง) · ตัวอย่าง: 3 SKU ใช้จริง 10, 20, 70 (รวม 100) AI ทาย 12, 15, 75 → พลาด 2 + 5 + 5 = 12 → ความแม่น = 1 − 12/100 = <b>88%</b> · สูตรเดิมทาย 8, 30, 50 → พลาด 2 + 10 + 20 = 32 → <b>68%</b> · AI ชนะ <b>+20 จุด</b> (= FVA)</p>
  <p><b>2) ถ่วงด้วยปริมาณ</b> — ของที่ใช้เยอะมีผลต่อคะแนนมาก ของที่ใช้ปีละ 2–3 ชิ้น ทายพลาด 1 ชิ้นก็หายไป 30–50% ได้ จึง<b>อย่าตัดสิน AI จาก SKU เดียว</b> · ติดลบได้ (พลาดรวมมากกว่ายอดใช้จริง)</p>
  <p><b>3) เกรดของ AI</b>: <span class="chip sc-grade">A</span> ≥ 75% ใช้ได้เลย · <span class="chip sc-grade">B</span> 60–75% ใช้ได้ มีของเผื่อตามระบบ · <span class="chip sc-grade">C</span> 40–60% ของใช้ไม่สม่ำเสมอ ดู min–max ประกอบ · <span class="chip sc-grade">D</span> &lt; 40% หรือ<b>แพ้สูตรเดิมเกิน 2 จุด</b></p>
  <p><b>4) Bias</b> = (ผลรวมที่ทาย − ผลรวมของจริง) ÷ ผลรวมของจริง · บวก = ทายสูงไป → ของจะเกิน/เงินจม · ลบ = ทายต่ำไป → ของจะขาด · ดีคือใกล้ 0 (ไม่เกิน ±5%)</p>
  <p><b>5) แชมป์ / ผู้ท้าชิง</b>: ดู ${SC_WINDOW} เดือนล่าสุด ตัวที่ใช้อยู่คือ AI · วิธีอื่นจะ “ขึ้นเป็นแชมป์” ได้ต้อง<b>แม่นกว่า AI อย่างน้อย ${fmt(SC_MARGIN * 100)} จุด</b> (กันการสลับไปมาเพราะฟลุก) · <b>รายตัวเข้มกว่า</b>: ต้องชนะ ≥ ${fmt(SC_SKU_MARGIN * 100)} จุด + ใช้จริงรวม ≥ ${SC_SKU_MIN_Y} หน่วย + ชนะรายเดือนมากกว่า AI + ข้อมูล ≥ 3 เดือน (ของใช้น้อย คลาด 1–2 ชิ้นความแม่นแกว่งได้ 30–50%) · คอลัมน์ “ชนะรายเดือน” นับว่าแต่ละเดือนใครพลาดน้อยที่สุด</p>
  <p><b>6) ของจริง vs ทดสอบย้อนหลัง</b>: <b>✅ ของจริงที่ส่งไป</b> = ค่าที่ AI ส่งเข้า dp ก่อนเดือนเริ่ม เทียบกับยอดใช้หลังปิดเดือน (คะแนนตัวจริง เริ่มเก็บ 4 ต.ค. 2569 — คะแนนแรกขึ้นหลังปิดเดือนที่ส่งไว้) · <b>🧪 ทดสอบย้อนหลัง</b> = จำลองย้อนเวลาจาก run_all.py (มีทันที แต่เป็นการจำลอง) · สองแหล่งไม่รวมกัน</p>
  <p><b>7) ทำอะไรกับผล</b>: กลุ่ม/SKU ที่แชมป์เป็น <span class="chip sc-lose">สูตรเดิม</span> → ใช้ตัวเลขสูตรเดิม (AVG ในหน้า SKU) เป็นหลัก อย่าเปิดใช้ค่า AI กับตัวนั้น · <b>เกรด D ติดกัน 2 เดือน</b> ให้จดใน 💡 บันทึกสิ่งที่พบ แล้วแจ้งทีมปรับโมเดล · <b>Bias เกิน ±10%</b> ติดกัน = โมเดลเอียง ควรปรับ · กระดานนี้<b>แค่แนะนำ</b> ไม่เปลี่ยนตัวเลข ROP/แนะนำสั่งให้เอง</p>
  <p class="small muted">ประจำเดือน (ประมาณวันที่ 2–5): บอทปิดเดือน → รัน run_all + push_to_dp ของเดือนใหม่ → เปิดหน้านี้ แท็บ ✅ ดูคะแนนของเดือนที่เพิ่งปิด → จดเกรด/FVA ลง KPI ทีม</p></div>`;
}

function viewStats(el) {
  el.innerHTML = `
  <div class="page-head"><div><h2>ความแม่นของ AI &amp; การกระจายตัว 🧠</h2>
    <p class="muted">โมเดลแม่นแค่ไหนเมื่อเทียบกับวิธีอื่น และของในคลังกระจายตัวยังไง — ทุกกราฟมีวิธีอ่านกำกับไว้</p></div>${coSeg()}</div>
  <div id="stBody"><div class="card"><p class="muted">กำลังโหลด…</p></div></div>`;
  bindCoSeg(el, () => viewStats(el));
  renderStats(el);
}

async function renderStats(el) {
  const body = $('#stBody', el);
  await fillBundledMetrics();                 // ← ต้องมาก่อนเสมอ ไม่ผูกกับ /api/kpi (ดูคอมเมนต์ที่ loadKpi)
  let kpiErr = null;
  try { await loadKpi(); } catch (e) { kpiErr = e.message; }
  await fillBundledMetrics();                 // เรียกซ้ำเผื่อ loadKpi คืน KP.data ใหม่ที่ยังไม่มี fcMetrics
  const co = S.f.co;
  const rows = S.rows.filter(x => (co === 'ALL' || (x.it.company || 'SLC') === co) && x.it.active !== 'INACTIVE');
  const moving = rows.filter(x => (x.r.avg || 0) > 0);
  if (!ST.sku || !moving.some(x => selKey(x.it) === ST.sku)) {
    const best = [...moving].sort((a, b) => ((b.r.avg || 0) * (+b.it.cost || 0)) - ((a.r.avg || 0) * (+a.it.cost || 0)))[0];
    ST.sku = best ? selKey(best.it) : null;
  }
  const pick = moving.find(x => selKey(x.it) === ST.sku);
  const bo = KP.data?.fcMetrics?.by_origin || null;

  body.innerHTML = `
  ${kpiErr ? `<div class="callout warn" style="margin-bottom:12px"><b>ดึงข้อมูลฝั่งเซิร์ฟเวอร์ไม่สำเร็จ</b> — ${esc(kpiErr)}<br>
    <span class="small">กราฟทุกอันในหน้านี้ยังถูกต้อง เพราะคำนวณจากข้อมูล SKU ที่โหลดมาแล้ว ·
    ส่วนที่หายไปคือผล backtest รอบล่าสุดที่เก็บในฐานข้อมูล (ถ้ามีไฟล์ฝังมากับเว็บ ระบบจะใช้ตัวนั้นแทนให้)</span></div>` : ''}
  <div class="callout" style="margin-bottom:14px">
    <b>หน้านี้ตอบ 3 คำถาม</b> — ① AI ทายแม่นแค่ไหนเทียบกับวิธีที่ง่ายที่สุด ② ทำไมเราต้องเก็บของเผื่อ (ของเผื่อเท่าไรถึงพอ)
    ③ ของในคลังกระจุกอยู่ที่ไหน · <b>ทุกบล็อกมีกล่องเทา “อ่านยังไง” อยู่ด้านล่าง</b>
  </div>

  <div class="card">
    <div class="card-head"><h3>① AI ทายแม่นแค่ไหน — ทดสอบย้อนหลัง 7 เดือน</h3><span class="spacer"></span>
      <div class="seg" id="btTabs">
        <button data-t="acc" class="${BT.tab === 'acc' ? 'on' : ''}">ความแม่น %</button>
        <button data-t="month" class="${BT.tab === 'month' ? 'on' : ''}">ของจริง vs ที่ทาย</button>
        <button data-t="sku" class="${BT.tab === 'sku' ? 'on' : ''}">รายสินค้า</button>
      </div></div>
    <div id="btBody">${bo ? '' : `<p class="muted">ยังไม่มีผล backtest — รัน <code>python run_all.py</code> ในโฟลเดอร์ <code>ml</code> แล้วนำไฟล์ <code>metrics.json</code> เข้ามาด้วยปุ่มด้านล่าง</p>`}</div>
    ${btSource()}
  </div>

  <div class="card" style="margin-top:14px">
    <div class="card-head"><h3>② ระฆังคว่ำของจริง — ทำไมต้องเก็บของเผื่อ</h3><span class="spacer"></span>
      <select id="stSku" style="max-width:340px">${[...moving]
        .sort((a, b) => ((b.r.avg || 0) * (+b.it.cost || 0)) - ((a.r.avg || 0) * (+a.it.cost || 0))).slice(0, 120)
        .map(x => `<option value="${esc(selKey(x.it))}"${selKey(x.it) === ST.sku ? ' selected' : ''}>${esc((x.it.name || x.it.code).slice(0, 55))}</option>`).join('')}</select></div>
    ${pick ? `<div class="chart-box" style="height:290px"><canvas id="stBell"></canvas></div>
      <div id="stBellFacts" class="facts" style="margin-top:10px"></div>
      <div class="howto" id="stBellHow"></div>`
      : '<p class="muted">ยังไม่มีสินค้าที่มีการใช้ในบริษัทนี้</p>'}
  </div>

  <div class="card" style="margin-top:14px">
    <div class="card-head"><h3>③ แต่ของในคลังทั้งหมด <u>ไม่ใช่</u> ระฆัง — มันเป็นหางยาว</h3></div>
    <div class="grid-2">
      <div><div class="chart-box" style="height:250px"><canvas id="stPareto"></canvas></div>
        <div class="howto mini" id="stParetoMini"></div></div>
      <div><div class="chart-box" style="height:250px"><canvas id="stCover"></canvas></div>
        <div class="covchips" id="stCovLegend"></div>
        <div class="howto mini">อ่านง่ายๆ: <b>แท่งยิ่งซ้าย = ยิ่งใกล้ขาด · แท่งยิ่งขวา = ยิ่งจมเงินนาน</b>
          · <b>กดที่แท่งได้</b> เพื่อดูว่าเป็นสินค้าตัวไหนบ้าง</div></div>
    </div>
    <div class="howto" id="stParetoHow"></div>
  </div>

  <div class="card" style="margin-top:14px">
    <div class="card-head"><h3>④ จุดสั่งซื้อ (ROP) ที่ AI คิดให้ — และผลทดสอบย้อนหลัง</h3></div>
    <p class="muted" style="margin:0 0 12px">ROP = <b>Reorder Point (จุดสั่งซื้อ)</b> — ระดับของที่เหลือแล้วต้องกดสั่งทันที
      · เทียบ 3 วิธีบนข้อมูลจริงของบริษัทนี้ว่า วิธีไหนกันของขาดได้ดีกว่าโดยใช้เงินน้อยกว่า</p>
    <div id="stRopBox"></div>
  </div>

  <p class="small muted" style="margin-top:12px">ที่มา: ผล backtest มาจากโมเดลในโฟลเดอร์ <code>ml</code> ·
    กราฟการกระจายตัวคำนวณสดจากข้อมูลจริงในระบบ ณ ${fmtDate(S.asOf)} · ค่าเผื่อและจุดสั่งซื้อใช้สูตรชุดเดียวกับหน้ารายการ SKU</p>`;

  $('#stSku', body)?.addEventListener('change', e => { ST.sku = e.target.value; renderStats(el); });
  bindBtImport(body, el);
  drawRop(moving, body);
  $$('#btTabs button', body).forEach(b => b.onclick = () => { BT.tab = b.dataset.t; renderBtBlock(el, body, bo); });
  if (bo) renderBtBlock(el, body, bo);
  if (pick) drawBell(pick, body);
  drawPareto(moving, body);
  drawCover(rows, body);
}

// ป้ายที่มาของผล backtest + ปุ่มนำเข้า metrics.json จากหน้านี้ได้เลย (ไม่ต้องย้อนไปหน้า KPI)
function btSource() {
  const d = KP.data || {};
  const live = d.fcMetricsTs;
  const bun = d.fcMetricsBundled;
  const where = live
    ? `ที่มา: ไฟล์ <code>metrics.json</code> ที่นำเข้าระบบเมื่อ <b>${fmtDate(live)}</b>`
    : bun
      ? `ที่มา: <b>ผลรอบ ${esc(bun.ts || '')}</b> ที่ฝังมากับตัวเว็บ (<code>public/data/metrics.json</code>) — ยังไม่มีใครนำเข้าผลรอบใหม่`
      : 'ยังไม่มีผล backtest ในระบบ';
  return `<div class="small muted" style="margin-top:10px;display:flex;gap:10px;align-items:center;flex-wrap:wrap">
    <span>${where}</span><span class="spacer"></span>
    ${isPlanner() ? `<button class="btn btn-sm" id="stImp">⇪ นำเข้า metrics.json รอบใหม่</button><input type="file" id="stImpF" accept=".json,application/json" hidden>` : ''}
  </div>`;
}
function bindBtImport(body, el) {
  const b = $('#stImp', body), f = $('#stImpF', body);
  if (!b || !f) return;
  b.onclick = () => f.click();
  f.onchange = async () => {
    const file = f.files?.[0]; if (!file) return;
    try {
      const m = JSON.parse(await file.text());
      if (!m.overall || !m.by_origin) throw new Error('ไฟล์นี้ไม่มี overall/by_origin — ต้องเป็น metrics.json ที่ออกจาก run_all.py');
      await api('/api/import/forecast-metrics', { method: 'POST', body: { metrics: m, note: 'นำเข้าจากหน้าความแม่นของ AI' } });
      await loadKpi(true); toast('นำเข้าผล backtest แล้ว ✓'); renderStats(el);
    } catch (e) { toast('นำเข้าไม่สำเร็จ: ' + e.message, 5000); }
    f.value = '';
  };
}

/* ==========================================================================
   🎯 ④ จุดสั่งซื้อ (ROP) — ให้ AI คิดให้ แล้วทดสอบย้อนหลังว่ากันของขาดได้จริงไหม
   --------------------------------------------------------------------------
   เจ้าของขอ 19 ก.ย. 2569: "ขอ AI Feature ให้มันทำนาย ROP หน่อย พร้อม backtest ด้วย"
   (หมายเหตุ: ROP = **Reorder Point (จุดสั่งซื้อ)** ไม่ใช่ Return on Purchase —
    คู่มือในแอปเขียนกำกับไว้แล้วที่การ์ด "คำศัพท์")

   ⚠️ ไม่มีสูตรใหม่ในไฟล์นี้แม้แต่บรรทัดเดียว (กฎข้อ 1 ของโปรเจกต์)
   ทั้ง 3 วิธีเรียก evaluate() ตัวเดิมใน calc.js แค่ส่ง config คนละชุด:
     · กฎเดิม    = safetyMethod 'days'  (เผื่อ 30 วันตายตัว)  ← ที่ dp ใช้อยู่ตอนนี้
     · สถิติ     = safetyMethod 'stat'  (z × σ × √LT ที่ระดับบริการ 95%)
     · AI        = useForecast + useForecastSafety (ค่าพยากรณ์ + ตัวคูณ conformal ของโมเดล)

   วิธี backtest (อธิบายให้ครบเพราะมันคือ "ที่มาที่ไป" ของตัวเลขบนหน้าจอ):
     ① ความต้องการระหว่างรอของ (DDLT) = ยอดใช้รวมของเดือนที่ติดกัน k เดือน · k = ปัดจาก LT ÷ 30
     ② ไล่หน้าต่าง k เดือนไปทีละเดือนบนประวัติ 12 เดือน ได้ตัวอย่าง DDLT หลายชุด
     ③ ROP วิธีนั้น "สอบผ่าน" ในหน้าต่างไหน = DDLT ของหน้าต่างนั้น ≤ ROP
     ④ ระดับบริการที่ทำได้จริง = จำนวนหน้าต่างที่ผ่าน ÷ หน้าต่างทั้งหมด
     ⑤ เงินที่ต้องจม = ROP × ต้นทุนต่อหน่วย (ของที่ต้องมีบนชั้นตอนถึงจุดสั่ง)
   ข้อจำกัดที่ต้องบอกผู้ใช้เสมอ: เรามีข้อมูลเป็น **รายเดือน** ไม่ใช่รายวัน
   การแบ่งหน้าต่างจึงหยาบกว่าความจริง — ตัวเลขนี้ใช้ "เทียบวิธีกับวิธี" ได้ แต่ไม่ใช่ค่าพยากรณ์ระดับบริการจริง
   ========================================================================== */
const ROP_METHODS = [
  { k: 'rule', label: 'กฎเดิมของ dp', note: 'เผื่อ 30 วันตายตัว', color: '#8fa4aa',
    cfg: () => ({ safetyMethod: 'days', classPolicy: false, buyPolicy: 'auto', skuChampion: false }) },
  { k: 'stat', label: 'สถิติ (95%)', note: 'z × ส่วนเบี่ยงเบน × √LT', color: '#f2b31c',
    cfg: () => ({ safetyMethod: 'stat', serviceLevel: 0.95, classPolicy: false, buyPolicy: 'auto', skuChampion: false }) },
  { k: 'ai', label: 'AI', note: 'ค่าพยากรณ์ + ตัวคูณ conformal', color: '#0d92b4',
    cfg: () => ({ useForecast: true, useForecastSafety: true, classPolicy: false, buyPolicy: 'auto', skuChampion: false }) },
];
/** ROP ทั้ง 3 วิธีของ SKU เดียว — ทุกตัวมาจาก evaluate() ห้ามคิดเอง */
function ropVariants(x) {
  const base = mergeSettings(S.global, x.it.s);
  const asOf = S.asOf ? new Date(S.asOf) : new Date();
  const out = {};
  for (const m of ROP_METHODS) {
    const r = evaluate(x.it, x.it.u, { ...base, ...m.cfg() }, asOf);
    out[m.k] = { rop: r.rop, safety: r.safety, safetyDays: r.safetyDays, daily: r.daily, lt: r.lt, safetySrc: r.safetySrc };
  }
  return out;
}
/** ทดสอบย้อนหลัง: ROP แต่ละวิธีกันของขาดได้กี่ % ของหน้าต่าง และต้องจมเงินเท่าไร */
function ropBacktest(rows) {
  const per = [], tot = {};
  for (const m of ROP_METHODS) tot[m.k] = { pass: 0, n: 0, money: 0 };
  for (const x of rows) {
    const u = (x.it.u || []).map(v => +v || 0);
    if (u.length < 4) continue;                       // ประวัติสั้นเกินกว่าจะแบ่งหน้าต่างได้
    const v = ropVariants(x);
    const lt = v.rule.lt || 30;
    const k = Math.max(1, Math.min(u.length - 1, Math.round(lt / 30)));
    const win = [];
    for (let i = 0; i + k <= u.length; i++) win.push(u.slice(i, i + k).reduce((a, b) => a + b, 0));
    if (win.length < 3) continue;
    if (win.every(w => w === 0)) continue;            // ของนิ่งสนิท ทดสอบแล้วไม่ได้ความรู้อะไร
    const cost = +x.it.cost || 0;
    const row = { x, k, win, lt, m: {} };
    for (const m of ROP_METHODS) {
      const rop = v[m.k].rop;
      const pass = win.filter(w => w <= rop).length;
      row.m[m.k] = { rop, pass, n: win.length, sl: pass / win.length, money: rop * cost, safetyDays: v[m.k].safetyDays };
      tot[m.k].pass += pass; tot[m.k].n += win.length; tot[m.k].money += rop * cost;
    }
    per.push(row);
  }
  for (const m of ROP_METHODS) tot[m.k].sl = tot[m.k].n ? tot[m.k].pass / tot[m.k].n : null;
  return { per, tot, skus: per.length };
}
function drawRop(rows, body) {
  const box = $('#stRopBox', body); if (!box) return;
  const bt = ropBacktest(rows);
  if (!bt.skus) { box.innerHTML = '<p class="muted">ยังไม่มี SKU ที่มีประวัติยาวพอจะทดสอบ (ต้องมีอย่างน้อย 4 เดือน และมีการใช้จริง)</p>'; return; }
  const best = ROP_METHODS.reduce((a, m) => (bt.tot[m.k].sl > bt.tot[a.k].sl ? m : a), ROP_METHODS[0]);
  const rule = bt.tot.rule, ai = bt.tot.ai;
  const dSl = (ai.sl - rule.sl) * 100, dMoney = ai.money - rule.money;
  // เรียงตาม "ส่วนต่างเงินที่ประหยัดได้โดยไม่เสียระดับบริการ" — ของที่ควรเอาไปคุยก่อน
  const top = [...bt.per].filter(r => r.m.ai.sl >= r.m.rule.sl).sort((a, b) => (b.m.rule.money - b.m.ai.money) - (a.m.rule.money - a.m.ai.money)).slice(0, 25);
  box.innerHTML = `
  <div class="kpi-grid" style="margin-bottom:12px">
    ${ROP_METHODS.map(m => `<div class="kpi-card${m.k === best.k ? ' good' : ''}">
      <div class="l"><span class="dot" style="background:${m.color}"></span> ${esc(m.label)}</div>
      <div class="v">${bt.tot[m.k].sl == null ? '–' : fmt(bt.tot[m.k].sl * 100, 1) + '%'}</div>
      <div class="s muted">กันของขาดได้ · เงินจมที่จุดสั่ง ${fmtBaht(bt.tot[m.k].money)}<br>${esc(m.note)}</div></div>`).join('')}
  </div>
  <div class="chart-box" style="height:250px"><canvas id="stRop"></canvas></div>
  <div class="howto">
    <b>อ่านยังไง:</b> แท่งซ้ายของแต่ละคู่คือ <b>กันของขาดได้กี่ %</b> (ยิ่งสูงยิ่งดี) แท่งขวาคือ <b>เงินที่ต้องจมอยู่ที่จุดสั่งซื้อ</b> (ยิ่งต่ำยิ่งดี)
    · วิธีที่ดีกว่าคือวิธีที่ <b>ได้เปอร์เซ็นต์เท่ากันหรือมากกว่า โดยใช้เงินน้อยกว่า</b> ไม่ใช่วิธีที่เปอร์เซ็นต์สูงสุดเฉยๆ
    (จะให้ 100% ก็แค่สั่งตุนจนล้นคลัง ซึ่งไม่ใช่เก่ง)<br>
    <b>ผลรอบนี้:</b> AI ${dSl >= 0 ? 'กันของขาดได้ดีกว่า' : 'กันของขาดได้แย่กว่า'}กฎเดิม <b>${fmt(Math.abs(dSl), 1)} จุด</b>
    และ${dMoney <= 0 ? 'ใช้เงินน้อยกว่า' : 'ใช้เงินมากกว่า'} <b>${fmtBaht(Math.abs(dMoney))}</b>
    ${dSl >= 0 && dMoney <= 0 ? '— ดีขึ้นทั้งสองทาง' : dSl >= 0 ? '— ซื้อระดับบริการด้วยเงินที่จมเพิ่ม ต้องชั่งน้ำหนักเอง' : '— ยังไม่ควรเปลี่ยน'}<br>
    <b>ที่มาของตัวเลข:</b> ทดสอบกับ <b>${fmt(bt.skus)} SKU</b> ที่มีประวัติยาวพอ · หน้าต่างละ ${fmt(bt.per[0]?.k || 1)}–${fmt(Math.max(...bt.per.map(r => r.k)))} เดือนตาม Lead time ของแต่ละตัว
    · <b>ข้อจำกัด:</b> ข้อมูลที่เรามีเป็นรายเดือน ไม่ใช่รายวัน การแบ่งช่วงจึงหยาบกว่าความจริง —
    ใช้ <b>เทียบวิธีกับวิธี</b> ได้ แต่อย่าเอาเปอร์เซ็นต์นี้ไปอ้างเป็นระดับบริการจริงของคลัง
  </div>
  <div class="card-head" style="margin:14px 0 8px"><h3 style="font-size:14px">25 ตัวที่เปลี่ยนมาใช้ ROP ของ AI แล้วได้ประโยชน์มากที่สุด</h3>
    <span class="spacer"></span><span class="small muted">กันของขาดได้ไม่แย่ลง แต่จมเงินน้อยลง</span></div>
  <div class="tbl-wrap" style="max-height:420px"><table><thead><tr>
    <th>สินค้า</th><th class="num">ใช้/เดือน</th><th class="num">LT</th>
    ${ROP_METHODS.map(m => `<th class="num">ROP ${esc(m.label)}</th>`).join('')}
    <th class="num">กันของขาด (เดิม→AI)</th><th class="num">เงินที่ปลดล็อกได้</th></tr></thead><tbody>
    ${top.map(r => `<tr class="row" data-key="${esc(selKey(r.x.it))}">
      <td><b class="small">${esc(r.x.it.code)}</b><br><span class="small muted">${esc(String(r.x.it.name || '').slice(0, 40))}</span></td>
      <td class="num">${fmt(r.x.r.avg, 1)}</td><td class="num">${fmt(r.lt)}d</td>
      ${ROP_METHODS.map(m => `<td class="num">${fmt(r.m[m.k].rop)}</td>`).join('')}
      <td class="num">${fmt(r.m.rule.sl * 100)}% → <b>${fmt(r.m.ai.sl * 100)}%</b></td>
      <td class="num"><b class="tr-up">${fmtBaht(r.m.rule.money - r.m.ai.money)}</b></td></tr>`).join('') || '<tr><td colspan="8" class="muted">ไม่มีตัวไหนที่ AI ทำได้ดีกว่าโดยไม่เสียระดับบริการ</td></tr>'}
  </tbody></table></div>
  <p class="small muted" style="margin:8px 0 0">คลิกแถวเพื่อเปิดรายละเอียดของ SKU นั้น ·
    <b>ยังไม่มีอะไรถูกเปลี่ยนจากหน้านี้</b> — ตัวเลขที่ระบบใช้จริงยังเป็นกฎเดิม จนกว่าจะเปิดสวิตช์ในหน้าตั้งค่า</p>`;
  $$('#stRopBox tr.row', body).forEach(tr => tr.onclick = () => openDrawer(tr.dataset.key));
  const ctx = $('#stRop', body);
  if (ctx && window.Chart) {
    if (S.charts.rop) S.charts.rop.destroy();
    S.charts.rop = new Chart(ctx, {
      type: 'bar',
      data: { labels: ROP_METHODS.map(m => m.label), datasets: [
        { label: 'กันของขาดได้ (%)', data: ROP_METHODS.map(m => +(bt.tot[m.k].sl * 100).toFixed(1)), backgroundColor: ROP_METHODS.map(m => m.color), borderRadius: 4, yAxisID: 'y' },
        { label: 'เงินจมที่จุดสั่งซื้อ (ล้านบาท)', data: ROP_METHODS.map(m => +(bt.tot[m.k].money / 1e6).toFixed(2)), backgroundColor: 'rgba(123,95,216,.45)', borderRadius: 4, yAxisID: 'y1' },
      ] },
      options: { responsive: true, maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } } },
        scales: { y: { beginAtZero: true, max: 100, title: { display: true, text: 'กันของขาดได้ (%)', font: { size: 10 } }, grid: { color: '#e1e0d9' } },
          y1: { beginAtZero: true, position: 'right', title: { display: true, text: 'ล้านบาท', font: { size: 10 } }, grid: { display: false } },
          x: { grid: { display: false } } } },
    });
  }
}

/* ==========================================================================
   ① ของจริง vs ที่ทาย — รายเดือน และ รายสินค้า  (19 ก.ย. 2569 รอบดึก)
   --------------------------------------------------------------------------
   เจ้าของถามตรงๆ: "มีที่บอก Actual vs AI ไหม เช่น Actual เดือน 7 คือ 70 ai ได้ 68
   ค่าเฉลี่ยเดิม 60 ไรแบบนี้ ให้เห็นภาพเลย ทำเป็นแบบ by month และ by sku
   โดยให้พิมพ์เลือก sku ได้ด้วย"

   กราฟ "ความแม่น %" เดิมบอกแค่ผลลัพธ์ ไม่ได้บอกว่าเกิดอะไรขึ้น — 74% แปลว่าอะไรก็ไม่รู้
   ตัวเลขดิบอยู่ใน ml/bt_final.pkl มาตลอด แค่ไม่เคยถูกส่งออกมา
   → `ml/export_backtest_detail.py` เขียนเป็น public/data/backtest_detail.json (1,239 SKU × 7 เดือน · 216 KB)
   **ไม่แตะ D1 เลย** — ถ้ายัด 8,673 แถวลงฐานข้อมูลจะชนโควตาอ่านทันที

   ⚠️ ความแม่นในหน้านี้คำนวณสดจากไฟล์ detail ด้วยสูตร WAPE เดียวกับ metrics.json
   ตรวจแล้วได้เลขตรงกันทุกเดือน (71.8 / 73.5 / 80.0 / 88.0 / 83.1 / 81.0 / 74.2)
   **ห้ามคำนวณความแม่นด้วยสูตรอื่นในไฟล์นี้** ไม่งั้นสองแท็บจะขัดกันเองบนจอเดียวกัน
   ========================================================================== */
const BT = { tab: 'acc', data: undefined, sku: null, loading: false, seq: 0 };
// ⚠️ 19 ก.ย. 2569 (รอบดึก): สลับแท็บเร็วๆ แล้วเจอ "Cannot read properties of null (reading 'ownerDocument')"
// สาเหตุ: renderBtBlock เป็น async (รอโหลดไฟล์ผล) · ถ้าผู้ใช้กดแท็บอื่นระหว่างรอ
// โค้ดรอบเก่าจะกลับมาเขียนทับกล่องที่ถูกเปลี่ยนไปแล้ว แล้ว Chart.js ไปจับ canvas ที่หลุดจาก DOM ไปแล้ว
// แก้ 2 ชั้น: (1) ตัวนับ BT.seq ทิ้งผลของรอบที่ล้าสมัย (2) killChart() ทำลายกราฟแบบไม่ให้ error ทะลุออกมา
function killChart(name) {
  try { S.charts[name]?.destroy(); } catch (e) { /* canvas ถูกถอดไปแล้ว ไม่ต้องสนใจ */ }
  delete S.charts[name];
}
/** โหลดไฟล์ผลทดสอบรายสินค้า (ไฟล์นิ่ง ไม่ผ่านฐานข้อมูล) */
async function loadBtDetail() {
  if (BT.data !== undefined && !BT.loading) return BT.data;
  if (BT.loading && BT.p) return BT.p;   // 3 ต.ค. 2569: เรียกซ้อน (การ์ด SKU + คู่มือ) รอผลเดียวกัน แทนการคืน null
  BT.loading = true;
  return (BT.p = loadBtDetail_());
}
async function loadBtDetail_() {
  BT.data = null;
  try {
    const r = await fetch('/data/backtest_detail.json', { cache: 'no-cache' });
    // ⚠️ wrangler ตั้ง single-page-application ไว้ ไฟล์ที่ไม่มีจะคืน index.html พร้อมสถานะ 200
    // เช็คแค่ r.ok ไม่พอ ต้องดู content-type ด้วย (บทเรียนเดียวกับ metrics.json)
    if (r.ok && (r.headers.get('content-type') || '').includes('json')) {
      const j = await r.json();
      if (j && Array.isArray(j.skus) && Array.isArray(j.months)) {
        BT.data = j;
        BT.byCode = {};
        for (const x of j.skus) (BT.byCode[x.c] = BT.byCode[x.c] || []).push(x);
      }
    }
  } catch (e) { /* ไม่มีไฟล์ก็แสดงเฉพาะกราฟความแม่น % ตามเดิม */ }
  finally { BT.loading = false; }
  return BT.data;
}
/* ==========================================================================
   ความแม่น "รายตัว" — คนละเรื่องกับความแม่น % ที่โชว์บนการ์ด  (19 ก.ย. 2569 รอบดึก 3)
   --------------------------------------------------------------------------
   เจ้าของถาม: "โมเดล 78% อยู่ในเกณฑ์ดีไหม"
   คำตอบที่ซื่อสัตย์คือ **78.7% เป็นค่าถ่วงน้ำหนักปริมาณ** และปริมาณกระจุกอยู่ที่ของไม่กี่ตัว
   (SKU 10 ตัวแรกกินปริมาณ 66%) → เลขนั้นสะท้อน "ของขายดี" ไม่ใช่ทั้งระบบ
   ฟังก์ชันนี้จึงคิดความแม่น **ทีละ SKU** แล้วรายงานการกระจายตัว ไม่ใช่ค่าเดียว

   ⚠️ ใช้สูตรเดียวกับ metrics.json เป๊ะ: ความแม่น = 1 − Σ|จริง−ทาย| ÷ Σจริง  (WAPE)
      ต่างกันแค่ "ขอบเขตการรวม" — ตัวบนการ์ดรวมทุก SKU ทีเดียว ตัวนี้รวมทีละ SKU
      **ห้ามเปลี่ยนไปใช้ MAPE หรือเฉลี่ย % รายเดือน** ไม่งั้นสองตัวเลขบนจอเดียวกันจะขัดกันเอง
   ⚠️ SKU ที่ไม่มีการใช้เลยตลอดช่วงทดสอบ **ต้องตัดออกจากการนับ** (หารศูนย์ + ไม่มีความหมาย)
      แต่ยังรายงานจำนวนไว้ เพราะ 258 จาก 1,239 ตัว (21%) เป็นข้อเท็จจริงที่เจ้าของควรเห็น
   ========================================================================== */
function btSkuAcc(s, k, M) {
  let y = 0, e = 0;
  for (let i = 0; i < M; i++) { const yy = s.y[i] ?? 0; y += yy; e += Math.abs(yy - (s[k][i] ?? 0)); }
  return y > 0 ? 1 - e / y : null;
}
/** การกระจายตัวของความแม่นรายตัว + อัตราชนะ naive รายตัว (คิดสดจาก backtest_detail.json) */
function btSkuStats(d) {
  if (!d || !Array.isArray(d.skus) || !d.months?.length) return null;
  const M = d.months.length;
  const A = [];
  let zero = 0, win = 0, tie = 0;
  for (const s of d.skus) {
    const ap = btSkuAcc(s, 'p', M);
    if (ap === null) { zero++; continue; }
    A.push(ap);
    const an = btSkuAcc(s, 'n', M);
    if (an !== null) { if (Math.abs(ap - an) < 1e-9) tie++; else if (ap > an) win++; }
  }
  if (!A.length) return null;
  A.sort((a, b) => a - b);
  const q = p => { const i = (A.length - 1) * p, lo = Math.floor(i), hi = Math.min(lo + 1, A.length - 1); return A[lo] + (A[hi] - A[lo]) * (i - lo); };
  return {
    total: d.skus.length, used: A.length, zero,
    p10: q(0.10), q1: q(0.25), med: q(0.50), q3: q(0.75), p90: q(0.90),
    neg: A.filter(x => x < 0).length,
    win, tie, lose: A.length - win - tie, winPct: win / A.length,
  };
}

const btSum = (arr, i) => arr.reduce((a, x) => a + (x[i] ?? 0), 0);
/** รวมทุก SKU เป็นยอดรายเดือน + ความแม่นแบบ WAPE (สูตรเดียวกับ metrics.json) */
function btMonthly(d) {
  return d.months.map((m, i) => {
    let y = 0, p = 0, n = 0, a = 0, m3 = 0, ep = 0, en = 0, ea = 0;
    for (const s of d.skus) {
      const yy = s.y[i] ?? 0, pp = s.p[i] ?? 0, nn = s.n[i] ?? 0, aa = s.a[i] ?? 0;
      y += yy; p += pp; n += nn; a += aa; m3 += s.m3[i] ?? 0;
      ep += Math.abs(yy - pp); en += Math.abs(yy - nn); ea += Math.abs(yy - aa);
    }
    return { m, y, p, n, a, m3,
      accP: y ? 1 - ep / y : null, accN: y ? 1 - en / y : null, accA: y ? 1 - ea / y : null };
  });
}
/** ตัวเลขของ SKU เดียว */
function btOne(d, entry) {
  return d.months.map((m, i) => ({ m, y: entry.y[i] ?? 0, p: entry.p[i] ?? 0, n: entry.n[i] ?? 0, a: entry.a[i] ?? 0, m3: entry.m3[i] ?? 0 }));
}
/** ชื่อสินค้าจากรายการที่หน้าเว็บมีอยู่แล้ว — ไม่ได้ฝังชื่อไว้ในไฟล์ผล จะได้ไม่มีวันไม่ตรงกับหน้าอื่น */
function btName(code) {
  const it = S.items.find(x => x.code === code) || S.items.find(x => x.inv_id === code);
  return it ? (it.name || code) : '';
}
const btPct = v => v === null || v === undefined ? '–' : fmt(v * 100, 1) + '%';
// ต่างกี่ % จากของจริง (บวก = ทายเกิน · ลบ = ทายขาด) — ของที่เดือนนั้นไม่มีการใช้เลยหารไม่ได้
const btDiff = (y, p) => !y ? null : (p - y) / y;
function btDiffCell(y, p) {
  const d = btDiff(y, p);
  if (d === null) return p ? '<span class="muted" title="เดือนนั้นไม่มีการใช้เลย คิดเป็น % ไม่ได้">ทายไว้ ' + fmt(p) + '</span>' : '<span class="muted">–</span>';
  const cls = Math.abs(d) <= 0.1 ? 'tr-up' : Math.abs(d) <= 0.25 ? '' : 'tr-down';
  return `<span class="${cls}">${d > 0 ? '+' : ''}${fmt(d * 100, 1)}%</span>`;
}

async function renderBtBlock(el, body, bo) {
  const box = $('#btBody', body); if (!box) return;
  const seq = ++BT.seq;                       // รอบนี้คือรอบที่เท่าไร — ใช้ทิ้งผลที่ล้าสมัย
  killChart('btMon'); killChart('btSku');     // เคลียร์กราฟของแท็บก่อนหน้าก่อนเขียนทับกล่อง
  if (BT.tab === 'acc') {
    box.innerHTML = `<div class="chart-box" style="height:280px"><canvas id="stBt"></canvas></div>
      <div class="howto"><b>อ่านยังไง:</b> แต่ละจุดคือ “ถ้าย้อนเวลากลับไปเดือนนั้น แล้วให้แต่ละวิธีทายเดือนถัดไป จะแม่นกี่ %”
        · เส้น <b>สีฟ้าเข้ม = โมเดลของเรา</b> · เส้นประเทา = เดาว่าเดือนหน้าเท่ากับเดือนนี้ (วิธีที่ง่ายที่สุด) ·
        เส้นส้ม = ค่าเฉลี่ย 12 เดือน (สูตรเดิมของระบบ)<br>
        <b>สิ่งที่ต้องดู:</b> เส้นฟ้าควรอยู่เหนือเส้นอื่น <b>ทุกเดือน</b> ไม่ใช่แค่เฉลี่ยแล้วชนะ — ถ้าเดือนไหนหล่นต่ำกว่าเส้นประ
        แปลว่าเดือนนั้นโมเดลไม่ได้ช่วยอะไร ควรไปดูว่าเกิดอะไรขึ้น (ของใหม่เข้า? โปรพิเศษ? ข้อมูลขาด?)<br>
        <b>อยากเห็นตัวเลขจริงๆ ว่าทายไว้เท่าไร ใช้จริงเท่าไร</b> — กดแท็บ “ของจริง vs ที่ทาย” หรือ “รายสินค้า” ข้างบน</div>`;
    if (bo) drawBacktest(bo);
    return;
  }
  box.innerHTML = '<p class="muted">กำลังโหลดผลรายสินค้า…</p>';
  const d = await loadBtDetail();
  if (seq !== BT.seq || !document.body.contains(box)) return;   // ผู้ใช้เปลี่ยนแท็บ/หน้าไปแล้วระหว่างรอ
  if (!d) {
    box.innerHTML = `<div class="callout warn"><b>ยังไม่มีไฟล์ผลรายสินค้า</b> — กราฟความแม่น % ยังดูได้ตามปกติ
      <br><span class="small">สร้างไฟล์นี้ด้วยคำสั่ง <code>python export_backtest_detail.py</code> ในโฟลเดอร์ <code>ml</code>
      แล้ว deploy — มันจะอ่าน <code>bt_final.pkl</code> ที่ <code>run_backtest.py</code> สร้างไว้อยู่แล้ว</span></div>`;
    return;
  }
  if (BT.tab === 'month') return renderBtMonth(box, d);
  return renderBtSku(el, box, d);
}

function renderBtMonth(box, d) {
  // ต้องทำลายกราฟเดิม **ก่อน** เขียนทับ innerHTML เสมอ
  // ไม่งั้น canvas ตัวเก่าหลุดจาก DOM ทั้งที่ Chart.js ยังจับอยู่ → MutationObserver ของมันยิง _resize
  // แล้วพัง "Cannot read properties of null (reading 'ownerDocument')" (เจอจริง 19 ก.ย. 2569 รอบดึก)
  killChart('btMon'); killChart('btSku');
  const rows = btMonthly(d);
  const tot = rows.reduce((a, r) => ({ y: a.y + r.y, p: a.p + r.p, n: a.n + r.n, a: a.a + r.a }), { y: 0, p: 0, n: 0, a: 0 });
  box.innerHTML = `
  <div class="chart-box" style="height:300px"><canvas id="btMon"></canvas></div>
  <div class="tbl-wrap" style="margin-top:12px"><table><thead><tr>
    <th>เดือน</th><th class="num">ของจริงที่ใช้</th><th class="num">AI ทายไว้</th><th class="num">ต่างจากของจริง</th>
    <th class="num">ถ้าเดาว่าเท่าเดือนก่อน</th><th class="num">ถ้าใช้เฉลี่ย 12 เดือน</th><th class="num">ความแม่นของ AI</th>
  </tr></thead><tbody>
    ${rows.map(r => `<tr>
      <td><b>${esc(r.m)}</b></td>
      <td class="num"><b>${fmt(r.y)}</b></td>
      <td class="num">${fmt(r.p)}</td>
      <td class="num">${btDiffCell(r.y, r.p)}</td>
      <td class="num"><span class="muted">${fmt(r.n)}</span> ${btDiffCell(r.y, r.n)}</td>
      <td class="num"><span class="muted">${fmt(r.a)}</span> ${btDiffCell(r.y, r.a)}</td>
      <td class="num"><b>${btPct(r.accP)}</b></td></tr>`).join('')}
    <tr style="border-top:2px solid var(--line)"><td><b>รวม 7 เดือน</b></td>
      <td class="num"><b>${fmt(tot.y)}</b></td><td class="num"><b>${fmt(tot.p)}</b></td>
      <td class="num">${btDiffCell(tot.y, tot.p)}</td>
      <td class="num"><span class="muted">${fmt(tot.n)}</span> ${btDiffCell(tot.y, tot.n)}</td>
      <td class="num"><span class="muted">${fmt(tot.a)}</span> ${btDiffCell(tot.y, tot.a)}</td>
      <td class="num">–</td></tr>
  </tbody></table></div>
  <div class="howto"><b>อ่านยังไง:</b> แท่งสีเทาคือ <b>ของจริงที่ใช้ไปทั้งบริษัท</b>ในเดือนนั้น (หน่วยนับรวมทุก SKU)
    · เส้นฟ้าคือยอดที่ AI ทายไว้ · เส้นส้มคือถ้าใช้สูตรเฉลี่ย 12 เดือนแบบเดิม<br>
    <b>⚠️ ข้อควรระวังที่สำคัญที่สุดของตารางนี้:</b> คอลัมน์ “ต่างจากของจริง” เป็นการเทียบ <b>ยอดรวม</b>
    ซึ่ง<b>ความผิดพลาดหักล้างกันเองได้</b> — ทายตัว A เกิน 100 ทายตัว B ขาด 100 ยอดรวมจะออกมาตรงเป๊ะ
    ทั้งที่ทายผิดทั้งคู่ · คอลัมน์ขวาสุด <b>“ความแม่นของ AI”</b> จึงคิดจากความผิดพลาด<b>รายตัว</b>บวกกันก่อน
    (สูตร WAPE ตัวเดียวกับแท็บ “ความแม่น %”) — <b>ตัวเลขนั้นคือตัวจริง</b> ส่วนยอดรวมมีไว้ดูภาพธุรกิจ<br>
    <b>เอาไปใช้ยังไง:</b> ยอดรวมตรง = วางแผนเงินและกำลังคนทั้งบริษัทได้ · ความแม่นรายตัวสูง = สั่งของรายตัวได้
    ถ้ายอดรวมตรงแต่รายตัวไม่แม่น แปลว่า <b>ซื้อของครบแต่ซื้อผิดตัว</b></div>`;
  const ctx = $('#btMon', box); if (!ctx || !window.Chart) return;
  killChart('btMon');
  S.charts.btMon = new Chart(ctx, {
    data: { labels: rows.map(r => r.m), datasets: [
      { type: 'bar', label: 'ของจริงที่ใช้', data: rows.map(r => r.y), backgroundColor: '#cfe0e6', borderRadius: 4, order: 3 },
      { type: 'line', label: 'AI ทายไว้', data: rows.map(r => r.p), borderColor: '#0d92b4', backgroundColor: '#0d92b4', borderWidth: 3, tension: .25, pointRadius: 4, order: 1 },
      { type: 'line', label: 'เฉลี่ย 12 เดือน (สูตรเดิม)', data: rows.map(r => r.a), borderColor: '#e56a42', borderWidth: 2, tension: .25, pointRadius: 3, order: 2 },
    ] },
    options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
      plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } },
        tooltip: { callbacks: { label: c => `${c.dataset.label}: ${fmt(c.parsed.y)}` } } },
      scales: { y: { beginAtZero: true, title: { display: true, text: 'จำนวนที่ใช้ (รวมทุก SKU)', font: { size: 10 } }, grid: { color: '#e1e0d9' } },
        x: { grid: { display: false } } } },
  });
}

function renderBtSku(el, box, d) {
  // เหมือน renderBtMonth — ฟังก์ชันนี้ถูกเรียกตรงจากช่องค้นหาด้วย (ไม่ผ่าน renderBtBlock) จึงต้องเคลียร์เอง
  killChart('btSku'); killChart('btMon');
  const list = d.skus;
  if (!BT.sku || !list.some(x => x.c === BT.sku)) {
    // ตั้งต้นที่ตัวที่ "ใช้เยอะที่สุด" เพราะเป็นตัวที่ทายผิดแล้วเจ็บที่สุด
    BT.sku = list.reduce((best, x) => {
      const t = x.y.reduce((a, v) => a + (v ?? 0), 0);
      return t > best.t ? { t, c: x.c } : best;
    }, { t: -1, c: list[0]?.c }).c;
  }
  const entries = list.filter(x => x.c === BT.sku);
  const e = entries[0];
  const rows = btOne(d, e);
  const sumY = rows.reduce((a, r) => a + r.y, 0);
  const errP = rows.reduce((a, r) => a + Math.abs(r.y - r.p), 0);
  const errN = rows.reduce((a, r) => a + Math.abs(r.y - r.n), 0);
  const errA = rows.reduce((a, r) => a + Math.abs(r.y - r.a), 0);
  const nm = btName(e.c);
  const it = S.items.find(x => x.code === e.c);
  box.innerHTML = `
  <div class="toolbar" style="margin-bottom:10px">
    <label class="small" style="display:flex;align-items:center;gap:8px;flex:1;min-width:280px">
      <span style="white-space:nowrap">เลือกสินค้า</span>
      <input id="btSku" list="btSkuList" value="${esc(BT.sku)}" placeholder="พิมพ์รหัสหรือชื่อสินค้า…" style="flex:1">
    </label>
    <span class="small muted">${fmt(list.length)} สินค้าที่มีผลทดสอบ</span>
  </div>
  <datalist id="btSkuList">${list.slice(0, 1400).map(x => `<option value="${esc(x.c)}">${esc((btName(x.c) || '').slice(0, 60))}</option>`).join('')}</datalist>
  <div class="card-head" style="margin-bottom:8px"><h3 style="font-size:14px">${esc(nm || e.c)}</h3>
    <span class="small muted"><code>${esc(e.c)}</code>${e.w ? ' · ' + esc(e.w) : ''}${it?.uom ? ' · นับเป็น ' + esc(it.uom) : ''}</span></div>
  <div class="kpi-grid" style="margin-bottom:12px">
    <div class="kpi-card"><div class="l">ใช้จริงรวม 7 เดือน</div><div class="v">${fmt(sumY)}</div>
      <div class="s muted">เฉลี่ยเดือนละ ${fmt(sumY / rows.length, 1)}</div></div>
    <div class="kpi-card ${sumY && errP <= errN && errP <= errA ? 'good' : ''}"><div class="l">ความแม่นของ AI</div>
      <div class="v">${sumY ? btPct(1 - errP / sumY) : '–'}</div><div class="s muted">ทายพลาดรวม ${fmt(errP)} หน่วย</div></div>
    <div class="kpi-card"><div class="l">ถ้าเดาว่าเท่าเดือนก่อน</div><div class="v">${sumY ? btPct(1 - errN / sumY) : '–'}</div>
      <div class="s muted">พลาดรวม ${fmt(errN)} หน่วย</div></div>
    <div class="kpi-card"><div class="l">ถ้าใช้เฉลี่ย 12 เดือน</div><div class="v">${sumY ? btPct(1 - errA / sumY) : '–'}</div>
      <div class="s muted">สูตรเดิมของ dp · พลาดรวม ${fmt(errA)} หน่วย</div></div>
  </div>
  <div class="chart-box" style="height:290px"><canvas id="btSkuChart"></canvas></div>
  <div class="tbl-wrap" style="margin-top:12px"><table><thead><tr>
    <th>เดือน</th><th class="num">ของจริง</th><th class="num">AI ทาย</th><th class="num">ต่าง</th>
    <th class="num">เดาเท่าเดือนก่อน</th><th class="num">เฉลี่ย 12 เดือน</th><th class="num">เฉลี่ย 3 เดือน</th>
  </tr></thead><tbody>
    ${rows.map(r => `<tr><td><b>${esc(r.m)}</b></td>
      <td class="num"><b>${fmt(r.y)}</b></td><td class="num">${fmt(r.p)}</td><td class="num">${btDiffCell(r.y, r.p)}</td>
      <td class="num"><span class="muted">${fmt(r.n)}</span></td><td class="num"><span class="muted">${fmt(r.a)}</span></td>
      <td class="num"><span class="muted">${fmt(r.m3)}</span></td></tr>`).join('')}
  </tbody></table></div>
  <div class="howto"><b>อ่านยังไง:</b> แท่งเทา = <b>ของจริงที่เบิกใช้ไปเดือนนั้น</b> · เส้นฟ้า = ที่ AI ทายไว้ ·
    เส้นเทาประ = ถ้าเดาว่าเท่าเดือนก่อน · เส้นส้ม = ถ้าใช้เฉลี่ย 12 เดือน (สูตรเดิม)<br>
    คอลัมน์ <b>ต่าง</b> คือ (ที่ทาย − ของจริง) ÷ ของจริง · <b class="tr-up">เขียว</b> = พลาดไม่เกิน 10% ·
    <b class="tr-down">แดง</b> = พลาดเกิน 25% · <b>บวก = ทายเกิน (เสี่ยงของล้น)</b> · <b>ลบ = ทายขาด (เสี่ยงของหมด)</b><br>
    <b>ใช้ตอนไหน:</b> เวลาทีมเถียงกันว่า “AI ทายมั่ว” ให้เปิดตัวนั้นดูตรงนี้ — จะเห็นเลยว่าพลาดจริงไหม พลาดทางไหน
    และพลาดน้อยกว่าสูตรเดิมหรือเปล่า · ตัวที่ AI แพ้ “เดาเท่าเดือนก่อน” คือตัวที่ควรเอาไปทบทวน`
    + (entries.length > 1 ? `<br><b>หมายเหตุ:</b> รหัสนี้มี ${entries.length} แถวในผลทดสอบ (คนละคลัง) — กราฟแสดงแถวแรก` : '') + `</div>`;
  const pick = $('#btSku', box);
  const go = () => {
    const v = pick.value.trim();
    const hit = list.find(x => x.c === v)
      || list.find(x => x.c.toLowerCase() === v.toLowerCase())
      || list.find(x => (btName(x.c) || '').toLowerCase().includes(v.toLowerCase()) && v.length >= 3);
    if (hit) { BT.sku = hit.c; renderBtSku(el, box, d); }
    else if (v) toast('ไม่พบสินค้านี้ในผลทดสอบ — ลองพิมพ์รหัสให้ครบ', 3500);
  };
  pick.onchange = go;
  pick.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); go(); } };
  const ctx = $('#btSkuChart', box); if (!ctx || !window.Chart) return;
  killChart('btSku');
  S.charts.btSku = new Chart(ctx, {
    data: { labels: rows.map(r => r.m), datasets: [
      { type: 'bar', label: 'ของจริง', data: rows.map(r => r.y), backgroundColor: '#cfe0e6', borderRadius: 4, order: 4 },
      { type: 'line', label: 'AI ทาย', data: rows.map(r => r.p), borderColor: '#0d92b4', backgroundColor: '#0d92b4', borderWidth: 3, tension: .25, pointRadius: 4, order: 1 },
      { type: 'line', label: 'เดาเท่าเดือนก่อน', data: rows.map(r => r.n), borderColor: '#8fa4aa', borderDash: [6, 4], borderWidth: 2, tension: .25, pointRadius: 3, order: 2 },
      { type: 'line', label: 'เฉลี่ย 12 เดือน', data: rows.map(r => r.a), borderColor: '#e56a42', borderWidth: 2, tension: .25, pointRadius: 3, order: 3 },
    ] },
    options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
      plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } },
        tooltip: { callbacks: { label: c => `${c.dataset.label}: ${fmt(c.parsed.y)}` } } },
      scales: { y: { beginAtZero: true, title: { display: true, text: 'จำนวนที่ใช้ต่อเดือน', font: { size: 10 } }, grid: { color: '#e1e0d9' } },
        x: { grid: { display: false } } } },
  });
}

function drawBacktest(bo) {
  const ctx = $('#stBt'); if (!ctx || !window.Chart) return;
  killChart('bt');
  const months = Object.keys(bo).sort();
  const pull = k => months.map(m => (bo[m]?.[k] != null ? +(bo[m][k] * 100).toFixed(1) : null));
  S.charts.bt = new Chart(ctx, {
    type: 'line',
    data: { labels: months, datasets: [
      { label: 'โมเดลของเรา', data: pull('p50'), borderColor: '#0d92b4', backgroundColor: '#0d92b4', borderWidth: 3, tension: .25, pointRadius: 4 },
      { label: 'เดาว่าเดือนหน้า = เดือนนี้', data: pull('naive'), borderColor: '#8fa4aa', borderDash: [6, 4], tension: .25, pointRadius: 3 },
      { label: 'เฉลี่ย 12 เดือน (สูตรเดิม)', data: pull('avg12'), borderColor: '#e56a42', tension: .25, pointRadius: 3 },
    ] },
    options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
      plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } },
        tooltip: { callbacks: { label: c => `${c.dataset.label}: ${c.parsed.y}%` } } },
      scales: { y: { title: { display: true, text: 'ความแม่น (%)' }, grid: { color: '#e1e0d9' } },
        x: { grid: { display: false } } } },
  });
}

/** ระฆังคว่ำของ SKU เดียว — ฮิสโตแกรมการใช้จริง + เส้นโค้งปกติ + เส้นจุดสั่งซื้อ */
function drawBell(x, body) {
  const ctx = $('#stBell'); if (!ctx || !window.Chart) return;
  if (S.charts.bell) S.charts.bell.destroy();
  const u = (x.it.u || []).filter(v => v !== null && v !== undefined).map(Number);
  const st = analyzeSeries(u, mergeSettings(S.global, x.it.s));
  const mu = st.mean, sd = st.std, r = x.r;
  const lo = Math.max(0, mu - 3.2 * sd), hi = mu + 3.2 * sd;
  const N = 44, w = (hi - lo) / N || 1;
  const xs = Array.from({ length: N }, (_, i) => lo + w * (i + .5));
  const bins = xs.map(c => u.filter(v => v >= c - w / 2 && v < c + w / 2).length);
  const peak = Math.max(...bins, 1);
  const curve = xs.map(c => normPdf(c, mu, sd));
  const cMax = Math.max(...curve) || 1;
  // เส้นแนวตั้ง 2 เส้นที่เล่าเรื่องทั้งหมด: "ถ้าสั่งแค่ค่าเฉลี่ย" vs "ถ้าอยากพอ 95% ของเดือน"
  // (เดิมเคยวาดเส้นจุดสั่งซื้อ แต่ค่าเริ่มต้น safetyDays=30 ทำให้มันทับเส้นค่าเฉลี่ยพอดีจนมองไม่เห็น
  //  และมันไม่ใช่ตัวเลขที่อยู่บนแกนนี้ด้วย — แกนนี้คือ "ใช้ต่อเดือน" ไม่ใช่ "ของที่ต้องมี")
  const z95 = Z_TABLE[0.95];
  const marks = [
    { v: mu, c: '#0d92b4', t: 'สั่งแค่เฉลี่ย ' + fmt(mu, 0) },
    { v: mu + z95 * sd, c: '#e0475b', t: 'พอ 95% ของเดือน ' + fmt(mu + z95 * sd, 0) },
  ].filter(m => isFinite(m.v) && m.v >= lo && m.v <= hi);
  const vline = { id: 'vline', afterDatasetsDraw(ch) {
    const { ctx: g, chartArea: a, scales } = ch;
    for (const m of marks) {
      const px = scales.x.getPixelForValue(m.v);
      g.save(); g.strokeStyle = m.c; g.lineWidth = 2; g.setLineDash([5, 4]);
      g.beginPath(); g.moveTo(px, a.top); g.lineTo(px, a.bottom); g.stroke();
      g.setLineDash([]); g.fillStyle = m.c; g.font = '600 11px "Noto Sans Thai",sans-serif';
      g.textAlign = 'center'; g.fillText(m.t, px, a.top - 3); g.restore();
    }
  } };
  S.charts.bell = new Chart(ctx, {
    data: {
      labels: xs.map(v => Math.round(v)),
      datasets: [
        { type: 'bar', label: 'จำนวนเดือนที่ใช้เท่านี้', data: bins, backgroundColor: 'rgba(46,174,202,.35)',
          borderColor: 'rgba(46,174,202,.8)', borderWidth: 1, barPercentage: 1, categoryPercentage: 1, yAxisID: 'y' },
        { type: 'line', label: 'รูประฆังที่ควรจะเป็น', data: curve.map(v => v / cMax * peak), borderColor: '#7b5fd8',
          borderWidth: 2, pointRadius: 0, tension: .35, yAxisID: 'y' },
      ],
    },
    plugins: [vline],
    options: { responsive: true, maintainAspectRatio: false, layout: { padding: { top: 18 } },
      plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } } },
      scales: { y: { beginAtZero: true, title: { display: true, text: 'กี่เดือนที่ใช้เท่านี้', font: { size: 10 } }, ticks: { stepSize: 1 }, grid: { color: '#e1e0d9' } },
        x: { title: { display: true, text: `ปริมาณใช้ต่อเดือน (${x.it.uom || 'หน่วย'})`, font: { size: 10 } }, grid: { display: false }, ticks: { maxTicksLimit: 9, font: { size: 10 } } } } },
  });
  const cv = st.cv, z = Z_TABLE[0.95];
  $('#stBellFacts', body).innerHTML = `
    <div class="fact"><span class="l">ใช้เฉลี่ย/เดือน</span><span class="v">${fmt(mu)}</span></div>
    <div class="fact"><span class="l">เหวี่ยงขึ้นลง (SD)</span><span class="v">± ${fmt(sd)}</span></div>
    <div class="fact"><span class="l">ความผันผวน (CV)</span><span class="v">${fmt(cv, 2)}</span></div>
    <div class="fact"><span class="l">ของเผื่อที่ระบบคิดให้</span><span class="v">${fmt(r.safety)}</span></div>`;
  $('#stBellHow', body).innerHTML = `<b>อ่านยังไง:</b> แท่งฟ้า = เดือนจริงที่ใช้เท่านั้นๆ (12 เดือนล่าสุด) ·
    เส้นม่วง = รูประฆังที่ควรจะเป็นถ้าความต้องการกระจายตัวแบบปกติ · <b>เส้นประฟ้า = ถ้าเตรียมของไว้แค่ค่าเฉลี่ย</b> · <b>เส้นประแดง = ระดับที่ของจะพอ 95% ของเดือน</b><br>
    <b>ประเด็นสำคัญ:</b> ถ้าเราสั่งของไว้แค่ “เท่าค่าเฉลี่ย” เท่ากับเรายอมรับว่า <b>ครึ่งหนึ่งของเดือนจะของไม่พอ</b>
    เพราะครึ่งขวาของระฆังคือเดือนที่ใช้มากกว่าเฉลี่ย — <b>นี่คือเหตุผลทั้งหมดของการมีของเผื่อ (safety stock)</b><br>
    ตัวนี้เหวี่ยง ± ${fmt(sd)} ${esc(x.it.uom || '')} ต่อเดือน · ถ้าอยากให้ของพอ 95% ของเดือน ต้องเผื่อประมาณ
    <b>${fmt(z)} × ${fmt(sd)} ≈ ${fmt(z * sd)}</b> ${esc(x.it.uom || '')} (ระบบคิดให้ ${fmt(x.r.safety)}) ·
    ${cv > 1 ? '<b>ตัวนี้ผันผวนสูงมาก (CV > 1)</b> — รูปจริงจะไม่เป็นระฆังสวย การเผื่อด้วยสูตรระฆังจะไม่ค่อยตรง ควรใช้กฎ min–max แทน'
             : 'ตัวนี้ผันผวนไม่สูง (CV ≤ 1) — สูตรระฆังใช้ได้ดี'}`;
}

/** หางยาว: 20% ของ SKU กินมูลค่าเท่าไร */
function drawPareto(moving, body) {
  const ctx = $('#stPareto'); if (!ctx || !window.Chart) return;
  if (S.charts.par) S.charts.par.destroy();
  const vals = moving.map(x => (x.r.avg || 0) * (+x.it.cost || 0)).filter(v => v > 0).sort((a, b) => b - a);
  const tot = vals.reduce((a, v) => a + v, 0) || 1;
  let run = 0;
  const pts = vals.map((v, i) => { run += v; return { x: (i + 1) / vals.length * 100, y: run / tot * 100 }; });
  const at = p => { const t = pts.find(q => q.x >= p); return t ? Math.round(t.y) : 100; };
  // เส้นนำสายตาที่ 20% และ 50% — ให้ "อ่านค่า" จากกราฟได้จริงโดยไม่ต้องกะด้วยตา
  // (เจ้าของบอกว่าอ่านกราฟนี้ไม่ออก · ตัวเลขในกล่องใต้กราฟกับเส้นนี้ต้องตรงกันเสมอ)
  const guides = {
    id: 'paretoGuides',
    afterDatasetsDraw(c) {
      const { ctx: cx, chartArea: a, scales: sc } = c;
      cx.save();
      for (const [px, color] of [[20, '#e0475b'], [50, '#f2b31c']]) {
        const y = at(px), X = sc.x.getPixelForValue(px), Y = sc.y.getPixelForValue(y);
        cx.setLineDash([4, 4]); cx.strokeStyle = color; cx.lineWidth = 1.5;
        cx.beginPath(); cx.moveTo(X, a.bottom); cx.lineTo(X, Y); cx.lineTo(a.left, Y); cx.stroke();
        cx.setLineDash([]); cx.fillStyle = color; cx.beginPath(); cx.arc(X, Y, 4, 0, Math.PI * 2); cx.fill();
        cx.font = '600 11px "Noto Sans Thai",sans-serif'; cx.textAlign = 'left';
        cx.fillText(`SKU ${px}% → มูลค่า ${y}%`, Math.min(X + 7, a.right - 120), Math.max(Y - 7, a.top + 12));
      }
      cx.restore();
    },
  };
  S.charts.par = new Chart(ctx, {
    type: 'line',
    plugins: [guides],
    data: { datasets: [{ label: '% ของมูลค่าที่ใช้ต่อเดือน', data: pts, borderColor: '#7b5fd8', borderWidth: 3, pointRadius: 0, fill: true, backgroundColor: 'rgba(123,95,216,.12)' }] },
    options: { responsive: true, maintainAspectRatio: false, parsing: false,
      plugins: { legend: { display: false }, title: { display: true, text: 'SKU กี่ % กินมูลค่ากี่ %', font: { size: 12 } },
        tooltip: { callbacks: { label: c => `SKU ${Math.round(c.parsed.x)}% แรก = มูลค่า ${Math.round(c.parsed.y)}%` } } },
      scales: { x: { type: 'linear', min: 0, max: 100, title: { display: true, text: '% ของจำนวน SKU (เรียงจากมูลค่ามากไปน้อย)', font: { size: 10 } }, grid: { display: false } },
        y: { min: 0, max: 100, title: { display: true, text: '% ของมูลค่ารวม', font: { size: 10 } }, grid: { color: '#e1e0d9' } } } },
  });
  // ⚠️ เจ้าของบอกตรงๆ 19 ก.ย. 2569 (รอบเย็น): "ไอกราฟหางยาว อ่านค่าไงอ่ะ งง"
  // กราฟสะสม (cumulative) คนทั่วไปอ่านไม่ออกโดยธรรมชาติ — ต้องมีประโยคที่ "อ่านค่าให้เลย" ติดใต้กราฟ
  // ห้ามเหลือแต่กราฟเปล่าๆ กับคำว่า Pareto
  $('#stParetoMini', body).innerHTML = `<b>วิธีอ่านทีละขั้น:</b>
    เลือกตัวเลขบนแกนนอน (จำนวน SKU) แล้วลากขึ้นไปชนเส้น → อ่านค่าบนแกนตั้ง = มูลค่ากี่ %<br>
    ตัวอย่างจากข้อมูลจริงของบริษัทนี้ตอนนี้:
    <b>SKU 10% แรก</b> กินมูลค่า <b>${at(10)}%</b> ·
    <b>20% แรก</b> กิน <b>${at(20)}%</b> ·
    <b>ครึ่งหนึ่ง (50%)</b> กิน <b>${at(50)}%</b><br>
    แปลว่า SKU อีก ${100 - 20}% ที่เหลือ รวมกันแล้วมีผลต่อเงินแค่ <b>${100 - at(20)}%</b> เท่านั้น`;
  $('#stParetoHow', body).innerHTML = `<b>อ่านยังไง (กราฟซ้าย):</b> ถ้าของทุกตัวสำคัญเท่ากัน เส้นนี้จะเป็นเส้นตรงทแยงมุม
    แต่ของจริงมันโก่งขึ้นแรงมาก — <b>SKU 20% แรกกินมูลค่าถึง ${at(20)}%</b> และ 50% แรกกิน ${at(50)}%<br>
    <b>ทำไมถึงสำคัญ:</b> แปลว่า <b>ของส่วนใหญ่ในคลังแทบไม่มีผลต่อเงิน</b> — ถ้าจะลงแรงคุมสต็อกให้ได้ผล
    ต้องคุมของกลุ่มหัวแถวให้แน่น แล้วปล่อยหางยาวด้วยกฎอัตโนมัติ · <b>และนี่คือเหตุผลที่ “ค่าเฉลี่ย” หลอกเราได้</b>
    ค่าเฉลี่ยเหมาะกับข้อมูลรูประฆัง แต่ข้อมูลคลังเป็นหางยาว การดูค่าเฉลี่ยรวมจึงไม่บอกอะไรเลย<br>
    <b>อ่านยังไง (กราฟขวา):</b> นับว่ามี SKU กี่ตัวที่ของพอใช้กี่เดือน · แท่งซ้ายสุด (&lt;1 เดือน) คือของที่กำลังจะขาด
    · แท่งขวาสุด (&gt;6 เดือน) คือเงินที่จมอยู่นานเกินจำเป็น · <b>รูปในฝันคือกองสูงตรงกลาง ไม่ใช่กองที่ปลายสองข้าง</b>`;
}

// ⚠️ กราฟนี้ "กดแท่งได้" — เจ้าของขอเอง 19 ก.ย. 2569: เห็นแท่ง 860 SKU แล้วอยากรู้ว่าคือตัวไหนบ้าง
// กราฟที่บอกว่ามีปัญหากี่ตัวแต่ไม่บอกว่าตัวไหน = ดูแล้วทำอะไรต่อไม่ได้ (กฎ "ทุกอย่างต้องมีที่มาที่ไป")
const COV_BINS = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 6], [6, 1e9]];
const COV_LAB = ['< 1 เดือน', '1–2 เดือน', '2–3 เดือน', '3–4 เดือน', '4–6 เดือน', 'มากกว่า 6 เดือน'];
const COV_NOTE = [
  'ของกำลังจะขาด — ต้องสั่งแล้ว',
  'พอใช้อีกเดือนสองเดือน ถ้า lead time ยาวกว่านี้ก็ถือว่าเสี่ยง',
  'อยู่ในช่วงปกติของรอบสั่งซื้อ',
  'อยู่ในช่วงปกติของรอบสั่งซื้อ',
  'เริ่มเยอะกว่าที่จำเป็น',
  'เงินจมนานเกินจำเป็น — ควรไล่ดูว่าจะระบายหรือหยุดสั่ง',
];
const covBinOf = m => (m === null || m === undefined) ? -1 : COV_BINS.findIndex(([a, b]) => m >= a && m < b);
function drawCover(rows, body) {
  const ctx = $('#stCover'); if (!ctx || !window.Chart) return;
  if (S.charts.cov) S.charts.cov.destroy();
  const col = ['#e0475b', '#f07b4f', '#f2b31c', '#12a36b', '#12a36b', '#7b5fd8'];
  const inBin = i => rows.filter(x => covBinOf(x.r.covMonths) === i);
  const cnt = COV_BINS.map((_, i) => inBin(i).length);
  S.charts.cov = new Chart(ctx, {
    type: 'bar',
    data: { labels: ['< 1 ด.', '1–2 ด.', '2–3 ด.', '3–4 ด.', '4–6 ด.', '> 6 ด.'], datasets: [{ label: 'จำนวน SKU', data: cnt, backgroundColor: col, borderRadius: 4 }] },
    options: { responsive: true, maintainAspectRatio: false,
      onHover: (e, els) => { e.native.target.style.cursor = els.length ? 'pointer' : 'default'; },
      onClick: (e, els) => { if (els.length) showCovBin(els[0].index, inBin(els[0].index), col[els[0].index]); },
      plugins: { legend: { display: false }, title: { display: true, text: 'ของที่มีพอใช้กี่เดือน (กดที่แท่งเพื่อดูรายชื่อ)', font: { size: 12 } },
        tooltip: { callbacks: { afterLabel: () => 'กดที่แท่งเพื่อดูว่าเป็น SKU ตัวไหนบ้าง' } } },
      scales: { y: { beginAtZero: true, title: { display: true, text: 'จำนวน SKU', font: { size: 10 } }, grid: { color: '#e1e0d9' } },
        x: { grid: { display: false } } } },
  });
  // กดที่ป้ายข้างใต้ก็ได้ เผื่อคนใช้มือถือกดแท่งไม่ถนัด
  const legend = $('#stCovLegend', body);
  if (legend) {
    legend.innerHTML = COV_BINS.map((_, i) => `<button class="covchip" data-bin="${i}"${cnt[i] ? '' : ' disabled'}>
      <span class="dot" style="background:${col[i]}"></span>${esc(COV_LAB[i])} <b>${fmt(cnt[i])}</b></button>`).join('');
    $$('.covchip', legend).forEach(b => b.onclick = () => { const i = +b.dataset.bin; showCovBin(i, inBin(i), col[i]); });
  }
}
// รายชื่อ SKU ในแท่งที่กด — เปิดใน drawer ตัวเดียวกับที่ใช้ทั้งระบบ คลิกแถวเข้าไปดูรายตัวต่อได้
function showCovBin(i, list, color) {
  const dr = $('#drawer'); dr.classList.remove('hidden'); $('#drawerBackdrop').classList.remove('hidden');
  const sorted = [...list].sort((a, b) => ((b.r.available || 0) * (+b.it.cost || 0)) - ((a.r.available || 0) * (+a.it.cost || 0)));
  const money = sorted.reduce((a, x) => a + (x.r.available || 0) * (+x.it.cost || 0), 0);
  dr.innerHTML = `
  <div class="drawer-head"><div>
    <div class="small muted"><span class="dot" style="background:${color};display:inline-block;width:10px;height:10px;border-radius:50%"></span>
      ของที่มีพอใช้ · จากกราฟการกระจายตัว</div>
    <h2>${esc(COV_LAB[i])} — ${fmt(sorted.length)} SKU</h2>
    <div class="small muted">${esc(COV_NOTE[i])} · มูลค่าของที่ค้างอยู่รวม <b>${fmtBaht(money)}</b></div></div>
    <button class="btn btn-ghost" id="drClose" title="ปิด (หรือกดปุ่ม Esc)">✕ ปิด</button></div>
  <div class="drawer-inner">
    <div class="card"><h3>รายชื่อ <span class="small muted">เรียงตามมูลค่าของที่ค้างอยู่มากไปน้อย</span></h3>
      <div class="tbl-wrap" style="max-height:66vh;overflow:auto"><table><thead><tr>
        <th>สถานะ</th><th>SKU</th><th class="num">ใช้/เดือน</th><th class="num">คงเหลือ</th><th class="num">พอใช้</th><th class="num">มูลค่าที่ค้าง</th></tr></thead>
      <tbody>${sorted.map(x => `<tr class="row" data-sku="${esc(selKey(x.it))}">
        <td>${chip(x.r.level)}</td>
        <td><b class="small">${esc(x.it.code)}</b> <span class="tag tag-co">${esc(x.it.company || 'SLC')}</span><br><span class="small muted">${esc(String(x.it.name || '').slice(0, 52))}</span></td>
        <td class="num">${fmt(x.r.avg, 1)}</td><td class="num">${fmt(x.r.available)}</td>
        <td class="num">${x.r.covMonths == null ? '<span class="muted">–</span>' : fmt(x.r.covMonths, 1) + ' ด.'}</td>
        <td class="num">${fmtBaht((x.r.available || 0) * (+x.it.cost || 0))}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">ไม่มีรายการในช่วงนี้</td></tr>'}</tbody></table></div>
      <p class="small muted" style="margin:8px 0 0">คลิกแถวเพื่อเปิดรายละเอียดของ SKU นั้น</p></div>
  </div>`;
  const close = () => { document.removeEventListener('keydown', onEsc); dr.classList.add('hidden'); $('#drawerBackdrop').classList.add('hidden'); };
  const onEsc = e => { if (e.key === 'Escape' && !dr.classList.contains('hidden') && !document.querySelector('.bulk-wrap')) close(); };   // Esc ปิดกล่อง openModal ที่ซ้อนอยู่ก่อน ไม่ปิดแผงนี้พร้อมกัน
  document.addEventListener('keydown', onEsc);
  $('#drClose').onclick = close; $('#drawerBackdrop').onclick = close;
  $$('#drawer tr[data-sku]').forEach(tr => tr.onclick = () => { close(); openDrawer(tr.dataset.sku); });
}

/* ---------------- 💡 บันทึกสิ่งที่พบ ---------------- */
// ชุดแรกที่ใส่ให้ตอนเปิดแท็บครั้งแรก — เรื่องที่เจอจริงจากการไล่ข้อมูล ไม่ใช่ทฤษฎี
const FINDINGS_SEED = [
  { found_on: '2026-09-19', tag: 'พยากรณ์', company: 'Lumie', pinned: 1,
    title: 'สองวิธีที่คิดคนละขั้ว ได้ตัวเลขใกล้กัน — ใช้เป็นตัวเช็คกันเองได้',
    body: 'โปรไลฟ์ "Botox เกาหลี 10 Units" ขายคูปองได้ 249 ใบ × 10 unit = 2,490 Unit\n'
      + 'โมเดล ML พยากรณ์ Hutox Botox เดือนหน้าไว้ที่ 2,998 Unit (+566% เทียบเฉลี่ย 12 เดือน)\n\n'
      + 'สองตัวนี้คิดคนละวิธีโดยสิ้นเชิง — ฝั่งหนึ่งนับคูปองที่ขายได้จริง อีกฝั่งเรียนจากประวัติการเบิก '
      + 'แต่ได้ตัวเลขห่างกันแค่ ~20%\n\nใช้เป็นวิธีตรวจความสมเหตุสมผลได้ต่อไป: ถ้าวันไหนสองฝั่งต่างกันหลายเท่า '
      + 'แปลว่ามีฝั่งใดฝั่งหนึ่งผิด ต้องไปหาก่อนจะสั่งของ' },
  { found_on: '2026-09-19', tag: 'พยากรณ์', pinned: 1,
    title: 'โมเดลชนะสูตรเดิม 14.6 จุด แต่ชนะ "เดามั่ว" แค่ 1.7 จุด',
    body: 'ผล backtest: โมเดล 78.7% · เดาว่าเดือนหน้า=เดือนนี้ 77.0% · เฉลี่ย 3 เดือน 76.1% · เฉลี่ย 12 เดือน (สูตรเดิมของ dp) 64.1%\n\n'
      + 'อ่านได้ 2 แบบ และทั้งคู่จริง:\n'
      + '1) เทียบกับสูตรที่ระบบใช้อยู่เดิม โมเดลดีกว่าชัดเจนมาก — คุ้มที่จะเปลี่ยน\n'
      + '2) แต่เทียบกับการเดาแบบง่ายที่สุด โมเดลชนะแค่ 1.7 จุด — แปลว่าความซับซ้อนที่เพิ่มมายังให้ผลไม่มาก\n\n'
      + 'ข้อ 2 ไม่ได้แปลว่าโมเดลแย่ แต่แปลว่า "ของที่จะได้เพิ่มจากการปรับโมเดลต่อ มีไม่เยอะแล้ว" '
      + 'ถ้าอยากได้ความแม่นเพิ่มอีก ควรไปลงแรงที่ข้อมูล (ความถี่รายวันแทนรายเดือน) มากกว่าที่ตัวโมเดล' },
  { found_on: '2026-09-19', tag: 'ข้อมูล', company: 'Lumie',
    title: 'Lumie ไม่เคยอยู่ในโมเดลเลย — ไม่ใช่บั๊ก แต่ไม่มีใครรู้',
    body: 'หน้า "เสนอซื้อ (AI)" โชว์ 0 รายการของ Lumie มาตลอด สาเหตุซ้อนกัน 3 ชั้น:\n'
      + '1) โมเดลเทรนจากไฟล์ Master ของ SLC บริษัทเดียว — Lumie/Claire/InterLab ไม่เคยอยู่ในนั้น\n'
      + '2) ไม่มีค่าพยากรณ์ → หน้าเสนอซื้อข้ามทิ้งทั้งหมดโดยไม่มีข้อความบอก\n'
      + '3) ต่อให้ใส่เข้าไปแล้ว ของใหม่ก็ยังไม่โผล่ เพราะกฎ "ต้องมียอดใช้จริง ≥ 6 ใน 12 เดือน"\n\n'
      + 'บทเรียน: หน้าจอที่โชว์ 0 โดยไม่บอกว่าทำไม อันตรายกว่าหน้าจอที่ error — เพราะไม่มีใครเอะใจ' },
  { found_on: '2026-09-19', tag: 'พยากรณ์',
    title: 'กฎความมั่นใจของหน้าเสนอซื้อ กันของใหม่ออกทั้งหมดโดยไม่ตั้งใจ',
    body: 'เกณฑ์ "ต้องมียอดใช้จริง ≥ 6 ใน 12 เดือน" ถูกตั้งไว้เพื่อกันของที่ประวัติสั้นเกินกว่าจะเชื่อ ซึ่งถูกต้องในแง่สถิติ\n\n'
      + 'แต่ผลข้างเคียงคือ **ของใหม่และของโปรตกเกณฑ์นี้เสมอ** — ซึ่งดันเป็นของที่ต้องวางแผนมากที่สุด\n\n'
      + 'นี่คือเหตุผลที่แท็บ "โปรพิเศษ" ต้องแยกออกมา: ของที่พยากรณ์ไม่ได้ ต้องใช้วิธีนับจากคูปองที่ขายจริงแทน '
      + 'ไม่ใช่พยายามดัดโมเดลให้เชื่อของที่ไม่มีประวัติ' },
  { found_on: '2026-09-19', tag: 'แนวคิด', pinned: 1,
    title: 'ของที่ขายไปแล้วแต่ยังไม่ได้ใช้ = จุดบอดที่โมเดลไหนก็มองไม่เห็น',
    body: 'คูปองไลฟ์ที่ขายไปแล้ว 1,416 ใบ คือของที่ถูกจองไว้แล้วแต่ยังไม่ถูกเบิก\n\n'
      + 'โมเดลพยากรณ์ทุกตัวในโลกเรียนจากประวัติการเบิก — มันจะ "เห็น" ความต้องการนี้ก็ต่อเมื่อลูกค้าเดินเข้ามา redeem แล้ว '
      + 'ซึ่งตอนนั้นของขาดไปแล้ว\n\n'
      + 'ทางแก้ไม่ใช่โมเดลที่ฉลาดขึ้น แต่เป็นการเพิ่มชั้นข้อมูลที่โมเดลไม่มี แล้วบวกเข้าไป '
      + '(ศัพท์ในวงการเรียก committed demand / open order book)' },
  { found_on: '2026-09-19', tag: 'ข้อมูล',
    title: 'สูตรวัสดุ (BOM) ที่มีอยู่ ใช้กับเมนูของ Lumie ไม่ได้',
    body: 'โปรเจกต์ BOM_COGS มีสูตรวัสดุต่อบริการครบ 4,290 รายการ และรหัสวัสดุตรงกับ inv_id ของ dp เป๊ะ '
      + '— Botox / Filler / V-Fat / Wegovy / Blink / Glow หาเจอหมด\n\n'
      + 'แต่ Ultraformer / Unnie Eyes / Lip Fit / LUMIÉJAROL **ไม่มีในนั้นเลยสักตัว** เพราะ BOM ชุดนั้นสร้างจากเมนู '
      + 'Revones ของ SLC ไม่ใช่ของ Lumie\n\nแปลว่าถ้าจะทำ auto-fill วัสดุต่อคูปองให้ Lumie ต้องสร้างชุดใหม่ ไม่ใช่ยืมของเดิม' },
  { found_on: '2026-09-19', tag: 'กับดัก',
    title: 'ปุ่มที่กดแล้ว error มาตลอด เพราะ id ไปชนกับของอื่น',
    body: 'ปุ่ม "✨ หารูป" ในหน้ารายละเอียด SKU ใช้ id `#drAuto` ซึ่งซ้ำกับช่อง "ระบบแนะนำ Status" ที่อยู่ในหน้าเดียวกัน\n\n'
      + 'JavaScript หาเจอแค่ตัวแรก ปุ่มเลยไม่เคยผูก handler ได้ถูกตัว — และเพราะฟีเจอร์นี้ต้องมี Google API key '
      + 'ซึ่งไม่เคยตั้ง เลยไม่มีใครเอะใจว่ามันพังมาตั้งนานแล้ว\n\n'
      + 'บทเรียน: ฟีเจอร์ที่ไม่มีใครใช้ ไม่ได้แค่รก — มันซ่อนบั๊กไว้ด้วย' },
  { found_on: '2026-09-19', tag: 'กับดัก',
    title: 'คำสั่งที่ default ผิดบริษัท = ข้อมูลพังเงียบๆ',
    body: '`push_to_dp.py` มีค่าเริ่มต้น `--company SLC`\n\n'
      + 'ถ้ารันโมเดลของ Lumie เสร็จแล้ว push โดยลืมใส่ `--company Lumie` มันจะเอาตัวเลขของ Lumie ไปทับ SKU ของ SLC '
      + 'และก้อนแรกส่ง replace=true ซึ่งล้างค่าพยากรณ์ของ SLC ทิ้งทั้งหมดก่อน\n\n'
      + 'ไม่มี error ไม่มีคำเตือน ขึ้นว่า "สำเร็จ" ปกติ — จะรู้ตัวก็ตอนตัวเลขบนหน้าเว็บแปลกไปแล้ว\n\n'
      + 'คำสั่งที่ทำงานกับหลายบริษัท ไม่ควรมี default เลย ควรบังคับให้ระบุทุกครั้ง' },
];
const FD = { rows: null, tag: '' };
async function loadFindings(force = false) {
  if (FD.rows && !force) return FD.rows;
  FD.rows = (await api('/api/findings')).rows || [];
  return FD.rows;
}
function viewFindings(el) {
  el.innerHTML = `
  <div class="page-head"><div><h2>บันทึกสิ่งที่พบ 💡</h2>
    <p class="muted">เรื่องที่เจอระหว่างทาง — ข้อสังเกตจากข้อมูล กับดักที่เคยเสียเวลา และสิ่งที่ยืนยันกันเองได้</p></div></div>
  <div id="fdBody"><div class="card"><p class="muted">กำลังโหลด…</p></div></div>`;
  renderFindings(el);
}
async function renderFindings(el) {
  const body = $('#fdBody', el);
  try { await loadFindings(); } catch (e) { body.innerHTML = `<div class="card"><p class="bad">โหลดไม่สำเร็จ: ${esc(e.message)}</p></div>`; return; }
  const tags = [...new Set(FD.rows.map(r => r.tag).filter(Boolean))];
  const rows = FD.rows.filter(r => !FD.tag || r.tag === FD.tag);
  body.innerHTML = `
  <div class="card-head" style="margin-bottom:10px">
    ${tags.length ? `<div class="seg" id="fdTags"><button data-k="" class="${FD.tag ? '' : 'on'}">ทั้งหมด</button>
      ${tags.map(t => `<button data-k="${esc(t)}" class="${FD.tag === t ? 'on' : ''}">${esc(t)}</button>`).join('')}</div>` : '<span></span>'}
    <span class="spacer"></span>
    ${FD.rows.length ? '' : '<button class="btn planner-only" id="fdSeed">⚡ ใส่บันทึกชุดแรกให้</button>'}
    <button class="btn btn-primary planner-only" id="fdAdd">＋ เพิ่มบันทึก</button>
  </div>
  ${rows.length ? rows.map(r => `<div class="card fd-item" style="margin-bottom:10px">
    <div class="card-head"><h3>${r.pinned ? '📌 ' : ''}${esc(r.title)}</h3><span class="spacer"></span>
      ${r.tag ? `<span class="chip">${esc(r.tag)}</span>` : ''}
      <span class="muted small">${r.found_on ? fmtDate(r.found_on) : fmtDate(r.created_at)}${r.company ? ' · ' + esc(r.company) : ''}</span>
      <button class="linkish planner-only fd-edit" data-id="${r.id}" title="แก้">✏️</button>
      <button class="linkish planner-only fd-del" data-id="${r.id}" title="ลบ">🗑</button></div>
    <div class="fd-body">${(r.body || '').split('\n').map(l => `<p>${esc(l)}</p>`).join('')}</div>
  </div>`).join('')
    : '<div class="card"><p class="muted">ยังไม่มีบันทึก — กด “ใส่บันทึกชุดแรกให้” เพื่อเริ่มจากเรื่องที่เจอมาแล้ว</p></div>'}`;
  $$('.planner-only', body).forEach(x => x.classList.toggle('hidden', !isPlanner()));
  $('#fdTags', body)?.addEventListener('click', e => { const k = e.target.dataset.k; if (k === undefined) return; FD.tag = k; renderFindings(el); });
  $('#fdAdd', body)?.addEventListener('click', () => findingDialog(el, null));
  $$('.fd-edit', body).forEach(b => b.onclick = () => findingDialog(el, FD.rows.find(r => r.id === +b.dataset.id)));
  $$('.fd-del', body).forEach(b => b.onclick = async () => {
    try { await api('/api/findings/delete', { method: 'POST', body: { id: +b.dataset.id } }); await loadFindings(true); renderFindings(el); }
    catch (e) { toast('ลบไม่สำเร็จ: ' + e.message, 4000); }
  });
  $('#fdSeed', body)?.addEventListener('click', async () => {
    try { await api('/api/findings', { method: 'POST', body: { rows: FINDINGS_SEED } }); await loadFindings(true); toast('ใส่บันทึกชุดแรกแล้ว'); renderFindings(el); }
    catch (e) { toast('ใส่ไม่สำเร็จ: ' + e.message, 4000); }
  });
}
function findingDialog(el, r) {
  const f = r || { found_on: new Date().toISOString().slice(0, 10) };
  openModal(r ? 'แก้บันทึก' : 'เพิ่มบันทึก', `
    <div class="form">
      <label style="grid-column:1/-1">หัวข้อ<input id="fdT" value="${esc(f.title || '')}"></label>
      <label>วันที่เจอ<input id="fdD" type="date" value="${esc(f.found_on || '')}"></label>
      <label>หมวด<input id="fdG" value="${esc(f.tag || '')}" placeholder="เช่น พยากรณ์ / ข้อมูล / กับดัก"></label>
      <label>บริษัท<input id="fdC" value="${esc(f.company || '')}" placeholder="ว่างได้"></label>
      <label>ปักหมุดไว้บนสุด<select id="fdP"><option value="0"${f.pinned ? '' : ' selected'}>ไม่</option><option value="1"${f.pinned ? ' selected' : ''}>ใช่</option></select></label>
      <label style="grid-column:1/-1">รายละเอียด<textarea id="fdB" rows="8">${esc(f.body || '')}</textarea></label>
    </div>`,
    [{ label: 'ยกเลิก', ghost: true }, { label: 'บันทึก', primary: true, run: async () => {
      const body = { id: r?.id, title: $('#fdT').value.trim(), found_on: $('#fdD').value, tag: $('#fdG').value.trim(),
        company: $('#fdC').value.trim(), pinned: $('#fdP').value === '1', body: $('#fdB').value };
      if (!body.title) throw new Error('ยังไม่ได้ใส่หัวข้อ');
      await api('/api/findings', { method: 'POST', body });
      await loadFindings(true); toast('บันทึกแล้ว'); renderFindings(el);
    } }]);
}

/* ==========================================================================
   🏷️ ระบายของใกล้หมดอายุ — หาของที่ "ใช้ไม่ทันแน่นอน" แล้วเสนอทางออกให้ทีมขาย
   --------------------------------------------------------------------------
   เจ้าของสั่ง 19 ก.ย. 2569: "เอาของใกล้หมดอายุไประบาย เอาไปคุยกับทีมขาย
   เช่นเจอปากกาลดน้ำหนัก lot จะหมดใน 3 เดือน แล้ว usage ไม่มีเลย ก็แนะนำเลยว่า
   จับคู่กับ xxx หรือขายเดี่ยวลดราคา ดีกว่าปล่อยหมดอายุ"
   ** dp ส่งอีเมลเองไม่ได้ (Cloudflare Worker ไม่มี mail server) — จึงร่างอีเมลให้
      แล้วเปิดโปรแกรมเมลของเครื่อง + ปุ่มคัดลอก · และ log ไว้ว่าส่งเรื่องอะไรให้ใคร **
   ========================================================================== */
// ชื่อบอทของทีม — เจ้าของเคาะเอง 19 ก.ย. 2569: "ฉันซื้อชื่อ AURA : Aesthetic Unified Resource Advisor"
// เปลี่ยนที่นี่ที่เดียว ใช้ทั้งในอีเมล ลายเซ็น และแถบข้างซ้าย
const BOT_NAME = 'AURA';
const BOT_FULL = 'AURA — Aesthetic Unified Resource Advisor';
const CLEAR_TO = ['louis.ns@slc-group.com', 'kwan.kt@slc-group.com', 'koi.tt@slc-group.com', 'katai.su@slc-group.com'];
const CL = { sel: new Set(), horizon: 180, year: '', sort: 'value', dir: -1, ra: '' };   // ra = กรองตามสถานะที่ทีมระบุ   // year = ปีที่หมดอายุ · '' = ใช้ช่วงวันแทน

// คอลัมน์ของตารางระบายของ — ใช้ทั้งวาดหัวตารางและกำหนดตัวเรียง (ลำดับต้องตรงกับที่วาดในแถว)
const CL_COLS = [
  { k: 'name',    label: 'สินค้า',      get: r => (r.it.name || r.it.code || '').toLowerCase() },
  { k: 'qty',     label: 'ของที่มี',    num: true, get: r => r.qty },
  { k: 'exp',     label: 'หมดอายุ',     get: r => r.days == null ? 9e9 : r.days, title: 'วันหมดอายุของล็อตที่ใกล้ที่สุด — กดเพื่อเรียงจากที่เหลือเวลามากไปน้อย' },
  { k: 'permo',   label: 'ใช้/เดือน',   num: true, get: r => r.x.r.avg || 0 },
  { k: 'willuse', label: 'จะใช้ทัน',    num: true, get: r => r.willUse },
  { k: 'left',    label: 'เหลือค้าง',   num: true, get: r => r.atRisk },
  { k: 'value',   label: 'มูลค่าเสี่ยง', num: true, get: r => r.value, title: 'เหลือค้าง × ต้นทุนต่อหน่วย — เรียงจากมากไปน้อยคือลำดับที่ควรเอาไปคุยกับทีมขายก่อน' },
];

/** หาของที่จะหมดอายุก่อนใช้หมด — คืนเฉพาะตัวที่ "ใช้ไม่ทันจริงๆ" */
function clearanceRows(co) {
  const out = [];
  for (const x of S.rows) {
    if (co !== 'ALL' && (x.it.company || 'SLC') !== co) continue;
    const l = lotsOf(x.it); if (!l) continue;
    const expired = +l.expired_qty || 0, soon = +l.soon_qty || 0;
    const qty = expired + soon;
    if (qty <= 0) continue;
    const days = lotDays(l.min_exp);
    // ปีที่หมดอายุ (เจ้าของขอ 19 ก.ย. 2569) — ถ้าเลือกปีไว้ ให้ยึดปีเป็นหลักและไม่ต้องสนช่วงวัน
    // เพราะสองเงื่อนไขนี้ตีกันเอง: เลือก "ปี 2570" แต่ช่วงวันยัง 180 วัน จะไม่เห็นอะไรเลยและงงว่าทำไม
    if (CL.year) { if ((l.min_exp || '').slice(0, 4) !== CL.year) continue; }
    else if (days !== null && days > CL.horizon) continue;
    const perDay = (x.r.avg || 0) / 30;
    const willUse = days && days > 0 ? perDay * days : 0;   // จะใช้ทันกี่ชิ้นก่อนหมดอายุ
    const atRisk = Math.max(0, qty - willUse);
    if (atRisk <= 0) continue;                              // ใช้ทันหมด ไม่ต้องระบาย
    const cost = +x.it.cost || 0;
    out.push({ x, it: x.it, l, days, expired, soon, qty, willUse, atRisk, perDay,
      value: atRisk * cost, dead: (x.r.avg || 0) <= 0 });
  }
  // เรียงตามคอลัมน์ที่ผู้ใช้กด (เจ้าของขอ 19 ก.ย. 2569 รอบเย็น) · ค่าเริ่มต้นยังเป็นมูลค่าเสี่ยงมากไปน้อย
  const col = CL_COLS.find(c => c.k === CL.sort) || CL_COLS.find(c => c.k === 'value');
  return out.sort((a, b) => { const x = col.get(a), y = col.get(b); return x === y ? 0 : (x > y ? 1 : -1) * CL.dir; });
}

/** ปีที่หมดอายุทั้งหมดที่มีของค้างอยู่จริง (ไว้ทำตัวเลือกในหน้าระบายของ) */
function clearanceYears(co) {
  const y = new Set();
  for (const x of S.rows) {
    if (co !== 'ALL' && (x.it.company || 'SLC') !== co) continue;
    const l = lotsOf(x.it); if (!l) continue;
    if (((+l.expired_qty || 0) + (+l.soon_qty || 0)) <= 0) continue;
    const yr = (l.min_exp || '').slice(0, 4); if (yr) y.add(yr);
  }
  return [...y].sort();
}

/** เสนอ "ขายคู่กับอะไรดี" — ของที่ขายดีในกลุ่มเดียวกัน/ผู้ขายเดียวกัน */
function pairFor(row) {
  const co = row.it.company || 'SLC';
  const pool = S.rows.filter(x => (x.it.company || 'SLC') === co && x.it.code !== row.it.code
    && (x.r.avg || 0) > 0 && (x.r.available || 0) > 0 && x.it.active !== 'INACTIVE');
  const same = pool.filter(x => (row.it.supplier && x.it.supplier === row.it.supplier)
    || (row.it.class && x.it.class === row.it.class));
  return (same.length ? same : pool).sort((a, b) => (b.r.avg || 0) - (a.r.avg || 0)).slice(0, 2).map(x => x.it);
}

/** ข้อเสนอเป็นภาษาคน — ต้องบอกด้วยว่าทำไมถึงเสนอแบบนั้น */
function clearanceAdvice(row) {
  const pairs = pairFor(row);
  const pairTxt = pairs.length ? pairs.map(p => (p.name || p.code).slice(0, 38)).join(' หรือ ') : null;
  if (row.dead) return {
    kind: 'ของนิ่งสนิท',
    what: `ไม่มีการเบิกใช้เลยใน 12 เดือน — ปล่อยไว้ยังไงก็หมดอายุ 100%`,
    do: pairTxt ? `จัดเป็นของแถมคู่กับ ${pairTxt} หรือทำโปรขายเดี่ยวแบบลดราคา` : 'ทำโปรขายเดี่ยวแบบลดราคา หรือโอนไปสาขาที่ใช้',
  };
  const cover = row.perDay > 0 ? row.qty / row.perDay : Infinity;
  if (cover > (row.days || 0) * 3) return {
    kind: 'ใช้ไม่ทันแน่นอน',
    what: `ใช้เดือนละ ${fmt(row.x.r.avg)} ${row.it.uom || ''} · ของที่มี ${fmt(row.qty)} ต้องใช้อีก ~${fmt(cover)} วันถึงหมด แต่เหลือเวลาแค่ ${fmt(row.days)} วัน`,
    do: pairTxt ? `เร่งระบายด้วยโปรจับคู่กับ ${pairTxt}` : 'เร่งระบายด้วยโปรลดราคา หรือกระจายไปสาขาที่ใช้เร็วกว่า',
  };
  return {
    kind: 'เหลือบางส่วน',
    what: `จะใช้ทันราว ${fmt(row.willUse)} จาก ${fmt(row.qty)} ${row.it.uom || ''} — ส่วนเกิน ${fmt(row.atRisk)} จะค้าง`,
    do: pairTxt ? `ระบายส่วนเกินด้วยโปรจับคู่กับ ${pairTxt}` : 'ระบายส่วนเกินด้วยโปรลดราคา',
  };
}

function viewClearance(el) {
  el.innerHTML = `
  <div class="page-head"><div><h2>ระบายของใกล้หมดอายุ 🏷️</h2>
    <p class="muted">ของที่คำนวณแล้วว่า <b>ใช้ไม่ทันก่อนหมดอายุแน่นอน</b> — พร้อมข้อเสนอให้เอาไปคุยกับทีมขาย</p></div>${coSeg()}</div>
  <div id="clBody"><div class="card"><p class="muted">กำลังคำนวณ…</p></div></div>`;
  bindCoSeg(el, () => viewClearance(el));
  renderClearance(el);
}

function renderClearance(el) {
  const body = $('#clBody', el);
  if (!raFresh('clear')) raLoad('clear').then(() => { if (location.hash.startsWith('#/clearance') && $('#clBody')) renderClearance(el); });
  const co = S.f.co, rowsAll = clearanceRows(co);
  const rows = CL.ra ? rowsAll.filter(r => raMatch('clear', r.it.company || 'SLC', r.it.code, CL.ra)) : rowsAll;   // KPI ด้านบนนับทุกรายการเสมอ · ตัวกรองมีผลกับตารางเท่านั้น
  const totVal = rowsAll.reduce((a, r) => a + r.value, 0);
  const selRows = rows.filter(r => CL.sel.has(selKey(r.it)));
  body.innerHTML = `
  <div class="kpi-grid" style="margin-bottom:14px">
    <div class="kpi-card ${totVal > 0 ? 'bad' : ''}"><div class="l">💸 มูลค่าที่จะเสียถ้าไม่ทำอะไร</div>
      <div class="v">${fmtBaht(totVal)}</div><div class="s muted">${fmt(rowsAll.length)} รายการที่ใช้ไม่ทัน</div></div>
    <div class="kpi-card"><div class="l">⏳ หมดอายุแล้ว</div>
      <div class="v">${fmtBaht(rowsAll.reduce((a, r) => a + r.expired * (+r.it.cost || 0), 0))}</div>
      <div class="s muted">ของที่เลยวันหมดอายุไปแล้ว — ต้องตัดจำหน่าย ไม่ใช่ระบาย</div></div>
    <div class="kpi-card"><div class="l">🎯 ระบายได้ทัน</div>
      <div class="v">${fmtBaht(rowsAll.filter(r => (r.days || 0) > 0).reduce((a, r) => a + r.value, 0))}</div>
      <div class="s muted">ยังไม่หมดอายุ — ถ้าเริ่มคุยกับทีมขายตอนนี้ยังทัน</div></div>
  </div>

  <div class="card-head" style="margin-bottom:10px">
    <label class="chk small">ดูของที่หมดอายุภายใน
      <select id="clHz"${CL.year ? ' disabled title="เลือกปีอยู่ จึงไม่ใช้ช่วงวัน"' : ''}>${[90, 180, 270, 365].map(d => `<option value="${d}"${CL.horizon === d ? ' selected' : ''}>${d} วัน</option>`).join('')}</select></label>
    <label class="chk small">หรือเลือกเป็นปี
      <select id="clYear" title="เลือกปีแล้วจะไม่ใช้ช่วงวันข้างซ้าย — แสดงของที่หมดอายุในปีนั้นทั้งหมด">
        <option value="">— ใช้ช่วงวัน —</option>
        ${clearanceYears(co).map(y => `<option value="${y}"${CL.year === y ? ' selected' : ''}>พ.ศ. ${+y + 543}</option>`).join('')}
      </select></label>
    ${raFilterSel('clRa', 'clear', CL.ra)}${raAuthorSel()}
    <span class="spacer"></span>
    <span class="muted small">${CL.ra ? `แสดง ${fmt(rows.length)}/${fmt(rowsAll.length)} · ` : ''}เลือกไว้ ${fmt(selRows.length)} รายการ · ${fmtBaht(selRows.reduce((a, r) => a + r.value, 0))}</span>
    <button class="btn" id="clAll">เลือกทั้งหมด</button>
    <button class="btn btn-primary planner-only" id="clMail" ${selRows.length ? '' : 'disabled'}>✉️ ร่างอีเมลถึงผู้บริหาร</button>
  </div>

  ${rows.length ? `<div class="card"><div class="tbl-wrap"><table><thead><tr>
    <th style="width:34px"></th>${CL_COLS.map(c => sortTh(c.k, c.label, CL.sort, CL.dir, c.num, c.title)).join('')}
    <th>ข้อเสนอ</th><th title="ทีมระบุสถานะ (รอทำลาย/รอส่งคืน/อื่นๆ) + ความเห็น แล้วกด 💾 · ระบบบันทึกว่าใครใส่เมื่อไร">สถานะที่ทีมระบุ / ความเห็น</th></tr></thead><tbody>
    ${rows.slice(0, 200).map(r => { const a = clearanceAdvice(r); const k = selKey(r.it); return `<tr class="${r.days !== null && r.days < 0 ? 'row-bad' : ''}">
      <td><input type="checkbox" class="cl-sel" data-k="${esc(k)}"${CL.sel.has(k) ? ' checked' : ''}></td>
      <td><b>${esc((r.it.name || r.it.code).slice(0, 46))}</b>
        <div class="muted small"><code>${esc(r.it.code)}</code>${r.it.supplier ? ' · ' + esc(r.it.supplier.slice(0, 26)) : ''}</div></td>
      <td class="num">${fmt(r.qty)} <span class="muted small">${esc(r.it.uom || '')}</span></td>
      <td>${r.l.min_exp ? fmtDate(r.l.min_exp) : '–'}
        <div class="small ${r.days !== null && r.days < 0 ? 'bad' : r.days !== null && r.days <= 90 ? 'warn-t' : 'muted'}">
          ${r.days === null ? '' : r.days < 0 ? `เลยมา ${fmt(-r.days)} วัน` : `อีก ${fmt(r.days)} วัน`}</div></td>
      <td class="num ${r.dead ? 'bad' : ''}">${r.dead ? '0' : fmt(r.x.r.avg)}</td>
      <td class="num muted">${fmt(r.willUse)}</td>
      <td class="num"><b>${fmt(r.atRisk)}</b></td>
      <td class="num bad"><b>${fmtBaht(r.value)}</b></td>
      <td class="small" style="white-space:normal;min-width:190px;max-width:240px"><span class="chip">${esc(a.kind)}</span><div class="muted" style="margin-top:3px">${esc(a.what)}</div>
        <div style="margin-top:3px">👉 ${esc(a.do)}</div></td>${raCell('clear', r.it.company || 'SLC', r.it.code, `${r.it.code} ${r.it.name || ''}`)}</tr>`; }).join('')}
    </tbody></table></div>
    <p class="small muted" style="margin-top:8px">“จะใช้ทัน” = ใช้เฉลี่ยต่อวัน × วันที่เหลือก่อนหมดอายุ ·
      “เหลือค้าง” = ของที่มี − จะใช้ทัน · มูลค่าเสี่ยง = เหลือค้าง × ต้นทุนต่อหน่วย ·
      ข้อมูลล็อตมาจาก Odoo ณ ${S.lotsMeta ? fmtDate(Object.values(S.lotsMeta)[0]?.ts) : '–'}</p></div>`
    : `<div class="card"><p class="muted">ไม่มีของที่ใช้ไม่ทันในช่วง ${CL.horizon} วัน — ดีแล้ว 👍<br>
       <span class="small">(ถ้าคิดว่าผิด ให้เช็คว่าบอทส่งข้อมูลล็อตขึ้น dp แล้วหรือยัง)</span></p></div>`}`;

  $$('.planner-only', body).forEach(x => x.classList.toggle('hidden', !isPlanner()));
  $('#clHz', body).onchange = e => { CL.horizon = +e.target.value; renderClearance(el); };
  $('#clYear', body).onchange = e => { CL.year = e.target.value; CL.sel.clear(); renderClearance(el); };
  $('#clRa', body).onchange = e => { CL.ra = e.target.value; renderClearance(el); };
  bindRA(body);
  bindSortTh(body, CL, () => renderClearance(el));
  $('#clAll', body).onclick = () => { rows.forEach(r => CL.sel.add(selKey(r.it))); renderClearance(el); };
  $$('.cl-sel', body).forEach(c => c.onchange = () => {
    if (c.checked) CL.sel.add(c.dataset.k); else CL.sel.delete(c.dataset.k);
    renderClearance(el);
  });
  $('#clMail', body)?.addEventListener('click', () => clearanceMail(el, selRows, co));
}

/** ร่างอีเมล — สุภาพ เป็นทางการ แต่ไม่แข็ง และให้เครดิตทีม */
function clearanceMail(el, rows, co) {
  const tot = rows.reduce((a, r) => a + r.value, 0);
  const today = new Date().toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' });
  const soonest = rows.reduce((m, r) => (r.days !== null && (m === null || r.days < m) ? r.days : m), null);
  const subject = `[${BOT_NAME}] ของใกล้หมดอายุที่ควรเร่งระบาย ${fmtBaht(tot)} — ${fmt(rows.length)} รายการ (ข้อมูล ${today})`;
  const lines = rows.slice(0, 25).map((r, i) => {
    const a = clearanceAdvice(r);
    return `${i + 1}. ${r.it.name || r.it.code} (${r.it.code})
   • คงเหลือ ${fmt(r.qty)} ${r.it.uom || ''} · หมดอายุ ${r.l.min_exp ? fmtDate(r.l.min_exp) : '-'}${r.days === null ? '' : r.days < 0 ? ` (เลยกำหนดมาแล้ว ${fmt(-r.days)} วัน)` : ` (เหลืออีก ${fmt(r.days)} วัน)`}
   • ${a.what}
   • คาดว่าจะเหลือค้าง ${fmt(r.atRisk)} ${r.it.uom || ''} คิดเป็นมูลค่า ${fmtBaht(r.value)}
   • ข้อเสนอ: ${a.do}`;
  }).join('\n\n');
  const body = `เรียน คุณหลุยส์ คุณขวัญ คุณก้อย และคุณกะไหล่

ทีม Finance and Demand Planning ขอส่งรายการสินค้าที่ระบบตรวจพบว่า${soonest !== null && soonest < 0 ? 'มีบางส่วนเลยกำหนดหมดอายุไปแล้ว และ' : ''}มีแนวโน้มจะใช้ไม่ทันก่อนวันหมดอายุ รวม ${fmt(rows.length)} รายการ คิดเป็นมูลค่าต้นทุนที่มีความเสี่ยงจะสูญเปล่าประมาณ ${fmtBaht(tot)}

ระบบประเมินจากอัตราการเบิกใช้จริงย้อนหลัง 12 เดือน เทียบกับจำนวนคงเหลือและวันหมดอายุรายล็อตที่บันทึกไว้ใน Odoo จึงเรียนมาเพื่อโปรดพิจารณาร่วมกันว่าจะเร่งระบายด้วยแนวทางใด ก่อนที่มูลค่าส่วนนี้จะกลายเป็นการตัดจำหน่าย

รายละเอียดและข้อเสนอเบื้องต้น
${'─'.repeat(58)}
${lines}${rows.length > 25 ? `\n\n(และอีก ${fmt(rows.length - 25)} รายการ ดูฉบับเต็มได้ที่หน้า “ระบายของใกล้หมดอายุ” ในระบบ)` : ''}
${'─'.repeat(58)}

ข้อเสนอในภาพรวม
• รายการที่ไม่มีการเบิกใช้เลย ขออนุญาตเสนอให้พิจารณาจัดเป็นของแถมควบกับรายการที่ขายดี หรือจัดโปรโมชันเฉพาะกิจ ซึ่งแม้จะได้ราคาต่ำกว่าปกติ ก็ยังดีกว่าปล่อยให้หมดอายุซึ่งสูญเสียต้นทุนเต็มจำนวน
• รายการที่ยังพอมีการใช้ อาจพิจารณากระจายไปยังสาขาที่มีอัตราการใช้สูงกว่า ก่อนตัดสินใจลดราคา
• หากทีมขายเห็นชอบแนวทางใด ทีมเรายินดีจัดทำตัวเลขสนับสนุนการตัดสินใจ ทั้งจุดคุ้มทุนของส่วนลดและผลกระทบต่อสต็อกคงเหลือให้ในลำดับถัดไป

จึงเรียนมาเพื่อโปรดพิจารณา และขอขอบพระคุณล่วงหน้าสำหรับความร่วมมือครับ

ขอแสดงความนับถือ

${BOT_FULL}
ระบบวิเคราะห์อัตโนมัติของทีม Corporate Finance and Demand Planning Management
รายงานฉบับนี้จัดทำโดยระบบอัตโนมัติของทีม จากข้อมูลล็อตใน Odoo และอัตราการใช้จริงย้อนหลัง 12 เดือน
ตรวจสอบที่มาของตัวเลขแต่ละรายการได้ที่หน้า “ระบายของใกล้หมดอายุ” ในระบบ Demand Planning Dashboard`;

  const mailto = `mailto:${CLEAR_TO.join(',')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  openModal('ร่างอีเมลถึงผู้บริหาร', `
    <div class="form"><label style="grid-column:1/-1">ถึง<input id="clTo" value="${esc(CLEAR_TO.join(', '))}" readonly></label>
      <label style="grid-column:1/-1">หัวข้อ<input id="clSub" value="${esc(subject)}"></label></div>
    <label class="small muted" style="display:block;margin-top:8px">เนื้อหา (แก้ได้ก่อนส่ง)</label>
    <textarea id="clBodyTxt" rows="16" style="width:100%;font-size:12.5px;line-height:1.6">${esc(body)}</textarea>
    <p class="small muted" style="margin-top:6px">ระบบนี้ส่งอีเมลเองไม่ได้ — กด “เปิดโปรแกรมอีเมล” แล้วตรวจอีกครั้งก่อนกดส่งเอง
      (หรือกดคัดลอกแล้ววางใน Outlook) · ระบบจะบันทึกไว้ว่าส่งเรื่องอะไรให้ใครเมื่อไร</p>`,
    [{ label: 'ปิด', ghost: true },
     { label: '📋 คัดลอก', run: async () => {
        await navigator.clipboard.writeText($('#clSub').value + '\n\n' + $('#clBodyTxt').value);
        await api('/api/clearance/notify', { method: 'POST', body: { company: co, to: CLEAR_TO, subject: $('#clSub').value,
          value: Math.round(tot), items: rows.map(r => ({ code: r.it.code, atRisk: Math.round(r.atRisk) })) } });
        toast('คัดลอกแล้ว — วางใน Outlook ได้เลย', 4000);
      } },
     { label: '✉️ เปิดโปรแกรมอีเมล', primary: true, run: async () => {
        await api('/api/clearance/notify', { method: 'POST', body: { company: co, to: CLEAR_TO, subject: $('#clSub').value,
          value: Math.round(tot), items: rows.map(r => ({ code: r.it.code, atRisk: Math.round(r.atRisk) })) } });
        window.location.href = mailto;
      } }]);
}

/* ---------------- 📧 อีเมลสรุป โปรพิเศษ / งานพิเศษ (22 ก.ย. 2569) ----------------
   เจ้าของ: "เพิ่ม Feature ส่งเมลสำหรับ tab โปรพิเศษ และ งานพิเศษ — email.TO = louis.ns@slc-group.com, oak.ss@slc-group.com"
   dp ส่งอีเมลเองไม่ได้ (Cloudflare Worker ไม่มี mail server) → ร่างให้แล้วเปิด mailto: / คัดลอก แบบเดียวกับหน้าระบายของใกล้หมดอายุ
   ตัวเลขทุกตัวในอีเมลมาจาก promoMoney()/evTotals() ตัวเดียวกับที่โชว์บนหน้า · POST /api/notify แค่ log ว่าส่งเรื่องอะไรให้ใครเมื่อไร */
const FOCUS_TO = ['louis.ns@slc-group.com', 'oak.ss@slc-group.com'];
const MAIL_SIGN = () => `ขอแสดงความนับถือ

${BOT_FULL}
ระบบวิเคราะห์อัตโนมัติของทีม Corporate Finance and Demand Planning Management`;
function draftMailDialog({ title, to, subject, body, kind, company, scope, totals, n, editableTo = false, exportBtn = null }) {
  // 23 ก.ย. 2569: editableTo = ให้แก้ผู้รับได้ (รายงานทุกหน้า) · exportBtn = ปุ่มดาวน์โหลด Excel ในกล่องเดียวกัน (mailto แนบไฟล์ไม่ได้ ต้องแนบเอง)
  const toList = () => (editableTo ? ($('#mlTo').value || '').split(/[,;\s]+/).filter(x => /.+@.+\..+/.test(x)) : to);
  const mailto = () => `mailto:${toList().join(',')}?subject=${encodeURIComponent($('#mlSub').value)}&body=${encodeURIComponent($('#mlBody').value)}`;
  const logIt = () => api('/api/notify', { method: 'POST', body: { kind, to: toList(), company, scope, subject: $('#mlSub').value, totals, n } }).catch(() => {});
  openModal(title, `
    <div class="form"><label style="grid-column:1/-1">ถึง${editableTo ? ' <span class="small muted">(แก้ได้ · คั่นด้วย , )</span>' : ''}<input id="mlTo" value="${esc(to.join(', '))}" ${editableTo ? '' : 'readonly'}></label>
      <label style="grid-column:1/-1">หัวข้อ<input id="mlSub" value="${esc(subject)}"></label></div>
    <label class="small muted" style="display:block;margin-top:8px">เนื้อหา (แก้ได้ก่อนส่ง)</label>
    <textarea id="mlBody" rows="18" style="width:100%;font-size:12.5px;line-height:1.6">${esc(body)}</textarea>
    <p class="small muted" style="margin-top:6px">ระบบนี้ส่งอีเมลเองไม่ได้ — กด “เปิดโปรแกรมอีเมล” แล้วตรวจอีกครั้งก่อนกดส่งเอง (หรือคัดลอกไปวางใน Outlook) · ระบบบันทึกไว้ว่าส่งเรื่องอะไรให้ใครเมื่อไร</p>`,
    [{ label: 'ปิด', ghost: true },
     ...(exportBtn ? [{ label: '⇩ Excel ไว้แนบ', keep: true, run: async () => { exportBtn(); } }] : []),
     { label: '📋 คัดลอก', run: async () => { await logIt();
        try { await navigator.clipboard.writeText($('#mlSub').value + '\n\n' + $('#mlBody').value); toast('คัดลอกแล้ว — วางใน Outlook ได้เลย', 4000); }
        catch { $('#mlBody').select(); toast('เบราว์เซอร์ไม่ให้คัดลอกอัตโนมัติ — เลือกข้อความไว้ให้แล้ว กด Ctrl+C', 5000); throw new Error('คัดลอกไม่สำเร็จ'); } } },
     { label: '✉️ เปิดโปรแกรมอีเมล', primary: true, run: async () => { await logIt(); window.location.href = mailto(); } }]);
}
const thToday = () => new Date().toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' });
/** อีเมลโปรพิเศษ — camps = [{c, m}] จาก promoGrand() (ทั้งหมด) หรือ 1 แคมเปญ */
function promoMail(g, scn) {
  const one = g.camps.length === 1;
  const subject = one ? `[${BOT_NAME}] โปร ${g.camps[0].c.name} — ยอดขายคูปอง ${fmtBaht(g.sales)} · ต้องเตรียมวัสดุ ${fmtBaht(g.needVal)} · ยังขาด ${fmtBaht(g.shortVal)} (${thToday()})`
    : `[${BOT_NAME}] สรุปโปรพิเศษ ${fmt(g.n)} แคมเปญ — ยอดขายคูปอง ${fmtBaht(g.sales)} · ต้องเตรียมวัสดุ ${fmtBaht(g.needVal)} · ยังขาด ${fmtBaht(g.shortVal)} (${thToday()})`;
  const sec = ({ c, m }) => {
    const shorts = m.needs.filter(n => n.short > 0).slice(0, 12);
    return `■ ${c.name} (${COMPANY_LBL[c.company] || c.company})${c.live_date ? ' · ไลฟ์ ' + fmtDate(c.live_date) : ''}${c.sale_end ? ' · ขายได้ถึง ' + fmtDate(c.sale_end) : ''}
   • คูปองขายได้ ${fmt(m.sold)} ใบ · ใช้ไปแล้ว ${fmt(m.used)} · ยังไม่มาใช้ ${fmt(m.sold - m.used)}
   • ยอดขายคูปอง (ราคา × ขายได้) = ${fmtBaht(m.sales)}${m.salesReady ? ` (ถ้าขายหมดทุกใบ ${fmtBaht(m.salesReady)})` : ''}${m.noPrice ? ` · มี ${fmt(m.noPrice)} รายการไม่ได้ใส่ราคา` : ''}
   • วัสดุที่ต้องเตรียม ${fmt(m.skuN)} SKU มูลค่าต้นทุน ${fmtBaht(m.needVal)} (คิดที่ ${fmt(c.redeem_pct)}% ที่คาดว่าจะมาใช้ · โหมด “${PM_SCN[scn]?.label || scn}”)
   • ยังขาด ${fmt(m.shortN)} SKU มูลค่า ${fmtBaht(m.shortVal)} → แนะนำสั่งซื้อรวม ${fmtBaht(m.orderVal)}${m.unmapped ? `\n   ⚠ ยังผูกวัสดุไม่ครบ ${fmt(m.unmapped)}/${fmt(m.items)} รายการ — ตัวเลขวัสดุต่ำกว่าจริง` : ''}${m.noCost ? `\n   ⚠ ${fmt(m.noCost)} SKU ไม่มีต้นทุนในระบบ — ตัวเลขเงินต่ำกว่าจริง` : ''}` +
      (shorts.length ? `\n   ของที่ขาด: ` + shorts.map(n => `${n.it?.name || n.code} ขาด ${fmt(n.short, 1)} ${n.it?.uom || ''} → สั่ง ${fmt(n.order)} (${fmtBaht(n.order * (+n.it?.cost || 0))})`).join(' / ') + (m.shortN > 12 ? ` … และอีก ${fmt(m.shortN - 12)} SKU` : '') : '');
  };
  const body = `เรียน คุณหลุยส์ และคุณโอ๊ค

ทีม Finance and Demand Planning ขอสรุปยอดโปรพิเศษ / แคมเปญ${one ? '' : ` ที่ยังดำเนินอยู่ ${fmt(g.n)} แคมเปญ`} ณ วันที่ ${thToday()} ดังนี้

ภาพรวม
   • ยอดขายคูปองรวม (ราคา × จำนวนที่ขายได้) = ${fmtBaht(g.sales)}
   • มูลค่าวัสดุที่ต้องเตรียมไว้รองรับ (ต้นทุน) = ${fmtBaht(g.needVal)}
   • มูลค่าของที่ยังขาดเมื่อเทียบกับคงเหลือ + PO ค้าง = ${fmtBaht(g.shortVal)} (${fmt(g.shortN)} SKU)
   • มูลค่าที่ระบบแนะนำให้สั่งซื้อ (ปัดตามขั้นต่ำ/ทวีคูณของผู้ขาย) = ${fmtBaht(g.orderVal)}

รายละเอียดแต่ละแคมเปญ
${'─'.repeat(58)}
${g.camps.map(sec).join('\n\n')}
${'─'.repeat(58)}

ที่มาของตัวเลข: ยอดขายคูปอง = ราคา × จำนวนที่ขายได้ ตามที่ทีมขายรายงาน · วัสดุที่ต้องใช้ = (คูปองที่ขายแล้ว − ที่ใช้ไปแล้ว) × %ที่คาดว่าจะมาใช้ × วัสดุต่อ 1 คูปอง (รวมของพ่วง เช่น เข็ม) · ต้นทุน/คงเหลือ/PO ค้าง จาก Odoo ผ่านระบบ Demand Planning Dashboard (ตรวจย้อนรายตัวได้ที่หน้า “โปรพิเศษ / แคมเปญ”)
%ที่คาดว่าจะมาใช้เป็นค่าที่ทีมตั้งเอง ยังไม่ใช่ตัวเลขจริง — จะแม่นขึ้นเมื่อทีมอัปเดตช่อง “ใช้ไปแล้ว” สม่ำเสมอ

จึงเรียนมาเพื่อโปรดทราบ และขอขอบพระคุณครับ

${MAIL_SIGN()}`;
  draftMailDialog({ title: one ? 'ร่างอีเมลสรุปแคมเปญนี้' : 'ร่างอีเมลสรุปโปรพิเศษทั้งหมด', to: FOCUS_TO, subject, body, kind: 'PROMO_NOTIFY',
    company: one ? g.camps[0].c.company : 'ALL', scope: one ? g.camps[0].c.name : `ทุกแคมเปญที่ยังไม่จบ (${g.n})`, n: g.n,
    totals: { sales: Math.round(g.sales), needVal: Math.round(g.needVal), shortVal: Math.round(g.shortVal), orderVal: Math.round(g.orderVal), scn } });
}
/** อีเมลงานพิเศษ — g จาก evGrand() (ทั้งหมด) หรือ 1 งาน */
function eventMail(g) {
  const one = g.evs.length === 1;
  const subject = one ? `[${BOT_NAME}] งาน ${g.evs[0].ev.name} — SLC ออกเอง ${fmtBaht(g.us)} · เรียกเก็บ ${fmtBaht(g.bill)} · ยังขาด ${fmtBaht(g.shortVal)} (${thToday()})`
    : `[${BOT_NAME}] สรุปงานพิเศษ ${fmt(g.n)} งาน — SLC ออกเอง ${fmtBaht(g.us)} · เรียกเก็บ ${fmtBaht(g.bill)} · ยังขาด ${fmtBaht(g.shortVal)} (${thToday()})`;
  const sec = ({ ev, t }) => {
    const shorts = t.needs.filter(n => n.short > 0).slice(0, 12);
    return `■ ${ev.name} (${COMPANY_LBL[ev.company] || ev.company})${ev.date_start ? ' · วันงาน ' + fmtDate(ev.date_start) + (ev.date_end && ev.date_end !== ev.date_start ? ' – ' + fmtDate(ev.date_end) : '') : ''}${ev.venue ? ' · ' + ev.venue : ''}${ev.organizer ? ' · เรียกเก็บจาก: ' + ev.organizer : ''}
   • รายการของ ${fmt(t.lines)} บรรทัด · ${fmt(t.skuN)} SKU · มูลค่าวัสดุทั้งงาน (ต้นทุน) ${fmtBaht(t.needVal)}
   • SLC ออกเอง ${fmtBaht(t.us)} · เรียกเก็บ ${fmtBaht(t.bill)}${t.billDone !== t.bill ? ` (ตามใช้จริง ${fmtBaht(t.billDone)})` : ''}
   • ยังขาด ${fmt(t.shortN)} SKU มูลค่า ${fmtBaht(t.shortVal)} → แนะนำสั่งซื้อรวม ${fmtBaht(t.orderVal)}${t.noCost ? `\n   ⚠ ${fmt(t.noCost)} บรรทัดไม่มีต้นทุนในระบบ — ตัวเลขเงินต่ำกว่าจริง` : ''}${t.noSku ? `\n   ⚠ ${fmt(t.noSku)} รหัสไม่พบในระบบ` : ''}` +
      (shorts.length ? `\n   ของที่ขาด: ` + shorts.map(n => `${n.it?.name || n.code} ขาด ${fmt(n.short, 2)} ${n.it?.uom || ''} → สั่ง ${fmt(n.order)} (${fmtBaht(n.order * n.cost)})`).join(' / ') + (t.shortN > 12 ? ` … และอีก ${fmt(t.shortN - 12)} SKU` : '') : '');
  };
  const body = `เรียน คุณหลุยส์ และคุณโอ๊ค

ทีม Finance and Demand Planning ขอสรุปยอดงานพิเศษ (ประชุมวิชาการ / live demo / workshop)${one ? '' : ` ที่ยังไม่จบ ${fmt(g.n)} งาน`} ณ วันที่ ${thToday()} ดังนี้

ภาพรวม
   • ต้นทุนวัสดุที่ SLC ออกเอง = ${fmtBaht(g.us)}
   • ยอดที่จะเรียกเก็บผู้จัด/แพทย์/subject (คิดที่ต้นทุน) = ${fmtBaht(g.bill)}
   • มูลค่าวัสดุทั้งหมดที่ต้องเตรียม = ${fmtBaht(g.needVal)}
   • มูลค่าของที่ยังขาดเมื่อเทียบกับคงเหลือ + PO ค้าง = ${fmtBaht(g.shortVal)} (${fmt(g.shortN)} SKU)
   • มูลค่าที่ระบบแนะนำให้สั่งซื้อ = ${fmtBaht(g.orderVal)}

รายละเอียดแต่ละงาน
${'─'.repeat(58)}
${g.evs.map(sec).join('\n\n')}
${'─'.repeat(58)}

ที่มาของตัวเลข: จำนวนของต่อ subject/หัตถการตามใบเบิกที่บันทึกไว้ × ต้นทุนต่อหน่วยจาก Odoo · “ใครรับต้นทุน” ตามที่ระบุรายบรรทัด · ยอดเรียกเก็บคิดที่ต้นทุน ไม่ใช่ราคาขาย · ตรวจย้อนรายบรรทัดได้ที่หน้า “งานพิเศษ / Event” ในระบบ Demand Planning Dashboard

จึงเรียนมาเพื่อโปรดทราบ และขอขอบพระคุณครับ

${MAIL_SIGN()}`;
  draftMailDialog({ title: one ? 'ร่างอีเมลสรุปงานนี้' : 'ร่างอีเมลสรุปงานพิเศษทั้งหมด', to: FOCUS_TO, subject, body, kind: 'EVENT_NOTIFY',
    company: one ? g.evs[0].ev.company : 'ALL', scope: one ? g.evs[0].ev.name : `ทุกงานที่ยังไม่จบ (${g.n})`, n: g.n,
    totals: { us: Math.round(g.us), bill: Math.round(g.bill), needVal: Math.round(g.needVal), shortVal: Math.round(g.shortVal), orderVal: Math.round(g.orderVal) } });
}
/** การ์ดสรุปยอดเงินรวม (ใช้ทั้ง 2 แท็บ) — facts + breakdown ต่อบริษัท */
function grandCard(title, facts, byCo, note, btnId, btnLabel) {
  const cos = Object.entries(byCo || {});
  return `<div class="card" style="margin-bottom:12px"><div class="card-head"><h3>${title}</h3><span class="spacer"></span>
      ${btnId ? `<button class="btn planner-only" id="${btnId}">📧 ${btnLabel}</button>` : ''}</div>
    <div class="facts" style="margin-top:8px">${facts.map(f => `<div class="fact" title="${esc(f.tip || '')}"><span class="l">${esc(f.l)}</span><span class="v ${f.cls || ''}">${f.v}</span></div>`).join('')}</div>
    ${cos.length > 1 ? `<div class="small muted" style="margin-top:6px">แยกบริษัท: ${cos.map(([co, x]) => `<b>${esc(COMPANY_LBL[co] || co)}</b> ${x.fmt}`).join(' · ')}</div>` : ''}
    ${note ? `<div class="small muted" style="margin-top:4px">${note}</div>` : ''}</div>`;
}

/* ---------------- 😊 เสียงจากหน้างาน (survey 3 ชั้น + ปุ่มรายงานของขาด) ---------------- */
// **หน้านี้ viewer ต้องใช้ได้** — คนที่จะตอบคือทีมสาขา/warehouse ซึ่งเข้าด้วย PIN แบบดูอย่างเดียว
const FULL_Q = [
  ['enough', 'ของพอใช้ ไม่ขาดมือ'],
  ['ontime', 'ของมาถึงตรงเวลาที่บอก'],
  ['quality', 'ของอยู่ในสภาพดี ไม่ใกล้หมดอายุ'],
  ['comm', 'สื่อสารชัดเจน รู้ล่วงหน้าเวลาของจะขาด'],
  ['speed', 'ตอบกลับเร็วเวลามีปัญหา'],
];
const FB = { kind: 'pulse' };
/* ---------- แชร์ให้คนหน้างานกรอกเอง (19 ก.ย. 2569) ----------
   เจ้าของขอ: "ทำเป็น link ใน gg form ก็ได้ แต่คนต้องมี gmail เนอะ หาวิธีให้ user กรอกหน่อย"
   วิธีที่เลือก: **PIN ของ "หน้างาน" โดยเฉพาะ** (ดู src/pins.js) + ลิงก์ตรงมาหน้านี้ + QR ไว้แปะบอร์ด
   ทำไมไม่เปิดหน้าเว็บสาธารณะแบบไม่ต้องล็อกอิน: ต้องเจาะชั้นตรวจสิทธิ์ของทั้งระบบเพื่อฟีเจอร์เดียว
   = เปิดรูให้ทุก endpoint ในอนาคตพลาดตามได้ · PIN 6 หลักที่แปะไว้ที่บอร์ดให้ผลเหมือนกันในทางปฏิบัติ
   (ไม่ต้องมีบัญชี ไม่ต้องสมัคร ใครก็กรอกได้) แต่ยังอยู่ในกรอบเดิม และเพิกถอนได้ด้วยการเปลี่ยนเลขบรรทัดเดียว
   QR เป็นไฟล์นิ่ง public/img/feedback-qr.svg สร้างไว้ล่วงหน้าและ**ทดสอบสแกนกลับได้จริงแล้ว**
   → ถ้าเปลี่ยน URL ของเว็บ ต้องสร้าง QR ใหม่ ไม่งั้นมันจะพาไปที่เดิมเงียบๆ */
const FB_URL = 'https://demand-planning.vee-vs.workers.dev/#/feedback';
const FB_PIN_TEAM = 'หน้างาน (สาขา / คลัง)';
function shareCard() {
  if (!isPlanner()) return '';                       // คนหน้างานไม่ต้องเห็นกล่องนี้ เขามาเพื่อกรอก
  return `<details class="card share-card" style="margin-bottom:14px">
    <summary><b>🔗 แชร์ให้คนหน้างานกรอกเอง</b> <span class="small muted">— ไม่ต้องมี Gmail ไม่ต้องสมัครอะไร</span></summary>
    <div class="share-body">
      <div>
        <p class="small" style="margin:0 0 10px">ให้ทีมสาขา / คลัง / ห้องยา เปิดลิงก์นี้แล้วใส่ PIN ของ “หน้างาน” ครั้งเดียว
          — หลังจากนั้นใช้ได้ ${esc(String(12))} ชั่วโมงโดยไม่ต้องใส่ซ้ำ · PIN นี้ <b>ดูได้อย่างเดียว แก้ตัวเลขอะไรไม่ได้</b></p>
        <label class="small" style="display:block;margin-bottom:4px">ลิงก์</label>
        <div style="display:flex;gap:8px;margin-bottom:12px">
          <input id="shLink" readonly value="${esc(FB_URL)}" style="flex:1;font-size:12px">
          <button class="btn btn-sm" id="shCopy">คัดลอก</button></div>
        <label class="small" style="display:block;margin-bottom:4px">PIN ของทีม “${esc(FB_PIN_TEAM)}”</label>
        <div class="share-pin" id="shPin">••••••</div>
        <button class="btn btn-sm" id="shShow">แสดง PIN</button>
        <p class="small muted" style="margin:12px 0 0">แนะนำให้พิมพ์แปะไว้ที่บอร์ดในคลังและที่เคาน์เตอร์สาขา
          — ทุกคนใช้เลขเดียวกัน ไม่ผูกกับตัวบุคคล · ถ้าหลุดออกนอกองค์กร บอกได้ เปลี่ยนให้ใหม่ใช้เวลา 5 นาที</p>
      </div>
      <div style="text-align:center">
        <img src="/img/feedback-qr.svg" alt="QR ลิงก์หน้าเสียงจากหน้างาน" width="150" height="150"
             style="border:1px solid var(--line);border-radius:10px;padding:6px;background:#fff">
        <div class="small muted" style="margin-top:6px">สแกนแล้วเข้าหน้านี้เลย</div>
        <button class="btn btn-sm" id="shPrint" style="margin-top:8px">🖨️ พิมพ์ใบแปะบอร์ด</button>
      </div>
    </div>
  </details>`;
}
function bindShareCard(el) {
  const copy = $('#shCopy', el); if (!copy) return;
  copy.onclick = () => { const i = $('#shLink', el); i.select(); document.execCommand('copy'); toast('คัดลอกลิงก์แล้ว ✓'); };
  // PIN ซ่อนไว้ก่อน — กันคนเดินผ่านหลังจอแล้วเห็นโดยไม่ตั้งใจตอนเปิดหน้านี้ประชุม
  $('#shShow', el).onclick = async (e) => {
    try {
      const j = await api('/api/share-pin');
      $('#shPin', el).textContent = j.pin;
      e.target.remove();
    } catch (err) { toast('ดึง PIN ไม่สำเร็จ: ' + err.message, 4000); }
  };
  $('#shPrint', el).onclick = async () => {
    let pin = $('#shPin', el).textContent.trim();
    if (/^•+$/.test(pin)) { try { pin = (await api('/api/share-pin')).pin; } catch (e) { pin = '— ดู PIN ในหน้าเว็บ —'; } }
    const w = window.open('', '_blank', 'width=760,height=900');
    if (!w) return toast('เบราว์เซอร์บล็อกหน้าต่างใหม่ — อนุญาต popup ของเว็บนี้ก่อน', 5000);
    w.document.write(`<!doctype html><html lang="th"><head><meta charset="utf-8"><title>ของขาด บอกเราได้เลย</title>
      <style>body{font-family:"Noto Sans Thai",system-ui,sans-serif;text-align:center;padding:40px 30px;color:#12232a}
      h1{font-size:34px;margin:0 0 6px} p{font-size:17px;color:#4b5f66;margin:6px 0}
      .pin{font-size:56px;letter-spacing:12px;font-weight:700;margin:18px 0 4px;color:#155f70}
      img{width:280px;height:280px;margin:18px 0 6px} .u{font-size:14px;color:#7f959c;word-break:break-all}
      .foot{margin-top:26px;font-size:13px;color:#7f959c}</style></head><body>
      <h1>ของขาด? บอกเราได้เลย</h1>
      <p>สแกน QR หรือพิมพ์ลิงก์ด้านล่าง แล้วใส่ PIN — ใช้เวลาไม่เกิน 1 นาที</p>
      <img src="${location.origin}/img/feedback-qr.svg" alt="QR">
      <div class="u">${esc(FB_URL)}</div>
      <div class="pin">${esc(pin)}</div>
      <p>PIN ของทีมหน้างาน (ใส่ครั้งเดียว ใช้ได้ทั้งวัน)</p>
      <div class="foot">ทีม Corporate Finance and Demand Planning Management · ขับเคลื่อนโดย ${esc(BOT_NAME)}</div>
      </body></html>`);
    w.document.close();
    setTimeout(() => w.print(), 400);
  };
}

function viewFeedback(el) {
  // ค่าเริ่มต้นของช่องบริษัทต้องเป็นบริษัทที่ผู้ใช้กำลังดูอยู่ ไม่ใช่ตัวแรกในลิสต์
  // (19 ก.ย. 2569: เทสต์จับได้ว่าคนหน้างานอาจรายงานผิดบริษัทโดยไม่รู้ตัว)
  const cos = companies();
  const defCo = (S.f.co && S.f.co !== 'ALL' && cos.includes(S.f.co)) ? S.f.co : (cos.includes('SLC') ? 'SLC' : cos[0]);
  el.innerHTML = `
  <div class="page-head"><div><h2>เสียงจากหน้างาน 😊</h2>
    <p class="muted">สำหรับทีมสาขา ห้องยา คลัง และ Operation — บอกเราได้เลยว่าของพอใช้ไหม และถ้าของขาดจนทำงานไม่ได้ กดรายงานตรงนี้</p></div></div>
  ${shareCard()}

  <div class="card" style="border-left:4px solid var(--critical)">
    <div class="card-head"><h3>🚨 ของขาดจนทำงานไม่ได้</h3></div>
    <p class="muted">อันนี้สำคัญที่สุด — กดรายงานทันทีที่เกิด ใช้เวลาไม่เกิน 5 วินาที เราเอาไปปรับจุดสั่งซื้อให้ไม่เกิดซ้ำ</p>
    <div class="form" style="margin-top:10px">
      <label>บริษัท<select id="fbCo">${companies().map(k => `<option value="${k}"${k === defCo ? ' selected' : ''}>${esc(COMPANY_LBL[k] || k)}</option>`).join('')}</select></label>
      <label>สาขา / ที่ทำงาน<input id="fbBranch" placeholder="เช่น สาขาทองหล่อ"></label>
      <label>หน่วยงาน<select id="fbUnit"><option value="">— เลือก —</option><option>สาขา</option><option>ห้องยา</option><option>คลัง / Warehouse</option><option>Operation</option><option>อื่นๆ</option></select></label>
      <label>ของอะไรขาด<input id="fbItem" placeholder="ชื่อสินค้า หรือรหัส"></label>
      <label>ต้องใช้เท่าไร<input id="fbQty" type="number" step="0.01" placeholder="ใส่หรือไม่ใส่ก็ได้"></label>
      <label>ผลกระทบ<select id="fbImpact"><option value="">— เลือก —</option><option>เลื่อนนัดลูกค้า</option><option>ต้องใช้ของอื่นแทน</option><option>ยืมจากสาขาอื่น</option><option>ทำงานช้าลง</option><option>อื่นๆ</option></select></label>
      <label style="grid-column:1/-1">เล่าเพิ่ม<textarea id="fbNote" rows="2" placeholder="เกิดตอนไหน กระทบลูกค้ากี่คน"></textarea></label>
    </div>
    <div class="form-actions"><button class="btn btn-primary" id="fbSendSo">🚨 ส่งรายงานของขาด</button></div>
  </div>

  <div class="card" style="margin-top:14px">
    <div class="card-head"><h3>ให้คะแนนทีม Demand Planning</h3><span class="spacer"></span>
      <div class="seg" id="fbKind">
        <button data-k="pulse" class="${FB.kind === 'pulse' ? 'on' : ''}">แบบสั้น (30 วิ)</button>
        <button data-k="full" class="${FB.kind === 'full' ? 'on' : ''}">แบบเต็ม (5 หมวด)</button></div></div>
    <div id="fbSurvey"></div>
  </div>
  <p class="small muted" style="margin-top:12px">คำตอบจะถูกเก็บพร้อมชื่อทีมที่ล็อกอิน เพื่อให้ตามกลับไปคุยได้ถ้ามีเรื่องต้องแก้ — ไม่ได้เอาไปใช้ประเมินรายบุคคล</p>`;
  bindShareCard(el);
  $('#fbKind', el).addEventListener('click', e => { const k = e.target.dataset.k; if (!k) return; FB.kind = k; viewFeedback(el); });
  renderSurveyForm(el);
  $('#fbSendSo', el).onclick = async () => {
    const item = $('#fbItem', el).value.trim();
    if (!item) return toast('ยังไม่ได้บอกว่าของอะไรขาด', 4000);
    try {
      await api('/api/feedback/stockout', { method: 'POST', body: {
        company: $('#fbCo', el).value, branch: $('#fbBranch', el).value.trim(), unit: $('#fbUnit', el).value,
        item_name: item, qty_needed: $('#fbQty', el).value || null, impact: $('#fbImpact', el).value, note: $('#fbNote', el).value.trim(),
      } });
      $('#fbItem', el).value = ''; $('#fbQty', el).value = ''; $('#fbNote', el).value = '';
      openModal('ส่งแล้ว ขอบคุณมาก 🙏', '<p>ทีม Demand Planning เห็นเรื่องนี้แล้ว และจะเอาไปปรับจุดสั่งซื้อให้ไม่เกิดซ้ำ</p>', [{ label: 'ตกลง', primary: true }]);
    } catch (e) { toast('ส่งไม่สำเร็จ: ' + e.message, 5000); }
  };
}
function renderSurveyForm(el) {
  const box = $('#fbSurvey', el);
  const scale = id => `<input type="range" min="0" max="10" step="1" value="8" id="${id}" class="score-range">
    <output for="${id}" class="score-out">8</output>`;
  box.innerHTML = FB.kind === 'pulse'
    ? `<div class="sv-row"><label for="svAll"><b>เดือนนี้ของพอใช้ไหม</b> <span class="muted">(0 = ขาดตลอด · 10 = พอใช้ตลอด)</span></label>${scale('svAll')}</div>
       <div class="form"><label style="grid-column:1/-1">อยากให้แก้อะไรมากที่สุด 1 เรื่อง<textarea id="svComment" rows="2"></textarea></label></div>
       <div class="form-actions"><button class="btn btn-primary" id="svSend">ส่งคะแนน</button></div>`
    : `${FULL_Q.map(([k, q]) => `<div class="sv-row"><label for="sv_${k}">${esc(q)}</label>${scale('sv_' + k)}</div>`).join('')}
       <div class="form"><label style="grid-column:1/-1">ความเห็นเพิ่มเติม<textarea id="svComment" rows="3"></textarea></label></div>
       <div class="form-actions"><button class="btn btn-primary" id="svSend">ส่งแบบประเมิน</button></div>`;
  $$('.score-range', box).forEach(r => r.oninput = () => { r.nextElementSibling.textContent = r.value; });
  $('#svSend', box).onclick = async () => {
    const body = { company: $('#fbCo', el).value, branch: $('#fbBranch', el).value.trim(), unit: $('#fbUnit', el).value,
      kind: FB.kind, comment: $('#svComment', box).value.trim() };
    if (FB.kind === 'pulse') body.score = +$('#svAll', box).value;
    else body.scores = Object.fromEntries(FULL_Q.map(([k]) => [k, +$('#sv_' + k, box).value]));
    try {
      await api('/api/feedback/survey', { method: 'POST', body });
      openModal('ขอบคุณครับ 🙏', '<p>บันทึกคะแนนแล้ว — ทีมเอาไปดูคู่กับตัวเลขของจริงของสาขาคุณ ว่าตรงกันไหม</p>', [{ label: 'ตกลง', primary: true }]);
      renderSurveyForm(el);
    } catch (e) { toast('ส่งไม่สำเร็จ: ' + e.message, 5000); }
  };
}

const PM = { data: null, camp: null, loading: false, sel: new Set(), q: '', seeding: false, scn: 'proj', pctTmp: {} };

async function loadPromo(force = false) {
  if (PM.data && !force) return PM.data;
  PM.data = await api('/api/promo');
  return PM.data;
}
const pmItems = id => (PM.data?.items || []).filter(x => x.campaign_id === id);
const pmSkus = id => (PM.data?.skus || []).filter(x => x.item_id === id);
const pmOutstanding = it => Math.max(0, (+it.coupons_sold || 0) - (+it.coupons_used || 0));

// แถวใน S.rows ของ SKU นั้น (ใช้ตัวเลขชุดเดียวกับหน้ารายการ SKU — ห้ามคำนวณเอง กฎข้อ 1)
const pmRow = (company, code) => S.rows.find(x => x.it.code === code && (x.it.company || 'SLC') === (company || 'SLC'));

/**
 * ความต้องการวัสดุของแคมเปญหนึ่ง
 * ต้องใช้ = Σ ทุกรายการ [ (ขาย − ใช้ไปแล้ว) × %ที่คาดว่าจะมาใช้ × วัสดุต่อ 1 คูปอง ]
 * คืน [{company, code, it, r, need, from:[{item_name, coupons, qty_per, qty}], have, po, short}]
 */
/** ป้ายสรุปว่าของพอไหมสำหรับโปรนี้ — ต้องแยกให้ออกว่า "พอเพราะมีของจริง" กับ "พอเพราะนับ PO ที่ยังไม่มาถึงด้วย" */
function pmVerdict(n) {
  if (!n.it) return '<span class="tag tag-crit">ไม่รู้จักรหัสนี้</span>';
  if (n.short > 0) {
    const cover = n.need > 0 ? (n.have + n.po) / n.need : 1;
    return `<span class="tag tag-crit">ไม่พอ</span>
      <div class="small muted">มีอยู่ ${fmt(cover * 100)}% ของที่ต้องใช้</div>`;
  }
  if (n.have < n.need) return `<span class="tag tag-warn">พอ ถ้า PO มาทัน</span>
    <div class="small muted">ของในมือ ${fmt(n.have, 1)} ยังไม่ถึง ${fmt(n.need, 1)} — ต้องรอของที่สั่งไว้</div>`;
  return '<span class="tag tag-ok">พอ</span>';
}

/* ==========================================================================
   📈 คาดยอดขายคูปองถึงวันจบโปร — กัน "Over demand" (21 ก.ย. 2569)
   --------------------------------------------------------------------------
   เจ้าของ: "โปรนี้สิ้นสุด 31/12/2026 แต่มีสินค้าบางตัวขายดีจนจะหมดแล้ว มีความเสี่ยงที่จะ Over demand
            เอาตัวแปรนี้เข้าไปคำนวณรวมด้วยได้ไหม"

   เดิมคิดจาก "คูปองที่ขายไปแล้ว" อย่างเดียว → ถ้ายังขายต่อได้ถึง 31 ธ.ค. ของที่ต้องเตรียมจะต่ำกว่าความจริง
   ตอนนี้คิดได้ 3 แบบ (ปุ่มเลือกเหนือตาราง · ค่าเริ่มต้น = คาดการณ์):
     sold = ขายไปแล้วจริงเท่านั้น (แบบเดิม)
     proj = ขายแล้ว + ความเร็วขายหลังไลฟ์ × วันที่เหลือจนจบโปร (ไม่เกินคูปองที่พร้อมขาย)
     max  = ถ้าคูปองขายหมดทุกใบ (เพดานความเสี่ยง)

   ⚠️ ห้ามใช้ความเร็วของ "วันไลฟ์" มาคูณ — ไลฟ์ 4 ชม. ขายได้ 375 ใบ ถ้าเอามาคูณ 100 วันจะได้ 37,500 ใบ
      ความเร็วต้องมาจาก "หลังไลฟ์" เท่านั้น = ยอดสะสมจุดล่าสุด − จุดวันไลฟ์ (promo_sales_log)
      ซึ่งจะมีได้ก็ต่อเมื่อมีคนอัปเดตยอด "ขายได้" หลังวันไลฟ์อย่างน้อย 1 ครั้ง
   ⚠️ ยังไม่มีความเร็ว แต่ขายไปแล้ว ≥ PM_RISK_ST → ในโหมด "คาดการณ์" ถือว่า "จะขายหมด" (ข้อสมมติ ต้องบอกบนจอ)
      ถ้าไม่ทำแบบนี้ โหมดคาดการณ์จะเท่ากับแบบเดิมทุกตัวจนกว่าจะมีคนอัปเดตยอด ซึ่งคือช่วงที่เสี่ยงที่สุดพอดี
   ========================================================================== */
const PM_RISK_ST = 0.7;                 // ขายไป ≥ 70% ของคูปองที่พร้อมขาย = เสี่ยงขายหมด
const PM_SCN = {
  sold: { label: 'ขายแล้วจริง', hint: 'นับเฉพาะคูปองที่ขายไปแล้ว (แบบเดิม)' },
  proj: { label: 'คาดการณ์ถึงวันจบโปร', hint: 'ขายแล้ว + ที่คาดว่าจะขายได้อีกจนจบโปร' },
  max:  { label: 'ถ้าขายหมดทุกใบ', hint: 'เพดานความเสี่ยง — คูปองที่พร้อมขายทั้งหมดถูกขายและมาใช้' },
};
const pmToday = () => PM.data?.today || new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const pmDays = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

/** ความเร็วขายหลังไลฟ์ + ยอดที่คาดว่าจะขายได้ถึงวันจบโปร ของรายการหนึ่ง */
function pmPace(it, camp) {
  const sold = +it.coupons_sold || 0, ready = +it.coupons_ready || 0;
  const today = pmToday(), end = camp?.sale_end || null;
  const daysLeft = end ? Math.max(0, pmDays(today, end)) : null;
  const live = camp?.live_date || null;
  const pts = (PM.data?.sales || []).filter(x => x.item_id === it.id && (!live || x.d >= live))
    .sort((a, b) => a.d < b.d ? -1 : 1);
  let v = null, span = 0;
  if (pts.length >= 2) {
    const a = pts[0], b = pts[pts.length - 1];
    span = pmDays(a.d, b.d);
    if (span >= 1) v = Math.max(0, (+b.sold - +a.sold) / span);
  }
  const st = ready > 0 ? sold / ready : null;
  const left = Math.max(0, ready - sold);
  let proj = sold, basis = 'sold';
  if (ready > 0 && left === 0) { proj = sold; basis = 'soldout'; }
  else if (v !== null && daysLeft !== null) { proj = Math.min(ready || Infinity, sold + v * daysLeft); basis = 'pace'; }
  else if (st !== null && st >= PM_RISK_ST && daysLeft !== null && daysLeft > 0) { proj = ready; basis = 'assume'; }
  const outDate = v > 0 && left > 0 ? new Date(Date.parse(today) + Math.ceil(left / v) * 864e5).toISOString().slice(0, 10) : null;
  const risk = ready > 0 && (left === 0 || proj >= ready * 0.95 || (st !== null && st >= PM_RISK_ST));
  return { sold, ready, st, v, span, pts: pts.length, daysLeft, end, proj, basis, outDate, risk,
           outBeforeEnd: !!(outDate && end && outDate <= end) };
}
/** จำนวนคูปองที่ใช้คำนวณตามโหมดที่เลือก */
function pmCoupons(it, camp, scn) {
  const p = pmPace(it, camp);
  const base = scn === 'max' ? Math.max(p.sold, p.ready) : scn === 'proj' ? Math.max(p.sold, p.proj) : p.sold;
  return { n: Math.max(0, base - (+it.coupons_used || 0)), p };
}

/**
 * ความต้องการวัสดุของแคมเปญหนึ่ง (สูตรเดียวของหน้านี้ — ห้ามเขียนซ้ำที่อื่น)
 * ต้องใช้ = Σ ทุกรายการ [ (คูปองตามโหมด − ใช้ไปแล้ว) × %ที่คาดว่าจะมาใช้ × วัสดุต่อ 1 คูปอง ]
 * โหมด (scn): 'sold' ขายแล้วจริง · 'proj' คาดการณ์ถึงวันจบโปร · 'max' ถ้าขายหมดทุกใบ
 */
function promoNeeds(camp, scn = PM.scn || 'proj') {
  if (!camp) return [];
  const pct = (+camp.redeem_pct || 0) / 100;
  const map = new Map();
  for (const it of pmItems(camp.id)) {
    const { n: coupons, p } = pmCoupons(it, camp, scn);
    const expect = coupons * pct;
    for (const s of pmSkus(it.id)) {
      const co = s.company || camp.company || 'SLC';
      const k = `${co}|${s.code}`;
      const qty = expect * (+s.qty_per || 0);
      const cur = map.get(k) || { company: co, code: s.code, need: 0, from: [] };
      cur.need += qty;
      cur.from.push({ item_name: it.item_name, coupons, qty_per: +s.qty_per || 0, qty,
        sold: p.sold, extra: Math.max(0, coupons - pmOutstanding(it)), basis: scn === 'sold' ? 'sold' : scn === 'max' ? 'max' : p.basis });
      map.set(k, cur);
    }
  }
  // 🔗 ของพ่วง (21 ก.ย. 2569): วัสดุที่ผูกไว้ว่าต้องใช้คู่กัน (ปากกา → เข็ม) เติมให้เองจากตารางของพ่วง
  // ห้ามเติมซ้อน: ของพ่วงของของพ่วงไม่ไล่ต่อ (กันวนลูป) · แถวที่เกิดจากของพ่วงมี from[].via บอกที่มา
  for (const v of [...map.values()]) {
    for (const c of compOf(v.company, v.code)) {
      const k = `${v.company}|${c.comp_code}`;
      const qty = v.need * (+c.ratio || 0);
      if (!(qty > 0)) continue;
      const cur = map.get(k) || { company: v.company, code: c.comp_code, need: 0, from: [] };
      cur.need += qty;
      const aName = pmRow(v.company, v.code)?.it?.name || v.code;
      cur.from.push({ item_name: aName, coupons: 0, qty_per: +c.ratio || 0, qty, via: aName, base: v.need, sold: 0, extra: 0, basis: 'comp' });
      map.set(k, cur);
    }
  }
  const out = [];
  for (const v of map.values()) {
    const row = pmRow(v.company, v.code);
    const r = row?.r || {};
    const have = +r.available || 0, po = +r.po || 0;
    const short = Math.max(0, v.need - have - po);
    // จำนวนที่แนะนำให้สั่งจริง = ของที่ขาด ปัดขึ้นตามขั้นต่ำ/ทวีคูณของผู้ขาย (ตัวเดียวกับที่หน้าอื่นใช้)
    out.push({ ...v, it: row?.it || null, r, have, po, short,
      key: row ? `${row.it.company || 'SLC'}|${row.it.whs}|${row.it.code}` : null,
      order: row?.it ? orderRound(row.it, short) : Math.ceil(short) });
  }
  out.sort((a, b) => b.short - a.short || b.need - a.need);
  return out;
}
/** 💰 ยอดเงินของแคมเปญ 1 ตัว (22 ก.ย. 2569 — เจ้าของ: "sum ยอด amount ให้หน่อยว่าเท่าไร ใน tab โปรพิเศษ") — คิดที่เดียว
 *  sales = Σ ราคา × ขายได้ (ยอดขายคูปอง — ตัวเลขที่ทีมขายรายงาน) · salesReady = Σ ราคา × พร้อมขาย (เพดานถ้าขายหมด)
 *  needVal/shortVal/orderVal = Σ ต้องใช้/ขาด/AI แนะนำสั่ง × ต้นทุน ตามโหมด scn (ใช้ promoNeeds() ตัวเดิม ไม่มีสูตรที่สอง) · noPrice = รายการที่ไม่มีราคา */
function promoMoney(camp, scn = PM.scn || 'proj') {
  const its = pmItems(camp.id);
  const sales = its.reduce((a, x) => a + (x.price === null || x.price === undefined ? 0 : (+x.price || 0) * (+x.coupons_sold || 0)), 0);
  const salesReady = its.reduce((a, x) => a + (x.price === null || x.price === undefined ? 0 : (+x.price || 0) * (+x.coupons_ready || 0)), 0);
  const needs = promoNeeds(camp, scn);
  const cost = n => +n.it?.cost || 0;
  const needVal = needs.reduce((a, n) => a + n.need * cost(n), 0);
  const shortVal = needs.reduce((a, n) => a + n.short * cost(n), 0);
  const orderVal = needs.reduce((a, n) => a + (n.short > 0 ? n.order * cost(n) : 0), 0);
  return { sales, salesReady, needs, needVal, shortVal, orderVal, noPrice: its.filter(x => x.price === null || x.price === undefined).length,
    noCost: needs.filter(n => n.it && !cost(n)).length, noSku: needs.filter(n => !n.it).length, skuN: needs.length, shortN: needs.filter(n => n.short > 0).length,
    sold: its.reduce((a, x) => a + (+x.coupons_sold || 0), 0), used: its.reduce((a, x) => a + (+x.coupons_used || 0), 0), unmapped: its.filter(x => !pmSkus(x.id).length).length, items: its.length };
}
/** รวมทุกแคมเปญที่ยังไม่จบ — {n, sales, needVal, shortVal, orderVal, byCo, camps:[{c, m}]} */
function promoGrand(cs, scn = PM.scn || 'proj', includeDone = false) {
  const g = { n: 0, sales: 0, salesReady: 0, needVal: 0, shortVal: 0, orderVal: 0, noCost: 0, unmapped: 0, shortN: 0, byCo: {}, camps: [] };
  for (const c of cs) {
    if (!includeDone && c.status === 'done') continue;
    const m = promoMoney(c, scn); g.camps.push({ c, m }); g.n++;
    const co = g.byCo[c.company || 'SLC'] || (g.byCo[c.company || 'SLC'] = { n: 0, sales: 0, needVal: 0, shortVal: 0, orderVal: 0 });
    for (const k of ['sales', 'salesReady', 'needVal', 'shortVal', 'orderVal']) { g[k] += m[k]; if (k in co) co[k] += m[k]; }
    co.n++; g.noCost += m.noCost; g.unmapped += m.unmapped; g.shortN += m.shortN;
  }
  return g;
}
/** กล่องใน drawer ของ SKU: ตัวนี้มีโปรที่จองวัสดุไว้อยู่ไหม (21 ก.ย. 2569)
 *  เหตุ: เจ้าของกดชื่อสินค้าจากหน้าโปรมาดู ROP แล้ว drawer ขึ้น "ไว้ใจได้" ทั้งที่หน้าโปรบอก "ไม่พอ"
 *  เพราะ ROP / แนะนำสั่ง ในหน้า SKU คิดจากการใช้ปกติ ไม่รวมคูปองที่ขายไปแล้ว (ตั้งใจแยก — ดู CLAUDE.md หัวข้อโปรพิเศษ)
 *  → ต้องบอกให้เห็นตรงนี้ ไม่งั้นจะอ่านขัดกันเอง · ใช้ promoNeeds() ตัวเดียวกับหน้าโปร ไม่มีสูตรที่สอง */
function promoDrawerNote(it) {
  if (!PM.data?.campaigns?.length) return '';
  const co = it.company || 'SLC', scn = PM_SCN[PM.scn] ? PM.scn : 'proj';
  const hits = [];
  for (const c of PM.data.campaigns) {
    if (c.status === 'done' || (c.company || 'SLC') !== co) continue;
    const n = promoNeeds(c, scn).find(x => x.code === it.code && x.company === co);
    if (n && n.need > 0) hits.push({ c, n });
  }
  if (!hits.length) return '';
  const need = hits.reduce((a, h) => a + h.n.need, 0), short = Math.max(...hits.map(h => h.n.short));
  return `<div class="callout ${short > 0 ? 'warn' : ''}" style="margin:10px 0">
    🎁 <b>มีโปรที่จองวัสดุตัวนี้ไว้ ${fmt(need, 1)} ${esc(it.uom || '')}</b> (โหมด “${esc(PM_SCN[scn].label)}”) —
    ${hits.map(h => `${esc(h.c.name)}: ${fmt(h.n.need, 1)}${h.n.short > 0 ? ` <span class="bad">ขาด ${fmt(h.n.short, 1)}</span>` : ''}`).join(' · ')}
    <div class="small muted">ROP / จุดสั่ง / แนะนำสั่ง ในหน้านี้คิดจาก<b>การใช้ปกติ</b> ยังไม่รวมคูปองโปร — ต้องดูสองส่วนนี้คู่กัน
    (ของที่ขาดเพราะโปรส่งเข้าคิว PR ได้จากหน้าโปรพิเศษ)</div></div>`;
}
/** ช่อง "คาดขายถึงวันจบโปร" ในตารางรายการ */
function pmPaceCell(p) {
  if (!p.ready) return '<span class="muted">ไม่ได้ใส่จำนวนพร้อมขาย</span>';
  const stTxt = `ขายไป <b>${fmt((p.st || 0) * 100)}%</b>`;
  if (p.basis === 'soldout') return `<span class="tag tag-crit">ขายหมดแล้ว</span>`;
  const riskTag = p.risk ? ' <span class="tag tag-crit">เสี่ยงขายหมด</span>' : '';
  if (p.basis === 'pace') return `${stTxt}${riskTag}<div class="small">ขายเพิ่ม ~${fmt(p.v, 1)} ใบ/วัน → คาด <b>${fmt(p.proj)}</b> ใบ</div>` +
    (p.outBeforeEnd ? `<div class="small bad">คาดขายหมด ~${fmtDate(p.outDate)} (ก่อนจบโปร)</div>` : '');
  if (p.daysLeft === null) return `${stTxt}${riskTag}<div class="small muted">ยังไม่ได้ใส่วันจบโปร</div>`;
  if (p.basis === 'assume') return `${stTxt}${riskTag}<div class="small muted">ยังไม่รู้ความเร็วขายหลังไลฟ์ → สมมติว่าขายหมด ${fmt(p.ready)} ใบ</div>`;
  return `${stTxt}<div class="small muted">ยังไม่รู้ความเร็วขายหลังไลฟ์ — อัปเดตยอดขายอีกครั้งเพื่อคาดการณ์</div>`;
}
/** ป้ายที่มาของจำนวนคูปองในตาราง — ต้องบอกเสมอว่าเป็นของจริงหรือข้อสมมติ (กฎที่มาที่ไป) */
function pmBasisTxt(f) {
  if (f.basis === 'pace') return ` <span class="tag tag-warn" title="ขายแล้ว ${fmt(f.sold)} + คาดขายเพิ่มจากความเร็วหลังไลฟ์">+${fmt(f.extra)} คาดขายเพิ่ม</span>`;
  if (f.basis === 'assume') return ` <span class="tag tag-warn" title="ยังไม่มีข้อมูลความเร็วขายหลังไลฟ์ แต่ขายไปแล้วเกิน ${PM_RISK_ST * 100}% จึงสมมติว่าจะขายหมด">+${fmt(f.extra)} สมมติขายหมด</span>`;
  if (f.basis === 'max') return f.extra ? ` <span class="tag tag-crit" title="ถ้าคูปองที่เหลือขายหมดทุกใบ">+${fmt(f.extra)} ถ้าขายหมด</span>` : '';
  return '';
}

const PM_SEED_LUMIE = {
  company: 'Lumie', name: 'LUMIÉ LIVE FESTIVAL', channel: 'TikTok LIVE', live_date: '2026-09-18', sale_end: '2026-12-31',
  note: 'ยอดรวม ฿2,613,411 · ไลฟ์ 4 ชม. 10 นาที · คูปองพร้อมขาย 5,081 ขายได้ 1,416 (sell-through 27.9%) — ตัวเลขจากสรุปยอดขายของทีม Lumie',
  items: [
    { item_name: 'Ultraformer III 150 Shot + Botox 10 Unit', price: 3599, coupons_ready: 500, coupons_sold: 375 },
    { item_name: 'WEGOMIE', price: 790, coupons_ready: 500, coupons_sold: 354 },
    { item_name: 'Botox เกาหลี 10 Units', price: 999, coupons_ready: 500, coupons_sold: 249 },
    { item_name: 'Unnie Eyes Size S', price: 7499, coupons_ready: 500, coupons_sold: 152 },
    { item_name: 'Ultraformer III 150 Shot', price: 2999, coupons_ready: 500, coupons_sold: 86 },
    { item_name: 'V-Fat 5CC', price: 9, coupons_ready: 81, coupons_sold: 81, note: 'คูปองดึงทราฟฟิก ขายหมดเกลี้ยง' },
    { item_name: 'LUMIÉJAROL', price: 1999, coupons_ready: 500, coupons_sold: 58 },
    { item_name: 'Lumie Push Blink', price: 999, coupons_ready: 500, coupons_sold: 28 },
    { item_name: 'Lumie Glow / Lumie White 1/2 dose', price: 1999, coupons_ready: 500, coupons_sold: 19 },
    { item_name: 'Lip Fit 1 cc', price: 5999, coupons_ready: 500, coupons_sold: 11 },
    { item_name: 'Filler 1 cc', price: 5999, coupons_ready: 500, coupons_sold: 3 },
  ],
};

function viewPromo(el) {
  el.innerHTML = `
  <div class="page-head"><div><h2>โปรพิเศษ / แคมเปญ 🎁</h2>
    <p class="muted">ของที่ “ขายไปแล้วแต่ยังไม่ได้ใช้” — คูปองไลฟ์/โปรที่ลูกค้าจะทยอยมาใช้ แปลงเป็นวัสดุที่ต้องเตรียมไว้</p></div>
  </div>
  <div class="callout" style="margin-bottom:14px">
    <b>หน้านี้ไม่ใช่การพยากรณ์</b> — เป็นการคำนวณตรงจากจำนวนคูปองจริง:
    <code>(คูปองที่ขาย − ที่ใช้ไปแล้ว) × %ที่คาดว่าจะมาใช้ × วัสดุต่อ 1 คูปอง</code><br>
    โมเดล AI มองไม่เห็นของพวกนี้ เพราะมันเรียนจากการเบิกย้อนหลัง จะรู้ก็ต่อเมื่อลูกค้ามา redeem แล้ว — ซึ่งตอนนั้นของขาดไปแล้ว
  </div>
  <div id="pmBody"><div class="card"><p class="muted">กำลังโหลด…</p></div></div>`;
  renderPromo(el);
}

async function renderPromo(el) {
  const body = $('#pmBody', el);
  try { await loadPromo(); } catch (e) { body.innerHTML = `<div class="card"><p class="bad">โหลดไม่สำเร็จ: ${esc(e.message)}</p></div>`; return; }
  const camp = PM.camp ? (PM.data.campaigns || []).find(c => c.id === PM.camp) : null;
  if (!camp) return renderPromoList(el, body);
  renderPromoCamp(el, body, camp);
}

function renderPromoList(el, body) {
  const cs = PM.data.campaigns || [];
  const hasLumieSeed = cs.some(c => c.name === PM_SEED_LUMIE.name && c.live_date === PM_SEED_LUMIE.live_date);
  // ⚠️ 19 ก.ย. 2569 (รอบเย็น) เจ้าของถามว่า "ฉันต้องกดเองใช่ไหม ใส่ไอ Lumie Live ให้หน่อยสิ"
  // → ถ้าหน้านี้ยังว่างเปล่าทั้งหน้า และผู้ใช้เป็น planner ให้สร้างไลฟ์ 18 ก.ย. ให้เลยครั้งเดียว
  // เงื่อนไขเข้มไว้ก่อน: ต้อง **ไม่มีแคมเปญใดๆ เลย** ถึงจะสร้าง — ถ้าเคยมีแล้วผู้ใช้ลบทิ้งเอง จะไม่ยัดกลับมาให้
  // (ฝั่งเซิร์ฟเวอร์กันซ้ำอีกชั้นด้วย settings.promoSeeded — กดสองเครื่องพร้อมกันก็ได้แคมเปญเดียว)
  if (!cs.length && isPlanner() && !PM.seeding && !PM.data?.seeded) {
    PM.seeding = true;
    api('/api/promo/seed', { method: 'POST', body: PM_SEED_LUMIE })
      .then(async j => {
        if (!j.created) return;
        await loadPromo(true);
        toast('ใส่ข้อมูลไลฟ์ LUMIÉ 18 ก.ย. ให้แล้ว — แก้หรือลบได้ตามสบาย', 5000);
        renderPromo(el);
      })
      .catch(() => { /* สร้างไม่ได้ก็ยังมีปุ่มให้กดเองอยู่ */ })
      .finally(() => { PM.seeding = false; });
  }
  const scnL = PM_SCN[PM.scn] ? PM.scn : 'proj';
  const g = promoGrand(cs, scnL);
  const grand = cs.length ? grandCard(`💰 รวมทุกแคมเปญที่ยังไม่จบ <span class="muted">${fmt(g.n)} แคมเปญ · โหมด “${esc(PM_SCN[scnL].label)}”</span>`, [
      { l: 'ยอดขายคูปอง (ราคา × ขายได้)', v: fmtBaht(g.sales), tip: 'Σ ราคา × จำนวนคูปองที่ขายได้ ทุกรายการ' },
      { l: 'มูลค่าวัสดุที่ต้องเตรียม', v: fmtBaht(g.needVal), tip: 'Σ ต้องใช้ × ต้นทุน/หน่วย (คูณ % ที่คาดว่าจะมาใช้แล้ว)' },
      { l: 'มูลค่าของที่ยังขาด', v: fmtBaht(g.shortVal), cls: g.shortVal > 0 ? 'bad' : '', tip: 'Σ (ต้องใช้ − คงเหลือ − PO ค้าง) × ต้นทุน' },
      { l: 'AI แนะนำให้สั่ง (มูลค่า)', v: fmtBaht(g.orderVal), tip: 'Σ จำนวนที่แนะนำสั่ง (ปัด MOQ/ทวีคูณ) × ต้นทุน' }],
    Object.fromEntries(Object.entries(g.byCo).map(([co, x]) => [co, { fmt: `ขาย ${fmtBaht(x.sales)} · วัสดุ ${fmtBaht(x.needVal)} · ขาด ${fmtBaht(x.shortVal)}` }])),
    `${g.unmapped ? `⚠ ยังผูกวัสดุไม่ครบ ${fmt(g.unmapped)} รายการ (ตัวเลขวัสดุต่ำกว่าจริง) · ` : ''}${g.noCost ? `⚠ ${fmt(g.noCost)} SKU ไม่มีต้นทุน · ` : ''}ตัวเลขเดียวกับในแต่ละแคมเปญ — กดเข้าไปดูที่มารายตัว`,
    'pmMailAll', 'ส่งอีเมลสรุปทั้งหมด') : '';
  body.innerHTML = `
  ${grand}
  <div class="card-head" style="margin-bottom:10px">
    <button class="btn btn-primary planner-only" id="pmAdd">＋ เพิ่มแคมเปญ</button>
    ${hasLumieSeed ? '' : `<button class="btn planner-only" id="pmSeed" title="สร้างแคมเปญจากสรุปยอดขายไลฟ์ LUMIÉ วันที่ 18 ก.ย. 2569 พร้อมรายการทั้ง 11 ตัว">⚡ เริ่มจากไลฟ์ LUMIÉ 18 ก.ย.</button>`}
  </div>
  ${cs.length ? `<div class="grid-2">${cs.map(c => {
    const its = pmItems(c.id);
    const sold = its.reduce((a, x) => a + (+x.coupons_sold || 0), 0);
    const used = its.reduce((a, x) => a + (+x.coupons_used || 0), 0);
    const mapped = its.filter(x => pmSkus(x.id).length).length;
    const needs = promoNeeds(c), shortN = needs.filter(n => n.short > 0).length;
    const m = promoMoney(c, scnL);
    return `<div class="card pm-camp" data-id="${c.id}" style="cursor:pointer">
      <h3>${esc(c.name)} <span class="chip">${esc(COMPANY_LBL[c.company] || c.company)}</span>${c.status === 'done' ? ' <span class="chip">จบแล้ว</span>' : ''}</h3>
      <p class="muted">${esc(c.channel || '')}${c.live_date ? ' · ' + fmtDate(c.live_date) : ''}</p>
      <div class="facts" style="margin-top:8px">
        <div class="fact"><span class="l">คูปองที่ขายได้</span><span class="v">${fmt(sold)}</span></div>
        <div class="fact"><span class="l">ใช้ไปแล้ว</span><span class="v">${fmt(used)}</span></div>
        <div class="fact"><span class="l">ยังไม่มาใช้</span><span class="v">${fmt(sold - used)}</span></div>
        <div class="fact"><span class="l">SKU ที่จะขาด</span><span class="v ${shortN ? 'bad' : ''}">${fmt(shortN)}</span></div>
        <div class="fact" title="Σ ราคา × ขายได้"><span class="l">ยอดขายคูปอง</span><span class="v">${fmtBaht(m.sales)}</span></div>
        <div class="fact" title="Σ ต้องใช้ × ต้นทุน"><span class="l">มูลค่าวัสดุที่ต้องเตรียม</span><span class="v">${fmtBaht(m.needVal)}</span></div>
        <div class="fact" title="Σ ขาด × ต้นทุน"><span class="l">มูลค่าที่ขาด</span><span class="v ${m.shortVal > 0 ? 'bad' : ''}">${fmtBaht(m.shortVal)}</span></div>
      </div>
      <p class="muted" style="margin-top:8px">ผูกวัสดุแล้ว ${fmt(mapped)}/${fmt(its.length)} รายการ${mapped < its.length ? ' — ที่เหลือยังคำนวณไม่ได้' : ''}</p>
    </div>`;
  }).join('')}</div>`
    : `<div class="card"><p class="muted">ยังไม่มีแคมเปญ — กด “เพิ่มแคมเปญ” หรือเริ่มจากไลฟ์ LUMIÉ ที่เตรียมไว้ให้</p></div>`}`;
  $$('.pm-camp', body).forEach(c => c.onclick = () => { PM.camp = +c.dataset.id; renderPromo(el); });
  $('#pmMailAll', body)?.addEventListener('click', () => promoMail(g, scnL));
  $$('.planner-only', body).forEach(x => x.classList.toggle('hidden', !isPlanner()));
  const add = $('#pmAdd', body); if (add) add.onclick = () => promoCampDialog(el, null);
  const seed = $('#pmSeed', body);
  if (seed) seed.onclick = () => openModal('เริ่มจากไลฟ์ LUMIÉ 18 ก.ย. 2569',
    `<p>จะสร้างแคมเปญ <b>${esc(PM_SEED_LUMIE.name)}</b> ของ <b>Lumie</b> พร้อมรายการ <b>11 ตัว</b> และจำนวนคูปองที่ขายได้จริงจากสรุปยอดขายของทีม (รวม 1,416 ใบ)</p>
     <p class="muted">หลังสร้างแล้วต้องผูกว่า “1 คูปอง = วัสดุอะไรกี่หน่วย” เองอีกทีถึงจะคำนวณของที่ต้องเตรียมได้</p>`,
    [{ label: 'ยกเลิก', ghost: true }, { label: 'สร้างเลย', primary: true, run: async () => {
      await api('/api/promo/campaign', { method: 'POST', body: PM_SEED_LUMIE });
      await loadPromo(true); toast('สร้างแคมเปญแล้ว'); renderPromo(el);
    } }]);
}

/* ==========================================================================
   🔎 ผูกวัสดุอัตโนมัติจาก BOM  (19 ก.ย. 2569 รอบดึก)
   --------------------------------------------------------------------------
   เจ้าของขอ: "ตรงผูกวัสดุ ให้ auto ผูก SKU ที่ใช้เลย ดูจาก BOM นั่นแหละ"

   ⚠️ ทำเป็น "เสนอแล้วให้คนกดยืนยัน" ไม่ใช่ผูกให้เองเงียบๆ — และนี่ไม่ใช่การดื้อ แต่เพราะข้อมูลจริงบอกแบบนั้น
   ตรวจกับ BOM จริง 1,708 เมนูแล้ว (19 ก.ย. 2569):
     · `Ultraformer` `Unnie` `LUMIÉJAROL` `Lip Fit` → **ไม่มีในบอมเลยสักเมนู** (BOM ชุดนี้เป็นเมนูฝั่ง SLC)
     · `Botox` เจอ **72 เมนู** · `Filler` 58 · `White` 73 — เจอเยอะไม่ได้แปลว่าเดาถูก
   ถ้าผูกให้เองเงียบๆ ตัวเลข "ของที่ต้องเตรียม" จะผิดโดยไม่มีใครรู้ แล้วไปโผล่เป็นใบสั่งซื้อจริง
   → จับคู่ให้ + เรียงตามคะแนน + โชว์ว่าจะผูกอะไรบ้าง + ติ๊กมาให้เฉพาะตัวที่มั่นใจ แล้วคนกดยืนยันทีเดียว

   ไฟล์ BOM ย่อ: public/data/bom_index.json (สร้างด้วย scripts/export_bom_index.py)
   ========================================================================== */
const BOM = { data: undefined, loading: false };
async function loadBom() {
  if (BOM.data !== undefined) return BOM.data;
  if (BOM.loading) return null;
  BOM.loading = true; BOM.data = null;
  try {
    const r = await fetch('/data/bom_index.json', { cache: 'no-cache' });
    // เช็ค content-type ด้วย — ไฟล์ที่ไม่มีจะได้ index.html กลับมาพร้อมสถานะ 200 (ดู not_found_handling)
    if (r.ok && (r.headers.get('content-type') || '').includes('json')) {
      const j = await r.json();
      if (j && Array.isArray(j.services)) BOM.data = j;
    }
  } catch (e) { /* ไม่มีไฟล์ก็ยังผูกมือได้ตามเดิม */ }
  finally { BOM.loading = false; }
  return BOM.data;
}
/** ตัดคำที่ไม่ช่วยแยกความต่างออก แล้วเหลือแต่คำที่มีความหมาย */
const BOM_STOP = new Set(['1', '2', 'cc', 'ครั้ง', 'dose', 'unit', 'units', 'u', 'shot', 'size', 'ml', 'mg',
  'โปร', 'set', 'เซ็ต', 'ราคา', 'ต่อ', 'แบบ', 'the', 'and', 'ของ']);
// ⚠️ ชื่อโปรเขียนไทย ชื่อเมนูใน BOM เขียนอังกฤษ (และกลับกัน) — ถ้าไม่แปลงให้ตรงกันก่อน
// "Botox เกาหลี 10 Units" จะไปเข้าคู่กับ "Botox Dysport" แทนที่จะเป็น "Botox Korea" ซึ่งใช้วัสดุคนละตัว
// เจอจริงตอนทดสอบ 19 ก.ย. 2569 · เติมคู่คำใหม่ได้ตามที่เจอ แต่**ห้ามใส่คู่ที่ความหมายไม่ตรงกันจริงๆ**
// เพราะมันจะดันของผิดขึ้นมาอันดับหนึ่งแล้วถูกติ๊กมาให้โดยอัตโนมัติ
const BOM_SYN = { 'เกาหลี': 'korea', 'โบท็อกซ์': 'botox', 'โบทอกซ์': 'botox', 'ฟิลเลอร์': 'filler',
  'ไหม': 'thread', 'ร้อยไหม': 'thread', 'เมโส': 'meso', 'วิตามิน': 'vitamin' };
function bomTokens(name) {
  return String(name || '').toLowerCase()
    .replace(/[®™()+/,.\-–—]/g, ' ')
    .split(/\s+/)
    .map(w => BOM_SYN[w] || w)
    .filter(w => w && !BOM_STOP.has(w));
}
/** คะแนนความใกล้เคียงระหว่างชื่อรายการโปรกับชื่อเมนูใน BOM (0–1) */
function bomScore(a, b) {
  const A = bomTokens(a), B = bomTokens(b);
  if (!A.length || !B.length) return 0;
  const setB = new Set(B);
  let hit = 0;
  for (const w of new Set(A)) if (setB.has(w)) hit++;
  const cover = hit / new Set(A).size;                 // คำในชื่อโปรถูกครอบคลุมกี่ส่วน
  const tight = hit / setB.size;                       // เมนูนั้นมีคำเกินมาเยอะไหม
  const exact = String(a).trim().toLowerCase() === String(b).trim().toLowerCase() ? 0.25 : 0;
  return Math.min(1, cover * 0.7 + tight * 0.3 + exact);
}
/** หาเมนู BOM ที่ใกล้เคียงที่สุด พร้อมแปลงรหัสวัสดุเป็นสินค้าของบริษัทนั้น */
function bomMatches(itemName, company, topN = 4) {
  const d = BOM.data; if (!d) return [];
  return d.services.map(sv => ({ sv, score: bomScore(itemName, sv.n) }))
    .filter(x => x.score >= 0.34)
    .sort((a, b) => b.score - a.score)
    .slice(0, topN)
    .map(x => ({
      name: x.sv.n, group: x.sv.g, score: x.score,
      mats: Object.entries(x.sv.m).map(([code, qty]) => {
        // BOM ใช้รหัสแบบ inv_id (default_code ของ Odoo) — หาในสินค้าของบริษัทนี้ทั้ง inv_id และ code
        const row = S.rows.find(r => (r.it.company || 'SLC') === company && (r.it.inv_id === code || r.it.code === code));
        return { bomCode: code, qty, row, code: row ? row.it.code : code, has: !!row };
      }),
    }));
}

/** ตัวช่วยผูกวัสดุ — เสนอคู่จาก BOM แล้วให้คนกดยืนยันทีเดียว */
async function promoAutoBom(el, camp, unmapped) {
  const d = await loadBom();
  if (!d) {
    return openModal('ยังไม่มีไฟล์ BOM ในระบบ', `<p>หน้านี้ต้องใช้ไฟล์ย่อของ BOM เพื่อเดาว่า 1 คูปอง = วัสดุอะไร</p>
      <p class="muted">สร้างด้วยคำสั่งนี้ในโฟลเดอร์ <code>dp</code> แล้ว deploy:<br>
      <code>python scripts/export_bom_index.py</code></p>`, [{ label: 'เข้าใจแล้ว', primary: true }]);
  }
  // คะแนน ≥ 0.6 = ติ๊กมาให้เลย · ต่ำกว่านั้นเสนอไว้แต่ไม่ติ๊ก (คนต้องอ่านก่อน)
  const SURE = 0.6;
  const found = unmapped.map(it => ({ it, ms: bomMatches(it.item_name, camp.company) }));
  const hit = found.filter(f => f.ms.length);
  const miss = found.filter(f => !f.ms.length);
  const rowId = (i, j) => `bm-${i}-${j}`;
  openModal('🔎 ผูกวัสดุจาก BOM', `
    <div class="callout warn" style="margin-bottom:12px">
      <b>นี่คือ “ข้อเสนอ” ไม่ใช่คำตอบ</b> — BOM ชุดนี้เป็นเมนูฝั่ง SLC
      คำว่า Botox อย่างเดียวมีในบอม <b>72 เมนู</b> ที่ใช้วัสดุต่างกัน ระบบจึงเดาแทนไม่ได้ 100%
      <br>ติ๊กมาให้เฉพาะตัวที่ชื่อตรงกันชัดเจน · <b>ตัวที่เหลือกรุณาอ่านก่อนติ๊ก</b>
      เพราะตัวเลขนี้จะกลายเป็นใบสั่งซื้อจริง
    </div>
    ${hit.length ? hit.map((f, i) => `
      <div class="card" style="margin-bottom:10px;padding:12px">
        <b>${esc(f.it.item_name)}</b> <span class="muted small">ขายได้ ${fmt(f.it.coupons_sold)} ใบ</span>
        ${f.ms.map((m, j) => `
          <label class="bm-opt" style="display:flex;gap:9px;align-items:flex-start;margin-top:9px;cursor:pointer">
            <input type="radio" name="bm-${i}" value="${j}" ${j === 0 && m.score >= SURE ? 'checked' : ''}
                   data-i="${i}" data-j="${j}" style="margin-top:3px">
            <span style="flex:1">
              <span class="tag ${m.score >= SURE ? 'tag-ok' : 'tag-warn'}">${fmt(m.score * 100)}%</span>
              <b>${esc(m.name)}</b> ${m.group ? `<span class="muted small">· ${esc(m.group)}</span>` : ''}
              <div class="small" style="margin-top:3px">${m.mats.map(x => x.has
                ? `<code>${esc(x.code)}</code> × ${fmt(x.qty, 3)} <span class="muted">${esc((x.row.it.name || '').slice(0, 34))} · มีอยู่ ${fmt(x.row.r.available)}</span>`
                : `<code>${esc(x.bomCode)}</code> × ${fmt(x.qty, 3)} <span class="bad">— ไม่มีรหัสนี้ใน ${esc(COMPANY_LBL[camp.company] || camp.company)}</span>`).join('<br>')}</div>
            </span>
          </label>`).join('')}
        <label class="bm-opt" style="display:flex;gap:9px;align-items:center;margin-top:9px;cursor:pointer">
          <input type="radio" name="bm-${i}" value="" ${f.ms[0].score >= SURE ? '' : 'checked'} data-i="${i}" data-j="">
          <span class="muted">ข้ามตัวนี้ (ผูกเองทีหลัง)</span></label>
      </div>`).join('') : '<p class="muted">ไม่เจอเมนูใน BOM ที่ใกล้เคียงกับรายการเหล่านี้เลย</p>'}
    ${miss.length ? `<div class="callout" style="margin-top:10px"><b>ไม่มีใน BOM เลย ${fmt(miss.length)} รายการ</b> —
      ${esc(miss.map(f => f.it.item_name).join(' · ').slice(0, 260))}
      <br><span class="muted">พวกนี้เป็นเมนูที่ยังไม่มีสูตรวัสดุในระบบ BOM (ส่วนใหญ่เป็นเมนูฝั่ง Lumie) — ต้องผูกเองที่ปุ่ม “＋ ผูกวัสดุ”</span></div>` : ''}`,
    [{ label: 'ปิด', ghost: true },
     { label: 'ผูกตามที่เลือก', primary: true, run: async () => {
       const picks = [];
       $$('.bulk-modal input[type=radio]:checked').forEach(r => {
         if (r.value === '') return;
         const f = hit[+r.dataset.i], m = f.ms[+r.dataset.j];
         for (const x of m.mats) if (x.has && x.qty > 0) picks.push({ item: f.it, code: x.code, qty: x.qty, from: m.name });
       });
       if (!picks.length) throw new Error('ยังไม่ได้เลือกอะไรเลย');
       for (const p of picks) {
         await api('/api/promo/sku', { method: 'POST', body: {
           item_id: p.item.id, company: camp.company, code: p.code, qty_per: p.qty,
           note: `ผูกอัตโนมัติจาก BOM: ${p.from}`.slice(0, 280) } });
       }
       await loadPromo(true);
       toast(`ผูกวัสดุให้แล้ว ${picks.length} รายการ — ตรวจตัวเลขก่อนส่งเปิด PR นะ`, 6000);
       renderPromo(el);
     } }]);
}

function renderPromoCamp(el, body, camp0) {
  // 🎚 slicer %ที่คาดว่าจะมาใช้ (21 ก.ย. 2569): ค่าที่เลื่อนอยู่ (ยังไม่บันทึก) ทับค่าที่เก็บไว้ชั่วคราว ให้เห็นผลทั้งหน้าทันที
  const pctSaved = +camp0.redeem_pct || 0;
  const pctLive = PM.pctTmp[camp0.id] ?? pctSaved;
  const camp = { ...camp0, redeem_pct: pctLive };
  const its = pmItems(camp.id);
  const scn = PM_SCN[PM.scn] ? PM.scn : 'proj';
  const needs = promoNeeds(camp, scn);
  const maxBy = new Map(promoNeeds(camp, 'max').map(n => [`${n.company}|${n.code}`, n]));   // เพดาน "ถ้าขายหมด"
  const paces = new Map(its.map(it => [it.id, pmPace(it, camp)]));
  const riskIts = its.filter(it => paces.get(it.id).risk);
  const daysLeft = camp.sale_end ? Math.max(0, pmDays(pmToday(), camp.sale_end)) : null;
  const sold = its.reduce((a, x) => a + (+x.coupons_sold || 0), 0);
  const used = its.reduce((a, x) => a + (+x.coupons_used || 0), 0);
  const unmapped = its.filter(x => !pmSkus(x.id).length);
  const money = promoMoney(camp, scn), shortVal = money.shortVal;   // 💰 ยอดเงินคิดที่ promoMoney() ที่เดียว (22 ก.ย. 2569)
  body.innerHTML = `
  <div class="card-head" style="margin-bottom:10px">
    <button class="btn btn-ghost" id="pmBack">← กลับไปรายชื่อแคมเปญ</button>
    <span class="spacer"></span>
    <button class="btn planner-only" id="pmMail" title="ร่างอีเมลสรุปยอดแคมเปญนี้ถึง ${esc(FOCUS_TO.join(', '))}">📧 ส่งอีเมลสรุป</button>
    <button class="btn planner-only" id="pmEdit">✏️ แก้ข้อมูลแคมเปญ</button>
    <button class="btn planner-only" id="pmDel" title="ลบแคมเปญนี้พร้อมรายการทั้งหมด">🗑 ลบ</button>
  </div>
  <div class="card">
    <h3>${esc(camp.name)} <span class="chip">${esc(COMPANY_LBL[camp.company] || camp.company)}</span></h3>
    <p class="muted">${esc(camp.channel || '')}${camp.live_date ? ' · ไลฟ์วันที่ ' + fmtDate(camp.live_date) : ''}${camp.sale_end ? ` · <b>ขายคูปองได้ถึง ${fmtDate(camp.sale_end)}</b> (อีก ${fmt(daysLeft)} วัน)` : ''}${camp.note ? '<br>' + esc(camp.note) : ''}</p>
    ${camp.sale_end ? '' : `<div class="callout warn" style="margin-top:8px"><b>ยังไม่ได้ใส่วันจบโปร</b> — ระบบจึงคาดยอดที่จะขายได้เพิ่มไม่ได้ (คิดจากที่ขายไปแล้วเท่านั้น)
      <button class="btn btn-sm planner-only" id="pmSetEnd" style="margin-left:8px">📅 ใส่วันจบโปร</button></div>`}
    <div class="facts" style="margin-top:10px">
      <div class="fact"><span class="l">คูปองที่ขายได้</span><span class="v">${fmt(sold)}</span></div>
      <div class="fact"><span class="l">ใช้ไปแล้ว</span><span class="v">${fmt(used)}</span></div>
      <div class="fact"><span class="l">ยังไม่มาใช้</span><span class="v">${fmt(sold - used)}</span></div>
      <div class="fact" title="Σ ราคา × จำนวนคูปองที่ขายได้ (ทุกรายการ)${money.noPrice ? ` · ${money.noPrice} รายการไม่ได้ใส่ราคา` : ''}"><span class="l">ยอดขายคูปอง (ราคา × ขายได้)</span><span class="v">${fmtBaht(money.sales)}</span>${money.salesReady ? `<span class="small muted">ถ้าขายหมด ${fmtBaht(money.salesReady)}</span>` : ''}</div>
      <div class="fact" title="Σ ต้องใช้ × ต้นทุน/หน่วย ตามโหมดที่เลือกข้างล่าง"><span class="l">มูลค่าวัสดุที่ต้องเตรียม</span><span class="v">${fmtBaht(money.needVal)}</span></div>
      <div class="fact"><span class="l">มูลค่าของที่ยังขาด</span><span class="v ${shortVal > 0 ? 'bad' : ''}">${fmtBaht(shortVal)}</span></div>
      <div class="fact" title="Σ จำนวนที่แนะนำสั่ง (ปัด MOQ/ทวีคูณ) × ต้นทุน"><span class="l">AI แนะนำให้สั่ง (มูลค่า)</span><span class="v">${fmtBaht(money.orderVal)}</span></div>
    </div>
    ${money.noCost ? `<div class="small muted" style="margin-top:6px">⚠ ${fmt(money.noCost)} SKU ไม่มีต้นทุนในระบบ — ตัวเลขเงินต่ำกว่าจริง</div>` : ''}
    <div class="callout warn" style="margin-top:12px">
      <b>ข้อสมมติที่ใช้คำนวณ</b> — คาดว่าคูปองจะถูกใช้จริง <b id="pmPctLbl">${fmt(pctLive)}%</b> ภายใน <b>${fmt(camp.redeem_days)} วัน</b>
      · <b>ตัวเลขนี้เป็นค่าที่ทีมตั้งเอง ไม่ได้มาจากข้อมูล</b> (ตั้งต้น 70% เมื่อ 19 ก.ย. 2569) · ทุกตัวเลขในตารางข้างล่างคูณด้วยค่านี้ทั้งหมด
      <div style="display:flex;gap:12px;align-items:center;margin-top:8px;flex-wrap:wrap">
        <label style="display:flex;gap:8px;align-items:center;flex:1;min-width:260px">🎚 เลื่อนเพื่อลองค่าอื่น
          <input type="range" id="pmPct" min="0" max="100" step="5" value="${pctLive}" style="flex:1"></label>
        <span class="small" id="pmPctState">${pctLive !== pctSaved
          ? `<span class="bad">ยังไม่บันทึก (ค่าที่เก็บไว้ ${fmt(pctSaved)}%)</span> ${isPlanner() ? '<button class="btn btn-sm btn-primary" id="pmPctSave">บันทึกเป็นค่าของแคมเปญ</button> <button class="btn btn-sm btn-ghost" id="pmPctReset">คืนค่า</button>' : '<span class="muted">(ทีมของคุณดูได้อย่างเดียว — ลองได้ แต่บันทึกไม่ได้)</span>'}`
          : '<span class="muted">= ค่าที่บันทึกไว้</span>'}</span>
      </div>
      <div class="small muted" style="margin-top:6px">${sold > 0
        ? `ของจริงถึงวันนี้: ใช้ไปแล้ว <b>${fmt(used)}</b> จาก ${fmt(sold)} ใบ = <b>${fmt(used / sold * 100, 1)}%</b>${camp.live_date ? ` (ผ่านมา ${fmt(Math.max(0, pmDays(camp.live_date, pmToday())))} วัน)` : ''}
           — ตัวเลขนี้จะเชื่อถือได้ก็ต่อเมื่อทีมอัปเดตช่อง “ใช้ไปแล้ว” ของแต่ละรายการสม่ำเสมอ · ถ้าใกล้ครบ ${fmt(camp.redeem_days)} วันแล้วยังห่างจาก ${fmt(pctLive)}% มาก ให้เลื่อนค่าให้ตรงของจริง`
        : 'ยังไม่มีข้อมูลการใช้จริง'}</div>
    </div>
  </div>

  <div class="card" style="margin-top:14px">
    <div class="card-head"><h3>รายการในโปร <span class="muted">${fmt(its.length)} รายการ</span></h3>
      <span class="spacer"></span><button class="btn planner-only" id="pmItemAdd">＋ เพิ่มรายการ</button></div>
    ${unmapped.length ? `<div class="callout" style="margin:8px 0"><b>ยังผูกวัสดุไม่ครบ ${fmt(unmapped.length)} รายการ</b> — ${esc(unmapped.map(x => x.item_name).join(' · ').slice(0, 220))}<br>
      <span class="muted">รายการที่ยังไม่ผูก จะไม่ถูกนับในตารางของที่ต้องเตรียมข้างล่าง</span>
      <div style="margin-top:8px"><button class="btn btn-primary btn-sm planner-only" id="pmAutoBom">🔎 หาวัสดุจาก BOM ให้ (${fmt(unmapped.length)} รายการ)</button></div></div>` : ''}
    <div class="tbl-wrap"><table><thead><tr>
      <th>รายการ</th><th class="num">ราคา</th><th class="num">พร้อมขาย</th><th class="num">ขายได้</th>
      <th class="num">ใช้ไปแล้ว</th><th class="num">ยังไม่มาใช้</th>
      <th title="ความเร็วขายหลังไลฟ์ × วันที่เหลือจนจบโปร — ดูวิธีคิดใต้ตาราง">คาดขายถึงวันจบโปร</th>
      <th>วัสดุต่อ 1 คูปอง</th><th></th></tr></thead><tbody>
      ${its.map(it => {
        const sk = pmSkus(it.id);
        return `<tr>
        <td><b>${esc(it.item_name)}</b>${it.note ? `<div class="muted">${esc(it.note)}</div>` : ''}</td>
        <td class="num">${it.price === null ? '–' : fmtBaht(it.price)}</td>
        <td class="num">${fmt(it.coupons_ready)}</td>
        <td class="num"><b>${fmt(it.coupons_sold)}</b></td>
        <td class="num">${fmt(it.coupons_used)}</td>
        <td class="num">${fmt(pmOutstanding(it))}</td>
        <td>${pmPaceCell(paces.get(it.id))}</td>
        <td>${sk.length ? sk.map(s => `<div class="pm-sku" data-sku="${s.id}"><code>${esc(s.code)}</code> × ${fmt(s.qty_per, 3)}
              <span class="muted">${esc((pmRow(s.company, s.code)?.it?.name || '').slice(0, 40))}</span>
              <button class="linkish planner-only pm-sku-del" data-sku="${s.id}" title="ลบการผูกนี้">✕</button></div>`).join('')
            : '<span class="muted">ยังไม่ผูก</span>'}</td>
        <td><button class="btn btn-sm planner-only pm-item-sku" data-item="${it.id}">＋ ผูกวัสดุ</button>
            <button class="btn btn-sm planner-only pm-item-edit" data-item="${it.id}">✏️</button>
            <button class="btn btn-sm planner-only pm-item-del" data-item="${it.id}">🗑</button></td></tr>`;
      }).join('') || '<tr><td colspan="9" class="muted">ยังไม่มีรายการ</td></tr>'}
    </tbody></table></div>
    <p class="small muted" style="margin-top:8px"><b>คาดขายถึงวันจบโปร คิดยังไง:</b>
      ความเร็วขาย = (ยอดขายล่าสุด − ยอดวันไลฟ์) ÷ จำนวนวันระหว่างนั้น → คูณวันที่เหลือจนจบโปร แล้วบวกกับที่ขายไปแล้ว (ไม่เกินคูปองที่พร้อมขาย)
      · <b>ไม่ใช้ความเร็วของวันไลฟ์</b> เพราะไลฟ์ 4 ชั่วโมงขายเร็วผิดปกติ ถ้าเอามาคูณจะเกินจริงหลายสิบเท่า
      · ความเร็วจะเริ่มคำนวณได้เมื่อ<b>อัปเดตยอด “ขายได้” หลังวันไลฟ์อย่างน้อย 1 ครั้ง</b> (กด ✏️ แล้วแก้ตัวเลข — ระบบจำประวัติให้เอง)
      · ยังไม่มีความเร็วแต่ขายไปแล้วเกิน ${PM_RISK_ST * 100}% → <b>สมมติว่าจะขายหมด</b> (เพื่อไม่ให้ของขาดในช่วงที่ยังไม่มีข้อมูล)</p>
  </div>

  <div class="card" style="margin-top:14px">
    <div class="card-head"><h3>ของที่ต้องเตรียมเพราะโปรนี้ <span class="muted">${fmt(needs.length)} SKU</span></h3>
      <span class="spacer"></span>
      <button class="btn btn-primary planner-only" id="pmToPr" ${needs.some(n => n.short > 0) ? '' : 'disabled'}>🛒 ส่งของที่ขาดเข้าคิวเปิด PR</button></div>
    <div class="seg" id="pmScn" style="margin:6px 0 8px">${Object.entries(PM_SCN).map(([k, v]) =>
      `<button class="${k === scn ? 'on' : ''}" data-scn="${k}" title="${esc(v.hint)}">${esc(v.label)}</button>`).join('')}</div>
    <div class="callout ${scn === 'sold' ? '' : 'warn'}" style="margin-bottom:8px">
      <b>คิดแบบ “${esc(PM_SCN[scn].label)}”</b> — ${esc(PM_SCN[scn].hint)}
      ${riskIts.length ? `<br>⚠️ <b>เสี่ยงขายหมด ${fmt(riskIts.length)} รายการ:</b> ${esc(riskIts.map(it => {
        const p = paces.get(it.id); return `${it.item_name} (ขายไป ${fmt((p.st || 0) * 100)}%)`; }).join(' · ').slice(0, 300))}` : ''}
      ${scn === 'sold' && riskIts.length ? '<br><span class="bad">โหมดนี้ไม่นับคูปองที่จะขายได้อีก — ถ้าขายหมดจริง ของจะไม่พอ ดูคอลัมน์ “ถ้าขายหมด”</span>' : ''}
    </div>
    <div class="tbl-wrap"><table><thead><tr>
      <th>สินค้า <span class="small muted">(กดดู ROP / trend)</span></th><th class="num">ต้องใช้จากโปร</th><th class="num" title="ต้องใช้ ถ้าคูปองที่เหลือขายหมดทุกใบ">ถ้าขายหมด</th><th class="num">คงเหลือ</th><th class="num">PO ค้าง</th>
      <th>พอไหม</th><th class="num">AI แนะนำให้สั่ง</th><th class="num">ใช้/เดือน (ปกติ)</th><th>ที่มา</th></tr></thead><tbody>
      ${needs.map(n => `<tr class="${n.short > 0 ? 'row-bad' : ''}">
        <td>${n.it ? `<a class="pm-open" href="javascript:void 0" data-key="${esc(n.key)}" title="เปิดหน้ารายละเอียด SKU — ROP, จุดสั่งซื้อ, เส้น trend การใช้"><b>${esc(n.it.name || n.code)}</b> ↗</a><div class="muted"><code>${esc(n.code)}</code> · ${esc(n.it.uom || '')}</div>`
                   : `<code>${esc(n.code)}</code> <span class="bad">— ไม่พบรหัสนี้ใน ${esc(n.company)}</span>`}</td>
        <td class="num"><b>${fmt(n.need, 1)}</b></td>
        <td class="num">${(() => { const m = maxBy.get(`${n.company}|${n.code}`); if (!m) return '–';
          const bad = m.need > n.have + n.po;
          return `<span class="${bad ? 'bad' : 'muted'}" title="ถ้าขายหมด ต้องใช้ ${fmt(m.need, 1)} · มี+PO ${fmt(n.have + n.po, 1)}">${fmt(m.need, 1)}</span>${bad ? `<div class="small bad">ขาด ${fmt(m.short, 1)}</div>` : ''}`; })()}</td>
        <td class="num">${fmt(n.have, 1)}</td>
        <td class="num">${fmt(n.po, 1)}</td>
        <td>${pmVerdict(n)}</td>
        <td class="num ${n.short > 0 ? 'bad' : ''}">${n.short > 0
          ? `<b>${fmt(n.order)}</b> <span class="small muted">${esc(n.it?.uom || '')}</span>${n.order > Math.ceil(n.short) ? `<div class="small muted" title="ปัดขึ้นตามขั้นต่ำ/ทวีคูณของผู้ขาย">ขาดจริง ${fmt(n.short, 1)} · ปัดตามเงื่อนไขผู้ขาย</div>` : ''}${n.it?.cost ? `<div class="small muted">${fmtBaht(n.order * (+n.it.cost || 0))}</div>` : ''}`
          : '<span class="muted">–</span>'}</td>
        <td class="num muted">${fmt(n.r.avg, 1)}</td>
        <td class="muted">${n.from.map(f => f.via ? `🔗 ของพ่วงของ ${esc(f.via)}: ${fmt(f.base, 1)} × ${fmt(f.qty_per, 3)}` : `${esc(f.item_name)}: ${fmt(f.coupons)} ใบ × ${fmt(f.qty_per, 3)}${pmBasisTxt(f)}`).join('<br>')}
            <div class="muted">× ${fmt(camp.redeem_pct)}% ที่คาดว่าจะมาใช้</div></td></tr>`).join('')
        || '<tr><td colspan="9" class="muted">ยังคำนวณไม่ได้ — ต้องผูกวัสดุให้รายการในโปรก่อนอย่างน้อย 1 รายการ</td></tr>'}
    </tbody></table></div>
  </div>`;

  $('#pmBack', body).onclick = () => { PM.camp = null; renderPromo(el); };
  $('#pmMail', body)?.addEventListener('click', () => promoMail(promoGrand([camp], scn, true), scn));
  $('#pmEdit', body)?.addEventListener('click', () => promoCampDialog(el, camp));
  $('#pmDel', body)?.addEventListener('click', () => openModal('ลบแคมเปญ',
    `<p>ลบ <b>${esc(camp.name)}</b> พร้อมรายการและการผูกวัสดุทั้งหมด? ย้อนกลับไม่ได้</p>`,
    [{ label: 'ยกเลิก', ghost: true }, { label: 'ลบ', primary: true, run: async () => {
      await api('/api/promo/delete', { method: 'POST', body: { kind: 'campaign', id: camp.id } });
      PM.camp = null; await loadPromo(true); toast('ลบแล้ว'); renderPromo(el);
    } }]));
  $('#pmItemAdd', body)?.addEventListener('click', () => promoItemDialog(el, camp, null));
  $$('.pm-item-edit', body).forEach(b => b.onclick = () => promoItemDialog(el, camp, its.find(x => x.id === +b.dataset.item)));
  $$('.pm-item-sku', body).forEach(b => b.onclick = () => promoSkuDialog(el, camp, its.find(x => x.id === +b.dataset.item)));
  $('#pmAutoBom', body)?.addEventListener('click', () => promoAutoBom(el, camp, unmapped));
  $$('.pm-item-del', body).forEach(b => b.onclick = () => openModal('ลบรายการ', '<p>ลบรายการนี้พร้อมการผูกวัสดุของมัน?</p>',
    [{ label: 'ยกเลิก', ghost: true }, { label: 'ลบ', primary: true, run: async () => {
      await api('/api/promo/delete', { method: 'POST', body: { kind: 'item', id: +b.dataset.item } });
      await loadPromo(true); toast('ลบแล้ว'); renderPromo(el);
    } }]));
  $$('.pm-sku-del', body).forEach(b => b.onclick = async e => {
    e.stopPropagation();
    try { await api('/api/promo/delete', { method: 'POST', body: { kind: 'sku', id: +b.dataset.sku } }); await loadPromo(true); renderPromo(el); }
    catch (err) { toast('ลบไม่สำเร็จ: ' + err.message, 4000); }
  });
  $('#pmToPr', body)?.addEventListener('click', () => promoToQueue(el, camp, needs.filter(n => n.short > 0), scn));
  // เจ้าของขอ 21 ก.ย. 2569: กดชื่อสินค้าแล้วไปดู ROP / จุดสั่งซื้อ / เส้น trend ได้เลย → เปิด drawer ตัวเดียวกับหน้ารายการ SKU
  $$('.pm-open', body).forEach(a => a.onclick = e => { e.preventDefault(); openDrawer(a.dataset.key); });
  $$('#pmScn button', body).forEach(b => b.onclick = () => { PM.scn = b.dataset.scn; renderPromoCamp(el, body, camp); });
  $('#pmSetEnd', body)?.addEventListener('click', () => promoCampDialog(el, camp));
  // slicer % — เลื่อน = คิดใหม่ทั้งหน้า (ยังไม่บันทึก) · บันทึก = เก็บลงแคมเปญผ่าน endpoint เดิม (planner เท่านั้น)
  const sl = $('#pmPct', body);
  if (sl) {
    let t = null;
    sl.oninput = () => { $('#pmPctLbl', body).textContent = fmt(+sl.value) + '%'; clearTimeout(t); t = setTimeout(() => { PM.pctTmp[camp0.id] = +sl.value; renderPromoCamp(el, body, camp0); }, 180); };
    $('#pmPctSave', body)?.addEventListener('click', async () => {
      try {
        await api('/api/promo/campaign', { method: 'POST', body: { ...camp0, redeem_pct: pctLive } });
        delete PM.pctTmp[camp0.id]; await loadPromo(true); toast(`บันทึก ${fmt(pctLive)}% เป็นค่าของแคมเปญแล้ว`); renderPromo(el);
      } catch (e) { toast('บันทึกไม่สำเร็จ: ' + e.message, 4000); }
    });
    $('#pmPctReset', body)?.addEventListener('click', () => { delete PM.pctTmp[camp0.id]; renderPromoCamp(el, body, camp0); });
  }
  $$('.planner-only', body).forEach(x => x.classList.toggle('hidden', !isPlanner()));
}

function promoCampDialog(el, camp) {
  const c = camp || { company: S.f.co === 'ALL' ? 'SLC' : S.f.co, redeem_pct: 70, redeem_days: 90, status: 'active' };
  openModal(camp ? 'แก้ข้อมูลแคมเปญ' : 'เพิ่มแคมเปญ', `
    <div class="form">
      <label>บริษัท<select id="pmC-co">${companies().map(k => `<option value="${k}"${c.company === k ? ' selected' : ''}>${esc(COMPANY_LBL[k] || k)}</option>`).join('')}</select></label>
      <label>ชื่อแคมเปญ<input id="pmC-name" value="${esc(c.name || '')}" placeholder="เช่น LUMIÉ LIVE FESTIVAL"></label>
      <label>ช่องทาง<input id="pmC-ch" value="${esc(c.channel || '')}" placeholder="เช่น TikTok LIVE"></label>
      <label>วันที่จัด (วันไลฟ์)<input id="pmC-date" type="date" value="${esc(c.live_date || '')}"></label>
      <label title="วันสุดท้ายที่ยังขายคูปองได้ — ใช้คาดว่าจะขายได้เพิ่มอีกเท่าไรก่อนจบโปร">ขายคูปองได้ถึงวันที่ (จบโปร)<input id="pmC-end" type="date" value="${esc(c.sale_end || '')}"></label>
      <label>คาดว่าคูปองจะถูกใช้จริง (%)<input id="pmC-pct" type="number" min="0" max="100" step="1" value="${c.redeem_pct ?? 70}"></label>
      <label>ภายในกี่วัน<input id="pmC-days" type="number" min="1" max="730" step="1" value="${c.redeem_days ?? 90}"></label>
      <label>สถานะ<select id="pmC-st"><option value="active"${c.status !== 'done' ? ' selected' : ''}>กำลังทำอยู่</option><option value="done"${c.status === 'done' ? ' selected' : ''}>จบแล้ว</option></select></label>
      <label style="grid-column:1/-1">หมายเหตุ<textarea id="pmC-note" rows="2">${esc(c.note || '')}</textarea></label>
    </div>
    <p class="muted">% ที่คาดว่าจะมาใช้ คือ <b>ข้อสมมติ</b> ที่คูณกับทุกตัวเลขในหน้านี้ — พอรู้ตัวเลขจริงจากโปรรอบก่อนแล้วให้กลับมาแก้</p>`,
    [{ label: 'ยกเลิก', ghost: true }, { label: 'บันทึก', primary: true, run: async () => {
      const body = {
        id: camp?.id, company: $('#pmC-co').value, name: $('#pmC-name').value.trim(), channel: $('#pmC-ch').value.trim(),
        live_date: $('#pmC-date').value, sale_end: $('#pmC-end').value || null, redeem_pct: +$('#pmC-pct').value, redeem_days: +$('#pmC-days').value,
        status: $('#pmC-st').value, note: $('#pmC-note').value.trim(),
      };
      if (!body.name) throw new Error('ยังไม่ได้ใส่ชื่อแคมเปญ');
      const j = await api('/api/promo/campaign', { method: 'POST', body });
      if (!camp) PM.camp = j.id;
      await loadPromo(true); toast('บันทึกแล้ว'); renderPromo(el);
    } }]);
}

function promoItemDialog(el, camp, item) {
  const it = item || {};
  openModal(item ? 'แก้รายการในโปร' : 'เพิ่มรายการในโปร', `
    <div class="form">
      <label style="grid-column:1/-1">ชื่อรายการ<input id="pmI-name" value="${esc(it.item_name || '')}" placeholder="เช่น Botox เกาหลี 10 Units"></label>
      <label>ราคาขาย (฿)<input id="pmI-price" type="number" step="0.01" value="${it.price ?? ''}"></label>
      <label>คูปองพร้อมขาย<input id="pmI-ready" type="number" step="1" value="${it.coupons_ready ?? ''}"></label>
      <label>ขายได้<input id="pmI-sold" type="number" step="1" value="${it.coupons_sold ?? ''}"></label>
      <label>ใช้ไปแล้ว (redeem)<input id="pmI-used" type="number" step="1" value="${it.coupons_used ?? ''}"></label>
      <label style="grid-column:1/-1">หมายเหตุ<input id="pmI-note" value="${esc(it.note || '')}"></label>
    </div>
    <p class="muted">“ใช้ไปแล้ว” คือจำนวนที่ลูกค้าเดินเข้ามาใช้บริการจริงแล้ว — อัปเดตค่านี้เรื่อยๆ แล้วของที่ต้องเตรียมจะลดลงตาม</p>`,
    [{ label: 'ยกเลิก', ghost: true }, { label: 'บันทึก', primary: true, run: async () => {
      const body = {
        id: item?.id, campaign_id: camp.id, item_name: $('#pmI-name').value.trim(),
        price: $('#pmI-price').value === '' ? null : +$('#pmI-price').value,
        coupons_ready: $('#pmI-ready').value === '' ? null : +$('#pmI-ready').value,
        coupons_sold: $('#pmI-sold').value === '' ? null : +$('#pmI-sold').value,
        coupons_used: $('#pmI-used').value === '' ? null : +$('#pmI-used').value,
        note: $('#pmI-note').value.trim(),
      };
      if (!body.item_name) throw new Error('ยังไม่ได้ใส่ชื่อรายการ');
      await api('/api/promo/item', { method: 'POST', body });
      await loadPromo(true); toast('บันทึกแล้ว'); renderPromo(el);
    } }]);
}

// ผูก "1 คูปอง = วัสดุอะไรกี่หน่วย" — ค้นหา SKU จากของบริษัทนั้นในระบบ (ไม่ให้พิมพ์รหัสมั่ว)
function promoSkuDialog(el, camp, item) {
  const co = camp.company || 'SLC';
  const pool = S.items.filter(x => (x.company || 'SLC') === co);
  openModal(`ผูกวัสดุให้ “${item.item_name}”`, `
    <p class="muted">ลูกค้า 1 คน ที่มาใช้คูปองนี้ ใช้วัสดุตัวนี้กี่หน่วย (หน่วยเดียวกับที่ระบบนับ)</p>
    <div class="form">
      <label style="grid-column:1/-1">ค้นหาสินค้าใน ${esc(COMPANY_LBL[co] || co)} (${fmt(pool.length)} รายการ)
        <input id="pmS-q" placeholder="พิมพ์รหัสหรือชื่อสินค้า…" autocomplete="off"></label>
    </div>
    <div id="pmS-list" class="mini-list" style="max-height:220px;overflow:auto;margin:6px 0"></div>
    <div class="form">
      <label>สินค้าที่เลือก<input id="pmS-code" readonly placeholder="ยังไม่ได้เลือก"></label>
      <label>จำนวนต่อ 1 คูปอง<input id="pmS-qty" type="number" step="0.001" min="0" placeholder="เช่น 1 หรือ 0.1"></label>
    </div>
    <p class="muted" id="pmS-hint"></p>`,
    [{ label: 'ยกเลิก', ghost: true }, { label: 'ผูกวัสดุ', primary: true, run: async () => {
      const code = $('#pmS-code').value, qty = +$('#pmS-qty').value;
      if (!code) throw new Error('ยังไม่ได้เลือกสินค้า');
      if (!(qty > 0)) throw new Error('จำนวนต่อ 1 คูปองต้องมากกว่า 0');
      await api('/api/promo/sku', { method: 'POST', body: { item_id: item.id, company: co, code, qty_per: qty } });
      await loadPromo(true); toast('ผูกวัสดุแล้ว'); renderPromo(el);
    } }]);
  const draw = () => {
    const q = $('#pmS-q').value.trim().toLowerCase();
    const hit = (q ? pool.filter(x => `${x.code} ${x.inv_id || ''} ${x.name || ''}`.toLowerCase().includes(q)) : pool).slice(0, 60);
    $('#pmS-list').innerHTML = hit.map(x => `<div class="list-row pmS-pick" data-code="${esc(x.code)}" style="cursor:pointer">
      <span class="t"><b>${esc(x.name || x.code)}</b><br><span class="muted"><code>${esc(x.code)}</code> ${esc(x.inv_id || '')} · ${esc(x.uom || '')}</span></span></div>`).join('')
      || '<div class="muted">ไม่เจอสินค้าที่ตรง</div>';
    $$('.pmS-pick').forEach(d => d.onclick = () => {
      $('#pmS-code').value = d.dataset.code;
      const x = pool.find(p => p.code === d.dataset.code);
      $('#pmS-hint').textContent = x ? `${x.name || ''} · ระบบนับเป็น ${x.uom || '–'} · คงเหลือตอนนี้ ${fmt(pmRow(co, x.code)?.r?.available)} ` : '';
    });
  };
  $('#pmS-q').oninput = draw; draw();
}

// ส่งของที่ขาดเข้าคิวเปิด PR — ใช้ endpoint เดียวกับหน้า "เสนอซื้อ (AI)" ไม่ได้สร้างทางใหม่
function promoToQueue(el, camp, shorts, scn = PM.scn || 'proj') {
  if (!shorts.length) return;
  const rows = shorts.filter(n => n.it);
  const missing = shorts.length - rows.length;
  openModal('ส่งเข้าคิวเปิด PR', `
    <p>จะส่ง <b>${fmt(rows.length)} รายการ</b> ที่ของขาดจากโปร <b>${esc(camp.name)}</b> เข้าคิวให้บอทเปิดใบขอซื้อใน Odoo</p>
    ${missing ? `<p class="bad">มี ${fmt(missing)} รหัสที่หาไม่เจอในระบบ — ข้ามไป</p>` : ''}
    <div class="mini-list" style="max-height:220px;overflow:auto">${rows.map(n => `<div class="list-row"><span class="t">
      <b>${esc(n.it.name || n.code)}</b><br><span class="muted"><code>${esc(n.code)}</code> · ขาด ${fmt(n.short, 1)} → <b>สั่ง ${fmt(n.order)}</b> ${esc(n.it.uom || '')}</span></span></div>`).join('')}</div>
    <p class="muted">เหตุผลที่ส่งไปจะระบุว่ามาจากโปรนี้ พร้อมจำนวนคูปองที่ยังไม่มาใช้ — คนที่กดเปิด PR จะเห็นที่มาครบ</p>`,
    [{ label: 'ยกเลิก', ghost: true }, { label: `ส่ง ${rows.length} รายการ`, primary: true, run: async () => {
      const items = rows.map(n => ({
        company: n.company, whs: n.it.whs, code: n.code, inv_id: n.it.inv_id, name: n.it.name,
        uom: n.it.uom, supplier: n.it.supplier, qty: n.order ?? Math.ceil(n.short),
        pack_qty: n.it.pack_qty, pack_label: n.it.pack_label,
        reason: (n.from.every(f => f.via) ? `โปร “${camp.name}” — 🔗 ของพ่วงของ ${n.from.map(f => `${f.via} (${fmt(f.base, 1)} × ${fmt(f.qty_per, 3)})`).join(', ')} → ต้องใช้ ${fmt(n.need, 1)} · มีอยู่ ${fmt(n.have, 1)} + PO ค้าง ${fmt(n.po, 1)} → ขาด ${fmt(n.short, 1)}` + (n.order > Math.ceil(n.short) ? ` · ปัดขึ้นเป็น ${fmt(n.order)} ตามขั้นต่ำ/ทวีคูณของผู้ขาย` : '') :
                `โปร “${camp.name}” [${PM_SCN[scn]?.label || scn}] — คูปองที่ยังไม่มาใช้ ${fmt(n.from.filter(f => !f.via).reduce((a, f) => a + f.coupons, 0))} ใบ ` +
                (n.from.some(f => f.extra > 0) ? `(รวมคาดขายเพิ่ม ${fmt(n.from.reduce((a, f) => a + f.extra, 0))} ใบ จนจบโปร${camp.sale_end ? ' ' + camp.sale_end : ''}) ` : '') +
                `× คาดมาใช้ ${fmt(camp.redeem_pct)}% ภายใน ${fmt(camp.redeem_days)} วัน → ต้องใช้ ${fmt(n.need, 1)} ` +
                `· มีอยู่ ${fmt(n.have, 1)} + PO ค้าง ${fmt(n.po, 1)} → ขาด ${fmt(n.short, 1)}` +
                (n.order > Math.ceil(n.short) ? ` · ปัดขึ้นเป็น ${fmt(n.order)} ตามขั้นต่ำ/ทวีคูณของผู้ขาย` : '')),
        avail: n.have, po_out: n.po, cov_days: n.r.covDays, suggest_qty: n.order ?? Math.ceil(n.short), cost: n.it.cost,
      }));
      const j = await api('/api/pr-queue', { method: 'POST', body: { items, note: `โปร: ${camp.name}` } });
      toast(`ส่งเข้าคิวแล้ว ${j.n} รายการ (ชุด ${j.batch})`, 5000);
    } }]);
}

// ทำไมตารางถึงว่าง — แยกให้ออกระหว่าง "ของพอใช้จริง" กับ "บริษัทนี้ยังไม่เคยมีใครส่งค่าพยากรณ์เข้ามา"
// เจ้าของเคยเปิดหน้านี้ค้างที่บริษัท Claire แล้วเห็น 0 รายการ จึงเข้าใจว่า AI ใช้ไม่ได้ ทั้งที่ค่าพยากรณ์อยู่ที่ SLC
// คอลัมน์ของตารางเสนอซื้อ — ใช้ทั้งวาดหัวตารางและกำหนดว่าเรียงด้วยอะไร (ต้องเรียงลำดับตรงกับ prRow())
// เจ้าของขอเอง 19 ก.ย. 2569 (รอบเย็น): "ขอกด Sorting ตรง column มูลค่าหน่อย"
// 🗓️ 17 พ.ย. 2569 — ตัวกรอง "พอใช้อีก (วัน)" หน้าเสนอซื้อ: ช่วงตามคอลัมน์ พอใช้อีก (r.covDays ของโมเดล AI) · ไม่มีการใช้ (covDays = null) ไม่อยู่ในช่วงใดๆ
const PR_COV_PRESETS = [['', 'พอใช้ทุกช่วง'], ['0-30', '0–30 วัน'], ['31-60', '31–60 วัน'], ['61-90', '61–90 วัน'], ['91-', '91 วันขึ้นไป'], ['31-', '31 วันขึ้นไป'], ['custom', 'กำหนดเอง…']];
const prCovKey = () => PR._cust ? 'custom' : PR.covMin === null && PR.covMax === null ? '' : (PR_COV_PRESETS.find(p => p[0] && p[0] !== 'custom' && p[0] === `${PR.covMin ?? ''}-${PR.covMax ?? ''}`) || ['custom'])[0];
const prCovOk = r => PR.covMin === null && PR.covMax === null ? true : r.covDays !== null && r.covDays !== undefined && (PR.covMin === null || r.covDays >= PR.covMin) && (PR.covMax === null || r.covDays <= PR.covMax);
// 📊 18 พ.ย. 2569 — ตัวกรอง "ใช้เฉลี่ย/เดือน" (r.avg ของแถว) หน้าเสนอซื้อ · ช่วงแบบ ต่ำสุด ≤ AVG < สูงสุด (ช่วงสุดท้ายไม่มีเพดาน)
const PR_AVG_PRESETS = [['', 'ใช้เฉลี่ยทุกช่วง'], ['0-1', '< 1 /ด. (แทบไม่ใช้)'], ['0-10', '0–10 /ด.'], ['10-20', '10–20 /ด.'], ['20-30', '20–30 /ด.'], ['30-', '30+ /ด.'], ['30-100', '30–100 /ด.'], ['100-', '100+ /ด. (ตัวหลัก)'], ['custom', 'กำหนดเอง…']];
const prAvgKey = () => PR._acust ? 'custom' : PR.avgMin === null && PR.avgMax === null ? '' : (PR_AVG_PRESETS.find(p => p[0] && p[0] !== 'custom' && p[0] === `${PR.avgMin ?? ''}-${PR.avgMax ?? ''}`) || ['custom'])[0];
const prAvgOk = r => PR.avgMin === null && PR.avgMax === null ? true : (v => (PR.avgMin === null || v >= PR.avgMin) && (PR.avgMax === null || v < PR.avgMax))(+r.avg || 0);
// ⏸️ 18 พ.ย. 2569 — ตัวกรอง "ไม่มียอดใช้มาแล้ว (วัน)" = วันที่ข้อมูลรายวันล่าสุด (it.daily_asof) − วันที่มียอดใช้ครั้งล่าสุด (it.last_use, จาก usage_daily)
//   ช่วงแบบ ต่ำสุด ≤ วัน < สูงสุด · 'never' = ไม่เคยมียอดในช่วงที่บอทเก็บ · บริษัทที่ยังไม่มีข้อมูลรายวัน (ไม่มี daily_asof) = ไม่ผ่านเมื่อเลือกช่วง
const PR_IDLE_PRESETS = [['', 'ใช้ล่าสุด: ทุกช่วง'], ['0-10', 'ใช้ล่าสุดภายใน 10 วัน'], ['10-20', 'ไม่มียอด 10–20 วัน'], ['20-', 'ไม่มียอด 20 วันขึ้นไป'], ['30-', 'ไม่มียอด 30 วันขึ้นไป'], ['60-', 'ไม่มียอด 60 วันขึ้นไป'], ['90-', 'ไม่มียอด 90 วันขึ้นไป'], ['never', 'ไม่เคยมียอด (24 เดือน)']];
const idleDays = it => { if (!it.daily_asof) return undefined; if (!it.last_use) return null; return Math.round((Date.parse(it.daily_asof + 'T00:00:00Z') - Date.parse(it.last_use + 'T00:00:00Z')) / 864e5); };
const prIdleOk = it => { if (!PR.idle) return true; const d = idleDays(it); if (d === undefined) return false; if (PR.idle === 'never') return d === null; if (d === null) return false;
  const [a, b] = PR.idle.split('-'); return d >= +a && (b === '' || d < +b); };
const PR_COLS = [
  { k: 'name',    label: 'สินค้า',           get: x => (x.it.name || x.it.code || '').toLowerCase() },
  { k: 'urgent',  label: 'ความเร่งด่วน',      get: x => LEVELS[x.r.level].order, title: 'วิกฤต → ระวัง → เฝ้าดู · กดซ้ำเพื่อกลับด้าน' },
  { k: 'conf',    label: 'ความมั่นใจ',        get: x => ({ high: 0, mid: 1, low: 2, rule: 2.5, none: 3 })[x.cf.k] },
  { k: 'avail',   label: 'เหลือ + PO',        num: true, get: x => (x.r.available || 0) + (x.r.po || 0) },
  { k: 'cov',     label: 'พอใช้อีก',          num: true, get: x => x.r.covDays ?? 9e9 },
  { k: 'fc',      label: 'AI คาดเดือนหน้า',   num: true, get: x => x.r.fc || 0 },
  { k: 'vsold',   label: 'เทียบกฎเดิม',       num: true, get: x => { const o = x.old?.suggestQty || 0; return o > 0 ? x.r.suggestQty / o : -1; } },
  { k: 'qty',     label: 'จำนวนที่จะสั่ง',     num: true, get: x => prQty(x) },
  { k: 'value',   label: 'มูลค่า',            num: true, get: x => (+x.it.cost || 0) * prQty(x), title: 'ราคาต่อหน่วย × จำนวนที่จะสั่ง — กดเพื่อเรียงจากมากไปน้อย' },
  { k: 'supplier', label: 'ผู้ขาย',           get: x => (x.it.supplier || '').toLowerCase() },
];

function prEmptyWhy() {
  const co = PR.co || S.f.co;
  const has = {};                                  // บริษัทที่มีค่าพยากรณ์อยู่จริงในฐานข้อมูล
  for (const it of S.items) if (it.fc_next !== null && it.fc_next !== undefined) has[it.company || 'SLC'] = (has[it.company || 'SLC'] || 0) + 1;
  const mine = co === 'ALL' ? Object.values(has).reduce((a, b) => a + b, 0) : (has[co] || 0);
  if (!mine) {
    const others = Object.keys(has).filter(k => k !== co);
    return `<b>บริษัท ${esc(COMPANY_LBL[co] || co)} ยังไม่มีค่าพยากรณ์ในระบบ</b> — หน้านี้จึงว่าง ไม่ได้แปลว่าของพอใช้`
      + (others.length ? `<br>ตอนนี้มีค่าพยากรณ์ของ: ${others.map(k => `<b>${esc(COMPANY_LBL[k] || k)}</b> ${fmt(has[k])} SKU`).join(' · ')} — กดสลับบริษัทด้านบนเพื่อดู`
                       : `<br>ต้องรัน <code>python forecast.py</code> แล้ว <code>python push_to_dp.py --pin XXXXXX --company ${esc(co)}</code> ก่อน`);
  }
  if (PR.conf === 'high') return `มี ${fmt(mine)} SKU ที่มีค่าพยากรณ์ แต่ไม่มีตัวไหน<b>มั่นใจสูง</b>และของกำลังจะขาดพร้อมกัน — ลองเปลี่ยนเป็น “มั่นใจสูง + ปานกลาง”`;
  if (PR.conf === 'good') return `มี ${fmt(mine)} SKU ที่มีค่าพยากรณ์ แต่ตัวที่ผ่านเกณฑ์ความมั่นใจยังมีของพอใช้ทุกตัว — ถ้าอยากเห็นตัวที่โมเดลไม่ค่อยมั่นใจด้วย เลือก “ทั้งหมด”`;
  return `มี ${fmt(mine)} SKU ที่มีค่าพยากรณ์ และทุกตัวยังมีของพอใช้ตามที่โมเดลคาด — ไม่มีอะไรต้องสั่งรอบนี้`;
}
/** 19 ต.ค.: "ทำไมวิกฤต/ระวังในหน้า SKU ไม่อยู่ในหน้านี้" — จัดกลุ่มตามเหตุผลที่ถูกกรอง (เดิมไทล์ วิกฤต 0 ทั้งที่หน้า SKU เป็นสีแดง ทำให้ดูเหมือนหน้าเสีย) */
function prSkipped(inRows) {
  const co = PR.co || S.f.co, have = new Set(inRows.map(x => x.it));
  const G = {};   // เหตุผล → [{it, r(ai), ol(old level)}]
  const add = (k, o) => (G[k] ||= []).push(o);
  for (const x of S.rows) {
    const it = x.it, lv = x.r.level;
    if (lv !== 'red' && lv !== 'orange') continue;
    if (co !== 'ALL' && (it.company || 'SLC') !== co) continue;
    if (it.active === 'INACTIVE' || have.has(it) || clsOff(it)) continue;
    const cf = confOf(it), r = aiEval(it), o = { it, lv, cf, r, old: x.r };
    if (teamOvrOf(it)) add('ทีมระบุว่า ✅ ปกติ / ⛔ HOLD แล้ว (ไม่เสนอซื้อ)', o);
    else if (cf.k === 'none') add('ไม่มีค่าพยากรณ์จากโมเดล AI (ไม่อยู่ในรอบพยากรณ์ล่าสุด)', o);
    else if ((PR.conf === 'mid' || PR.conf === 'low') && cf.k !== PR.conf) add(`ไม่ใช่ระดับ “มั่นใจ${CONF_LBL[PR.conf]}” (ตัวกรองความมั่นใจ)`, o);
    else if (cf.k === 'low' && PR.conf !== 'all' && PR.conf !== 'low') add('โมเดล AI ไม่มั่นใจ (รูปแบบการใช้ไม่นิ่ง) — ดูได้ที่ตัวกรอง “ทั้งหมด”', o);
    else if (PR.conf === 'high' && cf.k !== 'high') add('ไม่ถึงระดับ “มั่นใจสูง” (เปลี่ยนตัวกรองเป็น มั่นใจสูง + ปานกลาง)', o);
    else if (!(r.suggestQty > 0)) add(r.po > 0 ? '🚚 มี PO ค้างครอบคลุมแล้ว — ไม่ต้องสั่งเพิ่ม แต่ของในมือไม่พอถึงวันที่ PO มา → ตาม PO / เร่งส่งของ' : 'AI ประเมินว่าของที่มีพอ ไม่ต้องสั่งเพิ่ม', o);
    else if ((PR.auto === 'auto' && !isAutoPO(it)) || (PR.auto === 'manual' && isAutoPO(it))) add('ถูกกรองด้วยตัวเลือก Auto PO', o);
    else if (PR.q && !(`${it.code} ${it.inv_id || ''} ${it.name} ${it.supplier || ''}`.toLowerCase().includes(PR.q.trim().toLowerCase()))) continue;
    else if (PR.lvl && r.level !== PR.lvl) continue;
    else if (!prCovOk(r)) add('อยู่นอกช่วง “พอใช้อีก” ที่กรองไว้', o);
    else if (!prAvgOk(x.r)) add('อยู่นอกช่วง “ใช้เฉลี่ย/เดือน” ที่กรองไว้', o);
    else if (!prIdleOk(it)) add('อยู่นอกช่วง “ไม่มียอดใช้มาแล้ว (วัน)” ที่กรองไว้', o);
    else add('อื่นๆ', o);
  }
  const keys = Object.keys(G); if (!keys.length) return '';
  keys.sort((a, b) => G[b].length - G[a].length);
  const nTot = keys.reduce((a, k) => a + G[k].length, 0);
  return `<div class="card" style="margin-top:14px"><h3>🔎 วิกฤต/ระวังในหน้ารายการ SKU ที่ไม่อยู่ในรายการเสนอซื้อ <span class="small muted">(${fmt(nTot)} SKU · ตามเหตุผล)</span></h3>
    <p class="small muted" style="margin:0 0 8px">หน้านี้แสดงเฉพาะรายการที่ AI มั่นใจและมีจำนวนต้องสั่ง &gt; 0 — ส่วนที่สีแดง/ส้มในหน้า SKU แต่ไม่ขึ้นที่นี่ แยกเหตุผลไว้ให้ด้านล่าง</p>
    ${keys.map(k => `<details style="margin:4px 0"><summary><b>${esc(k)}</b> <span class="tag">${fmt(G[k].length)}</span></summary>
      <div class="tbl-wrap" style="max-height:260px"><table class="small"><thead><tr><th>SKU</th><th>สี</th><th class="num">ของที่มี</th><th class="num">PO ค้าง</th><th class="num">พอใช้ (วัน)</th><th class="num">LT</th></tr></thead><tbody>
      ${G[k].sort((a, b) => (LEVELS[a.lv].order - LEVELS[b.lv].order) || ((+b.it.cost || 0) * (b.old.avgHist || 0) - (+a.it.cost || 0) * (a.old.avgHist || 0))).slice(0, 30).map(o => `<tr><td><b>${esc(o.it.code)}</b> <span class="muted">${esc(o.it.name)}</span></td><td>${chip(o.lv)}</td><td class="num">${fmt(o.r.available)}</td><td class="num">${o.r.po ? fmt(o.r.po) : '–'}</td><td class="num">${o.r.covDays === null ? '–' : fmt(o.r.covDays)}</td><td class="num">${fmt(o.r.lt)}</td></tr>`).join('')}
      </tbody></table></div>${G[k].length > 30 ? `<div class="small muted">แสดง 30 จาก ${fmt(G[k].length)} (เรียงตามระดับสี แล้วมูลค่าการใช้)</div>` : ''}</details>`).join('')}</div>`;
}
// ===== แท็บ "🚚 ตาม PO / เร่งส่ง" (20 ต.ค. 2569) — PO ที่สั่งแล้วของยังไม่เข้า เรียงตามที่ช้าสุด ไว้ตามผู้ขาย =====
//   ข้อมูล: GET /api/open-pos (po_prices × vendor_docs) จับกับ SKU ด้วย code/inv_id · เฉพาะ SKU ที่ Odoo ยังบอกว่ามี PO ค้าง (r.po > 0)
//   "ของหมดก่อนของมา" = วันที่ของในมือหมด (r.runOut) ก่อนวันนัดส่ง → เร่งด่วนสุด
const CH = { data: null, co: null, f: 'late', q: '', loading: false };
async function renderChase(el) {
  const co = PR.co || S.f.co, cos = co === 'ALL' ? companies() : [co];
  if (!CH.data || CH.key !== cos.join()) {
    $('#prBody', el).innerHTML = '<p class="muted" style="padding:16px">กำลังโหลด PO ค้าง…</p>';
    try { CH.data = (await Promise.all(cos.map(async c => (await api(`/api/open-pos?company=${encodeURIComponent(c)}`)).map(o => ({ ...o, company: c }))))).flat(); } catch { CH.data = []; }
    CH.key = cos.join();
  }
  const base = S.asOf ? new Date(S.asOf) : new Date();
  const dd = s => s ? Math.round((new Date(String(s).slice(0, 10)) - base) / 86400000) : null;
  const byCode = new Map(), byInv = new Map();
  for (const x of S.rows) { const c = x.it.company || 'SLC'; byCode.set(c + '|' + x.it.code, x); if (x.it.inv_id) byInv.set(c + '|' + x.it.inv_id, x); }
  const out = [], seen = new Set();
  for (const o of CH.data) {
    const x = byCode.get(o.company + '|' + o.code) || byInv.get(o.company + '|' + o.inv_id);
    if (!x || !(x.r.po > 0) || x.it.active === 'INACTIVE' || !(x.r.avg > 0)) continue;   // เฉพาะของที่มีการใช้จริง (ตัดค่าบริการ/ซอฟต์แวร์ที่ PO ค้างถาวร)
    if (mtoHide() && isMto(x.it)) continue;
    if (exHide() && isEx(x.it)) continue;
    if (poRecvMark(x.it, o.po)) continue;   // 📦 ทีมแจ้งรับของแล้ว → ไม่ต้องตาม
    seen.add(x);
    const k = dd(o.date_planned);
    const runOutD = x.r.runOut ? Math.round((new Date(x.r.runOut) - base) / 86400000) : null;
    out.push({ o, x, k, stockBefore: k != null && runOutD != null && runOutD < k });
  }
  const noRef = S.rows.filter(x => (cos.includes(x.it.company || 'SLC')) && x.r.po > 0 && x.r.avg > 0 && x.it.active !== 'INACTIVE' && !seen.has(x) && !(mtoHide() && isMto(x.it)) && !(exHide() && isEx(x.it)));
  const q = CH.q.trim().toLowerCase();
  const match = r => !q || `${r.x.it.code} ${r.x.it.inv_id || ''} ${r.x.it.name} ${r.o.po} ${r.o.partner || ''}`.toLowerCase().includes(q);
  const nLate = out.filter(r => r.k != null && r.k < 0).length, nSoon = out.filter(r => r.k != null && r.k >= 0 && r.k <= 7).length;
  const nRisk = out.filter(r => r.stockBefore).length;
  let list = out.filter(match).filter(r => CH.f === 'all' ? true : CH.f === 'late' ? (r.k != null && r.k < 0) : CH.f === 'soon' ? (r.k != null && r.k >= 0 && r.k <= 7) : CH.f === 'risk' ? r.stockBefore : true);
  list.sort((a, b) => ((a.k ?? 9999) - (b.k ?? 9999)) || ((b.x.it.cost || 0) * (b.o.outstanding || 0) - (a.x.it.cost || 0) * (a.o.outstanding || 0)));
  PR.chaseN = nLate; 
  const fb = (k, lab, n) => `<button class="prtile ${CH.f === k ? 'on' : ''}" data-chf="${k}"><span class="l">${lab}</span><span class="v">${fmt(n)}</span></button>`;
  const stCell = r => r.k == null ? '<span class="muted">ไม่มีวันนัดส่ง</span>'
    : r.k < 0 ? `<b style="color:var(--critical)">เลยกำหนด ${fmt(-r.k)} วัน</b>` : r.k === 0 ? '<b style="color:var(--warn,#b45309)">ครบกำหนดวันนี้</b>' : `อีก ${fmt(r.k)} วัน`;
  $('#prBody', el).innerHTML = `
  <div class="prtiles">${fb('late', '🔴 เลยกำหนดส่งแล้ว', nLate)}${fb('soon', '🟡 ครบกำหนดใน 7 วัน', nSoon)}${fb('risk', '⚠ ของหมดก่อนของมา', nRisk)}${fb('all', 'ทั้งหมดที่ค้าง', out.length)}</div>
  <div class="callout" style="margin-bottom:12px">PO ที่สั่งแล้วแต่ของยังไม่เข้า เรียงตามที่<b>ช้าสุดก่อน</b> — กดเลข PO เพื่อคัดลอกไปค้นใน Odoo › Purchase · วันนัดส่งคือ Scheduled/Expected Date ของใบสั่งซื้อ
    ${noRef.length ? `<br><span class="small">ℹ️ มี ${fmt(noRef.length)} SKU ที่มี PO ค้างแต่เป็นใบหลายบรรทัด/จับคู่ SKU ไม่ได้ (ไม่แสดงในตารางนี้)</span>` : ''}</div>
  <div class="toolbar">${coSeg()}<label class="chk small" title="ซ่อนรหัสที่ขึ้นต้นด้วย EX"><input type="checkbox" id="chEx" ${exHide() ? 'checked' : ''}> ซ่อนรหัส EX*</label><input type="search" id="chq" placeholder="ค้นหารหัส / ชื่อ / เลข PO / ผู้ขาย…" value="${esc(CH.q)}"></div>
  <div class="tbl-wrap"><table><thead><tr><th>สถานะ</th><th>เลข PO / ผู้ขาย</th><th>SKU</th><th class="num">ค้างรับ</th><th>วันนัดส่ง</th><th class="num">ของในมือใช้ได้</th><th>หมายเหตุ</th></tr></thead><tbody>
  ${list.slice(0, 500).map(r => { const it = r.x.it, rr = r.x.r, uom = esc(it.uom || ''); return `<tr data-chkey="${esc((it.company || 'SLC') + '|' + it.whs + '|' + it.code)}">
    <td>${stCell(r)}</td>
    <td><a href="#" class="ch-po" data-po="${esc(r.o.po)}" title="กดเพื่อคัดลอกเลข PO"><b>${esc(r.o.po)}</b></a><div class="small muted">${esc(r.o.partner || '')}</div></td>
    <td class="lnk"><b>${esc(it.code)}</b><div class="small muted">${esc(it.name || '')}</div></td>
    <td class="num">${r.o.outstanding != null ? fmt(r.o.outstanding) : `<span class="muted" title="ใบมี ${r.o.lines_n} บรรทัด แยกยอดราย SKU ไม่ได้">สั่ง ${fmt(r.o.line_qty)}</span>`} <span class="small muted">${uom}</span></td>
    <td class="small">${r.o.date_planned ? esc(fmtDate(r.o.date_planned)) : '–'}<div class="muted">สั่ง ${esc(fmtDate(r.o.date_order))}</div></td>
    <td class="num">${rr.covDays == null ? '∞' : fmt(rr.covDays) + ' วัน'}<div class="small muted">หมด ${esc(fmtDate(rr.runOut))}</div></td>
    <td class="small">${r.stockBefore ? '<b class="bad">⚠ ของหมดก่อนของมา</b>' : ''}${r.k != null && r.k < -90 ? '<div class="muted" title="เลยกำหนดเกิน 90 วัน — อาจเป็นใบที่ปิดไปแล้วแต่รับไม่ครบ/ไม่เคยกดรับ ตรวจใน Odoo ก่อนตาม">🕰 ค้างเก่า — ตรวจใน Odoo ว่าปิดใบแล้วหรือยัง</div>' : ''}</td></tr>`; }).join('') || '<tr><td colspan="7" class="muted" style="padding:20px">ไม่มี PO ในเงื่อนไขนี้ 🎉</td></tr>'}
  </tbody></table></div>`;
  $('#chEx', el).onchange = e => { try { localStorage.setItem('dp-hide-ex', e.target.checked ? '1' : '0'); } catch { } renderChase(el); };
  bindCoSeg(el, () => { CH.data = null; viewPropose(el); });
  $$('[data-chf]', el).forEach(b => b.onclick = () => { CH.f = b.dataset.chf; renderChase(el); });
  let t; $('#chq', el).oninput = e => { CH.q = e.target.value; clearTimeout(t); t = setTimeout(() => { renderChase(el); $('#chq', el).focus(); }, 250); };
  $$('.ch-po', el).forEach(a => a.onclick = ev => { ev.preventDefault(); try { navigator.clipboard.writeText(a.dataset.po).then(() => toast(`คัดลอก ${a.dataset.po} แล้ว — วางค้นใน Odoo ได้เลย`), () => { }); } catch { } });
  $$('tr[data-chkey] td.lnk', el).forEach(td => td.onclick = () => openDrawer(td.closest('tr').dataset.chkey));
}
function viewPropose(el) {
  const rows = proposeRows();
  const selRows = rows.filter(x => PR.sel.has(x.key));
  const totVal = selRows.reduce((a, x) => a + (+x.it.cost || 0) * prQty(x), 0);
  const fcm = S.fcMeta ? Object.values(S.fcMeta)[0] : null;
  el.innerHTML = `
  <div class="page-head"><div><h2>เสนอซื้อ (AI) 🛒</h2>
    <p class="muted">รายการที่โมเดลมั่นใจว่า “ของจะออกจริง” และของในมือกำลังจะไม่พอ — เลือก แก้จำนวน แล้วส่งให้บอทเปิด PR ร่างใน Odoo</p></div>
  </div>
  <div class="prtabs">
    <button class="prtab ${PR.tab === 'propose' ? 'on' : ''}" data-tab="propose">รายการที่ AI เสนอ <b>${rows.length}</b></button>
    <button class="prtab ${PR.tab === 'chase' ? 'on' : ''}" data-tab="chase" title="PO ที่สั่งไปแล้วแต่ของยังไม่เข้า — ช้ากี่วัน ควรตามใคร">🚚 ตาม PO / เร่งส่ง${PR.chaseN != null ? ` <b>${PR.chaseN}</b>` : ''}</button>
    <button class="prtab ${PR.tab === 'queue' ? 'on' : ''}" data-tab="queue">คิวที่ส่งไปแล้ว${PR.queue ? ` <b>${PR.queue.rows.filter(r => r.status === 'queued').length}</b>` : ''}</button>
  </div>
  <div id="prBody"></div>`;
  $$('.prtab', el).forEach(b => b.onclick = () => { PR.tab = b.dataset.tab; viewPropose(el); });
  if (PR.tab === 'queue') return renderPrQueue(el);
  if (PR.tab === 'chase') return renderChase(el);

  const allRows = (() => { const keep = PR.lvl; PR.lvl = ''; const r = proposeRows(); PR.lvl = keep; return r; })();
  const byLvl = {}; for (const x of allRows) (byLvl[x.r.level] = byLvl[x.r.level] || []).push(x);
  const tile = (k, lab, note) => {
    const list = byLvl[k] || [];
    return `<button class="prtile ${PR.lvl === k ? 'on' : ''} lv-${k}" data-lvl="${k}"${list.length ? '' : ' disabled'}>
      <span class="l">${lab}</span><span class="v">${fmt(list.length)}</span>
      <span class="s">${fmtBaht(list.reduce((a, x) => a + (+x.it.cost || 0) * prQty(x), 0))}</span>
      <span class="s muted">${note}</span></button>`;
  };
  const nFb = allRows.filter(x => x.fallback).length;
  $('#prBody', el).innerHTML = `
  ${nFb ? `<div class="callout" style="margin-bottom:12px;border-left-color:var(--orange,#f07b4f)">🅿️ <b>${fmt(nFb)} รายการเสนอตามกฎเดิม</b> — SKU ที่ AI ไม่เสนอ (ไม่มีค่าพยากรณ์ / ความมั่นใจไม่ผ่านตัวกรอง เช่น Lumie ที่ประวัติยังสั้น) แต่ตามกฎเดิม <b>วิกฤต</b> หรือ <b>สัดส่วน คงเหลือ÷เกณฑ์ &lt; ${PR_RULE_RATIO}</b> จะเข้าลิสต์ด้วยยอดแนะนำตามกฎเดิม · ยอดใช้ผันผวน ตรวจจำนวนก่อนส่ง · ป้ายความมั่นใจ = “ตามกฎเดิม”</div>` : ''}
  <div class="prtiles">
    ${tile('red', 'วิกฤต', 'ของจะหมดก่อนของใหม่มาถึง')}
    ${tile('orange', 'ระวัง', 'กินเข้าไปในของเผื่อแล้ว')}
    ${tile('yellow', 'เฝ้าดู', 'ไม่พอถึงรอบสั่งหน้า')}
    <button class="prtile ${PR.lvl === '' ? 'on' : ''}" data-lvl=""><span class="l">ทั้งหมดที่ AI เสนอ</span><span class="v">${fmt(allRows.length)}</span>
      <span class="s">${fmtBaht(allRows.reduce((a, x) => a + (+x.it.cost || 0) * prQty(x), 0))}</span><span class="s muted">รวมทุกระดับ</span></button>
  </div>
  <div class="callout" style="margin-bottom:12px">
    <b>หน้านี้ใช้ค่าพยากรณ์จากโมเดล AI เสมอ</b> แม้สวิตช์ “🤖 DP-Forecast” ในหน้าตั้งค่าจะยังปิดอยู่ —
    ตั้งใจให้ลองใช้เฉพาะตอนสั่งซื้อก่อน โดยที่ตัวเลขในหน้าอื่นๆ ยังเป็นกฎเดิม
    ${fcm ? `· ค่าพยากรณ์รอบล่าสุด: เดือน <b>${esc(fcm.month || '–')}</b> (ส่งเข้ามา ${fmtDate(fcm.ts)} · ${fmt(fcm.rows)} SKU)`
          : '· <b>ยังไม่มีค่าพยากรณ์ในระบบ</b> — ต้องรัน <code>python forecast.py</code> แล้ว <code>python push_to_dp.py</code> ก่อน'}
  </div>
  <div class="toolbar">
    ${coSeg()}
    <select id="prConf" title="กรองตามความมั่นใจของโมเดล">
      <option value="high"${PR.conf === 'high' ? ' selected' : ''}>เฉพาะที่มั่นใจสูง</option>
      <option value="good"${PR.conf === 'good' ? ' selected' : ''}>มั่นใจสูง + ปานกลาง (แนะนำ)</option>
      <option value="mid"${PR.conf === 'mid' ? ' selected' : ''}>เฉพาะที่มั่นใจปานกลาง</option>
      <option value="low"${PR.conf === 'low' ? ' selected' : ''}>เฉพาะที่มั่นใจต่ำ (ตรวจเองก่อนสั่ง)</option>
      <option value="all"${PR.conf === 'all' ? ' selected' : ''}>ทั้งหมด (รวมที่ไม่ควรเชื่อ)</option>
    </select>
    <select id="prCov" title="กรองตามจำนวนวันที่ของเหลือพอใช้ (คอลัมน์ พอใช้อีก)">${PR_COV_PRESETS.map(p => `<option value="${p[0]}"${prCovKey() === p[0] ? ' selected' : ''}>${p[0] === '' ? '🗓️ ' : ''}${p[1]}</option>`).join('')}</select>${prCovKey() === 'custom' ? `<span class="small muted">พอใช้ <input type="number" id="prCovMin" min="0" style="width:64px" value="${PR.covMin ?? ''}" placeholder="จาก"> – <input type="number" id="prCovMax" min="0" style="width:64px" value="${PR.covMax ?? ''}" placeholder="ถึง"> วัน</span>` : ''}
    <select id="prAvg" title="กรองตามยอดใช้เฉลี่ยต่อเดือน (AVG) — ต่ำสุด ≤ AVG < สูงสุด">${PR_AVG_PRESETS.map(p => `<option value="${p[0]}"${prAvgKey() === p[0] ? ' selected' : ''}>${p[0] === '' ? '📊 ' : ''}${p[1]}</option>`).join('')}</select>${prAvgKey() === 'custom' ? `<span class="small muted">AVG <input type="number" id="prAvgMin" min="0" style="width:64px" value="${PR.avgMin ?? ''}" placeholder="จาก"> – <input type="number" id="prAvgMax" min="0" style="width:64px" value="${PR.avgMax ?? ''}" placeholder="ไม่จำกัด"> /ด.</span>` : ''}
    <select id="prIdle" title="ไม่มียอดใช้มาแล้วกี่วัน (นับจากวันที่ข้อมูลรายวันล่าสุด ถึงวันที่มียอดใช้ครั้งล่าสุด)">${PR_IDLE_PRESETS.map(p => `<option value="${p[0]}"${PR.idle === p[0] ? ' selected' : ''}>${p[0] === '' ? '⏸️ ' : ''}${p[1]}</option>`).join('')}</select>
    <select id="prAuto" title="Auto PO = Class ขึ้นต้นด้วย AR (Odoo สั่งเองตาม reordering rule)">
      <option value="">Auto PO + ทั่วไป</option>
      <option value="manual"${PR.auto === 'manual' ? ' selected' : ''}>เฉพาะ non-Auto PO (ไม่ใช่ AR*)</option>
      <option value="auto"${PR.auto === 'auto' ? ' selected' : ''}>เฉพาะ Auto PO (Class AR*)</option>
    </select>
    ${(() => { const co = PR.co || S.f.co, cnt = {}; for (const it of S.items) { if ((co !== 'ALL' && (it.company || 'SLC') !== co) || it.active === 'INACTIVE') continue; cnt[clsKey(it)] = (cnt[clsKey(it)] || 0) + 1; }
      const off = clsOffSet(), ks = Array.from(new Set([...Object.keys(cnt), ...off])).sort(), nOff = ks.filter(k => off.has(k)).length;
      return `<details class="clsdd" id="prCls" style="position:relative;display:inline-block"><summary class="btn btn-sm" title="เลือก Class ที่จะแสดงในรายการเสนอซื้อ — ติ๊กออก = ซ่อน">🏷️ Class${nOff ? ` <span class="small bad">(ซ่อน ${nOff})</span>` : ' <span class="small muted">(ทั้งหมด)</span>'}</summary>
      <div class="card" style="position:absolute;z-index:30;min-width:210px;padding:10px;margin-top:4px;max-height:320px;overflow:auto">
        ${ks.map(k => `<label class="chk small" style="display:block"><input type="checkbox" class="prClsK" data-k="${esc(k)}" ${off.has(k) ? '' : 'checked'}> ${esc(k)} <span class="muted">${fmt(cnt[k] || 0)} SKU</span></label>`).join('')}
        <div style="margin-top:6px"><button class="btn btn-sm" id="prClsAll">แสดงทุก Class</button> <button class="btn btn-sm" id="prClsDef">ค่าเริ่มต้น (ซ่อน E + Assembly)</button></div></div></details>`; })()}
    <label class="chk small" title="Mentor / Motiva = Make-to-order ไม่สต็อก (ตั้งค่าเดียวกับหน้ารายการ SKU)"><input type="checkbox" id="prMto" ${mtoHide() ? 'checked' : ''}> 🧴 ซ่อนซิลิโคน</label>
    <label class="chk small" title="ซ่อนรหัสสินค้าที่ขึ้นต้นด้วย EX (ไม่ใช่ของสต็อก) — ใช้ร่วมกับแท็บ ตาม PO"><input type="checkbox" id="prEx" ${exHide() ? 'checked' : ''}> ซ่อนรหัส EX*</label>
    <input type="search" id="prq" placeholder="ค้นหารหัส / ชื่อ / ผู้ขาย…" value="${esc(PR.q)}">
    <button class="btn btn-sm${PR.sort === 'urgent' && PR.dir === -1 ? ' btn-primary' : ''}" id="prSortReset"
      title="กลับไปเรียงแบบแนะนำ: วิกฤตก่อน แล้วค่อยมูลค่ามากไปน้อย">↺ เรียงแบบแนะนำ</button>
    <button class="btn btn-sm" id="prAll">เลือกทั้งหมด</button>
    <button class="btn btn-sm" id="prNone">ล้างที่เลือก</button>
    <button class="btn btn-sm" id="prXlsx" title="ส่งออกที่เลือกไว้ (ถ้าไม่ได้เลือก = ทุกรายการที่แสดงอยู่) เป็น Excel พร้อมสรุปจำนวน/มูลค่าตามความเร่งด่วน — ส่งทีมจัดซื้อได้เลย">📗 Excel ส่งจัดซื้อ</button>
  </div>
  <div class="tbl-wrap"><table><thead><tr>
    <th class="selcol"><input type="checkbox" id="prChkAll" ${rows.length && selRows.length === rows.length ? 'checked' : ''}></th>
    ${PR_COLS.map(c => sortTh(c.k, c.label, PR.sort, PR.dir, c.num, c.title)).join('')}
  </tr></thead><tbody>${rows.map(x => prRow(x)).join('') || `<tr><td colspan="11" class="muted" style="padding:20px">${prEmptyWhy()}</td></tr>`}</tbody></table></div>
  ${prSkipped(allRows)}
  <p class="small muted" style="margin-top:10px">จำนวนที่เสนอคำนวณจาก <b>สูตรเดียวกับหน้ารายการ SKU</b> (order-up-to − ของที่มี − PO ค้าง) เพียงแต่เปลี่ยนค่าเฉลี่ยย้อนหลังเป็นค่าพยากรณ์ของโมเดล และคิด safety จากตัวคูณ conformal · ปัดตาม MOQ และจำนวนต่อแพ็คแล้ว · ไม่เกินเพดานคลังที่ทีมตั้งไว้</p>
  <div class="selbar ${selRows.length ? '' : 'hidden'}" id="prBar">
    <span>เลือกไว้ <b>${selRows.length}</b> รายการ · รวม <b>${fmtBaht(totVal)}</b></span>
    <div style="flex:1"></div>
    <button class="btn btn-primary" id="prSend"${isPlanner() ? '' : ' disabled title="ทีมนี้ดูได้อย่างเดียว"'}>ส่งเข้าคิวให้บอทเปิด PR →</button>
  </div>`;
  bindCoSeg(el, () => viewPropose(el));
  $$('.prtile', el).forEach(b => b.onclick = () => { PR.lvl = b.dataset.lvl; viewPropose(el); });
  $('#prConf', el).onchange = e => { PR.conf = e.target.value; viewPropose(el); };
  $('#prCov', el).onchange = e => { const v = e.target.value; if (v === '') { PR.covMin = PR.covMax = null; PR._cust = false; } else if (v === 'custom') { if (PR.covMin === null && PR.covMax === null) { PR.covMin = 0; PR.covMax = null; } PR._cust = true; } else { const [a, b] = v.split('-'); PR.covMin = a === '' ? null : +a; PR.covMax = b === '' ? null : +b; PR._cust = false; } viewPropose(el); };
  const _cn = () => { const a = $('#prCovMin', el).value, b = $('#prCovMax', el).value; PR.covMin = a === '' ? null : Math.max(0, +a); PR.covMax = b === '' ? null : Math.max(0, +b); viewPropose(el); };
  if ($('#prCovMin', el)) { $('#prCovMin', el).onchange = _cn; $('#prCovMax', el).onchange = _cn; }
  $('#prAvg', el).onchange = e => { const v = e.target.value; if (v === '') { PR.avgMin = PR.avgMax = null; PR._acust = false; } else if (v === 'custom') { PR._acust = true; if (PR.avgMin === null && PR.avgMax === null) PR.avgMin = 0; } else { const [a, b] = v.split('-'); PR.avgMin = a === '' ? null : +a; PR.avgMax = b === '' ? null : +b; PR._acust = false; } viewPropose(el); };
  const _an = () => { const a = $('#prAvgMin', el).value, b = $('#prAvgMax', el).value; PR.avgMin = a === '' ? null : Math.max(0, +a); PR.avgMax = b === '' ? null : Math.max(0, +b); viewPropose(el); };
  if ($('#prAvgMin', el)) { $('#prAvgMin', el).onchange = _an; $('#prAvgMax', el).onchange = _an; }
  $('#prIdle', el).onchange = e => { PR.idle = e.target.value; viewPropose(el); };
  $('#prAuto', el).onchange = e => { PR.auto = e.target.value; viewPropose(el); };
  $('#prEx', el).onchange = e => { try { localStorage.setItem('dp-hide-ex', e.target.checked ? '1' : '0'); } catch { } viewPropose(el); };
  const _clsSave = set => { try { localStorage.setItem('dp-pr-clsoff', JSON.stringify([...set])); } catch { } const open = $('#prCls', el)?.open; viewPropose(el); if (open) { const d = $('#prCls', el); if (d) d.open = true; } };
  $$('.prClsK', el).forEach(cb => cb.onchange = () => { const s = clsOffSet(); cb.checked ? s.delete(cb.dataset.k) : s.add(cb.dataset.k); _clsSave(s); });
  const _ca = $('#prClsAll', el); if (_ca) _ca.onclick = () => _clsSave(new Set());
  const _cd = $('#prClsDef', el); if (_cd) _cd.onclick = () => _clsSave(new Set(['E', 'ASSEMBLY']));
  $('#prMto', el).onchange = e => { try { localStorage.setItem('dp-hide-mto', e.target.checked ? '1' : '0'); } catch { } viewPropose(el); };
  $('#prSortReset', el).onclick = () => { PR.sort = 'urgent'; PR.dir = -1; viewPropose(el); };
  bindSortTh($('#prBody', el), PR, () => viewPropose(el));
  let t; $('#prq', el).oninput = e => { PR.q = e.target.value; clearTimeout(t); t = setTimeout(() => { viewPropose(el); $('#prq', el).focus(); }, 250); };
  $('#prAll', el).onclick = () => { rows.forEach(x => PR.sel.add(x.key)); viewPropose(el); };
  $('#prNone', el).onclick = () => { PR.sel.clear(); viewPropose(el); };
  $('#prXlsx', el).onclick = () => { const src = selRows.length ? selRows : rows; const note = [(PR.co || S.f.co) !== 'ALL' ? 'บริษัท ' + (PR.co || S.f.co) : '', PR.lvl ? 'ระดับ ' + (LEVELS[PR.lvl]?.label || PR.lvl) : '', PR.auto === 'auto' ? 'เฉพาะ Auto PO' : PR.auto === 'manual' ? 'เฉพาะ Non-Auto' : '', exHide() ? 'ไม่รวม EX*' : '', selRows.length ? 'เฉพาะที่เลือก' : ''].filter(Boolean).join(' · ');
    exportBuyXlsx(src.map(x => ({ it: x.it, r: x.r, qty: prQty(x) })), 'เสนอซื้อ (AI)', note); };
  $('#prChkAll', el).onchange = e => { if (e.target.checked) rows.forEach(x => PR.sel.add(x.key)); else PR.sel.clear(); viewPropose(el); };
  $$('input[data-prsel]', el).forEach(cb => cb.onchange = () => {
    cb.checked ? PR.sel.add(cb.dataset.prsel) : PR.sel.delete(cb.dataset.prsel);
    viewPropose(el);
  });
  $$('input[data-prqty]', el).forEach(inp => inp.onchange = () => {
    const k = inp.dataset.prqty, v = Math.max(0, Math.round(+inp.value || 0));
    PR.qty.set(k, v); if (v > 0) PR.sel.add(k); else PR.sel.delete(k);
    viewPropose(el);
  });
  $$('tr[data-prkey] td.lnk', el).forEach(td => td.onclick = () => openDrawer(td.closest('tr').dataset.prkey));
  const send = $('#prSend', el); if (send) send.onclick = () => confirmSendPr(el, selRows);
}
/** บรรทัดของพ่วงใต้ชื่อสินค้าในตารางเสนอซื้อ — สั่งเท่านี้แล้วของพ่วงพอไหม */
function prCompLine(x, qty) {
  const cs = compNeeds([{ company: it2co(x.it), code: x.it.code, qty, name: x.it.name }]);
  if (!cs.length) return '';
  return `<span class="small" style="display:block;margin-top:2px">🔗 ${cs.map(n => n.row
    ? `${esc(n.row.it.name || n.code)} ต้องมี ${fmt(n.need, 1)} · มี ${fmt(n.have + n.po)} ${n.short > 0 ? `<b class="bad">ขาด ${fmt(n.short, 1)}</b>` : '<span class="tag tag-ok">พอ</span>'}`
    : `<code>${esc(n.code)}</code> <span class="bad">ไม่พบ</span>`).join(' · ')}</span>`;
}
function prRow(x) {
  const { it, r, cf } = x;
  const on = PR.sel.has(x.key), qty = prQty(x);
  const oldQ = x.old && x.old.suggestQty !== undefined ? x.old.suggestQty : null;
  const diff = (oldQ !== null && oldQ > 0) ? Math.round((r.suggestQty / oldQ - 1) * 100) : null;
  const pk = packText(it, qty);
  return `<tr class="row ${on ? 'picked' : ''}" data-prkey="${esc(x.key)}" title="${esc(prReason(x))}">
    <td class="selcol"><input type="checkbox" data-prsel="${esc(x.key)}"${on ? ' checked' : ''}></td>
    <td class="lnk"><div class="sku-cell"><b>${esc(it.name || it.code)}</b>${prLogTag(it)}<span class="small muted">${esc(it.code)}${it.whs ? ' · ' + esc(it.whs) : ''}${it.class ? ' · ' + esc(it.class) : ''}${isAutoPO(it) ? ' <span class="tag tag-po" title="Auto PO — Odoo สั่งเองตาม reordering rule">auto</span>' : ''}</span>${prCompLine(x, qty)}${r.hoard ? `<span class="small hoard-ico" title="สาขาถือของเกิน ${fmt(r.hoard.keepDays / 30)} เดือน — ดูรายสาขาในหน้ารายละเอียด SKU">⚖️ สาขาถือของเกิน ${fmt(r.hoard.excess)} — โอนแทนการสั่งได้ ${fmt(Math.min(r.hoard.excess, qty))}</span>` : ''}</div></td>
    <td>${chip(r.level)}</td>
    <td><span class="chip conf-${cf.k}" title="${esc(cf.why)}">${CONF_LBL[cf.k]}</span><div class="small muted">${esc(String(it.fc_seg || '').split(' ')[0])}</div></td>
    <td class="num">${fmt(r.available)}${r.po > 0 ? ` <span class="small muted">+${fmt(r.po)}</span>` : ''}</td>
    <td class="num">${r.covDays === null ? '∞' : fmt(r.covDays) + ' วัน'}</td>
    <td class="num">${fmt(r.fc)}<div class="small muted">เฉลี่ยเดิม ${fmt(r.avgHist)}</div></td>
    <td class="num">${diff === null ? '–' : `<span class="${diff > 0 ? 'tr-up' : diff < 0 ? 'tr-down' : ''}">${diff > 0 ? '+' : ''}${diff}%</span><div class="small muted">กฎเดิม ${fmt(oldQ)}</div>`}</td>
    <td class="num"><input class="qty-in" type="number" min="0" step="1" data-prqty="${esc(x.key)}" value="${qty}">${pk ? `<div class="small muted">${esc(pk)}</div>` : (it.uom ? `<div class="small muted">${esc(it.uom)}</div>` : '')}</td>
    <td class="num">${it.cost ? fmtBaht((+it.cost) * qty) : '–'}</td>
    <td class="small">${esc(it.supplier || '–')}</td>
  </tr>`;
}
// ยืนยันก่อนส่ง — บอกให้ชัดว่ากำลังจะเกิดอะไรขึ้นกับ Odoo (เปิดเป็น "ร่าง" เท่านั้น ยังไม่มีใครถูก approve)
function confirmSendPr(el, selRows, after) {   // after (10 พ.ย. 2569) = หน้าอื่นที่เรียกใช้ (🏭 คลังหลักใกล้หมด) วาดตัวเองใหม่หลังส่ง แทนการเปิดหน้าเสนอซื้อ
  if (!selRows.length) return;
  const byCo = {};
  for (const x of selRows) { const k = it2co(x.it); (byCo[k] = byCo[k] || []).push(x); }
  const total = selRows.reduce((a, x) => a + (+x.it.cost || 0) * prQty(x), 0);
  // 🔗 ของพ่วงที่ขาด เมื่อสั่งตามรายการที่เลือก — ไม่รวมตัวที่ถูกเลือกอยู่แล้วในรายการ (จะได้ไม่สั่งซ้ำ)
  const selKeys = new Set(selRows.map(x => `${it2co(x.it)}|${x.it.code}`));
  const comps = compNeeds(selRows.map(x => ({ company: it2co(x.it), code: x.it.code, qty: prQty(x), name: x.it.name || x.it.code })))
    .filter(n => n.short > 0 && n.row && !selKeys.has(`${n.company}|${n.code}`));
  openModal(`ส่งเข้าคิวให้บอทเปิด PR`, `
    <p>ระบบจะส่ง <b>${selRows.length}</b> รายการ (รวม <b>${fmtBaht(total)}</b>) เข้าคิวรอบอท</p>
    <ul class="mini-list">${Object.entries(byCo).map(([co, list]) => `<li><b>${esc(COMPANY_LBL[co] || co)}</b> — ${list.length} รายการ → PR ร่าง 1 ใบ</li>`).join('')}</ul>
    ${comps.length ? `<div class="callout" style="margin-top:10px"><b>🔗 ของพ่วงที่จะไม่พอ ถ้าสั่งตามนี้ — ${fmt(comps.length)} รายการ</b>
      <div class="small muted">คิดจาก จำนวนที่จะสั่ง × อัตราส่วนที่ผูกไว้ − (มีอยู่ + PO ค้าง)</div>
      ${comps.map((n, i) => `<label style="display:flex;gap:8px;align-items:flex-start;margin-top:6px;cursor:pointer">
        <input type="checkbox" class="pr-comp" data-i="${i}" checked style="margin-top:3px">
        <span><b>${esc(n.row.it.name || n.code)}</b> — ต้องมี ${fmt(n.need, 1)} · มี ${fmt(n.have)}${n.po ? ` +PO ${fmt(n.po)}` : ''} → <b class="bad">ขาด ${fmt(n.short, 1)} → สั่ง ${fmt(n.order)} ${esc(n.row.it.uom || '')}</b>
          <div class="small muted">${n.from.map(f => `${esc(f.name)} ${fmt(f.qty)} × ${fmt(f.ratio, 3)}`).join(' · ')}</div></span></label>`).join('')}</div>` : ''}
    ${prDetailFields({ multi: true, ltMax: Math.max(0, ...selRows.map(x => +(x.r.ltBase ?? x.r.lt) || 0)) })}
    <div class="callout warn" style="margin-top:12px">
      <b>ยังไม่มีอะไรถูกสั่งซื้อ</b> — ขั้นตอนหลังจากนี้คือ บอท Auto Approve (RUN.bat ต้องเปิดอยู่) จะ<b>เปิดใบขอซื้อ + ส่งขออนุมัติให้เองภายใน ~1 นาที</b> (แท็บ <b>“🛒 PR รอเปิด”</b> ในบอทยังกดเองได้ถ้าปิดโหมดอัตโนมัติ) → PR ไปโผล่ในตารางรอ approve ของบอท ซึ่ง<b>คุณยังต้องกด Approve เอง</b>ตามปกติ</div>`, [
    { label: 'ยกเลิก', ghost: true },
    { label: `ส่งเข้าคิว ${selRows.length}${comps.length ? ` + ของพ่วง ${comps.length}` : ''} รายการ`, primary: true, run: async () => {
      const det = readPrDetail({ allowEmptyTarget: true });   // target_date ว่าง = วันนี้ + LT ของแต่ละตัว
      const today = thTodayISO();
      const detFor = lt => ({ ...det, target_date: det.target_date || isoPlus(today, lt) });
      const items = selRows.map(x => ({
        company: it2co(x.it), whs: x.it.whs, code: x.it.code, inv_id: x.it.inv_id, name: x.it.name, uom: x.it.uom,
        supplier: x.it.supplier, qty: prQty(x), pack_qty: x.it.pack_qty ?? null, pack_label: x.it.pack_label ?? null,
        reason: prReason(x) + ' · ' + prDetailText(detFor(x.r.ltBase ?? x.r.lt)), fc_next: x.r.fc, fc_mult: x.it.fc_mult ?? null, fc_abc: x.it.fc_abc ?? null, fc_seg: x.it.fc_seg ?? null,
        avail: x.r.available, po_out: x.r.po, cov_days: x.r.covDays, suggest_qty: x.r.suggestQty, cost: x.it.cost ?? null, ...detFor(x.r.ltBase ?? x.r.lt),
      }));
      // ของพ่วงที่ติ๊กไว้ → ส่งเข้าคิวชุดเดียวกัน พร้อมเหตุผลที่บอกว่ามาจากการสั่งตัวไหน (กฎที่มาที่ไป)
      $$('.bulk-modal input.pr-comp:checked').forEach(cb => {
        const n = comps[+cb.dataset.i]; if (!n) return;
        const it = n.row.it, r = n.row.r;
        items.push({
          company: n.company, whs: it.whs, code: it.code, inv_id: it.inv_id, name: it.name, uom: it.uom, supplier: it.supplier,
          qty: n.order, pack_qty: it.pack_qty ?? null, pack_label: it.pack_label ?? null,
          reason: `🔗 ของพ่วงของ ${n.from.map(f => `${f.name} (สั่ง ${fmt(f.qty)} × ${fmt(f.ratio, 3)})`).join(', ')} → ต้องมี ${fmt(n.need, 1)} · มีอยู่ ${fmt(n.have)} + PO ค้าง ${fmt(n.po)} → ขาด ${fmt(n.short, 1)}` +
                  (n.order > Math.ceil(n.short) ? ` · ปัดขึ้นเป็น ${fmt(n.order)} ตามขั้นต่ำ/ทวีคูณของผู้ขาย` : ''),
          avail: r.available, po_out: r.po, cov_days: r.covDays, suggest_qty: n.order, cost: it.cost ?? null, ...detFor(r.ltBase ?? r.lt),
        });
      });
      const res = await api('/api/pr-queue', { method: 'POST', body: { items } });
      PR.sel.clear(); PR.qty.clear(); PR.queue = null; PR.tab = 'queue';
      toast(`ส่งเข้าคิวแล้ว ${res.n} รายการ (ชุด ${res.batch}) ✓`, 4000);
      if (after) after(res); else viewPropose(el);
    } },
  ]);
  bindPrDetail();
}
const it2co = it => it.company || 'SLC';

async function loadPrQueue() { PR.queue = await api('/api/pr-queue?limit=2000'); buildPrLog(PR.queue.rows); }
function renderPrQueue(el) {
  const body = $('#prBody', el);
  if (!PR.queue) {
    body.innerHTML = '<div class="muted" style="padding:16px">กำลังโหลด…</div>';
    loadPrQueue().then(() => renderPrQueue(el)).catch(e => { body.innerHTML = `<div class="callout warn">โหลดคิวไม่สำเร็จ: ${esc(e.message)}</div>`; });
    return;
  }
  const rows = PR.queue.rows;
  const byBatch = {};
  for (const r of rows) (byBatch[r.batch] = byBatch[r.batch] || []).push(r);
  body.innerHTML = `
  <div class="callout" style="margin-bottom:12px">คิวนี้คือสิ่งที่บอท <b>Auto Approve</b> หยิบไป<b>เปิดใบขอซื้อ + ส่งขออนุมัติให้เอง</b>ทุก ~1 นาที (ตั้งแต่ 22 ก.ย. 2569 — RUN.bat ต้องเปิดอยู่) · สถานะ “รอบอท” นานเกิน 2–3 นาที = บอทปิดอยู่ หรือแถวนั้นเคยลองแล้วไม่ผ่าน (ดูหมายเหตุจากบอท) → ไปกดปุ่ม 🛒 เปิดใบ ในบอทเองได้ · ใบที่เปิดแล้วต้องไปกด Approve ที่บอทเหมือนเดิม</div>
  ${Object.keys(byBatch).length ? Object.entries(byBatch).map(([b, list]) => {
    const st = list[0].status, prs = [...new Set(list.map(r => r.odoo_pr).filter(Boolean))];
    return `<div class="card" style="margin-bottom:14px">
      <div class="card-head"><div><b>ชุด ${esc(b)}</b> <span class="small muted">${list.length} รายการ · ส่งโดย ${esc(list[0].created_by || '-')} · ${fmtDate(list[0].created_at)}</span></div>
        <div>${[...new Set(list.map(r => r.status))].map(s => `<span class="tag ${PRQ_TAG[s] || ''}">${PRQ_LBL[s] || s}</span>`).join(' ')}
        ${prs.length ? `<span class="tag">PR: ${prs.map(esc).join(', ')}</span>` : ''}
        ${list.some(r => ['queued', 'failed'].includes(r.status)) && isPlanner() ? `<button class="btn btn-sm btn-ghost" data-prcancel="${esc(b)}">ยกเลิกชุดนี้</button>` : ''}</div></div>
      <div class="tbl-wrap"><table><thead><tr><th>สินค้า</th><th class="num">จำนวน</th><th title="Urgency / Impact / Target date / Delivery Location ที่กรอกตอนส่ง (23 ก.ย. 2569) — แถวเก่าก่อนหน้านั้นว่าง = บอทใช้ค่าจากใบล่าสุดของบริษัท">รายละเอียดใบ</th><th>สถานะ</th><th>เลขที่ PR</th><th>หมายเหตุจากบอท</th></tr></thead>
      <tbody>${list.map(r => `<tr><td><b>${esc(r.name || r.code)}</b><div class="small muted">${esc(r.code)}${r.whs ? ' · ' + esc(r.whs) : ''} · ${esc(COMPANY_LBL[r.company] || r.company)}</div></td>
        <td class="num">${fmt(r.qty)} ${esc(r.uom || '')}</td>
        <td class="small">${r.urgency || r.impact || r.target_date || r.location ? `${r.urgency ? `<span class="tag ${r.urgency === 'high' ? 'tag-crit' : ''}">U: ${esc(r.urgency)}</span>` : ''} ${r.impact ? `<span class="tag ${r.impact === 'high' ? 'tag-crit' : ''}">I: ${esc(r.impact)}</span>` : ''}${r.target_date ? `<div>📅 ${fmtDate(r.target_date)}</div>` : ''}${r.location ? `<div class="muted">📍 ${esc(r.location)}</div>` : ''}${r.pr_note ? `<div class="muted" title="${esc(r.pr_note)}">📝 ${esc(r.pr_note).slice(0, 60)}${r.pr_note.length > 60 ? '…' : ''}</div>` : ''}` : '<span class="muted">–</span>'}</td>
        <td><span class="tag ${PRQ_TAG[r.status] || ''}">${PRQ_LBL[r.status] || r.status}</span></td>
        <td class="small">${esc(r.odoo_pr || '–')}</td><td class="small muted">${esc(r.odoo_msg || '')}</td></tr>`).join('')}</tbody></table></div>
    </div>`;
  }).join('') : '<div class="muted" style="padding:20px">ยังไม่เคยส่งอะไรเข้าคิว</div>'}`;
  $$('[data-prcancel]', el).forEach(b => b.onclick = async () => {
    const ids = byBatch[b.dataset.prcancel].filter(r => ['queued', 'failed'].includes(r.status)).map(r => r.id);
    await api('/api/pr-queue/cancel', { method: 'POST', body: { ids } });
    toast('ยกเลิกแล้ว ✓'); PR.queue = null; renderPrQueue(el);
  });
}

// โมดัลอเนกประสงค์ — ใช้สไตล์เดียวกับหน้าต่าง "แก้หลายตัวพร้อมกัน" ที่มีอยู่แล้ว
// (ห้ามใช้ confirm() ของเบราว์เซอร์ — บอทรันใน Playwright ซึ่งปิด dialog ทิ้งอัตโนมัติ และ PWA ก็แสดงไม่สวย)
function openModal(title, html, buttons) {
  const wrap = document.createElement('div');
  wrap.className = 'bulk-wrap';
  wrap.innerHTML = `<div class="bulk-backdrop"></div>
    <div class="bulk-modal card" role="dialog" aria-modal="true">
      <h3>${esc(title)}</h3><div class="modal-body">${html}</div>
      <div class="form-actions" style="margin-top:14px"></div>
    </div>`;
  document.body.appendChild(wrap);
  const close = () => { wrap.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  wrap.querySelector('.bulk-backdrop').onclick = close;
  const bar = wrap.querySelector('.form-actions');
  for (const b of buttons) {
    const btn = document.createElement('button');
    btn.className = 'btn ' + (b.primary ? 'btn-primary' : b.ghost ? 'btn-ghost' : '');
    btn.textContent = b.label;
    btn.onclick = async () => {
      if (!b.run) return close();
      btn.disabled = true; const old = btn.textContent; btn.textContent = 'กำลังทำ…';
      try { await b.run(); if (b.keep) { btn.disabled = false; btn.textContent = old; } else close(); }   // keep = ทำแล้วกล่องยังอยู่ (23 ก.ย. 2569 ปุ่ม Excel ในกล่องอีเมล)
      catch (e) { btn.disabled = false; btn.textContent = old; toast('ไม่สำเร็จ: ' + e.message, 5000); }
    };
    bar.appendChild(btn);
  }
  return close;
}

async function viewExpiry(el) {
  if (!XP.co) XP.co = S.f.co;
  const wasTyping = document.activeElement?.id === 'xpQ';   // re-render ระหว่างพิมพ์ค้นหา → คืน focus ให้ช่องค้นหา
  el.innerHTML = `<div class="page-head"><div><h2>⏳ วันหมดอายุ</h2><p class="muted">กำลังโหลดข้อมูล lot…</p></div></div>`;
  const q = `/api/lots?company=${encodeURIComponent(XP.co)}&days=${XP.days === 'expired' ? '0' : XP.days}`;
  let d; try { [d] = await Promise.all([api(q), raFresh('expiry') ? null : raLoad('expiry')]); } catch (e) { el.innerHTML = `<div class="callout crit">${esc(e.message)}</div>`; return; }
  if (!$('h2', el) || !location.hash.startsWith('#/expiry')) return;   // ผู้ใช้เปลี่ยนหน้าไปแล้วระหว่างรอ
  XP.cache = d;
  const today = d.today || new Date().toISOString().slice(0, 10);
  const all = d.rows.map(l => { const days = lotDays(l.exp); const row = rowOfLot(l); return { ...l, days, lv: lotLevel(days), row }; });
  // FEFO: lot ที่หมดอายุก่อนถูกใช้ก่อน → lot นี้ "เสี่ยงใช้ไม่ทัน" ถ้า Σ จำนวน (lot ที่หมดก่อนหรือพร้อมกัน + ตัวนี้) > การใช้เฉลี่ย/วัน × วันที่เหลือ
  // ใช้ AVG/เดือน ของ SKU จาก calc.js (12 เดือนที่ปิดแล้ว · Lumie มีแค่ 2 เดือน) — ประมาณการเท่านั้น (นับรวมทุก location เข้าด้วยกัน)
  const bySku = {};
  for (const l of all) { if (!l.row || l.days == null) continue; const k = `${l.company}|${l.row.it.whs}|${l.row.it.code}`; (bySku[k] = bySku[k] || []).push(l); }
  for (const arr of Object.values(bySku)) {
    arr.sort((a, b) => a.days - b.days); let cum = 0;
    for (const l of arr) { cum += l.qty || 0; const daily = l.row.r.avg / 30; const canUse = l.days > 0 ? daily * l.days : 0; l.cum = cum; l.canUse = canUse; l.risk = l.days >= 0 && l.row.r.avg > 0 && cum > canUse; }
  }
  const raKeyLot = l => `${l.code}|${l.product_code || ''}|${l.lot || ''}|${l.location || ''}`;
  const locs = uniq(all.map(l => l.location));
  const qq = XP.q.trim().toLowerCase();
  // ปีที่หมดอายุ — เจ้าของขอเอง 19 ก.ย. 2569 ("ขอ Filter ปีหน่อย")
  // ของที่หมดอายุแล้วมีย้อนไปถึงปี 65 การไล่ดูทีละหน้าจึงไม่ไหว ต้องเลือกปีได้
  const years = uniq(all.map(l => (l.exp || '').slice(0, 4)).filter(Boolean)).sort();
  if (XP.year && !years.includes(XP.year)) XP.year = '';          // ปีที่เลือกไว้ไม่มีในชุดข้อมูลปัจจุบันแล้ว
  const rows = all.filter(l => (XP.days !== 'expired' || l.lv === 'expired') && (!XP.loc || l.location === XP.loc) && (!XP.risk || l.risk || l.lv === 'expired')
    && (!XP.year || (l.exp || '').slice(0, 4) === XP.year) && raMatch('expiry', l.company, raKeyLot(l), XP.ra)
    && (!qq || `${l.code} ${l.product_code} ${l.product} ${l.lot} ${l.location} ${l.row?.it.name || ''}`.toLowerCase().includes(qq)));
  const sum = lv => { const a = all.filter(l => l.lv === lv); return { n: a.length, qty: a.reduce((s, l) => s + (l.qty || 0), 0), sku: new Set(a.map(l => l.product_code || l.code)).size }; };
  const T = { expired: sum('expired'), soon: sum('soon'), watch: sum('watch') };
  const riskN = all.filter(l => l.risk).length;
  const meta = d.lotsMeta ? Object.entries(d.lotsMeta).filter(([co]) => XP.co === 'ALL' || co === XP.co).map(([co, m]) => `<b>${esc(COMPANY_LBL[co] || co)}</b> ${fmt(m.rows)} แถว · ${fmtDate(m.ts)} ${new Date(m.ts).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}`).join(' · ') : '';
  const empty = d.error === 'no_table' ? 'ฐานข้อมูลยังไม่มีตาราง lot (ยังไม่ได้รัน migration 006_sku_lots.sql)' : !d.lotsMeta ? `ยังไม่มีข้อมูล lot จาก Odoo — ${isPlanner() ? 'กดปุ่ม <b>"🚀 ส่งขึ้น dp"</b> ในแท็บ ⏳ วันหมดอายุ ของโปรแกรม Auto_Approve_Odoo (ทางสำรอง: ลากไฟล์ expiry_dp_*.csv เข้าที่หน้า "ตั้งค่า" → นำเข้าจากไฟล์)' : 'ให้ทีม planner นำเข้าจากโปรแกรม Auto_Approve_Odoo'}` : '';
  const ORDER = ['expired', 'soon', 'watch', 'ok', 'none'];
  const tile = (lv, color, label) => `<div class="tile" data-days="${lv === 'expired' ? 'expired' : lv === 'soon' ? '90' : '180'}" style="--tile-color:${color}"><div class="n">${fmt(T[lv].n)}</div><div class="l">${label}</div><div class="sub">${fmt(T[lv].qty)} ชิ้น · ${T[lv].sku} สินค้า</div></div>`;
  el.innerHTML = `
  <div class="page-head"><div><h2>⏳ วันหมดอายุ</h2><p class="muted">lot ที่ยังมีของอยู่จริงใน Odoo (Stock on hand) เรียงวันหมดอายุใกล้สุดก่อน · นับวันจากวันนี้ ${fmtDate(today)}${meta ? ' · ข้อมูล lot: ' + meta : ''}</p></div>
    <div class="toolbar" style="margin:0">${coSeg()}<button class="btn" id="xpCsv" title="ดาวน์โหลดรายการที่กรองอยู่เป็น CSV">⬇ CSV</button></div></div>
  ${empty ? `<div class="callout warn" style="margin-bottom:14px">${empty}</div>` : ''}
  <div class="tiles" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">
    ${tile('expired', 'var(--critical)', 'หมดอายุแล้ว (ยังค้างในระบบ)')}${tile('soon', 'var(--serious)', `ใกล้หมดอายุ ≤ ${LOT_WARN_DAYS} วัน`)}${tile('watch', 'var(--blue)', `เฝ้าระวัง ${LOT_WARN_DAYS + 1}–${LOT_WATCH_DAYS} วัน`)}
    <div class="tile" data-risk="1" style="--tile-color:#7c3aed"><div class="n">${fmt(riskN)}</div><div class="l">⚠ เสี่ยงใช้ไม่ทันก่อนหมดอายุ</div><div class="sub">เทียบ AVG/เดือน ของ SKU กับวันที่เหลือ (FEFO)</div></div>
  </div>
  <div class="toolbar">
    <select id="xpDays">${XP_DAYS.map(([k, l]) => `<option value="${k}" ${XP.days === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <select id="xpLoc">${selectOpts(locs, XP.loc, 'ทุก location')}</select>
    <select id="xpYear" title="กรองตามปีที่หมดอายุ — ตัวเลขในวงเล็บคือจำนวน lot ของปีนั้น">
      <option value="">ทุกปีที่หมดอายุ</option>
      ${years.map(y => `<option value="${y}"${XP.year === y ? ' selected' : ''}>พ.ศ. ${+y + 543} (${fmt(all.filter(l => (l.exp || '').slice(0, 4) === y).length)} lot)</option>`).join('')}
    </select>
    <label class="small"><input type="checkbox" id="xpRisk" ${XP.risk ? 'checked' : ''}> ⚠ เฉพาะเสี่ยงใช้ไม่ทัน / หมดอายุแล้ว</label>
    ${raFilterSel('xpRa', 'expiry', XP.ra)}${raAuthorSel()}
    <input id="xpQ" placeholder="ค้นหา รหัส / ชื่อ / lot / location" value="${esc(XP.q)}" style="min-width:240px">
    <span class="small muted" style="margin-left:auto">${fmt(rows.length)} แถว (lot × location) · ${fmt(rows.reduce((s, l) => s + (l.qty || 0), 0))} ชิ้น</span>
  </div>
  <div class="card" style="padding:0;overflow:auto"><table><thead><tr><th>สถานะ</th><th class="num">เหลือ (วัน)</th><th>หมดอายุ</th><th>รหัส</th><th>สินค้า</th><th>Lot</th><th>Location</th><th class="num">จำนวน</th><th class="num">จองแล้ว</th><th class="num" title="AVG/เดือน ของ SKU จาก dp (ทุก lot รวมกัน)">ใช้/เดือน</th><th>ความเสี่ยง</th><th>รับเข้า</th><th title="ทีมระบุสถานะ (รอทำลาย/รอส่งคืน/อื่นๆ) + ความเห็น แล้วกด 💾 · ระบบบันทึกว่าใครใส่เมื่อไร">สถานะที่ทีมระบุ / ความเห็น</th></tr></thead><tbody>
    ${ORDER.filter(lv => rows.some(l => l.lv === lv)).map(lv => `<tr class="grp"><td colspan="13"><b>${LOT_LBL[lv]}</b> · ${fmt(rows.filter(l => l.lv === lv).length)} แถว · ${fmt(rows.filter(l => l.lv === lv).reduce((s, l) => s + (l.qty || 0), 0))} ชิ้น</td></tr>` +
      rows.filter(l => l.lv === lv).map(l => {
        const cls = lv === 'expired' ? 'tag-crit' : lv === 'soon' ? 'tag-warn' : lv === 'watch' ? 'tag-po' : lv === 'ok' ? 'tag-ok' : '';
        const key = l.row ? `${l.company}|${l.row.it.whs}|${l.row.it.code}` : '';
        const left = l.days == null ? '–' : l.days < 0 ? `<b class="tr-down">${l.days}</b>` : l.days <= LOT_WARN_DAYS ? `<b style="color:var(--serious)">${l.days}</b>` : String(l.days);
        const risk = l.lv === 'expired' ? '<span class="tag tag-crit">หมดอายุแล้ว</span>' : l.risk ? `<span class="tag" style="background:#efe7ff;color:#5b21b6" title="Σ ของที่ต้องใช้ให้หมดก่อน lot นี้หมดอายุ ${fmt(l.cum)} ชิ้น (FEFO) แต่ที่ ${fmt(l.row.r.avg, 1)}/เดือน ใน ${l.days} วัน ใช้ได้ราว ${fmt(l.canUse)} ชิ้น">⚠ ใช้ไม่ทัน ~${fmt(Math.max(0, l.cum - l.canUse))}</span>` : l.row && l.row.r.avg === 0 && l.days != null ? '<span class="small muted" title="SKU นี้ไม่มีการใช้ใน 12 เดือน">ไม่มีการใช้</span>' : '';
        return `<tr class="${key ? 'row' : ''}" ${key ? `data-key="${key}"` : ''} title="${key ? 'คลิกดูรายละเอียด SKU' : 'ไม่พบ SKU นี้ในไฟล์ Master ของ dp'}"><td><span class="tag ${cls}">${lv === 'expired' ? 'หมดแล้ว' : lv === 'soon' ? 'ใกล้หมด' : lv === 'watch' ? 'เฝ้าระวัง' : lv === 'ok' ? 'ปกติ' : '–'}</span></td><td class="num">${left}</td><td>${fmtDate(l.exp)}</td>
          <td><b>${esc(l.code || '–')}</b>${l.product_code ? `<br><span class="small muted">${esc(l.product_code)}</span>` : ''}${XP.co === 'ALL' ? ` <span class="tag tag-co">${esc(COMPANY_LBL[l.company] || l.company)}</span>` : ''}</td>
          <td class="name" title="${esc(l.product)}">${esc(l.row?.it.name || l.product)}${l.row ? '' : ' <span class="small muted">(ไม่อยู่ใน Master)</span>'}</td><td>${esc(l.lot)}</td><td>${esc(l.location)}</td>
          <td class="num"><b>${fmt(l.qty)}</b></td><td class="num">${l.reserved ? fmt(l.reserved) : '<span class="muted">–</span>'}</td><td class="num">${l.row ? fmt(l.row.r.avg, 1) : '<span class="muted">–</span>'}</td><td>${risk}</td><td class="small muted">${fmtDate(l.in_date)}</td>${raCell('expiry', l.company, raKeyLot(l), `${l.code} ${l.row?.it.name || l.product || ''} · lot ${l.lot || '-'} · ${l.location || ''}`)}</tr>`;
      }).join('')).join('') || `<tr><td colspan="13" class="muted">ไม่มี lot ตามเงื่อนไขที่เลือก${XP.days === 'expired' ? ' — ไม่มีของหมดอายุค้างในระบบ 🎉' : ''}</td></tr>`}
  </tbody></table></div>
  <p class="small muted" style="margin-top:10px">ที่มา: Odoo › Inventory › Stock on hand (1 แถว = สินค้า × location × lot) ผ่านโปรแกรม Auto_Approve_Odoo · <b>ใช้/เดือน</b> = AVG ของ SKU ใน dp (จากไฟล์ Master) · <b>⚠ ใช้ไม่ทัน</b> = ประมาณการแบบ FEFO (ใช้ lot ที่หมดก่อนให้หมดก่อน) รวมทุก location — ถ้าของอยู่คนละสาขากันจริงอาจต่างจากนี้ · ดูรายละเอียดในคู่มือ</p>`;
  bindCoSeg(el, () => { XP.co = S.f.co; viewExpiry(el); });
  $('#xpDays', el).onchange = e => { XP.days = e.target.value; viewExpiry(el); };
  $('#xpLoc', el).onchange = e => { XP.loc = e.target.value; viewExpiry(el); };
  $('#xpYear', el).onchange = e => { XP.year = e.target.value; viewExpiry(el); };
  $('#xpRisk', el).onchange = e => { XP.risk = e.target.checked; viewExpiry(el); };
  $('#xpRa', el).onchange = e => { XP.ra = e.target.value; viewExpiry(el); };
  bindRA(el);
  let t; $('#xpQ', el).oninput = e => { XP.q = e.target.value; clearTimeout(t); t = setTimeout(() => viewExpiry(el), 250); };
  $$('.tile[data-days]', el).forEach(x => x.onclick = () => { XP.days = x.dataset.days; XP.risk = false; viewExpiry(el); });
  $('.tile[data-risk]', el).onclick = () => { XP.risk = !XP.risk; viewExpiry(el); };
  $$('tr.row', el).forEach(tr => tr.onclick = () => openDrawer(tr.dataset.key));
  $('#xpCsv', el).onclick = () => {
    const head = ['Company', 'Status', 'Days left', 'Expiry', 'Code', 'Product code', 'Product', 'Lot', 'Location', 'Qty', 'Reserved', 'AVG/month', 'Risk', 'In date'];
    const lines = [head.join(',')].concat(rows.map(l => [l.company, LOT_LBL[l.lv], l.days ?? '', l.exp || '', l.code, l.product_code, l.row?.it.name || l.product, l.lot, l.location, l.qty, l.reserved || 0, l.row ? l.row.r.avg : '', l.lv === 'expired' ? 'expired' : l.risk ? 'at-risk' : '', l.in_date || ''].map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' })); a.download = `expiry-${today}.csv`; a.click();
  };
  if (wasTyping) { const f = $('#xpQ', el); f.focus(); f.setSelectionRange(f.value.length, f.value.length); }
}

// ============================================================
//  VIEW: Import
// ============================================================
function viewImport(el) {
  const metaLots = S.lotsMeta ? 'ข้อมูล lot ล่าสุด: ' + Object.entries(S.lotsMeta).map(([co, m]) => `<b>${esc(COMPANY_LBL[co] || co)}</b> ${fmt(m.rows)} แถว (${fmtDate(m.ts)})`).join(' · ') : '';
  el.innerHTML = `
  <div class="page-head"><div><div class="small"><a href="#/settings">← กลับไปหน้าตั้งค่า</a></div><h2>นำเข้าจากไฟล์ <span class="tag tag-warn">ทางสำรอง</span></h2><p class="muted">หน้านี้<b>ถูกเอาออกจากเมนูหลักแล้ว</b> (17 ก.ย. 2569) เพราะปกติไม่ต้องใช้ — ตัวเลขทั้งหมดดึงจาก Odoo ให้เองทุกครั้งที่เปิดโปรแกรม Auto_Approve_Odoo (ตั้งแต่ 17 ก.ย. 2569) · หน้านี้เหลือไว้เป็นทางสำรองเวลา Odoo ล่มหรืออยากย้อนข้อมูลจากไฟล์เก่า ลากได้หลายไฟล์พร้อมกัน ระบบแยกเองว่าไฟล์ไหนคืออะไร</p></div></div>
  <div class="card"><h3>⇪ ลากไฟล์ทั้งหมดมาวางทีเดียว <span class="small muted">(Master SLC · Master Lumie · วันที่ PO · Lot/วันหมดอายุ — กี่ไฟล์ก็ได้)</span></h3>
    <div class="drop" id="dropAll" style="padding:22px">ลากไฟล์ .xlsx / .csv มาวางที่นี่ (เลือกหลายไฟล์พร้อมกันได้) หรือคลิกเพื่อเลือกไฟล์<input type="file" id="fileAll" accept=".xlsx,.xlsm,.csv" multiple class="hidden"></div>
    <div id="impQueue" style="margin-top:12px"></div></div>
  <div class="grid grid-2" style="margin-top:14px">
    <div class="card"><h3>① ไฟล์ Master Excel (SLC / Lumie)</h3>
      <div class="steps" style="margin-bottom:12px">
        <div><b>ดาวน์โหลดไฟล์ Master จาก SharePoint</b> (ไฟล์ 5_Inventory Management EKW_HOS … .xlsx และ 5_Lumie_Master_File.xlsx ที่ทีมใช้อยู่ — ไม่ต้องแก้อะไร) <span class="small muted">หรือใช้ <a href="#" id="tplDl">template ตัวอย่าง</a> ถ้าจะทำไฟล์ใหม่</span></div>
        <div><b>ลากไฟล์มาวาง</b> (ช่องบนสุดหรือช่องนี้ก็ได้ ลาก 2 ไฟล์พร้อมกันได้) — ระบบอ่านชีท <code>Master Special</code> / <code>Master (new UOM) #2</code> ของ SLC (แถวหัวตารางที่มี SLC-MASTER-INV) หรือชีท <code>Lumie Master</code> และดึงต้นทุน/MOQ จาก <code>Cost per Unit</code> + <code>Cost_Vender</code> ให้เอง</div>
        <div><b>ตรวจตัวเลขสรุป</b> (บริษัท, จำนวน SKU, ช่วงเดือน, วันที่ข้อมูล = วันที่ในเซลล์ B1) แล้วกด "นำเข้าทั้งหมด" — ข้อมูลของบริษัทนั้นจะถูกแทนที่ด้วยตัวเลขใหม่ แต่ค่าที่ทีมตั้งเฉพาะ SKU (LT, safety, status, รูป, ความคิดเห็น) ยังอยู่ครบ</div>
      </div>
      <p class="small muted">คอลัมน์ที่ระบบต้องมี (SLC): WHS · SLC-MASTER-INV · New Inventory ID · Old name · Class · UoM · เดือน (เลข 1–12) · AVG · PO Outstanding (EKW/TLH) · SOH (EKW/Branch/TLH/TLH-Branch/PHM) · EXP. Qty · Total months · PR &amp; PO · QTY · Date · STATUS · LT · WHS Max Capacity · UPDATE · ACTIVE / INACTIVE · Remark · Supplier — ชื่อหัวตารางต้องตรงกับไฟล์เดิม (ลำดับคอลัมน์สลับได้)</p>
      <div class="drop" id="drop">ลากไฟล์ Master .xlsx มาวางที่นี่ หรือคลิกเพื่อเลือกไฟล์<input type="file" id="file" accept=".xlsx,.xlsm" multiple class="hidden"></div></div>
    <div class="card"><h3>② จากโปรแกรม Auto_Approve_Odoo <span class="small muted">(วันที่ PO + Lot/วันหมดอายุ)</span></h3>
      <p class="small muted"><b>วิธีเร็วสุด — ไม่ต้องใช้ไฟล์เลย:</b> ในโปรแกรม Auto_Approve_Odoo กดปุ่ม <b>"🚀 ส่งขึ้น dp"</b> ในแท็บ 📅 วันที่ PO และแท็บ ⏳ วันหมดอายุ — ข้อมูลจะเข้ามาที่นี่ตรงๆ (ต้องตั้ง IMPORT_KEY ให้ตรงกันทั้ง 2 ฝั่งครั้งเดียว ดู README ของโปรแกรมนั้น)</p>
      <p class="small muted" style="margin-top:8px"><b>หรือใช้ไฟล์:</b> ปุ่ม "📤 Export" ในแท็บเดียวกันจะได้ <code>po_dates_*.csv</code> (อัปเดต<b>เฉพาะ</b>วันที่ส่งของ/เลขที่ PO/จำนวน ต่อรหัสสินค้า) และ <code>expiry_dp_*.csv</code> (แทนที่ข้อมูล lot ทั้งชุดของบริษัทนั้น) — ทั้งคู่ไม่แตะ SOH, Class, ต้นทุน หรือค่าที่ทีมตั้งไว้เลย${metaLots ? '<br>' + metaLots : ''}</p>
      <div class="drop" id="dropOdoo">ลากไฟล์ po_dates_*.csv / expiry_dp_*.csv มาวางที่นี่ (หลายไฟล์ได้) หรือคลิกเพื่อเลือกไฟล์<input type="file" id="fileOdoo" accept=".xlsx,.xlsm,.csv" multiple class="hidden"></div></div>
  </div>
  <div class="card" style="margin-top:14px"><h3>③ Office Script (กด Run ใน Excel Online) <span class="small muted">— ใช้ได้เฉพาะตอนเว็บมี URL สาธารณะ (Cloudflare)</span></h3>
    <div class="steps" style="margin-top:8px">
      <div><b>เปิดไฟล์ Master บน Excel Online</b><br><span class="small muted">ไฟล์เดิมบน SharePoint ที่ทีมใช้อยู่ — ไม่ต้องดาวน์โหลด</span></div>
      <div><b>แท็บ Automate → New Script → วางโค้ดจาก <code>docs/office-script.ts</code></b><br><span class="small muted">แก้ 2 บรรทัดบนสุด: <code>APP_URL</code> = URL ของเว็บนี้ และ <code>IMPORT_KEY</code> (ขอจากผู้ดูแลระบบ) แล้วกด Save ตั้งชื่อ "Sync to Dashboard" — ทำครั้งเดียว</span></div>
      <div><b>ทุกครั้งที่อัปเดตชีทเสร็จ กด ▶ Run</b><br><span class="small muted">สคริปต์อ่าน sheet Master + Cost per Unit + Cost_Vender แล้วส่งมาที่เว็บนี้ทันที ใช้เวลาไม่ถึง 1 นาที</span></div>
    </div></div>
  <div class="card" style="margin-top:14px"><h3>ประวัติการอัปเดต</h3><div id="impHist" class="small muted">กำลังโหลด…</div></div>`;
  $('#tplDl', el).onclick = e => { e.preventDefault(); downloadTemplate(); };
  // ทุกช่องรับหลายไฟล์ → เข้าคิวเดียวกัน (ระบบตรวจชนิดไฟล์เองจากเนื้อในไฟล์ ไม่ใช่จากช่องที่วาง)
  for (const [dz, fi] of [['#dropAll', '#fileAll'], ['#drop', '#file'], ['#dropOdoo', '#fileOdoo']]) {
    const drop = $(dz, el), file = $(fi, el);
    drop.onclick = () => file.click();
    drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); }; drop.ondragleave = () => drop.classList.remove('over');
    drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); queueFiles([...e.dataTransfer.files]); };
    file.onchange = () => { queueFiles([...file.files]); file.value = ''; };
  }
  loadHist();
  async function loadHist() { const h = await api('/api/imports'); $('#impHist').innerHTML = h.length ? `<table><thead><tr><th>เวลา</th><th>แหล่ง</th><th>โดย</th><th class="num">SKU/แถว</th><th>เดือน</th></tr></thead><tbody>${h.map(x => `<tr><td>${fmtDate(x.ts)} ${new Date(x.ts).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}</td><td>${esc(x.source)}</td><td>${esc(x.team)}</td><td class="num">${fmt(x.items)}</td><td class="small">${(JSON.parse(x.months || '[]')).map(fmtYM).filter((_, i, a) => i === 0 || i === a.length - 1).join(' → ')}</td></tr>`).join('')}</tbody></table>` : 'ยังไม่มี'; }

  // ---------- คิวไฟล์ ----------
  const Q = [];   // {f, kind, label, summary, err, parsed, order, asOf, done, msg}
  const KIND_LBL = { master: 'ไฟล์ Master', po: 'วันที่ PO จาก Odoo', lots: 'Lot / วันหมดอายุ จาก Odoo' };
  const KIND_ORDER = { master: 1, po: 2, lots: 3 };   // Master ก่อนเสมอ — import Master เขียนทับ pr_eta ทั้งแถว ถ้าวันที่ PO เข้าก่อนจะโดนล้าง
  async function queueFiles(files) {
    for (const f of files) {
      if (Q.some(x => x.f.name === f.name && x.f.size === f.size && !x.done)) continue;
      const item = { f, kind: null, label: 'กำลังอ่าน…', summary: '', err: '', parsed: null, order: 9, done: false, msg: '' }; Q.push(item); renderQueue();
      try { Object.assign(item, await analyzeFile(f)); item.order = KIND_ORDER[item.kind]; }
      catch (e) { item.err = e.message; item.label = 'อ่านไม่ได้'; }
      renderQueue();
    }
  }
  function renderQueue() {
    const box = $('#impQueue'); if (!box) return;
    if (!Q.length) { box.innerHTML = ''; return; }
    const ready = Q.filter(x => x.parsed && !x.done), busy = Q.some(x => x.running);
    const sorted = [...Q].sort((a, b) => a.order - b.order || (a.parsed?.company || '').localeCompare(b.parsed?.company || ''));
    box.innerHTML = `<div class="callout" style="overflow:hidden"><table style="width:100%;table-layout:auto"><thead><tr><th>#</th><th>ไฟล์</th><th>ระบบตรวจว่าเป็น</th><th>สรุป</th><th></th></tr></thead><tbody>
      ${sorted.map(x => `<tr><td class="small muted">${x.done ? '✓' : x.running ? '⏳' : x.err ? '✗' : sorted.filter(y => y.parsed && !y.done).indexOf(x) + 1 || ''}</td><td><b>${esc(x.f.name)}</b><br><span class="small muted">${(x.f.size / 1024).toFixed(0)} KB</span></td>
        <td>${x.kind ? `<span class="tag ${x.kind === 'master' ? 'tag-co' : 'tag-po'}">${KIND_LBL[x.kind]}</span>${x.parsed?.company ? ` <span class="tag tag-co">${esc(COMPANY_LBL[x.parsed.company] || x.parsed.company)}</span>` : ''}` : esc(x.label)}</td>
        <td class="small" style="white-space:normal">${x.err ? `<span class="tr-down">${esc(x.err)}</span>` : x.summary}${x.kind === 'master' && !x.done ? `<br><label class="small">วันที่ข้อมูล (แก้ได้): <input type="date" data-asof="${esc(x.f.name)}" value="${x.asOf}"></label>` : ''}${x.msg ? `<br><span class="${x.done ? 'tr-up' : 'muted'}">${esc(x.msg)}</span>` : ''}</td>
        <td>${!x.done && !x.running ? `<button class="btn" data-rm="${esc(x.f.name)}" title="เอาออกจากคิว">×</button>` : ''}</td></tr>`).join('')}
    </tbody></table>
    <div class="small muted" style="margin-top:6px">ลำดับนำเข้า: ไฟล์ Master ก่อน → วันที่ PO → Lot (ถ้านำเข้า Master ทีหลัง วันที่ PO จาก Odoo จะถูกล้างกลับเป็นค่าประมาณ) · Master แทนที่ข้อมูลเฉพาะบริษัทในไฟล์ · Lot แทนที่ทั้งชุดของบริษัทในไฟล์ · วันที่ PO อัปเดตเฉพาะรหัสที่มีในไฟล์</div>
    <div style="margin-top:8px"><button class="btn btn-primary" id="impAllGo" ${ready.length && !busy ? '' : 'disabled'}>⇪ นำเข้าทั้งหมด (${ready.length} ไฟล์)</button> ${Q.some(x => x.done) && !busy ? '<button class="btn" id="impClear">ล้างรายการ</button>' : ''} <span id="impAllMsg" class="small muted"></span></div></div>`;
    $$('[data-rm]', box).forEach(b => b.onclick = () => { const i = Q.findIndex(x => x.f.name === b.dataset.rm); if (i >= 0) Q.splice(i, 1); renderQueue(); });
    $$('[data-asof]', box).forEach(i => i.onchange = () => { const x = Q.find(y => y.f.name === i.dataset.asof); if (x) x.asOf = i.value || x.parsed.asOf; });
    const clr = $('#impClear', box); if (clr) clr.onclick = () => { Q.length = 0; renderQueue(); };
    $('#impAllGo', box).onclick = runQueue;
  }
  async function runQueue() {
    const list = Q.filter(x => x.parsed && !x.done).sort((a, b) => a.order - b.order || (a.parsed.company || '').localeCompare(b.parsed.company || ''));
    let okN = 0, lastCo = null;
    for (const x of list) {
      x.running = true; x.msg = 'กำลังนำเข้า…'; renderQueue();
      try { await x.run(m => { x.msg = m; renderQueue(); }); x.done = true; okN++; if (x.kind === 'master') lastCo = x.parsed.company; }
      catch (e) { x.msg = 'ผิดพลาด: ' + e.message + (/no such table/i.test(e.message) ? ' — ยังไม่ได้รัน migration 006_sku_lots.sql บนฐานข้อมูล' : ''); x.running = false; renderQueue(); break; }   // หยุดทั้งคิวเมื่อไฟล์ใดล้ม จะได้ไม่นำเข้าไฟล์ถัดไปทับของที่ค้าง
      x.running = false;
    }
    if (lastCo) S.f.co = lastCo;
    if (okN) { toast(`นำเข้าสำเร็จ ${okN} ไฟล์ ✓`); await loadData(); loadHist(); }
    renderQueue();
  }
  // ---------- ตรวจชนิดไฟล์จากเนื้อในไฟล์ แล้วเตรียม parse + run ----------
  async function analyzeFile(f) {
    const buf = await f.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array', cellDates: false });
    const toRows = n => XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: null });
    const lumieSheet = pickLumieSheet(wb.SheetNames);
    const slcSheet = pickMasterSheet(wb.SheetNames, n => toRows(n).slice(0, 6).some(r => r && r.some(c => String(c || '').trim().toUpperCase() === 'SLC-MASTER-INV')));
    if (slcSheet || lumieSheet) {
      const sheetName = slcSheet || lumieSheet;
      const parsed = slcSheet ? parseMaster(toRows(sheetName)) : parseLumieMaster(toRows(sheetName));
      parsed.sheetName = sheetName; parsed.company = parsed.company || 'SLC';
      const costs = wb.Sheets['Cost per Unit'] ? parseCostSheet(toRows('Cost per Unit')) : {};
      const vendors = wb.Sheets['Cost_Vender'] ? parseVendorSheet(toRows('Cost_Vender')) : {};
      applyCosts(parsed.items, costs, vendors);
      const act = parsed.items.filter(i => i.active !== 'INACTIVE').length, withCost = parsed.items.filter(i => i.cost).length;
      const layoutLbl = parsed.layout === 'lumie' ? 'Lumie Master' : parsed.layout === 'special' ? 'Master Special' : 'Master (new UOM)';
      const existing = S.items.filter(i => (i.company || 'SLC') === parsed.company).length;
      const item = { kind: 'master', parsed, asOf: parsed.asOf,
        summary: `sheet <b>${esc(sheetName)}</b> (${layoutLbl}) · <b>${parsed.items.length.toLocaleString()}</b> SKU (ACTIVE ${act}) · เดือน <b>${fmtYM(parsed.months[0])} → ${fmtYM(parsed.months.at(-1))}</b> (${parsed.months.length} เดือน) · ข้อมูล ณ <b>${fmtDate(parsed.asOf)}</b> · มีต้นทุน ${withCost} SKU · จะแทนที่ ${existing.toLocaleString()} แถวเดิมของ ${esc(COMPANY_LBL[parsed.company] || parsed.company)}` };
      item.run = async progress => {
        const CH = 150, items = parsed.items, asOf = item.asOf || parsed.asOf;
        for (let i = 0; i < items.length; i += CH) {
          await api('/api/import', { method: 'POST', body: { source: 'excel-upload', company: parsed.company, asOf, months: parsed.months, items: items.slice(i, i + CH), final: i + CH >= items.length, totals: { items: items.length }, note: `${f.name} · ${sheetName}`, replace: i === 0 } });
          progress(`นำเข้าแล้ว ${Math.min(items.length, i + CH)}/${items.length} SKU`);
        }
        progress(`เสร็จสิ้น ✓ ${items.length.toLocaleString()} SKU ของ ${COMPANY_LBL[parsed.company] || parsed.company}`);
      };
      return item;
    }
    const rows0 = toRows(wb.SheetNames[0]);
    const norm = c => String(c ?? '').trim().toLowerCase();
    const hasHead = (...names) => rows0.slice(0, 10).some(r => r && names.every(n => r.some(c => norm(c) === n)));
    if (hasHead('lot', 'location')) {
      const wbRaw = XLSX.read(buf, { type: 'array', cellDates: false, raw: true });   // CSV: คงข้อความวันที่ไว้ให้ parseLots แปลงเอง
      const parsed = parseLots(XLSX.utils.sheet_to_json(wbRaw.Sheets[wbRaw.SheetNames[0]], { header: 1, raw: true, defval: null }));
      const today = new Date().toISOString().slice(0, 10);
      const expired = parsed.items.filter(i => i.exp && i.exp < today).length;
      const cos = Object.entries(parsed.companies).map(([co, n]) => `${esc(COMPANY_LBL[co] || co)} ${n.toLocaleString()} แถว`).join(' · ');
      const item = { kind: 'lots', parsed, summary: `<b>${parsed.items.length.toLocaleString()}</b> แถว (lot × location) — ${cos}${expired ? ` · <span class="tr-down">หมดอายุแล้วแต่ยังมีของ ${expired} แถว</span>` : ''}` };
      item.run = async progress => {
        const CH = 300;
        for (const co of Object.keys(parsed.companies)) {
          const items = parsed.items.filter(i => i.company === co);
          for (let i = 0; i < items.length; i += CH) {
            await api('/api/import/lots', { method: 'POST', body: { company: co, rows: items.slice(i, i + CH), replace: i === 0, final: i + CH >= items.length, totals: { rows: items.length }, note: `${f.name} · Auto_Approve_Odoo` } });
            progress(`${COMPANY_LBL[co] || co}: นำเข้าแล้ว ${Math.min(items.length, i + CH)}/${items.length}`);
          }
        }
        progress(`เสร็จสิ้น ✓ ${parsed.items.length.toLocaleString()} แถว`);
      };
      return item;
    }
    if (hasHead('code') && (hasHead('eta') || hasHead('po') || hasHead('pr_eta'))) {
      const parsed = parsePoDates(rows0);
      const withEta = parsed.items.filter(i => i.pr_eta).length;
      const item = { kind: 'po', parsed, summary: `<b>${parsed.items.length.toLocaleString()}</b> รหัสสินค้า (มีวันที่คาดว่าของเข้าจาก Odoo ${withEta} รายการ)` };
      item.run = async progress => {
        const CH = 150, items = parsed.items; let rowsUpdated = 0;
        for (let i = 0; i < items.length; i += CH) {
          const r = await api('/api/import/po-dates', { method: 'POST', body: { items: items.slice(i, i + CH), note: `${f.name} · Auto_Approve_Odoo` } });
          rowsUpdated += r.rowsUpdated || 0; progress(`อัปเดตแล้ว ${Math.min(items.length, i + CH)}/${items.length} รหัส`);
        }
        progress(`เสร็จสิ้น ✓ แก้ ${rowsUpdated} แถวในระบบ (รวม EKW+TLH)`);
      };
      return item;
    }
    throw new Error('ไม่รู้จักรูปแบบไฟล์นี้ — ต้องเป็นไฟล์ Master ของ SLC (มีหัว SLC-MASTER-INV) / Lumie (ชีท "Lumie Master") หรือไฟล์ po_dates_*.csv / expiry_dp_*.csv จาก Auto_Approve_Odoo');
  }
}

// ============================================================
//  VIEW: Settings
// ============================================================
// ============================================================
//  ⏱️ รอบสั่งซื้อสองความเร็ว (2 พ.ย. 2569)
//  โจทย์เจ้าของ: "คุม stock ขาด/เกิน ให้น้อยที่สุด" — วัดจากข้อมูลจริงแล้วตัวที่คุ้มสุดไม่ใช่โมเดลพยากรณ์
//  แต่คือ "รอบสั่ง" เพราะของที่ต้องเผื่อ ∝ √(LT + รอบสั่ง) · สั่งถี่ขึ้น = หน้าต่างความเสี่ยงสั้นลง
//  A+Vital 30→14 · B 30→21 · C คง 30 → เงินจม 75.4 → 60.1 ลบ. (−20%) โดย **ไม่ลด safety stock เลย**
//  กฎข้อ 1: ตัวเลขทุกตัวในพรีวิวมาจาก evaluate() ตัวเดียวกับทั้งเว็บ (เรียกซ้ำด้วย reviewDays ใหม่) ไม่มีสูตรซ้อนที่นี่
// ============================================================
const RV_TIER_LBL = { A: 'ชั้น A + Vital', B: 'ชั้น B', C: 'ชั้น C และอื่น ๆ' };
const RV_TIERS_DEFAULT = { A: 14, B: 21, C: 30 };
function rvTiers() { return { ...RV_TIERS_DEFAULT, ...(S.global.reviewTiers || {}) }; }
// V (Vital) ไปอยู่กลุ่มเดียวกับชั้น A เสมอ — ของถูกที่ขาดแล้วเครื่องไม่เดินต้องได้รอบสั่งถี่เท่าของแพง
function rvTierOf(it) {
  if (String((it.s || {}).ved || '').toUpperCase() === 'V') return 'A';
  const x = String(it.fc_abc || '').toUpperCase();
  return x.startsWith('A') ? 'A' : x.startsWith('B') ? 'B' : 'C';
}
function rvPreview(days) {
  const asOf = S.asOf ? new Date(S.asOf) : new Date();
  const t = { A: null, B: null, C: null }, tot = { n: 0, cur: 0, next: 0, noCost: 0 };
  for (const k of ['A', 'B', 'C']) t[k] = { n: 0, cur: 0, next: 0, days: +days[k] || 30, byCo: {} };
  for (const x of S.rows) {
    const it = x.it, k = rvTierOf(it), o = t[k], co = it.company || 'SLC';
    o.n++; tot.n++; (o.byCo[co] = o.byCo[co] || []).push(it.code);
    const cost = +it.cost || 0;
    if (!cost) { tot.noCost++; continue; }
    const nr = evaluate(it, it.u, mergeSettings(S.global, { ...(it.s || {}), reviewDays: o.days }), asOf);
    o.cur += (x.r.orderUpTo || 0) * cost; o.next += (nr.orderUpTo || 0) * cost;
  }
  for (const k of ['A', 'B', 'C']) { tot.cur += t[k].cur; tot.next += t[k].next; }
  return { tiers: t, tot };
}
function rvPreviewHtml(p) {
  const cell = d => `<td class="num ${d > 0 ? 'tr-down' : d < 0 ? 'tr-up' : ''}">${d > 0 ? '−' : d < 0 ? '+' : ''}${fmtBaht(Math.abs(d))}</td>`;
  const row = k => { const o = p.tiers[k];
    return `<tr><td>${RV_TIER_LBL[k]}</td><td class="num">${fmt(o.n)}</td><td class="num">${o.days} วัน</td><td class="num">${fmtBaht(o.cur)}</td><td class="num">${fmtBaht(o.next)}</td>${cell(o.cur - o.next)}</tr>`; };
  const d = p.tot.cur - p.tot.next;
  return `<table class="tbl"><thead><tr><th>กลุ่ม</th><th class="num">SKU</th><th class="num">รอบสั่งใหม่</th><th class="num">เงินจมตอนนี้</th><th class="num">หลังเปลี่ยน</th><th class="num">ลดลง</th></tr></thead>
    <tbody>${['A', 'B', 'C'].map(row).join('')}</tbody>
    <tfoot><tr><th>รวม</th><th class="num">${fmt(p.tot.n)}</th><th></th><th class="num">${fmtBaht(p.tot.cur)}</th><th class="num">${fmtBaht(p.tot.next)}</th>${cell(d).replace('<td', '<th').replace('</td>', '</th>')}</tr></tfoot></table>
    <div class="small muted" style="margin-top:6px">เงินจม = Σ (ระดับสั่งถึง × ต้นทุน/หน่วย) จาก <code>evaluate()</code> ตัวเดียวกับทั้งเว็บ ·
    <b>Safety stock ไม่ถูกลดแม้แต่หน่วยเดียว</b> ระดับบริการจึงไม่ลดลง — ที่ลดคือของที่ถือไว้รอรอบสั่งถัดไป ·
    ${fmt(p.tot.noCost)} SKU ไม่มีต้นทุนในระบบ จึงนับจำนวนแต่ไม่นับเงิน ·
    ยังไม่บันทึกอะไรจนกว่าจะกด "ใช้ค่านี้"</div>`;
}
function rvPanelHtml() {
  const t = rvTiers(), ro = !isPlanner();
  const f = k => `<label><span>${RV_TIER_LBL[k]} (วัน)</span><input type="number" min="1" max="180" id="rvD${k}" value="${t[k]}" ${ro ? 'disabled' : ''}></label>`;
  return `<div class="card" style="margin-bottom:12px;border-left:3px solid var(--blue)">
    <h3>⏱️ รอบสั่งซื้อสองความเร็ว <span class="small muted">ตั้งรอบสั่งตามความสำคัญ แทนการใช้ 30 วันเท่ากันทุกตัว</span></h3>
    <p class="small muted" style="margin:6px 0 10px">ของที่ต้องเผื่อเป็นสัดส่วนกับ √(Lead time + รอบสั่ง) — สั่งถี่ขึ้นเฉพาะของสำคัญจึงลดเงินจมได้<b>โดยไม่ต้องลด Safety stock</b>
      · ปุ่มนี้เขียนค่า "รอบการสั่ง" <b>ราย SKU</b> (ทับค่ากลาง) แก้รายตัวทีหลังได้ที่การ์ด "ปรับค่าเฉพาะ SKU" · กลุ่มมาจากชั้น ABC ของโมเดล + SKU ที่ทีมตั้ง VED = Vital</p>
    <div class="form" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px">${['A', 'B', 'C'].map(f).join('')}</div>
    <div style="margin-top:10px;display:flex;flex-wrap:wrap;gap:6px">
      <button class="btn btn-sm" id="rvPrev">📊 ดูผลกระทบก่อน</button>
      ${ro ? '' : '<button class="btn btn-sm btn-primary" id="rvApply" disabled>✅ ใช้ค่านี้</button>'}
      ${ro ? '' : '<button class="btn btn-sm" id="rvVital" title="ตั้ง VED = Vital ให้หัว Ulthera / MPT / Oligio (ขาดแล้วเครื่องไม่เดิน แม้บางขนาดจะเป็นชั้น C ตามมูลค่า)">🏷️ ตั้ง Vital ให้หัวเครื่อง</button>'}
      ${ro ? '' : '<button class="btn btn-sm" id="rvClear">↩ ล้างรอบสั่งราย SKU</button>'}
    </div>
    <div id="rvOut" class="small muted" style="margin-top:10px">กด "ดูผลกระทบก่อน" เพื่อคำนวณจากข้อมูลปัจจุบัน (ยังไม่บันทึกอะไร)</div>
  </div>`;
}
// ส่งคำสั่งตั้งค่าเป็นกลุ่ม แยกตามบริษัท (รหัสซ้ำข้ามบริษัทได้)
async function rvBulk(byCo, set) {
  let n = 0;
  for (const [co, codes] of Object.entries(byCo)) {
    if (!codes.length) continue;
    const r = await api('/api/sku-settings/bulk', { method: 'POST', body: { company: co, codes, set } });
    n += r.rows || 0;
  }
  return n;
}

function viewSettings(el) {
  const g = S.global; const ro = !isPlanner();
  const opt = (v, cur, l) => `<option value="${v}" ${String(cur) === String(v) ? 'selected' : ''}>${l}</option>`;
  el.innerHTML = `
  <div class="page-head"><div><h2>ตั้งค่ากลาง</h2><p class="muted">ค่าเหล่านี้ใช้กับทุก SKU ที่ไม่ได้ตั้งค่าเฉพาะตัว · เปลี่ยนแล้วระบบคำนวณใหม่ทั้งหมดทันที</p></div></div>
  <div class="callout" style="margin-bottom:12px">🧩 เวอร์ชันโค้ดหน้าเว็บที่เบราว์เซอร์ใช้อยู่: <b>${esc(APP_BUILD)}</b>
    <button class="btn btn-sm" id="btnHardReload" style="margin-left:10px">🔄 ล้างแคชแล้วโหลดใหม่</button>
    <div class="small muted" style="margin-top:4px">ถ้าเพิ่งได้โค้ดใหม่มาแต่หน้าเว็บยังทำงานแบบเดิม (เช่น ขึ้น error เก่าๆ) ให้กดปุ่มนี้ 1 ครั้ง</div></div>
  ${ro ? '<div class="viewer-note" style="margin-bottom:12px">ทีมของคุณดูได้อย่างเดียว</div>' : ''}
  <div class="callout" style="margin-bottom:12px;border-left-color:var(--blue)">🤖 <b>ค่าพยากรณ์จากโมเดล DP-Forecast</b> —
    ${S.fcMeta ? Object.entries(S.fcMeta).map(([co, m]) => `<b>${esc(COMPANY_LBL[co] || co)}</b> ${fmt(m.rows)} SKU · พยากรณ์เดือน ${esc(m.month || '—')} · ส่งเข้ามาเมื่อ ${fmtDate(m.ts)}`).join(' · ')
      : 'ยังไม่เคยมีข้อมูลเข้ามา — รัน <code>python forecast.py</code> แล้ว <code>python push_to_dp.py</code> ในโฟลเดอร์ <code>Demand_Planning_Dashbaord\\ml</code>'}
    <div class="small muted" style="margin-top:4px">โมเดลอยู่คนละโปรเจกต์ (โฟลเดอร์ <code>ml</code>) · ค่าที่ส่งเข้ามาเก็บเป็น<b>คอลัมน์แยก ไม่ทับข้อมูลเดิม</b> จึงเปิด–ปิดสวิตช์ด้านล่างสลับดูได้ทุกเมื่อ · ความแม่นยำจากการทดสอบย้อนหลัง 7 รอบ: โมเดล 78.8% เทียบค่าเฉลี่ย 12 เดือน 64.1%</div></div>
  ${isPlanner() ? `<div class="callout" style="margin-bottom:12px">📥 <b>นำเข้าจากไฟล์ (ทางสำรอง)</b> — ปกติข้อมูลดึงจาก Odoo ให้เองทุกครั้งที่เปิดโปรแกรม Auto_Approve_Odoo จึงเอาเมนูนี้ออกจากแถบด้านซ้ายแล้ว (17 ก.ย. 2569)
    <a href="#/import" class="btn btn-sm" style="margin-left:10px">เปิดหน้านำเข้าจากไฟล์</a>
    <div class="small muted" style="margin-top:4px">ใช้เฉพาะตอน Odoo ล่มหรืออยากย้อนข้อมูลจากไฟล์เก่า · <b>การนำเข้าไฟล์ Master เขียนทับทั้งแถว</b> ค่าที่แก้ไว้ในเว็บ (Class / MOQ / หมายเหตุ) จะถูกแทนที่ด้วยค่าในไฟล์</div></div>` : ''}
  ${rvPanelHtml()}
  <div class="grid grid-2">
    <div class="card"><h3>การคำนวณ</h3><form id="gForm" class="form">
      <label><span>วิธีคิดค่าเฉลี่ย (AVG)</span><select name="avgMethod">${opt('mean', g.avgMethod, 'เฉลี่ยธรรมดา')}${opt('weighted', g.avgMethod, 'ถ่วงน้ำหนักเดือนล่าสุด')}${opt('trimmed', g.avgMethod, 'ตัดสูงสุด/ต่ำสุดทิ้ง')}${opt('median', g.avgMethod, 'มัธยฐาน')}${opt('max3', g.avgMethod, 'เฉลี่ย 3 เดือนสูงสุด')}</select></label>
      <label><span>ค่าเฉลี่ยจากยอดใช้รายวัน (แทน AVG รายเดือน)</span><select name="avgDaily">${opt(true, g.avgDaily !== false, 'ใช้ (ค่าเริ่ม)')}${opt(false, g.avgDaily !== false, 'ไม่ใช้ — ใช้ AVG รายเดือน')}</select></label>
      <label><span>ย้อนหลังกี่วัน (ยอดใช้รายวัน)</span><select name="avgDailyDays">${[30, 60, 90].map(n => opt(n, g.avgDailyDays || 60, n + ' วันล่าสุด')).join('')}</select></label>
      <label><span>จำนวนเดือนที่ใช้เฉลี่ย (เมื่อไม่มีข้อมูลรายวันครบ)</span><select name="avgWindow">${[3, 6, 9, 12].map(n => opt(n, g.avgWindow, n + ' เดือนล่าสุด')).join('')}</select></label>
      <label><span>ไม่นับเดือนที่ใช้ 0</span><select name="excludeZeroMonths">${opt(false, g.excludeZeroMonths, 'ไม่ (ค่า default)')}${opt(true, g.excludeZeroMonths, 'ใช่')}</select></label>
      <label><span>วิธีคิด Safety stock</span><select name="safetyMethod">${opt('days', g.safetyMethod, 'จำนวนวันของการใช้')}${opt('stat', g.safetyMethod, 'สถิติ z × σ × √LT')}</select></label>
      <label><span>Safety stock (วัน)</span><input type="number" name="safetyDays" value="${g.safetyDays}"></label>
      <label><span>Service level (แบบสถิติ)</span><select name="serviceLevel">${[0.8, 0.85, 0.9, 0.95, 0.975, 0.99].map(v => opt(v, g.serviceLevel, v * 100 + '%')).join('')}</select></label>
      <label><span>รอบการสั่งซื้อ (วัน)</span><input type="number" name="reviewDays" value="${g.reviewDays}"></label>
      <label><span>เพดานสต็อก (เดือน) → สีน้ำเงิน</span><input type="number" name="maxMonths" value="${g.maxMonths}"></label>
      <label title="สัดส่วน = คงเหลือ ÷ เกณฑ์ระวัง (ตัวเลขเดียวกับในการ์ดสถานะ เช่น 34 ÷ 51 = 0.67) · ต่ำกว่าเส้นนี้ = วิกฤตทันที แม้จะยังเหลือมากกว่า Lead time · ของเขียว/เฝ้าดูมีสัดส่วน ≥ 1 อยู่แล้วจึงไม่กระทบ · Min/Max เทียบเป็นจำนวนชิ้นกับเส้นระวังของมันเอง · 0 = ปิดกฎนี้"><span>🔻 เส้นสัดส่วนวิกฤต (คงเหลือ ÷ เกณฑ์ระวัง)</span><input type="number" step="0.05" min="0" max="1" name="critRatio" value="${g.critRatio ?? 0.85}"></label>
      <label title="ใช้กับป้าย ⚖️ สาขาตุน · คลังขาด — คลังหลักใช้ได้ไม่ถึง LT และสาขาถือของเกินกี่เดือนของการใช้ · 0 = ปิดป้าย (ไม่เปลี่ยนสี/Status)"><span>⚖️ สาขาถือของเกิน (เดือน) = ตุน</span><input type="number" step="0.5" min="0" name="hoardMonths" value="${g.hoardMonths ?? 2}"></label>
      <label><span>Spike ratio (เดือนล่าสุด ÷ AVG)</span><input type="number" step="0.1" name="spikeRatio" value="${g.spikeRatio}"></label>
      <label><span>นับสต็อกสาขา/คลินิกเป็นของพร้อมใช้</span><select name="includeBranch">${opt(true, g.includeBranch, 'นับ')}${opt(false, g.includeBranch, 'ไม่นับ — เฉพาะคลังหลัก (ใช้อยู่)')}</select></label>
      <label><span>ไม่นับ location ลงท้าย RHO / SHO เป็นคลังหลัก</span><select name="excludeRhoSho">${opt(true, g.excludeRhoSho !== false, 'ใช่ (ใช้อยู่)')}${opt(false, g.excludeRhoSho !== false, 'ไม่ใช่')}</select></label>
      <label><span>นับของที่ถูกจองในคลังหลัก (EKW) เป็นของในคลัง</span><select name="countReservedMain">${opt(true, g.countReservedMain !== false, 'ใช่ (ใช้อยู่)')}${opt(false, g.countReservedMain !== false, 'ไม่ใช่ (Available เท่านั้น)')}</select></label>
      <label><span>กลุ่ม A ใช้ Max 3 เดือนคิดจุดสั่ง (กฎ B)</span><select name="peakRuleA">${opt(true, g.peakRuleA !== false, 'ใช่ (ใช้อยู่)')}${opt(false, g.peakRuleA !== false, 'ไม่ใช่')}</select></label>
      <label><span>คลังหลักเป็น 0 = วิกฤตทันที</span><select name="mainZeroRed">${opt(true, g.mainZeroRed !== false, 'ใช่ (ใช้อยู่)')}${opt(false, g.mainZeroRed !== false, 'ไม่ใช่')}</select></label>
      <label><span>สินค้าทดแทน: ให้สี/Status จากผลรวมกลุ่ม</span><select name="poolSubs">${opt(true, g.poolSubs, 'ใช่ (รวม Σ การใช้ vs Σ สต็อกของกลุ่ม)')}${opt(false, g.poolSubs, 'ไม่ (ดูทีละ SKU)')}</select></label>
      <label><span>ใช้ PO ค้างส่งในการให้สี</span><select name="includePO">${opt(false, g.includePO, 'ไม่ (ให้สีจากของในมือ)')}${opt(true, g.includePO, 'ใช่ (นับ PO เป็นของแล้ว)')}</select></label>
      <label><span>หักของใกล้หมดอายุออกจากคงเหลือ</span><select name="subtractExpiring">${opt(false, g.subtractExpiring, 'ไม่')}${opt(true, g.subtractExpiring, 'ใช่')}</select></label>
      <label class="full" style="border-top:1px solid var(--grid);padding-top:10px;margin-top:4px"><span><b>🏆 สลับราย SKU ตามคะแนน (AI / สูตรเดิม / เท่าเดือนก่อน)</b> <span class="small muted">(SKU ที่สูตรเดิมหรือเดาเท่าเดือนก่อนชนะ AI ขาด ≥ 10 จุดใน 3 เดือนล่าสุดของกระดานคะแนน 🏆 → ใช้ตัวที่ชนะคำนวณจริง)</span></span>
        <select name="skuChampion">${opt(true, g.skuChampion ?? true, 'ใช้ (แนะนำ)')}${opt(false, g.skuChampion ?? true, 'ไม่ใช้ — ใช้ AI ตาม Class อย่างเดียว')}</select></label>
      <label class="full" style="border-top:1px solid var(--grid);padding-top:10px;margin-top:4px"><span><b>🔺 ความเข้มของการเตือน (วิกฤต / ระวัง / เฝ้าดู)</b> <span class="small muted">(สาขาเพิ่ม → มองแง่ร้ายขึ้น · เลื่อนเส้นแบ่งสีขึ้น ไม่เปลี่ยน ROP/จำนวนเติม)</span></span>
        <select name="alertShift">${[[0, 'ปกติ — เกณฑ์เดิม'], [0.5, 'เข้มขึ้นครึ่งขั้น'], [1, 'เข้มขึ้น 1 ขั้น — ระวังเดิม = วิกฤต · เฝ้าดูเดิม = ระวัง (แนะนำ)'], [2, 'เข้มมาก 2 ขั้น — เฝ้าดูเดิม = วิกฤต (สั่งเติมให้พ้นเส้นระวัง)']].map(([v, l]) => opt(v, g.alertShift ?? 1, l)).join('')}</select></label>
      <label class="full"><span><b>⏱️ เผื่อ Lead time (%)</b> <span class="small muted">(คิดเหมือนของมาช้ากว่าที่ตั้ง เช่น 30% → LT 12 วันใช้วางแผนเป็น 16 วัน · มีผลกับสี ROP และจำนวนแนะนำสั่ง · วันของเข้า/วันที่ใน PR ยังใช้ LT จริง · 0 = ปิด)</span></span><input type="number" min="0" max="200" step="5" name="ltBuffer" value="${g.ltBuffer ?? 30}"></label>
      <label class="full" style="border-top:1px solid var(--grid);padding-top:10px;margin-top:4px"><span><b>🧭 วิธีซื้อตาม Class</b> <span class="small muted">(A AR Assembly B C E = ค่าพยากรณ์ AI + เผื่อ · D = Min/Max · M = Min/Max ไม่เกินอายุยา · S/S1 = Min/Max ถ้าใช้ ≥ N เดือน ไม่งั้นสั่งตามเคส · Class อื่น = สูตรเดิม)</span></span>
        <select name="classPolicy">${opt(true, g.classPolicy ?? true, 'ใช้ (แนะนำ — จากผล backtest 22 ต.ค. 2569)')}${opt(false, g.classPolicy ?? true, 'ไม่ใช้ — สูตรเดิมทั้งระบบ')}</select></label>
      <label><span>S/S1: ใช้กี่เดือนใน 12 ถึงสำรอง</span><input type="number" min="1" max="12" name="policyMinMonths" value="${g.policyMinMonths ?? 4}"></label>
      <label><span>M: เพดาน = ใช้หมดภายใน (สัดส่วนอายุยา)</span><input type="number" step="0.05" min="0.1" max="1" name="shelfCapRatio" value="${g.shelfCapRatio ?? 0.7}"></label>
      <label class="full" style="border-top:1px solid var(--grid);padding-top:10px;margin-top:4px"><span><b>🤖 DP-Forecast — ใช้ค่าพยากรณ์จากโมเดล ML แทนค่าเฉลี่ยย้อนหลัง</b></span>
        <select name="useForecast">${opt(false, g.useForecast, 'ยังไม่ใช้ — คำนวณด้วยค่าเฉลี่ยเหมือนเดิม (แนะนำตอนเริ่ม)')}${opt(true, g.useForecast, 'ใช้ค่าพยากรณ์ (มีผลกับ AVG / ROP / สี / จำนวนแนะนำสั่ง ทั้งระบบ)')}</select></label>
      <label class="full"><span>🤖 คิด Safety stock จากความคลาดเคลื่อนจริงของโมเดล <span class="small muted">(แทนการตั้งเป็นจำนวนวันเท่ากันทุกตัว)</span></span>
        <select name="useForecastSafety">${opt(false, g.useForecastSafety, 'ยังไม่ใช้ — เผื่อตามจำนวนวันด้านบน')}${opt(true, g.useForecastSafety, 'ใช้ตัวคูณของโมเดล (ของนิ่งเผื่อน้อย ของแกว่งเผื่อมาก)')}</select></label>
      <label><span>เพดาน Safety จากโมเดล (วัน)</span><input type="number" name="forecastSafetyCap" value="${g.forecastSafetyCap ?? 60}"></label>
      <label class="full"><span>📝 รายชื่อผู้ใส่หมายเหตุทีม <span class="small muted">(คั่นด้วยจุลภาค ,)</span></span><input name="noteAuthors" value="${esc(noteAuthors().join(', '))}"></label>
    </form>
      <p class="small muted" style="margin:8px 0 0">🔻 ตอนนี้มี <b>${fmt(S.rows.filter(x => x.r.critByRatio).length)}</b> SKU ที่ขึ้น <b>วิกฤต</b> เพราะเส้นสัดส่วน (ถ้าปิดกฎนี้จะกลับเป็น “ระวัง”) — ตั้ง 0 เพื่อปิด</p>
      <div class="form-actions">${ro ? '' : '<button class="btn btn-primary" id="gSave">💾 บันทึกค่ากลาง</button>'}</div></div>
    <div class="card"><h3>เกณฑ์สี (อิง Lead time)</h3>${alertShiftNote(g)}
      <div class="list">
        <div class="list-row"><div><div class="t">${chip('red')} วิกฤต</div><div class="m">วันที่เหลือใช้ &lt; Lead time → สั่งวันนี้ของก็มาไม่ทัน ต้องเร่ง/หาทางอื่น<br><b>หรือ</b> สัดส่วน (คงเหลือ ÷ เกณฑ์ระวัง) &lt; ${fmt(S.global.critRatio ?? 0.85, 2)} — ซอยท่อนล่างของ “ระวัง” ขึ้นมาเป็นวิกฤต</div></div></div>
        <div class="list-row"><div><div class="t">${chip('orange')} ระวัง</div><div class="m">เหลือใช้ &lt; LT + Safety → ต้องเปิด PR/PO ตอนนี้</div></div></div>
        <div class="list-row"><div><div class="t">${chip('yellow')} เฝ้าดู</div><div class="m">เหลือใช้ &lt; LT + Safety + รอบสั่ง → จะถึงจุดสั่งในรอบหน้า</div></div></div>
        <div class="list-row"><div><div class="t">${chip('green')} ไว้ใจได้</div><div class="m">พอใช้ครอบคลุมทั้งรอบ</div></div></div>
        <div class="list-row"><div><div class="t">${chip('blue')} สต็อกเกิน</div><div class="m">เหลือใช้ &gt; เพดาน (เดือน) → ชะลอสั่ง / ระวังหมดอายุ</div></div></div>
        <div class="list-row"><div><div class="t">${chip('grey')} ไม่เคลื่อนไหว</div><div class="m">ไม่มีการใช้ในช่วงที่ดู → ถ้ามีของ = Dead stock</div></div></div>
      </div>
      <h3 style="margin-top:16px">สูตร</h3>
      <pre>ใช้/วัน        = AVG ÷ 30
Safety stock  = ใช้/วัน × safety days   (หรือ z × σวัน × √LT)
ROP           = ใช้/วัน × LT + Safety stock
Order-up-to   = ใช้/วัน × (LT + รอบสั่ง) + Safety stock
แนะนำสั่ง      = Order-up-to − (คงเหลือ + PO ค้าง)  → ปัดตาม MOQ/ทวีคูณ, ไม่เกินเพดานคลัง
เหลือใช้ (วัน)  = คงเหลือ ÷ ใช้/วัน</pre>
      <h3 style="margin-top:16px">รูปสินค้าอัตโนมัติ (Google Programmable Search)</h3>
      <p class="small">สถานะ: ${S.config.imageSearch ? '<span class="tag tag-po">พร้อมใช้ ✓</span>' : '<span class="tag tag-warn">ยังไม่ได้ตั้งค่า</span>'} · ฟรี 100 ครั้ง/วัน (เกินนั้น $5 ต่อ 1,000 ครั้ง)</p>
      <div class="steps small">
        <div>ไปที่ <a href="https://programmablesearchengine.google.com/controlpanel/create" target="_blank">programmablesearchengine.google.com</a> → สร้าง search engine ใหม่ → เลือก "Search the entire web" → เปิด <b>Image search</b> → copy <b>Search engine ID (cx)</b></div>
        <div>ไปที่ <a href="https://console.cloud.google.com/apis/library/customsearch.googleapis.com" target="_blank">Google Cloud Console</a> → Enable "Custom Search API" → Credentials → Create API key</div>
        <div>ใน CMD: <code>npx wrangler secret put GOOGLE_CSE_KEY</code> (วาง API key) และ <code>npx wrangler secret put GOOGLE_CSE_CX</code> (วาง cx) แล้ว <code>npx wrangler deploy</code></div>
      </div>
      <p class="small muted">ไม่ตั้งค่าก็ใช้ได้: SKU ทุกตัวมีภาพประกอบตามประเภทสินค้าให้อยู่แล้ว และในแต่ละ SKU มีปุ่ม 🔍 Google เปิดหน้าค้นรูปให้ลาก/วาง (Ctrl+V) ได้ทันที</p>
      <h3 style="margin-top:16px">ทีมและสิทธิ์</h3><p class="small muted">แก้ PIN / เพิ่มทีมได้ที่ไฟล์ <code>src/pins.js</code> แล้ว deploy ใหม่ · ทีมที่ล็อกอินอยู่: <b>${esc(S.me.team)}</b> (${isPlanner() ? 'planner — แก้ไขได้' : 'viewer — ดูอย่างเดียว'}) <button class="btn btn-sm" id="logoutBtn2">ออกจากระบบ</button></p>
      <h3 style="margin-top:16px">📱 ติดตั้งเป็นแอป (PWA)</h3>
      <p class="small muted"><button class="btn btn-sm btn-primary" id="btnInstall">⬇ ติดตั้งแอปบนเครื่องนี้</button> <span id="installMsg"></span></p>
      <p class="small muted">Windows (Edge/Chrome): กดปุ่มด้านบน หรือไอคอน "ติดตั้ง" ท้ายช่อง URL · ถ้าเคยติดตั้งไปแล้วเบราว์เซอร์จะไม่โชว์ปุ่มอีก — เปิดแอปได้จาก Start menu ("SLC Demand Planning") หรือพิมพ์ <code>edge://apps</code> / <code>chrome://apps</code> แล้วคลิกขวาที่แอป → "สร้างทางลัด/ปักหมุด" เพื่อเอาไอคอนไว้บน Desktop<br>
      iPhone: Safari → Share → "Add to Home Screen" · Android: Chrome ⋮ → "Install app" · ใช้ได้เมื่อเปิดผ่าน URL ของ Cloudflare เท่านั้น (ไม่ใช่ localhost)</p>
    </div>
  </div>`;
  $('#logoutBtn2', el).onclick = () => $('#logoutBtn').click();
  // ---- ⏱️ รอบสั่งซื้อสองความเร็ว ----
  const rvOut = $('#rvOut', el); let rvLast = null;
  const rvRead = () => ({ A: +$('#rvDA', el).value || 30, B: +$('#rvDB', el).value || 30, C: +$('#rvDC', el).value || 30 });
  $('#rvPrev', el).onclick = () => {
    const days = rvRead(); const p = rvPreview(days); rvLast = { days, p };
    rvOut.innerHTML = rvPreviewHtml(p);
    const ap = $('#rvApply', el); if (ap) ap.disabled = false;
  };
  if ($('#rvApply', el)) $('#rvApply', el).onclick = async () => {
    if (!rvLast) return toast('กด "ดูผลกระทบก่อน" ก่อน');
    const d = rvLast.p.tot.cur - rvLast.p.tot.next;
    if (!confirm(`ตั้งรอบการสั่งราย SKU ตามนี้\nA + Vital ${rvLast.days.A} วัน · B ${rvLast.days.B} วัน · C ${rvLast.days.C} วัน\nรวม ${fmt(rvLast.p.tot.n)} SKU · เงินจมเปลี่ยน ${d > 0 ? '−' : '+'}${fmtBaht(Math.abs(d))}\n\nทีมจัดซื้อต้องเปิด PO ถี่ขึ้นจริงตามรอบนี้ ไม่งั้นของจะขาด — ยืนยันไหม?`)) return;
    try {
      let n = 0;
      for (const k of ['A', 'B', 'C']) n += await rvBulk(rvLast.p.tiers[k].byCo, { reviewDays: rvLast.p.tiers[k].days });
      await api('/api/settings', { method: 'PUT', body: { reviewTiers: rvLast.days } });
      toast(`ตั้งรอบสั่งแล้ว ${fmt(n)} แถว ✓ กำลังโหลดใหม่`); await loadData();
    } catch (e) { toast(e.message); }
  };
  if ($('#rvClear', el)) $('#rvClear', el).onclick = async () => {
    if (!confirm('ล้างค่า "รอบการสั่ง" ที่ตั้งไว้ราย SKU ทั้งหมด แล้วกลับไปใช้ค่ากลางของหน้านี้?')) return;
    const byCo = {}; for (const x of S.rows) { const co = x.it.company || 'SLC'; (byCo[co] = byCo[co] || []).push(x.it.code); }
    try { const n = await rvBulk(byCo, { reviewDays: null }); toast(`ล้างแล้ว ${fmt(n)} แถว ✓`); await loadData(); } catch (e) { toast(e.message); }
  };
  if ($('#rvVital', el)) $('#rvVital', el).onclick = async () => {
    const re = /ulthera|oligio|MPT/i; const byCo = {}; let n = 0;
    for (const x of S.rows) if (re.test(String(x.it.name || '') + ' ' + String(x.it.code || ''))) { const co = x.it.company || 'SLC'; (byCo[co] = byCo[co] || []).push(x.it.code); n++; }
    if (!n) return toast('ไม่พบหัว Ulthera / MPT / Oligio ในรายการ');
    if (!confirm(`ตั้ง VED = Vital ให้ ${fmt(n)} รายการ (Ulthera / MPT / Oligio)\nของพวกนี้จะเข้ากลุ่มรอบสั่งเดียวกับชั้น A แม้บางขนาดจะเป็นชั้น B/C ตามมูลค่า — ยืนยันไหม?`)) return;
    try { const m = await rvBulk(byCo, { ved: 'V' }); toast(`ตั้ง Vital แล้ว ${fmt(m)} แถว ✓`); await loadData(); } catch (e) { toast(e.message); }
  };
  // ติดตั้ง PWA: ใช้ event beforeinstallprompt ที่ index.html เก็บไว้ใน window.__bip (เบราว์เซอร์ยิง event นี้ก่อน app.js โหลดเสร็จ)
  const installBtn = $('#btnInstall', el), installMsg = $('#installMsg', el);
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const syncInstall = () => {
    if (standalone) { installBtn.disabled = true; installMsg.textContent = '✓ กำลังใช้งานในโหมดแอปอยู่แล้ว'; }
    else if (window.__bip) { installBtn.disabled = false; installMsg.textContent = ''; }
    else { installBtn.disabled = true; installMsg.textContent = window.__pwaInstalled ? '✓ ติดตั้งแล้ว — เปิดจาก Start menu / ไอคอนแอปได้เลย' : 'เบราว์เซอร์นี้ยังไม่เสนอให้ติดตั้ง (ติดตั้งไปแล้ว หรือเปิดจาก localhost / เบราว์เซอร์ที่ไม่รองรับ) — ดูวิธีด้านล่าง'; }
  };
  syncInstall();
  window.addEventListener('beforeinstallprompt', syncInstall); window.addEventListener('appinstalled', () => { window.__pwaInstalled = true; window.__bip = null; syncInstall(); toast('ติดตั้งแอปแล้ว ✓'); });
  installBtn.onclick = async () => {
    const ev = window.__bip; if (!ev) return syncInstall();
    ev.prompt(); const res = await ev.userChoice.catch(() => null);
    if (res && res.outcome === 'accepted') { window.__bip = null; window.__pwaInstalled = true; }
    syncInstall();
  };
  // ล้าง service worker + แคชทั้งหมด แล้วโหลดหน้าใหม่ — ใช้เมื่อได้โค้ดใหม่มาแต่เบราว์เซอร์ยังใช้ของเก่า
  $('#btnHardReload', el).onclick = async () => {
    try {
      if ('serviceWorker' in navigator) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
      if (window.caches) for (const k of await caches.keys()) await caches.delete(k);
    } catch (e) { /* ไม่เป็นไร ยังโหลดใหม่ได้อยู่ */ }
    location.reload(true);
  };
  if (!ro) $('#gSave', el).onclick = async () => {
    const fd = new FormData($('#gForm', el)); const body = {};
    for (const [k, v] of fd.entries()) body[k] = v === 'true' ? true : v === 'false' ? false : isNaN(+v) ? v : +v;
    if ('noteAuthors' in body) { body.noteAuthors = String(body.noteAuthors).split(',').map(x => x.trim()).filter(Boolean).slice(0, 30); if (!body.noteAuthors.length) delete body.noteAuthors; }
    try { const r = await api('/api/settings', { method: 'PUT', body }); S.global = r.global; recompute(); toast('บันทึกค่ากลางแล้ว ✓ คำนวณใหม่ทั้งหมด'); } catch (e) { toast(e.message); }
  };
}

// ============================================================
//  VIEW: Logs
// ============================================================
async function viewLogs(el) {
  el.innerHTML = `<div class="page-head"><div><h2>Log การใช้งาน</h2><p class="muted">ใครเข้า ใครแก้อะไร เมื่อไร</p></div><div class="toolbar" style="margin:0"><input type="search" id="lq" placeholder="กรอง…"><select id="lAct"><option value="">ทุก action</option>${['LOGIN', 'LOGIN_FAIL', 'LOGOUT', 'SKU_UPDATE', 'SKU_BULK', 'SKU_FIELDS_IMPORT', 'SKU_SETTING_CLEAR', 'IMPORT_DAILY', 'SKU_RESET', 'SKU_NOTE', 'SKU_NOTE_DEL', 'SKU_FIELDS', 'SETTINGS_UPDATE', 'IMPORT', 'IMPORT_FAIL'].map(a => `<option>${a}</option>`).join('')}</select></div></div><div class="tbl-wrap" id="lTbl"><div class="muted" style="padding:12px">กำลังโหลด…</div></div>`;
  const logs = await api('/api/logs?limit=500');
  const render = () => {
    const q = $('#lq', el).value.toLowerCase(); const act = $('#lAct', el).value;
    const rows = logs.filter(l => (!act || l.action === act) && (!q || `${l.team} ${l.target} ${l.detail}`.toLowerCase().includes(q)));
    $('#lTbl', el).innerHTML = `<table><thead><tr><th>เวลา</th><th>ทีม</th><th>Action</th><th>เป้าหมาย</th><th>รายละเอียด</th><th>IP</th></tr></thead><tbody>${rows.map(l => `<tr><td class="small">${new Date(l.ts).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })}</td><td>${esc(l.team)}</td><td><span class="tag ${l.action.includes('FAIL') ? 'tag-crit' : l.action === 'SKU_UPDATE' || l.action === 'IMPORT' ? 'tag-po' : ''}">${esc(l.action)}</span></td><td class="small">${esc(l.target)}</td><td class="small" style="white-space:normal;max-width:480px;word-break:break-all"><code>${esc(l.detail).slice(0, 300)}</code></td><td class="small muted">${esc(l.ip)}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">ไม่มี</td></tr>'}</tbody></table>`;
  };
  $('#lq', el).oninput = render; $('#lAct', el).onchange = render; render();
}

// ---------- init ----------
initPinPad();
window.addEventListener('hashchange', route);
document.addEventListener('click', () => { if (openMsfId) { $$('.msf-pop').forEach(p => p.classList.add('hidden')); openMsfId = null; } });
$('#logoutBtn').onclick = async () => { await api('/api/logout', { method: 'POST' }).catch(() => {}); S.me = null; showLogin(); };
(async () => {
  try { S.me = await api('/api/me'); await boot(); } catch { showLogin(); }
})();

// ============================================================
//  MEDIA: product photo + physical size
// ============================================================
async function loadMedia(it) {
  const box = $('#drMedia'); if (!box) return;
  let m = { image: null, dims: null };
  try { m = await api(`/api/items/${encodeURIComponent(it.company || 'SLC')}/${it.whs}/${it.code}/media`); } catch {}
  const cat = categoryOf(it.name, it.class);
  const q = searchQuery(it);
  const render = () => {
    box.innerHTML = `${m.image ? `<img src="${m.image}" alt="" id="drImg">` : `<div class="media-ph">${iconFor(it.name, it.class)}<span class="small">ภาพประกอบ: ${esc(CATEGORY_LABEL[cat])}</span></div>`}
      ${m.image && /^Odoo/.test(m.updated_by || '') ? `<div class="small muted" style="text-align:center" title="บอท Auto_Approve_Odoo ดึงมาให้ (23 ก.ย. 2569) — จากรูปสินค้าใน Odoo หรือรูปที่แนบในใบรับของ · ทีมอัปโหลดรูปทับได้ บอทจะไม่เขียนทับรูปที่มีอยู่แล้ว">🖼 รูปจาก Odoo${/\(receipt/.test(m.updated_by) ? ' (แนบในใบรับของ)' : ''}</div>` : ''}
      <div class="media-dims">${m.dims ? `<b>ขนาด/บรรจุ:</b> ${esc(m.dims)}` : '<span class="muted small">ยังไม่ระบุขนาด</span>'}</div>
      ${isPlanner() ? `<div class="media-actions">
        <a class="btn btn-sm" href="https://www.google.com/search?tbm=isch&q=${encodeURIComponent(q)}" target="_blank" rel="noopener" title="เปิด Google Images แล้วลากรูปมาวางที่นี่ หรือ copy รูปแล้ว Ctrl+V">🔍 Google</a>
        <label class="btn btn-sm">📷 ไฟล์<input type="file" accept="image/*" id="drImgFile" class="hidden"></label>
        <button class="btn btn-sm" id="drDims">📏 ขนาด</button>${m.image ? '<button class="btn btn-sm btn-ghost btn-danger" id="drImgDel">ลบรูป</button>' : ''}</div>
        <div class="small muted" style="text-align:center">ลากรูป/วางรูป (Ctrl+V) ลงกล่องนี้ได้</div>
        <div id="drCandidates" class="cands"></div>` : ''}`;
    const im = $('#drImg'); if (im) { im.title = 'กดเพื่อขยายรูป'; im.onclick = () => openLightbox(im.src); }
    if (!isPlanner()) return;
    const save = async (dataUrl, srcNote) => { await api(`/api/items/${encodeURIComponent(it.company || 'SLC')}/${it.whs}/${it.code}/media`, { method: 'PUT', body: { image: dataUrl, dims: m.dims } }); m.image = dataUrl; it.has_img = 1; toast('บันทึกรูปแล้ว ✓' + (srcNote ? ' · ' + srcNote : '')); render(); };
    $('#drImgFile').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { await save(await shrinkImage(f, 360)); } catch (err) { toast('อัปโหลดไม่สำเร็จ: ' + err.message); } };
    $('#drDims').onclick = async () => {
      const v = prompt('ขนาด / น้ำหนัก / บรรจุ (เช่น กล่อง 30×20×15 cm · 2.5 kg · 1 ลัง = 50 ชิ้น · เก็บที่คลัง EKW ชั้น A3)', m.dims || ''); if (v === null) return;
      await api(`/api/items/${encodeURIComponent(it.company || 'SLC')}/${it.whs}/${it.code}/media`, { method: 'PUT', body: { dims: v } }); m.dims = v; it.dims = v; toast('บันทึกขนาดแล้ว ✓'); render();
    };
    $('#drImgDel') && ($('#drImgDel').onclick = async () => { await api(`/api/items/${encodeURIComponent(it.company || 'SLC')}/${it.whs}/${it.code}/media`, { method: 'PUT', body: { image: '', dims: m.dims } }); m.image = null; it.has_img = 0; render(); });
    // drag & drop / paste
    box.ondragover = e => { e.preventDefault(); box.classList.add('over'); }; box.ondragleave = () => box.classList.remove('over');
    box.ondrop = async e => {
      e.preventDefault(); box.classList.remove('over');
      try {
        const f = [...e.dataTransfer.files].find(f => f.type.startsWith('image/'));
        if (f) return await save(await shrinkImage(f, 360));
        const html = e.dataTransfer.getData('text/html'); const m2 = html && html.match(/<img[^>]+src="([^"]+)"/i);
        const url = (m2 && m2[1]) || e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain');
        if (url && /^https?:/.test(url)) return await save(await fetchAndShrink(url), 'จากเว็บ');
        toast('ไม่พบรูปในสิ่งที่ลากมา');
      } catch (err) { toast('ดึงรูปไม่สำเร็จ: ' + err.message); }
    };
    document.onpaste = async e => {
      if ($('#drawer').classList.contains('hidden')) return;
      const item = [...(e.clipboardData?.items || [])].find(i => i.type.startsWith('image/'));
      if (item) { e.preventDefault(); try { await save(await shrinkImage(item.getAsFile(), 360)); } catch (err) { toast(err.message); } }
    };
  };
  render();
}
function searchQuery(it) {
  // strip codes / bracketed junk, keep the product name + first size token
  let n = String(it.name || '').replace(/\[[^\]]*\]/g, ' ').replace(/\((?:Volume|Size|Strength|Model|Length|Color)[^)]*\)/gi, m => ' ' + m.replace(/^\((?:Volume|Size|Strength|Model|Length|Color):\s*/i, '').replace(/\)$/, '')).replace(/\s+/g, ' ').trim();
  return n.slice(0, 80);
}
async function fetchAndShrink(url, fallback) {
  const tryUrl = async u => { const r = await fetch(`/api/fetch-image?url=${encodeURIComponent(u)}`, { credentials: 'same-origin' }); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || r.statusText); return shrinkImage(await r.blob(), 360); };
  try { return await tryUrl(url); } catch (e) { if (fallback) return tryUrl(fallback); throw e; }
}
function shrinkImage(file, max) {
  return new Promise((res, rej) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => { const sc = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc); const g2 = c.getContext('2d'); g2.fillStyle = '#fff'; g2.fillRect(0, 0, c.width, c.height); g2.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.82)); };
    img.onerror = () => rej(new Error('อ่านรูปไม่ได้')); img.src = url;
  });
}

// ============================================================
//  STOCK PROJECTION chart (runway with ROP / Safety / Max / MOQ bands)
// ============================================================
// 20 ต.ค. 2569: เส้น "จุดสั่งซื้อแบบมี Buffer" = ROP × (1 + buffer%) — เจ้าของเห็นสต็อกต่ำกว่า ROP แล้วไม่สบายใจ อยากได้เส้นสั่งก่อนถึง ROP (ค่าเริ่มต้น 10% ปรับได้ จำไว้ในเบราว์เซอร์)
const ropBuf = () => { try { const v = localStorage.getItem('dp-rop-buf'); const n = v === null ? 10 : +v; return isFinite(n) && n >= 0 && n <= 100 ? n : 10; } catch { return 10; } };
function drawProjection(it, r, cfg, whatIf = 0) {
  const ctx = $('#drProj'); if (!ctx || !window.Chart) return;
  S.charts.proj?.destroy();
  const bufPct = ropBuf(), ropB = r.rop > 0 && bufPct > 0 ? Math.round(r.rop * (1 + bufPct / 100)) : 0;
  { const bi = $('#drBuf'); if (bi) { bi.value = bufPct; bi.onchange = () => { const v = Math.min(100, Math.max(0, +bi.value || 0)); try { localStorage.setItem('dp-rop-buf', String(v)); } catch { } drawProjection(it, r, cfg, whatIf); const f = $('#drRopGap'); if (f) f.innerHTML = ropGapHtml(r); }; } }
  const daily = r.daily; const lt = r.lt;
  const asOf = S.asOf ? new Date(S.asOf) : new Date();
  // "today" may be later than the data date (asOf) if the file hasn't been re-imported in a while
  const todayD = Math.round((Date.now() - asOf.getTime()) / 86400000);
  const H = Math.min(365, Math.max(90, lt + num0(cfg.reviewDays) + 30, (r.covDays || 0) + 15, todayD + 10));
  const labels = Array.from({ length: H + 1 }, (_, d) => d);
  const poEta = r.po > 0 ? (it.pr_date ? Math.max(0, Math.round((new Date(it.pr_date).getTime() + lt * 86400000 - asOf.getTime()) / 86400000)) : lt) : null;
  const base = labels.map(d => Math.max(0, r.available - daily * d + (poEta !== null && d >= poEta ? r.po : 0)));
  const order = labels.map(d => Math.max(0, r.available - daily * d + (poEta !== null && d >= poEta ? r.po : 0) + (d >= lt ? (whatIf || r.suggestQty) : 0)));
  const line = (v, label, color, dash) => ({ type: 'line', label, data: labels.map(() => v), borderColor: color, borderWidth: 1.5, borderDash: dash, pointRadius: 0, fill: false });
  const ds = [
    { type: 'line', label: 'สต็อกถ้าไม่สั่งเพิ่ม', data: base, borderColor: '#155f70', backgroundColor: 'rgba(46,174,202,.18)', fill: true, borderWidth: 2.5, pointRadius: 0, tension: 0 },
    { type: 'line', label: `ถ้าสั่ง ${fmt(whatIf || r.suggestQty)} ${it.uom} วันนี้ (มาถึงวันที่ ${lt})`, data: order, borderColor: '#7b5fd8', borderWidth: 2, borderDash: [6, 4], pointRadius: 0, tension: 0, hidden: !(whatIf || r.suggestQty) },
    line(r.orderUpTo, 'Max (Order-up-to)', '#7b5fd8', [2, 3]),
    line(r.rop, 'ROP จุดสั่งซื้อ', '#f07b4f', [6, 3]),
    ...(ropB ? [line(ropB, `ROP+${bufPct}% (สั่งก่อนถึง ROP)`, '#d99a00', [10, 4])] : []),
    line(r.safety, 'Safety stock (Min)', '#e0475b', [3, 3]),
  ];
  if (num0(it.moq) > 0) ds.push(line(it.moq, `MOQ ${fmt(it.moq)}`, '#8fa4aa', [1, 3]));
  const zones = { id: 'zones', beforeDraw(ch) { const { ctx: c, chartArea: a, scales: { y } } = ch; if (!a) return; const band = (from, to, color) => { const y1 = y.getPixelForValue(Math.min(to, y.max)), y2 = y.getPixelForValue(Math.max(from, y.min)); if (y2 <= y1) return; c.fillStyle = color; c.fillRect(a.left, y1, a.right - a.left, y2 - y1); };
    band(0, r.safety, 'rgba(224,71,91,.08)'); band(r.safety, r.rop, 'rgba(240,123,79,.08)'); band(r.rop, r.orderUpTo, 'rgba(18,163,107,.07)'); band(r.orderUpTo, y.max, 'rgba(123,95,216,.07)'); } };
  const todayLine = { id: 'todayLine', afterDraw(ch) {
    if (todayD < 0 || todayD > H) return;
    const { ctx: c, chartArea: a, scales: { x } } = ch; if (!a) return;
    const xPix = x.getPixelForValue(todayD);
    c.save(); c.strokeStyle = '#e0475b'; c.lineWidth = 1.5; c.setLineDash([4, 3]);
    c.beginPath(); c.moveTo(xPix, a.top); c.lineTo(xPix, a.bottom); c.stroke();
    c.setLineDash([]); c.fillStyle = '#e0475b'; c.font = 'bold 11px inherit'; c.textAlign = 'center';
    c.fillText(todayD === 0 ? 'วันนี้' : `วันนี้ (+${todayD})`, xPix, a.top - 4);
    // 📍 จุด "วันนี้อยู่ตรงไหนบนเส้น" (2 ต.ค. 2569) — วงกลมบนเส้นสต็อก + ป้ายบอกเทียบ ROP
    const vNow = base[Math.min(todayD, base.length - 1)] ?? 0;
    const yPix = ch.scales.y.getPixelForValue(vNow);
    const col = vNow < r.safety ? '#e0475b' : vNow < r.rop ? '#f07b4f' : vNow > r.orderUpTo ? '#7b5fd8' : '#12a36b';
    c.beginPath(); c.arc(xPix, yPix, 7, 0, Math.PI * 2); c.fillStyle = col; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#fff'; c.stroke();
    const gap = vNow - r.rop;
    const gp = r.rop > 0 ? ` (${gap < 0 ? '−' : '+'}${fmt(Math.abs(gap) / r.rop * 100, 1)}%)` : '';
    const txt = `วันนี้ ${fmt(vNow)} · ${gap < 0 ? `ต่ำกว่า ROP ${fmt(-gap)}${gp}` : gap === 0 ? 'เท่ากับ ROP' : `เหนือ ROP ${fmt(gap)}${gp}`}`;
    c.font = 'bold 12px sans-serif'; const tw = c.measureText(txt).width + 12;
    let bx = xPix + 12; if (bx + tw > a.right) bx = xPix - 12 - tw;
    let by = yPix - 26; if (by < a.top + 2) by = yPix + 10;
    c.fillStyle = 'rgba(255,255,255,.92)'; c.strokeStyle = col; c.lineWidth = 1.5;
    if (c.roundRect) { c.beginPath(); c.roundRect(bx, by, tw, 20, 6); c.fill(); c.stroke(); } else { c.fillRect(bx, by, tw, 20); c.strokeRect(bx, by, tw, 20); }
    c.fillStyle = col; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(txt, bx + 6, by + 10);
    c.restore();
  } };
  S.charts.proj = new Chart(ctx, { data: { labels, datasets: ds }, plugins: [zones, todayLine],
    options: { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { legend: { display: false }, tooltip: { callbacks: { title: i => `อีก ${i[0].label} วัน (${fmtDate(new Date(asOf.getTime() + (+i[0].label) * 86400000))})` } } },
      scales: { x: { title: { display: true, text: 'วันนับจากวันที่ข้อมูล', color: '#7f959c', font: { size: 11 } }, ticks: { color: '#7f959c', autoSkip: false, maxRotation: 0, callback: (v, i) => i % 30 === 0 ? (window.innerWidth < 600 ? `${i}d` : `${i} วัน · ${fmtDate(new Date(asOf.getTime() + i * 86400000))}`) : null }, grid: { display: false } }, y: { beginAtZero: true, grid: { color: '#e1edf0' }, border: { display: false }, ticks: { color: '#7f959c' } } } } });
  $('#drProjLegend').innerHTML = `<span style="--c:#155f70">สต็อกถ้าไม่สั่ง</span>${(whatIf || r.suggestQty) ? `<span style="--c:#7b5fd8">ถ้าสั่ง ${fmt(whatIf || r.suggestQty)} วันนี้</span>` : ''}<span style="--c:#7b5fd8">Max ${fmt(r.orderUpTo)}</span><span style="--c:#f07b4f">ROP ${fmt(r.rop)}</span>${ropB ? `<span style="--c:#d99a00">ROP+${bufPct}% ${fmt(ropB)}</span>` : ''}<span style="--c:#e0475b">Safety ${fmt(r.safety)}</span>${num0(it.moq) ? `<span style="--c:#8fa4aa">MOQ ${fmt(it.moq)}</span>` : ''}${poEta !== null ? `<span style="--c:#2eaeca">PO ${fmt(r.po)} คาดถึงวันที่ ${poEta}</span>` : ''}${todayD >= 0 && todayD <= H ? `<span style="--c:#e0475b">เส้นประ + จุด = วันนี้${todayD > 0 ? ` (ข้อมูลอายุ ${todayD} วัน)` : ''}</span>` : ''}`;
}
const num0 = v => (v === null || v === undefined || isNaN(+v)) ? 0 : +v;

// ============================================================
//  TEMPLATE download (Excel skeleton in the Master format)
// ============================================================
function downloadTemplate() {
  const wb = XLSX.utils.book_new();
  const today = new Date(); const ref = `${today.getDate()}-${today.getMonth() + 1}-${String(today.getFullYear()).slice(2)}`;
  const m = []; for (let i = 11; i >= 0; i--) { const d = new Date(today.getFullYear(), today.getMonth() - 1 - i, 1); m.push(d.getMonth() + 1); }
  const hdr = ['WHS', 'SLC-MASTER-INV', 'New Inventory ID', 'Old name', 'Class', 'UoM', ...m, 'AVG', 'PO Outstanding (EKW)', 'PO Outstanding (TLH)', 'Near Expired\n(EKW)', 'Near Expired\n(Branch)', 'Near Expired\n(TLH)', 'Remaining month /at EKW', 'Remaining month /at BRANCH', 'Remaining month /at TLH', 'TM * 30', 'RUN OUT OF STOCK DATE', 'SOH\n(EKW)', 'SOH\n(Branch)', 'SOH\n(TLH)', 'SOH\n(TLH-Branch)', 'SOH\n(PHM)', 'EXP. Qty', 'PO Outstanding (Total)', 'Total months', 'PR & PO', 'QTY', 'Date', 'STATUS', 'LT', 'WHS Max Capacity', 'UPDATE', 'ACTIVE / INACTIVE', 'Remark', 'Relabelling', 'Concat', 'Supplier'];
  const row1 = ['', today, '', 'ใส่วันที่ของข้อมูล (SOH update) ในเซลล์ B1 — ระบบใช้กำหนดปีของคอลัมน์เดือน']; row1[hdr.indexOf('SOH\n(EKW)')] = 'SOH update :' + ref;
  const ex = (whs, code, id, name, cls, uom, usage, soh, lt, status, sup) => { const r = [whs, code, id, name, cls, uom, ...usage, Math.round(usage.slice(-3).reduce((a, b) => a + b, 0) / 3), 0, 0, 0, 0, 0, 0, 0, 0, 0, '', ...soh, 0, 0, 0, '', 0, '', status, lt, '', '', 'ACTIVE', '', whs, whs + code, sup]; return r; };
  const rows = [row1, hdr,
    ex('EKW', 'IN000000427', 'FM1-80-M13018-06', '3M Cold/Hot pack gel', 'C', 'pc', [46, 45, 99, 55, 62, 27, 107, 68, 29, 13, 55, 158], [91, 41, 0, 0, 0], 12, 'OK', 'ดีเคเอสเอช-3M THAILAND'),
    ex('TLH', 'IN000000427', 'FM1-80-M13018-06', '3M Cold/Hot pack gel', 'C', 'pc', [105, 173, 143, 134, 165, 143, 152, 157, 204, 194, 172, 99], [0, 0, 0, 6, 24], 12, 'OK', 'ดีเคเอสเอช-3M THAILAND'),
    ex('EKW', 'IN000000164', 'FGP-01-N01001-00', 'NSS 0.9 % Normal Saline for inj. (Volume: 5 ml)', 'AR', 'pc', [4200, 4500, 4800, 5100, 4700, 4300, 4900, 5200, 4600, 4800, 5000, 4715], [9000, 1200, 0, 0, 0], 20, 'PLAN*', 'Siam Pharmaceutical')];
  const ws = XLSX.utils.aoa_to_sheet(rows); ws['!cols'] = hdr.map((h, i) => ({ wch: i === 3 ? 44 : i < 6 ? 16 : 10 }));
  XLSX.utils.book_append_sheet(wb, ws, 'Master (new UOM) #2');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Product Code', 'Cost per Unit', 'Class'], ['FM1-80-M13018-06', 152.38, 'C'], ['FGP-01-N01001-00', 3.74, 'AR']]), 'Cost per Unit');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Type Auto', 'Product Code', 'Vender', 'Cost per Unit (Exc.Vat - THB)', 'Capacity', 'MOQ', 'Multiple Qty'], ['Lorry', 'FGP-01-N01001-00', 'Siam Pharmaceutical', 3.74, 20000, 1000, 500]]), 'Cost_Vender');
  XLSX.writeFile(wb, 'Demand_Planning_Template.xlsx');
}

// ============================================================
//  VIEW: Guide (คัมภีร์)
// ============================================================
/** การ์ดตัวเลขจริงของโมเดล — ดึงจากผล backtest ที่อยู่ในระบบ ไม่ได้พิมพ์ค่าตายตัวไว้
 *  (ถ้ายังไม่มีผลในเครื่อง จะขึ้นข้อความชวนไปดูแท็บความแม่นแทน — ไม่แสดงตัวเลขลอยๆ ที่พิสูจน์ไม่ได้) */
function mlCardStats(sk) {
  const o = KP.data?.fcMetrics?.overall;
  if (!o || !o.p50) {
    return `<div class="callout">ยังไม่มีผล backtest ในเครื่องนี้ —
      เปิดแท็บ <b>🧠 ความแม่นของ AI</b> ก่อน แล้วกลับมาหน้านี้ ตัวเลขจะขึ้นเอง</div>`;
  }
  const pick = k => o[k] ? o[k].Accuracy : null;
  const cards = [
    ['โมเดลของเรา (p50)', pick('p50'), 'ค่าที่ dp ใช้จริง', true],
    ['เดาว่าเดือนหน้า = เดือนนี้', pick('naive'), 'เส้นฐานที่ต้องชนะให้ได้', false],
    ['เฉลี่ย 3 เดือน', pick('ma3_b'), '', false],
    ['เฉลี่ย 12 เดือน', pick('avg12'), 'สูตรเดิมของ dp', false],
  ].filter(x => x[1] !== null && x[1] !== undefined);
  const p = o.p50;
  // MASE ในที่นี้ = MAE ของโมเดล ÷ MAE ของ "เดาเท่าเดือนก่อน" บนชุดทดสอบเดียวกัน = WAPE ÷ WAPE (ตัวหารเท่ากัน)
  // ผลที่ส่งเข้ามาทาง /api/import/forecast-metrics บางชุดไม่มีช่อง MASE (เจอจริงตอนทดสอบ 21 ก.ย. 2569)
  // → คิดจากความแม่นสองตัวที่มีอยู่แทน ได้ค่าเดียวกันเป๊ะ (0.213 ÷ 0.2298 = 0.927 ตรงกับ metrics.json)
  const mase = Number.isFinite(p.MASE) ? p.MASE
    : (o.naive && Number.isFinite(o.naive.Accuracy) && o.naive.Accuracy < 1 && Number.isFinite(p.Accuracy)
      ? (1 - p.Accuracy) / (1 - o.naive.Accuracy) : null);
  // MASE คือตัวเดียวที่บอกว่า "คุ้มกับความซับซ้อนไหม" — ยกขึ้นมาเป็นการ์ดใหญ่ ไม่ให้จมอยู่ในแถวตัวเลขเล็ก
  const maseGain = (mase !== null && mase !== undefined) ? (1 - mase) * 100 : null;
  const maseCls = maseGain === null ? '' : (maseGain >= 20 ? ' good' : maseGain >= 5 ? ' warn' : ' bad');
  const maseWord = maseGain === null ? '' : (maseGain >= 20 ? 'ดีกว่าชัดเจน' : maseGain >= 5 ? 'ดีกว่านิดหน่อย' : maseGain > 0 ? 'ดีกว่าแทบไม่ต่าง' : 'แย่กว่าการเดา');
  return `<div class="kpi-grid" style="margin-bottom:10px">
    ${cards.map(([l, v, note, good]) => `<div class="kpi-card${good ? ' good' : ''}"><div class="l">${esc(l)}</div>
      <div class="v">${fmt(v * 100, 1)}%</div><div class="s muted">${esc(note)}</div></div>`).join('')}
  </div>

  <div class="kpi-grid" style="margin-bottom:10px">
    <div class="kpi-card${maseCls}" title="MASE = ความผิดพลาดของโมเดล ÷ ความผิดพลาดของการเดาว่าเดือนหน้าเท่าเดือนนี้ · ต่ำกว่า 1 = ดีกว่าการเดา">
      <div class="l">MASE เทียบกับ “เดาเท่าเดือนก่อน”</div>
      <div class="v">${fmt(mase, 3)}</div>
      <div class="s muted">${maseGain === null ? '' : `พลาดน้อยกว่าการเดา <b>${fmt(maseGain, 1)}%</b> — ${esc(maseWord)}`}</div></div>
    ${sk ? `
    <div class="kpi-card${sk.med >= 0.6 ? ' good' : sk.med >= 0.4 ? ' warn' : ' bad'}"
      title="คิดความแม่นทีละ SKU แล้วเอาตัวที่อยู่ตรงกลางมา · สูตรเดียวกับตัวบน ต่างแค่ไม่ถ่วงน้ำหนักปริมาณ">
      <div class="l">ความแม่นรายตัว — <b>มัธยฐาน</b></div>
      <div class="v">${fmt(sk.med * 100, 1)}%</div>
      <div class="s muted">จาก <b>${fmt(sk.used)}</b> SKU ที่มีการใช้จริง</div></div>
    <div class="kpi-card${sk.winPct >= 0.6 ? ' good' : sk.winPct >= 0.5 ? ' warn' : ' bad'}"
      title="นับทีละ SKU ว่าโมเดลแม่นกว่าการเดาเท่าเดือนก่อนหรือไม่">
      <div class="l">ชนะ “เดาเท่าเดือนก่อน” กี่ SKU</div>
      <div class="v">${fmt(sk.winPct * 100, 0)}%</div>
      <div class="s muted">${fmt(sk.win)} ชนะ · ${fmt(sk.tie)} เสมอ · ${fmt(sk.lose)} แพ้</div></div>` : ''}
  </div>

  ${sk ? `<div class="facts" style="margin-bottom:10px">
    <div class="fact" title="10% ของ SKU แม่นน้อยกว่านี้"><span class="l">แย่สุด 10%</span><span class="v">${fmt(sk.p10 * 100, 1)}%</span></div>
    <div class="fact"><span class="l">ควอไทล์ล่าง</span><span class="v">${fmt(sk.q1 * 100, 1)}%</span></div>
    <div class="fact"><span class="l">มัธยฐาน</span><span class="v">${fmt(sk.med * 100, 1)}%</span></div>
    <div class="fact"><span class="l">ควอไทล์บน</span><span class="v">${fmt(sk.q3 * 100, 1)}%</span></div>
    <div class="fact" title="10% ของ SKU แม่นมากกว่านี้"><span class="l">ดีสุด 10%</span><span class="v">${fmt(sk.p90 * 100, 1)}%</span></div>
    <div class="fact" title="ทายแล้วแย่กว่าไม่ทายเลย"><span class="l">ติดลบ</span><span class="v">${fmt(sk.neg)} ตัว (${fmt(sk.neg / sk.used * 100, 0)}%)</span></div>
    <div class="fact" title="ไม่มีการใช้เลยตลอดช่วงทดสอบ — ตัดออกจากการนับความแม่นเพราะหารศูนย์ไม่ได้"><span class="l">ไม่มีการใช้เลย</span><span class="v">${fmt(sk.zero)} จาก ${fmt(sk.total)}</span></div>
  </div>` : ''}

  <div class="facts" style="margin-bottom:10px">
    <div class="fact"><span class="l">ทดสอบกับกี่แถว</span><span class="v">${fmt(p.n)}</span></div>
    <div class="fact" title="พลาดเฉลี่ยกี่ชิ้นต่อการทาย 1 ครั้ง"><span class="l">MAE</span><span class="v">${fmt(p.MAE, 1)}</span></div>
    <div class="fact" title="เทียบกับการเดาว่าเดือนหน้าเท่าเดือนนี้ — ต่ำกว่า 1 = ดีกว่าเดา"><span class="l">MASE</span><span class="v">${fmt(mase, 2)}</span></div>
    <div class="fact" title="บวก = เอนไปทางทายเกิน · ลบ = เอนไปทางทายขาด"><span class="l">Bias</span><span class="v">${p.Bias > 0 ? '+' : ''}${fmt(p.Bias * 100, 1)}%</span></div>
  </div>

  <div class="howto mini"><b>อ่านการ์ดข้างบนยังไง:</b> ตัวเลขแถวแรกคือ <b>ความแม่น = 1 − WAPE</b> จาก backtest จริง
    · สิ่งที่ต้องดูไม่ใช่ "โมเดลได้กี่ %" แต่คือ <b>โมเดลชนะ “เดาว่าเดือนหน้า = เดือนนี้” ได้กี่จุด</b>
    ${cards.length >= 2 && cards[1][1] ? `— รอบนี้ชนะอยู่ <b>${fmt((cards[0][1] - cards[1][1]) * 100, 1)} จุด</b>` : ''}
    ${cards.length >= 4 && cards[3][1] ? ` และชนะสูตรเดิมของ dp <b>${fmt((cards[0][1] - cards[3][1]) * 100, 1)} จุด</b>` : ''}
    · ถ้าวันไหนชนะเส้นฐานไม่ขาด แปลว่ายังไม่คุ้มกับความซับซ้อนที่เพิ่มมา</div>

  <div class="callout" style="margin-top:10px"><b>⚠️ สองแถวนี้ไม่ใช่เรื่องเดียวกัน — อ่านผิดแล้วตัดสินใจผิด</b>
    <ul style="margin:6px 0 0;padding-left:20px">
      <li><b>ความแม่น ${fmt(pick('p50') * 100, 1)}% แถวบน = ถ่วงน้ำหนักปริมาณ</b> ของที่ใช้เยอะมีน้ำหนักมาก
        ตัวเลขนี้จึงเป็นความแม่นของ<b>ของขายดีไม่กี่ตัว</b> ไม่ใช่ของทั้ง ${sk ? fmt(sk.total) : ''} SKU
        ${sk ? `— <b>SKU ตรงกลางแม่นแค่ ${fmt(sk.med * 100, 1)}%</b> และ ${fmt(sk.neg)} ตัวติดลบ (ทายแล้วแย่กว่าไม่ทาย)` : ''}</li>
      <li><b>MASE ${fmt(mase, 2)} คือตัวที่บอกว่าคุ้มไหม</b> — เทียบกับ “เฉลี่ย 12 เดือน” จะดูชนะขาด
        แต่นั่นเพราะเฉลี่ย 12 เดือนเป็นเส้นฐานที่ไม่ดี · เทียบกับ <b>“เดาเท่าเดือนก่อน”</b> ซึ่งเป็นเส้นฐานที่ซื่อสัตย์กว่า
        โมเดลพลาดน้อยกว่าแค่ <b>${maseGain === null ? '–' : fmt(maseGain, 1) + '%'}</b></li>
      <li><b>มูลค่าจริงของโมเดลไม่ได้อยู่ที่ % ความแม่น</b> แต่อยู่ที่<b>ของขาดน้อยลงโดยเงินจมไม่เพิ่ม</b>
        — ดูบล็อก <b>④ จุดสั่งซื้อ (ROP)</b> ในแท็บความแม่นของ AI ซึ่งวัดเป็น service level กับเงินจมเป็นบาท</li>
    </ul></div>`;
}

function viewGuide(el) {
  const g = S.global;
  const ex = { avg: 150, lt: 12, sd: 30, rd: 30 }; const daily = ex.avg / 30; const ss = daily * ex.sd; const rop = daily * ex.lt + ss; const max = daily * (ex.lt + ex.rd) + ss;
  el.innerHTML = `
  <div class="page-head"><div><h2>คู่มือ · คัมภีร์ Demand Planning</h2><p class="muted">ทุกตัวเลขในระบบมาจากไหน อ่านยังไง ตัดสินใจยังไง</p></div></div>
  <div class="guide-nav">${['คำศัพท์', 'สูตร + ตัวอย่าง', 'สีสถานะ', 'Status', 'รูปแบบการใช้', 'ABC × XYZ', 'Seasonality', 'กราฟคาดการณ์', 'วิธีทำงานประจำวัน', 'หน่วยนับ', 'ผู้ขาย', 'พยากรณ์ ML', 'นำเข้าจากไฟล์'].map((t, i) => `<a href="#g${i}">${t}</a>`).join('')}<a href="#gai">🛒 เสนอซื้อด้วย AI</a><a href="#gev">🎪 งานพิเศษ</a><a href="#gcp">🔗 ของพ่วง</a><a href="#gbr">🏬 เบิกรายสาขา</a><a href="#gml">🔬 โมเดล AI ทำงานยังไง</a><a href="#gdaily">🗓 อัปเดตข้อมูลประจำวัน</a><a href="#gnote">📝 หมายเหตุทีม</a><a href="#gscore">🏆 กระดานคะแนน AI</a><a href="#ghoard">⚖️ สาขาตุน · คลังขาด</a></div>

  <div class="card" id="gdaily" style="border-left:3px solid var(--brand)"><h3>🗓 อัปเดตข้อมูลประจำวัน (PowerShell)</h3>
    <p class="muted small">ตั้งแต่ 30 ก.ย. 2569 ทุกอย่างรันในเครื่องนี้ ไม่มีข้อมูลออกนอกเครื่อง · เปิด PowerShell แล้ว <b>วางทีละบรรทัด</b> (ไม่มีคอมเมนต์ท้ายบรรทัด — PowerShell จะตีความผิด) · <code>&lt;PIN&gt;</code> = PIN ทีม Demand Planning (planner) ที่ใช้เข้าหน้านี้</p>
    <dl class="dl">
      <dt>① ทุกเช้า — ข้อมูลจาก Odoo (สต็อก · การใช้ · lot · วันที่ PO · ราคา · รูป · เบิกรายสาขา)</dt>
      <dd>ดับเบิลคลิก <b>RUN.bat</b> ของ Auto_Approve_Odoo ก็พอ — บอทเปิดหน้าเว็บนี้ (<code>Start-Dashboard.bat</code>) ให้เองถ้ายังไม่เปิด แล้วส่งข้อมูลเข้าให้อัตโนมัติ · หรือสั่งจาก PowerShell:
<pre class="small" style="white-space:pre-wrap">cd "C:\\Users\\user\\Desktop\\SLC\\vee_Backup\\Project\\Auto_Approve_Odoo\\Auto_Approve"
.\\RUN.bat</pre>
      ถ้าเปิดไว้ทั้งวันแล้วอยากส่งใหม่ กดปุ่ม <b>🔄 ส่งทั้งหมดขึ้น dp อีกครั้ง</b> ในหน้าบอท · <b>ห้ามปิดหน้าต่าง DP Dashboard</b> ระหว่างใช้งาน (ปิด = เว็บหยุด)</dd>
      <dt>② เดือนละครั้ง (ต้นเดือน หลังบอทส่งเดือนที่เพิ่งปิดแล้ว) — ค่าพยากรณ์ AI + 🏆 กระดานคะแนน</dt>
      <dd>ทำ <b>Lumie ก่อน SLC เสมอ</b> (ไฟล์ผลบางไฟล์ใช้ร่วมกัน ตัวที่รันท้ายจะค้างอยู่) · หน้าต่างเดียวกันได้ ไม่ต้องตั้ง <code>$env:…</code> แล้ว (ตั้งแต่ 4 ต.ค. 2569 <code>run_all.py --company</code> เลือกไฟล์ข้อมูลให้เอง):
<pre class="small" style="white-space:pre-wrap">cd "C:\\Users\\user\\Desktop\\SLC\\vee_Backup\\Project\\Demand_Planning_Dashbaord\\Demand_Planning\\ml"
python pull_from_dp.py --pin &lt;PIN&gt; --company Lumie
python run_all.py --company Lumie
python push_to_dp.py --pin &lt;PIN&gt; --company Lumie
python pull_from_dp.py --pin &lt;PIN&gt; --company SLC
python run_all.py --company SLC
python push_to_dp.py --pin &lt;PIN&gt; --company SLC</pre>
      ดูบรรทัด <b>“เดือนที่พยากรณ์”</b> ท้าย run_all ต้องเป็น<b>เดือนปัจจุบัน</b> (ข้อมูลปิดถึงเดือนที่แล้ว) — ถ้าขึ้น ⚠ เก่ากว่าเดือนนี้ = บอทยังไม่ส่งเดือนที่เพิ่งปิด อย่า push · <code>push_to_dp.py</code> อ่านเดือนจากไฟล์ผลเอง <b>ไม่ต้องใส่ --month</b> (ใส่ไม่ตรงกับไฟล์จะถูกปฏิเสธ)
      <br>⚠ ลืม <code>--company</code> ตอน push = ตัวเลขผิดบริษัท · หน้าต่าง DP Dashboard ต้องเปิดค้างไว้ (pull/push คุยกับหน้าเว็บนี้)
      <br>🎯 <code>run_all.py</code> ส่งออก<b>ผลทดสอบย้อนหลังรายสินค้า</b>ให้เว็บเองทุกครั้ง (SLC → <code>backtest_detail.json</code> · Lumie → <code>backtest_detail_lumie.json</code>) · 🏆 ทุกครั้งที่ push ระบบเก็บสำเนาค่าพยากรณ์ไว้ให้ <b>กระดานคะแนน AI</b> เทียบกับของจริงเมื่อเดือนนั้นปิด</dd>
      <dt>③ เดือนละครั้ง (หลัง JO ปิดเดือน) — บริการของแต่ละสาขา (แท็บ 🏬 เบิกรายสาขา → 🩺)</dt>
      <dd><pre class="small" style="white-space:pre-wrap">cd "C:\\Users\\user\\Desktop\\SLC\\vee_Backup\\Project\\Demand_Planning_Dashbaord\\Demand_Planning\\demand-planning-dashboard\\dp"
python scripts\\export_branch_services.py --pin &lt;PIN&gt;</pre>
      อ่าน JO Master (<code>Rental\\data\\Jo_Master_data.parquet</code>) + BOM (<code>BOM_COGS\\public\\margin_data.json</code>) ในเครื่อง · ต้องมี <code>pandas</code>+<code>pyarrow</code> · ใส่ <code>--dry</code> เพื่อดูผลก่อนโดยไม่ส่ง</dd>
      <dt>เช็คว่าทุกอย่างเข้าแล้ว</dt>
      <dd>แถบเหลือง "⚠ ข้อมูลยังไม่ครบ" ด้านบนของแต่ละหน้าหายไป · หน้า <b>Log การใช้งาน</b> มีแถว IMPORT ของวันนี้ · ถ้าบอทขึ้น "เชื่อมต่อ dp ไม่ได้" = หน้าต่าง DP Dashboard ปิดอยู่ ให้ดับเบิลคลิก <code>Start-Dashboard.bat</code> ในโฟลเดอร์ dp</dd>
    </dl>
  </div>

  <div class="card" id="g0"><h3>📖 คำศัพท์</h3><dl class="dl">
    <dt>AVG (ใช้เฉลี่ย/เดือน)</dt><dd>ค่าเฉลี่ยการใช้จริงย้อนหลัง <b>${g.avgWindow} เดือน</b> (ตั้งค่ากลางได้ 3/6/9/12 และเลือกวิธี: เฉลี่ยธรรมดา / ถ่วงน้ำหนักเดือนล่าสุด / ตัดค่าสูงสุด-ต่ำสุดทิ้ง / มัธยฐาน / เฉลี่ย 3 เดือนสูงสุด) — ใช้ต่อวัน = AVG ÷ 30</dd>
    <dt>LT — Lead time</dt><dd>จำนวน <b>วัน</b> ตั้งแต่เปิด PO จนของถึงคลัง (รวมเวลา supplier ผลิต/ส่ง + ตรวจรับ) มาจากคอลัมน์ LT ในไฟล์ ปรับเฉพาะ SKU ได้</dd>
    <dt>Safety stock (SS) — สต็อกกันเหนียว / Min</dt><dd>ของที่เผื่อไว้กันพลาด เช่น supplier ส่งช้า หรือเดือนนั้นใช้เยอะกว่าปกติ ค่ากลาง = การใช้ <b>${g.safetyDays} วัน</b> (หรือเลือกแบบสถิติ: z × σ × √LT ซึ่งจะเผื่อมากขึ้นอัตโนมัติสำหรับตัวที่ใช้แกว่งแรง) — ในกราฟคือเส้นแดง "Min"</dd>
    <dt>ROP — <b>Reorder Point</b> (จุดสั่งซื้อ)</dt><dd>ระดับสต็อกที่ "ต้องกดสั่งเดี๋ยวนี้" ถ้าต่ำกว่านี้แล้วยังไม่สั่ง ของจะหมดก่อนที่ของใหม่จะมาถึง (ROP ไม่ใช่ Return on purchase นะครับ — คำเต็มคือ Reorder Point) สูตร = ใช้ต่อวัน × LT + Safety stock</dd>
    <dt>Order-up-to / Max (เพดานที่ควรเติมถึง)</dt><dd>ระดับที่สั่งเติมให้ถึงในแต่ละรอบ = ใช้ต่อวัน × (LT + รอบสั่ง ${g.reviewDays} วัน) + Safety stock — สั่งแล้วจะพอใช้จนถึงรอบสั่งถัดไปโดยไม่ต้องสั่งบ่อย</dd>
    <dt>รอบการสั่ง (Review period)</dt><dd>ทีมเปิด PO ให้ SKU นี้บ่อยแค่ไหน (ค่ากลาง ${g.reviewDays} วัน) ยิ่งรอบยาว Max ยิ่งสูง</dd>
    <dt>คงเหลือ / พร้อมใช้ (Available)</dt><dd>SOH ทุกที่เก็บของ WHS นั้น — EKW = คลัง + สาขา, TLH = รพ. + TLH-Branch + PHM (ตั้งค่า "ไม่นับสาขา" ได้ถ้าอยากเข้มงวด) · <b>ตั้งแต่ 23 ก.ย. 2569 ตัวเลขจาก Odoo = Available (On hand − ของที่ถูกจองในใบเบิก/ใบส่งที่ยังไม่เสร็จ)</b> ตรงกับคอลัมน์ Available บนหน้า Stock on hand ของ Odoo · ยอดที่จองดูได้ที่การ์ด "สต็อกตามที่เก็บ → จองแล้ว (Odoo)" ในหน้า SKU</dd>
    <dt>PO ค้าง (PO outstanding)</dt><dd>ของที่สั่งไปแล้วแต่ยังไม่ถึง — ไม่นับเป็นของในมือ แต่ระบบใช้ตัดสินว่า "รอส่ง" พอหรือไม่ และแสดงในกราฟคาดการณ์ · ดึงมาจากคอลัมน์ <b>"PO Outstanding"</b> ในไฟล์ Master ตรงๆ (คอลัมน์เดียวกับที่ทีมกรอกในชีท ไม่ได้คำนวณเพิ่ม) — ถ้าตัวเลขนี้ไม่เท่ากับ "QTY" ที่อยู่ในบรรทัด PR/PO ล่าสุด (ดู drawer) แปลว่ามีการรับของบางส่วนแล้ว เหลือ "ค้าง" น้อยกว่า QTY ที่เปิดไว้ตอนแรก</dd>
    <dt>เหลือใช้ (Coverage)</dt><dd>คงเหลือ ÷ ใช้ต่อวัน = อีกกี่วันของจะหมด แปลงเป็นเดือน (÷30) และวันที่หมด</dd>
    <dt>ต้นทุน/หน่วย (Unit cost)</dt><dd>ดึงจาก Odoo ทุกครั้งที่บอทส่ง Master (ตั้งแต่ 21 ก.ย. 2569) ตามลำดับ: <b>ช่อง Cost</b> บนฟอร์มสินค้า (standard_price) → <b>ต้นทุนเฉลี่ย</b> (avg_cost) → <b>PO ล่าสุด</b> ที่จ่ายจริง ÷ จำนวนหน่วยสินค้า ไม่รวม VAT (ป้ายสีส้ม "PO ล่าสุด") → <b>ราคาผู้ขาย</b> ในรายการผู้ขาย เฉพาะเมื่อหน่วยตรงกับหน่วยสินค้า · ชี้ที่ป้ายข้างตัวเลขจะเห็นว่ามาจากทางไหน และซื้อล่าสุดเท่าไรเมื่อไร · SKU ที่ขึ้น "–" คือไม่มีในทางใดเลย ต้องไปตั้ง Cost ใน Odoo</dd>
    <dt>MOQ / ทวีคูณ (Multiple)</dt><dd>จำนวนขั้นต่ำที่ supplier รับสั่ง และหน่วยที่ต้องสั่งเป็นเท่า (เช่น ลังละ 50) จาก sheet Cost_Vender — ระบบปัดจำนวนแนะนำสั่งให้อัตโนมัติ</dd>
    <dt>เพดานคลัง (WHS Max Capacity)</dt><dd>ถ้ากำหนดไว้ ระบบจะไม่แนะนำสั่งเกินที่คลังเก็บได้ (ขึ้นป้าย "cap")</dd>
    <dt>CV — Coefficient of variation</dt><dd>ความผันผวน = SD ÷ AVG · ต่ำกว่า 0.5 = นิ่ง · 0.5–1 = แกว่ง · เกิน 1 = ผันผวนมาก คาดเดายาก</dd>
  </dl></div>

  <div class="card" id="g1" style="margin-top:14px"><h3>🧮 สูตร + ตัวอย่างคำนวณจริง</h3>
    <p>สมมติ SKU หนึ่งใช้เฉลี่ย <b>${ex.avg}</b> ชิ้น/เดือน · LT <b>${ex.lt}</b> วัน · safety <b>${ex.sd}</b> วัน · รอบสั่ง <b>${ex.rd}</b> วัน · คงเหลือ 30 · PO ค้าง 0</p>
    <pre>ใช้ต่อวัน      = ${ex.avg} ÷ 30              = ${daily.toFixed(2)} ชิ้น/วัน
Safety stock  = ${daily.toFixed(2)} × ${ex.sd}              = ${ss.toFixed(0)} ชิ้น   ← เส้น Min
ROP           = ${daily.toFixed(2)} × ${ex.lt} + ${ss.toFixed(0)}        = ${rop.toFixed(0)} ชิ้น   ← ถ้าสต็อกต่ำกว่านี้ต้องสั่ง
Order-up-to   = ${daily.toFixed(2)} × (${ex.lt}+${ex.rd}) + ${ss.toFixed(0)}   = ${max.toFixed(0)} ชิ้น   ← เส้น Max
แนะนำสั่ง      = ${max.toFixed(0)} − (30 + 0)          = ${(max - 30).toFixed(0)} ชิ้น  → ปัดตาม MOQ/ทวีคูณ
เหลือใช้       = 30 ÷ ${daily.toFixed(2)}              = ${(30 / daily).toFixed(0)} วัน   < LT ${ex.lt} วัน  → 🔴 วิกฤต</pre>
    <p class="small muted">อ่านง่ายๆ: <b>ROP คือ "เมื่อไรต้องสั่ง"</b> · <b>Order-up-to คือ "สั่งเท่าไร"</b> · <b>Safety คือ "กันพลาดไว้เท่าไร"</b></p></div>

  <div class="card" id="g2" style="margin-top:14px"><h3>🎨 สีสถานะ (อิง Lead time)</h3><div class="list">
    <div class="list-row"><div><div class="t">${chip('red')} วิกฤต</div><div class="m">เหลือใช้ &lt; LT — สั่งวันนี้ของก็มาไม่ทัน ต้องเร่ง supplier / ยืมสาขา / หาตัวแทน</div></div></div>
    <div class="list-row"><div><div class="t">${chip('orange')} ระวัง</div><div class="m">เหลือใช้ &lt; LT + Safety — ถึงจุดสั่ง (ROP) แล้ว เปิด PR/PO วันนี้</div></div></div>
    <div class="list-row"><div><div class="t">${chip('yellow')} เฝ้าดู</div><div class="m">เหลือใช้ &lt; LT + Safety + รอบสั่ง — จะถึงจุดสั่งภายในรอบหน้า เตรียมรวมกับ supplier เดียวกัน</div></div></div>
    <div class="list-row"><div><div class="t">${chip('green')} ไว้ใจได้</div><div class="m">พอใช้ครอบคลุมทั้งรอบ ไม่ต้องทำอะไร</div></div></div>
    <div class="list-row"><div><div class="t">${chip('blue')} สต็อกเกิน</div><div class="m">เหลือใช้ &gt; ${g.maxMonths} เดือน — เงินจม เสี่ยงหมดอายุ ชะลอสั่ง / โยกไปสาขาที่ใช้</div></div></div>
    <div class="list-row"><div><div class="t">${chip('grey')} ไม่เคลื่อนไหว</div><div class="m">ไม่มีการใช้เลยในช่วงที่ดู — ถ้ามีของ = Dead stock ควรหาทางระบาย</div></div></div>
  </div><p class="small muted" style="margin-top:8px">สีให้จาก "ของในมือ" (ไม่นับ PO) เพื่อความปลอดภัย · ปรับเกณฑ์ได้ทั้งค่ากลางและราย SKU · ถ้ามี PO ค้างระบบจะโชว์สีที่จะเป็นหลังของมาถึงคู่กัน</p></div>

  <div class="card" id="g3" style="margin-top:14px"><h3>🏷 Status ที่ระบบแนะนำ</h3><dl class="dl">
    <dt>PLAN</dt><dd>ต้องเปิด PR/PO — สีแดง/ส้ม และ PO ที่ค้างอยู่ (ถ้ามี) ยังไม่พอ</dd>
    <dt>WAIT_PO (รอส่ง)</dt><dd>สีแดง/ส้ม/เหลือง แต่มี PO ค้างเพียงพอ — ตามของ ไม่ต้องสั่งเพิ่ม</dd>
    <dt>PO_LATE (PO ค้าง)</dt><dd>ทีมกำหนดเองจากหมายเหตุ: PO เลยกำหนดแล้วของยังไม่เข้า — ป้ายแดงให้เห็นว่าต้องตาม vendor · <b>ไม่เปลี่ยนสี</b> (สีบอกความเสี่ยงของขาดตามสต็อกจริง)</dd>
    <dt>OK</dt><dd>พอใช้</dd>
    <dt>OVER</dt><dd>สต็อกเกินเพดาน</dd>
    <dt>DEAD</dt><dd>มีของแต่ไม่ใช้เลย</dd>
    <dt>Status ที่ทีมกำหนดเอง</dt><dd>ทีมเลือก override ได้ต่อ SKU (เช่น HOLD เพราะจะเลิกใช้) ระบบจะจำไว้ — ในตารางแสดง Status ตามที่ทีมเลือก (เอาเมาส์ชี้ดูว่าระบบแนะนำอะไร) · ป้าย "≠ ชีท" = ต่างจาก STATUS ในไฟล์ล่าสุด ควรตรวจสอบ</dd>
  </dl></div>

  <div class="card" id="g4" style="margin-top:14px"><h3>📈 รูปแบบการใช้ (Syntetos-Boylan)</h3><p>จัดกลุ่มจาก 2 มิติ: <b>ใช้บ่อยแค่ไหน</b> (มีเดือนที่ใช้ 0 บ่อยไหม — ADI) และ <b>ปริมาณแกว่งแค่ไหน</b> (CV²)</p><dl class="dl">
    <dt>สม่ำเสมอ (Smooth)</dt><dd>ใช้ทุกเดือน ปริมาณใกล้เคียงกัน → ค่าเฉลี่ยเชื่อถือได้ ตั้ง auto-replenish ได้เลย</dd>
    <dt>ใช้เป็นช่วงๆ (Intermittent)</dt><dd>บางเดือนไม่ใช้ แต่พอใช้ก็ปริมาณคงที่ → เปิด "ไม่นับเดือนที่ใช้ 0" จะได้ AVG ที่ตรงกับตอนใช้จริง</dd>
    <dt>แกว่งแรง (Erratic)</dt><dd>ใช้ทุกเดือนแต่ปริมาณแกว่งมาก → ใช้ safety แบบสถิติ หรือเพิ่ม safety days</dd>
    <dt>กระโดด (Lumpy)</dt><dd>ทั้งใช้ไม่สม่ำเสมอและปริมาณแกว่ง (เช่น implant สั่งตามเคส) → อย่าเชื่อ AVG อย่างเดียว ดูรายตัวและคุยกับแพทย์/หน่วยงาน</dd>
  </dl><p class="small muted">Trend ↗/↘ = เฉลี่ย 3 เดือนท้าย เทียบ 3 เดือนแรกของช่วงที่ดู · ⚡ Spike = เดือนล่าสุด ≥ ${g.spikeRatio}× ของ AVG · ▽ Drop = ≤ 1/${g.spikeRatio}</p></div>

  <div class="card" id="g5" style="margin-top:14px"><h3>🔤 ABC × XYZ — อ่านยังไง แล้วว้าวตรงไหน</h3>
    <p><b>ABC = สำคัญแค่ไหนต่อเงิน</b> (มูลค่าการใช้ต่อเดือน = AVG × ต้นทุน) เรียงจากมากไปน้อยแล้วสะสม: <b>A</b> = กลุ่มบนสุดที่รวมกันได้ 80% ของมูลค่า (มักมีแค่ 10–20% ของ SKU) · <b>B</b> = 15% ถัดมา · <b>C</b> = 5% สุดท้ายที่เหลือ (SKU เยอะแต่เงินน้อย)</p>
    <p><b>XYZ = คาดเดาง่ายแค่ไหน</b> (CV ความผันผวน): <b>X</b> นิ่ง CV &lt; 0.5 · <b>Y</b> แกว่ง 0.5–1 · <b>Z</b> ผันผวน &gt; 1</p>
    <table style="font-size:13px;margin:10px 0"><thead><tr><th></th><th>X นิ่ง</th><th>Y แกว่ง</th><th>Z ผันผวน</th></tr></thead><tbody>
      <tr><th>A เงินเยอะ</th><td style="background:var(--good-bg)"><b>AX — ทำเงิน + เดาได้</b><br>ตั้ง auto-replenish / blanket order ได้ ควบคุมแน่นแต่ไม่ต้องดูทุกวัน</td><td><b>AY</b><br>สำคัญ ดูทุกสัปดาห์ ใส่ safety พอประมาณ</td><td style="background:var(--critical-bg)"><b>AZ — เสี่ยงสุด</b><br>เงินเยอะแต่เดาไม่ได้ ต้องดูรายตัว คุยกับผู้ใช้ก่อนสั่ง</td></tr>
      <tr><th>B</th><td>BX ระบบดูแลได้</td><td>BY ดูรายเดือน</td><td>BZ ระวัง สั่งตามเคส</td></tr>
      <tr><th>C เงินน้อย</th><td>CX สั่งเผื่อเยอะได้ ไม่เปลือง (ลดความถี่สั่ง)</td><td>CY</td><td>CZ ถ้าไม่ใช้พิจารณาตัดออกจากรายการ</td></tr>
    </tbody></table>
    <p class="small muted">ความว้าว: แทนที่จะดู 1,400 SKU เท่ากันหมด ตารางนี้บอกว่า <b>เวลาของทีมควรไปอยู่ที่ช่อง AZ/AY</b> (ไม่กี่สิบตัวแต่เป็นเงินส่วนใหญ่) ส่วน CX ปล่อยให้ระบบ/กฎง่ายๆ ทำแทน · ⚠ SKU ที่ไม่มีต้นทุนใน sheet Cost per Unit จะไม่ถูกจัดกลุ่ม ควรเติมให้ครบ</p></div>

  <div class="card" id="g6" style="margin-top:14px"><h3>🗓 Seasonality heatmap</h3><p>ดัชนีรายเดือน = การใช้เดือนนั้น ÷ ค่าเฉลี่ยทั้งปีของ SKU นั้น แล้วเฉลี่ยทุก SKU ใน class · <b>1.00 = ปกติ</b> · 1.30 = เดือนนั้นใช้มากกว่าปกติ 30% · 0.60 = น้อยกว่าปกติ 40%</p><p class="small muted">ใช้ยังไง: ถ้า class B3 มีดัชนี 1.4 ในเดือน ธ.ค. และ LT 50 วัน → ควรสั่งเผื่อตั้งแต่ กลาง ต.ค. · ปรับ "safety days" ของ SKU เหล่านั้นชั่วคราวก่อนถึงฤดู</p></div>

  <div class="card" id="g7" style="margin-top:14px"><h3>📉 กราฟคาดการณ์สต็อก (Stock runway)</h3><p>เส้นทึบ = สต็อกที่จะเหลือในแต่ละวันถ้าใช้ตาม AVG และไม่สั่งเพิ่ม (กระโดดขึ้นเมื่อ PO ค้างมาถึง) · เส้นประม่วง = ถ้าสั่งตามที่แนะนำวันนี้ ของจะมาถึงในอีก LT วัน</p><p>แถบสีพื้นหลัง: <span class="tag tag-crit">ต่ำกว่า Safety</span> <span class="tag tag-warn">ระหว่าง Safety–ROP</span> <span class="tag" style="background:var(--good-bg)">ROP–Max = โซนปลอดภัย</span> <span class="tag tag-po">เหนือ Max = สต็อกเกิน</span> · จุดที่เส้นทึบตัดเส้น ROP (ส้ม) = วันที่ต้องสั่งอย่างช้าที่สุด · ลองพิมพ์จำนวนในช่อง What-if กราฟจะเปลี่ยนทันที</p></div>

  <div class="card" id="g8" style="margin-top:14px"><h3>☀️ วิธีทำงานประจำวัน (แนะนำ)</h3><div class="steps">
    <div><b>เช้า</b> เปิด "ภาพรวม" ดู hero band + tile แดง/ส้ม → กด tile เพื่อเห็นรายการ</div>
    <div><b>ไล่ 15 อันดับที่ต้องจัดการก่อน</b> คลิกแต่ละตัว ดูกราฟการใช้ + คาดการณ์ ถ้าเห็นด้วยกับจำนวนที่แนะนำ → เปิด PR ใน Odoo แล้วตั้ง Status = WAIT_PO ใส่เลข PR ในหมายเหตุ</div>
    <div><b>ตัวที่ไม่เห็นด้วย</b> ปรับ LT / safety / วิธี AVG ของ SKU นั้น (ระบบจำไว้) หรือตั้ง Status เอง พร้อมเหตุผลในหมายเหตุ — ทุกอย่างมี log</div>
    <div><b>สัปดาห์ละครั้ง</b> ดูหน้า “ผู้ขาย” ว่ามีของที่รวมสั่งกับเจ้าเดียวกันได้ไหม และเช็กหน้า “โปรพิเศษ” ว่าคูปองถูกใช้ไปเท่าไรแล้ว</div>
    <div><b>Export CSV</b> จากหน้ารายการ SKU เพื่อทำใบสรุปสั่งซื้อ / ส่งหัวหน้า</div>
  </div></div>

  <div class="card" id="gnote" style="margin-top:14px"><h3>📝 หมายเหตุทีม — เปลี่ยน Status ได้ (2 ต.ค. 2569)</h3>
    <p>ในหน้า SKU (คอลัมน์ขวาบนสุด) มีการ์ด <b>📝 หมายเหตุทีม</b> ใช้จดเหตุผลที่ระบบไม่รู้ เช่น <i>"ทีม Operation ไม่ให้สั่ง"</i> หรือ <i>"ใช้ของทดแทนตัวอื่น"</i> — เลือก<b>ชื่อผู้ใส่</b> (รายชื่อแก้ได้ที่หน้า ตั้งค่า) พิมพ์ข้อความ แล้วกด 💾 ระบบใส่<b>วันที่และเวลา</b>ให้เอง หมายเหตุเก็บเป็นประวัติ ไม่ทับของเดิม</p>
    <p><b>เปลี่ยน Status เป็น</b>: ✅ <b>ปกติ — ไม่ต้องสั่ง</b> หรือ ⛔ <b>HOLD — ห้ามสั่ง</b> → สีแดง/ส้ม/เหลืองของ SKU นั้นจะกลายเป็น <span class="chip lv-green">ปกติ (ทีมยกเว้น)</span> ทุกหน้า จำนวนแนะนำสั่ง = 0 และไม่ขึ้นในหน้าเสนอซื้อ (AI) · สีที่ระบบคำนวณยังโชว์คู่กันในกล่องสรุปเสมอ
      · 🛒 PLAN / ⏳ WAIT_PO = เปลี่ยนป้าย Status อย่างเดียว ไม่เปลี่ยนสี · ↩ <b>กลับไปใช้ status ตามระบบ</b> = ยกเลิกการยกเว้น · ถ้าเปลี่ยนช่อง "Status ที่ทีมตัดสินใจ" เป็นค่าอื่นทีหลัง การยกเว้นจากหมายเหตุจะหยุดเอง</p>
    <p>SKU ที่มีหมายเหตุจะมีไอคอน <b>📝</b> ต่อท้ายชื่อในตาราง (ชี้เมาส์ดูข้อความล่าสุด)</p>
    <p>⏰ <b>วันหมดอายุของการยกเว้น</b> (3 ต.ค. 2569): ตอนเลือก ✅ ปกติ / ⛔ HOLD ให้เลือก “ยกเว้นถึง” — ตั้งต้น <b>สิ้นเดือนนี้</b> (มี สิ้นเดือนหน้า / 1 วัน / 3 วัน / 7 วัน / 30 วัน / เลือกวันเอง / ไม่หมดอายุ) · พ้นวันนั้นแล้วระบบ<b>กลับไปใช้ status และสีตามระบบเอง</b> (บันทึกใน Log ว่า SKU_NOTE_EXPIRED) · ถ้ายังต้องยกเว้นต่อ ให้บันทึกหมายเหตุใหม่</p>
    <p>📊 หน้า <b>ภาพรวม</b> มีการ์ด <b>✎ ทีมยกเว้นอยู่ N ตัว</b> (บอกด้วยว่ากี่ตัวที่ระบบคำนวณว่าวิกฤต/ใกล้หมด และกี่ตัวจะหมดอายุใน 7 วัน) — กดแล้วไปหน้ารายการ SKU ที่กรองไว้ · หน้ารายการ SKU มีตัวกรอง “✎ ทีมยกเว้นอยู่” ในตัวกรองเพิ่มเติม</p>
    <p>📥 ข้อความเดิมในช่อง “หมายเหตุ” และ “หมายเหตุการอัปเดต” ของชีท Master <b>ย้ายเข้ารายการหมายเหตุทีมแล้วทั้งหมด</b> (ชื่อผู้ใส่ “ชีทเดิม” · วันที่อ่านจากต้นข้อความ เช่น 22-6-26 = 22 มิ.ย. 2026 ถ้าไม่มีใช้วันที่ย้าย) · ถ้านำเข้าไฟล์ Master ที่มีหมายเหตุอีก ระบบย้ายให้เอง ข้อความซ้ำไม่ใส่ซ้ำ · สองช่องนั้นจึงไม่มีในการ์ดข้อมูลหลักแล้ว</p>
    <p class="small muted">การ์ดสรุปหน้า SKU รอบนี้: <b>MOQ</b> แก้ได้บนการ์ดเลย · <b>พร้อมใช้</b> แยก 🏭 คลัง / 🏬 สาขา · <b>SD</b> = ส่วนเบี่ยงเบนมาตรฐานของยอดใช้ต่อเดือน (ปกติใช้ราว AVG ± SD) · <b>🎯 ความแม่นของ AI</b> = ผลทดสอบย้อนหลังของ SKU นั้นตัวเดียว (สูตรเดียวกับการ์ดโมเดล) + ระดับความมั่นใจ · <b>ราคา PO</b> 4 ใบ Mean / Max / Min / Mode พร้อมเลข PO (กดเพื่อดูทุกใบ) · กราฟคาดการณ์มี <b>จุดวันนี้</b> บนเส้นสต็อก บอกว่าต่ำ/เหนือ ROP เท่าไร</p></div>
  <div class="card" id="gscore" style="margin-top:14px"><h3>🏆 กระดานคะแนน AI — ให้คะแนนยังไง (4 ต.ค. 2569)</h3>
    <p>เมนู <b>วิเคราะห์ &amp; ติดตามผล → 🏆 กระดานคะแนน AI</b> ให้คะแนนทุกเดือนที่ปิดว่าใครทายยอดใช้ใกล้ของจริงที่สุด: <b>AI</b> · <b>สูตรเดิม</b> (เฉลี่ย 12 เดือนก่อนหน้า) · <b>เดาเท่าเดือนก่อน</b> — แยก 2 แหล่ง: ✅ <b>ของจริงที่ส่งไป</b> (ค่าที่ <code>push_to_dp.py</code> ส่งไว้ก่อนเดือนเริ่ม ระบบเก็บสำเนาให้เองตั้งแต่ 4 ต.ค. 2569 · คะแนนแรกขึ้นหลังเดือนนั้นปิด) และ 🧪 <b>ทดสอบย้อนหลัง</b> (จำลองจาก run_all.py — มีทันที)</p>
    <p><b>คะแนน = ความแม่น</b> = 1 − Σ|จริง − ทาย| ÷ Σจริง (สูตรเดียวกับการ์ด 🎯 และหน้าความแม่นของ AI) · <b>FVA</b> = AI − สูตรเดิม (จุด) · <b>Bias</b> = (Σทาย − Σจริง) ÷ Σจริง (บวก = ทายสูง ของจะเกิน · ลบ = ทายต่ำ ของจะขาด) · <b>เกรด</b> A ≥ 75% · B 60–75% · C 40–60% · D &lt; 40% หรือแพ้สูตรเดิมเกิน 2 จุด</p>
    <p><b>แชมป์</b>: ดู 3 เดือนล่าสุด — วิธีอื่นจะแทน AI ได้ต้องแม่นกว่าอย่างน้อย <b>2 จุด</b> (รายกลุ่ม) · <b>รายตัว</b> ต้องชนะ ≥ 10 จุด + ใช้จริง ≥ 6 หน่วย + ชนะรายเดือนมากกว่า + ข้อมูล ≥ 3 เดือน · กระดานแค่<b>แนะนำ</b> ไม่เปลี่ยน ROP/แนะนำสั่งให้เอง · การ์ด 🎯 ในหน้า SKU ใช้กติกาเดียวกัน: 🏆 AI แม่นสุด · ≈ สูสี · <b>แนะนำ: สูตรเดิมแม่นกว่า</b> · ชิป “กลุ่มมั่นใจ…” = ความกว้างของช่วงเผื่อของกลุ่ม ไม่ใช่ความแม่นของ SKU นั้น</p>
    <p class="small muted">ประจำเดือน: ปิดเดือน → รัน run_all + push_to_dp เดือนใหม่ (ดู 🗓) → เปิดกระดาน แท็บ ✅ ดูเดือนที่เพิ่งปิด → กลุ่มที่แชมป์เป็นสูตรเดิม ใช้ AVG เดิมเป็นหลัก · เกรด D ติดกัน 2 เดือน จดใน 💡 บันทึกสิ่งที่พบ</p></div>
  <div class="card" id="ghoard" style="margin-top:14px"><h3>⚖️ สาขาตุน · คลังขาด (5 ต.ค. 2569)</h3>
    <p><b>ปัญหา:</b> สาขาเบิกของไปเก็บไว้เยอะ (ตุน) ของในคลังหลักเลยไม่มี → สาขาอื่นขอเบิกไม่ได้ → ต้องเปิด PR สั่งของเข้าคลังเพิ่ม ทั้งที่ของรวมทั้งบริษัทยังพอ = เงินจมสองที่</p>
    <p><b>ระบบติดป้าย ⚖️ เมื่อ</b> (1) ของในคลังหลัก (EKW/TLH) ใช้ได้<b>ไม่ถึง Lead time</b> และ (2) ของที่สาขารวมกัน (Branch + TLH-Branch + PHM) ใช้ได้<b>เกิน ${fmt(S.global.hoardMonths ?? 2)} เดือน</b> ของการใช้ (ตั้งได้ที่ ตั้งค่า → ⚖️ สาขาถือของเกิน)</p>
    <p><b>ตัวอย่าง:</b> ใช้เดือนละ 30 (วันละ 1) · LT 30 วัน · คลังมี 5 = ใช้ได้ 5 วัน (ไม่ถึง LT) · สาขามี 150 = พอ 150 วัน (5 เดือน) → ติดป้าย
      · <b>เกินที่สาขา</b> = 150 − 30×2 = <b>90</b> · <b>ดึงเข้าคลัง</b> = ให้คลังพอถึง LT + safety (30+30 = 60 วัน → ต้องมี 60 มีอยู่ 5) = <b>55</b> (ไม่เกิน 90) · ถ้ามี PO ค้าง 100 → ซ้อนกับของเกิน <b>90</b> = ตรวจว่ายังต้องรับจริงไหม</p>
    <p><b>ดูได้ที่:</b> เมนู <b>งานประจำวัน → ⚖️ สาขาตุน · คลังขาด</b> (รายการ + สาขาที่ถือของเกินมากสุด) · การ์ด KPI ในภาพรวม · ตัวกรองในรายการ SKU · ไอคอน ⚖️ ในตาราง · กล่องใต้สถานะ + การ์ด "⚖️ ของอยู่ที่สาขาไหน" ในหน้า SKU · บรรทัดเตือนในหน้าเสนอซื้อ (AI)</p>
    <p class="small muted"><b>ไม่เปลี่ยนสี / Status / แนะนำสั่ง</b> — เป็นป้ายบอกให้โอนก่อนซื้อ · "ของอยู่ที่สาขาไหน" ต้องใช้บอท Auto_Approve_Odoo รุ่น 5 ต.ค. 2569 (เปิด RUN.bat 1 รอบ) · "ดึงคืนได้" รายสาขาคิดจากการเบิกเฉลี่ย 3 เดือนของสาขานั้นเอง สาขาที่มีของแต่ไม่เบิกเลย = ดึงคืนได้ทั้งหมด</p></div>
  <div class="card" style="margin-top:14px"><h3>💬 ความคิดเห็น / เหตุผลพิเศษ</h3><p>ใน drawer ของแต่ละ SKU (คลิกแถวเพื่อเปิด) มีกล่องข้อความ "ความคิดเห็น / เหตุผลพิเศษ" อยู่ด้านบน ใช้บันทึกเหตุผลที่ไม่ได้มาจากตัวเลขในระบบ เช่น SKU นี้ขึ้นวิกฤตแต่จริงๆ supplier แจ้งว่าของกำลังมา หรือกำลังรอ QC ล็อตใหม่ — กด <b>💾 บันทึก</b> เพื่อบันทึก ระบบจะเก็บว่า<b>ใครบันทึกและเมื่อไร</b>ไว้ให้อัตโนมัติ (ขึ้นใต้กล่องข้อความ และดูประวัติทั้งหมดได้ที่การ์ด "ประวัติการแก้ไข SKU นี้" ด้านล่างของ drawer) · SKU ที่มีความคิดเห็นจะมีไอคอน <b>💬</b> ต่อท้ายชื่อในตาราง "รายการ SKU" ให้เห็นโดยไม่ต้องเปิด drawer</p></div>
  <div class="card" style="margin-top:14px"><h3>🔁 สินค้าทดแทน (Substitute group)</h3><p>สินค้าบางตัวใช้แทนกันได้ (เช่น Botox 50U / 100U, ก๊อซต่างยี่ห้อ) ถ้าดูทีละ SKU ตัวหนึ่งอาจ "วิกฤต" ทั้งที่อีกตัวมีของเต็มคลัง — ใน drawer ของ SKU กดค้นหาแล้วเพิ่มตัวที่ใช้แทนกันได้เข้า <b>กลุ่มทดแทน</b> (ระบบแนะนำตัวชื่อคล้ายกันให้ก่อน) ระบบจะรวม <b>Σ การใช้ต่อเดือน</b> และ <b>Σ สต็อก (+PO)</b> ของทั้งกลุ่ม แล้วคิดเหลือใช้/สีใหม่ · ถ้ารวมกลุ่มแล้วพอ SKU นั้นจะกลายเป็นเขียว/OK พร้อมป้าย <span class="tag tag-po">⇄</span> (ดูค่าตัวเดี่ยวได้ใน tooltip) · ปิดพฤติกรรมนี้ได้ที่ ตั้งค่า → "สินค้าทดแทน" · กลุ่มเป็นสองทางอัตโนมัติ (เพิ่ม B ใน A = A อยู่ในกลุ่ม B ด้วย)</p></div>
  <div class="card" style="margin-top:14px"><h3>🤖 Auto PO (Class AR*)</h3><p>SKU ที่ Class ขึ้นต้นด้วย <b>AR</b> (AR-B1, AR-C …) คือของที่ Odoo สั่งเองตาม reordering rule — มีป้าย <span class="tag tag-po">auto</span> ในตาราง และตัวกรอง "เฉพาะ non-Auto PO" ทั้งหน้าภาพรวมและรายการ SKU เพื่อให้ทีมโฟกัสเฉพาะตัวที่ต้องตัดสินใจเอง</p></div>
  <div class="card" style="margin-top:14px"><h3>📅 วันที่สั่ง / คาดว่าของเข้า / ⏰ PO เกินกำหนดส่ง</h3><p>คอลัมน์ "วันที่สั่ง" = วันที่สั่งของใบ PR/PO ล่าสุด (จาก Odoo ผ่านบอท หรือคอลัมน์ Date ในไฟล์ Master เดิม) · "คาดว่าของเข้า" = วันที่ Odoo ยืนยันจริง <b>(Odoo)</b> = <code>purchase.order.line.date_planned</code> (Expected Arrival) ที่บอทส่งมาทุกวัน ถ้ามีหลายใบเลือกใบที่เข้าเร็วสุด · <b>ถ้าไม่มี = คำนวณ: วันที่สั่ง + Lead time ของ SKU</b> — การ์ด "สต็อกตามที่เก็บ" ในหน้ารายละเอียดติดป้าย <span class="tag tag-po">Odoo</span> หรือ <span class="tag tag-warn">คำนวณ</span> และเขียนวิธีคิดไว้ใต้การ์ดเสมอ (ไม่มีวันที่จาก Odoo เกิดได้เมื่อใบยังเป็น RFQ ไม่ยืนยัน · รับของครบแล้ว · หรือเลขใบมาจากไฟล์ Master ที่ทีมกรอก) · ประมาณจากวันที่สั่ง + Lead time ถ้ายังไม่เคย sync — ถ้า<b>มี PO ค้างส่งจริง</b>และเลยวันนี้แล้วจะขึ้น ⚠ แดง แปลว่าควรตาม vendor (SKU ที่ของมาครบแล้ว/ไม่มี PO ค้างจะไม่ขึ้น ⚠ แม้วันที่ในไฟล์จะเก่า) · กราฟคาดการณ์ใช้วันนี้เป็นจุดที่ PO มาถึง</p><p>หน้า "ภาพรวม" มี tile <b>⏰ PO เกินกำหนดส่ง</b> นับจำนวน SKU ที่เข้าเงื่อนไขนี้ให้อัตโนมัติ (auto-detect) พร้อมนับ SKU ที่ใกล้ครบกำหนดใน 3 วันข้างหน้าด้วย กด tile เพื่อดูรายการ หรือติ๊ก "⏰ PO เกินกำหนดส่ง" ที่หน้า "รายการ SKU" เองก็ได้ · (ทางสำรอง: หน้า "ตั้งค่า" → นำเข้าจากไฟล์ → ช่อง <b>③ อัปเดตวันที่ PO จาก Odoo</b> ลากไฟล์ที่ export จากบอท Auto_Approve_Odoo มาวาง) (ไม่กระทบ SOH/class/ต้นทุน/ค่าที่ทีมตั้งไว้เลย) — สินค้าที่มีทั้งคลัง EKW/TLH จะได้วันที่เดียวกัน (วันส่งของเป็นเรื่องของผู้ขาย ไม่ใช่คลัง)</p></div>
  <div class="card" style="margin-top:14px"><h3>⏳ Lot / วันหมดอายุ (จาก Odoo Stock on hand)</h3><p>คอลัมน์ <b>"หมดอายุ (lot)"</b> ในรายการ SKU = วันหมดอายุที่<b>ใกล้ที่สุด</b>ของ lot ที่ยังมีของอยู่จริง (นับทุก location: คลัง EKW, สาขา, รพ.) พร้อมจำนวน lot และจำนวนที่<b>หมดอายุแล้วแต่ยังค้างในระบบ</b> · สี: <span class="tag tag-crit">แดง</span> หมดอายุแล้ว · <span class="tag tag-warn">ส้ม</span> เหลือ ≤ ${LOT_WARN_DAYS} วัน · <span class="tag tag-po">ฟ้า</span> ≤ ${LOT_WATCH_DAYS} วัน · <span class="tag tag-ok">เขียว</span> ปกติ · นับวันจาก<b>วันนี้จริง</b> ไม่ใช่วันที่ข้อมูลของไฟล์ Master · คลิกแถวเพื่อดูการ์ด <b>"⏳ Lot / วันหมดอายุ"</b> ในหน้ารายละเอียด — ตารางนี้<b>ยุบเป็น 1 บรรทัดต่อ lot</b> (รวมทุกสาขาที่ lot นั้นกระจายอยู่) โชว์จำนวนรวม จำนวนสาขา วันผลิต วันหมดอายุ วันที่เหลือ และช่วงวันรับเข้า · lot ที่อยู่หลายสาขาจะมีลูกศร ▸ <b>กดเพื่อกางดูรายสาขา</b> (จำนวน/ที่จองแล้วของแต่ละสาขา) หรือกดปุ่ม <b>"▾ กางทุก lot"</b> เพื่อกางพร้อมกันทั้งตาราง · ถ้า lot เดียวกันมีวันหมดอายุไม่ตรงกันระหว่างสาขา (ข้อมูลใน Odoo เพี้ยน) จะมีป้ายเตือนและระบบใช้วันที่<b>ใกล้ที่สุด</b>เป็นตัวแทน</p><p><b>ที่มาของข้อมูล</b>: Odoo › Inventory › Stock on hand (1 แถว = สินค้า × location × lot, วันหมดอายุมาจาก lot ตามที่ทีมคลังกรอกตอนรับของ) ดึงผ่านโปรแกรม <b>Auto_Approve_Odoo</b> แท็บ ⏳ วันหมดอายุ → ปุ่ม <b>"🚀 ส่งขึ้น dp"</b> (ส่งเข้ามาตรงๆ ไม่ต้องใช้ไฟล์ — ต้องตั้ง IMPORT_KEY ให้ตรงกัน 2 ฝั่งครั้งเดียว) หรือปุ่ม "📤 Export ให้ dp" → ลากไฟล์ <code>expiry_dp_*.csv</code> มาวางที่เมนู "อัปเดตข้อมูล" · ข้อมูลชุดนี้แยกจากไฟล์ Master (SOH/AVG ยังมาจากไฟล์ Master เหมือนเดิม) และถูก<b>แทนที่ทั้งชุด</b>ทุกครั้งที่นำเข้า lot ที่ใช้หมดแล้วจึงหายไปเอง · จับคู่กับ SKU ด้วยรหัส SLC-MASTER-INV ก่อน ถ้า Odoo ไม่มีรหัสนี้ (สินค้าใหม่ / สินค้า Lumie ทั้งหมด) จะจับคู่ด้วย New Inventory ID แทน · ถ้าตัวเลข "คงเหลือ" กับผลรวม lot ไม่เท่ากัน = ไฟล์ Master กับ Odoo ดึงคนละเวลา (ดูวันที่ข้อมูล lot ในการ์ด)</p></div>
  <div class="card" style="margin-top:14px"><h3>⏳ แท็บ "วันหมดอายุ" (เมนูซ้าย)</h3><p>รวม lot ทุกตัวของทุกสินค้าที่<b>ใกล้หมดอายุ</b>ไว้หน้าเดียว เรียงจากใกล้สุด — การ์ดบน 4 ใบคือ <b>หมดอายุแล้ว</b> (ยังค้างในระบบ Odoo ต้องตัดออก/ตรวจ) · <b>ใกล้หมดอายุ ≤ ${LOT_WARN_DAYS} วัน</b> · <b>เฝ้าระวัง ${LOT_WARN_DAYS + 1}–${LOT_WATCH_DAYS} วัน</b> · <b>⚠ เสี่ยงใช้ไม่ทัน</b> — กดการ์ดเพื่อกรอง · เลือกช่วงวัน / location / ค้นหารหัส-ชื่อ-lot ได้ · ปุ่ม ⬇ CSV ดาวน์โหลดรายการที่กรองอยู่ · คลิกแถวเปิดหน้ารายละเอียด SKU</p>
  <p><b>⚠ เสี่ยงใช้ไม่ทัน</b> คำนวณแบบ <b>FEFO</b> (First-Expire-First-Out: หยิบ lot ที่หมดอายุก่อนไปใช้ก่อน): เรียง lot ของ SKU เดียวกันตามวันหมดอายุ แล้วสะสมจำนวน — lot ไหนที่ "จำนวนสะสมถึง lot นั้น" มากกว่า "AVG/เดือน ÷ 30 × วันที่เหลือ" = ใช้ไม่ทัน ตัวเลขหลัง ~ คือจำนวนที่คาดว่าจะเหลือค้างตอนหมดอายุ · ใช้ AVG เดียวกับหน้า SKU (12 เดือนที่ปิดแล้ว · Lumie มีแค่ 2 เดือน) รวมทุก location เข้าด้วยกัน จึงเป็น<b>ประมาณการ</b>เท่านั้น — ของที่อยู่คนละสาขาอาจใช้ไม่ทันจริงมากกว่านี้ · SKU ที่ไม่มีการใช้เลย (AVG = 0) จะขึ้น "ไม่มีการใช้" แทน · แถวที่ขึ้น "(ไม่อยู่ใน Master)" = Odoo มีสินค้านี้แต่ไฟล์ Master ไม่มี จึงไม่มี AVG ให้เทียบ</p></div>
  <div class="card" style="margin-top:14px"><h3>🔄 ข้อมูลมาจากไหน (ตั้งแต่ 17 ก.ย. 2569)</h3>
  <p>ตัวเลขส่วนใหญ่ในระบบนี้ <b>ดึงจาก Odoo ให้เองอัตโนมัติ</b> ทุกครั้งที่เปิดโปรแกรม Auto_Approve_Odoo ไม่ต้องอัปโหลดไฟล์ Excel รายวันอีกแล้ว — สิ่งที่ดึงมาให้คือ <b>คงเหลือแยกที่เก็บ</b> (คลัง / สาขา / โรงพยาบาล / ห้องยา), <b>การใช้ย้อนหลัง 12 เดือน</b>, <b>PO ค้างรับ</b>, <b>ต้นทุน/หน่วย</b>, ชื่อสินค้า, หน่วยนับ และผู้ขาย · ครบทุกบริษัทใน Odoo</p>
  <p><b>"การใช้ต่อเดือน" นับยังไง</b> — นับตอนของ<b>ออกไปหาลูกค้า</b> (ตัดสต็อกจากการให้บริการ/ขาย) ไม่ใช่ตอนโอนของจากคลังไปสาขา · ตรวจกับไฟล์ Master ที่ทีมทำมือไว้แล้ว 24 SKU × 13 เดือน ตรงกัน <b>92.6% ของช่อง</b> และยอดรวมทั้งปีตรงกันเกือบทุกตัว (มัธยฐานอัตราส่วน 1.0000) — ที่คลาดกันคือรายการคาบเกี่ยวสิ้นเดือน</p>
  <p><b>ค่าที่ยังเป็นของทีม แก้ได้ในระบบนี้เท่านั้น</b> (Odoo ไม่มีเก็บ จึงไม่มีอะไรมาทับ): <b>Class</b> (A/B/C/M/AR), <b>Type</b> (คลัง EKW / รพ. TLH / ทั้งสอง / ห้องยา), <b>Lead time</b>, <b>MOQ</b>, <b>สั่งเป็นทวีคูณของ</b>, <b>เพดานคลัง</b>, <b>Capacity ผู้ขาย</b>, <b>หมายเหตุ</b> และ <b>ACTIVE/INACTIVE</b><br>
  👉 แก้ที่การ์ด <b>"🏷️ ข้อมูลหลักของ SKU"</b> ในหน้ารายละเอียดสินค้า (คลิกแถวใดก็ได้) · แก้ทีละหลายร้อยตัวได้ที่หน้า <b>"รายการ SKU"</b> — ติ๊กช่องหน้าแถว (หรือ "เลือกทั้งหมดที่กรองไว้") แล้วกด <b>"✏️ แก้ค่าหลายตัว"</b> · ทุกการแก้บันทึกชื่อผู้แก้และค่าเดิมไว้ที่เมนู "ประวัติ" และในหน้ารายละเอียดของ SKU นั้น</p>
  <p class="small muted">ข้อยกเว้นเดียว: <b>Type</b> เปลี่ยนหมู่ไม่ได้ ต้องเปิดทีละตัว — เพราะ Type เป็นส่วนหนึ่งของกุญแจหลักของแถว (บริษัท + Type + รหัส) การย้ายจึงเป็นการย้ายแถวจริงๆ และอาจชนกับแถวที่มีรหัสเดียวกันอยู่แล้ว ระบบจะไม่รวมแถวให้เอง</p>
  <p><b>สินค้าที่ Odoo ไม่ส่งข้อมูลมา</b> (ไม่มีของ ไม่มีการใช้ ไม่มี PO) ตัวเลขจะกลายเป็น 0 แต่ค่าที่ทีมตั้งไว้ยังอยู่ครบ · <b>สินค้าใหม่ที่เพิ่งมีใน Odoo</b> จะถูกเพิ่มเข้ามาเองโดยเดา Type จากที่ของวางอยู่ และตั้ง Lead time เริ่มต้นจากผู้ขายใน Odoo ถ้ามี — เข้ามาแล้วทีมมาแก้ Class/MOQ ทีหลังได้</p>
  <p class="small muted"><b>ยังต้องอัปโหลด Excel อยู่ไหม — ไม่ต้องแล้ว</b> (ตั้งแต่ 17 ก.ย. 2569): ตัวเลขมาจาก Odoo เอง และค่าที่ทีมตั้งเองแก้ในเว็บได้ครบทุกตัว · ช่องลากไฟล์ยังเปิดไว้เป็นทางสำรอง แต่ระวัง — การนำเข้าไฟล์ Master เป็นการ<b>เขียนทับทั้งแถว</b> ค่าที่เพิ่งแก้ในเว็บจะถูกแทนที่ด้วยค่าในไฟล์ทันที<br>
  ตัวเลข 2 ตัวที่ไม่มีใน Odoo จึงหยุดนิ่งไว้ที่ค่าจาก Excel ครั้งสุดท้าย: <b>AVG ของชีท</b> และ <b>Status ของชีท</b> (เก็บไว้เฉย ๆ ไม่ได้ใช้ที่ไหนแล้ว — ตัวกรอง "ต่างจากชีท" ถูกถอดออกเมื่อ 19 ก.ย. 2569 เพราะกลายเป็นการเทียบกับไฟล์เก่า ไม่ใช่ของสด) · ส่วน <b>"ใกล้หมดอายุ"</b> เปลี่ยนไปนับจากรายล็อตจริงใน Odoo แล้ว</p></div>
  <div class="card" style="margin-top:14px"><h3>⇪ ลากหลายไฟล์พร้อมกัน (หน้า "ตั้งค่า" → นำเข้าจากไฟล์)</h3><p>ลากไฟล์ทั้งหมดมาวางทีเดียวได้ (Master SLC + Master Lumie + po_dates + expiry_dp) ระบบ<b>ตรวจชนิดจากเนื้อในไฟล์</b> ไม่ใช่จากช่องที่วางหรือชื่อไฟล์: มีหัว SLC-MASTER-INV = Master SLC · มีชีท "Lumie Master" = Master Lumie · มีคอลัมน์ lot + location = Lot/วันหมดอายุ · มีคอลัมน์ code + eta/po = วันที่ PO · ตรวจสรุปแต่ละไฟล์ (บริษัท, จำนวน, เดือน, วันที่ข้อมูล) แล้วกด <b>"นำเข้าทั้งหมด"</b> ครั้งเดียว · ลำดับนำเข้าถูกจัดให้เอง: <b>Master ก่อน → วันที่ PO → Lot</b> เพราะการนำเข้า Master เขียนทับวันที่ PO จาก Odoo (pr_eta) ทั้งแถว ถ้าสลับลำดับวันที่ PO จะหายกลับเป็นค่าประมาณ · ถ้าไฟล์ใดล้มระหว่างทาง คิวจะหยุดตรงนั้น (ไฟล์ก่อนหน้าที่เสร็จแล้วยังคงอยู่) · เมื่อโปรแกรม Auto_Approve_Odoo ส่งข้อมูลเข้ามาตรงด้วยปุ่ม 🚀 จะไม่ต้องลากไฟล์ po_dates/expiry_dp อีกเลย</p></div>
  <div class="card" style="margin-top:14px"><h3>📦 ของในคลังน้อยกว่าการใช้ (AVG / MAX &gt; SOH WHS)</h3><p>KPI ตัวนี้ตอบคำถามง่ายๆ ว่า <b>"ของที่อยู่ในคลังตอนนี้ พอใช้อีกกี่เดือน"</b> โดยเทียบกับ <b>คลังหลักเท่านั้น</b> (SOH WHS = EKW + TLH) <b>ไม่นับของที่สาขา/PHM</b> เพราะของที่กระจายไปสาขาแล้วดึงกลับมาใช้ที่คลังไม่ได้จริงในทางปฏิบัติ</p>
    <dl class="dl"><dt>ตัวเลขใหญ่ (AVG &gt; SOH WHS)</dt><dd>ของในคลังไม่พอแม้แต่การใช้<b>เฉลี่ย 1 เดือน</b> — เร่งด่วน ถ้า Lead time ยาวกว่า 30 วันแปลว่าจะขาดแน่ถ้าไม่มี PO ระหว่างทาง</dd>
    <dt>ตัวเลขในบรรทัดล่าง (MAX &gt; SOH WHS)</dt><dd>ของในคลังไม่พอถ้าเดือนหน้าใช้เท่ากับ<b>เดือนที่ใช้เยอะที่สุด</b>ในช่วงที่ดู — เป็นมุมมองเผื่อเดือนพีค จะมากกว่าตัวแรกเสมอ (เพราะ MAX ≥ AVG)</dd></dl>
    <p class="small muted">กดที่การ์ดเพื่อดูรายการ หรือติ๊ก "📦 คลังน้อยกว่าการใช้" ที่หน้า "รายการ SKU" ก็ได้ · ต่างจากสีสถานะตรงที่ <b>ไม่คิด PO ระหว่างทาง / safety stock / Lead time</b> เลย เป็นการเทียบตรงๆ ระหว่างของในคลังกับการใช้ — SKU ที่ขึ้นในนี้แต่เป็นสีเขียว มักเป็นตัวที่มี PO กำลังจะมาถึงพอดี</p></div>

  <div class="card" style="margin-top:14px"><h3>📐 CV vs SD — ใช้ตัวไหน</h3><p><b>SD</b> (ส่วนเบี่ยงเบนมาตรฐาน) มีหน่วยเป็น "ชิ้น" — SD 30 ของสินค้าที่ใช้ 1,000/เดือน คือนิ่งมาก แต่ SD 30 ของสินค้าที่ใช้ 40/เดือน คือแกว่งหนัก เทียบข้าม SKU ไม่ได้ · <b>CV = SD ÷ AVG</b> ไม่มีหน่วย เทียบได้ทุกตัว: <span class="tag tag-ok">X นิ่ง</span> &lt; 0.5 · <span class="tag tag-warn">Y แกว่ง</span> 0.5–1 · <span class="tag tag-crit">Z ผันผวน</span> &gt; 1 — ระบบจึงใช้ CV เป็นคอลัมน์หลัก (SD ยังดูได้ในกราฟ/สถิติของ drawer และใช้คำนวณ safety stock แบบสถิติ)</p></div>
  <div class="card" style="margin-top:14px"><h3>🖼 รูปสินค้า</h3><p>ทุก SKU มี <b>ภาพประกอบตามประเภท</b> (ยาฉีด / ยาเม็ด / ไซริงค์ / ก๊อซ / ไหม / เจล / เซรั่ม / น้ำยา / implant / อุปกรณ์…) ให้อัตโนมัติจากชื่อสินค้า และใส่ <b>รูปจริง</b> ได้ 3 ทางใน drawer ของแต่ละ SKU: ✨ หารูป (ระบบค้นจากเว็บให้เลือก — ต้องตั้งค่า Google Search ที่หน้า ตั้งค่า, ไม่ได้ตั้งไว้ก็ข้ามไปใช้อีก 2 ทางได้เลย), 🔍 Google (เปิดหน้าค้นรูป แล้วลากรูปมาวางในกล่อง หรือ copy รูปแล้ว Ctrl+V — ไม่ต้องตั้งค่าอะไร), หรือ 📷 อัปโหลดไฟล์จากเครื่อง · รูปจากเว็บเป็นรูป "ใกล้เคียง" เพื่อให้เห็นภาพ ไม่ใช่รูปจาก supplier เสมอไป</p></div>
  <div class="card" style="margin-top:14px"><h3>📐 หน่วยนับ (UoM) และขนาดบรรจุ</h3>
  <p>ตัวเลขทุกตัวในระบบ (ใช้/เดือน · คงเหลือ · ROP · แนะนำสั่ง) นับด้วย <b>หน่วยของ Odoo</b> ซึ่งอาจไม่ใช่หน่วยที่ทีมจัดซื้อสั่งจริง<br>
  ตัวอย่าง: <i>SLC Peptide Serum (Glow Code) (Volume: 3 ml)</i> — ระบบนับเป็น <b>ml</b> จึงขึ้นว่า "แนะนำสั่ง 1,183 ml" ซึ่งเอาไปสั่งของไม่ได้ ต้องรู้ว่า <b>1 ขวด = 3 ml</b> ถึงจะแปลงเป็น <b>≈ 395 ขวด</b></p>
  <dl class="dl">
    <dt>ml · g · cc · L</dt><dd>ปริมาตร/น้ำหนักจริง — มักเป็นของเหลว เซรั่ม ครีม เจล</dd>
    <dt>pc (ชิ้น)</dt><dd>นับเป็นชิ้น — เข็ม ไหม ผ้าก๊อซ ใบมีด ของที่เป็นหน่วยเดี่ยวอยู่แล้ว</dd>
    <dt>Unit (ยูนิต)</dt><dd>หน่วยนับของ Odoo ที่ไม่ได้ระบุชัด — <b>ส่วนใหญ่เท่ากับ 1 ขวด / 1 หลอด / 1 กล่อง</b> แต่ไม่เสมอไป ถ้าไม่แน่ใจให้เช็คกับคลัง</dd>
    <dt>Shot (ช็อต)</dt><dd>จำนวนครั้งที่ยิงได้จาก 1 หัว/ทิป — เช่น Ulthera / Oligio / Volnewmer · ระบบนับเป็นช็อต แต่สั่งซื้อเป็น<b>ทิป</b></dd>
    <dt>Pack of N</dt><dd>ระบบนับเป็น <b>แพ็ค</b> ไม่ใช่ชิ้น — "คงเหลือ 5" หมายถึง 5 แพ็ค = ${'5 × N'} ชิ้น</dd>
    <dt>Tablet · Capsule</dt><dd>เม็ด · แคปซูล</dd>
  </dl>
  <p><b>ระบบพยายามอ่านขนาดบรรจุจากชื่อสินค้าให้เอง</b> (รูปแบบ <code>(Volume: 3 ml)</code>, <code>(Volume: 600 SH)</code>, <code>(Pack of 100)</code>, <code>3,040 shot/Tip</code>) ได้ราว 1 ใน 3 ของ SKU · ตัวที่อ่านได้และหน่วยตรงกัน จะขึ้นบรรทัดสีฟ้าใต้ตัวเลข "แนะนำสั่ง" ว่าเท่ากับกี่ขวด/กี่ทิป</p>
  <p><b>ถ้าอ่านไม่ได้หรืออ่านผิด กรอกเองได้</b> ที่การ์ด <b>"🏷️ ข้อมูลหลักของ SKU"</b> ในหน้ารายละเอียด — ช่อง <b>"ขนาดบรรจุ"</b> (กี่หน่วยต่อ 1 หน่วยสั่งซื้อ) และ <b>"ชื่อหน่วยสั่งซื้อ"</b> (ขวด/กล่อง/แพ็ค/ทิป) · ค่าที่กรอกเองจะถูกใช้ก่อนเสมอ และ<b>ไม่ถูก Odoo ทับ</b></p>
  <p class="small muted">⚠️ กรณีที่ระบบ<b>ไม่แปลงให้</b>: ชื่อสินค้าบอกหน่วยไม่ตรงกับที่ระบบนับ เช่น <i>LipoFilter Canister (Volume: 3000 ml)</i> ที่ UoM = pc — ตัวเลข 3000 ml คือความจุของภาชนะ ไม่ใช่ตัวคูณ ถ้าเอาไปหารจะได้จำนวนที่ผิดมหาศาล ระบบจึงแสดงเป็นข้อมูลเฉยๆ และขึ้นคำเตือนในการ์ดข้อมูลหลัก</p></div>
  <div class="card" style="margin-top:14px"><h3>🤝 ผู้ขาย / Vendor</h3>
  <p>เมนู <b>"ผู้ขาย"</b> รวมทุกอย่างเกี่ยวกับ supplier ไว้ที่เดียว: <b>ใครขายอะไรให้เราบ้าง</b> · <b>ต้องสั่งกับเจ้าไหนเท่าไรรอบนี้</b> · <b>PO ค้างรับ</b> · <b>ส่งตรงเวลากี่ %</b> · และ <b>คะแนน</b>ที่ทีมให้เอง</p>
  <p><b>คะแนน 5 ด้าน</b> (ส่งตรงเวลา / ราคา / คุณภาพ / บริการ / ยืดหยุ่น) — <b>ยังไม่มีสูตรคำนวณอัตโนมัติ ค่าตั้งต้นคือ 5 เต็มทุกด้าน</b> ให้ทีมปรับเอง ถ้าวันหลังตกลงสูตรกันได้ค่อยเปลี่ยนให้คำนวณอัตโนมัติ · ในหน้ารายละเอียดมีตัวเลข <b>"ส่งตรงเวลาจริง"</b> จากประวัติ PO ใน Odoo ให้ดูประกอบตอนให้คะแนน</p>
  <p><b>🎁 ดีล / ส่วนลดพิเศษ</b> — ผู้ขายบางเจ้าลดราคาถ้าสั่งก่อนสิ้นไตรมาส (เช่น Galderma) กรอกเงื่อนไขไว้ที่หน้ารายละเอียดผู้ขาย แล้วระบบจะ <b>นับถอยหลังบนสุดของหน้า</b> และคำนวณให้ว่า <b>ควรดึงของอะไรมาสั่งก่อนบ้าง</b> เท่าไร คุ้มไหม<br>
  ตัวเลขที่ได้: <b>ต้องสั่งรวม</b> · <b>ส่วนลดที่ได้</b> · <b>จ่ายเร็วขึ้น</b> (เงินที่ต้องควักรอบนี้แทนที่จะทยอยจ่ายเดือนถัดไป — ไม่ใช่เงินที่เสียเปล่า) · และ <b>ผลตอบแทนต่อปี</b> = ส่วนลด ÷ เงินที่จ่ายเร็วขึ้น ÷ ระยะเวลาที่เงินจม <b>เอาไปเทียบกับต้นทุนเงินของบริษัทได้ตรงๆ</b> ถ้าสูงกว่าคุ้ม ต่ำกว่าอย่าตุน</p>
  <p>ระบบจะเตือนให้เองถ้าแผนตุนทำให้ <b>ของเกินเพดานสต็อก</b> หรือ <b>SKU ที่มีล็อตใกล้หมดอายุค้างอยู่แล้ว</b> จะยิ่งตุนจนใช้ไม่ทัน — 2 ข้อนี้ต้องดูก่อนกดสั่งทุกครั้ง</p>
  <p id="gpx"><b>💵 ราคาซื้อ/หน่วย + แนวโน้มราคา</b> (22 ก.ย. 2569) — ตาราง "สินค้าที่ซื้อจากผู้ขายนี้" มี 2 คอลัมน์ใหม่: <b>ราคาซื้อ/หน่วย</b> เลือกสถิติได้จากกล่อง "💵 ราคาซื้อที่โชว์" (<b>ใบล่าสุด · เฉลี่ย · มัธยฐาน · สูงสุด · ต่ำสุด</b> — ระบบจำตัวเลือกไว้) และ <b>แนวโน้มราคา</b> = ราคาใบล่าสุดเทียบค่าเฉลี่ยของ 3 ใบก่อนหน้า: ต่างเกิน <b>±3%</b> = <span class="tr-down">▲ ขึ้น</span> / <span class="tr-up">▼ ลง</span> ไม่เกิน = → คงที่ · ซื้อครั้งเดียว = เทียบไม่ได้ · มีกราฟเส้นเล็กให้เห็นทิศทาง · <b>กดที่ราคา</b>เปิดประวัติทุกใบ (วันที่ · เลข PO · ผู้ขาย · จำนวน · ราคา/หน่วยสินค้า · ราคา/หน่วยซื้อ · เทียบใบก่อน) พร้อมสถิติทั้ง 5 ตัวและ "ครั้งแรก → ล่าสุด"
  <br><b>ที่มา</b>: บรรทัด PO ใน Odoo ที่<b>ยืนยันแล้ว</b> (state purchase/done — RFQ ไม่นับเพราะยังต่อรองอยู่) · <b>ราคา/หน่วยสินค้า = ยอดบรรทัด ÷ จำนวนในหน่วยสินค้า ไม่รวม VAT</b> (สูตรเดียวกับต้นทุน "PO ล่าสุด" ในหน้า SKU) · บอท Auto_Approve_Odoo ส่งให้ทุกวัน (รอบแรกย้อนหลัง 12 เดือน จากนั้นเฉพาะใบใหม่) · ถ้าชื่อผู้ขายในระบบไม่ตรงกับชื่อใน PO จะขึ้นป้าย <span class="tag tag-warn">ผู้ขายอื่น</span> และใช้ราคาจากทุกผู้ขายแทน · บรรทัด "+N% vs ต้นทุนในระบบ" = เทียบกับต้นทุน/หน่วยที่ระบบใช้คูณมูลค่าอยู่ตอนนี้</p>
  <p class="small muted">ที่มา: ชื่อผู้ขาย/ต้นทุนมาจาก Odoo ผูกกับสินค้าแต่ละตัว · ประวัติ PR/PO 24 เดือนมาจาก Odoo ผ่านโปรแกรม Auto_Approve_Odoo (ส่งให้เองตอนเปิด RUN.bat) · คะแนนและเงื่อนไขดีลเป็นค่าที่ทีมกรอกเอง เก็บแยกจากข้อมูล Odoo จึงไม่ถูกทับ</p></div>
  <div class="card" style="margin-top:14px"><h3>🤖 ค่าพยากรณ์จากโมเดล ML (DP-Forecast)</h3>
  <p>ตั้งแต่ 17 ก.ย. 2569 ระบบรับ<b>ค่าพยากรณ์ยอดใช้เดือนหน้า</b>จากโมเดล machine learning ที่เทรนจากประวัติการใช้ 13 เดือนของทุก SKU พร้อมกัน (โปรเจกต์ <code>ml</code> แยกต่างหาก) ค่าที่ส่งเข้ามาเก็บเป็น<b>คอลัมน์แยก ไม่ทับข้อมูลเดิม</b> — เห็นได้ที่คอลัมน์ <b>"พยากรณ์"</b> ในหน้ารายการ SKU และการ์ด <b>"🤖 ค่าพยากรณ์จากโมเดล"</b> ในหน้ารายละเอียด</p>
  <p><b>ทำไมต้องมี</b> — วิธีเดิมคือเฉลี่ยยอดใช้ 12 เดือนย้อนหลัง ซึ่งตอบสนองการเปลี่ยนแปลงช้า ทดสอบย้อนหลัง 7 รอบแล้วพบว่าแม่นเพียง <b>64.1%</b> ขณะที่โมเดลได้ <b>78.8%</b> (R² 0.95) และการจำลองคลังบอกว่าใช้โมเดลแล้ว<b>ได้ของพอใช้พอๆ เดิมแต่เงินจมในสต็อกลดลงราว 22%</b></p>
  <p><b>เปิดใช้ยังไง</b> — ไปที่หน้า <b>"ตั้งค่า"</b> → การ์ด "การคำนวณ" → สวิตช์ <b>"🤖 DP-Forecast"</b> · มี 2 สวิตช์แยกกัน: (1) ใช้ค่าพยากรณ์แทนค่าเฉลี่ย (2) คิด safety stock จากความคลาดเคลื่อนจริงของโมเดลแทนการตั้งเป็นจำนวนวันเท่ากันทุกตัว · <b>ค่าเริ่มต้นปิดทั้งคู่</b> ตั้งใจให้รันคู่กับของเดิมไปก่อน เปิด–ปิดสลับดูได้ทุกเมื่อ ตัวเลขเดิมไม่หายไปไหน</p>
  <p><b>ข้อควรระวัง</b> — SKU ที่อยู่กลุ่ม <b>"กระโดด (Lumpy)"</b> ทดสอบแล้วพยากรณ์ไม่ได้ทุกวิธี จะมีป้ายเตือนแดงในการ์ด ให้ใช้ Min/Max ที่ตั้งเองแทน · และโมเดล<b>ยังมองไม่เห็นฤดูกาล</b> เพราะมีประวัติแค่ 13 เดือน (ไม่ครบ 2 รอบปี)</p>
  <p class="small muted">ที่มาของตัวเลขทุกตัวอยู่ในรายงาน <code>Demand_Planning_Dashbaord\\ml\\DP_Forecast_Report.html</code> — เปิดด้วยเบราว์เซอร์ได้เลย</p></div>
  <div class="card" id="gml" style="margin-top:14px;border-left:3px solid var(--brand-3)"><h3>🔬 โมเดล AI ทำงานยังไง — ฉบับอ่านเอาเรื่อง</h3>
    <p class="muted" style="margin:0 0 12px">เจ้าของขอไว้ว่าอยากมีที่อ่านว่า <b>ใช้ ML อะไร · validate ยังไง · แม่นแค่ไหน · เทรนด้วยข้อมูลอะไร · ใช้ตัวแปรอะไรบ้าง</b>
      — หน้านี้คือที่นั่น · เขียนให้คนที่ไม่ได้เรียนสถิติอ่านรู้เรื่อง แต่ไม่ลดทอนความจริง</p>
    <div id="gmlStats">${mlCardStats()}</div>
    <h4 style="margin:16px 0 6px">① ใช้โมเดลอะไร</h4>
    <dl class="dl">
      <dt>อัลกอริทึม</dt><dd><b>Gradient Boosted Trees</b> — <code>LightGBM</code> ถ้าเครื่องลงได้
        · ถ้าไม่ได้ตกไปใช้ <code>scikit-learn HistGradientBoosting</code> ซึ่งเป็นตระกูลเดียวกันและผลใกล้เคียง
        · ถ้าลงไม่ได้ทั้งคู่ ตกไปใช้สูตรง่าย <b>(เฉลี่ย 3 เดือน + เดือนล่าสุด) ÷ 2</b><br>
        <span class="muted">เครื่องของเราลง lightgbm ไม่ได้ (AppLocker บล็อก DLL) จึงใช้ชั้น scikit-learn อยู่ —
        ได้ 78.5% แทนที่จะเป็น 78.8% <b>ข้อสรุปไม่เปลี่ยน อย่าพยายามไล่ให้ตัวเลขตรงกัน</b></span></dd>
      <dt>ทำนายอะไรจริงๆ</dt><dd>ไม่ได้ทำนาย "จำนวนชิ้น" ตรงๆ แต่ทำนาย <b>อัตราส่วนเทียบกับค่าเฉลี่ย 3 เดือน</b> ในสเกล log
        <br><span class="muted">เพราะ SKU ในคลังต่างกันถึง 6 หลัก (บางตัวใช้เดือนละ 2 ชิ้น บางตัวเดือนละแสน)
        ถ้าให้ทายตัวเลขดิบ โมเดลจะทุ่มความสนใจไปที่ตัวใหญ่ตัวเดียวจนตัวเล็กไม่มีความหมาย</span></dd>
      <dt>ค่าที่เอาไปใช้จริง (p50)</dt><dd><b>โมเดล 50% + ยอดเดือนล่าสุด 50%</b> ผสมกัน
        <br><span class="muted">เป็นการถ่วงไม่ให้โมเดลมั่นใจเกินตัว — งานพยากรณ์ในคลังสินค้า การผสมกับเส้นฐานง่ายๆ
        มักแม่นกว่าการใช้โมเดลล้วน และล้มยากกว่ามากเวลาข้อมูลแปลก</span></dd>
      <dt>โมเดลตัวเดียวทั้งคลัง</dt><dd>เทรนรวมทุก SKU เป็นโมเดลเดียว (<b>global model</b>) ไม่ได้แยกโมเดลต่อ SKU
        <br><span class="muted">SKU ส่วนใหญ่มีประวัติแค่ 12 จุด — น้อยเกินกว่าจะเทรนแยกได้
        การเทรนรวมทำให้ตัวที่ข้อมูลน้อยยืมรูปแบบจากตัวที่ข้อมูลเยอะได้ (วิธีเดียวกับที่ชนะการแข่ง M5)</span></dd>
      <dt>ค่าความไม่แน่นอน</dt><dd>นอกจากค่ากลาง โมเดลทายช่วง <b>80% / 90% / 95%</b> ด้วย
        แล้วปรับด้วย <b>ตัวคูณ conformal</b> ที่วัดจากการกระจายตัวของ (ของจริง ÷ ที่ทาย) ใน backtest จริง แยกตามกลุ่มการใช้
        <br><span class="muted">ตัวคูณนี้คือค่า <code>fc_mult</code> ที่โผล่ในหน้า "เสนอซื้อ (AI)" — ยิ่งสูงแปลว่ากลุ่มนั้นพลาดได้กว้าง</span></dd>
    </dl>

    <h4 style="margin:16px 0 6px">② ตรวจสอบความแม่นยังไง (validation)</h4>
    <div class="callout" style="margin-bottom:10px"><b>ใช้ walk-forward ไม่ใช่สุ่มแบ่ง</b> —
      เดินไปข้างหน้าทีละเดือน <b>7 รอบ</b> (ม.ค.–ก.ค. 2569) · แต่ละรอบ <b>เทรนด้วยเดือนก่อนหน้าทั้งหมด แล้วทายเดือนถัดไปที่ยังไม่เคยเห็น</b><br>
      <span class="small">ทำไมต้องแบบนี้: ถ้าสุ่มแบ่ง train/test แบบทั่วไป โมเดลจะได้เห็น "อนาคต" ปนอยู่ในชุดเทรน
      แล้วรายงานความแม่นออกมาสวยเกินจริง (data leakage) · การเดินไปข้างหน้าเลียนแบบสถานการณ์จริงที่เรามีแต่อดีต</span></div>
    <dl class="dl">
      <dt>วัดด้วยอะไร</dt><dd><b>ความแม่น = 1 − WAPE</b> โดย <code>WAPE = Σ|ของจริง − ที่ทาย| ÷ Σของจริง</code>
        <br><span class="muted">ใช้ WAPE เพราะทนกับเดือนที่ใช้เป็น 0 (MAPE จะหารด้วยศูนย์แล้วระเบิด)
        และให้น้ำหนักตามขนาดจริง — ทายตัวที่ใช้เยอะพลาดจึงเจ็บกว่าตัวที่ใช้น้อย ตรงกับความจริงทางธุรกิจ</span></dd>
      <dt>ตัวเลขอื่นที่เก็บด้วย</dt><dd><b>MAE</b> (พลาดเฉลี่ยกี่ชิ้น) · <b>RMSE</b> (ลงโทษการพลาดหนักๆ แรงกว่า) ·
        <b>R²</b> · <b>MASE</b> (เทียบกับการเดาว่าเท่าเดือนก่อน — ต่ำกว่า 1 = ดีกว่าเดา) ·
        <b>Bias</b> (เอนไปทางทายเกินหรือทายขาด)</dd>
      <dt>เส้นฐานที่ต้องชนะ</dt><dd>เทียบกับ 3 วิธีเสมอ: <b>เดาว่าเดือนหน้า = เดือนนี้</b> · <b>เฉลี่ย 3 เดือน</b> ·
        <b>เฉลี่ย 12 เดือน</b> (สูตรที่ dp ใช้อยู่)
        <br><span class="muted">โมเดลที่ชนะแค่ "ไม่ทำอะไรเลย" ไม่นับว่าเก่ง — ดูผลจริงได้ที่แท็บ 🧠 ความแม่นของ AI</span></dd>
    </dl>

    <h4 style="margin:16px 0 6px">③ เทรนด้วยข้อมูลอะไร</h4>
    <dl class="dl">
      <dt>แหล่งข้อมูล</dt><dd><b>Odoo → <code>stock.move.line</code></b> เฉพาะรายการที่ปลายทางเป็นลูกค้า
        (<code>location_dest_id.usage = 'customer'</code>, <code>state = done</code>)
        <br><span class="muted">นิยามนี้ผ่านการพิสูจน์กับไฟล์ Master จริง 24 SKU × 13 เดือน: <b>ตรงเป๊ะ 92.6% ของช่อง</b>
        · อีก 2 นิยามที่ลองแล้วผิด — "ออกจากคลังทั้งหมด" (รวมตัดจ่าย/ปรับสต็อก) และ "โอนคลัง→สาขา" (เพี้ยน 10 เท่า)
        <b>ห้ามเปลี่ยนนิยามนี้โดยไม่ทดสอบซ้ำแบบเดียวกัน</b></span></dd>
      <dt>ขนาดข้อมูล</dt><dd>รวมเป็น <b>รายเดือน</b> ต่อ (คลัง × รหัสสินค้า) · ทดสอบกับ <b>1,239 SKU × 7 รอบ = 8,673 แถว</b></dd>
      <dt>ข้อมูลเสริม</dt><dd>ความถี่การเบิกจาก <b>JO (Job Order)</b> — จำนวนใบ/จำนวนวันที่มีการเบิก/จำนวนชิ้น ย้อนหลัง 1 และ 3 เดือน</dd>
      <dt>⚠️ ข้อจำกัดที่ใหญ่ที่สุด</dt><dd>ข้อมูลเป็น <b>รายเดือน</b> มีแค่ 12–13 จุดต่อ SKU
        <br><span class="muted">ทดสอบแล้วว่า <b>การเพิ่มคอลัมน์ไม่ช่วย</b> (ablation ต่างกันไม่ถึง 0.6 จุด)
        แต่ <b>การเพิ่มความถี่ของข้อมูลคือคอขวดจริง</b> — ถ้าดึงประวัติเบิก<b>รายวัน</b> 3 ปีจาก Odoo ได้ จะเป็นการอัปเกรดที่คุ้มที่สุด
        · สิ่งที่คุ้มรองลงมา: ตารางนัดล่วงหน้าจาก Revones (รู้ demand ก่อนเกิด) → ปฏิทินโปรโมชัน → BOM ต่อหัตถการ
        · <b>GL ไม่ช่วย</b> เพราะรวมยอดถึงแค่ผังบัญชี ไม่ถึงระดับ SKU และปิดงบช้า</span></dd>
    </dl>

    <h4 style="margin:16px 0 6px">④ ใช้ตัวแปรอะไรบ้าง (34 ตัว)</h4>
    <div class="tbl-wrap"><table><thead><tr><th>กลุ่ม</th><th>ตัวแปร</th><th>ทำไมถึงใส่</th></tr></thead><tbody>
      <tr><td><b>ประวัติการใช้</b></td><td><code>lag1 lag2 lag3 lag6 lag12</code></td><td>ยอดใช้ย้อนหลัง 1/2/3/6/12 เดือน — ตัวที่มีน้ำหนักที่สุด</td></tr>
      <tr><td><b>ค่าเฉลี่ยเคลื่อนที่</b></td><td><code>ma3 ma6 ma12</code></td><td>ระดับการใช้ที่นิ่งแล้ว ตัดสัญญาณรบกวนรายเดือนออก</td></tr>
      <tr><td><b>ความผันผวน</b></td><td><code>sd3 sd6 sd12 cv6 nz6 nz12 max6 gap</code></td><td>แกว่งแค่ไหน · กี่เดือนที่มีการใช้จริง · เว้นช่วงนานไหม — บอกว่าควรเชื่อค่าเฉลี่ยแค่ไหน</td></tr>
      <tr><td><b>แนวโน้ม</b></td><td><code>trend36 trend612</code></td><td>3 เดือนล่าสุดเทียบ 6 เดือน และ 6 เทียบ 12 — จับขาขึ้น/ขาลง</td></tr>
      <tr><td><b>ความถี่การเบิก (JO)</b></td><td><code>jo_lines jo_n jo_days jo_qty</code> (ย้อน 1 และ 3 เดือน)</td><td>แยก "ใช้เยอะเพราะมีคนไข้เยอะ" ออกจาก "ใช้เยอะเพราะเบิกก้อนใหญ่ครั้งเดียว"</td></tr>
      <tr><td><b>ปฏิทิน</b></td><td><code>moy wd</code></td><td>เดือนอะไร · มีวันทำการกี่วัน — เดือนสั้นย่อมใช้น้อยกว่า</td></tr>
      <tr><td><b>คุณสมบัติสินค้า</b></td><td><code>lt is_auto_po whs cls_letter prefix uom</code></td><td>Lead time · เป็น Auto PO ไหม · คลัง · Class · กลุ่มรหัส · หน่วยนับ</td></tr>
    </tbody></table></div>
    <div class="howto" style="margin-top:10px"><b>ตัดตัวแปรทิ้งแล้วเป็นยังไง (ablation test):</b>
      ตัดข้อมูล JO ทิ้ง → 78.6% · ตัดคุณสมบัติสินค้า → 78.8% · ตัดปฏิทิน → 78.3% · ตัดความผันผวน → 78.9%
      · <b>เหลือแค่ lag ล้วนๆ ไม่มีอะไรเสริมเลย → 78.6%</b> เทียบกับครบทุกตัว 78.8%<br>
      <b>อ่านว่าอะไร:</b> ตัวแปรเสริมทั้งหมดรวมกันให้ผลต่างไม่ถึง <b>0.6 จุด</b> — แปลว่า
      <b>งานเกือบทั้งหมดมาจากประวัติการใช้ย้อนหลังล้วนๆ</b> · นี่เป็นข้อเท็จจริงที่ควรรู้ก่อนจะทุ่มเวลาหาข้อมูลเพิ่ม
      ทางที่คุ้มกว่าคือเพิ่ม<b>ความถี่</b>ของข้อมูล ไม่ใช่เพิ่มจำนวนคอลัมน์</div>

    <h4 style="margin:16px 0 6px">⑤ ข้อควรระวังเวลาเอาไปใช้</h4>
    <ul class="bullets">
      <li><b>โมเดลไม่เห็นสิ่งที่ยังไม่เคยเกิด</b> — ของใหม่ โปรไลฟ์ สาขาเปิดใหม่ โมเดลไม่มีทางรู้
        เพราะมันเรียนจากประวัติการเบิกเท่านั้น · นี่คือเหตุผลที่มีแท็บ <b>🎁 โปรพิเศษ</b> แยกต่างหาก</li>
      <li><b>กลุ่ม Erratic / Lumpy ทายไม่ได้จริงๆ</b> — backtest ได้ 38% และ −5% ตามลำดับ
        ระบบจึงไม่เสนอซื้อของกลุ่มนี้ด้วยค่าพยากรณ์ แต่ใช้กฎ min–max แทน</li>
      <li><b>ความแม่น % ข้างบนไม่ได้แปลว่าทุกตัวแม่นเท่านั้น</b> — เป็นค่า<b>ถ่วงน้ำหนักปริมาณ</b>ทั้งคลัง
        ของที่ใช้เยอะจึงมีน้ำหนักมากกว่ามาก · ตัวที่บอกภาพจริงกว่าคือ <b>ความแม่นรายตัว — มัธยฐาน</b>
        ในการ์ดด้านบน (ต่ำกว่าเลขถ่วงน้ำหนักมาก) · อยากดูทีละตัวให้ไปแท็บ <b>🧠 ความแม่นของ AI → รายสินค้า</b></li>
      <li><b>อย่าเอาไปเทียบกับ "เฉลี่ย 12 เดือน" อย่างเดียว</b> — เส้นฐานนั้นไม่ดีอยู่แล้ว ชนะมันไม่ได้แปลว่าเก่ง
        · เส้นฐานที่ซื่อสัตย์คือ <b>"เดาว่าเดือนหน้าเท่าเดือนนี้"</b> และตัวที่ตอบคำถามนี้คือ <b>MASE</b> ในการ์ดด้านบน</li>
      <li><b>ตัวเลขนี้จะเก่าลงเรื่อยๆ</b> — ต้องรันโมเดลใหม่เดือนละครั้ง ไม่งั้นค่าพยากรณ์จะอิงข้อมูลเก่าไปเรื่อยๆ</li>
    </ul>
    <p class="small muted" style="margin-top:12px">รายละเอียดเชิงเทคนิคฉบับเต็มอยู่ในโฟลเดอร์ <code>ml</code>
      (<code>CLAUDE.md</code>, <code>SKILL.md</code>, รายงาน <code>DP_Forecast_Report.html</code>)
      · ตัวเลขในหน้านี้อ้างอิงผล backtest รอบล่าสุดที่นำเข้าระบบ</p>
  </div>

  <div class="card" id="gev" style="margin-top:14px"><h3>🎪 งานพิเศษ / Event — ประชุมวิชาการ, live demo, workshop</h3>
    <p>งานที่เรารู้ล่วงหน้าว่า<b>ต้องเอาของไปใช้เท่าไรต่อหัตถการ/subject</b> และ<b>ใครรับต้นทุน</b> (SLC ออกเอง หรือเรียกเก็บผู้จัด/แพทย์/subject) — ต่างจากโปรพิเศษที่ต้องเดา % ลูกค้าที่จะมาใช้</p>
    <dl class="dl">
      <dt>ใส่ยังไง</dt><dd>เมนู <b>🎪 งานพิเศษ</b> → เพิ่มงาน (ชื่อ วันงาน ผู้จัด) → เพิ่มรายการของทีละบรรทัด: subject/หัตถการ · สินค้า · จำนวน · ใครรับต้นทุน · หลังจบงานกรอก "ใช้จริง"</dd>
      <dt>ระบบคิดอะไรให้</dt><dd><b>ต้องใช้</b> = Σ ทุกบรรทัดของ SKU นั้น · <b>ขาด</b> = ต้องใช้ − คงเหลือ − PO ค้าง (ตัวเลขชุดเดียวกับหน้ารายการ SKU) · ของพ่วง 🔗 เติมให้เอง ·
        <b>เงิน 2 ก้อน</b>: SLC ออกเอง / ยอดเรียกเก็บ = จำนวน × ต้นทุน/หน่วย (ตามป้ายที่มาของต้นทุน) · กรอก "ใช้จริง" แล้วยอดเรียกเก็บตามจริงจะขึ้นคู่กัน · ของที่ขาดส่งเข้าคิว PR ได้ พร้อมเหตุผลบอกงาน/subject</dd>
      <dt>ข้อจำกัด</dt><dd>ยังไม่หักการใช้ปกติของสาขาระหว่างรอถึงวันงาน (ดูคอลัมน์ "ใช้/เดือน (ปกติ)" ประกอบถ้างานอีกหลายสัปดาห์) · ยอดเรียกเก็บใช้ต้นทุนของเรา ไม่ใช่ราคาขาย — ถ้าจะบวกกำไรให้คิดตอนออกใบแจ้งหนี้</dd>
      <dt>💰 ยอดรวม + 📧 อีเมล (22 ก.ย. 2569)</dt><dd>การ์ด <b>รวมทุกงานที่ยังไม่จบ</b> บนสุดของหน้า (และการ์ดเดียวกันในโปรพิเศษ) = Σ ทุกงานสถานะ “วางแผน”: SLC ออกเอง · เรียกเก็บ · มูลค่าวัสดุทั้งหมด · มูลค่าที่ขาด · AI แนะนำให้สั่ง — ตัวเลขชุดเดียวกับในแต่ละงาน (คิดที่ <code>evTotals()</code> / <code>promoMoney()</code> ที่เดียว) · ปุ่ม <b>📧 ส่งอีเมลสรุป</b> ร่างอีเมลถึง ${esc(FOCUS_TO.join(', '))} พร้อมยอดเงินและรายการที่ขาด — <b>ระบบไม่ได้ส่งเอง</b> ต้องกดส่งในโปรแกรมอีเมล (ระบบบันทึกไว้ว่าส่งเรื่องอะไรเมื่อไร)</dd>
    </dl></div>

  <div class="card" id="gcp" style="margin-top:14px"><h3>🔗 ของพ่วง — ของที่ต้องใช้คู่กันเสมอ (ปากกา → เข็ม)</h3>
    <p>ยาปากกาอย่าง Wegovy / Mounjaro ทุกครั้งที่ฉีดต้องใช้เข็ม แต่ในระบบ <b>ไม่มีอะไรผูกสองตัวนี้ไว้</b> (BOM ก็ไม่มีเข็ม) และจากข้อมูลจริง
      เข็มมักไม่ถูกเบิกออกใน Odoo ครบทุกครั้ง → AVG/ROP ของเข็มจึงต่ำกว่าความจริง</p>
    <dl class="dl">
      <dt>ผูกยังไง</dt><dd>เปิด SKU ตัวหลัก (ปากกา) → การ์ด <b>🔗 ของพ่วง</b> → “＋ ผูกของพ่วง” → เลือกเข็ม → ใส่ว่าใช้ตัวหลัก 1 หน่วยต้องใช้เข็มกี่หน่วย
        <span class="muted">(ปากกาที่นับเป็น Shot → 1 เข็ม/shot · ปากกาที่นับเป็นแท่ง 4 dose → 4 เข็ม/แท่ง)</span></dd>
      <dt>แล้วระบบทำอะไรให้</dt><dd>
        <b>หน้า SKU</b>: เทียบ “ควรใช้” (AVG ปากกา × อัตราส่วน) กับ “เบิกจริง” ของเข็ม — ถ้าต่ำกว่า 50% ขึ้นเตือนว่าเบิกออกไม่ครบ ·
        <b>หน้าโปรพิเศษ</b>: คูปองปากกาที่ผูกวัสดุแล้ว จะเติมเข็มให้อัตโนมัติในตารางของที่ต้องเตรียม (ที่มาบอกว่า 🔗 ของพ่วงของอะไร) ·
        <b>หน้าเสนอซื้อ</b>: ใต้ชื่อปากกาบอกว่าสั่งเท่านี้แล้วเข็มพอไหม และตอนส่งเข้าคิว PR จะเสนอเข็มที่ขาดให้ติ๊กส่งไปด้วย</dd>
      <dt>ข้อจำกัด</dt><dd>ผูกได้เฉพาะสินค้าในบริษัทเดียวกัน · ไม่ไล่ของพ่วงซ้อนกันหลายชั้น · การเช็ค “พอไหม” ในหน้าเสนอซื้อคิดจากของในมือ + PO ค้าง ไม่หักการใช้ปกติของเข็มเอง (ตัวนั้น ROP ของเข็มดูอยู่แล้ว)</dd>
    </dl></div>

  <div class="card" id="gpen" style="margin-top:14px"><h3>💉 ปากกา / แบ่งฉีด — ต้นทุนต่อ shot (ค่าปักปากกา)</h3>
    <p>SLC และ Lumie คิดค่าปักปากกา <b>ต่อ shot</b> ไม่ใช่ต่อแท่ง (มีคอร์สที่ขายพ่วงปากกา “1 shot”) แต่ Odoo เก็บต้นทุน<b>ต่อแท่ง</b> → ระบบคำนวณต่อ shot ให้จากการ์ด <b>🏷️ ข้อมูลหลักของ SKU › 💉 ปากกา / แบ่งฉีด</b> ในหน้ารายละเอียด SKU</p>
    <dl class="dl">
      <dt>สูตร</dt><dd><b>shot ต่อแท่ง = ปักได้กี่ครั้ง × (ปริมาณต่อแท่ง ÷ ปริมาณต่อครั้ง)</b> · <b>ต้นทุน/shot = ต้นทุนต่อแท่ง (Odoo) ÷ shot ต่อแท่ง</b><br>
        ตัวอย่าง Wegovy ต้นทุน ฿7,479/แท่ง · ปริมาณ 10 ml · ปัก 4 ครั้ง · แบ่งฉีด 2.5 ml → 4 × (10 ÷ 2.5) = 16 shot/แท่ง → 7,479 ÷ 16 = <b>฿467.44/shot</b></dd>
      <dt>ค่าตั้งต้น</dt><dd>ปัก <b>4 ครั้ง</b> (เผื่อ golden dose ที่ปักได้ 5 ครั้ง — แก้ช่อง “ปักได้กี่ครั้งต่อแท่ง” ได้) · แบ่งฉีด <b>2.5 ml</b> ต่อครั้ง (สูตรยังไม่เปลี่ยน) · ปริมาณต่อแท่งอ่านจากชื่อสินค้า “(Volume: 10 ml)” ให้ ถ้าชื่อไม่มีให้กรอกเอง · ช่องว่าง = ใช้ค่าตั้งต้น</dd>
      <dt>โชว์เฉยๆ vs ใช้จริง</dt><dd>ค่าเริ่มต้นแค่<b>โชว์</b>ตัวเลขต่อ shot ในการ์ด · เลือก “<b>ใช่ — แทนต้นทุนจาก Odoo</b>” แล้วบันทึก → ต้นทุน/หน่วยของ SKU นั้น<b>ทุกหน้า</b> (ตาราง SKU · มูลค่าสต็อก · เสนอซื้อ · โปรพิเศษ · งานพิเศษ · KPI · ผู้ขาย) กลายเป็นต่อ shot พร้อมป้ายส้ม <b>ต่อ shot</b> (ชี้ป้ายเห็นสูตรเต็ม) · หัวหน้ารายละเอียด SKU ยังบอก “แท่งละ ฿…” ไว้คู่กัน</dd>
      <dt>ข้อควรระวัง</dt><dd>เปิดใช้เฉพาะ SKU ที่<b>หน่วยนับเป็น Shot</b> — ถ้าระบบนับเป็นแท่ง/Unit แล้วใช้ต้นทุนต่อ shot มูลค่าจะต่ำกว่าจริง 16 เท่า (การ์ดเตือนให้) · ต้นทุนต่อแท่งยังมาจาก Odoo ทุกวันตามเดิม ค่าที่ทีมตั้ง (ครั้ง/ml) ไม่ถูก import ทับ</dd>
    </dl></div>

  <div class="card" id="gbr" style="margin-top:14px"><h3>🏬 การเบิกรายสาขา — demand อยู่ที่ไหน</h3>
    <p>เมนู <b>🏬 เบิกรายสาขา</b> และการ์ดในหน้า SKU แสดงว่า<b>แต่ละสาขาเบิกของออกไปให้ลูกค้าเท่าไร</b> รายเดือน จาก Odoo โดยตรง</p>
    <dl class="dl">
      <dt>ที่มา</dt><dd><code>stock.move.line</code> ที่ปลายทางเป็นลูกค้า — <b>นิยามเดียวกับ "การใช้ต่อเดือน"</b> ที่พิสูจน์กับไฟล์ Master แล้ว
        แค่แยกเพิ่มตาม location ต้นทาง (= สาขาที่ให้บริการ เช่น <code>CLP-CNI</code>) · <b>รวมทุกสาขา = ยอดใช้ของ SKU</b> ตัวเดียวกับที่ใช้คิด AVG/ROP</dd>
      <dt>ไม่นับอะไร</dt><dd>การโอนคลัง→สาขา (นั่นคือการเติมสต็อก ไม่ใช่ demand · เคยทดสอบแล้วเพี้ยน 10 เท่า) · การตัดจ่าย/ปรับสต็อก</dd>
      <dt>ชื่อสาขา</dt><dd><code>รหัสสาขา-ประเภท</code>: CNI คลินิก · HCN Hair · SRN Wellness · LUM Lumie ในสาขา · EKW-* คลังกลาง (เบิกตรงจากคลัง) · TLH-* รพ.</dd>
      <dt>แนวโน้ม</dt><dd>3 เดือนล่าสุด เทียบ 3 เดือนก่อนหน้า · สีแดง = ขึ้นเกิน +20% (สาขานั้นกำลังใช้มากขึ้น ควรดูว่าของไปถึงทันไหม)</dd>
      <dt>สัดส่วนของ SKU</dt><dd>สาขานี้กินกี่ % ของยอดใช้ทั้งหมดของ SKU — สูง = สาขานี้คือผู้ใช้หลัก ถ้าสต็อกที่สาขานี้ขาด ยอดรวมจะหายไปด้วย</dd>
      <dt>อัปเดตเมื่อไร</dt><dd>ทุกครั้งที่บอท Auto_Approve_Odoo ส่ง Master ขึ้นมา (เปิด RUN.bat หรือ AURA ตอน 8 โมง) · ต้องเป็นบอทรุ่น 21 ก.ย. 2569 ขึ้นไป</dd>
    </dl></div>

  <div class="card" id="gexport" style="margin-top:14px"><h3>⇩ Export หน้านี้ · 📧 ส่งเมล — มีทุกหน้า (มุมขวาล่าง)</h3>
    <p>ปุ่มลอยมุมขวาล่างมีในทุกหน้ารายงาน (ยกเว้น อัปเดตข้อมูล / ตั้งค่า / คู่มือ) — เอา<b>สิ่งที่เห็นอยู่บนจอตอนนั้น</b>ออกไปได้เลย ไม่ต้องคำนวณใหม่</p>
    <dl class="dl">
      <dt>⇩ Export หน้านี้</dt><dd>ได้ไฟล์ Excel <code>dp_&lt;หน้า&gt;_&lt;วันที่&gt;.xlsx</code> ชีต “สรุป” = หัวเรื่อง + ตัวเลขบนไทล์/การ์ด + ตัวกรองที่เปิดอยู่ · ต่อด้วย 1 ชีตต่อ 1 ตาราง (ตามที่กรอง/เรียง/แก้จำนวนไว้ในช่องกรอก) · ตัวเลขเป็นตัวเลขจริง คิดต่อในสูตรได้</dd>
      <dt>📧 ส่งเมล</dt><dd>ร่างอีเมลข้อความสรุปหน้านั้น (ตัวเลขสำคัญ + ตารางไม่เกิน 40 แถว) ถึงคุณหลุยส์/คุณโอ๊ค (แก้ผู้รับได้) → กด <b>“⇩ Excel ไว้แนบ”</b> ในกล่องเดียวกันแล้ว <b>“เปิดโปรแกรมอีเมล”</b> → แนบไฟล์เองใน Outlook ก่อนส่ง (เว็บส่งอีเมล/แนบไฟล์เองไม่ได้ · ระบบบันทึกไว้ว่าส่งเรื่องอะไรให้ใครเมื่อไร)</dd>
      <dt>หน้ารายการ SKU / ผู้ขาย</dt><dd>ยังมีปุ่ม “Export CSV” เดิม (คอลัมน์ครบทุกตัวรวมที่ซ่อน) — ปุ่มลอยเอาเฉพาะคอลัมน์ที่โชว์อยู่</dd>
    </dl></div>
  <div class="card" id="gai" style="margin-top:14px;border-left:3px solid var(--brand)"><h3>🛒 ให้ AI ช่วยสั่งของ — ทำยังไงทีละขั้น</h3>
    <p>โมเดลพยากรณ์ (DP-Forecast) คัดให้ว่า <b>ของตัวไหนจะออกจริงและกำลังจะไม่พอ</b> แล้วส่งต่อให้บอทเปิดใบขอซื้อ (PR) ใน Odoo ให้
      — <b>ทุกขั้นมีคนกด ไม่มีอะไรสั่งซื้อเองอัตโนมัติ</b></p>
    <ol class="dl" style="padding-left:20px">
      <li><b>ดูรายตัว</b> — เปิด SKU ไหนก็ได้ จะมีกล่อง <b>“🤖 AI แนะนำให้สั่งตอนนี้”</b> อยู่บนสุด บอกจำนวนที่ควรสั่ง เหตุผล และความมั่นใจ
        <div class="small muted">กล่องนี้ใช้ค่าพยากรณ์เสมอ แม้สวิตช์ DP-Forecast ในหน้าตั้งค่าจะยังปิด — ตัวเลข “แนะนำสั่ง” ในแถบสรุปด้านบนยังเป็นกฎเดิม กล่องจะบอกให้ว่าต่างกันกี่ %</div></li>
      <li><b>ทางลัด: กด “🛒 เปิด PR” ที่มุมขวาบนของหน้ารายละเอียด SKU ได้เลย</b> (22 ก.ย. 2569) — ขึ้นกล่องให้ยืนยันจำนวน (ตั้งต้นจาก AI แนะนำ ถ้าไม่มีค่าพยากรณ์ใช้กฎเดิม · ปัด MOQ/ทวีคูณให้) + พิมพ์เหตุผลเพิ่มได้ · เตือนถ้ามีในคิวอยู่แล้ว · ติ๊กของพ่วงที่จะไม่พอ → ส่งเข้า<b>คิวเดียวกัน</b>กับหน้าเสนอซื้อ แล้วข้ามไปขั้นที่ 5 ได้เลย
        <div class="small muted"><b>📋 รายละเอียดใบ PR</b> (23 ก.ย. 2569) — ในกล่องเดียวกันมีช่อง <b>Urgency / Impact</b> (ตั้งต้น High) · <b>Target date</b> (ตั้งต้น = วันนี้ + Lead time ของ SKU · แก้ให้เร็วขึ้นได้ถ้ารีบ) · <b>Delivery Location</b> (ตั้งต้น EKW-WHS) · <b>Note</b> (ตั้งต้น “สินค้าเร่งด่วนพิเศษ — ต้องการของภายใน …” พิมพ์แก้ได้) → บอทเอาไปใส่บนใบใน Odoo ตามนั้น (วันที่เปิดใบ = วันนี้ · Target date ไปที่ Request Date ของบรรทัด · Note ไปช่องหมายเหตุด้านล่างพร้อมวันที่) · กล่อง “ส่งเข้าคิว” ของหน้าเสนอซื้อก็มีชุดเดียวกัน (Target date ว่าง = แต่ละตัวใช้ วันนี้ + LT ของตัวเอง)</div>
        <div class="small muted">เหตุผลในคิวจะขึ้นต้นด้วย <code>[หน้า SKU]</code> พร้อมตัวเลขที่มา (AI แนะนำ / กฎเดิม / เหลือใช้กี่วัน / ROP / AVG) และข้อความที่พิมพ์ — ไม่มีอะไรถูกสั่งจนกว่าจะไปกดที่บอทอีกครั้ง</div></li>
      <li><b>ดูทั้งภาพ</b> — เมนู <b>“เสนอซื้อ (AI)”</b> รวมทุกตัวที่ AI เสนอ แบ่งเป็น <span class="chip lv-red">วิกฤต</span> <span class="chip lv-orange">ระวัง</span> <span class="chip lv-yellow">เฝ้าดู</span> กดที่ไทล์เพื่อกรอง</li>
      <li><b>เลือกและแก้จำนวน</b> — ติ๊กรายการที่จะสั่ง แก้ตัวเลขในช่อง “จำนวนที่จะสั่ง” ได้ตามใจ (ระบบบอกให้ว่าเท่ากับกี่ขวด/กี่ทิป)</li>
      <li><b>ส่งเข้าคิว</b> — กดปุ่มด้านล่าง “ส่งเข้าคิวให้บอทเปิด PR” <span class="small muted">(ยังไม่มีอะไรเกิดขึ้นใน Odoo)</span></li>
      <li><b>เปิด PR — บอททำให้เอง</b> (ตั้งแต่ 22 ก.ย. 2569) — ถ้า RUN.bat เปิดอยู่ บอทเช็คคิวทุก 1 นาที แล้ว<b>เปิดใบขอซื้อ + ส่งขออนุมัติ</b>ให้ทันที (แถวหนึ่งเปิดได้ครั้งเดียว ไม่ซ้ำ) · ปิดโหมดนี้ได้ที่ <code>config.yaml → pr_queue.auto_create: false</code> แล้วกดปุ่ม “🛒 เปิดใบ + ส่งขออนุมัติ” ในบอทเองเหมือนเดิม
        <div class="small muted">แถวที่บอทลองแล้วไม่ผ่าน (เช่น หาสินค้าใน Odoo ไม่เจอ) จะขึ้นสถานะ “ล้มเหลว” พร้อมหมายเหตุที่แท็บคิว — แก้แล้วส่งเข้าคิวใหม่ หรือกดปุ่มในบอทเอง</div></li>
      <li><b>ดูผล</b> — เลขที่ PR จะกลับมาโชว์ที่แท็บ <b>“คิวที่ส่งไปแล้ว”</b> ของหน้าเสนอซื้อ · บอทส่งใบขออนุมัติต่อให้แล้ว (action_send_request) จึงไปโผล่ในแท็บ <b>“รอ approve”</b> ของบอทให้กด Approve ตามปกติ</li>
    </ol>
    <p class="small muted" style="margin-bottom:0">PR ที่ได้เป็น <b>ร่าง (draft)</b> ยังต้องผ่านการอนุมัติตามปกติเหมือนใบที่พิมพ์เอง · AI ไม่เสนอของกลุ่ม
      “กระโดด/แกว่ง” และของที่มีประวัติใช้น้อยกว่า 6 เดือน เพราะการทดสอบย้อนหลังบอกว่าพยากรณ์กลุ่มนั้นไม่แม่น</p>
  </div>
  <div class="card" id="g9" style="margin-top:14px"><h3>⇪ อัปเดตข้อมูล</h3><p><b>ไม่ต้องทำอะไร</b> — ข้อมูลอัปเดตเองทุกครั้งที่เปิดโปรแกรม Auto_Approve_Odoo · เมนู "อัปเดตข้อมูล" ถูกเอาออกจากแถบด้านซ้ายแล้ว (17 ก.ย. 2569) ทางสำรองย้ายไปอยู่ที่หน้า <b>"ตั้งค่า"</b> → ปุ่ม "เปิดหน้านำเข้าจากไฟล์" เผื่อ Odoo ล่มหรืออยากย้อนข้อมูลเก่า · ค่าที่ทีมตั้งเฉพาะ SKU, status, หมายเหตุ, รูปภาพ จะไม่หายเมื่ออัปเดตข้อมูลจาก Odoo — แต่<b>การนำเข้าไฟล์ Excel เขียนทับทั้งแถว</b> รวมถึง Class/MOQ/หมายเหตุ ที่เพิ่งแก้ในเว็บ</p></div>`;
  // การ์ดตัวเลขของโมเดลต้องใช้ผล backtest — โหลดทีหลังแล้วค่อยเติมเข้าไป
  // (ตัวสำรองที่ฝังมากับเว็บโหลดได้เองโดยไม่ต้องพึ่ง /api/kpi — ดูคอมเมนต์ที่ loadKpi)
  (async () => {
    await fillBundledMetrics();
    try { await loadKpi(); } catch (e) { /* ไม่มีของสดก็ใช้ตัวสำรอง */ }
    // ผลรายตัว (มัธยฐาน / ชนะ naive กี่ตัว) อยู่ในไฟล์คนละตัวกับ metrics.json — ไม่มีก็ยังโชว์การ์ดได้ แค่ขาดแถวรายตัว
    let sk = null;
    try { sk = btSkuStats(await loadBtDetail()); } catch (e) { /* ไม่มีไฟล์ detail ก็ข้ามไป */ }
    const box = $('#gmlStats', el);
    if (box && document.body.contains(box)) box.innerHTML = mlCardStats(sk);
  })();
}

// ถ้ามี pr_eta (วันที่ Odoo คำนวณ/ยืนยันจริง จาก sync PO) ใช้ตรงๆ เลย แม่นกว่าเพราะไม่ต้องพึ่ง lt_days ทั่วไปของ SKU
// ถ้าไม่มี (ยังไม่เคย sync จาก Odoo หรือเพิ่ง import Excel ทับมาใหม่) กลับไปประมาณจาก pr_date (วันที่สั่ง) + lead time เหมือนเดิม
function etaOf(x) {
  if (x.it.pr_eta) { const d = new Date(x.it.pr_eta); if (!isNaN(d)) return x.it.pr_eta.slice(0, 10); }
  if (!x.it.pr_date) return null; const d = new Date(x.it.pr_date); if (isNaN(d)) return null; return new Date(d.getTime() + ((x.r.ltBase ?? x.r.lt) || 0) * 86400000).toISOString().slice(0, 10);
}
// สถานะ "ของควรมาส่งวันไหน" ของ PO ที่ยังค้างอยู่จริง (มี PO Outstanding > 0) — ใช้ทำ auto-detect เกินกำหนด/ใกล้ครบกำหนด
// คืน null ถ้าไม่มี PO ค้างจริง หรือไม่มีวันที่สั่งให้คำนวณ (กันไม่ให้ PO เก่าที่ของมาแล้วค้างเป็น "เกินกำหนด" ตลอดไป)
function poDueInfo(it, r) {
  if (!(r.po > 0)) return null;
  const eta = etaOf({ it, r });
  if (!eta || !S.asOf) return null;
  const days = Math.round((new Date(eta) - new Date(S.asOf)) / 86400000);
  return { eta, days, late: days < 0 };
}
// "คาดว่าของเข้า" สำหรับการ์ดสต็อกตามที่เก็บ (22 ก.ย. 2569) — เจ้าของถาม "เช็ควันที่ของเข้าคลังได้ไหม ถ้าไม่มีเอาวัน PO + LT ก็ได้ และบอกว่ามาจากการคำนวณแบบนี้"
//   src = 'odoo' : it.pr_eta — Expected Arrival ของบรรทัด PO ใน Odoo (purchase.order.line.date_planned) ที่บอทส่งมาผ่าน /api/import/po-dates
//   src = 'calc' : ไม่มี pr_eta → วันที่สั่ง (pr_date) + Lead time ของ SKU (r.lt) — เป็นค่าประมาณ ต้องบอกผู้ใช้ตรงๆ ว่าคำนวณ
//   ต่างจาก poDueInfo() ตรงที่ไม่บังคับว่าต้องมี PO ค้าง (การ์ดนี้ให้ดูใบล่าสุดได้เสมอ แต่จะติดป้าย "ไม่มี PO ค้างแล้ว" ถ้า r.po = 0)
function poEtaInfo(it, r) {
  const eta = etaOf({ it, r }); if (!eta) return null;
  const src = (it.pr_eta && !isNaN(new Date(it.pr_eta))) ? 'odoo' : 'calc';
  const base = S.asOf ? new Date(S.asOf) : new Date();
  const days = Math.round((new Date(eta) - base) / 86400000);
  return { eta, src, days, late: days < 0, lt: (r.ltBase ?? r.lt) || 0, outstanding: r.po > 0 };
}
function poEtaCell(it, r) {
  const e = poEtaInfo(it, r);
  if (!e) return r.po > 0 ? `<div title="มี PO ค้างส่งใน Odoo แต่ dp ยังไม่ได้รับเลขใบ/วันที่ของใบนั้น — จะมาพร้อมรอบส่งวันที่ PO ของบอท (RUN.bat)">คาดว่าของเข้า<b class="muted">ยังไม่มีวันที่</b><span class="small muted">รอบอทส่งวันที่ PO</span></div>` : '';
  const when = e.days < 0 ? `เลยมาแล้ว ${fmt(-e.days)} วัน` : e.days === 0 ? 'วันนี้' : `อีก ${fmt(e.days)} วัน`;
  const srcTxt = e.src === 'odoo' ? 'จาก Odoo' : `คำนวณ: สั่ง + LT ${fmt(e.lt)} วัน`;
  const color = !e.outstanding ? 'var(--muted)' : e.late ? 'var(--critical)' : 'var(--blue)';
  const tip = e.src === 'odoo' ? `วันที่ Odoo คาดว่าของเข้า (Expected Arrival ของบรรทัด PO) — บอท Auto_Approve_Odoo ส่งมาให้ทุกวัน`
    : `Odoo ยังไม่ได้ส่งวันที่ของใบนี้มา จึงประมาณจาก วันที่สั่ง ${fmtDate(it.pr_date)} + Lead time ${fmt(e.lt)} วัน = ${fmtDate(e.eta)}`;
  return `<div id="drEta" data-src="${e.src}" title="${esc(tip)}">คาดว่าของเข้า <span class="tag ${e.src === 'odoo' ? 'tag-po' : 'tag-warn'}" style="font-size:10px">${e.src === 'odoo' ? 'Odoo' : 'คำนวณ'}</span><b style="color:${color}">${fmtDate(e.eta)}</b><span class="small muted">${when} · ${srcTxt}${e.outstanding ? '' : ' · ไม่มี PO ค้างแล้ว'}</span></div>`;
}
function poEtaNote(it, r) {
  const e = poEtaInfo(it, r);
  if (!e && !(r.po > 0)) return '';
  let t;
  if (!e) t = `มี PO ค้างส่ง ${fmt(r.po)} ${esc(it.uom || '')} (จาก purchase.order.line ใน Odoo) แต่ยังไม่มีเลขใบ/วันที่ — บอทส่ง "วันที่ PO" ให้ทุกวันตอนเปิด RUN.bat (เฉพาะใบที่ยืนยันแล้วและยังไม่รับของ)`;
  else if (e.src === 'odoo') t = `<b>ที่มาของวันที่:</b> Odoo › ใบสั่งซื้อ ${esc(it.pr_po || '')} › Expected Arrival (date_planned) ของบรรทัดสินค้านี้ — บอทเลือกใบที่ของจะเข้า<b>เร็วที่สุด</b>ถ้ามีหลายใบ · สั่ง ${fmtDate(it.pr_date)} → คาดเข้า ${fmtDate(e.eta)}${e.outstanding ? '' : ' · ตอนนี้ไม่มี PO ค้างแล้ว (ของน่าจะเข้าครบ) เลขใบจึงเป็นใบเก่าที่ค้างอยู่ในระบบ'}`;
  else t = `<b>ที่มาของวันที่:</b> <u>คำนวณ</u> = วันที่สั่ง ${fmtDate(it.pr_date)} + Lead time ของ SKU ${fmt(e.lt)} วัน = <b>${fmtDate(e.eta)}</b> — เพราะ Odoo ยังไม่ได้ส่งวันที่คาดเข้าของใบ ${esc(it.pr_po || '')} มา (เกิดได้ 3 กรณี: ใบยังเป็น RFQ ไม่ยืนยัน · รับของครบแล้ว · หรือเลขใบมาจากไฟล์ Master ที่ทีมกรอกเอง) · ถ้าใบนี้ยืนยันใน Odoo แล้ว วันที่จริงจะมาแทนเองหลังบอทส่งรอบถัดไป`;
  return `<p class="small muted" id="drEtaNote" style="margin:8px 0 0">${t}</p>`;
}

// KPI "ของในคลังน้อยกว่าการใช้" (ทีมขอไว้ 3 ก.ย. 2569) — เทียบกับ **คลังหลักเท่านั้น** (SOH WHS = EKW + TLH)
// ตามที่เจ้าของเลือก ไม่นับของที่สาขา/PHM เพราะของที่สาขาเบิกกลับมาใช้ที่คลังไม่ได้ในทางปฏิบัติ
//   avgGap = ของในคลังไม่พอแม้แต่การใช้เฉลี่ย 1 เดือน (เร่งด่วนกว่า)
//   maxGap = ของในคลังไม่พอถ้าเจอเดือนที่ใช้เยอะสุดในช่วงที่ดู (เผื่อเดือนพีค) — maxGap ครอบ avgGap เสมอ เพราะ MAX ≥ AVG
function usageGap(r) {
  const soh = r.sohMain;
  const avgGap = r.avg > 0 && soh < r.avg;
  const maxGap = r.stats.max > 0 && soh < r.stats.max;
  return { soh, avgGap, maxGap, any: avgGap || maxGap };
}


// ============================================================
//  SUBSTITUTES (สินค้าทดแทน) — group editor in drawer
// ============================================================
function similarCandidates(row) {
  const base = String(row.it.name || '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/\[.*?\]/g, ' ').replace(/[^a-z0-9ก-๙ ]/g, ' ').split(/\s+/).filter(w => w.length > 2);
  if (!base.length) return [];
  const key = base.slice(0, 2).join(' ');
  return S.rows.filter(y => y.it.code !== row.it.code && String(y.it.name || '').toLowerCase().includes(key)).slice(0, 6);
}
function renderSubs(row) {
  const box = $('#drSubs'); if (!box) return;
  const it = row.it; const r = row.r;
  let members = (it.grp && S.groups[it.grp]) ? S.groups[it.grp].filter(y => y.it.code !== it.code).map(y => y.it.code) : [];
  const draw = () => {
    const rows = members.map(c => S.rows.find(y => y.it.code === c)).filter(Boolean);
    const r = (S.rows.find(y => y.it.code === it.code) || row).r;
    const pool = r.pool;
    box.innerHTML = `<h3>🔁 สินค้าทดแทน <span class="small muted">(ใช้แทนกันได้ → นับความต้องการและสต็อกรวมกัน)</span></h3>
      ${pool ? `<div class="callout ${pool.level === 'green' ? 'ok' : pool.level === 'red' ? 'crit' : 'warn'}" style="margin-bottom:8px">รวมกลุ่ม ${pool.n} SKU: ใช้ ${fmt(pool.avg)}/เดือน · คงเหลือรวม <b>${fmt(pool.available)}</b>${pool.po ? ` (+PO ${fmt(pool.po)})` : ''} → เหลือใช้ <b>${pool.covDays === null ? '∞' : pool.covDays + ' วัน'}</b> ${chip(pool.level)} <span class="small muted">· ตัวเดี่ยว: ${chip(r.ownLevel)}</span>${r.pooled ? ' <span class="small">→ ระบบใช้ผลรวมกลุ่มให้สี/Status</span>' : ''}</div>` : ''}
      <div class="list">${rows.map(y => `<div class="list-row"><div><div class="t">${esc(y.it.name)}</div><div class="m">${esc(y.it.code)} · ${esc(y.it.whs)} · ใช้ ${fmt(y.r.avg)}/ด. · คงเหลือ ${fmt(y.r.available)} ${chip(y.r.ownLevel || y.r.level)}</div></div>${isPlanner() ? `<button class="btn btn-sm btn-ghost btn-danger" data-rm="${esc(y.it.code)}">×</button>` : ''}</div>`).join('') || '<span class="small muted">ยังไม่ได้กำหนดสินค้าทดแทน</span>'}</div>
      ${isPlanner() ? `<div style="margin-top:10px;position:relative"><input type="search" id="subQ" placeholder="พิมพ์ค้นหา SKU ที่ใช้แทนกันได้ เช่น botox, gauze 4x4…" style="width:100%"><div id="subList" class="sub-list"></div></div>
      <div class="form-actions"><span class="small muted" style="margin-right:auto" id="subHint"></span><button class="btn btn-primary" id="subSave" type="button">💾 บันทึกกลุ่มทดแทน</button></div>` : ''}`;
    if (!isPlanner()) return;
    const list = $('#subList'); const q = $('#subQ');
    const show = (cands, label) => { list.innerHTML = (label ? `<div class="small muted" style="padding:4px 8px">${label}</div>` : '') + cands.filter(y => !members.includes(y.it.code)).map(y => `<div class="sub-item" data-add="${esc(y.it.code)}"><b>${esc(y.it.code)}</b> ${esc(y.it.name)} <span class="muted">· ${esc(y.it.whs)} · เหลือ ${fmt(y.r.available)}</span></div>`).join('') || '<div class="small muted" style="padding:4px 8px">ไม่พบ</div>'; $$('.sub-item', list).forEach(d => d.onclick = () => { members.push(d.dataset.add); draw(); }); };
    const sim = similarCandidates(row); if (sim.length) show(sim, 'ชื่อคล้ายกัน — อาจใช้แทนกันได้:');
    q.oninput = () => { const v = q.value.trim().toLowerCase(); if (!v) { list.innerHTML = ''; return; } show(S.rows.filter(y => y.it.code !== it.code && `${y.it.code} ${y.it.name}`.toLowerCase().includes(v)).slice(0, 10)); };
    $$('[data-rm]', box).forEach(b => b.onclick = () => { members = members.filter(c => c !== b.dataset.rm); draw(); });
    $('#subSave').onclick = async () => {
      try {
        const res = await api(`/api/items/${encodeURIComponent(it.company || 'SLC')}/${it.whs}/${it.code}/subs`, { method: 'PUT', body: { codes: members } });
        const gid = res.group; const all = [it.code, ...members]; const oldG = it.grp;
        for (const y of S.rows) { if (all.includes(y.it.code)) y.it.grp = gid; else if (oldG && y.it.grp === oldG) y.it.grp = null; }
        recompute(); toast('บันทึกกลุ่มทดแทนแล้ว ✓'); renderSummary(it, S.rows.find(y => y.it.code === it.code).r, it.manual_status); draw();
      } catch (e) { toast('บันทึกไม่สำเร็จ: ' + e.message); }
    };
  };
  draw();
}
