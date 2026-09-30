// ============================================================
//  Parser: "Master (new UOM) #2" 2-D array  ->  {asOf, months, items}
//  Used by: browser (SheetJS sheet_to_json header:1), Worker (Graph workbook API values),
//           and mirrored in docs/office-script.ts
// ============================================================

const norm = s => String(s ?? '').replace(/\s+/g, ' ').trim().toLowerCase();

function excelDateToISO(v) {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'number' && v > 20000 && v < 80000) {
    const d = new Date(Math.round((v - 25569) * 86400000));
    return d.toISOString().slice(0, 10);
  }
  if (typeof v === 'string') {
    // ISO "YYYY-MM-DD" (ไฟล์ CSV จาก Auto_Approve_Odoo ทั้ง po_dates และ expiry_dp) ต้องเช็คก่อน — เดิม regex ด้านล่างจับ "2026-09-10"
    // เป็น 26-09-10 แล้วกลายเป็น 2010-09-26 (บั๊กพบ 10 ก.ย. 2569 ตอนทำ import lot — กระทบวันที่ PO ที่เคย import ก่อนหน้าด้วย)
    const iso = v.match(/^(\d{4})-(\d{2})-(\d{2})/); if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
    const m = v.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{2,4})/); // 10-8-26 style (วัน-เดือน-ปี)
    if (m) { let y = +m[3]; if (y < 100) y += 2000; return `${y}-${String(m[2]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`; }
    const d = new Date(v); if (!isNaN(d)) return d.toISOString().slice(0, 10);
  }
  return null;
}
const n = v => { if (v === null || v === undefined || v === '') return 0; const x = +v; return isNaN(x) ? 0 : x; };
const s = v => (v === null || v === undefined) ? '' : String(v).trim();

const colFinder = H => (...names) => {
  for (const nm of names) { const i = H.findIndex(h => h === norm(nm)); if (i >= 0) return i; }
  for (const nm of names) { const i = H.findIndex(h => h.startsWith(norm(nm))); if (i >= 0) return i; }
  return -1;
};

/**
 * คอลัมน์เดือน + วันที่อ้างอิง — ใช้ร่วมกันทั้ง Master ของ SLC และชีท "Lumie Master"
 * เดือนคือหัวคอลัมน์ที่เป็นตัวเลข 1-12 ระหว่างคอลัมน์ UoM กับ AVG · เดินถอยหลังจากคอลัมน์สุดท้ายเพื่อเดาปี
 * เดือนปัจจุบัน (ยังไม่จบ) ถูกตัดออกจาก series เสมอ เพื่อให้ค่าเฉลี่ยใช้เฉพาะเดือนที่ปิดแล้ว
 */
function monthPlan(rows, hdrIdx, fromCol, toCol, optsAsOf) {
  const monthCols = [];
  for (let i = fromCol + 1; i < toCol; i++) { const v = rows[hdrIdx][i]; const m = +v; if (m >= 1 && m <= 12) monthCols.push({ i, m }); }
  if (!monthCols.length) throw new Error('ไม่พบคอลัมน์เดือน (G-R)');
  let asOf = optsAsOf || null;
  if (!asOf) { for (let r = 0; r < hdrIdx; r++) for (const c of rows[r] || []) { const d = excelDateToISO(c); if (d && !asOf) asOf = d; } }
  if (!asOf) asOf = new Date().toISOString().slice(0, 10);
  const refY = +asOf.slice(0, 4), refM = +asOf.slice(5, 7);
  const months = Array(monthCols.length);
  let y = refY; const lastM = monthCols[monthCols.length - 1].m;
  if (lastM > refM) y = refY - 1;          // last usage month cannot be in the future
  let prevM = lastM;
  for (let k = monthCols.length - 1; k >= 0; k--) {
    const m = monthCols[k].m;
    if (k < monthCols.length - 1 && m > prevM) y--;   // month number went up when walking back => previous year
    months[k] = `${y}-${String(m).padStart(2, '0')}`;
    prevM = m;
  }
  const curYM = asOf.slice(0, 7);
  const keep = months.map(m => m !== curYM);
  return { monthCols, asOf, keep, monthsOut: months.filter((m, i) => keep[i]) };
}

/**
 * rows: array of arrays (row 0 = Excel row 1)
 * opts.asOf: 'YYYY-MM-DD' reference date (defaults to B1 date in the sheet or today)
 */
export function parseMaster(rows, opts = {}) {
  const hdrIdx = rows.findIndex(r => r && r.some(c => norm(c) === 'slc-master-inv'));
  if (hdrIdx < 0) throw new Error('ไม่พบหัวตาราง SLC-MASTER-INV ใน sheet Master');
  const H = rows[hdrIdx].map(norm);
  const col = colFinder(H);
  const C = {
    whs: col('WHS', 'Type'), code: col('SLC-MASTER-INV'), inv_id: col('New Inventory ID'), name: col('Old name'), cls: col('Class'), uom: col('UoM'),
    avg: col('AVG'), po_ekw: col('PO Outstanding (EKW)'), po_tlh: col('PO Outstanding (TLH)'),
    soh_ekw: col('SOH (EKW)'), soh_branch: col('SOH (Branch)'), soh_tlh: col('SOH (TLH)'), soh_tlh_branch: col('SOH (TLH-Branch)'), soh_phm: col('SOH (PHM)'),
    // "Master Special" layout (one row per SKU): SOH WHS = warehouse (+TLH), SOH Branch, SOH PHM, single PO Outstanding, MOQ
    soh_whs: col('SOH WHS'), soh_branch2: col('SOH Branch'), soh_phm2: col('SOH PHM'), po_total: col('PO Outstanding'), moq: col('MOQ'),
    exp: col('EXP. Qty'), total_months: col('Total months', 'Total month'), pr_po: col('PR & PO'), qty: col('QTY'), date: col('Date'), status: col('STATUS'), lt: col('LT'),
    whs_max: col('WHS Max Capacity', 'Max WHS Capacity'), update: col('UPDATE'), active: col('ACTIVE / INACTIVE'), remark: col('Remark'), supplier: col('Supplier'),
  };
  const layout = C.soh_whs >= 0 && C.soh_ekw < 0 ? 'special' : 'classic';
  const g = (row, i) => i >= 0 ? n(row[i]) : 0;
  const { monthCols, asOf, keep, monthsOut } = monthPlan(rows, hdrIdx, C.uom, C.avg, opts.asOf);
  const items = [];
  for (let r = hdrIdx + 1; r < rows.length; r++) {
    const row = rows[r]; if (!row) continue;
    const code = s(row[C.code]); const typeRaw = s(row[C.whs]); const type = typeRaw.toUpperCase();
    if (!code || !typeRaw) continue;
    const usage = monthCols.map(mc => n(row[mc.i])).filter((v, i) => keep[i]);
    let whs = type, active = s(row[C.active]).toUpperCase() || 'ACTIVE';
    if (layout === 'special') {
      // Type column doubles as status: EKW / TLH / Both / INACTIVE / ยาควบคุม
      if (type === 'INACTIVE') { active = 'INACTIVE'; }
      else if (typeRaw === 'ยาควบคุม') { active = 'ยาควบคุม'; whs = 'ยาควบคุม'; }
      else if (type === 'BOTH') whs = 'Both';
    }
    const it = {
      company: 'SLC',
      whs, code, inv_id: s(row[C.inv_id]) || code, name: s(row[C.name]), class: s(row[C.cls]) || 'Unclassed', uom: s(row[C.uom]), supplier: s(row[C.supplier]),
      lt_days: g(row, C.lt), active, sheet_status: s(row[C.status]),
      pr_po: s(row[C.pr_po]), pr_qty: g(row, C.qty), pr_date: C.date >= 0 ? excelDateToISO(row[C.date]) : null, remark: s(row[C.remark]), update_note: s(row[C.update]),
      whs_max: g(row, C.whs_max),
      exp_qty: g(row, C.exp), sheet_avg: g(row, C.avg), sheet_total_months: g(row, C.total_months), moq_sheet: g(row, C.moq) || null,
      usage,
    };
    if (layout === 'special') {
      it.soh_ekw = g(row, C.soh_whs); it.soh_branch = g(row, C.soh_branch2); it.soh_phm = g(row, C.soh_phm2); it.soh_tlh = 0; it.soh_tlh_branch = 0;
      it.po_out_ekw = g(row, C.po_total); it.po_out_tlh = 0;
    } else {
      it.soh_ekw = g(row, C.soh_ekw); it.soh_branch = g(row, C.soh_branch); it.soh_tlh = g(row, C.soh_tlh); it.soh_tlh_branch = g(row, C.soh_tlh_branch); it.soh_phm = g(row, C.soh_phm);
      it.po_out_ekw = g(row, C.po_ekw); it.po_out_tlh = g(row, C.po_tlh);
    }
    items.push(it);
  }
  return { asOf, months: monthsOut, items, layout };
}

/**
 * ชีท "Lumie Master" ของไฟล์ Lumie — โครงคล้าย Master ของ SLC แต่หัวตารางคนละชื่อ:
 *   Product Code (แทน SLC-MASTER-INV) · Product Name (แทน Old name) · SOH (EKW) / SOH (Branch) เท่านั้น
 *   (ไม่มี TLH / PHM) · PO Outstanding (Total) ก้อนเดียว · "ACTIVE/\nINACTIVE" มีขึ้นบรรทัดใหม่คั่น
 *
 * **สำคัญ**: รหัสของ Lumie เป็นรูปแบบเดียวกับคอลัมน์ "New Inventory ID" ของ SLC (FGC-01-…) และซ้ำกับ
 * items.code ของ SLC อยู่ 38 รหัส → ทุกแถวจากที่นี่ต้องมี company='Lumie' เสมอ ไม่งั้นจะทับข้อมูล SLC
 * (ดู db/migrations/005_company.sql)
 */
export function parseLumieMaster(rows, opts = {}) {
  const hdrIdx = rows.findIndex(r => r && r.some(c => norm(c) === 'product code'));
  if (hdrIdx < 0) throw new Error('ไม่พบหัวตาราง "Product Code" — ไฟล์นี้ต้องมีชีท "Lumie Master" ของบริษัท Lumie');
  const H = rows[hdrIdx].map(norm);
  const col = colFinder(H);
  const C = {
    whs: col('WHS'), code: col('Product Code'), name: col('Product Name'), cls: col('Class'), uom: col('UoM'), avg: col('AVG'),
    soh_ekw: col('SOH (EKW)'), soh_branch: col('SOH (Branch)'), exp: col('EXP. Qty'),
    po_total: col('PO Outstanding (Total)', 'PO Outstanding'), total_months: col('Total months', 'Total month'),
    pr_po: col('PR & PO'), qty: col('QTY'), date: col('Date'), status: col('STATUS'), lt: col('LT'),
    update: col('UPDATE'), active: col('ACTIVE/ INACTIVE', 'ACTIVE / INACTIVE', 'ACTIVE/INACTIVE'), remark: col('Remark'),
  };
  if (C.uom < 0 || C.avg < 0) throw new Error('ชีท Lumie Master ไม่มีคอลัมน์ UoM หรือ AVG — หาคอลัมน์เดือนไม่ได้');
  const g = (row, i) => i >= 0 ? n(row[i]) : 0;
  const { monthCols, asOf, keep, monthsOut } = monthPlan(rows, hdrIdx, C.uom, C.avg, opts.asOf);

  const items = [];
  for (let r = hdrIdx + 1; r < rows.length; r++) {
    const row = rows[r]; if (!row) continue;
    const code = s(row[C.code]); if (!code) continue;
    const whs = s(row[C.whs]).toUpperCase() || 'EKW';
    items.push({
      company: 'Lumie',
      whs, code, inv_id: code,                       // Lumie มีรหัสชุดเดียว ใช้เป็นทั้ง code และ inv_id
      name: s(row[C.name]), class: s(row[C.cls]) || 'Unclassed', uom: s(row[C.uom]), supplier: '',
      lt_days: g(row, C.lt), active: s(row[C.active]).toUpperCase() || 'ACTIVE', sheet_status: s(row[C.status]),
      pr_po: s(row[C.pr_po]), pr_qty: g(row, C.qty), pr_date: C.date >= 0 ? excelDateToISO(row[C.date]) : null,
      remark: s(row[C.remark]), update_note: s(row[C.update]), whs_max: 0,
      exp_qty: g(row, C.exp), sheet_avg: g(row, C.avg), sheet_total_months: g(row, C.total_months), moq_sheet: null,
      usage: monthCols.map(mc => n(row[mc.i])).filter((v, i) => keep[i]),
      soh_ekw: g(row, C.soh_ekw), soh_branch: g(row, C.soh_branch), soh_tlh: 0, soh_tlh_branch: 0, soh_phm: 0,
      po_out_ekw: g(row, C.po_total), po_out_tlh: 0,
    });
  }
  if (!items.length) throw new Error('ชีท Lumie Master ไม่มีแถวข้อมูล (มีแต่หัวตาราง)');
  return { asOf, months: monthsOut, items, layout: 'lumie', company: 'Lumie' };
}

/**
 * ชีท 'Cost per Unit' — รองรับ 2 รูปแบบ (อ่านจากหัวตาราง ไม่ใช่ตำแหน่งคอลัมน์ตายตัว):
 *   SLC   : [Product Code, Cost per Unit, Class]
 *   Lumie : [Category, Item Code, Cost per Unit (Exc. Vat)]
 * ถ้าหาหัวตารางไม่เจอ ใช้ตำแหน่งเดิม (คอลัมน์ 0 = รหัส, 1 = ราคา) เหมือนก่อนหน้านี้
 */
export function parseCostSheet(rows) {
  const out = {};
  const list = rows || [];
  const hdrIdx = list.findIndex(r => r && r.some(c => ['product code', 'item code'].includes(norm(c))));
  let iCode = 0, iCost = 1, start = 0;
  if (hdrIdx >= 0) {
    const H = list[hdrIdx].map(norm);
    iCode = H.findIndex(h => ['product code', 'item code'].includes(h));
    const iC = H.findIndex(h => h.startsWith('cost'));
    if (iC >= 0) iCost = iC;
    start = hdrIdx + 1;
  }
  for (let r = start; r < list.length; r++) {
    const row = list[r]; if (!row) continue;
    const id = s(row[iCode]); if (!id || ['product code', 'item code'].includes(norm(id))) continue;
    out[id] = { cost: n(row[iCost]) };
  }
  return out;
}
/** 'Cost_Vender' sheet: [Type, Product Code(inv_id), Vendor, Cost, Capacity, MOQ, Multiple] */
export function parseVendorSheet(rows) {
  const out = {};
  for (const r of rows || []) { const id = s(r?.[1]); if (!id || norm(id) === 'product code') continue; out[id] = { cost: n(r[3]), capacity: n(r[4]), moq: n(r[5]), mult: n(r[6]), vendor: s(r[2]) }; }
  return out;
}
export function applyCosts(items, costMap, vendorMap) {
  // 'Cost per Unit' / 'Cost_Vender' sheets key their "Product Code" column mostly by "New Inventory ID"
  // (inv_id) — try that first (covers the vast majority of rows), then fall back to the "SLC-MASTER-INV"
  // code in case a future export keys it that way instead. Never the reverse: trying code first would
  // silently drop matches that only exist under inv_id.
  for (const it of items) {
    const c = costMap?.[it.inv_id] ?? costMap?.[it.code]; const v = vendorMap?.[it.inv_id] ?? vendorMap?.[it.code];
    it.cost = (v?.cost || c?.cost || 0) || null;
    it.moq = v?.moq || it.moq_sheet || null; it.mult = v?.mult || null; it.capacity = v?.capacity || null;
    if (!it.supplier && v?.vendor) it.supplier = v.vendor;
    delete it.moq_sheet;
  }
  return items;
}
/**
 * ไฟล์เบา ๆ จาก export_po_dates.py (โปรเจกต์ Auto_Approve_Odoo) — วันที่ PO ล่าสุดต่อรหัสสินค้า (SLC-MASTER-INV)
 * คอลัมน์ที่รองรับ (ไม่สนตัวพิมพ์เล็ก/ใหญ่, ต้องมีอย่างน้อย code): code, po, qty, order_date, eta
 * ไม่ใช่ Master Excel เต็มรูปแบบ — ไม่มีคอลัมน์ SLC-MASTER-INV/SOH/Class ฯลฯ จึงต้องแยก parser ต่างหากจาก parseMaster()
 */
export function parsePoDates(rows) {
  const hdrIdx = rows.findIndex(r => r && r.some(c => ['code', 'รหัส', 'slc-master-inv'].includes(norm(c))));
  if (hdrIdx < 0) throw new Error('ไม่พบหัวตาราง "code" ในไฟล์นี้ — ไฟล์นี้ต้อง export มาจาก export_po_dates.py ของ Auto_Approve_Odoo เท่านั้น (ไม่ใช่ไฟล์ Master Excel ปกติ)');
  const H = rows[hdrIdx].map(norm);
  const col = (...names) => { for (const nm of names) { const i = H.findIndex(h => h === norm(nm)); if (i >= 0) return i; } return -1; };
  const C = {
    code: col('code', 'รหัส', 'slc-master-inv'), po: col('po', 'pr_po', 'po number', 'เลขที่ po'),
    qty: col('qty', 'pr_qty', 'จำนวน'), order_date: col('order_date', 'pr_date', 'วันที่สั่ง'), eta: col('eta', 'pr_eta', 'date_planned', 'คาดว่าของเข้า'),
  };
  if (C.code < 0) throw new Error('ไม่พบคอลัมน์ "code" ในไฟล์');
  const items = [];
  for (let r = hdrIdx + 1; r < rows.length; r++) {
    const row = rows[r]; if (!row) continue;
    const code = s(row[C.code]); if (!code) continue;
    items.push({
      code,
      pr_po: C.po >= 0 ? s(row[C.po]) : '',
      pr_qty: C.qty >= 0 ? n(row[C.qty]) : null,
      pr_date: C.order_date >= 0 ? excelDateToISO(row[C.order_date]) : null,
      pr_eta: C.eta >= 0 ? excelDateToISO(row[C.eta]) : null,
    });
  }
  if (!items.length) throw new Error('ไม่พบแถวข้อมูล (มีแต่หัวตาราง)');
  return { items };
}

/**
 * ไฟล์ expiry_dp_*.csv จากแท็บ "⏳ วันหมดอายุ" ของ Auto_Approve_Odoo (ปุ่ม 📤 Export ให้ dp) — 1 แถว = บริษัท × สินค้า × lot × location
 * คอลัมน์: company, code (SLC-MASTER-INV), product_code (default_code = New Inventory ID), product, lot, location, qty, reserved, exp, mfg, in_date
 * ต้องมี lot + location + (code หรือ product_code) · วันที่มาเป็น YYYY-MM-DD (เวลาไทย) แล้ว แต่รองรับ Excel serial เผื่อเปิด-เซฟด้วย Excel
 */
export function parseLots(rows) {
  const hdrIdx = rows.findIndex(r => r && r.some(c => norm(c) === 'lot') && r.some(c => norm(c) === 'location'));
  if (hdrIdx < 0) throw new Error('ไม่พบหัวตาราง "lot" + "location" ในไฟล์นี้ — ไฟล์นี้ต้องมาจากปุ่ม "📤 Export ให้ dp" ในแท็บ ⏳ วันหมดอายุ ของ Auto_Approve_Odoo เท่านั้น');
  const H = rows[hdrIdx].map(norm);
  const col = (...names) => { for (const nm of names) { const i = H.findIndex(h => h === norm(nm)); if (i >= 0) return i; } return -1; };
  const C = { company: col('company', 'บริษัท'), code: col('code', 'slc-master-inv'), product_code: col('product_code', 'default_code', 'new inventory id'), product: col('product', 'ชื่อสินค้า'),
    lot: col('lot'), location: col('location'), qty: col('qty', 'quantity', 'จำนวน'), reserved: col('reserved'), exp: col('exp', 'expiration_date', 'วันหมดอายุ'), mfg: col('mfg', 'manufacturing_date'), in_date: col('in_date') };
  const items = []; const companies = {};
  for (let r = hdrIdx + 1; r < rows.length; r++) {
    const row = rows[r]; if (!row) continue;
    const lot = s(row[C.lot]), location = s(row[C.location]); if (!lot || !location) continue;
    const code = C.code >= 0 ? s(row[C.code]) : '', product_code = C.product_code >= 0 ? s(row[C.product_code]) : '';
    if (!code && !product_code) continue;
    const company = C.company >= 0 ? (s(row[C.company]) || 'SLC') : 'SLC';
    companies[company] = (companies[company] || 0) + 1;
    items.push({ company, code, product_code, product: C.product >= 0 ? s(row[C.product]) : '', lot, location,
      qty: C.qty >= 0 ? n(row[C.qty]) : 0, reserved: C.reserved >= 0 ? n(row[C.reserved]) : 0,
      exp: C.exp >= 0 ? excelDateToISO(row[C.exp]) : null, mfg: C.mfg >= 0 ? excelDateToISO(row[C.mfg]) : null, in_date: C.in_date >= 0 ? excelDateToISO(row[C.in_date]) : null });
  }
  if (!items.length) throw new Error('ไม่พบแถวข้อมูล (มีแต่หัวตาราง)');
  return { items, companies };
}

/** pick the master sheet: prefer "Master Special" (current team layout), else "Master (new UOM) #2", else any sheet containing SLC-MASTER-INV */
export function pickMasterSheet(sheetNames, hasHeader) {
  const byName = sheetNames.find(n => /^master special/i.test(n.trim())) || sheetNames.find(n => /^master \(new uom\)/i.test(n.trim()));
  if (byName) return byName;
  return sheetNames.find(n => hasHeader(n)) || null;
}

/** ชีทของ Lumie — เจ้าของระบุชื่อชีทไว้ชัดเจนว่า "Lumie Master" (เผื่อสะกดต่างเล็กน้อยจึงจับแบบหลวมๆ) */
export function pickLumieSheet(sheetNames) {
  return sheetNames.find(n => /lumie.*master|master.*lumie/i.test(String(n).trim())) || null;
}
