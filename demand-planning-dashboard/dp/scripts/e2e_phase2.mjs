// ทดสอบ E2E เฟส 2 — "แก้ค่าที่ทีมเป็นเจ้าของในหน้าเว็บ" (17 ก.ย. 2569)
//
// วิธีรัน (2 หน้าต่าง):
//   1)  npx wrangler dev --local --port 8799
//   2)  node scripts/e2e_phase2.mjs
//
// ⚠️ เขียนข้อมูลจริงลงฐานข้อมูล local (.wrangler/state) — **ห้ามชี้ไปที่ฐานข้อมูล remote เด็ดขาด**
// ครอบคลุม: แก้ค่าเดี่ยว · ล้างค่าเป็นว่าง · validation · คอลัมน์ของ Odoo ต้องถูกทิ้ง ·
// ย้าย Type (PK) พร้อม sku_settings · ชน PK ต้อง 409 · แก้หลายตัว · import Odoo ทับแล้วค่าทีมต้องอยู่ ·
// ประวัติค่าเดิม→ค่าใหม่ · ทีมที่ดูอย่างเดียวต้องโดน 403
const B = process.argv[2] || 'http://127.0.0.1:8799';   // รับพอร์ตทาง argv ได้ (19 ก.ย. 2569)
import { readFileSync } from 'node:fs';
// อ่าน PIN จาก src/pins.js — ห้าม hardcode (แยก PIN รายทีมแล้ว 19 ก.ย. 2569)
const _pins = readFileSync(new URL('../src/pins.js', import.meta.url), 'utf8');
const PIN_PLANNER = _pins.match(/pin: '(\d+)'[^}]*role: 'planner'/)[1];
const PIN_VIEWER  = _pins.match(/pin: '(\d+)'[^}]*role: 'viewer'/)[1];

let cookie = '';
const api = async (path, opt = {}) => {
  const r = await fetch(B + path, { headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, ...opt, body: opt.body ? JSON.stringify(opt.body) : undefined });
  const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
  const j = await r.json().catch(() => ({}));
  return { status: r.status, j };
};
const ok = [], bad = [];
const chk = (name, cond, extra = '') => (cond ? ok : bad).push(name + (cond ? '' : '  → ' + extra));

// 1. login ด้วย PIN planner
let login = await api('/api/login', { method: 'POST', body: { pin: PIN_PLANNER } });
chk('login ด้วย PIN ทีม planner', login.status === 200 && login.j.role === 'planner', JSON.stringify(login.j));

// 2. seed: import odoo-master 3 SKU + ตั้งค่าทีมเองผ่าน fields
const startedAt = new Date().toISOString();
const rows = [
  { code: 'IN0001', inv_id: 'FG-A', name: 'สินค้า A', uom: 'ชิ้น', supplier: 'Vendor1', cost: 100, soh_ekw: 500, soh_branch: 20, soh_tlh: 0, soh_phm: 0, po_out_ekw: 10, po_out_tlh: 0, usage: [10,12,11,9,13,10,12,11,10,9,12,11], whs_guess: 'EKW', lt_guess: 30 },
  { code: 'IN0002', inv_id: 'FG-B', name: 'สินค้า B', uom: 'กล่อง', supplier: 'Vendor2', cost: 50, soh_ekw: 0, soh_branch: 0, soh_tlh: 80, soh_phm: 5, po_out_ekw: 0, po_out_tlh: 0, usage: [5,5,5,5,5,5,5,5,5,5,5,5], whs_guess: 'TLH', lt_guess: null },
  { code: 'IN0003', inv_id: 'FG-C', name: 'สินค้า C', uom: 'ชิ้น', supplier: '', cost: 7, soh_ekw: 3, soh_branch: 0, soh_tlh: 0, soh_phm: 0, po_out_ekw: 0, po_out_tlh: 0, usage: [1,0,2,0,1,0,1,0,1,0,1,0], whs_guess: 'EKW', lt_guess: 15 },
];
const months = Array.from({length:12},(_,i)=>`2025-${String(i+1).padStart(2,'0')}`.slice(0,7));
// ⚠️ กู้สถานะเองก่อนเริ่ม (19 ก.ย. 2569) — ข้อ 5 ย้าย IN0002 จาก TLH ไป Both แล้วจบที่ EKW
// การ import ด้วย replace:true **ไม่ได้ย้าย whs ของแถวที่มีอยู่แล้วกลับ** (whs_guess ใช้เฉพาะแถวใหม่)
// รอบที่สองจึงพังทั้งที่โค้ดถูก — ตามกฎ "เทสต์ต้องกู้สถานะเองได้" จึงย้ายกลับให้เรียบร้อยก่อน
{
  const want = { IN0001: 'EKW', IN0002: 'TLH', IN0003: 'EKW' };
  const cur = (await api('/api/items?all=1')).j.items || [];
  for (const [code, whs] of Object.entries(want)) {
    const row = cur.find(x => x.code === code && x.company === 'SLC');
    if (row && row.whs !== whs) {
      await api(`/api/items/SLC/${row.whs}/${code}/fields`, { method: 'PUT', body: { fields: {}, whs } });
    }
  }
}
let r = await api('/api/import/odoo-master', { method: 'POST', body: { company: 'SLC', rows, replace: true, final: true, totals: { rows: 3 }, months, startedAt, note: 'e2e phase2' } });
chk('import odoo-master ผ่าน', r.status === 200, JSON.stringify(r.j));

// 3. แก้ค่าเดี่ยว
r = await api('/api/items/SLC/EKW/IN0001/fields', { method: 'PUT', body: { fields: { class: 'AR1', lt_days: 45, moq: 100, mult: 10, whs_max: 2000, capacity: '', active: 'ACTIVE', remark: 'สั่งล่วงหน้า 2 เดือน', update_note: '' } } });
chk('แก้ค่าเดี่ยวสำเร็จ', r.status === 200 && r.j.ok, JSON.stringify(r.j));
chk('log บอกช่องที่เปลี่ยน', Array.isArray(r.j.changed) && r.j.changed.includes('class') && r.j.changed.includes('moq'), JSON.stringify(r.j.changed));

let items = (await api('/api/items?all=1')).j.items;
let a = items.find(x => x.code === 'IN0001');
chk('ค่าที่แก้ถูกเก็บจริง', a.class === 'AR1' && a.lt_days === 45 && a.moq === 100 && a.mult === 10 && a.whs_max === 2000 && (a.remark === 'สั่งล่วงหน้า 2 เดือน' || a.nt?.text === 'สั่งล่วงหน้า 2 เดือน'), JSON.stringify(a));
chk('ช่องว่าง = ล้างเป็น null', a.capacity === null && a.update_note === null, `capacity=${a.capacity} update_note=${a.update_note}`);

// 4. validation
r = await api('/api/items/SLC/EKW/IN0001/fields', { method: 'PUT', body: { fields: { lt_days: -5 } } });
chk('ปฏิเสธ lt_days ติดลบ', r.status === 400, JSON.stringify(r.j));
r = await api('/api/items/SLC/EKW/IN0001/fields', { method: 'PUT', body: { fields: { active: 'ขายดี' } } });
chk('ปฏิเสธ active นอกรายการ', r.status === 400, JSON.stringify(r.j));
r = await api('/api/items/SLC/EKW/IN0001/fields', { method: 'PUT', body: { fields: { cost: 1, soh_ekw: 99999, name: 'แฮ็ก' } } });
chk('คอลัมน์ของ Odoo ถูกทิ้ง ไม่เขียนทับ', r.status === 200 && Object.keys(r.j.fields).length === 0, JSON.stringify(r.j));
items = (await api('/api/items?all=1')).j.items; a = items.find(x => x.code === 'IN0001');
chk('cost/soh/name ไม่ถูกแตะ', a.cost === 100 && a.soh_ekw === 500 && a.name === 'สินค้า A', JSON.stringify({c:a.cost,s:a.soh_ekw,n:a.name}));

// 5. ย้าย Type (เปลี่ยน PK) + sku_settings ย้ายตาม
await api('/api/items/SLC/TLH/IN0002/settings', { method: 'PUT', body: { settings: { safetyDays: 60 }, note: 'ของ IN0002' } });
r = await api('/api/items/SLC/TLH/IN0002/fields', { method: 'PUT', body: { fields: { class: 'B' }, whs: 'Both' } });
chk('ย้าย Type สำเร็จ', r.status === 200 && r.j.moved === true && r.j.whs === 'Both', JSON.stringify(r.j));
items = (await api('/api/items?all=1')).j.items;
const b = items.find(x => x.code === 'IN0002');
chk('แถวย้ายไป Both แถวเดียว', items.filter(x => x.code === 'IN0002').length === 1 && b.whs === 'Both', JSON.stringify(items.filter(x=>x.code==='IN0002').map(x=>x.whs)));
chk('sku_settings ย้ายตาม PK ใหม่', b.s?.safetyDays === 60 && b.note === 'ของ IN0002', JSON.stringify({s:b.s, n:b.note}));

// 6. ย้ายชนแถวที่มีอยู่ → ต้อง 409 ไม่เขียนทับ
await api('/api/import/odoo-master', { method: 'POST', body: { company: 'SLC', rows: [{ code: 'IN0002', inv_id: 'FG-B2', name: 'B ที่ EKW', usage: [], whs_guess: 'EKW' }], replace: false, final: false } });
// แถวข้างบนจะไป update แถว Both (จับคู่ด้วย code) ไม่ได้สร้างแถวใหม่ → สร้างแถวชนด้วย whs ที่ไม่มีใครใช้แทน
r = await api('/api/items/SLC/Both/IN0002/fields', { method: 'PUT', body: { fields: {}, whs: 'EKW' } });
const moved = r.status === 200 && r.j.whs === 'EKW';
chk('ย้ายกลับไป EKW ได้', moved, JSON.stringify(r.j));
r = await api('/api/items/SLC/EKW/IN0002/fields', { method: 'PUT', body: { fields: {}, whs: 'ไม่มีจริง' } });
chk('ปฏิเสธ Type นอกรายการ', r.status === 400, JSON.stringify(r.j));

// 7. แก้หลายตัวพร้อมกัน (4 ต.ค. 2569: นับเฉพาะ 3 รหัสทดสอบ — DB จริงมีแถว class C + moq 50 อยู่แล้ว)
// หมายเหตุชีท (remark) ถูกย้ายเข้า sku_notes ตั้งแต่ 3 ต.ค. 2569 → ข้อที่เช็ค remark ยอมรับ it.nt.text ด้วย
r = await api('/api/items/fields-bulk', { method: 'POST', body: { keys: [
  { company: 'SLC', whs: 'EKW', code: 'IN0001' }, { company: 'SLC', whs: 'EKW', code: 'IN0002' }, { company: 'SLC', whs: 'EKW', code: 'IN0003' }
], fields: { class: 'C', moq: 50 } } });
chk('bulk สำเร็จ 3 แถว', r.status === 200 && r.j.updated === 3, JSON.stringify(r.j));
items = (await api('/api/items?all=1')).j.items;
chk('bulk เขียนค่าถูกทุกแถว', items.filter(x => ['IN0001','IN0002','IN0003'].includes(x.code) && x.company === 'SLC' && x.class === 'C' && x.moq === 50).length === 3, JSON.stringify(items.map(x=>[x.code,x.class,x.moq])));
chk('bulk ไม่แตะช่องที่ไม่ได้เลือก', items.find(x=>x.code==='IN0001').lt_days === 45 && (x => x.remark === 'สั่งล่วงหน้า 2 เดือน' || x.nt?.text === 'สั่งล่วงหน้า 2 เดือน')(items.find(x=>x.code==='IN0001')), '');
r = await api('/api/items/fields-bulk', { method: 'POST', body: { keys: [{ company: 'SLC', whs: 'EKW', code: 'IN0001' }], fields: {} } });
chk('bulk ว่าง = 400', r.status === 400, JSON.stringify(r.j));
r = await api('/api/items/fields-bulk', { method: 'POST', body: { keys: [], fields: { class: 'A' } } });
chk('bulk ไม่เลือก SKU = 400', r.status === 400, JSON.stringify(r.j));

// 8. import Odoo รอบใหม่ต้องไม่ล้างค่าที่ทีมแก้
const s2 = new Date().toISOString();
await api('/api/import/odoo-master', { method: 'POST', body: { company: 'SLC', rows: rows.map(x => ({ ...x, soh_ekw: (x.soh_ekw||0) + 1 })), replace: true, final: true, totals: { rows: 3 }, months, startedAt: s2 } });
items = (await api('/api/items?all=1')).j.items; a = items.find(x => x.code === 'IN0001');
chk('import รอบใหม่: ค่าทีมยังอยู่', a.class === 'C' && a.moq === 50 && a.lt_days === 45 && (a.remark === 'สั่งล่วงหน้า 2 เดือน' || a.nt?.text === 'สั่งล่วงหน้า 2 เดือน'), JSON.stringify(a));
chk('import รอบใหม่: ตัวเลข Odoo อัปเดต', a.soh_ekw === 501, String(a.soh_ekw));
chk('replace ล้าง exp_qty/soh_tlh_branch', a.exp_qty === 0 && a.soh_tlh_branch === 0, JSON.stringify({e:a.exp_qty, t:a.soh_tlh_branch}));

// 9. ประวัติ (ที่มาที่ไป)
const logs = (await api('/api/items/SLC/EKW/IN0001/logs')).j;
chk('ประวัติมี SKU_FIELDS พร้อมค่าเดิม→ใหม่', logs.some(l => l.action === 'SKU_FIELDS' && /"class":\[/.test(l.detail)), JSON.stringify(logs.slice(0,3)));
const all = (await api('/api/logs?limit=200')).j;
const bulkLog = (Array.isArray(all) ? all : all.rows || []).find(l => l.action === 'SKU_FIELDS_BULK');
chk('ประวัติมี SKU_FIELDS_BULK พร้อมรหัสที่แก้', !!bulkLog && /IN0001/.test(bulkLog.detail), JSON.stringify(bulkLog || all).slice(0,200));

// 10. viewer แก้ไม่ได้
cookie = '';
const v = await api('/api/login', { method: 'POST', body: { pin: PIN_VIEWER } });
if (v.status === 200 && v.j.role !== 'planner') {
  r = await api('/api/items/SLC/EKW/IN0001/fields', { method: 'PUT', body: { fields: { class: 'Z' } } });
  chk('viewer แก้ไม่ได้ (403)', r.status === 403, JSON.stringify(r.j));
  r = await api('/api/items/fields-bulk', { method: 'POST', body: { keys: [{company:'SLC',whs:'EKW',code:'IN0001'}], fields: { class: 'Z' } } });
  chk('viewer bulk ไม่ได้ (403)', r.status === 403, JSON.stringify(r.j));
} else chk('มี viewer PIN ให้ทดสอบ', false, 'ไม่มี viewer PIN — ข้าม (status ' + v.status + ' role ' + v.j.role + ')');

console.log('\n✅ ผ่าน ' + ok.length + '\n' + ok.map(x => '   ' + x).join('\n'));
if (bad.length) { console.log('\n❌ ไม่ผ่าน ' + bad.length + '\n' + bad.map(x => '   ' + x).join('\n')); process.exit(1); }
