// ============================================================
//  local-server.mjs — รัน Demand Planning Dashboard บนเครื่องนี้เครื่องเดียว
//  (แทน Cloudflare Workers + D1 ตั้งแต่ 30 ก.ย. 2569 — บริษัทห้ามเอาข้อมูลออกนอก)
//
//  - ใช้โค้ด API เดิมทั้งก้อน (src/index.js · Hono) ไม่แก้สักบรรทัด
//  - env.DB = ตัวแปลง D1 → SQLite ไฟล์เดียว (node:sqlite ที่มากับ Node.js — ไม่ต้องลงอะไรเพิ่ม)
//  - env.ASSETS = เสิร์ฟไฟล์ใน public/ (SPA fallback เหมือน wrangler.toml เดิม)
//  - ฟังแค่ 127.0.0.1 (เครื่องนี้เท่านั้น) — ตั้ง DP_HOST=0.0.0.0 ถ้าวันหน้าจะให้คนในวง LAN เข้า
//  - ไม่มีการส่งข้อมูลไปที่ไหน (ไม่มี wrangler / telemetry)
// ============================================================
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');                        // โฟลเดอร์ dp
const PUBLIC = path.join(ROOT, 'public');
const DATA_DIR = path.resolve(process.env.DP_DATA_DIR || path.join(ROOT, 'data'));
const DB_FILE = path.join(DATA_DIR, 'dp.sqlite');
const PORT = +(process.env.DP_PORT || process.env.PORT || 8787);
const HOST = process.env.DP_HOST || '127.0.0.1';

// ---------------------------------------------------------------- D1 shim
// รองรับเฉพาะที่ src/index.js ใช้: prepare().bind().all()/first()/run() + batch()
const READER = /^\s*(SELECT|WITH|PRAGMA|VALUES|EXPLAIN)\b/i;
const toParam = v => v === undefined ? null
  : typeof v === 'boolean' ? (v ? 1 : 0)
  : v instanceof Date ? v.toISOString()
  : (v !== null && typeof v === 'object' && !(v instanceof Uint8Array)) ? JSON.stringify(v)
  : v;
const plain = r => (r == null ? r : { ...r });              // node:sqlite คืน object ไม่มี prototype

class D1Statement {
  constructor(d1, sql, params = []) { this.d1 = d1; this.sql = sql; this.params = params; }
  bind(...p) { return new D1Statement(this.d1, this.sql, p.map(toParam)); }
  _stmt() { return this.d1._prep(this.sql); }
  _meta(changes = 0, last = 0) {
    return { changes: Number(changes) || 0, last_row_id: Number(last) || 0, rows_read: 0, rows_written: Number(changes) || 0, duration: 0, changed_db: (Number(changes) || 0) > 0 };
  }
  _exec() {                                                  // ใช้ใน batch — SELECT/RETURNING ได้ results, ที่เหลือได้ meta.changes
    const st = this._stmt();
    if (READER.test(this.sql) || /\bRETURNING\b/i.test(this.sql)) {
      const results = st.all(...this.params).map(plain);
      return { success: true, results, meta: this._meta(this.d1._changes(), 0) };
    }
    const r = st.run(...this.params);
    return { success: true, results: [], meta: this._meta(r.changes, r.lastInsertRowid) };
  }
  async all() { return this.d1._wrap(() => this._exec()); }
  async run() { return this.d1._wrap(() => this._exec()); }
  async first(col) {
    return this.d1._wrap(() => {
      const row = plain(this._stmt().get(...this.params));
      if (row == null) return null;
      return col ? (row[col] ?? null) : row;
    });
  }
  async raw() { return this.d1._wrap(() => this._stmt().all(...this.params).map(r => Object.values(r))); }
}

class D1Database {
  constructor(file) {
    this.db = new DatabaseSync(file);
    this.db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;');
    this.cache = new Map();
  }
  _prep(sql) {
    let st = this.cache.get(sql);
    if (!st) {
      st = this.db.prepare(sql);
      if (this.cache.size > 400) this.cache.delete(this.cache.keys().next().value);
      this.cache.set(sql, st);
    }
    return st;
  }
  _changes() { return this.db.prepare('SELECT changes() AS n').get().n; }
  _wrap(fn) {
    try { return fn(); }
    catch (e) { const err = new Error('D1_ERROR: ' + (e && e.message || e)); err.cause = e; throw err; }
  }
  prepare(sql) { return new D1Statement(this, sql); }
  async batch(stmts) {
    return this._wrap(() => {
      this.db.exec('BEGIN');
      try { const out = stmts.map(s => s._exec()); this.db.exec('COMMIT'); return out; }
      catch (e) { try { this.db.exec('ROLLBACK'); } catch {} throw e; }
    });
  }
  async exec(sql) { return this._wrap(() => { this.db.exec(sql); return { count: 1, duration: 0 }; }); }
}

// ---------------------------------------------------------------- เตรียมฐานข้อมูลครั้งแรก
function initDatabase() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const fresh = !fs.existsSync(DB_FILE);
  const d1 = new D1Database(DB_FILE);
  if (fresh) {
    const backup = [process.env.DP_BACKUP, path.join(DATA_DIR, 'backup.sql'), path.join(ROOT, 'backup.sql')].find(f => f && fs.existsSync(f));
    if (backup) {
      console.log(`  ฐานข้อมูลใหม่ — นำเข้าจาก ${path.relative(ROOT, backup)} ...`);
      d1.db.exec('PRAGMA foreign_keys = OFF;');
      d1.db.exec('BEGIN');
      d1.db.exec(fs.readFileSync(backup, 'utf8').replace(/^PRAGMA defer_foreign_keys=TRUE;\s*/m, ''));
      d1.db.exec('COMMIT');
      d1.db.exec('PRAGMA foreign_keys = ON;');
    } else {
      console.log('  ฐานข้อมูลใหม่ (ว่าง) — ยังไม่มี backup.sql ให้นำเข้า');
    }
  }
  d1.db.exec(fs.readFileSync(path.join(ROOT, 'db', 'schema.sql'), 'utf8'));   // CREATE ... IF NOT EXISTS ทั้งไฟล์ ปลอดภัยกับข้อมูลเดิม
  if (!fresh) dailyBackup(d1);
  const n = d1.db.prepare('SELECT COUNT(*) AS n FROM items').get().n;
  console.log(`  ฐานข้อมูล: ${path.relative(ROOT, DB_FILE)} · items ${n} แถว`);
  return d1;
}

// สำรองฐานข้อมูลวันละครั้งตอนเปิด (ไม่มี Cloudflare สำรองให้แล้ว) → data/backups/dp-YYYY-MM-DD.sqlite · เก็บ 14 ไฟล์ล่าสุด
function dailyBackup(d1) {
  try {
    const dir = path.join(DATA_DIR, 'backups'); fs.mkdirSync(dir, { recursive: true });
    const f = path.join(dir, `dp-${new Date().toISOString().slice(0, 10)}.sqlite`);
    if (!fs.existsSync(f)) { d1.db.exec(`VACUUM INTO '${f.replace(/'/g, "''")}'`); console.log(`  สำรองฐานข้อมูลวันนี้แล้ว: ${path.relative(ROOT, f)}`); }
    const old = fs.readdirSync(dir).filter(n => /^dp-\d{4}-\d{2}-\d{2}\.sqlite$/.test(n)).sort().reverse().slice(14);
    for (const n of old) fs.unlinkSync(path.join(dir, n));
  } catch (e) { console.error('  [เตือน] สำรองฐานข้อมูลไม่สำเร็จ:', e.message); }
}

// ---------------------------------------------------------------- ค่า env (แทน secret ของ Cloudflare)
function loadEnv() {
  const env = {};
  for (const f of ['.dev.vars', path.join('data', 'local.env')]) {           // รูปแบบ KEY=VALUE บรรทัดละตัว
    const p = path.join(ROOT, f);
    if (!fs.existsSync(p)) continue;
    for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
  // SESSION_SECRET: สุ่มครั้งแรกแล้วเก็บไว้ใน data/ (login ไม่หลุดเมื่อรีสตาร์ท)
  if (!env.SESSION_SECRET) {
    const f = path.join(DATA_DIR, 'session.secret');
    if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(32).toString('hex'));
    env.SESSION_SECRET = fs.readFileSync(f, 'utf8').trim();
  }
  return env;
}

// ---------------------------------------------------------------- static assets (public/)
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};
const ASSETS = {
  async fetch(req) {
    const url = new URL(typeof req === 'string' ? req : req.url);
    let rel = decodeURIComponent(url.pathname).replace(/^\/+/, '');
    let file = path.normalize(path.join(PUBLIC, rel));
    if (!file.startsWith(PUBLIC)) return new Response('forbidden', { status: 403 });
    if (!rel || (fs.existsSync(file) && fs.statSync(file).isDirectory())) file = path.join(file, 'index.html');
    if (!fs.existsSync(file)) file = path.join(PUBLIC, 'index.html');          // single-page-application fallback
    const ext = path.extname(file).toLowerCase();
    return new Response(fs.readFileSync(file), {
      headers: { 'content-type': MIME[ext] || 'application/octet-stream', 'cache-control': ext === '.html' || file.endsWith('sw.js') ? 'no-cache' : 'public, max-age=0, must-revalidate' },
    });
  },
};

// ---------------------------------------------------------------- Node http ⇄ fetch Request/Response
async function main() {
  console.log('\n  Demand Planning Dashboard — local (เครื่องนี้เท่านั้น)');
  const DB = initDatabase();
  const env = { ...loadEnv(), DB, ASSETS };
  const worker = (await import(pathToFileURL(path.join(ROOT, 'src', 'index.js')).href)).default;
  const ctx = { waitUntil: p => Promise.resolve(p).catch(e => console.error('[waitUntil]', e)), passThroughOnException() {} };

  const server = http.createServer(async (req, res) => {
    try {
      const chunks = [];
      if (req.method !== 'GET' && req.method !== 'HEAD') for await (const c of req) chunks.push(c);
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) if (v != null) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
      headers.set('cf-connecting-ip', (req.socket.remoteAddress || '').replace(/^::ffff:/, ''));
      const request = new Request(`http://${req.headers.host || `localhost:${PORT}`}${req.url}`, {
        method: req.method, headers, body: chunks.length ? Buffer.concat(chunks) : undefined,
      });
      const response = await worker.fetch(request, env, ctx);
      const out = {};
      response.headers.forEach((v, k) => { if (k !== 'set-cookie') out[k] = v; });
      const cookies = response.headers.getSetCookie ? response.headers.getSetCookie() : [];
      if (cookies.length) out['set-cookie'] = cookies;
      const body = req.method === 'HEAD' ? null : Buffer.from(await response.arrayBuffer());
      res.writeHead(response.status, out);
      res.end(body);
    } catch (e) {
      console.error('[request]', req.method, req.url, e);
      if (!res.headersSent) res.writeHead(500, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: 'internal', message: String(e && e.message || e) }));
    }
  });

  server.on('error', e => {
    if (e.code === 'EADDRINUSE') console.error(`\n  [ERROR] พอร์ต ${PORT} ถูกใช้อยู่ — มีหน้าต่าง dashboard เปิดค้างอยู่แล้วหรือเปล่า?\n`);
    else console.error(e);
    process.exit(1);
  });
  server.listen(PORT, HOST, () => {
    console.log(`  เปิดใช้งานที่: http://localhost:${PORT}${HOST === '127.0.0.1' ? '   (เข้าได้จากเครื่องนี้เท่านั้น)' : `   (ฟังที่ ${HOST})`}`);
    console.log('  ปิดหน้าต่างนี้ = ปิด dashboard\n');
  });
  const close = () => { try { DB.db.close(); } catch {} process.exit(0); };
  process.on('SIGINT', close); process.on('SIGTERM', close);
}

main().catch(e => { console.error('\n  [ERROR] เปิด dashboard ไม่สำเร็จ:', e); process.exit(1); });
