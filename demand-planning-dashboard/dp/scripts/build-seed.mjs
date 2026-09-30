// Build db/seed.sql from the team's Excel master file (same parser as the web app)
// usage: node scripts/build-seed.mjs "<path to xlsx>" [asOf YYYY-MM-DD]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { parseMaster, parseCostSheet, parseVendorSheet, applyCosts, pickMasterSheet } from '../public/js/parser.js';
const require = createRequire(import.meta.url);
const XLSX = require('xlsx');

const file = process.argv[2];
if (!file) { console.error('usage: node scripts/build-seed.mjs <file.xlsx> [asOf]'); process.exit(1); }
const wb = XLSX.read(fs.readFileSync(file), { type: 'buffer', cellDates: false });
const toRows = n => XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: null });
const sheetName = process.argv[4] || pickMasterSheet(wb.SheetNames, n => toRows(n).slice(0, 6).some(r => r && r.some(c => String(c || '').trim().toUpperCase() === 'SLC-MASTER-INV')));
console.log('sheet:', sheetName);
const rows = toRows(sheetName);
const parsed = parseMaster(rows, { asOf: process.argv[3] });
const costs = wb.Sheets['Cost per Unit'] ? parseCostSheet(XLSX.utils.sheet_to_json(wb.Sheets['Cost per Unit'], { header: 1, raw: true, defval: null })) : {};
const vendors = wb.Sheets['Cost_Vender'] ? parseVendorSheet(XLSX.utils.sheet_to_json(wb.Sheets['Cost_Vender'], { header: 1, raw: true, defval: null })) : {};
applyCosts(parsed.items, costs, vendors);

const q = v => v === null || v === undefined || v === '' ? 'NULL' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`;
const COLS = ['whs','code','inv_id','name','class','uom','supplier','lt_days','active','sheet_status','pr_po','pr_qty','pr_date','remark','update_note','whs_max',
  'soh_ekw','soh_branch','soh_tlh','soh_tlh_branch','soh_phm','exp_qty','po_out_ekw','po_out_tlh','sheet_avg','sheet_total_months','cost','moq','mult','capacity','usage_json','updated_at'];
const ts = new Date().toISOString();
const out = [];
out.push(`DELETE FROM items;`);
for (let i = 0; i < parsed.items.length; i += 40) {
  const chunk = parsed.items.slice(i, i + 40);
  out.push(`INSERT OR REPLACE INTO items (${COLS.join(',')}) VALUES\n` + chunk.map(it => '(' + COLS.map(k => k === 'usage_json' ? q(JSON.stringify(it.usage)) : k === 'updated_at' ? q(ts) : q(it[k])).join(',') + ')').join(',\n') + ';');
}
for (const t of ['sku_settings', 'sku_media']) out.push(`UPDATE OR IGNORE ${t} SET whs = (SELECT i.whs FROM items i WHERE i.code = ${t}.code LIMIT 1) WHERE NOT EXISTS (SELECT 1 FROM items i WHERE i.code = ${t}.code AND i.whs = ${t}.whs) AND EXISTS (SELECT 1 FROM items i WHERE i.code = ${t}.code);`);
out.push(`INSERT OR REPLACE INTO settings (key, value) VALUES ('months', ${q(JSON.stringify(parsed.months))});`);
out.push(`INSERT OR REPLACE INTO settings (key, value) VALUES ('asOf', ${q(JSON.stringify(parsed.asOf))});`);
out.push(`INSERT OR REPLACE INTO settings (key, value) VALUES ('lastImport', ${q(JSON.stringify({ ts, source: 'seed', team: 'seed', items: parsed.items.length }))});`);
out.push(`INSERT INTO imports (ts, source, team, items, usage_rows, months, note) VALUES (${q(ts)}, 'seed', 'seed', ${parsed.items.length}, ${parsed.items.length * parsed.months.length}, ${q(JSON.stringify(parsed.months))}, ${q(path.basename(file))});`);
fs.mkdirSync('db', { recursive: true });
fs.writeFileSync('db/seed.sql', out.join('\n'));
console.log(`layout: ${parsed.layout}`); console.log(`seed.sql written: ${parsed.items.length} items, months ${parsed.months[0]} → ${parsed.months.at(-1)}, asOf ${parsed.asOf}, with cost ${parsed.items.filter(i => i.cost).length}`);
