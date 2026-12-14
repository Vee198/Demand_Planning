// scripts/export-d1.mjs — ย้ายข้อมูลจาก SQLite ในเครื่อง (data/dp.sqlite) ขึ้น Cloudflare D1 (1 ธ.ค. 2569)
// ใช้: node --disable-warning=ExperimentalWarning scripts/export-d1.mjs [--skip=activity_log,sessions] [--out=d1-export.sql]
// แล้ว: npx wrangler@latest d1 execute demand-planning --remote --file=d1-export.sql
// ปลอดภัยรันซ้ำได้: CREATE TABLE/INDEX IF NOT EXISTS + DELETE ตารางก่อน INSERT · อ่านฐานแบบ read-only (เปิด dashboard ค้างไว้ได้)
// แถวที่ยาวเกิน 90 KB (D1 จำกัด 100 KB ต่อ statement) จะถูกข้ามและแจ้งชื่อตาราง/คีย์ไว้
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => (process.argv.find(a => a.startsWith(`--${k}=`)) || '').slice(k.length + 3) || d;
const DB_FILE = arg('db', path.join(ROOT, 'data', 'dp.sqlite'));
const OUT = arg('out', path.join(ROOT, 'd1-export.sql'));
const SKIP = new Set(arg('skip', '').split(',').map(s => s.trim()).filter(Boolean));
const MAX_STMT = 90_000;

if (!fs.existsSync(DB_FILE)) { console.error('ไม่พบไฟล์ฐานข้อมูล: ' + DB_FILE); process.exit(1); }
const db = new DatabaseSync(DB_FILE, { readOnly: true });

const lit = v => {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number' || typeof v === 'bigint') return String(v);
  if (v instanceof Uint8Array) return `X'${Buffer.from(v).toString('hex')}'`;
  return `'${String(v).replace(/'/g, "''")}'`;
};
const q = n => `"${n.replace(/"/g, '""')}"`;

const objs = db.prepare(`SELECT type, name, tbl_name, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY rowid`).all();
const tables = objs.filter(o => o.type === 'table' && !SKIP.has(o.name));
const indexes = objs.filter(o => o.type === 'index' && !SKIP.has(o.tbl_name));

const out = fs.createWriteStream(OUT);
const w = s => out.write(s + '\n');
w('-- export จาก dp.sqlite · ' + new Date().toISOString());
w('PRAGMA defer_foreign_keys = on;');
let total = 0; const skipped = [];
for (const t of tables) {
  const ddl = t.sql.replace(/^CREATE TABLE\s+(IF NOT EXISTS\s+)?/i, 'CREATE TABLE IF NOT EXISTS ');
  w(ddl + ';');
  w(`DELETE FROM ${q(t.name)};`);
  const cols = db.prepare(`PRAGMA table_info(${q(t.name)})`).all().map(c => c.name);
  const head = `INSERT INTO ${q(t.name)} (${cols.map(q).join(',')}) VALUES `;
  let n = 0;
  for (const r of db.prepare(`SELECT * FROM ${q(t.name)}`).iterate()) {
    const stmt = head + '(' + cols.map(c => lit(r[c])).join(',') + ');';
    if (stmt.length > MAX_STMT) { skipped.push(`${t.name} (${(stmt.length / 1024) | 0} KB) ${lit(r[cols[0]]).slice(0, 40)}`); continue; }
    w(stmt); n++;
  }
  total += n;
  console.log(`${t.name.padEnd(28)} ${String(n).padStart(8)} แถว`);
}
for (const i of indexes) w(i.sql.replace(/^CREATE (UNIQUE )?INDEX\s+(IF NOT EXISTS\s+)?/i, (m, u) => `CREATE ${u || ''}INDEX IF NOT EXISTS `) + ';');
out.end(() => {
  const mb = (fs.statSync(OUT).size / 1048576).toFixed(1);
  console.log(`\nรวม ${total.toLocaleString()} แถว · ไฟล์ ${OUT} (${mb} MB)`);
  if (skipped.length) console.log(`⚠ ข้าม ${skipped.length} แถวที่ใหญ่เกิน 90 KB:\n  ` + skipped.slice(0, 20).join('\n  '));
  console.log('ต่อไป: npx wrangler@latest d1 execute demand-planning --remote --file=d1-export.sql');
});
