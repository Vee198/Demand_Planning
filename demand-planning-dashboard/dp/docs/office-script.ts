// ============================================================
//  Office Script: "Sync to Demand Planning Dashboard"
//  วิธีใช้: เปิดไฟล์ Master บน Excel Online → แท็บ Automate → New Script
//           → วางโค้ดนี้ทั้งหมด → แก้ APP_URL และ IMPORT_KEY → Save → Run
//  ส่งข้อมูล sheet "Master (new UOM) #2" + "Cost per Unit" + "Cost_Vender" ไปยังเว็บโดยตรง
//  (ต้องรันจาก Excel Online ด้วยมือ — ถ้ารันผ่าน Power Automate จะเรียก fetch ภายนอกไม่ได้)
// ============================================================
const APP_URL = "https://demand-planning.<your-subdomain>.workers.dev"; // URL ของเว็บหลัง deploy
const IMPORT_KEY = "PASTE_IMPORT_KEY_HERE";                            // ค่าเดียวกับ wrangler secret IMPORT_KEY

async function main(workbook: ExcelScript.Workbook) {
  const master = workbook.getWorksheet("Master Special") ?? workbook.getWorksheet("Master (new UOM) #2");
  if (!master) throw new Error("ไม่พบ sheet Master Special / Master (new UOM) #2");
  const rows = master.getUsedRange(true).getValues() as (string | number | boolean)[][];
  const costRows = workbook.getWorksheet("Cost per Unit")?.getUsedRange(true)?.getValues() ?? [];
  const vendorRows = workbook.getWorksheet("Cost_Vender")?.getUsedRange(true)?.getValues() ?? [];

  const parsed = parseMaster(rows);
  const costs = parseCostSheet(costRows);
  const vendors = parseVendorSheet(vendorRows);
  for (const it of parsed.items) {
    // "Product Code" ใน Cost per Unit / Cost_Vender ตรงกับ New Inventory ID (inv_id) เป็นหลัก — เผื่อ fallback เป็นรหัส SLC-MASTER-INV (code) ถ้าหาไม่เจอ
    const c = costs[it.inv_id] ?? costs[it.code]; const v = vendors[it.inv_id] ?? vendors[it.code];
    it.cost = (v?.cost || c?.cost || 0) || null;
    it.moq = v?.moq || it.moq_sheet || null; it.mult = v?.mult || null; it.capacity = v?.capacity || null; if (!it.supplier && v?.vendor) it.supplier = v.vendor; delete it.moq_sheet;
  }

  const CH = 150; const total = parsed.items.length;
  for (let i = 0; i < total; i += CH) {
    const body = { source: "office-script", asOf: parsed.asOf, months: parsed.months, items: parsed.items.slice(i, i + CH), final: i + CH >= total, totals: { items: total }, note: master.getName(), replace: i === 0 };
    const res = await fetch(APP_URL + "/api/import", { method: "POST", headers: { "content-type": "application/json", "x-import-key": IMPORT_KEY }, body: JSON.stringify(body) });
    if (!res.ok) throw new Error("ส่งข้อมูลไม่สำเร็จ: " + res.status + " " + (await res.text()));
    console.log(`ส่งแล้ว ${Math.min(total, i + CH)}/${total}`);
  }
  console.log(`เสร็จสิ้น: ${total} SKU, เดือน ${parsed.months[0]} → ${parsed.months[parsed.months.length - 1]}, ข้อมูล ณ ${parsed.asOf}`);
}

// ---------------- parser (mirror of public/js/parser.js) ----------------
type Row = (string | number | boolean | null)[];
function norm(s: unknown): string { return String(s ?? "").replace(/\s+/g, " ").trim().toLowerCase(); }
function num(v: unknown): number { if (v === null || v === undefined || v === "") return 0; const x = Number(v); return isNaN(x) ? 0 : x; }
function str(v: unknown): string { return v === null || v === undefined ? "" : String(v).trim(); }
function excelDateToISO(v: unknown): string | null {
  if (typeof v === "number" && v > 20000 && v < 80000) return new Date(Math.round((v - 25569) * 86400000)).toISOString().slice(0, 10);
  if (typeof v === "string") { const m = v.match(/(\d{1,2})[-\/](\d{1,2})[-\/](\d{2,4})/); if (m) { let y = Number(m[3]); if (y < 100) y += 2000; return `${y}-${String(m[2]).padStart(2, "0")}-${String(m[1]).padStart(2, "0")}`; } }
  return null;
}
function parseMaster(rows: Row[]) {
  const hdrIdx = rows.findIndex(r => r && r.some(c => norm(c) === "slc-master-inv"));
  if (hdrIdx < 0) throw new Error("ไม่พบหัวตาราง SLC-MASTER-INV");
  const H = rows[hdrIdx].map(norm);
  const col = (...names: string[]) => { for (const nm of names) { const i = H.findIndex(h => h === norm(nm)); if (i >= 0) return i; } for (const nm of names) { const i = H.findIndex(h => h.startsWith(norm(nm))); if (i >= 0) return i; } return -1; };
  const C = { whs: col("WHS", "Type"), code: col("SLC-MASTER-INV"), inv_id: col("New Inventory ID"), name: col("Old name"), cls: col("Class"), uom: col("UoM"), avg: col("AVG"), po_ekw: col("PO Outstanding (EKW)"), po_tlh: col("PO Outstanding (TLH)"), soh_ekw: col("SOH (EKW)"), soh_branch: col("SOH (Branch)"), soh_tlh: col("SOH (TLH)"), soh_tlh_branch: col("SOH (TLH-Branch)"), soh_phm: col("SOH (PHM)"), soh_whs: col("SOH WHS"), soh_branch2: col("SOH Branch"), soh_phm2: col("SOH PHM"), po_total: col("PO Outstanding"), moq: col("MOQ"), exp: col("EXP. Qty"), total_months: col("Total months", "Total month"), pr_po: col("PR & PO"), qty: col("QTY"), date: col("Date"), status: col("STATUS"), lt: col("LT"), whs_max: col("WHS Max Capacity", "Max WHS Capacity"), update: col("UPDATE"), active: col("ACTIVE / INACTIVE"), remark: col("Remark"), supplier: col("Supplier") };
  const monthCols: { i: number; m: number }[] = [];
  for (let i = C.uom + 1; i < C.avg; i++) { const m = Number(rows[hdrIdx][i]); if (m >= 1 && m <= 12) monthCols.push({ i, m }); }
  let asOf: string | null = null;
  for (let r = 0; r < hdrIdx; r++) for (const c of rows[r] || []) { const d = excelDateToISO(c); if (d && !asOf) asOf = d; }
  if (!asOf) asOf = new Date().toISOString().slice(0, 10);
  const refY = Number(asOf.slice(0, 4)), refM = Number(asOf.slice(5, 7));
  const months: string[] = new Array(monthCols.length);
  let y = refY; const lastM = monthCols[monthCols.length - 1].m; if (lastM > refM) y = refY - 1;
  let prevM = lastM;
  for (let k = monthCols.length - 1; k >= 0; k--) { const m = monthCols[k].m; if (k < monthCols.length - 1 && m > prevM) y--; months[k] = `${y}-${String(m).padStart(2, "0")}`; prevM = m; }
  const special = C.soh_whs >= 0 && C.soh_ekw < 0;
  const g = (row: Row, i: number) => i >= 0 ? num(row[i]) : 0;
  const curYM = asOf.slice(0, 7); const keep = months.map(m => m !== curYM); const monthsOut = months.filter((m, i) => keep[i]);
  const items: Record<string, unknown>[] = [];
  for (let r = hdrIdx + 1; r < rows.length; r++) {
    const row = rows[r]; if (!row) continue;
    const code = str(row[C.code]); const typeRaw = str(row[C.whs]); const type = typeRaw.toUpperCase(); if (!code || !typeRaw) continue;
    let whs = type, active = str(row[C.active]).toUpperCase() || "ACTIVE";
    if (special) { if (type === "INACTIVE") active = "INACTIVE"; else if (typeRaw === "ยาควบคุม") { active = "ยาควบคุม"; whs = "ยาควบคุม"; } else if (type === "BOTH") whs = "Both"; }
    const it: Record<string, unknown> = { whs, code, inv_id: str(row[C.inv_id]) || code, name: str(row[C.name]), class: str(row[C.cls]) || "Unclassed", uom: str(row[C.uom]), supplier: str(row[C.supplier]), lt_days: g(row, C.lt), active, sheet_status: str(row[C.status]), pr_po: str(row[C.pr_po]), pr_qty: g(row, C.qty), pr_date: C.date >= 0 ? excelDateToISO(row[C.date]) : null, remark: str(row[C.remark]), update_note: str(row[C.update]), whs_max: g(row, C.whs_max), exp_qty: g(row, C.exp), sheet_avg: g(row, C.avg), sheet_total_months: g(row, C.total_months), moq_sheet: g(row, C.moq) || null, usage: monthCols.map(mc => num(row[mc.i])).filter((v, i) => keep[i]) };
    if (special) { it.soh_ekw = g(row, C.soh_whs); it.soh_branch = g(row, C.soh_branch2); it.soh_phm = g(row, C.soh_phm2); it.soh_tlh = 0; it.soh_tlh_branch = 0; it.po_out_ekw = g(row, C.po_total); it.po_out_tlh = 0; }
    else { it.soh_ekw = g(row, C.soh_ekw); it.soh_branch = g(row, C.soh_branch); it.soh_tlh = g(row, C.soh_tlh); it.soh_tlh_branch = g(row, C.soh_tlh_branch); it.soh_phm = g(row, C.soh_phm); it.po_out_ekw = g(row, C.po_ekw); it.po_out_tlh = g(row, C.po_tlh); }
    items.push(it);
  }
  return { asOf, months: monthsOut, items: items as any[] };
}
function parseCostSheet(rows: Row[]) { const out: Record<string, { cost: number }> = {}; for (const r of rows || []) { const id = str(r?.[0]); if (!id || norm(id) === "product code") continue; out[id] = { cost: num(r[1]) }; } return out; }
function parseVendorSheet(rows: Row[]) { const out: Record<string, { cost: number; capacity: number; moq: number; mult: number; vendor: string }> = {}; for (const r of rows || []) { const id = str(r?.[1]); if (!id || norm(id) === "product code") continue; out[id] = { cost: num(r[3]), capacity: num(r[4]), moq: num(r[5]), mult: num(r[6]), vendor: str(r[2]) }; } return out; }
