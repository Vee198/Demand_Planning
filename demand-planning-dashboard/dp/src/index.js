// ============================================================
//  Demand Planning Dashboard — Cloudflare Worker (Hono + D1)
// ============================================================
import { Hono } from 'hono';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import { findTeamByPin, SESSION_HOURS, TEAMS } from './pins.js';
import { DEFAULT_SETTINGS } from '../public/js/calc.js';
import { syncFromGraph } from './graph.js';

const app = new Hono();
const COOKIE = 'dp_session';
const nowISO = () => new Date().toISOString();

// ---------- session helpers (HMAC-signed cookie) ----------
async function hmac(secret, data) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/=+$/, '');
}
const secretOf = env => env.SESSION_SECRET || 'dev-secret-change-me';
async function makeSession(env, team) {
  const payload = btoa(unescape(encodeURIComponent(JSON.stringify({ team: team.team, role: team.role, color: team.color, exp: Date.now() + SESSION_HOURS * 3600e3 }))));
  return payload + '.' + await hmac(secretOf(env), payload);
}
async function readSession(env, raw) {
  if (!raw || !raw.includes('.')) return null;
  const [payload, sig] = raw.split('.');
  if (await hmac(secretOf(env), payload) !== sig) return null;
  try { const s = JSON.parse(decodeURIComponent(escape(atob(payload)))); return s.exp > Date.now() ? s : null; } catch { return null; }
}

async function log(env, c, team, action, target = '', detail = '') {
  try {
    await env.DB.prepare('INSERT INTO activity_log (ts, team, action, target, detail, ip, ua) VALUES (?,?,?,?,?,?,?)')
      .bind(nowISO(), team || '-', action, target, typeof detail === 'string' ? detail : JSON.stringify(detail),
            c?.req?.header('cf-connecting-ip') || '', (c?.req?.header('user-agent') || '').slice(0, 120)).run();
  } catch (e) { console.error('log failed', e); }
}

// ---------- ตัวจับ error กลาง (18 ก.ย. 2569) ----------
// ก่อนหน้านี้ถ้า D1 มีปัญหา Hono จะตอบแค่ "Internal Server Error" เปล่าๆ ไล่หาสาเหตุไม่ได้เลย
// (เคยเจอจริง: หน้าเว็บโชว์ 0 SKU ทั้งที่ข้อมูลอยู่ครบ เพราะทุก endpoint ที่แตะฐานข้อมูลตอบ 500 เงียบๆ)
// ต่อจากนี้ API จะตอบข้อความจริงกลับมาเสมอ — เป็นเครื่องมือภายในหลัง PIN ค่าที่หลุดออกไปคือชื่อตาราง/คอลัมน์เท่านั้น
app.onError((err, c) => {
  const msg = String(err?.message || err);
  console.error('API error', c.req.method, c.req.path, msg, err?.stack || '');
  if (!c.req.path.startsWith('/api/')) throw err;
  return c.json({ error: 'server_error', message: msg, path: c.req.path }, 500);
});

// GET /api/health?db=1 — ตรวจว่าฐานข้อมูลยังต่อได้ไหม และมีของกี่แถว (ใช้ตอนหน้าเว็บโชว์ 0 SKU)
// ไม่ต้อง login เพราะเป็นตัวแรกที่ต้องเช็คเวลาเข้าระบบไม่ได้ · ตอบแค่จำนวน ไม่มีข้อมูลจริงหลุดออกไป
async function dbHealth(env) {
  const out = { bound: !!env.DB };
  if (!env.DB) { out.error = 'ไม่มี binding ชื่อ DB — ตรวจ [[d1_databases]] ใน wrangler.toml แล้ว deploy ใหม่'; return out; }
  // นับทุกตารางที่ "โตได้" — ใช้ดูว่าอะไรกินโควตาอ่าน/เขียนของ D1 (ตารางที่ไม่มีจะได้ค่า null ไม่ error)
  for (const [k, sql] of [['items', 'SELECT COUNT(*) AS n FROM items'],
                          ['sku_lots', 'SELECT COUNT(*) AS n FROM sku_lots'],
                          ['activity_log', 'SELECT COUNT(*) AS n FROM activity_log'],
                          ['imports', 'SELECT COUNT(*) AS n FROM imports'],
                          ['vendor_docs', 'SELECT COUNT(*) AS n FROM vendor_docs'], ['po_prices', 'SELECT COUNT(*) AS n FROM po_prices'],
                          ['pr_queue', 'SELECT COUNT(*) AS n FROM pr_queue'],
                          ['settings', 'SELECT COUNT(*) AS n FROM settings'],
                          ['sku_settings', 'SELECT COUNT(*) AS n FROM sku_settings']]) {
    try { out[k] = (await env.DB.prepare(sql).first())?.n ?? null; }
    catch (e) { out[k] = null; out[k + '_error'] = String(e?.message || e); }
  }
  try {
    const t = (await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all()).results || [];
    out.tables = t.map(r => r.name);
  } catch (e) { out.tables_error = String(e?.message || e); }
  return out;
}

// ---------- middleware ----------
app.use('/api/*', async (c, next) => {
  const open = ['/api/login', '/api/health'];
  if (open.includes(c.req.path)) return next();
  // machine import via key (Office Script / Power Automate / Graph cron)
  if (c.req.path.startsWith('/api/import') && c.req.header('x-import-key') && c.env.IMPORT_KEY && c.req.header('x-import-key') === c.env.IMPORT_KEY) {
    c.set('session', { team: 'Sync Bot', role: 'planner', bot: true });
    return next();
  }
  const s = await readSession(c.env, getCookie(c, COOKIE));
  if (!s) return c.json({ error: 'unauthorized' }, 401);
  c.set('session', s);
  await next();
});
const requirePlanner = async (c, next) => {
  if (c.get('session')?.role !== 'planner') return c.json({ error: 'forbidden', message: 'ทีมนี้ดูได้อย่างเดียว' }, 403);
  await next();
};

// ---------- auth ----------
app.get('/api/health', async c => c.req.query('db') ? c.json({ ok: true, ts: nowISO(), db: await dbHealth(c.env) }) : c.json({ ok: true, ts: nowISO() }));
app.post('/api/login', async c => {
  const { pin } = await c.req.json().catch(() => ({}));
  const team = findTeamByPin(pin);
  if (!team) { await log(c.env, c, '-', 'LOGIN_FAIL', '', `pin=${String(pin || '').replace(/\d/g, '*')}`); return c.json({ error: 'PIN ไม่ถูกต้อง' }, 401); }
  setCookie(c, COOKIE, await makeSession(c.env, team), { httpOnly: true, sameSite: 'Lax', path: '/', secure: new URL(c.req.url).protocol === 'https:', maxAge: SESSION_HOURS * 3600 });
  await log(c.env, c, team.team, 'LOGIN');
  return c.json({ team: team.team, role: team.role, color: team.color });
});
app.post('/api/logout', async c => { await log(c.env, c, c.get('session')?.team, 'LOGOUT'); deleteCookie(c, COOKIE, { path: '/' }); return c.json({ ok: true }); });
app.get('/api/me', c => c.json(c.get('session')));

// ---------- settings ----------
async function getSettings(env) {
  const rows = (await env.DB.prepare('SELECT key, value FROM settings').all()).results || [];
  const out = {}; for (const r of rows) { try { out[r.key] = JSON.parse(r.value); } catch { out[r.key] = r.value; } }
  return out;
}
// 13 พ.ย. 2569 — ย้ายค่ากลางครั้งเดียว: ค่ากลางที่เคยบันทึกไว้มี includeBranch=true ทับค่าเริ่มต้นใหม่ → ตั้งเป็น false (นับเฉพาะคลังหลัก) + mainZeroRed=true
//   ทำครั้งเดียว (ธง mainOnlyV1) · หลังจากนั้นเจ้าของแก้เองที่หน้า ตั้งค่า ได้ปกติ · ค่าราย SKU ไม่แตะ
let _mainOnlyDone = false;
async function ensureMainOnly(env) {
  if (_mainOnlyDone) return;
  const s = await getSettings(env), g = s.global || {};
  if (!g.mainOnlyV1) {
    const next = { ...g, includeBranch: false, mainZeroRed: true, mainOnlyV1: true };
    await env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind('global', JSON.stringify(next)).run();
    try { await env.DB.prepare('INSERT INTO activity_log (ts, team, action, target, detail, ip, ua) VALUES (?,?,?,?,?,?,?)').bind(nowISO(), 'system', 'SETTINGS_MIGRATE', 'global', JSON.stringify({ includeBranch: [g.includeBranch ?? null, false], mainZeroRed: true }), '', '').run(); } catch { }
  }
  _mainOnlyDone = true;
}
app.get('/api/settings', async c => {
  await ensureMainOnly(c.env);
  const s = await getSettings(c.env);
  return c.json({ global: { ...DEFAULT_SETTINGS, ...(s.global || {}) }, months: s.months || [], monthsBy: { SLC: s.months || [], ...(s.monthsBy || {}) }, asOf: s.asOf || null, lastImport: s.lastImport || null, defaults: DEFAULT_SETTINGS });
});
app.put('/api/settings', requirePlanner, async c => {
  const body = await c.req.json();
  const cur = await getSettings(c.env);
  const next = { ...(cur.global || {}), ...body };
  await c.env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind('global', JSON.stringify(next)).run();
  await log(c.env, c, c.get('session').team, 'SETTINGS_UPDATE', 'global', body);
  return c.json({ global: { ...DEFAULT_SETTINGS, ...next } });
});

// ---------- SKU ใหม่: วันขายครั้งแรก + ยอดรวมตั้งแต่นั้น (จาก usage_daily) ----------
// asof = วันล่าสุดที่บอทส่งยอดสะสมเดือนนี้ (usage_mtd.asof) ไม่งั้นใช้วันนี้ · เก็บเฉพาะ SKU ที่ขายครั้งแรกอยู่ภายใน NEW_SKU_DAYS วัน · cache 5 นาที (ล้างตอนบอทส่งรายวัน)
const NEW_SKU_DAYS = 92;
let _newSku = null;
async function newSkuInfo(env) {
  if (_newSku && Date.now() - _newSku.t < 300000) return _newSku.v;
  let v = null;
  try {
    await ensureDailyTable(env);
    const addDays = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
    const today = thTodayISO();
    const asofBy = {};
    try { for (const r of ((await env.DB.prepare('SELECT company, MAX(asof) AS a FROM usage_mtd GROUP BY company').all()).results || [])) if (r.a) asofBy[r.company] = String(r.a).slice(0, 10); } catch { }
    const rows = (await env.DB.prepare('SELECT company, code, inv_id, MIN(d) AS fu, SUM(qty) AS tot FROM usage_daily WHERE qty > 0 GROUP BY company, code HAVING MIN(d) >= ?').bind(addDays(today, -(NEW_SKU_DAYS + 3))).all()).results || [];
    const byCo = {};
    for (const r of rows) {
      const asof = asofBy[r.company] || today;
      const days = Math.round((Date.parse(asof + 'T00:00:00Z') - Date.parse(r.fu + 'T00:00:00Z')) / 864e5) + 1;
      if (!(days >= 1 && days <= NEW_SKU_DAYS) || !(+r.tot > 0)) continue;
      const m = byCo[r.company] || (byCo[r.company] = new Map()), x = { fu: r.fu, tot: +r.tot, days };
      m.set(r.code, x); if (r.inv_id) m.set(r.inv_id, x);
    }
    v = { byCo };
  } catch { v = null; }
  _newSku = { t: Date.now(), v };
  return v;
}
// ---------- items ----------
app.get('/api/items', async c => {
  await ensureHotIndexes(c.env);
  await ensureForecastCols(c.env);          // คอลัมน์ fc_* / pack_* ต้องมีก่อน SELECT i.*
  await ensureMainOnly(c.env);
  const s = await getSettings(c.env);
  const activeOnly = c.req.query('all') !== '1';
  const sql = `SELECT i.*, k.settings_json, k.manual_status, k.note, k.updated_by AS k_updated_by, k.updated_at AS k_updated_at,
               (m.image IS NOT NULL) AS has_img, m.dims, gr.group_id AS grp
               FROM items i LEFT JOIN sku_settings k ON k.company = i.company AND k.whs = i.whs AND k.code = i.code
               LEFT JOIN sku_media m ON m.company = i.company AND m.whs = i.whs AND m.code = i.code
               LEFT JOIN sku_groups gr ON gr.company = i.company AND gr.code = i.code` + (activeOnly ? ` WHERE i.active != 'INACTIVE'` : '');
  const rows = (await c.env.DB.prepare(sql).all()).results || [];
  const items = rows.map(r => {
    let u = []; try { u = JSON.parse(r.usage_json || '[]'); } catch {}
    let st = {}; try { st = JSON.parse(r.settings_json || '{}'); } catch {}
    const { usage_json, settings_json, branch_json, brstock_json, ...rest } = r;   // branch_json ก้อนใหญ่ ดูผ่าน /api/branches แทน
    // brstock_json (5 ต.ค. 2569) = สต็อกรายสาขา → ดูผ่าน /api/brstock หรือ drawer · ส่งแค่ธงว่ามีข้อมูล
    return { ...rest, u, s: st, hasBr: !!branch_json, hasBrS: !!brstock_json };
  });
  // สรุป lot/วันหมดอายุต่อสินค้า (จาก sku_lots) — ส่งแบบย่อให้หน้าเว็บทำคอลัมน์ "หมดอายุ" · รายละเอียดรายล็อตดึงตอนเปิด drawer
  // key = code (SLC-MASTER-INV) หรือ product_code (= items.inv_id) — หน้าเว็บจับคู่ทั้ง 2 ทาง
  // สรุป lot: อ่านจากที่คำนวณเก็บไว้ตอน import (settings.lotsSummary = 1 แถว)
  // เดิมทำ GROUP BY ทั้งตาราง sku_lots สดทุก request → เปิดหน้าเว็บ 1 ครั้งอ่านหลักหมื่นแถว
  // ซึ่งเป็นตัวกินโควตาอ่านของ D1 อันดับ 2 รองจากดัชนีที่ขาด (ดูบันทึก 18 ก.ย. 2569 ใน CLAUDE.md)
  // ถ้ายังไม่มีค่าที่เก็บไว้ (DB เก่าที่ยังไม่เคย import lot หลังอัปเดตนี้) ค่อยถอยไปคำนวณสด 1 ครั้งแล้วเก็บไว้
  let lots = [];
  try {
    // ค่า "ใกล้หมดอายุ ≤90 วัน" ผูกกับวันที่ จึงคิดใหม่ถ้าสรุปเก่ากว่า 24 ชม. (ปกติบอทส่ง lot ทุกวันอยู่แล้ว)
    const fresh = s.lotsSummaryTs && (Date.now() - Date.parse(s.lotsSummaryTs) < 864e5);
    // 22 ต.ค. 2569: เพิ่ม shelf_days (อายุคงเหลือเฉลี่ยตอนรับเข้า = exp − in_date) ให้เพดานยา Class M → สรุปเก่าที่ยังไม่มีฟิลด์นี้ คิดใหม่ 1 ครั้ง
    if (Array.isArray(s.lotsSummary) && fresh && (!s.lotsSummary.length || 'shelf_days' in s.lotsSummary[0])) lots = s.lotsSummary;
    else { lots = await computeLotSummary(c.env); await saveLotSummary(c.env, lots); }
  } catch {}   // ไม่มีตาราง sku_lots ก็แค่ไม่มีข้อมูล lot — หน้าเว็บยังใช้ได้ปกติ
  // ของพ่วง (ใช้คู่กัน) — ตารางเล็ก (หลักสิบแถว) ส่งมาพร้อมกันเลย หน้าเว็บจะได้คิดความต้องการรวมได้ทุกหน้า
  // 30 ก.ย. 2569: ข้อมูลจาก Odoo เข้ามาล่าสุดเมื่อไร (หน้าเว็บขึ้นแถบเตือนถ้ายังเป็นแค่ backup) — ตาราง imports เล็ก อ่านถูก
  let odooLast = null;
  try { odooLast = (await c.env.DB.prepare("SELECT source, MAX(ts) AS ts FROM imports WHERE source LIKE 'odoo%'").first())?.ts || null; } catch {}
  // 📝 หมายเหตุล่าสุดต่อ SKU (ตารางเล็ก — คนพิมพ์เอง) → it.nt = {id, author, text, status, at, n}
  try {
    await ensureNotesTable(c.env);
    try {
      await migrateSheetRemarks(c.env, c);
      for (const it of items) { it.remark = null; it.update_note = null; }   // ย้ายเข้า sku_notes แล้ว (ฐานข้อมูลล้างแล้วเช่นกัน)
    } catch (e) { console.error('migrate remarks', e); }
    // หมายเหตุล่าสุด "ต่อ SKU" = id มากสุด แต่ไม่นับแถวที่ย้ายจากชีท (team = 'migrate') ถ้า SKU นั้นมีหมายเหตุที่คนใส่เองด้วย → ไม่ทับการยกเว้นที่ทีมเพิ่งตั้ง
    const nts = (await c.env.DB.prepare(`SELECT n.company, n.whs, n.code, n.id, n.author, n.text, n.status, n.created_at, n.until, g.cnt FROM sku_notes n
      JOIN (SELECT company, whs, code, COALESCE(MAX(CASE WHEN team IS NULL OR team != 'migrate' THEN id END), MAX(id)) AS mid, COUNT(*) AS cnt FROM sku_notes GROUP BY company, whs, code) g ON g.mid = n.id`).all()).results || [];
    if (nts.length) {
      const today = thTodayISO();
      const byK = new Map(nts.map(n => [`${n.company}|${n.whs}|${n.code}`, { id: n.id, author: n.author, text: n.text, status: n.status || '', at: n.created_at, until: n.until || null, n: n.cnt,
        expired: !!(n.until && n.until < today) }]));
      const revert = [];
      for (const it of items) {
        const nt = byK.get(`${it.company}|${it.whs}|${it.code}`); if (!nt) continue;
        it.nt = nt;
        // ⏰ การยกเว้นหมดอายุ → กลับไปใช้ status ตามระบบเอง (ล้าง manual_status จริงในฐานข้อมูล + log) — เฉพาะเมื่อ manual ยังเป็นค่าที่หมายเหตุตั้งไว้
        if (nt.expired && NOTE_OVR_ST.includes(nt.status) && it.manual_status === nt.status) { revert.push(it); it.manual_status = null; }
      }
      for (const it of revert) {
        await c.env.DB.prepare('UPDATE sku_settings SET manual_status = NULL WHERE company = ? AND whs = ? AND code = ? AND manual_status = ?').bind(it.company, it.whs, it.code, it.nt.status).run();
        await log(c.env, c, 'system', 'SKU_NOTE_EXPIRED', `${it.company}/${it.whs}/${it.code}`, { status: it.nt.status, until: it.nt.until, note_id: it.nt.id });
      }
    }
  } catch {}
  let companions = [];
  try { await ensureCompanionTable(c.env); companions = (await c.env.DB.prepare('SELECT company, code, comp_code, ratio, note, updated_by, updated_at FROM sku_companions ORDER BY company, code, comp_code').all()).results || []; } catch {}
  // 🔧 เครื่องที่ Running ต่อสาขา (6 ต.ค. 2569) — ตารางเล็ก (หลักร้อย) ส่งไปพร้อมกันเลย หน้าเว็บใช้คุมจำนวนหัว
  let assets = [];
  try { await ensureAssetsTable(c.env); assets = (await c.env.DB.prepare('SELECT company, code, name, profile, analytic, branch, start, ts FROM assets ORDER BY company, name, code').all()).results || []; } catch {}
  // 16 ต.ค.: SKU ที่ทีมตั้งเป็น INACTIVE แต่ยังมีของ/มีการเบิกใน Odoo — ปกติหน้า SKU ซ่อนทั้งหมด ค้นหารหัสแล้ว "ไม่พบ" ทั้งที่มีสต็อก → ส่งรายการย่อไปให้หน้าเว็บเตือน/ค้นเจอ
  let inactiveHint = [];
  if (activeOnly) try {
    const ih = (await c.env.DB.prepare(`SELECT company, code, name, soh_ekw, soh_branch, soh_tlh, soh_tlh_branch, soh_phm, soh_rho, usage_json FROM items WHERE active = 'INACTIVE' AND (COALESCE(soh_ekw,0)+COALESCE(soh_branch,0)+COALESCE(soh_tlh,0)+COALESCE(soh_tlh_branch,0)+COALESCE(soh_phm,0)+COALESCE(soh_rho,0)) > 0`).all()).results || [];
    inactiveHint = ih.map(r => { let u = []; try { u = JSON.parse(r.usage_json || '[]'); } catch {} return { company: r.company, code: r.code, name: r.name, stock: (+r.soh_ekw || 0) + (+r.soh_branch || 0) + (+r.soh_tlh || 0) + (+r.soh_tlh_branch || 0) + (+r.soh_phm || 0) + (+r.soh_rho || 0), use3: u.slice(-3).reduce((a, x) => a + (+x || 0), 0) }; });
  } catch {}
  // 6 พ.ย. 2569: SKU ใหม่ (ขายครั้งแรกไม่เกิน 92 วัน) → ใส่ new_fu / new_days / new_tot จากยอดรายวัน ให้ calc.js เฉลี่ยตามวันจริง
  try {
    const ns = await newSkuInfo(c.env);
    if (ns) for (const it of items) {
      const co = it.company || 'SLC', m = ns.byCo[co]; if (!m) continue;
      const x = m.get(it.code) || (it.inv_id && m.get(it.inv_id)); if (!x) continue;
      it.new_fu = x.fu; it.new_tot = x.tot; it.new_days = x.days;
    }
  } catch { }
  // 16 พ.ย. 2569: ของที่ "ถูกจอง" ในคลังหลัก (location ขึ้นต้น EKW) — soh_ekw จากบอทเป็น Available (หักจอง) แต่ของยังอยู่ในคลัง
  //   → it.res_main = Σ reserved ของ EKW* ให้ calc.js บวกกลับเข้าคลังหลัก (cfg.countReservedMain · ค่าเริ่มต้นเปิด)
  // 17 พ.ย. 2569: location ที่ลงท้ายด้วย RHO / SHO (เช่น EKW-CNI/RHO, EKW-CNI/SHO) ไม่นับเป็นคลังหลัก
  //   → ไม่นับจองของมัน และ it.exc_main = Σ Available ของ SHO (บอทตัด RHO ออกจาก soh_ekw เองแล้วเป็น soh_rho — ถ้า soh_rho ว่าง = บอทรุ่นเก่า ให้ตัด RHO ที่นี่ด้วย)
  try {
    const rr = (await c.env.DB.prepare(`SELECT company, code, product_code, location, qty, reserved FROM sku_lots
      WHERE UPPER(location) LIKE 'EKW%' AND (qty != 0 OR reserved > 0)`).all()).results || [];
    if (rr.length) {
      const m = new Map(), put = (k, f, v) => { if (!k) return; const o = m.get(k) || { res: 0, rho: 0, sho: 0 }; o[f] += v; m.set(k, o); };
      for (const x of rr) {
        const loc = String(x.location || '').toUpperCase(), q = +x.qty || 0, rs = +x.reserved || 0;
        const kind = /(^|[\/\- ])RHO([\/ ]|$)/.test(loc) ? 'rho' : /(^|[\/\- ])SHO([\/ ]|$)/.test(loc) ? 'sho' : 'res';
        const v = kind === 'res' ? rs : Math.max(0, q - rs);
        for (const k of [x.code && `c|${x.company}|${x.code}`, x.product_code && `i|${x.company}|${x.product_code}`]) put(k, kind, v);
      }
      for (const it of items) {
        const co = it.company || 'SLC', o = m.get(`c|${co}|${it.code}`) || (it.inv_id ? m.get(`i|${co}|${it.inv_id}`) : null); if (!o) continue;
        if (o.res > 0) it.res_main = Math.round(o.res * 100) / 100;
        // 20 พ.ย. 2569: บอทรุ่นใหม่ตัด RHO+SHO (ทุก location ลงท้าย RHO/SHO) ลง soh_rho ตั้งแต่ต้นทางแล้ว → soh_ekw ไม่มี SHO อยู่แล้ว ห้ามตัดซ้ำ
        //   รู้ได้จาก soh_rho > RHO ใน Lot + ครึ่งของ SHO ใน Lot (บอทเก่า soh_rho = RHO อย่างเดียว · soh_rho ว่าง = บอทเก่ามาก ตัด RHO ที่นี่ด้วย)
        const sr = it.soh_rho === null || it.soh_rho === undefined ? null : +it.soh_rho || 0;
        const botTookSho = sr !== null && o.sho > 0 && sr > o.rho + 0.5 * o.sho;
        const exc = (botTookSho ? 0 : o.sho) + (sr === null ? o.rho : 0);
        if (exc > 0) it.exc_main = Math.round(exc * 100) / 100;
      }
    }
  } catch { }
  // 14 ธ.ค. 2569: ยอดใช้รายวันรวม 30/60/90 วันล่าสุด (ถึงวันล่าสุดที่บอทส่งของบริษัทนั้น) → it.davg = {asof, cov, s30, s60, s90}
  //   cov = จำนวนวันที่ข้อมูลรายวันของบริษัทครอบคลุม (นับจากวันแรกที่มีข้อมูล) — calc.js ใช้แทน AVG รายเดือนเมื่อ cov ≥ N (cfg.avgDaily · avgDailyDays)
  //   SKU ที่ไม่มีแถวเลยในช่วงนั้น แต่บริษัทมีข้อมูลรายวัน = ใช้ 0 จริง
  try {
    await ensureDailyTable(c.env);
    const cov = (await c.env.DB.prepare("SELECT company, MIN(d) AS d0, MAX(d) AS d1, CAST(julianday(MAX(d)) - julianday(MIN(d)) + 1 AS INTEGER) AS n FROM usage_daily GROUP BY company").all()).results || [];
    for (const cv of cov) {
      if (!cv.d1) continue;
      const rows = (await c.env.DB.prepare(`SELECT code, MAX(inv_id) AS inv_id,
          SUM(CASE WHEN d > date(?1, '-30 day') THEN qty ELSE 0 END) AS s30,
          SUM(CASE WHEN d > date(?1, '-60 day') THEN qty ELSE 0 END) AS s60,
          SUM(qty) AS s90
        FROM usage_daily WHERE company = ?2 AND d > date(?1, '-90 day') AND d <= ?1 GROUP BY code`).bind(cv.d1, cv.company).all()).results || [];
      const m = new Map();
      for (const r of rows) { const v = { s30: +r.s30 || 0, s60: +r.s60 || 0, s90: +r.s90 || 0 }; m.set('c|' + r.code, v); if (r.inv_id && !m.has('i|' + r.inv_id)) m.set('i|' + r.inv_id, v); }
      for (const it of items) {
        if ((it.company || 'SLC') !== cv.company) continue;
        const v = m.get('c|' + it.code) || (it.inv_id ? m.get('i|' + it.inv_id) : null) || { s30: 0, s60: 0, s90: 0 };
        it.davg = { asof: cv.d1, cov: +cv.n || 0, ...v };
      }
    }
  } catch { }
  // 18 พ.ย. 2569: วันที่มียอดใช้ครั้งล่าสุด (usage_daily qty > 0) → it.last_use ('YYYY-MM-DD') · it.daily_asof = วันล่าสุดที่บอทส่งรายวันของบริษัทนั้น
  //   ใช้กับตัวกรอง "ไม่มียอดใช้มาแล้ว (วัน)" หน้าเสนอซื้อ · ไม่มีแถว = ไม่เคยมียอดในช่วงที่บอทเก็บ (24 เดือน)
  try {
    await ensureDailyTable(c.env);
    const lu = (await c.env.DB.prepare('SELECT company, code, inv_id, MAX(d) AS d FROM usage_daily WHERE qty > 0 GROUP BY company, code').all()).results || [];
    const mx = (await c.env.DB.prepare('SELECT company, MAX(d) AS d FROM usage_daily GROUP BY company').all()).results || [];
    if (mx.length) {
      const asofBy = Object.fromEntries(mx.map(r => [r.company, r.d])), m = new Map();
      for (const r of lu) { for (const k of [`c|${r.company}|${r.code}`, r.inv_id && `i|${r.company}|${r.inv_id}`]) if (k && (!m.has(k) || m.get(k) < r.d)) m.set(k, r.d); }
      for (const it of items) {
        const co = it.company || 'SLC'; if (!asofBy[co]) continue;
        it.daily_asof = asofBy[co];
        const a = m.get(`c|${co}|${it.code}`), b = it.inv_id ? m.get(`i|${co}|${it.inv_id}`) : null;
        it.last_use = (a && b ? (a > b ? a : b) : (a || b)) || null;
      }
    }
  } catch { }
  // PO ค้าง = เฉพาะที่ยืนยันด้วยเลข PO (ดู verifiedPoOut) — ค่าเดิมจากบอทเก็บไว้ที่ po_out_odoo
  try {
    const vp = await verifiedPoOut(c.env);
    for (const it of items) {
      const co = it.company || 'SLC';
      if (!vp.has[co]) continue;
      const m = vp.byCo[co];
      it.po_out_odoo = (+it.po_out_ekw || 0) + (+it.po_out_tlh || 0);
      it.po_out_ekw = Math.round(((m && (m.get('c|' + it.code) || (it.inv_id && m.get('i|' + it.inv_id)))) || 0) * 100) / 100;
      it.po_out_tlh = 0;
    }
  } catch { }
  return c.json({ assets, inactiveHint, asOf: s.asOf || null, months: s.months || [], monthsBy: { SLC: s.months || [], ...(s.monthsBy || {}) }, global: { ...DEFAULT_SETTINGS, ...(s.global || {}) }, items,
    lots, lotsMeta: s.lotsMeta || null, fcMeta: s.fcMeta || null, companions, lastImport: s.lastImport || null, odooLast });
});
// รายละเอียดรายล็อตของ SKU เดียว — จับคู่ด้วย code (SLC-MASTER-INV) หรือ product_code (= inv_id ส่งมาใน ?inv=)
app.get('/api/items/:company/:whs/:code/lots', async c => {
  const company = c.req.param('company'), code = c.req.param('code'), inv = c.req.query('inv') || '';
  try {
    const rows = (await c.env.DB.prepare(`SELECT code, product_code, product, lot, location, qty, reserved, exp, mfg, in_date, updated_at FROM sku_lots
      WHERE company = ? AND ((code != '' AND code = ?) OR (product_code != '' AND product_code = ?)) ORDER BY exp IS NULL, exp, location`).bind(company, code, inv).all()).results || [];
    return c.json(rows);
  } catch { return c.json([]); }
});
// PO ที่ยังค้างส่งของ SKU เดียว (20 ต.ค. 2569) — เจ้าของขอ "เลข PO + ของน่าจะเข้าวันไหน + delay กี่วัน จะได้ตามถูก"
//   เลข PO/จำนวน/ผู้ขาย มาจาก po_prices (รายบรรทัด) · วันนัดส่ง/จำนวนรับแล้ว มาจาก vendor_docs (ระดับใบ) จับคู่ด้วยเลข PO
//   ⚠ vendor_docs.state ใช้ไม่ได้ (PO ที่ยังไม่รับของก็ขึ้น 'done') → ตัดสินค้างด้วย qty_received < qty_ordered
//   ใบ 1 บรรทัด: ค้าง = จำนวนบรรทัด − รับแล้ว (แม่น) · ใบหลายบรรทัด: รับแล้วเป็นยอดรวมทุกบรรทัด จึงบอกแค่ว่า "ใบนี้ยังรับไม่ครบ" (ใช้เฉพาะใบที่สั่งภายใน 180 วัน)
//   history = 5 ใบล่าสุดของ SKU นี้ที่รับครบแล้ว + late_days → ไว้ดูว่าผู้ขายรายนี้มักส่งช้าเท่าไร
app.get('/api/items/:company/:whs/:code/open-pos', async c => {
  const company = c.req.param('company'), code = c.req.param('code'), inv = c.req.query('inv') || '';
  try {
    await ensurePriceTable(c.env); await ensureVendorTables(c.env); await ensureOpenPoTables(c.env);
    const hasBot = await c.env.DB.prepare('SELECT 1 AS x FROM open_po_meta WHERE company = ?').bind(company).first();
    if (hasBot) {
      const ol = (await c.env.DB.prepare(`SELECT po, partner, qty, qty_ordered, qty_received, order_date, eta FROM open_po_lines
        WHERE company = ? AND qty > 0 AND ((code != '' AND code = ?) OR (inv_id != '' AND inv_id = ?)) ORDER BY eta IS NULL, eta`).bind(company, code, inv).all()).results || [];
      const hist = (await c.env.DB.prepare(`SELECT p.po, p.partner, p.qty AS line_qty, v.date_planned, v.date_done, v.late_days, v.on_time
        FROM po_prices p JOIN vendor_docs v ON v.company = p.company AND v.kind = 'PO' AND v.doc_no = p.po
        WHERE p.company = ? AND ((p.code != '' AND p.code = ?) OR (p.inv_id != '' AND p.inv_id = ?)) AND v.date_done IS NOT NULL
        ORDER BY v.date_done DESC LIMIT 5`).bind(company, code, inv).all()).results || [];
      return c.json({ source: 'odoo-receipts', odooUrl: c.env.ODOO_URL || 'https://odoo.slc-group.com',
        open: ol.map(r => ({ po: r.po, partner: r.partner, date_order: r.order_date || null, date_planned: r.eta ? String(r.eta).slice(0, 10) : null,
          line_qty: r.qty_ordered, uom: null, price: null, doc_qty: r.qty_ordered, doc_received: r.qty_received, lines_n: 1, outstanding: r.qty, exact: true })),
        hist: hist.map(r => ({ po: r.po, partner: r.partner, date_planned: r.date_planned, date_done: r.date_done, late_days: r.late_days, on_time: r.on_time, qty: r.line_qty })) });
    }
    const rows = (await c.env.DB.prepare(`SELECT p.po, p.partner, p.d, p.qty AS line_qty, p.price_po, p.uom_po,
        v.state, v.date_order, v.date_planned, v.date_done, v.qty_ordered, v.qty_received, v.lines_n, v.late_days, v.on_time
      FROM po_prices p LEFT JOIN vendor_docs v ON v.company = p.company AND v.kind = 'PO' AND v.doc_no = p.po
      WHERE p.company = ? AND ((p.code != '' AND p.code = ?) OR (p.inv_id != '' AND p.inv_id = ?)) AND p.po IS NOT NULL AND p.po != ''
      ORDER BY p.d DESC LIMIT 60`).bind(company, code, inv).all()).results || [];
    const cutoff = new Date(Date.now() - 180 * 864e5).toISOString().slice(0, 10);
    const open = [], hist = [];
    for (const r of rows) {
      const ord = +r.qty_ordered || 0, rec = +r.qty_received || 0;
      const single = (+r.lines_n || 0) <= 1;
      const unreceived = r.qty_ordered != null && rec < ord && !r.date_done;
      if (unreceived && (single || (r.d || '') >= cutoff)) {
        open.push({ po: r.po, partner: r.partner, date_order: r.date_order || r.d, date_planned: r.date_planned || null,
          line_qty: r.line_qty, uom: r.uom_po || null, price: r.price_po, doc_qty: ord, doc_received: rec, lines_n: r.lines_n || 1,
          outstanding: single ? Math.max(0, (+r.line_qty || 0) - rec) : null, exact: single });
      } else if (r.date_done && hist.length < 5) {
        hist.push({ po: r.po, partner: r.partner, date_planned: r.date_planned, date_done: r.date_done, late_days: r.late_days, on_time: r.on_time, qty: r.line_qty });
      }
    }
    return c.json({ open, hist, odooUrl: c.env.ODOO_URL || 'https://odoo.slc-group.com' });
  } catch (e) { return c.json({ open: [], hist: [], error: String(e && e.message || e) }); }
});
// PO ค้างที่ "ยืนยันได้ด้วยเลข PO" (20 ต.ค. 2569) — เจ้าของ: "เลข 2000 ผิด เอาเฉพาะที่มีเลข PO มายืนยัน"
//   /api/items เอาผลนี้ไปแทน po_out_ekw (เก็บค่าจากบอทเดิมไว้ที่ it.po_out_odoo) → ทุกที่ที่ใช้ PO ค้าง (สถานะ/ROP/เสนอซื้อ/เหลือใช้) ใช้ยอดนี้
//   นับเฉพาะ PO ที่: มีเลขใบ (po_prices) + ยังรับไม่ครบ (vendor_docs) + ยังไม่ปิด + ไม่เลยกำหนดเกิน 90 วัน (ค้างเก่า = น่าจะปิดไปแล้ว ไม่นับ)
//   ใบหลายบรรทัด: ยอดรับแล้วเป็นรวมทั้งใบ → ประมาณ = จำนวนบรรทัด × (1 − รับแล้ว/สั่งทั้งใบ)
async function verifiedPoOut(env) {
  const out = { byCo: {}, has: {} };
  try {
    // ★ 20 ต.ค. 2569: ถ้าบอทส่ง "PO ค้างรับรายบรรทัด" (ใบรับยังไม่ Done — ตรรกะเดียวกับหน้าบอท) มาแล้ว ใช้ชุดนั้นเลย
    await ensureOpenPoTables(env);
    const metas = (await env.DB.prepare('SELECT company FROM open_po_meta').all()).results || [];
    if (metas.length) {
      const lines = (await env.DB.prepare('SELECT company, code, inv_id, SUM(qty) AS q FROM open_po_lines WHERE qty > 0 GROUP BY company, code, inv_id').all()).results || [];
      for (const { company } of metas) { out.has[company] = true; out.byCo[company] = new Map(); }
      for (const r of lines) {
        const m = out.byCo[r.company]; if (!m) continue;
        if (r.code) m.set('c|' + r.code, (m.get('c|' + r.code) || 0) + r.q);
        if (r.inv_id) m.set('i|' + r.inv_id, (m.get('i|' + r.inv_id) || 0) + r.q);
      }
    }
    await ensurePriceTable(env); await ensureVendorTables(env);
    const today = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
    const stale = new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10);
    const cutoff = new Date(Date.now() - 180 * 864e5).toISOString().slice(0, 10);
    const cos = (await env.DB.prepare("SELECT DISTINCT company FROM vendor_docs WHERE kind = 'PO'").all()).results || [];
    for (const { company } of cos) { if (!out.has[company]) out.has[company] = 'est'; }
    const rows = (await env.DB.prepare(`SELECT p.company, p.code, p.inv_id, SUM(p.qty) AS line_qty, v.qty_ordered, v.qty_received, v.lines_n, v.date_planned
      FROM po_prices p JOIN vendor_docs v ON v.company = p.company AND v.kind = 'PO' AND v.doc_no = p.po
      WHERE p.po != '' AND v.qty_ordered > 0 AND v.qty_received < v.qty_ordered AND v.date_done IS NULL
        AND (COALESCE(v.lines_n, 1) <= 1 OR p.d >= ?) AND (v.date_planned IS NULL OR v.date_planned >= ?)
      GROUP BY p.company, p.code, p.inv_id, p.po`).bind(cutoff, stale).all()).results || [];
    for (const r of rows) {
      if (out.has[r.company] !== 'est') continue;      // บริษัทที่มีข้อมูลจากบอทแล้ว ไม่ต้องประมาณ
      const single = (+r.lines_n || 1) <= 1;
      const q = single ? Math.max(0, (+r.line_qty || 0) - (+r.qty_received || 0)) : (+r.line_qty || 0) * (1 - (+r.qty_received || 0) / (+r.qty_ordered || 1));
      if (!(q > 0)) continue;
      const m = out.byCo[r.company] = out.byCo[r.company] || new Map();
      if (r.code) m.set('c|' + r.code, (m.get('c|' + r.code) || 0) + q);
      else if (r.inv_id) m.set('i|' + r.inv_id, (m.get('i|' + r.inv_id) || 0) + q);
    }
  } catch { }
  return out;
}
// PO ค้างทุก SKU ในครั้งเดียว — ใช้กับแท็บ "ตาม PO / เร่งส่ง" ในหน้าเสนอซื้อ (20 ต.ค. 2569) · เกณฑ์ค้างเดียวกับ /open-pos
// 19 พ.ย. 2569: แยกสาเหตุที่ติดต่อบอทไม่ได้ (เดิมขึ้นข้อความเดียว "เปิด RUN.bat" ทั้งที่บอทเปิดอยู่แต่ไม่ว่าง)
//   AbortError = บอทรับแล้วแต่ตอบไม่ทัน 90 วิ (กำลังถือ lock ทำงานอื่น — บอทรุ่นใหม่ตอบ 503 busy ใน ~10 วิแทน) · ECONNREFUSED = ไม่มีโปรแกรมฟังพอร์ตนั้น (บอทปิด/คนละพอร์ต)
function botErr(e, base) {
  const code = (e && e.cause && e.cause.code) || (e && e.code) || '';
  if (e && e.name === 'AbortError') return { busy: true, error: `บอทตอบช้าเกิน 90 วินาที — น่าจะกำลังซิงก์ข้อมูลขึ้น dp หรือทำงานอื่นอยู่ รอ 1–2 นาทีแล้วลองใหม่`, detail: 'timeout' };
  if (code === 'ECONNREFUSED') return { error: `บอท Auto_Approve_Odoo ไม่ได้เปิดอยู่ที่ ${base} — เปิด RUN.bat และ login Odoo ก่อน แล้วลองใหม่`, detail: code };
  return { error: `ติดต่อบอท Auto_Approve_Odoo ไม่ได้ (${base}) — ${code || (e && e.message) || e}`, detail: String(e && e.message || e) };
}
// 🔎 18 พ.ย. 2569 — ค้นหา PR/PO + Timeline (PR → อนุมัติ → PO → ยืนยัน → รับของ → บิล) แบบสดจาก Odoo
//   dp ไม่ต่อ Odoo เอง → ส่งต่อไปบอท Auto_Approve_Odoo ที่รันในเครื่องเดียวกัน (GET {DP_BOT_URL}/api/doc_trace · ค่าตั้งต้น http://127.0.0.1:8765)
//   บอทต้องเปิดอยู่ + login Odoo แล้ว · อ่านอย่างเดียว · ตอบ 502 พร้อมข้อความไทยเมื่อบอทไม่ตอบ
app.get('/api/doc-trace', async c => {
  const q = String(c.req.query('q') || '').trim(), pick = String(c.req.query('pick') || '');
  if (q.length < 3) return c.json({ error: 'พิมพ์เลข PR/PO อย่างน้อย 3 ตัวอักษร' }, 400);
  const base = String((c.env && c.env.DP_BOT_URL) || (globalThis.process && globalThis.process.env && globalThis.process.env.DP_BOT_URL) || 'http://127.0.0.1:8765').replace(/\/$/, '');
  const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 90000);
  try {
    const r = await fetch(`${base}/api/doc_trace?q=${encodeURIComponent(q)}${pick ? '&pick=' + encodeURIComponent(pick) : ''}`, { signal: ctl.signal });
    const j = await r.json().catch(() => ({ error: `บอทตอบไม่ใช่ JSON (HTTP ${r.status}) — บอทรุ่นเก่าที่ยังไม่มี /api/doc_trace? อัปเดตบอทแล้วเปิด RUN.bat ใหม่` }));
    return c.json(j, r.ok ? 200 : (r.status === 404 ? 502 : r.status));
  } catch (e) { return c.json(botErr(e, base), 502); } finally { clearTimeout(tm); }
});
// 📦 18 พ.ย. 2569 — ค้นชื่อ/รหัสสินค้า → PR / PO / ของเข้าล่าสุด (proxy ไปบอท /api/product_trace · เหมือน /api/doc-trace)
app.get('/api/prod-trace', async c => {
  const q = String(c.req.query('q') || '').trim(), pick = String(c.req.query('pick') || ''), days = String(c.req.query('days') || '365');
  if (q.length < 2 && !pick) return c.json({ error: 'พิมพ์ชื่อหรือรหัสสินค้าอย่างน้อย 2 ตัวอักษร' }, 400);
  const base = String((c.env && c.env.DP_BOT_URL) || (globalThis.process && globalThis.process.env && globalThis.process.env.DP_BOT_URL) || 'http://127.0.0.1:8765').replace(/\/$/, '');
  const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 90000);
  try {
    const r = await fetch(`${base}/api/product_trace?q=${encodeURIComponent(q)}&days=${encodeURIComponent(days)}${pick ? '&pick=' + encodeURIComponent(pick) : ''}`, { signal: ctl.signal });
    const j = await r.json().catch(() => ({ error: `บอทตอบไม่ใช่ JSON (HTTP ${r.status}) — บอทรุ่นเก่าที่ยังไม่มี /api/product_trace? อัปเดตบอทแล้วเปิด RUN.bat ใหม่` }));
    return c.json(j, r.ok ? 200 : (r.status === 404 ? 502 : r.status));
  } catch (e) { return c.json(botErr(e, base), 502); } finally { clearTimeout(tm); }
});
// 🔁 24 พ.ย. 2569 — ซื้อขายระหว่างบริษัทในเครือ: เปิด SO (ร่าง) ฝั่งผู้ขาย + PR (ส่งขออนุมัติ) ฝั่งผู้ซื้อ ผ่านบอท (POST /api/ic_order)
//   dry_run (ค่าเริ่มต้น) = ให้บอทคำนวณจากต้นทุนจริงใน Odoo + ตรวจว่าจับคู่สินค้าได้ทั้ง 2 บริษัท โดยไม่เขียนอะไร
//   เปิดจริง → เก็บผลลง ic_orders (ประวัติในหน้า 🔁) · ค่า markup/VAT มาจากตั้งค่ากลาง (icMarkup/icVat/icVatRate/icCostInclVat) ถ้าหน้าเว็บไม่ส่งมา
let _icReady = false;
async function ensureIcTable(env) {
  if (_icReady) return;
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS ic_orders (id INTEGER PRIMARY KEY AUTOINCREMENT, ts TEXT, team TEXT, seller TEXT, buyer TEXT,
    lines_json TEXT, total_ex REAL, total_vat REAL, so_name TEXT, pr_name TEXT, ok INTEGER, msg TEXT, result_json TEXT)`).run();
  _icReady = true;
}
app.post('/api/ic', requirePlanner, async c => {
  const body = await c.req.json().catch(() => ({}));
  const g = { ...DEFAULT_SETTINGS, ...((await getSettings(c.env)).global || {}) };
  const team = c.get('session')?.team || 'dp';
  const payload = {
    seller: body.seller, buyer: body.buyer, lines: Array.isArray(body.lines) ? body.lines.slice(0, 200) : [],
    markup: body.markup ?? g.icMarkup, vat_rate: body.vat_rate ?? g.icVatRate, vat: body.vat || g.icVat,
    cost_incl_vat: body.cost_incl_vat ?? g.icCostInclVat, note: String(body.note || '').slice(0, 500), target_date: body.target_date || null,
    user: team, dry_run: body.dry_run !== false, submit: body.submit !== false,
  };
  if (!payload.seller || !payload.buyer || payload.seller === payload.buyer) return c.json({ ok: false, error: 'เลือกบริษัทผู้ขายและผู้ซื้อให้ต่างกัน' }, 400);
  if (!payload.lines.length) return c.json({ ok: false, error: 'ยังไม่มีรายการสินค้า' }, 400);
  const base = String((c.env && c.env.DP_BOT_URL) || (globalThis.process && globalThis.process.env && globalThis.process.env.DP_BOT_URL) || 'http://127.0.0.1:8765').replace(/\/$/, '');
  const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 180000);
  let j, status = 200;
  try {
    const r = await fetch(`${base}/api/ic_order`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload), signal: ctl.signal });
    j = await r.json().catch(() => ({ ok: false, error: `บอทตอบไม่ใช่ JSON (HTTP ${r.status}) — บอทรุ่นเก่าที่ยังไม่มี /api/ic_order? อัปเดตบอทแล้วเปิด RUN.bat ใหม่` }));
    status = r.ok ? 200 : (r.status === 404 ? 502 : r.status);
  } catch (e) { j = botErr(e, base); status = 502; } finally { clearTimeout(tm); }
  if (!payload.dry_run && (j.so_name || j.pr_name || status === 200)) {
    try {
      await ensureIcTable(c.env);
      await c.env.DB.prepare('INSERT INTO ic_orders (ts, team, seller, buyer, lines_json, total_ex, total_vat, so_name, pr_name, ok, msg, result_json) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
        .bind(nowISO(), team, payload.seller, payload.buyer, JSON.stringify(j.lines || payload.lines), +j.total_ex || 0, +j.total_vat || 0, j.so_name || null, j.pr_name || null, j.ok ? 1 : 0,
          String(j.error || (j.warn || []).join(' · ') || '').slice(0, 1000), JSON.stringify(j).slice(0, 20000)).run();
    } catch { }
    await log(c.env, c, team, 'IC_ORDER', `${payload.seller}→${payload.buyer}`, { so: j.so_name, pr: j.pr_name, ok: j.ok, lines: payload.lines.length });
  }
  return c.json(j, status);
});
app.get('/api/ic/log', async c => {
  await ensureIcTable(c.env);
  const rows = (await c.env.DB.prepare('SELECT id, ts, team, seller, buyer, lines_json, total_ex, total_vat, so_name, pr_name, ok, msg FROM ic_orders ORDER BY id DESC LIMIT 200').all()).results || [];
  return c.json({ rows });
});
app.get('/api/open-pos', async c => {
  const company = c.req.query('company') || 'SLC';
  try {
    await ensurePriceTable(c.env); await ensureVendorTables(c.env); await ensureOpenPoTables(c.env);
    const hasBot = await c.env.DB.prepare('SELECT 1 AS x FROM open_po_meta WHERE company = ?').bind(company).first();
    if (hasBot) {
      const ol = (await c.env.DB.prepare(`SELECT code, inv_id, po, partner, qty, qty_ordered, qty_received, order_date, eta FROM open_po_lines
        WHERE company = ? AND qty > 0 ORDER BY eta IS NULL, eta`).bind(company).all()).results || [];
      return c.json(ol.map(r => ({ code: r.code, inv_id: r.inv_id, po: r.po, partner: r.partner, date_order: r.order_date || null,
        date_planned: r.eta ? String(r.eta).slice(0, 10) : null, line_qty: r.qty_ordered, doc_received: r.qty_received, lines_n: 1, outstanding: r.qty })));
    }
    const cutoff = new Date(Date.now() - 180 * 864e5).toISOString().slice(0, 10);
    const rows = (await c.env.DB.prepare(`SELECT p.code, p.inv_id, p.po, p.partner, p.d, SUM(p.qty) AS line_qty,
        v.date_order, v.date_planned, v.qty_ordered, v.qty_received, v.lines_n
      FROM po_prices p JOIN vendor_docs v ON v.company = p.company AND v.kind = 'PO' AND v.doc_no = p.po
      WHERE p.company = ? AND p.po != '' AND v.qty_ordered IS NOT NULL AND v.qty_received < v.qty_ordered AND v.date_done IS NULL
        AND (COALESCE(v.lines_n, 1) <= 1 OR p.d >= ?)
      GROUP BY p.code, p.inv_id, p.po ORDER BY v.date_planned`).bind(company, cutoff).all()).results || [];
    return c.json(rows.map(r => ({ code: r.code, inv_id: r.inv_id, po: r.po, partner: r.partner, date_order: r.date_order || r.d,
      date_planned: r.date_planned || null, line_qty: r.line_qty, doc_received: r.qty_received, lines_n: r.lines_n || 1,
      outstanding: (+r.lines_n || 1) <= 1 ? Math.max(0, (+r.line_qty || 0) - (+r.qty_received || 0)) : null })));
  } catch (e) { return c.json([]); }
});
// ============================================================
//  🎪 งานพิเศษ / Event — งานประชุมวิชาการ, live demo, workshop (22 ก.ย. 2569)
// ============================================================
// เจ้าของ: "มี Special Event เช่นงานประชุมวิชาการของหมอ เราต้องเสียค่า INV บางส่วนและจะไปเรียกเก็บเงิน
//           ต้องเช็คว่าของที่จะเอาไปใช้พอไหม เพิ่มอีก tab นึง"
// ต่างจากโปรพิเศษ (คูปอง × %redeem): งานพิเศษรู้รายการของแน่นอนต่อ "หัตถการ/ผู้เข้ารับ (subject)" และรู้วันงาน
// ทุกบรรทัดมี charge = ใครรับต้นทุน: 'us' (SLC ออกเอง) | 'bill' (เรียกเก็บผู้จัด/แพทย์/subject) → หน้าเว็บสรุปเป็นเงิน 2 ก้อน
// ตารางเล็กมาก (หลักสิบ–ร้อยแถว) สร้างเองแบบ ensurePromoTables · ไม่แตะ items เลย
let _evReady = false;
async function ensureEventTables(env) {
  if (_evReady) return;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company TEXT NOT NULL, name TEXT NOT NULL, kind TEXT, venue TEXT, date_start TEXT, date_end TEXT,
      status TEXT NOT NULL DEFAULT 'planned', organizer TEXT, note TEXT,
      created_by TEXT, created_at TEXT, updated_by TEXT, updated_at TEXT)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS event_lines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL, subject TEXT, procedure TEXT, company TEXT NOT NULL, code TEXT NOT NULL,
      qty REAL NOT NULL DEFAULT 0, done REAL, charge TEXT NOT NULL DEFAULT 'us', note TEXT, sort_no INTEGER)`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_evline_ev ON event_lines(event_id)'),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_ev_co ON events(company, status)'),
  ]);
  _evReady = true;
}
const evCharge = v => (v === 'bill' ? 'bill' : 'us');
app.get('/api/events', async c => {
  await ensureEventTables(c.env);
  const events = (await c.env.DB.prepare('SELECT * FROM events ORDER BY COALESCE(date_start, created_at) DESC, id DESC LIMIT 200').all()).results || [];
  let lines = [];
  if (events.length) {
    const ids = events.map(e => e.id);
    lines = (await c.env.DB.prepare(`SELECT * FROM event_lines WHERE event_id IN (${ids.map(() => '?').join(',')}) ORDER BY event_id, COALESCE(sort_no, id)`).bind(...ids).all()).results || [];
  }
  const st = await getSettings(c.env);
  return c.json({ events, lines, seeded: !!st.eventSeeded, today: thDay() });
});
// POST /api/events/event — สร้าง/แก้งาน · body {id?, company, name, kind, venue, date_start, date_end, status, organizer, note, lines?:[...]}
app.post('/api/events/event', requirePlanner, async c => {
  await ensureEventTables(c.env);
  const b = await c.req.json().catch(() => ({}));
  const team = c.get('session').team, ts = nowISO();
  const vals = [pmTxt(b.company || 'SLC', 40), pmTxt(b.name, 200) || '(ไม่มีชื่อ)', pmTxt(b.kind, 40), pmTxt(b.venue, 200),
    pmDate(b.date_start), pmDate(b.date_end), pmTxt(b.status, 20) || 'planned', pmTxt(b.organizer, 200), pmTxt(b.note, 800)];
  if (b.id) {
    await c.env.DB.prepare(`UPDATE events SET company=?, name=?, kind=?, venue=?, date_start=?, date_end=?, status=?, organizer=?, note=?, updated_by=?, updated_at=? WHERE id=?`)
      .bind(...vals, team, ts, +b.id).run();
    await log(c.env, c, team, 'EVENT_EDIT', String(b.id), { name: b.name, status: b.status });
    return c.json({ ok: true, id: +b.id });
  }
  const r = await c.env.DB.prepare(`INSERT INTO events (company, name, kind, venue, date_start, date_end, status, organizer, note, created_by, created_at, updated_by, updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(...vals, team, ts, team, ts).run();
  const id = r.meta?.last_row_id;
  const rows = Array.isArray(b.lines) ? b.lines.slice(0, 500) : [];
  if (rows.length && id) await insertEventLines(c.env, id, b.company || 'SLC', rows);
  await log(c.env, c, team, 'EVENT_ADD', String(id || ''), { name: b.name, company: b.company, lines: rows.length });
  return c.json({ ok: true, id, lines: rows.length });
});
async function insertEventLines(env, eventId, company, rows) {
  const st = env.DB.prepare('INSERT INTO event_lines (event_id, subject, procedure, company, code, qty, done, charge, note, sort_no) VALUES (?,?,?,?,?,?,?,?,?,?)');
  const batch = rows.map((r, i) => st.bind(eventId, pmTxt(r.subject, 120), pmTxt(r.procedure, 300), pmTxt(r.company || company, 40), pmTxt(r.code, 60) || '',
    pmClamp(r.qty, 0, 1e7, 0), pmNum(r.done), evCharge(r.charge), pmTxt(r.note, 300), pmNum(r.sort_no) ?? i + 1)).filter((_, i) => rows[i].code);
  for (let i = 0; i < batch.length; i += 60) await env.DB.batch(batch.slice(i, i + 60));
  return batch.length;
}
// POST /api/events/line — เพิ่ม/แก้บรรทัด · body {id?, event_id, subject, procedure, company, code, qty, done, charge, note} หรือ {event_id, lines:[...]} เพิ่มหลายบรรทัด
app.post('/api/events/line', requirePlanner, async c => {
  await ensureEventTables(c.env);
  const b = await c.req.json().catch(() => ({}));
  const team = c.get('session').team;
  if (b.id) {
    await c.env.DB.prepare('UPDATE event_lines SET subject=?, procedure=?, code=?, qty=?, done=?, charge=?, note=? WHERE id=?')
      .bind(pmTxt(b.subject, 120), pmTxt(b.procedure, 300), pmTxt(b.code, 60) || '', pmClamp(b.qty, 0, 1e7, 0), pmNum(b.done), evCharge(b.charge), pmTxt(b.note, 300), +b.id).run();
    await log(c.env, c, team, 'EVENT_LINE_EDIT', String(b.id), { code: b.code, qty: b.qty, done: b.done, charge: b.charge });
    return c.json({ ok: true, id: +b.id });
  }
  if (!b.event_id) return c.json({ error: 'ไม่ได้ระบุงาน' }, 400);
  const ev = await c.env.DB.prepare('SELECT company FROM events WHERE id = ?').bind(+b.event_id).first();
  if (!ev) return c.json({ error: 'ไม่พบงานนี้' }, 404);
  const rows = Array.isArray(b.lines) ? b.lines : [b];
  const n = await insertEventLines(c.env, +b.event_id, ev.company, rows);
  await log(c.env, c, team, 'EVENT_LINE_ADD', String(b.event_id), { n });
  return c.json({ ok: true, n });
});
app.post('/api/events/delete', requirePlanner, async c => {
  await ensureEventTables(c.env);
  const { kind, id } = await c.req.json().catch(() => ({}));
  const n = +id; if (!Number.isFinite(n)) return c.json({ error: 'ไม่ได้ระบุรายการ' }, 400);
  const team = c.get('session').team;
  if (kind === 'line') await c.env.DB.prepare('DELETE FROM event_lines WHERE id = ?').bind(n).run();
  else if (kind === 'event') await c.env.DB.batch([c.env.DB.prepare('DELETE FROM event_lines WHERE event_id = ?').bind(n), c.env.DB.prepare('DELETE FROM events WHERE id = ?').bind(n)]);
  else return c.json({ error: 'ไม่รู้จักชนิดที่จะลบ' }, 400);
  await log(c.env, c, team, 'EVENT_DELETE', String(n), { kind });
  return c.json({ ok: true });
});
// POST /api/events/seed — งานตัวอย่างครั้งเดียว (ธง settings.eventSeeded + ต้องยังไม่มีงานเลย) แบบเดียวกับ /api/promo/seed
app.post('/api/events/seed', requirePlanner, async c => {
  await ensureEventTables(c.env);
  const st = await getSettings(c.env);
  if (st.eventSeeded) return c.json({ ok: true, created: false, why: 'เคยใส่ตัวอย่างไปแล้ว' });
  const n = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM events').first();
  if ((n?.n || 0) > 0) {
    await c.env.DB.prepare(`INSERT INTO settings (key, value) VALUES ('eventSeeded', '1') ON CONFLICT(key) DO UPDATE SET value = excluded.value`).run();
    return c.json({ ok: true, created: false, why: 'มีงานอยู่แล้ว' });
  }
  const b = await c.req.json().catch(() => ({}));
  const rows = Array.isArray(b.lines) ? b.lines.slice(0, 500) : [];
  if (!rows.length) return c.json({ error: 'ไม่มีบรรทัดในข้อมูลตัวอย่าง' }, 400);
  const team = c.get('session').team, ts = nowISO();
  const r = await c.env.DB.prepare(`INSERT INTO events (company, name, kind, venue, date_start, date_end, status, organizer, note, created_by, created_at, updated_by, updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(pmTxt(b.company || 'SLC', 40), pmTxt(b.name, 200) || '(ไม่มีชื่อ)', pmTxt(b.kind, 40), pmTxt(b.venue, 200),
    pmDate(b.date_start), pmDate(b.date_end), 'planned', pmTxt(b.organizer, 200), pmTxt(b.note, 800), team, ts, team, ts).run();
  const id = r.meta?.last_row_id;
  const k = await insertEventLines(c.env, id, b.company || 'SLC', rows);
  await c.env.DB.prepare(`INSERT INTO settings (key, value) VALUES ('eventSeeded', '1') ON CONFLICT(key) DO UPDATE SET value = excluded.value`).run();
  await log(c.env, c, team, 'EVENT_SEED', String(id), { name: b.name, lines: k });
  return c.json({ ok: true, created: true, id, lines: k });
});

// ============================================================
//  🔗 ของพ่วง — ของที่ต้องใช้คู่กันเสมอ (21 ก.ย. 2569)
// ============================================================
// เจ้าของ: "เคสขายปากกาอย่าง Wegovy หรือ Mounjaro มันต้องมีเข็ม Needle ด้วย เพิ่ม feature ที่เอาของพวกนี้ไปรวมด้วย"
// ตรวจข้อมูลจริง (backup 6 ก.ย.): BOM_COGS ไม่มีเข็มอยู่ในสูตรของ Wegovy/Mounjaro เลย · ฝั่ง SLC "Insulin Pen Needle 32G"
// เริ่มมีการเบิก 0 → ~1,700/เดือน เดือนเดียวกับที่ Mounjaro (Shot) เริ่มขาย · ฝั่ง Lumie Wegovy ออก 823 shot แต่เข็มออกแค่ 13+297
// → ความสัมพันธ์นี้ไม่มีที่ไหนเก็บไว้ ต้องให้คนผูกเอง (ratio = ของพ่วงกี่หน่วย ต่อ 1 หน่วยของตัวหลัก ตามหน่วยที่ระบบนับ)
// ใช้ 3 ที่: การ์ดในหน้า SKU (เทียบการใช้จริงของเข็มกับที่ควรจะเป็น) · หน้าโปรพิเศษ (คูปองปากกา → เข็มอัตโนมัติ) · หน้าเสนอซื้อ (สั่งปากกาแล้วเข็มพอไหม)
let _compReady = false;
async function ensureCompanionTable(env) {
  if (_compReady) return;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS sku_companions (
      company TEXT NOT NULL, code TEXT NOT NULL, comp_code TEXT NOT NULL,
      ratio REAL NOT NULL DEFAULT 1, note TEXT, updated_by TEXT, updated_at TEXT,
      PRIMARY KEY (company, code, comp_code))`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_comp_rev ON sku_companions(company, comp_code)'),
  ]);
  _compReady = true;
}

// 📝 หมายเหตุทีมราย SKU (2 ต.ค. 2569) — เจ้าของ: "ใส่หมายเหตุแล้วกด save ให้ status เปลี่ยน เช่น วิกฤต แต่ผู้บริหารไม่ให้สั่ง → ปกติ
// ระบุวันที่ + ชื่อผู้ใส่ (เลือกจาก list)" · เก็บเป็นประวัติ (ไม่ทับกัน) · ตัวล่าสุดที่มี status OK/HOLD + manual_status ตรงกัน = หน้าเว็บปรับสีเป็นปกติ
// ไม่มี migration — สร้างตารางเองตอนเรียกครั้งแรก (แบบ ensureCompanionTable)
let _notesReady = false;
async function ensureNotesTable(env) {
  if (_notesReady) return;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS sku_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT, company TEXT NOT NULL, whs TEXT NOT NULL, code TEXT NOT NULL,
      author TEXT NOT NULL, text TEXT NOT NULL, status TEXT, team TEXT, created_at TEXT NOT NULL, until TEXT)`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_notes_sku ON sku_notes(company, whs, code)'),
  ]);
  // 3 ต.ค. 2569: วันหมดอายุของการยกเว้น — ตารางที่สร้างเมื่อ 2 ต.ค. ยังไม่มีคอลัมน์นี้ → เพิ่มเอง (ซ้ำ = กลืน error)
  try { await env.DB.prepare('ALTER TABLE sku_notes ADD COLUMN until TEXT').run(); } catch {}
  _notesReady = true;
}
// วันนี้ตามเวลาไทย (UTC+7) — การยกเว้น "ใช้ถึง" วันไหน นับรวมวันนั้นทั้งวันตามเวลาไทย
const thTodayISO = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const NOTE_OVR_ST = ['OK', 'HOLD'];
const NOTE_MIGRATE_AUTHOR = 'ชีทเดิม';   // ผู้ใส่ของหมายเหตุที่ย้ายมาจากช่อง Remark/UPDATE ของชีท Master (ไม่รู้ว่าใครเขียน)
// "22-6-26 OPS แจ้งว่า…" → 2026-06-22 · รับ d-m-yy, d/m/yyyy, ปี พ.ศ. (69 / 2569) · วันที่ไม่จริงหรืออยู่ในอนาคต = null
function noteDateFromText(t) {
  const m = String(t || '').trim().match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b/);
  if (!m) return null;
  let d = +m[1], mo = +m[2], y = +m[3];
  if (y < 100) y = y >= 60 ? 2500 + y - 543 : 2000 + y;      // 26 = ค.ศ. 2026 · 69 = พ.ศ. 2569
  else if (y > 2400) y -= 543;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  if (dt.getTime() > Date.now() + 864e5 || y < 2015) return null;
  return dt.toISOString().replace('T00:00:00.000Z', 'T05:00:00.000Z');   // เที่ยงวันเวลาไทย กันวันเลื่อน
}
// 📥 ย้ายข้อความจากช่อง "หมายเหตุ" (remark) + "หมายเหตุการอัปเดต" (update_note) ของชีทเข้ารายการหมายเหตุทีม (3 ต.ค. 2569 เจ้าของสั่ง)
// รันทุกครั้งที่โหลด /api/items (ตารางเล็ก · SQLite ในเครื่อง) → ไฟล์ Master ที่นำเข้าทีหลังก็ถูกย้ายให้เองด้วย
// ข้อความเดียวกันที่มีอยู่แล้วใน SKU นั้นไม่ใส่ซ้ำ · ย้ายแล้วล้างสองช่องนั้นใน items · log จำนวน + ค่าเดิมไว้ใน NOTES_MIGRATE
async function migrateSheetRemarks(env, c) {
  const rows = (await env.DB.prepare(`SELECT company, whs, code, remark, update_note FROM items
    WHERE (remark IS NOT NULL AND TRIM(remark) != '') OR (update_note IS NOT NULL AND TRIM(update_note) != '')`).all()).results || [];
  if (!rows.length) return 0;
  let added = 0; const ts = nowISO(); const moved = [];
  for (const r of rows) {
    const texts = [];
    if (r.remark && String(r.remark).trim()) texts.push(String(r.remark).trim());
    if (r.update_note && String(r.update_note).trim()) texts.push(`[หมายเหตุการอัปเดต] ${String(r.update_note).trim()}`);
    const have = new Set(((await env.DB.prepare('SELECT text FROM sku_notes WHERE company = ? AND whs = ? AND code = ?').bind(r.company, r.whs, r.code).all()).results || []).map(x => x.text));
    const stmts = [];
    for (const t of texts.map(x => x.slice(0, 1000))) {
      if (have.has(t)) continue;
      stmts.push(env.DB.prepare('INSERT INTO sku_notes (company, whs, code, author, text, status, team, created_at) VALUES (?,?,?,?,?,?,?,?)')
        .bind(r.company, r.whs, r.code, NOTE_MIGRATE_AUTHOR, t, '', 'migrate', noteDateFromText(t.replace(/^\[หมายเหตุการอัปเดต\] /, '')) || ts));
      added++;
    }
    stmts.push(env.DB.prepare('UPDATE items SET remark = NULL, update_note = NULL WHERE company = ? AND whs = ? AND code = ?').bind(r.company, r.whs, r.code));
    await env.DB.batch(stmts);
    if (moved.length < 300) moved.push({ k: `${r.company}/${r.whs}/${r.code}`, remark: r.remark || null, update_note: r.update_note || null });
  }
  await log(env, c, 'system', 'NOTES_MIGRATE', 'sku_notes', { skus: rows.length, added, sample: moved });
  return added;
}
const NOTE_STATUS = ['', 'OK', 'HOLD', 'PLAN', 'WAIT_PO', 'PO_LATE', 'OVER', 'DEAD', 'AUTO'];   // AUTO = กลับไปใช้ status ตามระบบ (ล้าง manual_status)
// POST /api/companions — ผูก/แก้ · body: {company, code, comp_code, ratio, note}
app.post('/api/companions', requirePlanner, async c => {
  await ensureCompanionTable(c.env);
  const b = await c.req.json().catch(() => ({}));
  const company = String(b.company || 'SLC'), code = String(b.code || '').trim(), comp = String(b.comp_code || '').trim();
  const ratio = +b.ratio;
  if (!code || !comp) return c.json({ error: 'ต้องระบุทั้งสินค้าหลักและของพ่วง' }, 400);
  if (code === comp) return c.json({ error: 'ของพ่วงต้องเป็นคนละตัวกับสินค้าหลัก' }, 400);
  if (!(ratio > 0)) return c.json({ error: 'อัตราส่วนต้องมากกว่า 0' }, 400);
  // ของพ่วงต้องมีอยู่จริงในบริษัทเดียวกัน (รหัสซ้ำข้ามบริษัทได้ — ห้ามผูกข้ามบริษัท)
  const ok = await c.env.DB.prepare('SELECT 1 FROM items WHERE company = ? AND code = ? LIMIT 1').bind(company, comp).first();
  if (!ok) return c.json({ error: `ไม่พบรหัส ${comp} ในบริษัท ${company}` }, 400);
  const team = c.get('session').team, ts = nowISO();
  await c.env.DB.prepare(`INSERT INTO sku_companions (company, code, comp_code, ratio, note, updated_by, updated_at) VALUES (?,?,?,?,?,?,?)
    ON CONFLICT(company, code, comp_code) DO UPDATE SET ratio = excluded.ratio, note = excluded.note, updated_by = excluded.updated_by, updated_at = excluded.updated_at`)
    .bind(company, code, comp, ratio, b.note ? String(b.note).slice(0, 200) : null, team, ts).run();
  await log(c.env, c, team, 'COMPANION_SET', `${company}/${code}`, { comp_code: comp, ratio, note: b.note || null });
  return c.json({ ok: true });
});
app.post('/api/companions/delete', requirePlanner, async c => {
  await ensureCompanionTable(c.env);
  const b = await c.req.json().catch(() => ({}));
  const company = String(b.company || 'SLC'), code = String(b.code || ''), comp = String(b.comp_code || '');
  await c.env.DB.prepare('DELETE FROM sku_companions WHERE company = ? AND code = ? AND comp_code = ?').bind(company, code, comp).run();
  await log(c.env, c, c.get('session').team, 'COMPANION_DEL', `${company}/${code}`, { comp_code: comp });
  return c.json({ ok: true });
});

// ============================================================
//  🏬 การเบิกรายสาขา (21 ก.ย. 2569)
// ============================================================
// เจ้าของ: "ดึง Demand ของ Inventory ใน Odoo ได้ไหม อยากดูจากการเบิกของแต่ละสาขา"
// ที่มา: stock.move.line ที่ปลายทางเป็นลูกค้า (นิยามเดียวกับ "การใช้ต่อเดือน") group เพิ่มด้วย location ต้นทาง
// = สาขาที่ให้บริการ · บอท Auto_Approve_Odoo (master_sync.py) ส่งมาเป็น items.branch_json ต่อ SKU
// ⚠️ Σ ทุกสาขา = usage_json เสมอ (เทสต์ฝั่งบอทคุมไว้) — หน้าเว็บจึงใช้ตัวเลขชุดเดียวกับ AVG/ROP ไม่มีสูตรที่สอง
const parseBr = v => { try { const j = JSON.parse(v || '{}'); return j && typeof j === 'object' ? j : {}; } catch { return {}; } };
async function saveBranchSummary(env, company, months) {
  const rows = (await env.DB.prepare('SELECT code, cost, branch_json FROM items WHERE company = ? AND branch_json IS NOT NULL').bind(company).all()).results || [];
  const br = {};
  for (const r of rows) {
    const b = parseBr(r.branch_json), cost = +r.cost || 0;
    for (const [name, arr] of Object.entries(b)) {
      if (!Array.isArray(arr)) continue;
      const o = br[name] || (br[name] = { qty: months.map(() => 0), value: months.map(() => 0), skus: 0 });
      let any = false;
      arr.forEach((q, i) => { if (i < months.length && q) { o.qty[i] += +q || 0; o.value[i] += (+q || 0) * cost; any = true; } });
      if (any) o.skus++;
    }
  }
  const prev = await getSettings(env);
  const all = { ...(prev.branchSummary || {}), [company]: { months, ts: nowISO(), skuRows: rows.length, branches: br } };
  await env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .bind('branchSummary', JSON.stringify(all)).run();
  return all[company];
}
// สรุปทุกสาขาของบริษัท (1 แถวจาก settings) — ?company=SLC
app.get('/api/branches', async c => {
  const s = await getSettings(c.env);
  const co = c.req.query('company') || 'SLC';
  const all = s.branchSummary || {};
  return c.json({ company: co, summary: all[co] || null, companies: Object.keys(all) });
});
// SKU ทั้งหมดที่เคยเบิกจากสาขาหนึ่ง — อ่านทั้งบริษัท 1 ครั้ง (หลักพันแถว) เฉพาะตอนกดดูสาขา
app.get('/api/branches/:company/:branch', async c => {
  const company = c.req.param('company'), branch = c.req.param('branch');
  const rows = (await c.env.DB.prepare('SELECT whs, code, inv_id, name, uom, cost, class, branch_json FROM items WHERE company = ? AND branch_json IS NOT NULL').bind(company).all()).results || [];
  const out = [];
  for (const r of rows) {
    const arr = parseBr(r.branch_json)[branch];
    if (Array.isArray(arr) && arr.some(x => x)) out.push({ whs: r.whs, code: r.code, inv_id: r.inv_id, name: r.name, uom: r.uom, cost: r.cost, class: r.class, u: arr });
  }
  return c.json({ company, branch, rows: out });
});
// ============================================================
//  🩺 บริการรายสาขา (JO Master) เทียบของที่สาขาเบิก (30 ก.ย. 2569)
//  ข้อมูลมาจาก scripts/export_branch_services.py (อ่าน JO Master + BOM_COGS ในเครื่อง) → POST /api/import/branch-services
//  1 แถวต่อ (company, branch) — branch = รหัสสาขา 3 ตัว (CLP, TLC, 1BK …) = ส่วนหน้าขีดของ location Odoo (CLP-CNI) และส่วนหลังขีดของ JO (004-CLP)
//  data_json = {name, services:[{id,name,s:[เดือน…],v:[เดือน…]}], expect:{key:{label,codes,alt,q:[เดือน…],via:[[บริการ,จำนวน]…]}}}
// ============================================================
async function ensureBranchSvcTable(env) {
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS branch_services (company TEXT NOT NULL, branch TEXT NOT NULL, months_json TEXT,
    data_json TEXT, updated_at TEXT, PRIMARY KEY (company, branch))`).run();
}
app.post('/api/import/branch-services', requirePlanner, async c => {
  const body = await c.req.json().catch(() => ({}));
  const company = String(body.company || 'SLC').slice(0, 40), months = Array.isArray(body.months) ? body.months.map(String).slice(0, 36) : [];
  const branches = body.branches && typeof body.branches === 'object' ? body.branches : {};
  if (!months.length) return c.json({ error: 'ต้องส่ง months' }, 400);
  await ensureBranchSvcTable(c.env);
  const ts = nowISO(), st = [];
  if (body.replace) st.push(c.env.DB.prepare('DELETE FROM branch_services WHERE company = ?').bind(company));
  for (const [b, d] of Object.entries(branches).slice(0, 200)) {
    st.push(c.env.DB.prepare(`INSERT INTO branch_services (company, branch, months_json, data_json, updated_at) VALUES (?,?,?,?,?)
      ON CONFLICT(company, branch) DO UPDATE SET months_json = excluded.months_json, data_json = excluded.data_json, updated_at = excluded.updated_at`)
      .bind(company, String(b).slice(0, 20), JSON.stringify(months), JSON.stringify(d || {}), ts));
  }
  if (st.length) await c.env.DB.batch(st);
  if (body.final) {
    const prev = await getSettings(c.env);
    const meta = { ...(prev.branchSvcMeta || {}), [company]: { ts, months, branches: body.totals?.branches ?? null, source: String(body.note || '').slice(0, 200) } };
    await c.env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind('branchSvcMeta', JSON.stringify(meta)).run();
    await log(c.env, c, c.get('session').team, 'IMPORT', 'branch-services', { company, months: months.length, branches: body.totals?.branches });
  }
  return c.json({ ok: true, written: Object.keys(branches).length });
});
// สรุปทุกสาขา: จำนวนบริการ/ครั้ง (ไม่ส่งรายละเอียดทั้งก้อน)
app.get('/api/branch-services', async c => {
  const company = c.req.query('company') || 'SLC';
  try {
    await ensureBranchSvcTable(c.env);
    const rows = (await c.env.DB.prepare('SELECT branch, months_json, data_json, updated_at FROM branch_services WHERE company = ?').bind(company).all()).results || [];
    const s = await getSettings(c.env);
    return c.json({ company, meta: (s.branchSvcMeta || {})[company] || null, branches: rows.map(r => {
      const d = JSON.parse(r.data_json || '{}'), sv = d.services || [];
      return { branch: r.branch, name: d.name || '', n_services: sv.length, sessions: sv.reduce((a, x) => a + (x.s || []).reduce((p, q) => p + (+q || 0), 0), 0), updated_at: r.updated_at };
    }) });
  } catch (e) { return c.json({ company, meta: null, branches: [], error: String(e.message || e) }); }
});
// รายละเอียดสาขาเดียว + ของที่เบิกจริงรวมทุก location ที่ขึ้นต้นด้วยรหัสสาขานั้น (CLP-CNI + CLP-HCN …)
app.get('/api/branch-services/:company/:branch', async c => {
  const company = c.req.param('company'), branch = c.req.param('branch').toUpperCase();
  await ensureBranchSvcTable(c.env);
  const r = await c.env.DB.prepare('SELECT months_json, data_json, updated_at FROM branch_services WHERE company = ? AND branch = ?').bind(company, branch).first();
  const items = (await c.env.DB.prepare('SELECT whs, code, inv_id, name, uom, cost, branch_json FROM items WHERE company = ? AND branch_json IS NOT NULL').bind(company).all()).results || [];
  const s = await getSettings(c.env);
  const brMonths = ((s.branchSummary || {})[company] || {}).months || [];
  const actual = [], locs = new Set();
  for (const it of items) {
    const b = parseBr(it.branch_json); let u = null;
    for (const [loc, arr] of Object.entries(b)) {
      if (String(loc).split('/')[0].split('-')[0].toUpperCase() !== branch || !Array.isArray(arr)) continue;
      locs.add(loc); u = u || brMonths.map(() => 0); arr.forEach((q, i) => { if (i < u.length) u[i] += +q || 0; });
    }
    if (u && u.some(x => x)) actual.push({ whs: it.whs, code: it.code, inv_id: it.inv_id, name: it.name, uom: it.uom, cost: it.cost, u });
  }
  return c.json({ company, branch, months: r ? JSON.parse(r.months_json || '[]') : [], data: r ? JSON.parse(r.data_json || '{}') : null,
    updated_at: r?.updated_at || null, brMonths, locations: [...locs].sort(), actual });
});
// การเบิกรายสาขาของ SKU เดียว (drawer)
app.get('/api/items/:company/:whs/:code/branches', async c => {
  await ensureForecastCols(c.env);
  const r = await c.env.DB.prepare('SELECT branch_json, brstock_json FROM items WHERE company = ? AND whs = ? AND code = ?')
    .bind(c.req.param('company'), c.req.param('whs'), c.req.param('code')).first();
  // stock = สต็อก Available ต่อ location สาขา (5 ต.ค. 2569) · null = บอทยังไม่เคยส่ง (รุ่นเก่า)
  return c.json({ branches: parseBr(r?.branch_json), stock: r?.brstock_json ? parseBr(r.brstock_json) : null });
});
// ⚖️ สาขาตุน · คลังขาด (5 ต.ค. 2569) — สต็อกรายสาขา + การเบิกเฉลี่ย 3 เดือนล่าสุดต่อ location ของทุก SKU ในบริษัท
// หน้าเว็บตัดสินเองว่าตัวไหน "ตุน" (calc.js evaluate → r.hoard) — ที่นี่แค่ส่งตัวเลขดิบแบบย่อ (ไม่ส่ง 12 เดือนเต็ม)
// → { company, has, rows: { code: { s: {loc: qty}, u: {loc: เฉลี่ย/เดือน 3 เดือนล่าสุด} } } }
// 🔧 เครื่องมือแพทย์ที่ Running (Accounting › Assets ของ Odoo) — บอท asset_sync.py ส่งมา (6 ต.ค. 2569)
//   เจ้าของ: "เครื่อง MPT ทีม Operation จะให้ Stock ทุกสาขา 27 สาขา แต่เครื่องจริงมีแค่ 20 เครื่อง ก็ไม่มีประโยชน์ที่จะซื้อ 27 หัว"
//   1 แถว = 1 asset · branch = รหัสในวงเล็บของ analytic ("[1BK] One Bangkok" → 1BK) = prefix ของ location สาขา
//   ส่งมาทั้งชุดต่อบริษัท → ลบของเดิมของบริษัทนั้นแล้วใส่ใหม่ (ตารางเล็ก ไม่ต้อง diff)
let _assetsReady = false;
async function ensureAssetsTable(env) {
  if (_assetsReady) return;
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS assets (company TEXT NOT NULL, code TEXT NOT NULL, name TEXT, state TEXT,
    profile TEXT, analytic TEXT, branch TEXT, start TEXT, ts TEXT, PRIMARY KEY (company, code))`).run();
  _assetsReady = true;
}
app.post('/api/import/assets', requirePlanner, async c => {
  await ensureAssetsTable(c.env);
  const body = await c.req.json();
  const company = String(body.company || '').trim(); if (!company) return c.json({ error: 'ต้องมี company' }, 400);
  const rows = Array.isArray(body.rows) ? body.rows : [];
  const ts = nowISO(), s = v => (v === undefined || v === null || v === '') ? null : String(v).slice(0, 300);
  const ins = c.env.DB.prepare(`INSERT INTO assets (company, code, name, state, profile, analytic, branch, start, ts) VALUES (?,?,?,?,?,?,?,?,?)
    ON CONFLICT(company, code) DO UPDATE SET name = excluded.name, state = excluded.state, profile = excluded.profile, analytic = excluded.analytic, branch = excluded.branch, start = excluded.start, ts = excluded.ts`);
  const batch = [c.env.DB.prepare('DELETE FROM assets WHERE company = ?').bind(company)];
  let n = 0;
  for (const r of rows) {
    const code = String(r.code || '').trim(); if (!code) continue;
    batch.push(ins.bind(company, code, s(r.name), s(r.state), s(r.profile), s(r.analytic), s(String(r.branch || '').toUpperCase()), s(r.start), ts)); n++;
  }
  for (let i = 0; i < batch.length; i += 80) await c.env.DB.batch(batch.slice(i, i + 80));
  await log(c.env, c, c.get('session').team, 'IMPORT', 'assets', { company, rows: n, note: body.note || null });
  return c.json({ ok: true, rows: n });
});
app.get('/api/brstock', async c => {
  await ensureForecastCols(c.env);
  const company = c.req.query('company') || 'SLC';
  const list = (await c.env.DB.prepare('SELECT code, branch_json, brstock_json FROM items WHERE company = ? AND brstock_json IS NOT NULL').bind(company).all()).results || [];
  const rows = {};
  for (const it of list) {
    const s = parseBr(it.brstock_json), b = parseBr(it.branch_json), u = {};
    for (const [loc, arr] of Object.entries(b)) {
      if (!Array.isArray(arr) || !arr.length) continue;
      const l3 = arr.slice(-3); const v = l3.reduce((x, y) => x + (+y || 0), 0) / l3.length;
      if (v > 0) u[loc] = Math.round(v * 100) / 100;
    }
    rows[it.code] = { s, u };
  }
  return c.json({ company, has: list.length > 0, rows });
});
// แท็บ "⏳ วันหมดอายุ" — lot ทุกตัวที่มีวันหมดอายุภายใน ?days= วันนับจากวันนี้ (รวมที่หมดอายุไปแล้ว) · days=all = ทุก lot
// ?company=SLC|Lumie|ALL · เรียงวันหมดอายุใกล้สุดก่อน · ไม่ join items (หน้าเว็บจับคู่กับ S.rows เองเพื่อโชว์ AVG/คงเหลือ)
app.get('/api/lots', async c => {
  const company = c.req.query('company') || 'ALL', days = c.req.query('days') || '180';
  try {
    const where = [], args = [];
    if (company !== 'ALL') { where.push('company = ?'); args.push(company); }
    if (days !== 'all') { where.push("exp IS NOT NULL AND exp != '' AND exp <= ?"); args.push(new Date(Date.now() + (+days || 0) * 864e5).toISOString().slice(0, 10)); }
    const rows = (await c.env.DB.prepare(`SELECT company, code, product_code, product, lot, location, qty, reserved, exp, mfg, in_date, updated_at FROM sku_lots
      ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY exp IS NULL OR exp = '', exp, company, product_code, location`).bind(...args).all()).results || [];
    const s = await getSettings(c.env);
    return c.json({ rows, lotsMeta: s.lotsMeta || null, today: nowISO().slice(0, 10) });
  } catch (e) { return c.json({ rows: [], lotsMeta: null, today: nowISO().slice(0, 10), error: /no such table/i.test(String(e)) ? 'no_table' : String(e) }); }
});
app.get('/api/items/:company/:whs/:code/logs', async c => {
  const target = `${c.req.param('company')}/${c.req.param('whs')}/${c.req.param('code')}`;
  const rows = (await c.env.DB.prepare('SELECT ts, team, action, detail FROM activity_log WHERE target = ? ORDER BY id DESC LIMIT 50').bind(target).all()).results || [];
  return c.json(rows);
});
// ⏱️🏷️ ตั้งค่าเฉพาะ SKU ทีละหลายตัว (2 พ.ย. 2569) — ใช้โดยหน้า "ตั้งค่า → รอบสั่งซื้อสองความเร็ว" และปุ่มตั้ง VED
// body: { company, codes:[...], set:{ reviewDays: 14, ved: 'V', ... } }   ค่า null/'' = ลบคีย์นั้นออก (กลับไปใช้ค่ากลาง)
// **merge ไม่ทับทั้งก้อน** — ค่าอื่นที่ทีมตั้งไว้ราย SKU (minQty/ltDays/buyPolicy…) ต้องอยู่ครบเหมือนเดิม
// รหัสเดียวอาจมีหลาย whs → อัปเดตทุกแถวของรหัสนั้นในบริษัทนั้น (แบบเดียวกับ /api/import/forecast)
app.post('/api/sku-settings/bulk', requirePlanner, async c => {
  const body = await c.req.json().catch(() => ({}));
  const company = String(body.company || 'SLC');
  const codes = [...new Set((Array.isArray(body.codes) ? body.codes : [])
                  .map(x => String(x || '').trim()).filter(Boolean))].slice(0, 5000);
  const set = (body.set && typeof body.set === 'object') ? body.set : {};
  const keys = Object.keys(set).filter(k => k in DEFAULT_SETTINGS);   // whitelist เดียวกับ PUT settings ราย SKU
  if (!codes.length || !keys.length) return c.json({ ok: false, error: 'ต้องระบุ codes และค่าที่จะตั้งอย่างน้อย 1 ค่า' }, 400);
  const team = c.get('session').team, ts = nowISO();
  const upd = c.env.DB.prepare(`INSERT INTO sku_settings (company, whs, code, settings_json, updated_by, updated_at) VALUES (?,?,?,?,?,?)
     ON CONFLICT(company, whs, code) DO UPDATE SET settings_json = excluded.settings_json, updated_by = excluded.updated_by, updated_at = excluded.updated_at`);
  let touched = 0;
  for (let i = 0; i < codes.length; i += 200) {
    const part = codes.slice(i, i + 200), q = part.map(() => '?').join(',');
    const rows = (await c.env.DB.prepare(
      `SELECT i.whs, i.code, k.settings_json FROM items i
         LEFT JOIN sku_settings k ON k.company = i.company AND k.whs = i.whs AND k.code = i.code
        WHERE i.company = ? AND i.code IN (${q})`).bind(company, ...part).all()).results || [];
    const batch = [];
    for (const r of rows) {
      let cur = {}; try { cur = JSON.parse(r.settings_json || '{}'); } catch {}
      for (const k of keys) {
        const v = set[k];
        if (v === null || v === '' || v === undefined) delete cur[k]; else cur[k] = v;
      }
      batch.push(upd.bind(company, r.whs, r.code, JSON.stringify(cur), team, ts));
    }
    for (let j = 0; j < batch.length; j += 80) await c.env.DB.batch(batch.slice(j, j + 80));
    touched += batch.length;
  }
  await log(c.env, c, team, 'SKU_BULK', company, { set, codes: codes.length, rows: touched, sample: codes.slice(0, 10) });
  return c.json({ ok: true, rows: touched, codes: codes.length });
});
app.put('/api/items/:company/:whs/:code/settings', requirePlanner, async c => {
  const company = c.req.param('company'), whs = c.req.param('whs'), code = c.req.param('code');
  const body = await c.req.json();
  const settings = body.settings || {};
  const clean = {};
  for (const [k, v] of Object.entries(settings)) { if (v === '' || v === null || v === undefined) continue; if (!(k in DEFAULT_SETTINGS)) continue; clean[k] = v; }
  const team = c.get('session').team;
  await c.env.DB.prepare(`INSERT INTO sku_settings (company, whs, code, settings_json, manual_status, note, updated_by, updated_at) VALUES (?,?,?,?,?,?,?,?)
     ON CONFLICT(company, whs, code) DO UPDATE SET settings_json = excluded.settings_json, manual_status = excluded.manual_status, note = excluded.note, updated_by = excluded.updated_by, updated_at = excluded.updated_at`)
    .bind(company, whs, code, JSON.stringify(clean), body.manual_status || null, body.note || null, team, nowISO()).run();
  await log(c.env, c, team, 'SKU_UPDATE', `${company}/${whs}/${code}`, { settings: clean, manual_status: body.manual_status || null, note: body.note || null });
  return c.json({ ok: true, settings: clean });
});
// 6 พ.ย. 2569: ล้างค่าเฉพาะ SKU "ทีละคีย์" (ปุ่ม "ล้างค่าทับ" ในการ์ด Lead time) — แตะแค่คีย์นั้นใน settings_json ไม่แตะ manual_status/note/คีย์อื่น (PUT /settings เขียนทับทั้งก้อน)
const CLEARABLE_SETTINGS = ['ltDays'];
app.put('/api/items/:company/:whs/:code/settings/clear', requirePlanner, async c => {
  const company = c.req.param('company'), whs = c.req.param('whs'), code = c.req.param('code');
  const body = await c.req.json().catch(() => ({}));
  const key = String(body.key || '');
  if (!CLEARABLE_SETTINGS.includes(key)) return c.json({ error: 'ล้างได้เฉพาะ: ' + CLEARABLE_SETTINGS.join(', ') }, 400);
  const row = await c.env.DB.prepare('SELECT settings_json FROM sku_settings WHERE company = ? AND whs = ? AND code = ?').bind(company, whs, code).first();
  if (!row) return c.json({ ok: true, cleared: false });
  let st = {}; try { st = JSON.parse(row.settings_json || '{}'); } catch {}
  if (!(key in st)) return c.json({ ok: true, cleared: false });
  const old = st[key]; delete st[key];
  const team = c.get('session').team;
  await c.env.DB.prepare('UPDATE sku_settings SET settings_json = ?, updated_by = ?, updated_at = ? WHERE company = ? AND whs = ? AND code = ?').bind(JSON.stringify(st), team, nowISO(), company, whs, code).run();
  await log(c.env, c, team, 'SKU_SETTING_CLEAR', `${company}/${whs}/${code}`, { key, old });
  return c.json({ ok: true, cleared: true, settings: st });
});
// 💬 ความคิดเห็น / เหตุผลพิเศษ (2 ต.ค. 2569) — ปุ่ม 💾 บันทึกเฉพาะกล่องนี้ (ไม่แตะ settings/manual_status) · log เก็บ ข้อความเดิม→ใหม่ + เวลา
app.put('/api/items/:company/:whs/:code/comment', requirePlanner, async c => {
  const company = c.req.param('company'), whs = c.req.param('whs'), code = c.req.param('code');
  const body = await c.req.json().catch(() => ({}));
  const text = String(body.note ?? '').trim().slice(0, 2000) || null;
  const team = c.get('session').team, ts = nowISO();
  const prev = await c.env.DB.prepare('SELECT note FROM sku_settings WHERE company = ? AND whs = ? AND code = ?').bind(company, whs, code).first();
  const before = prev?.note || null;
  if (before === text) return c.json({ ok: true, unchanged: true, note: text });
  await c.env.DB.prepare(`INSERT INTO sku_settings (company, whs, code, settings_json, manual_status, note, updated_by, updated_at) VALUES (?,?,?,?,?,?,?,?)
     ON CONFLICT(company, whs, code) DO UPDATE SET note = excluded.note, updated_by = excluded.updated_by, updated_at = excluded.updated_at`)
    .bind(company, whs, code, '{}', null, text, team, ts).run();
  await log(c.env, c, team, 'SKU_COMMENT', `${company}/${whs}/${code}`, { from: before, to: text });
  return c.json({ ok: true, note: text, by: team, at: ts });
});
// 🗂️ สถานะ + ความคิดเห็นรายแถว (6 ต.ค. 2569) — หน้า 🔧 หัว·เครื่อง (สาขาที่ต้องจัดการ) · ⏳ วันหมดอายุ · 🏷️ ระบายของใกล้หมดอายุ
// เจ้าของ: "แก้สถานะได้ + comment + กด save + บันทึกว่าใคร comment เป็น log" เช่น SKU ไม่ใช้แล้ว / หมดอายุแล้วแต่รอทำลาย
// เก็บแยกจาก sku_lots (lot ถูกเขียนทับทุกครั้งที่ import) · key ของแต่ละ scope: head = รหัสSKU|รหัสสาขา · expiry = รหัส|lot|location · clear = รหัส SKU
// ทุกครั้งที่บันทึก → activity_log (action ROW_ACTION, target RA/scope/company/key) เก็บ ค่าเดิม→ค่าใหม่ + ผู้ใส่ + ทีมที่ login
const RA_SCOPES = { head: ['ไม่ใช้แล้ว', 'รอโอน/ดึงคืน', 'มี PO แล้ว', 'อื่นๆ'], expiry: ['รอทำลาย', 'รอส่งคืน', 'อื่นๆ'], clear: ['รอทำลาย', 'รอส่งคืน', 'อื่นๆ'] };
let _raReady = false;
async function ensureRowActionsTable(env) {
  if (_raReady) return;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS row_actions (
      scope TEXT NOT NULL, company TEXT NOT NULL, key TEXT NOT NULL, status TEXT, note TEXT,
      author TEXT, team TEXT, updated_at TEXT NOT NULL, PRIMARY KEY (scope, company, key))`),
  ]);
  _raReady = true;
}
app.get('/api/row-actions', async c => {
  await ensureRowActionsTable(c.env);
  const scope = c.req.query('scope') || '', company = c.req.query('company') || 'ALL';
  if (!RA_SCOPES[scope]) return c.json({ error: 'scope ไม่ถูกต้อง' }, 400);
  const rows = (await c.env.DB.prepare(`SELECT scope, company, key, status, note, author, team, updated_at FROM row_actions WHERE scope = ?${company !== 'ALL' ? ' AND company = ?' : ''}`)
    .bind(...(company !== 'ALL' ? [scope, company] : [scope])).all()).results || [];
  return c.json({ rows, statuses: RA_SCOPES[scope] });
});
app.put('/api/row-actions', requirePlanner, async c => {
  await ensureRowActionsTable(c.env);
  const b = await c.req.json().catch(() => ({}));
  const scope = String(b.scope || ''), company = String(b.company || '').trim(), key = String(b.key || '').trim();
  if (!RA_SCOPES[scope]) return c.json({ error: 'scope ไม่ถูกต้อง' }, 400);
  if (!company || !key || key.length > 300) return c.json({ error: 'ระบุรายการไม่ครบ' }, 400);
  const status = String(b.status || '').trim() || null, note = String(b.note || '').trim().slice(0, 2000) || null;
  if (status && !RA_SCOPES[scope].includes(status)) return c.json({ error: 'สถานะไม่ถูกต้อง' }, 400);
  const settings = await getSettings(c.env);
  const authors = (settings.global && Array.isArray(settings.global.noteAuthors) && settings.global.noteAuthors.length) ? settings.global.noteAuthors : DEFAULT_SETTINGS.noteAuthors;
  const author = String(b.author || '').trim();
  if (!authors.includes(author)) return c.json({ error: `เลือกชื่อผู้ใส่ก่อน (${authors.join(' / ')})` }, 400);
  const team = c.get('session').team, ts = nowISO();
  const prev = await c.env.DB.prepare('SELECT status, note FROM row_actions WHERE scope = ? AND company = ? AND key = ?').bind(scope, company, key).first();
  if ((prev?.status || null) === status && (prev?.note || null) === note) return c.json({ ok: true, unchanged: true });
  if (!status && !note) await c.env.DB.prepare('DELETE FROM row_actions WHERE scope = ? AND company = ? AND key = ?').bind(scope, company, key).run();
  else await c.env.DB.prepare(`INSERT INTO row_actions (scope, company, key, status, note, author, team, updated_at) VALUES (?,?,?,?,?,?,?,?)
    ON CONFLICT(scope, company, key) DO UPDATE SET status = excluded.status, note = excluded.note, author = excluded.author, team = excluded.team, updated_at = excluded.updated_at`)
    .bind(scope, company, key, status, note, author, team, ts).run();
  await log(c.env, c, team, 'ROW_ACTION', `RA/${scope}/${company}/${key}`, { author, from: prev ? { status: prev.status, note: prev.note } : null, to: { status, note }, label: String(b.label || '').slice(0, 200) });
  return c.json({ ok: true, status, note, author, team, updated_at: ts });
});
app.get('/api/row-actions/history', async c => {
  const scope = c.req.query('scope') || '', company = c.req.query('company') || '', key = c.req.query('key') || '';
  const rows = (await c.env.DB.prepare('SELECT ts, team, detail FROM activity_log WHERE action = ? AND target = ? ORDER BY id DESC LIMIT 50').bind('ROW_ACTION', `RA/${scope}/${company}/${key}`).all()).results || [];
  return c.json(rows);
});
app.delete('/api/items/:company/:whs/:code/settings', requirePlanner, async c => {
  const company = c.req.param('company'), whs = c.req.param('whs'), code = c.req.param('code');
  await c.env.DB.prepare('DELETE FROM sku_settings WHERE company = ? AND whs = ? AND code = ?').bind(company, whs, code).run();
  await log(c.env, c, c.get('session').team, 'SKU_RESET', `${company}/${whs}/${code}`);
  return c.json({ ok: true });
});

// 📝 หมายเหตุทีม (2 ต.ค. 2569) — ประวัติรายการ · ผู้ใส่เลือกจาก settings.global.noteAuthors · วันที่ = เวลาที่บันทึก (เซิร์ฟเวอร์)
app.get('/api/items/:company/:whs/:code/notes', async c => {
  await ensureNotesTable(c.env);
  const rows = (await c.env.DB.prepare('SELECT id, author, text, status, team, created_at, until FROM sku_notes WHERE company = ? AND whs = ? AND code = ? ORDER BY id DESC LIMIT 200')
    .bind(c.req.param('company'), c.req.param('whs'), c.req.param('code')).all()).results || [];
  return c.json(rows);
});
app.post('/api/items/:company/:whs/:code/notes', requirePlanner, async c => {
  await ensureNotesTable(c.env);
  const company = c.req.param('company'), whs = c.req.param('whs'), code = c.req.param('code');
  const body = await c.req.json().catch(() => ({}));
  const s = await getSettings(c.env);
  const authors = (s.global && Array.isArray(s.global.noteAuthors) && s.global.noteAuthors.length) ? s.global.noteAuthors : DEFAULT_SETTINGS.noteAuthors;
  const author = String(body.author || '').trim(), text = String(body.text || '').trim(), status = String(body.status || '').trim();
  if (!authors.includes(author)) return c.json({ error: `เลือกชื่อผู้ใส่หมายเหตุ (${authors.join(' / ')})` }, 400);
  if (!text && !status) return c.json({ error: 'พิมพ์หมายเหตุ หรือเลือก status ก่อนบันทึก' }, 400);   // 9 พ.ย.: เลือก status แล้วไม่ต้องพิมพ์เหตุผลก็บันทึกได้ (text = '')
  if (text.length > 1000) return c.json({ error: 'หมายเหตุยาวเกิน 1,000 ตัวอักษร' }, 400);
  if (!NOTE_STATUS.includes(status)) return c.json({ error: 'status ไม่ถูกต้อง' }, 400);
  // ⏰ ใช้ถึงวันไหน (เฉพาะ OK/HOLD) — ว่าง = ไม่หมดอายุ · ต้องไม่ก่อนวันนี้ (เวลาไทย)
  let until = String(body.until || '').trim() || null;
  if (until && !NOTE_OVR_ST.includes(status)) until = null;
  if (until && (!/^\d{4}-\d{2}-\d{2}$/.test(until) || isNaN(Date.parse(until)))) return c.json({ error: 'วันหมดอายุต้องเป็น YYYY-MM-DD' }, 400);
  if (until && until < thTodayISO()) return c.json({ error: 'วันหมดอายุต้องเป็นวันนี้หรือหลังจากนี้' }, 400);
  if (author === NOTE_MIGRATE_AUTHOR) return c.json({ error: 'ชื่อนี้สงวนไว้สำหรับหมายเหตุที่ย้ายจากชีท' }, 400);
  const item = await c.env.DB.prepare('SELECT 1 AS x FROM items WHERE company = ? AND whs = ? AND code = ?').bind(company, whs, code).first();
  if (!item) return c.json({ error: 'ไม่พบ SKU นี้' }, 404);
  const ts = nowISO(), team = c.get('session').team;
  const ins = await c.env.DB.prepare('INSERT INTO sku_notes (company, whs, code, author, text, status, team, created_at, until) VALUES (?,?,?,?,?,?,?,?,?)')
    .bind(company, whs, code, author, text, status, team, ts, until).run();
  // status ที่เลือกมากับหมายเหตุ = การตัดสินใจของทีม → เขียน manual_status ตัวเดียวกับช่อง "Status ที่ทีมตัดสินใจ" (ไม่แตะ settings_json/note เดิม)
  let manual;
  if (status) {
    manual = status === 'AUTO' ? null : status;
    // ไม่แตะ updated_by/updated_at — สองช่องนั้นโชว์ใต้กล่อง "💬 ความคิดเห็น" (ใครเขียนหมายเหตุดูได้ในรายการหมายเหตุ + log)
    await c.env.DB.prepare(`INSERT INTO sku_settings (company, whs, code, settings_json, manual_status) VALUES (?,?,?,'{}',?)
      ON CONFLICT(company, whs, code) DO UPDATE SET manual_status = excluded.manual_status`)
      .bind(company, whs, code, manual).run();
  }
  await log(c.env, c, team, 'SKU_NOTE', `${company}/${whs}/${code}`, { author, text, status: status || null, until });
  return c.json({ ok: true, id: ins.meta?.last_row_id ?? null, created_at: ts, manual_status: manual, until });
});
app.delete('/api/items/:company/:whs/:code/notes/:id', requirePlanner, async c => {
  await ensureNotesTable(c.env);
  const company = c.req.param('company'), whs = c.req.param('whs'), code = c.req.param('code'), id = +c.req.param('id');
  const row = await c.env.DB.prepare('SELECT author, text, status FROM sku_notes WHERE id = ? AND company = ? AND whs = ? AND code = ?').bind(id, company, whs, code).first();
  if (!row) return c.json({ error: 'ไม่พบหมายเหตุนี้' }, 404);
  await c.env.DB.prepare('DELETE FROM sku_notes WHERE id = ?').bind(id).run();
  await log(c.env, c, c.get('session').team, 'SKU_NOTE_DEL', `${company}/${whs}/${code}`, row);   // เก็บข้อความเดิมไว้ใน log
  return c.json({ ok: true });
});

// ============================================================
//  ค่าที่ทีม Demand Planning เป็นเจ้าของ — แก้ในเว็บได้ (เฟส 2 · 17 ก.ย. 2569)
// ============================================================
// เดิมค่าพวกนี้มาจากไฟล์ Master (Excel) ทางเดียว ทำให้เลิกอัปโหลด Excel ไม่ได้แม้ตัวเลขจะมาจาก Odoo หมดแล้ว
// Odoo ไม่มีค่าพวกนี้เลย (ตรวจ 17 ก.ย. 2569: Class ไม่มี · MOQ ที่มีคือ supplierinfo.min_qty ซึ่งเป็น 0/1 ไม่ใช่ของทีม ·
// Type/Remark/ACTIVE/เพดานคลัง ก็ของทีมล้วน) → จึงปลอดภัยที่จะให้แก้ในเว็บ ไม่มี import ไหนมาทับ
//
// **ห้ามเพิ่มคอลัมน์ที่อยู่ใน ODOO_COLS ลงในนี้เด็ดขาด** (inv_id/name/uom/supplier/cost/soh_*/po_out_*)
// เพราะ import รอบถัดไปจะเขียนทับทันที ผู้ใช้จะแก้แล้วหายโดยไม่มีอะไรฟ้อง
// เช่นเดียวกับ pr_po/pr_qty/pr_date/pr_eta ซึ่งเป็นของ /api/import/po-dates
const TEAM_FIELDS = {
  class:       { type: 'text', max: 20,  label: 'Class' },
  lt_days:     { type: 'num',  min: 0, max: 3650, label: 'Lead time (วัน)' },
  moq:         { type: 'num',  min: 0, max: 1e9,  label: 'MOQ' },
  mult:        { type: 'num',  min: 0, max: 1e9,  label: 'สั่งเป็นทวีคูณของ' },
  capacity:    { type: 'num',  min: 0, max: 1e9,  label: 'Capacity ผู้ขาย' },
  whs_max:     { type: 'num',  min: 0, max: 1e9,  label: 'เพดานคลัง' },
  // หน่วยสั่งซื้อจริง — ระบบนับเป็น UoM (ml/g/Unit/pc/Shot) แต่ทีมจัดซื้อสั่งเป็น "ขวด/กล่อง/แพ็ค"
  // pack_qty = จำนวน UoM ต่อ 1 หน่วยสั่งซื้อ (เช่น 3 = 1 ขวดมี 3 ml) · pack_label = ชื่อหน่วยนั้น
  // Odoo ไม่มีข้อมูลนี้ (ขนาดบรรจุอยู่ในชื่อสินค้าเป็นข้อความเฉยๆ) จึงเป็นค่าที่ทีมตั้งเอง
  pack_qty:    { type: 'num',  min: 0, max: 1e9,  label: 'ขนาดบรรจุ (จำนวนต่อ 1 หน่วยสั่ง)' },
  pack_label:  { type: 'text', max: 30,  label: 'ชื่อหน่วยสั่งซื้อ' },
  // 💉 ปากกา / แบ่งฉีด (22 ก.ย. 2569) — เจ้าของ: SLC/Lumie คิด "ค่าปักปากกา" ต่อ shot = ต้นทุนต่อแท่ง ÷ (ครั้งที่ปักต่อแท่ง × ปริมาณ ÷ ปริมาณต่อครั้ง)
  // pen_uses = ปักได้กี่ครั้งต่อแท่ง (ตั้งต้น 4 — เผื่อ golden dose 5) · pen_dose = ml ต่อครั้ง (ตั้งต้น 2.5) · pen_vol = ml ต่อแท่ง (ว่าง = อ่านจากชื่อสินค้า)
  // pen_apply = 1 → หน้าเว็บใช้ต้นทุน/shot แทนต้นทุนจาก Odoo ในการคิดมูลค่าทุกหน้า (เฉพาะ SKU ที่หน่วยนับเป็น Shot)
  pen_uses:    { type: 'num',  min: 0, max: 100,   label: 'ปักได้กี่ครั้งต่อแท่ง' },
  pen_dose:    { type: 'num',  min: 0, max: 1000,  label: 'ปริมาณต่อครั้ง (ml)' },
  pen_vol:     { type: 'num',  min: 0, max: 10000, label: 'ปริมาณต่อแท่ง (ml)' },
  pen_apply:   { type: 'num',  min: 0, max: 1,     label: 'ใช้ต้นทุน/shot คิดมูลค่า' },
  active:      { type: 'enum', values: ['ACTIVE', 'INACTIVE', 'ยาควบคุม', 'PHARMA'], label: 'สถานะใช้งาน' },
  remark:      { type: 'text', max: 500, label: 'หมายเหตุ' },
  update_note: { type: 'text', max: 500, label: 'หมายเหตุการอัปเดต' },
};
const WHS_VALUES = ['EKW', 'TLH', 'Both', 'PHM'];   // Type = คลังที่สินค้าตัวนี้อยู่ (เป็นส่วนหนึ่งของ PK)
// คืน { fields, errs } — ค่าที่ไม่อยู่ใน whitelist ถูกทิ้งเงียบๆ, ค่าว่าง/null = สั่งล้างเป็น NULL
function cleanTeamFields(input) {
  const out = {}, errs = [];
  for (const [k, raw] of Object.entries(input || {})) {
    const def = TEAM_FIELDS[k]; if (!def) continue;
    if (raw === null || raw === '' || raw === undefined) { out[k] = null; continue; }
    if (def.type === 'num') {
      const v = Number(raw);
      if (!isFinite(v)) { errs.push(`${def.label}: ไม่ใช่ตัวเลข`); continue; }
      if (v < def.min || v > def.max) { errs.push(`${def.label}: ต้องอยู่ระหว่าง ${def.min}–${def.max}`); continue; }
      out[k] = v;
    } else if (def.type === 'enum') {
      const v = String(raw).trim();
      if (!def.values.includes(v)) { errs.push(`${def.label}: ต้องเป็น ${def.values.join(' / ')}`); continue; }
      out[k] = v;
    } else {
      const v = String(raw).trim();
      if (v.length > def.max) { errs.push(`${def.label}: ยาวเกิน ${def.max} ตัวอักษร`); continue; }
      out[k] = v === '' ? null : v;
    }
  }
  return { fields: out, errs };
}
// แก้ SKU เดียว · body: { fields: {...}, whs: 'EKW'|'TLH'|'Both'|'PHM' }
// ส่ง whs มาด้วยได้ = "ย้าย Type" ซึ่งเป็นการเปลี่ยน PK จริงๆ จึงต้องย้าย sku_settings/sku_media ตาม
// (sku_groups และ sku_lots ไม่มีคอลัมน์ whs จึงไม่ต้องย้าย)
app.put('/api/items/:company/:whs/:code/fields', requirePlanner, async c => {
  await ensureForecastCols(c.env);
  const company = c.req.param('company'), whs = c.req.param('whs'), code = c.req.param('code');
  const body = await c.req.json();
  const { fields, errs } = cleanTeamFields(body.fields);
  if (errs.length) return c.json({ error: errs.join(' · ') }, 400);
  const cols = Object.keys(TEAM_FIELDS).join(', ');
  const before = await c.env.DB.prepare(`SELECT whs, ${cols} FROM items WHERE company = ? AND whs = ? AND code = ?`).bind(company, whs, code).first();
  if (!before) return c.json({ error: 'ไม่พบ SKU นี้ (อาจถูกย้าย Type ไปแล้ว ลองรีเฟรชหน้า)' }, 404);

  const newWhs = (body.whs === undefined || body.whs === null || body.whs === '') ? whs : String(body.whs).trim();
  if (newWhs !== whs) {
    if (!WHS_VALUES.includes(newWhs)) return c.json({ error: `Type ต้องเป็น ${WHS_VALUES.join(' / ')}` }, 400);
    const clash = await c.env.DB.prepare('SELECT 1 AS x FROM items WHERE company = ? AND whs = ? AND code = ?').bind(company, newWhs, code).first();
    // ชนกับแถวที่มีอยู่แล้ว = รหัสเดียวกันถูกแยกเป็น 2 แถวตาม Type — ต้องให้คนตัดสินใจเองว่าจะรวมยังไง ห้ามเขียนทับเงียบๆ
    if (clash) return c.json({ error: `มีแถว ${code} ที่ Type = ${newWhs} อยู่แล้วในบริษัทนี้ — ระบบไม่รวมแถวให้เอง` }, 409);
  }

  const ts = nowISO(), team = c.get('session').team;
  const sets = Object.keys(fields).map(k => `${k} = ?`), args = Object.values(fields);
  if (newWhs !== whs) { sets.push('whs = ?'); args.push(newWhs); }
  sets.push('updated_at = ?'); args.push(ts);
  await c.env.DB.prepare(`UPDATE items SET ${sets.join(', ')} WHERE company = ? AND whs = ? AND code = ?`).bind(...args, company, whs, code).run();
  if (newWhs !== whs) {
    for (const t of ['sku_settings', 'sku_media', 'sku_notes']) {
      try { await c.env.DB.prepare(`UPDATE ${t} SET whs = ? WHERE company = ? AND whs = ? AND code = ?`).bind(newWhs, company, whs, code).run(); } catch {}
    }
  }
  // เก็บ "ค่าเดิม → ค่าใหม่" เฉพาะช่องที่เปลี่ยนจริง ลง activity_log — ทุกตัวเลขในระบบต้องบอกที่มาที่ไปได้
  const diff = {};
  for (const [k, v] of Object.entries(fields)) { const old = before[k] ?? null; if (String(old ?? '') !== String(v ?? '')) diff[k] = [old, v]; }
  if (newWhs !== whs) diff.whs = [whs, newWhs];
  await log(c.env, c, team, 'SKU_FIELDS', `${company}/${newWhs}/${code}`, { changed: diff });
  return c.json({ ok: true, fields, whs: newWhs, changed: Object.keys(diff), moved: newWhs !== whs });
});
// แก้หลาย SKU พร้อมกัน · body: { keys: [{company, whs, code}, …], fields: {...} }
// **ไม่รองรับเปลี่ยน Type** — เพราะเป็นการย้าย PK ที่ชนกันได้ ต้องทำทีละตัวผ่าน endpoint ข้างบน
app.post('/api/items/fields-bulk', requirePlanner, async c => {
  await ensureForecastCols(c.env);
  const body = await c.req.json();
  const { fields, errs } = cleanTeamFields(body.fields);
  if (errs.length) return c.json({ error: errs.join(' · ') }, 400);
  if (!Object.keys(fields).length) return c.json({ error: 'ไม่ได้เลือกค่าที่จะเปลี่ยน' }, 400);
  const keys = (Array.isArray(body.keys) ? body.keys : []).filter(k => k && k.code && k.whs);
  if (!keys.length) return c.json({ error: 'ไม่ได้เลือก SKU' }, 400);
  if (keys.length > 3000) return c.json({ error: 'เลือกได้ไม่เกิน 3,000 รายการต่อครั้ง' }, 400);
  const ts = nowISO(), team = c.get('session').team;
  const sets = Object.keys(fields).map(k => `${k} = ?`).join(', ');
  const stmt = c.env.DB.prepare(`UPDATE items SET ${sets}, updated_at = ? WHERE company = ? AND whs = ? AND code = ?`);
  const vals = Object.values(fields);
  let touched = 0, batch = [];
  const flush = async () => {
    if (!batch.length) return;
    const res = await c.env.DB.batch(batch.splice(0, batch.length));
    for (const r of res) touched += (r?.meta?.changes ?? 0);   // นับแถวที่เปลี่ยนจริง ไม่ใช่จำนวนที่ส่งไป
  };
  for (const k of keys) {
    batch.push(stmt.bind(...vals, ts, k.company || 'SLC', String(k.whs), String(k.code)));
    if (batch.length >= 60) await flush();
  }
  await flush();
  await log(c.env, c, team, 'SKU_FIELDS_BULK', `${keys[0].company || 'SLC'}/*`, {
    fields, requested: keys.length, updated: touched,
    codes: keys.slice(0, 40).map(k => `${k.whs}/${k.code}`), truncated: keys.length > 40 });
  return c.json({ ok: true, requested: keys.length, updated: touched, fields });
});

// นำเข้าเพดานคลัง/MOQ/ขนาดบรรจุ ทีละแถว (ค่าต่างกันรายตัว) · body: { rows: [{company, whs, code, fields:{...}}] } (5 พ.ย. 2569 · หน้า Auto PR/PO)
// ใช้ whitelist เดียวกับ /fields-bulk (TEAM_FIELDS) · ไม่รองรับเปลี่ยน Type · ไม่ล้างค่า (null/ว่างถูกข้าม)
app.post('/api/items/fields-import', requirePlanner, async c => {
  await ensureForecastCols(c.env);
  const body = await c.req.json();
  const rows = Array.isArray(body.rows) ? body.rows : [];
  if (!rows.length) return c.json({ error: 'ไม่มีแถวให้นำเข้า' }, 400);
  if (rows.length > 1000) return c.json({ error: 'นำเข้าได้ไม่เกิน 1,000 แถวต่อครั้ง' }, 400);
  const OK = new Set(['whs_max', 'moq', 'pack_qty']);
  const ts = nowISO(), team = c.get('session').team;
  let batch = [], touched = 0, bad = 0; const sample = [];
  const flush = async () => { if (!batch.length) return; const res = await c.env.DB.batch(batch.splice(0, batch.length)); for (const r of res) touched += (r?.meta?.changes ?? 0); };
  for (const r of rows) {
    if (!r || !r.code || !r.whs) { bad++; continue; }
    const pick = {}; for (const [k, v] of Object.entries(r.fields || {})) if (OK.has(k) && v !== null && v !== '' && v !== undefined) pick[k] = v;
    const { fields, errs } = cleanTeamFields(pick);
    if (errs.length || !Object.keys(fields).length) { bad++; continue; }
    const sets = Object.keys(fields).map(k => `${k} = ?`).join(', ');
    batch.push(c.env.DB.prepare(`UPDATE items SET ${sets}, updated_at = ? WHERE company = ? AND whs = ? AND code = ?`).bind(...Object.values(fields), ts, r.company || 'SLC', String(r.whs), String(r.code)));
    if (sample.length < 40) sample.push(`${r.whs}/${r.code}:${JSON.stringify(fields)}`);
    if (batch.length >= 60) await flush();
  }
  await flush();
  await log(c.env, c, team, 'SKU_FIELDS_IMPORT', `${rows[0].company || 'SLC'}/*`, { requested: rows.length, updated: touched, skipped: bad, sample, truncated: rows.length > 40 });
  return c.json({ ok: true, requested: rows.length, updated: touched, skipped: bad });
});

// ---------- substitute groups ----------
// PUT body: { codes: [codeB, codeC] }  -> link this SKU with the given SKUs (merges groups). Empty codes = remove this SKU from its group.
app.put('/api/items/:company/:whs/:code/subs', requirePlanner, async c => {
  const company = c.req.param('company');
  const code = c.req.param('code'); const body = await c.req.json(); const codes = [...new Set([code, ...(body.codes || [])].filter(Boolean))];
  const team = c.get('session').team; const ts = nowISO();
  if (codes.length <= 1) {
    await c.env.DB.prepare('DELETE FROM sku_groups WHERE company = ? AND code = ?').bind(company, code).run();
    await log(c.env, c, team, 'SUBS_UPDATE', `${company}/${c.req.param('whs')}/${code}`, { codes: [] });
    return c.json({ ok: true, group: null });
  }
  const q = codes.map(() => '?').join(',');
  const own = await c.env.DB.prepare('SELECT group_id FROM sku_groups WHERE company = ? AND code = ?').bind(company, code).first();
  const existing = (await c.env.DB.prepare(`SELECT DISTINCT group_id FROM sku_groups WHERE company = ? AND code IN (${q})`).bind(company, ...codes).all()).results.map(r => r.group_id);
  const gid = existing[0] || ('g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
  const stmts = [];
  // members of this SKU's previous group that are no longer listed are unlinked
  if (own?.group_id) stmts.push(c.env.DB.prepare(`DELETE FROM sku_groups WHERE company = ? AND group_id = ? AND code NOT IN (${q})`).bind(company, own.group_id, ...codes));
  if (existing.length > 1) stmts.push(c.env.DB.prepare(`UPDATE sku_groups SET group_id = ? WHERE company = ? AND group_id IN (${existing.map(() => '?').join(',')})`).bind(gid, company, ...existing));
  // the current SKU is being re-defined: drop it from the old group, then add every listed code to gid
  for (const cd of codes) stmts.push(c.env.DB.prepare('INSERT INTO sku_groups (company, code, group_id, updated_by, updated_at) VALUES (?,?,?,?,?) ON CONFLICT(company, code) DO UPDATE SET group_id = excluded.group_id, updated_by = excluded.updated_by, updated_at = excluded.updated_at').bind(company, cd, gid, team, ts));
  await c.env.DB.batch(stmts);
  await log(c.env, c, team, 'SUBS_UPDATE', `${company}/${c.req.param('whs')}/${code}`, { codes, group: gid });
  return c.json({ ok: true, group: gid });
});
app.delete('/api/items/:company/:whs/:code/subs', requirePlanner, async c => {
  const company = c.req.param('company'), code = c.req.param('code');
  await c.env.DB.prepare('DELETE FROM sku_groups WHERE company = ? AND code = ?').bind(company, code).run();
  await log(c.env, c, c.get('session').team, 'SUBS_UPDATE', `${company}/${c.req.param('whs')}/${code}`, { codes: [] });
  return c.json({ ok: true });
});

// ---------- media (photo + size) ----------
app.get('/api/items/:company/:whs/:code/media', async c => {
  const row = await c.env.DB.prepare('SELECT image, dims, updated_by, updated_at FROM sku_media WHERE company = ? AND whs = ? AND code = ?').bind(c.req.param('company'), c.req.param('whs'), c.req.param('code')).first();
  return c.json(row || { image: null, dims: null });
});
app.put('/api/items/:company/:whs/:code/media', requirePlanner, async c => {
  const company = c.req.param('company'), whs = c.req.param('whs'), code = c.req.param('code');
  const body = await c.req.json();
  if (body.image && (!/^data:image\/(jpeg|png|webp);base64,/.test(body.image) || body.image.length > 400000)) return c.json({ error: 'รูปใหญ่เกินไป (จำกัด ~300KB หลังย่อ)' }, 400);
  const team = c.get('session').team;
  await c.env.DB.prepare(`INSERT INTO sku_media (company, whs, code, image, dims, updated_by, updated_at) VALUES (?,?,?,?,?,?,?)
     ON CONFLICT(company, whs, code) DO UPDATE SET image = COALESCE(excluded.image, sku_media.image), dims = excluded.dims, updated_by = excluded.updated_by, updated_at = excluded.updated_at`)
    .bind(company, whs, code, body.image || null, body.dims || null, team, nowISO()).run();
  if (body.image === '' ) await c.env.DB.prepare('UPDATE sku_media SET image = NULL WHERE company = ? AND whs = ? AND code = ?').bind(company, whs, code).run();
  await log(c.env, c, team, 'SKU_MEDIA', `${company}/${whs}/${code}`, { image: body.image ? 'updated' : body.image === '' ? 'removed' : 'unchanged', dims: body.dims || null });
  return c.json({ ok: true });
});

// ---------- 🖼 รูปสินค้าจาก Odoo (บอทส่ง · 23 ก.ย. 2569) ----------
// เจ้าของ: "ฉันเห็นใน odoo มันมีรูปด้วย เอารูปมาใส่ได้ไหม" → บอท Auto_Approve_Odoo (odoo/image_sync.py) ดึงรูปสินค้า (product.image_*)
// หรือรูปที่แนบในใบรับของ (ir.attachment ของ stock.picking) มาใส่ให้ **เฉพาะ SKU ที่ยังไม่มีรูป** — ไม่ทับรูปที่ทีมอัปโหลดเอง
// สายงาน: GET /api/import/sku-images/missing?company=SLC → รายชื่อรหัสที่ยังไม่มีรูป → บอทดึงจาก Odoo (ย่อ ≤360px ผ่าน /web/image ของ Odoo)
//         → POST /api/import/sku-images {company, rows:[{code, image(dataURL), src, dims?}]} → sku_media ทุกแถว whs ของรหัสนั้นที่ยังไม่มีรูป
// โควตา D1: เขียนเฉพาะแถวที่ยังไม่มีรูป (ครั้งแรกหลักร้อย–พัน จากนั้นวันละไม่กี่แถว) · บอทจำกัด max_per_run เอง
app.get('/api/import/sku-images/missing', async c => {
  const company = String(c.req.query('company') || 'SLC');
  const all = c.req.query('all') === '1';   // ปกติเอาเฉพาะ ACTIVE (ของที่ INACTIVE ไม่ต้องเสียโควตาไปหารูป)
  const rows = (await c.env.DB.prepare(`SELECT i.code, i.inv_id, i.name, GROUP_CONCAT(i.whs) AS whs
      FROM items i LEFT JOIN sku_media m ON m.company = i.company AND m.whs = i.whs AND m.code = i.code
      WHERE i.company = ? AND m.image IS NULL ${all ? '' : "AND (i.active IS NULL OR i.active = '' OR i.active LIKE 'ACTIVE%')"}
      GROUP BY i.code`).bind(company).all()).results || [];
  return c.json({ company, n: rows.length, rows: rows.map(r => ({ code: r.code, inv_id: r.inv_id, name: r.name, whs: String(r.whs || '').split(',') })) });
});
app.post('/api/import/sku-images', requirePlanner, async c => {
  const body = await c.req.json().catch(() => ({}));
  const company = String(body.company || 'SLC');
  const rows = (Array.isArray(body.rows) ? body.rows : []).filter(r => r && r.code && typeof r.image === 'string');
  if (rows.length > 200) return c.json({ error: 'ส่งได้ครั้งละไม่เกิน 200 รูป' }, 400);
  const bad = rows.find(r => !/^data:image\/(jpeg|png|webp|gif);base64,/.test(r.image) || r.image.length > 400000);
  if (bad) return c.json({ error: `รูปของ ${bad.code} ไม่ใช่ data:image หรือใหญ่เกิน 400KB` }, 400);
  const team = c.get('session').team, ts = nowISO();
  let written = 0, skipped = 0, unknown = 0;
  const stmt = c.env.DB.prepare(`INSERT INTO sku_media (company, whs, code, image, dims, updated_by, updated_at) VALUES (?,?,?,?,?,?,?)
     ON CONFLICT(company, whs, code) DO UPDATE SET image = excluded.image, updated_by = excluded.updated_by, updated_at = excluded.updated_at
     WHERE sku_media.image IS NULL`);                // มีรูปอยู่แล้ว (ทีมใส่เอง) = ไม่แตะ
  for (let i = 0; i < rows.length; i += 25) {
    const part = rows.slice(i, i + 25);
    const codes = part.map(r => r.code);
    const whsRows = (await c.env.DB.prepare(`SELECT i.whs, i.code, (m.image IS NOT NULL) AS has FROM items i
        LEFT JOIN sku_media m ON m.company = i.company AND m.whs = i.whs AND m.code = i.code
        WHERE i.company = ? AND i.code IN (${codes.map(() => '?').join(',')})`).bind(company, ...codes).all()).results || [];
    const binds = [];
    for (const r of part) {
      const targets = whsRows.filter(w => w.code === r.code);
      if (!targets.length) { unknown++; continue; }
      for (const w of targets) {
        if (w.has) { skipped++; continue; }
        binds.push(stmt.bind(company, w.whs, r.code, r.image, r.dims ? String(r.dims).slice(0, 200) : null, `Odoo (${String(r.src || 'product').slice(0, 30)}) · ${team}`, ts));
      }
    }
    if (binds.length) {
      const res = await c.env.DB.batch(binds);
      written += res.reduce((a, x) => a + (x.meta?.changes || 0), 0);
    }
  }
  if (body.final !== false) await log(c.env, c, team, 'SKU_IMAGES_IMPORT', company, { rows: rows.length, written, skipped, unknown, note: body.note || '' });
  return c.json({ ok: true, company, rows: rows.length, written, skipped, unknown });
});

// ---------- image search (Google Programmable Search) + fetch proxy ----------
app.get('/api/config', c => c.json({ imageSearch: !!(c.env.GOOGLE_CSE_KEY && c.env.GOOGLE_CSE_CX) }));
app.get('/api/image-search', requirePlanner, async c => {
  if (!c.env.GOOGLE_CSE_KEY || !c.env.GOOGLE_CSE_CX) return c.json({ error: 'no-key', message: 'ยังไม่ได้ตั้งค่า GOOGLE_CSE_KEY / GOOGLE_CSE_CX (ดูหน้า ตั้งค่า)' }, 400);
  const q = (c.req.query('q') || '').slice(0, 200); if (!q) return c.json([]);
  const u = new URL('https://www.googleapis.com/customsearch/v1');
  u.search = new URLSearchParams({ key: c.env.GOOGLE_CSE_KEY, cx: c.env.GOOGLE_CSE_CX, q, searchType: 'image', num: '8', safe: 'active', imgSize: 'medium' }).toString();
  const r = await fetch(u); const j = await r.json().catch(() => ({}));
  if (!r.ok) return c.json({ error: 'search-failed', message: j.error?.message || r.statusText }, r.status === 429 ? 429 : 502);
  return c.json((j.items || []).map(i => ({ thumb: i.image?.thumbnailLink, url: i.link, title: i.title, w: i.image?.width, h: i.image?.height, site: i.displayLink })));
});
app.get('/api/fetch-image', requirePlanner, async c => {
  const url = c.req.query('url') || '';
  if (!/^https?:\/\//.test(url)) return c.json({ error: 'bad url' }, 400);
  const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; SLC-DemandPlanning/1.0)', accept: 'image/*' }, cf: { cacheTtl: 3600 } });
  const ct = r.headers.get('content-type') || '';
  if (!r.ok || !ct.startsWith('image/')) return c.json({ error: 'not an image', status: r.status, ct }, 502);
  const len = +(r.headers.get('content-length') || 0); if (len > 8e6) return c.json({ error: 'too large' }, 413);
  return new Response(r.body, { headers: { 'content-type': ct, 'cache-control': 'private, max-age=600' } });
});

// ---------- logs / imports ----------
app.get('/api/logs', requirePlanner, async c => {
  const limit = Math.min(+c.req.query('limit') || 200, 1000);
  const rows = (await c.env.DB.prepare('SELECT * FROM activity_log ORDER BY id DESC LIMIT ?').bind(limit).all()).results || [];
  return c.json(rows);
});
app.get('/api/imports', async c => c.json((await c.env.DB.prepare('SELECT * FROM imports ORDER BY id DESC LIMIT 30').all()).results || []));

// ---------- import (chunked upsert) ----------
// body: { source, asOf, months:[...], items:[{...parsed item with usage:[]}], final:boolean, totals:{items} }
const ITEM_COLS = ['company','whs','code','inv_id','name','class','uom','supplier','lt_days','active','sheet_status','pr_po','pr_qty','pr_date','pr_eta','remark','update_note','whs_max',
  'soh_ekw','soh_branch','soh_tlh','soh_tlh_branch','soh_phm','exp_qty','po_out_ekw','po_out_tlh','sheet_avg','sheet_total_months','cost','moq','mult','capacity','usage_json','updated_at'];
export async function upsertItems(env, items, ts) {
  const sql = `INSERT INTO items (${ITEM_COLS.join(',')}) VALUES (${ITEM_COLS.map(() => '?').join(',')})
    ON CONFLICT(company, whs, code) DO UPDATE SET ` + ITEM_COLS.filter(k => !['company', 'whs', 'code'].includes(k)).map(k => `${k} = excluded.${k}`).join(', ');
  const stmt = env.DB.prepare(sql);
  let done = 0;
  for (let i = 0; i < items.length; i += 80) {
    const batch = items.slice(i, i + 80).map(it => stmt.bind(...ITEM_COLS.map(k => {
      if (k === 'usage_json') return JSON.stringify(it.usage || []);
      if (k === 'updated_at') return ts;
      if (k === 'company') return it.company || 'SLC';   // แถวเก่า/ไฟล์ SLC ที่ไม่ได้ระบุ = SLC เสมอ
      const v = it[k]; return v === undefined || v === '' ? null : v;
    })));
    await env.DB.batch(batch); done += batch.length;
  }
  return done;
}
export async function saveImportMeta(env, { source, team, asOf, months, items, note, company }) {
  const ts = nowISO();
  // เดือนของแต่ละบริษัทไม่เท่ากัน (SLC 12 เดือน, Lumie เพิ่งเริ่มเก็บ) — เก็บแยกไว้ใน settings.monthsBy
  // เพื่อให้กราฟ/heatmap ใช้ label ของบริษัทนั้นจริงๆ · settings.months (ตัวเดิม) ยังเก็บของ import ล่าสุดไว้เหมือนเดิม
  const prev = await getSettings(env);
  const monthsBy = { ...(prev.monthsBy || {}), [company || 'SLC']: months || [] };
  await env.DB.batch([
    env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind('months', JSON.stringify(months || [])),
    env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind('monthsBy', JSON.stringify(monthsBy)),
    env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind('asOf', JSON.stringify(asOf || ts.slice(0, 10))),
    env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind('lastImport', JSON.stringify({ ts, source, team, items })),
    env.DB.prepare('INSERT INTO imports (ts, source, team, items, usage_rows, months, note) VALUES (?,?,?,?,?,?,?)').bind(ts, source, team, items, (items || 0) * (months?.length || 0), JSON.stringify(months || []), note || ''),
  ]);
}
const FIXUP_SQL = t => `UPDATE OR IGNORE ${t} SET whs = (SELECT i.whs FROM items i WHERE i.company = ${t}.company AND i.code = ${t}.code LIMIT 1)
  WHERE NOT EXISTS (SELECT 1 FROM items i WHERE i.company = ${t}.company AND i.code = ${t}.code AND i.whs = ${t}.whs)
    AND EXISTS (SELECT 1 FROM items i WHERE i.company = ${t}.company AND i.code = ${t}.code)`;
app.post('/api/import', requirePlanner, async c => {
  const body = await c.req.json();
  const ts = nowISO();
  // บริษัทของไฟล์นี้ (SLC / Lumie) — ต้องมาจาก parser เสมอ ถ้าไม่มีถือเป็น SLC (ไฟล์เก่า)
  const company = String(body.company || body.items?.[0]?.company || 'SLC');
  // full refresh: ลบเฉพาะแถวของ "บริษัทนี้" เท่านั้น — ห้ามลบทั้งตาราง ไม่งั้น import ไฟล์ Lumie จะล้างข้อมูล SLC ทิ้ง
  if (body.replace) await c.env.DB.prepare('DELETE FROM items WHERE company = ?').bind(company).run();
  const n = await upsertItems(c.env, body.items || [], ts);
  if (body.final) {
    // keep per-SKU settings / photos attached when a SKU's Type (whs) changed between layouts (e.g. TLH -> Both)
    await c.env.DB.batch([c.env.DB.prepare(FIXUP_SQL('sku_settings')), c.env.DB.prepare(FIXUP_SQL('sku_media'))]);
    const team = c.get('session').team;
    await saveImportMeta(c.env, { source: body.source || 'excel-upload', team, asOf: body.asOf, months: body.months, items: body.totals?.items ?? n, note: body.note, company });
    await log(c.env, c, team, 'IMPORT', body.source || 'excel-upload', { company, items: body.totals?.items ?? n, months: body.months, asOf: body.asOf });
  }
  return c.json({ ok: true, upserted: n });
});
// lightweight partial update: sync PO due-dates from Odoo (Auto_Approve_Odoo export) WITHOUT touching any other
// item column — deliberately NOT reusing upsertItems()/ITEM_COLS full-row upsert, which would null out every
// other field (soh, class, cost, ...) on rows that this export doesn't carry.
// body: { items: [{code, pr_po, pr_qty, pr_date, pr_eta}], note }
// matches by `code` only (not whs) — a PO's ship date isn't warehouse-specific, so both EKW and TLH rows of the
// same product get the same value (documented simplification — see CLAUDE.md 3 ก.ย. 2569 รอบเย็น)
app.post('/api/import/po-dates', requirePlanner, async c => {
  await ensureHotIndexes(c.env);
  const body = await c.req.json();
  const items = Array.isArray(body.items) ? body.items : [];
  const ts = nowISO();
  const stmt = c.env.DB.prepare("UPDATE items SET pr_po = ?, pr_qty = ?, pr_date = ?, pr_eta = ?, updated_at = ? WHERE company = 'SLC' AND code = ?");
  let touched = 0;
  for (let i = 0; i < items.length; i += 80) {
    const batch = items.slice(i, i + 80).map(it => stmt.bind(
      it.pr_po ?? null, it.pr_qty === '' || it.pr_qty === undefined ? null : it.pr_qty,
      it.pr_date || null, it.pr_eta || null, ts, String(it.code || '').trim()));
    const res = await c.env.DB.batch(batch);
    touched += res.reduce((s, r) => s + (r.meta?.changes || 0), 0);
  }
  const team = c.get('session').team;
  await c.env.DB.prepare('INSERT INTO imports (ts, source, team, items, usage_rows, months, note) VALUES (?,?,?,?,?,?,?)')
    .bind(ts, 'odoo-po-dates', team, items.length, 0, '[]', body.note || '').run();
  await log(c.env, c, team, 'IMPORT', 'odoo-po-dates', { codes: items.length, rowsUpdated: touched, note: body.note });
  return c.json({ ok: true, codes: items.length, rowsUpdated: touched });
});
// ============================================================
//  ผู้ขาย / Vendor (18 ก.ย. 2569)
// ============================================================
// แท็บ "🤝 ผู้ขาย" ทำงานได้ทันทีจากข้อมูลที่มีอยู่แล้ว (items.supplier + SOH + PO ค้าง + ต้นทุน)
// ตารางในนี้เก็บเฉพาะ 2 อย่างที่ "ข้อมูลอัตโนมัติไม่มี":
//   ① คะแนนที่ทีมให้เอง (5 ด้าน) ② เงื่อนไขดีล/ส่วนลดของผู้ขาย (เช่น Galderma ลดถ้าสั่งก่อนสิ้นไตรมาส)
// ส่วนประวัติ PR/PO จริงมาจาก Odoo ผ่าน /api/import/vendor-docs (บอทเป็นคนส่ง)
const VENDOR_SCORE_COLS = ['s_delivery', 's_price', 's_quality', 's_service', 's_flex'];
const VENDOR_DEAL_COLS = ['deal_type', 'deal_pct', 'deal_min', 'deal_note', 'deal_until'];
let _vendorReady = false;
async function ensureVendorTables(env) {
  if (_vendorReady) return;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS vendor_scores (
      company TEXT NOT NULL, vendor TEXT NOT NULL,
      s_delivery REAL, s_price REAL, s_quality REAL, s_service REAL, s_flex REAL,
      note TEXT, deal_type TEXT, deal_pct REAL, deal_min REAL, deal_note TEXT, deal_until TEXT,
      updated_by TEXT, updated_at TEXT,
      PRIMARY KEY (company, vendor))`),
    // 1 แถว = 1 ใบ PR/PO · เก็บระดับหัวเอกสาร ไม่เก็บรายบรรทัด (บรรทัดเยอะเกินไปและหน้าเว็บไม่ได้ใช้)
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS vendor_docs (
      company TEXT NOT NULL, kind TEXT NOT NULL, doc_no TEXT NOT NULL,
      vendor TEXT, state TEXT, date_order TEXT, date_planned TEXT, date_done TEXT,
      amount REAL, qty_ordered REAL, qty_received REAL, lines_n INTEGER,
      late_days REAL, on_time INTEGER, updated_at TEXT,
      PRIMARY KEY (company, kind, doc_no))`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_vdocs_vendor ON vendor_docs(company, vendor)'),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_vdocs_date ON vendor_docs(date_order)'),
  ]);
  _vendorReady = true;
}
const vnum = (v, lo, hi) => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v); if (!isFinite(n)) return null;
  return Math.min(hi, Math.max(lo, n));
};
// GET /api/vendors — คะแนน + ดีล + สรุปเอกสาร PR/PO ต่อผู้ขาย (หน้าเว็บรวมกับข้อมูล SKU เอง)
app.get('/api/vendors', async c => {
  await ensureVendorTables(c.env);
  const scores = (await c.env.DB.prepare('SELECT * FROM vendor_scores').all()).results || [];
  let docs = [], agg = [];
  try {
    // ส่งเฉพาะ 24 เดือนล่าสุด — เก่ากว่านั้นไม่ได้ใช้ตัดสินใจ และทำให้ payload บวมเปล่าๆ
    const cut = new Date(Date.now() - 730 * 864e5).toISOString().slice(0, 10);
    docs = (await c.env.DB.prepare(`SELECT company, kind, doc_no, vendor, state, date_order, date_planned, date_done,
      amount, qty_ordered, qty_received, lines_n, late_days, on_time FROM vendor_docs
      WHERE date_order >= ? ORDER BY date_order DESC LIMIT 4000`).bind(cut).all()).results || [];
    agg = (await c.env.DB.prepare(`SELECT company, vendor, kind,
      COUNT(*) AS n, SUM(amount) AS amount,
      SUM(CASE WHEN on_time = 1 THEN 1 ELSE 0 END) AS n_on_time,
      SUM(CASE WHEN on_time IS NOT NULL THEN 1 ELSE 0 END) AS n_rated,
      AVG(CASE WHEN late_days IS NOT NULL THEN late_days END) AS avg_late,
      MAX(date_order) AS last_order
      FROM vendor_docs WHERE date_order >= ? GROUP BY company, vendor, kind`).bind(cut).all()).results || [];
  } catch {}
  const s = await getSettings(c.env);
  return c.json({ scores, docs, agg, vendorMeta: s.vendorMeta || null });
});
// PUT /api/vendors/:company/:vendor — คะแนนและดีลที่ทีมตั้งเอง
app.put('/api/vendors/:company/:vendor', requirePlanner, async c => {
  await ensureVendorTables(c.env);
  const company = decodeURIComponent(c.req.param('company')), vendor = decodeURIComponent(c.req.param('vendor'));
  if (!vendor) return c.json({ error: 'ไม่ได้ระบุผู้ขาย' }, 400);
  const b = await c.req.json();
  const before = await c.env.DB.prepare('SELECT * FROM vendor_scores WHERE company = ? AND vendor = ?').bind(company, vendor).first();
  const vals = {};
  for (const k of VENDOR_SCORE_COLS) vals[k] = vnum(b[k], 0, 5);                 // คะแนน 0–5
  vals.note = b.note ? String(b.note).slice(0, 500) : null;
  vals.deal_type = ['quarter_end', 'month_end', 'always', ''].includes(String(b.deal_type || '')) ? (b.deal_type || null) : null;
  vals.deal_pct = vnum(b.deal_pct, 0, 100);
  vals.deal_min = vnum(b.deal_min, 0, 1e12);
  vals.deal_note = b.deal_note ? String(b.deal_note).slice(0, 500) : null;
  vals.deal_until = b.deal_until ? String(b.deal_until).slice(0, 10) : null;
  const team = c.get('session').team, ts = nowISO();
  const cols = ['company', 'vendor', ...VENDOR_SCORE_COLS, 'note', ...VENDOR_DEAL_COLS, 'updated_by', 'updated_at'];
  const args = [company, vendor, ...VENDOR_SCORE_COLS.map(k => vals[k]), vals.note, ...VENDOR_DEAL_COLS.map(k => vals[k]), team, ts];
  await c.env.DB.prepare(`INSERT INTO vendor_scores (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})
    ON CONFLICT(company, vendor) DO UPDATE SET ${cols.slice(2).map(k => `${k} = excluded.${k}`).join(', ')}`).bind(...args).run();
  const diff = {};
  for (const k of [...VENDOR_SCORE_COLS, 'note', ...VENDOR_DEAL_COLS]) {
    const o = before ? (before[k] ?? null) : null;
    if (String(o ?? '') !== String(vals[k] ?? '')) diff[k] = [o, vals[k]];
  }
  await log(c.env, c, team, 'VENDOR_UPDATE', `${company}/${vendor}`, { changed: diff });
  return c.json({ ok: true, vendor, changed: Object.keys(diff) });
});
// POST /api/import/vendor-docs — ประวัติ PR/PO จาก Odoo (บอท Auto_Approve_Odoo เป็นคนส่ง)
// body: { company, rows:[{kind, doc_no, vendor, state, date_order, date_planned, date_done, amount,
//                        qty_ordered, qty_received, lines_n, late_days, on_time}], replace, final, totals, note }
app.post('/api/import/vendor-docs', requirePlanner, async c => {
  await ensureVendorTables(c.env);
  const body = await c.req.json();
  const company = String(body.company || 'SLC');
  const rows = Array.isArray(body.rows) ? body.rows : [];
  const ts = nowISO();
  // replace = แทนที่ทั้งชุดต่อบริษัท (ใบที่ถูกลบใน Odoo ต้องหายจาก dp ด้วย)
  // mode: 'upsert' (21 ก.ย. 2569) = ไม่ลบ · เขียนเฉพาะใบใหม่/ค่าเปลี่ยน — กันโควตาเขียน D1 (vendor_docs มีดัชนี 3 ตัว
  // ลบ+ใส่ทั้งชุดทุกวัน = หลายหมื่นแถว) · บอทส่ง replace สัปดาห์ละครั้งพอให้ใบที่ถูกลบหายไป
  const upsertOnly = body.mode === 'upsert';
  if (body.replace && !upsertOnly) await c.env.DB.prepare('DELETE FROM vendor_docs WHERE company = ?').bind(company).run();
  const cols = ['company', 'kind', 'doc_no', 'vendor', 'state', 'date_order', 'date_planned', 'date_done',
    'amount', 'qty_ordered', 'qty_received', 'lines_n', 'late_days', 'on_time', 'updated_at'];
  const valCols = cols.slice(3, -1);   // ไม่นับ updated_at — ไม่งั้นทุกแถว "เปลี่ยน" ทุกวัน
  const stmt = c.env.DB.prepare(`INSERT INTO vendor_docs (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})
    ON CONFLICT(company, kind, doc_no) DO UPDATE SET ${cols.slice(3).map(k => `${k} = excluded.${k}`).join(', ')}
    WHERE ${valCols.map(k => `vendor_docs.${k} IS NOT excluded.${k}`).join(' OR ')}`);
  const num = v => (v === undefined || v === null || v === '' || isNaN(v)) ? null : +v;
  let n = 0, changed = 0;
  for (let i = 0; i < rows.length; i += 60) {
    const res = await c.env.DB.batch(rows.slice(i, i + 60).map(r => stmt.bind(
      company, String(r.kind || 'PO'), String(r.doc_no || ''), r.vendor || null, r.state || null,
      r.date_order || null, r.date_planned || null, r.date_done || null,
      num(r.amount), num(r.qty_ordered), num(r.qty_received), num(r.lines_n), num(r.late_days),
      r.on_time === null || r.on_time === undefined ? null : (r.on_time ? 1 : 0), ts)));
    changed += (res || []).reduce((a, x) => a + (x?.meta?.changes || 0), 0);
    n += Math.min(60, rows.length - i);
  }
  if (body.final) {
    const team = c.get('session').team;
    const s = await getSettings(c.env);
    const vendorMeta = { ...(s.vendorMeta || {}), [company]: { ts, rows: body.totals?.rows ?? n, months: body.months || null, team } };
    await c.env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
      .bind('vendorMeta', JSON.stringify(vendorMeta)).run();
    await c.env.DB.prepare('INSERT INTO imports (ts, source, team, items, usage_rows, months, note) VALUES (?,?,?,?,?,?,?)')
      .bind(ts, 'odoo-vendor-docs', team, body.totals?.rows ?? n, 0, '[]', body.note || '').run();
    await log(c.env, c, team, 'IMPORT', 'odoo-vendor-docs', { company, rows: body.totals?.rows ?? n, mode: upsertOnly ? 'upsert' : 'replace', changed, note: body.note });
  }
  return c.json({ ok: true, rows: n, changed, mode: upsertOnly ? 'upsert' : 'replace' });
});

// ============================================================
//  💵 ราคาซื้อรายบรรทัด PO ต่อสินค้า/ผู้ขาย (22 ก.ย. 2569)
// ============================================================
// เจ้าของ: "ตอนกดดู SKU ใน Vendor ขอโชว์ราคาว่าผู้ขายนี้ขายเท่าไร ดูแนวโน้มขึ้น/ลง/คงที่ และเลือกดู เฉลี่ย/สูงสุด/มัธยฐาน/ต่ำสุด"
// vendor_docs เก็บแค่รายใบ (ไม่มีราคาต่อสินค้า) · items.cost_po มีแค่ใบล่าสุด → ต้องมีตารางรายบรรทัด
// 1 แถว = 1 บรรทัด PO (state purchase/done) · key = code ถ้ามี ไม่มีใช้ inv_id (Lumie ไม่มี ref_old_id) — ดัชนีเดียว (company, key)
// unit = price_subtotal ÷ product_uom_qty (ต่อหน่วยสินค้า ไม่รวม VAT) ตรรกะเดียวกับต้นทุน "PO ล่าสุด" ใน master_sync
// กันโควตาเขียน: upsert ด้วย WHERE ค่าเปลี่ยนจริง · บอทส่งเฉพาะบรรทัดใหม่/แก้ (write_date) · ไม่มี DELETE ทั้งชุด
let _priceReady = false;
// ============================================================
//  📚 แค็ตตาล็อกสินค้าทั้งหมดจาก Odoo (20 ต.ค. 2569) — ช่องค้นหาหน้า SKU ค้นเจอสินค้าที่ไม่มีสต็อก/ยอดใช้ (ซึ่งไม่มีแถวใน items)
// ============================================================
// เจ้าของ: "SKU ไม่ครบ ค้นรหัส/ชื่อไม่เจอ (Lafullan)" — บอทส่งแค่รหัส+ชื่อ (ไม่สร้าง SKU) · ไม่แตะ items
// ============================================================
//  📅 ยอดเบิกเดือนปัจจุบันถึงวันนี้ (MTD) — กราฟรายเดือนใน drawer (21 ต.ค. 2569)
// ============================================================
// เจ้าของ: "trend สุดแค่กันยายน ตอนนี้ตุลาคมแล้ว — ขอ Actual กับ Forecast เต็มเดือน" · บอทส่งแยกจาก usage_json (ไม่ปน AVG/ROP)
let _mtdReady = false;
async function ensureMtdTable(env) {
  if (_mtdReady) return;
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS usage_mtd (company TEXT NOT NULL, code TEXT NOT NULL, inv_id TEXT, month TEXT, asof TEXT, qty REAL, updated_at TEXT, PRIMARY KEY (company, code))`).run();
  _mtdReady = true;
}
app.post('/api/import/mtd', requirePlanner, async c => {
  await ensureMtdTable(c.env);
  const body = await c.req.json().catch(() => ({}));
  const company = String(body.company || 'SLC'), month = String(body.month || '').slice(0, 7), asof = String(body.asof || '').slice(0, 10);
  const rows = (Array.isArray(body.rows) ? body.rows : []).filter(r => r && r.code && isFinite(+r.qty));
  const ts = nowISO();
  if (body.replace) await c.env.DB.prepare('DELETE FROM usage_mtd WHERE company = ?').bind(company).run();
  const st = c.env.DB.prepare('INSERT INTO usage_mtd (company, code, inv_id, month, asof, qty, updated_at) VALUES (?,?,?,?,?,?,?) ON CONFLICT(company, code) DO UPDATE SET inv_id = excluded.inv_id, month = excluded.month, asof = excluded.asof, qty = excluded.qty, updated_at = excluded.updated_at');
  for (let i = 0; i < rows.length; i += 80)
    await c.env.DB.batch(rows.slice(i, i + 80).map(r => st.bind(company, String(r.code).trim(), r.inv_id ? String(r.inv_id).trim() : null, month, asof, +r.qty, ts)));
  return c.json({ ok: true, rows: rows.length });
});
// GET /api/items/:company/:whs/:code/mtd?inv= → { month, asof, qty } หรือ null (ยังไม่เคยส่ง) · ส่ง qty 0 ถ้าบอทส่งแล้วแต่ SKU นี้ไม่มีการเบิกเดือนนี้
app.get('/api/items/:company/:whs/:code/mtd', async c => {
  const company = c.req.param('company'), code = c.req.param('code'), inv = c.req.query('inv') || '';
  try {
    await ensureMtdTable(c.env);
    const meta = await c.env.DB.prepare('SELECT month, asof FROM usage_mtd WHERE company = ? ORDER BY updated_at DESC LIMIT 1').bind(company).first();
    if (!meta) return c.json(null);
    const r = await c.env.DB.prepare("SELECT qty FROM usage_mtd WHERE company = ? AND (code = ? OR (inv_id != '' AND inv_id = ?)) LIMIT 1").bind(company, code, inv).first();
    return c.json({ month: meta.month, asof: meta.asof, qty: r ? +r.qty : 0 });
  } catch { return c.json(null); }
});
// ============================================================
//  📆 ยอดเบิกรายวันต่อ SKU (6 พ.ย. 2569) — กราฟรายสัปดาห์/รายวันใน drawer (กดจากแท่งเดือนเพื่อเจาะลง)
// ============================================================
// เจ้าของ: "เพิ่มกราฟรายสัปดาห์และรายวัน แบบ interactive กดแท่งเดือน Nov แล้วกรอง WK/วัน ให้เลย" (ตอบคำถาม: ย้อนหลัง 24 เดือน · นิยามเดียวกับรายเดือน)
// บอทส่ง (stock.move.line done → ปลายทางลูกค้า · วันที่ตามเวลาไทย) เฉพาะวันที่มียอด · 1 แถว = (บริษัท, code, วัน)
// replace = ลบวัน ≥ from ของบริษัทนั้นก่อน แล้วใส่ใหม่ (ส่งซ้ำช่วงเดิมได้ ไม่ซ้ำซ้อน) · ไม่แตะ usage รายเดือน/AVG/ROP เลย (ใช้โชว์กราฟอย่างเดียว)
let _dailyReady = false;
async function ensureDailyTable(env) {
  if (_dailyReady) return;
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS usage_daily (company TEXT NOT NULL, code TEXT NOT NULL, inv_id TEXT, d TEXT NOT NULL, qty REAL, PRIMARY KEY (company, code, d))`).run();
  _dailyReady = true;
}
// body: { company, from:'YYYY-MM-DD', replace:bool, rows:[{code, inv_id, days:[[ 'YYYY-MM-DD', qty ], …]}] }
app.post('/api/import/daily', requirePlanner, async c => {
  await ensureDailyTable(c.env);
  const body = await c.req.json().catch(() => ({}));
  const company = String(body.company || 'SLC'), from = String(body.from || '').slice(0, 10);
  const rows = Array.isArray(body.rows) ? body.rows : [];
  if (body.replace) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) return c.json({ error: 'replace ต้องมี from (YYYY-MM-DD)' }, 400);
    await c.env.DB.prepare('DELETE FROM usage_daily WHERE company = ? AND d >= ?').bind(company, from).run();
  }
  const st = c.env.DB.prepare('INSERT INTO usage_daily (company, code, inv_id, d, qty) VALUES (?,?,?,?,?) ON CONFLICT(company, code, d) DO UPDATE SET inv_id = excluded.inv_id, qty = excluded.qty');
  let n = 0, batch = [];
  for (const r of rows) {
    if (!r || !r.code || !Array.isArray(r.days)) continue;
    const code = String(r.code).trim(), inv = r.inv_id ? String(r.inv_id).trim() : null;
    for (const dq of r.days) {
      const d = String(dq?.[0] || '').slice(0, 10), q = +dq?.[1];
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !isFinite(q)) continue;
      batch.push(st.bind(company, code, inv, d, q)); n++;
      if (batch.length >= 400) await c.env.DB.batch(batch.splice(0, batch.length));
    }
  }
  if (batch.length) await c.env.DB.batch(batch);
  _newSku = null;
  if (!body.quiet) await log(c.env, c, c.get('session').team, 'IMPORT_DAILY', company, { rows: rows.length, days: n, from, replace: !!body.replace, note: body.note });
  return c.json({ ok: true, codes: rows.length, days: n });
});
// GET /api/items/:company/:whs/:code/daily?inv= → { has, asof, rows:[[d, qty], …] } · has=false = บอทยังไม่เคยส่งรายวันของบริษัทนี้
app.get('/api/items/:company/:whs/:code/daily', async c => {
  const company = c.req.param('company'), code = c.req.param('code'), inv = c.req.query('inv') || '';
  try {
    await ensureDailyTable(c.env);
    const any = await c.env.DB.prepare('SELECT MAX(d) AS mx FROM usage_daily WHERE company = ?').bind(company).first();
    if (!any || !any.mx) return c.json({ has: false, asof: null, rows: [] });
    const rs = await c.env.DB.prepare("SELECT d, SUM(qty) AS q FROM usage_daily WHERE company = ? AND (code = ? OR (inv_id IS NOT NULL AND inv_id != '' AND inv_id = ?)) GROUP BY d ORDER BY d").bind(company, code, inv).all();
    return c.json({ has: true, asof: any.mx, rows: (rs.results || []).map(r => [r.d, +r.q]) });
  } catch { return c.json({ has: false, asof: null, rows: [] }); }
});
// ============================================================
// 🔀 Product Move — ของเข้า/ออกคลังหลัก EKW รายวัน (17 พ.ย. 2569 · เจ้าของ: "ขอกราฟ Product Move แบบ Outgoing กับ Incoming ว่าของเข้า-ออกคลังตอนไหน จำนวนเท่าไร" · ตอบ: ต้องเป็น stock.move จริงจาก Odoo)
// บอท (master_sync.fetch_moves) อ่าน stock.move.line state=done ที่ต้นทางหรือปลายทางเป็น location ขึ้นต้น EKW (ไม่นับ RHO/SHO) ฝั่งเดียว (ย้ายภายใน EKW ไม่นับ)
//   kind: in_po (จากผู้ขาย) · in_tr (โอนเข้าจากคลัง/สาขาอื่น) · in_adj (ปรับยอด/อื่นๆ) · out_use (ออกให้ลูกค้า/ใช้) · out_tr (โอนออกไปสาขา/คลังอื่น) · out_ret (คืนผู้ขาย) · out_adj (ปรับลด/ทิ้ง/อื่นๆ)
// 1 แถว = (บริษัท, code, วัน, kind) · replace = ลบวัน ≥ from ของบริษัทนั้นแล้วใส่ใหม่ · ใช้โชว์กราฟอย่างเดียว ไม่แตะสูตร
let _movesReady = false;
async function ensureMovesTable(env) {
  if (_movesReady) return;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS sku_moves (company TEXT NOT NULL, code TEXT NOT NULL, inv_id TEXT, d TEXT NOT NULL, kind TEXT NOT NULL, qty REAL, PRIMARY KEY (company, code, d, kind))`),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS sku_moves_meta (company TEXT PRIMARY KEY, d_from TEXT, asof TEXT, ts TEXT)'),
  ]);
  _movesReady = true;
}
const MOVE_KINDS = ['in_po', 'in_tr', 'in_adj', 'out_use', 'out_tr', 'out_ret', 'out_adj'];
// body: { company, from, asof, replace, rows:[{code, inv_id, days:[[d, kind, qty], …]}] }
app.post('/api/import/moves', requirePlanner, async c => {
  await ensureMovesTable(c.env);
  const body = await c.req.json().catch(() => ({}));
  const company = String(body.company || 'SLC'), from = String(body.from || '').slice(0, 10);
  const rows = Array.isArray(body.rows) ? body.rows : [];
  if (body.replace) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) return c.json({ error: 'replace ต้องมี from (YYYY-MM-DD)' }, 400);
    await c.env.DB.prepare('DELETE FROM sku_moves WHERE company = ? AND d >= ?').bind(company, from).run();
    await c.env.DB.prepare('INSERT INTO sku_moves_meta (company, d_from, asof, ts) VALUES (?,?,?,?) ON CONFLICT(company) DO UPDATE SET d_from = excluded.d_from, asof = excluded.asof, ts = excluded.ts')
      .bind(company, from, String(body.asof || '').slice(0, 10) || null, new Date().toISOString()).run();
  }
  const st = c.env.DB.prepare('INSERT INTO sku_moves (company, code, inv_id, d, kind, qty) VALUES (?,?,?,?,?,?) ON CONFLICT(company, code, d, kind) DO UPDATE SET inv_id = excluded.inv_id, qty = excluded.qty');
  let n = 0, batch = [];
  for (const r of rows) {
    if (!r || !r.code || !Array.isArray(r.days)) continue;
    const code = String(r.code).trim(), inv = r.inv_id ? String(r.inv_id).trim() : null;
    for (const x of r.days) {
      const d = String(x?.[0] || '').slice(0, 10), k = String(x?.[1] || ''), q = +x?.[2];
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !MOVE_KINDS.includes(k) || !isFinite(q) || !q) continue;
      batch.push(st.bind(company, code, inv, d, k, q)); n++;
      if (batch.length >= 400) await c.env.DB.batch(batch.splice(0, batch.length));
    }
  }
  if (batch.length) await c.env.DB.batch(batch);
  if (!body.quiet) await log(c.env, c, c.get('session').team, 'IMPORT_MOVES', company, { rows: rows.length, n, from, replace: !!body.replace, note: body.note });
  return c.json({ ok: true, codes: rows.length, n });
});
// GET /api/items/:company/:whs/:code/moves?inv= → { has, from, asof, rows:[[d, kind, qty], …] }
app.get('/api/items/:company/:whs/:code/moves', async c => {
  const company = c.req.param('company'), code = c.req.param('code'), inv = c.req.query('inv') || '';
  try {
    await ensureMovesTable(c.env);
    const m = await c.env.DB.prepare('SELECT d_from, asof FROM sku_moves_meta WHERE company = ?').bind(company).first();
    if (!m) return c.json({ has: false, from: null, asof: null, rows: [] });
    const rs = await c.env.DB.prepare("SELECT d, kind, SUM(qty) AS q FROM sku_moves WHERE company = ? AND (code = ? OR (inv_id IS NOT NULL AND inv_id != '' AND inv_id = ?)) GROUP BY d, kind ORDER BY d").bind(company, code, inv).all();
    return c.json({ has: true, from: m.d_from, asof: m.asof, rows: (rs.results || []).map(r => [r.d, r.kind, +r.q]) });
  } catch { return c.json({ has: false, from: null, asof: null, rows: [] }); }
});
let _catReady = false;
async function ensureCatalogTable(env) {
  if (_catReady) return;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS odoo_catalog (company TEXT NOT NULL, code TEXT NOT NULL, inv_id TEXT, name TEXT, updated_at TEXT, PRIMARY KEY (company, code))`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_catalog_inv ON odoo_catalog(company, inv_id)'),
  ]);
  _catReady = true;
}
app.post('/api/import/catalog', requirePlanner, async c => {
  await ensureCatalogTable(c.env);
  const body = await c.req.json().catch(() => ({}));
  const company = String(body.company || 'SLC');
  const rows = (Array.isArray(body.rows) ? body.rows : []).filter(r => r && r.code);
  const ts = nowISO();
  if (body.replace) await c.env.DB.prepare('DELETE FROM odoo_catalog WHERE company = ?').bind(company).run();
  const st = c.env.DB.prepare('INSERT INTO odoo_catalog (company, code, inv_id, name, updated_at) VALUES (?,?,?,?,?) ON CONFLICT(company, code) DO UPDATE SET inv_id = excluded.inv_id, name = excluded.name, updated_at = excluded.updated_at');
  for (let i = 0; i < rows.length; i += 80)
    await c.env.DB.batch(rows.slice(i, i + 80).map(r => st.bind(company, String(r.code).trim(), r.inv_id ? String(r.inv_id).trim() : null, r.name ? String(r.name).slice(0, 300) : null, ts)));
  return c.json({ ok: true, rows: rows.length });
});
// ค้นแค็ตตาล็อก: ?q=…&company=SLC (ว่าง = ทุกบริษัท) → [{company, code, inv_id, name, inDp: null|'ACTIVE'|'INACTIVE'|…}] (สูงสุด 40)
app.get('/api/catalog', async c => {
  const q = String(c.req.query('q') || '').trim().toLowerCase(), company = c.req.query('company') || '';
  if (q.length < 2) return c.json([]);
  try {
    await ensureCatalogTable(c.env);
    const like = '%' + q.replace(/[\\%_]/g, m => '\\' + m) + '%';
    const rows = (await c.env.DB.prepare(`SELECT k.company, k.code, k.inv_id, k.name, i.active AS in_dp FROM odoo_catalog k
      LEFT JOIN items i ON i.company = k.company AND i.code = k.code
      WHERE (? = '' OR k.company = ?) AND (LOWER(k.code) LIKE ? ESCAPE '\\' OR LOWER(COALESCE(k.inv_id,'')) LIKE ? ESCAPE '\\' OR LOWER(COALESCE(k.name,'')) LIKE ? ESCAPE '\\')
      ORDER BY k.company, k.code LIMIT 40`).bind(company, company, like, like, like).all()).results || [];
    return c.json(rows.map(r => ({ company: r.company, code: r.code, inv_id: r.inv_id, name: r.name, inDp: r.in_dp ?? null })));
  } catch { return c.json([]); }
});
let _openPoReady = false;
async function ensureOpenPoTables(env) {
  if (_openPoReady) return;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS open_po_lines (
      id INTEGER PRIMARY KEY AUTOINCREMENT, company TEXT NOT NULL, po TEXT, partner TEXT, code TEXT, inv_id TEXT, product TEXT,
      qty REAL, qty_ordered REAL, qty_received REAL, order_date TEXT, eta TEXT, updated_at TEXT)`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_openpo_co ON open_po_lines(company, code)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS open_po_meta (company TEXT PRIMARY KEY, ts TEXT, rows INTEGER, team TEXT)'),
  ]);
  _openPoReady = true;
}
// ============================================================
// 📦 PO รับของเข้าคลังแล้ว แต่ยังไม่กดรับใน Odoo (27 ต.ค. 2569) — เจ้าของขอ "ปุ่มกดว่า PO นี้รับมาแล้ว จะได้วางแผนถูก"
//   ปัญหา: ของเข้าคลังจริงแล้ว แต่คนไม่กด Receive ใน Odoo → PO ค้างตลอด + SOH ใน Odoo ไม่เพิ่ม → dp เห็น "ของขาด + มี PO รอ" ผิดจากความจริง
//   วิธี: ทีมกดทำเครื่องหมายต่อ "PO × SKU" (ระบุจำนวน/วันที่รับ/ผู้กด) → client ย้ายจำนวนนั้นจาก PO ค้าง ไปเป็นสต็อก "ก่อน" เข้า evaluate()
//        (ไม่แตะสูตร · กฎข้อ 1) · ไม่แก้อะไรใน Odoo · ยกเลิกได้ · เมื่อบอทส่ง open-pos รอบถัดไปแล้ว PO นั้นหลุดจากรายการค้าง (Odoo รับแล้วจริง) → เครื่องหมายหมดอายุเอง
//   ไม่ลบประวัติ: แถวที่ resolved_at มีค่า = เก็บไว้เป็น log (ใครกด · วันไหน · หายเพราะอะไร)
let _poRecvReady = false;
async function ensurePoRecvTable(env) {
  if (_poRecvReady) return;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS po_received (
      id INTEGER PRIMARY KEY AUTOINCREMENT, company TEXT NOT NULL, po TEXT NOT NULL, code TEXT, inv_id TEXT, qty REAL NOT NULL,
      received_date TEXT, note TEXT, author TEXT, team TEXT, marked_at TEXT NOT NULL, resolved_at TEXT, resolved_why TEXT)`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_porecv_co ON po_received(company, resolved_at)'),
  ]);
  _poRecvReady = true;
}
app.get('/api/po-received', async c => {
  await ensurePoRecvTable(c.env);
  const company = c.req.query('company') || '', hist = c.req.query('history') === '1';
  const rows = (await c.env.DB.prepare(`SELECT id, company, po, code, inv_id, qty, received_date, note, author, team, marked_at, resolved_at, resolved_why FROM po_received
    WHERE (? = '' OR company = ?) ${hist ? '' : 'AND resolved_at IS NULL'} ORDER BY id DESC LIMIT ${hist ? 300 : 2000}`).bind(company, company).all()).results || [];
  return c.json(rows);
});
app.post('/api/po-received', requirePlanner, async c => {
  await ensurePoRecvTable(c.env); await ensureOpenPoTables(c.env);
  const b = await c.req.json().catch(() => ({}));
  const company = String(b.company || '').trim(), po = String(b.po || '').trim();
  const code = String(b.code || '').trim(), inv = String(b.inv_id || '').trim();
  let qty = +b.qty;
  if (!company || !po || !(code || inv)) return c.json({ error: 'ระบุ PO / SKU ไม่ครบ' }, 400);
  if (!(qty > 0)) return c.json({ error: 'จำนวนที่รับต้องมากกว่า 0' }, 400);
  const settings = await getSettings(c.env);
  const authors = (settings.global && Array.isArray(settings.global.noteAuthors) && settings.global.noteAuthors.length) ? settings.global.noteAuthors : DEFAULT_SETTINGS.noteAuthors;
  const author = String(b.author || '').trim();
  if (!authors.includes(author)) return c.json({ error: `เลือกชื่อผู้กดก่อน (${authors.join(' / ')})` }, 400);
  // ถ้าบอทส่ง PO ค้างรายบรรทัดมาแล้ว → ต้องมี PO×SKU นี้ค้างอยู่จริง และจำนวนห้ามเกินยอดค้าง
  const hasBot = await c.env.DB.prepare('SELECT 1 AS x FROM open_po_meta WHERE company = ?').bind(company).first();
  if (hasBot) {
    const ln = await c.env.DB.prepare(`SELECT SUM(qty) AS q FROM open_po_lines WHERE company = ? AND po = ? AND qty > 0 AND ((code != '' AND code = ?) OR (inv_id != '' AND inv_id = ?))`).bind(company, po, code, inv).first();
    if (!ln || !(+ln.q > 0)) return c.json({ error: `PO ${po} ไม่มีค้างรับของ SKU นี้ในข้อมูลล่าสุด (อาจรับใน Odoo ไปแล้ว)` }, 400);
    qty = Math.min(qty, +ln.q);
  }
  const rd = /^\d{4}-\d{2}-\d{2}$/.test(String(b.received_date || '')) ? String(b.received_date) : null;
  const note = String(b.note || '').trim().slice(0, 500) || null;
  const team = c.get('session').team, ts = nowISO();
  const prev = await c.env.DB.prepare(`SELECT id FROM po_received WHERE company = ? AND po = ? AND resolved_at IS NULL AND COALESCE(code,'') = ? AND COALESCE(inv_id,'') = ?`).bind(company, po, code, inv).first();
  if (prev) await c.env.DB.prepare('UPDATE po_received SET qty = ?, received_date = ?, note = ?, author = ?, team = ?, marked_at = ? WHERE id = ?').bind(qty, rd, note, author, team, ts, prev.id).run();
  else await c.env.DB.prepare('INSERT INTO po_received (company, po, code, inv_id, qty, received_date, note, author, team, marked_at) VALUES (?,?,?,?,?,?,?,?,?,?)').bind(company, po, code, inv, qty, rd, note, author, team, ts).run();
  await log(c.env, c, team, 'PO_RECEIVED', `${company}/${po}/${code || inv}`, { author, qty, received_date: rd, note, update: !!prev });
  return c.json({ ok: true, qty });
});
app.delete('/api/po-received/:id', requirePlanner, async c => {
  await ensurePoRecvTable(c.env);
  const id = +c.req.param('id'), ts = nowISO(), team = c.get('session').team;
  const row = await c.env.DB.prepare('SELECT company, po, code, inv_id, qty FROM po_received WHERE id = ? AND resolved_at IS NULL').bind(id).first();
  if (!row) return c.json({ error: 'ไม่พบรายการ (อาจถูกยกเลิก/หมดอายุไปแล้ว)' }, 404);
  const author = String(c.req.query('author') || '').slice(0, 60);
  await c.env.DB.prepare('UPDATE po_received SET resolved_at = ?, resolved_why = ? WHERE id = ?').bind(ts, `ยกเลิกโดย ${author || team}`, id).run();
  await log(c.env, c, team, 'PO_RECEIVED_UNDO', `${row.company}/${row.po}/${row.code || row.inv_id}`, { author, qty: row.qty });
  return c.json({ ok: true });
});
// เรียกท้าย /api/import/open-pos: เครื่องหมายที่ PO หลุดจากรายการค้างแล้ว = Odoo รับจริงแล้ว → ปิดเอง (กันนับของซ้ำกับ SOH ที่เพิ่มขึ้นจริง) · ค้างน้อยลง → ลดจำนวนตาม
async function resolvePoReceived(env, company, rows, ts) {
  try {
    await ensurePoRecvTable(env);
    const act = (await env.DB.prepare('SELECT id, po, code, inv_id, qty FROM po_received WHERE company = ? AND resolved_at IS NULL').bind(company).all()).results || [];
    for (const a of act) {
      const ln = rows.filter(r => String(r.po || '') === a.po && ((a.code && String(r.code || '').trim() === a.code) || (a.inv_id && String(r.inv_id || '').trim() === a.inv_id)));
      const q = ln.reduce((t, r) => t + (+r.qty || 0), 0);
      if (!(q > 0)) await env.DB.prepare('UPDATE po_received SET resolved_at = ?, resolved_why = ? WHERE id = ?').bind(ts, 'Odoo รับแล้ว (PO หลุดจากรายการค้าง)', a.id).run();
      else if (a.qty > q) await env.DB.prepare('UPDATE po_received SET qty = ? WHERE id = ?').bind(q, a.id).run();
    }
  } catch (e) { console.error('resolvePoReceived', e); }
}
// POST /api/import/open-pos — บอทส่ง "PO ค้างรับ" รายบรรทัด (ใบรับยังไม่ Done) · body {company, rows:[{po,partner,code,inv_id,product,qty,qty_ordered,qty_received,order_date,eta}], replace}
//   replace = แทนที่ทั้งชุดของบริษัทนั้น (ส่งแถวว่างได้ = ไม่มี PO ค้าง) · ตรรกะเดียวกับหน้า "PO ที่ยังค้างรับ" ของบอท → ตัวเลขตรงกับ Odoo
app.post('/api/import/open-pos', requirePlanner, async c => {
  await ensureOpenPoTables(c.env);
  const body = await c.req.json().catch(() => ({}));
  const company = String(body.company || 'SLC');
  const rows = (Array.isArray(body.rows) ? body.rows : []).filter(r => r && (r.code || r.inv_id) && +r.qty > 0);
  const ts = nowISO();
  const num = v => (v === undefined || v === null || v === '' || isNaN(v)) ? null : +v;
  const ins = c.env.DB.prepare('INSERT INTO open_po_lines (company, po, partner, code, inv_id, product, qty, qty_ordered, qty_received, order_date, eta, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)');
  if (body.replace !== false) await c.env.DB.prepare('DELETE FROM open_po_lines WHERE company = ?').bind(company).run();
  for (let i = 0; i < rows.length; i += 60) {
    await c.env.DB.batch(rows.slice(i, i + 60).map(r => ins.bind(company, r.po || null, r.partner || null, String(r.code || '').trim(), String(r.inv_id || '').trim(),
      r.product || null, num(r.qty), num(r.qty_ordered), num(r.qty_received), r.order_date ? String(r.order_date).slice(0, 10) : null, r.eta ? String(r.eta).slice(0, 10) : null, ts)));
  }
  if (body.replace !== false) await resolvePoReceived(c.env, company, rows, ts);   // 📦 27 ต.ค. 2569
  const team = c.get('session').team;
  await c.env.DB.prepare('INSERT INTO open_po_meta (company, ts, rows, team) VALUES (?,?,?,?) ON CONFLICT(company) DO UPDATE SET ts = excluded.ts, rows = excluded.rows, team = excluded.team').bind(company, ts, rows.length, team).run();
  await log(c.env, c, team, 'IMPORT', 'odoo-open-pos', { company, rows: rows.length, note: body.note });
  return c.json({ ok: true, rows: rows.length });
});
async function ensurePriceTable(env) {
  if (_priceReady) return;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS po_prices (
      company TEXT NOT NULL, line_id INTEGER NOT NULL, key TEXT NOT NULL, code TEXT, inv_id TEXT,
      po TEXT, partner TEXT, d TEXT, qty REAL, unit REAL, uom_po TEXT, price_po REAL, updated_at TEXT,
      PRIMARY KEY (company, line_id))`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_prices_key ON po_prices(company, key)'),
  ]);
  _priceReady = true;
}
// POST /api/import/po-prices — body: {company, rows:[{line_id, code, inv_id, po, partner, d, qty, unit, uom_po, price_po}], final, totals, note}
app.post('/api/import/po-prices', requirePlanner, async c => {
  await ensurePriceTable(c.env);
  const body = await c.req.json().catch(() => ({}));
  const company = String(body.company || 'SLC');
  const rows = (Array.isArray(body.rows) ? body.rows : []).filter(r => r && +r.line_id > 0 && (r.code || r.inv_id));
  const ts = nowISO();
  const cols = ['company', 'line_id', 'key', 'code', 'inv_id', 'po', 'partner', 'd', 'qty', 'unit', 'uom_po', 'price_po', 'updated_at'];
  const valCols = ['key', 'code', 'inv_id', 'po', 'partner', 'd', 'qty', 'unit', 'uom_po', 'price_po'];
  const stmt = c.env.DB.prepare(`INSERT INTO po_prices (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})
    ON CONFLICT(company, line_id) DO UPDATE SET ${cols.slice(2).map(k => `${k} = excluded.${k}`).join(', ')}
    WHERE ${valCols.map(k => `po_prices.${k} IS NOT excluded.${k}`).join(' OR ')}`);
  const num = v => (v === undefined || v === null || v === '' || isNaN(v)) ? null : +v;
  let n = 0, changed = 0;
  for (let i = 0; i < rows.length; i += 60) {
    const res = await c.env.DB.batch(rows.slice(i, i + 60).map(r => {
      const code = String(r.code || '').trim(), inv = String(r.inv_id || '').trim();
      return stmt.bind(company, +r.line_id, code || inv, code || null, inv || null, r.po || null, r.partner || null,
        r.d ? String(r.d).slice(0, 10) : null, num(r.qty), num(r.unit), r.uom_po || null, num(r.price_po), ts);
    }));
    changed += (res || []).reduce((a, x) => a + (x?.meta?.changes || 0), 0);
    n += Math.min(60, rows.length - i);
  }
  if (body.final) {
    const team = c.get('session').team;
    const s = await getSettings(c.env);
    const priceMeta = { ...(s.priceMeta || {}), [company]: { ts, rows: body.totals?.rows ?? n, changed, team } };
    await c.env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
      .bind('priceMeta', JSON.stringify(priceMeta)).run();
    await c.env.DB.prepare('INSERT INTO imports (ts, source, team, items, usage_rows, months, note) VALUES (?,?,?,?,?,?,?)')
      .bind(ts, 'odoo-po-prices', team, body.totals?.rows ?? n, 0, '[]', body.note || '').run();
    await log(c.env, c, team, 'IMPORT', 'odoo-po-prices', { company, rows: body.totals?.rows ?? n, changed, note: body.note });
  }
  return c.json({ ok: true, rows: n, changed });
});
// POST /api/prices/query — body: {company, keys:[code|inv_id …]} → {rows:[…เรียงวันที่], meta}
// (POST เพราะรายการรหัสของผู้ขายรายใหญ่ยาวเกิน query string) · ทุก role อ่านได้ · try/catch ไม่มีตาราง = rows ว่าง
app.post('/api/prices/query', async c => {
  const body = await c.req.json().catch(() => ({}));
  const company = String(body.company || 'SLC');
  const keys = [...new Set((Array.isArray(body.keys) ? body.keys : []).map(k => String(k || '').trim()).filter(Boolean))].slice(0, 600);
  const s = await getSettings(c.env);
  const meta = (s.priceMeta || {})[company] || null;
  if (!keys.length) return c.json({ rows: [], meta });
  try {
    await ensurePriceTable(c.env);
    const rows = [];
    for (let i = 0; i < keys.length; i += 90) {   // D1 จำกัด bound parameter 100 ตัว/statement
      const part = keys.slice(i, i + 90);
      const r = await c.env.DB.prepare(`SELECT line_id, key, code, inv_id, po, partner, d, qty, unit, uom_po, price_po FROM po_prices
        WHERE company = ? AND key IN (${part.map(() => '?').join(',')}) ORDER BY d, line_id`).bind(company, ...part).all();
      rows.push(...(r.results || []));
    }
    return c.json({ rows, meta });
  } catch (e) {
    return c.json({ rows: [], meta, error: String(e.message || e) });
  }
});

// ============================================================
//  ค่าพยากรณ์จากโมเดล ML (DP-Forecast · 17 ก.ย. 2569 รอบ 5)
// ============================================================
// โมเดลอยู่คนละโปรเจกต์ (`Demand_Planning_Dashbaord\ml`) — ที่นี่แค่รับค่าที่คำนวณเสร็จแล้วมาเก็บ
// **เก็บเป็นคอลัมน์ใหม่ ไม่ทับ usage_json / ไม่ทับอะไรของ Odoo หรือของทีม** เพื่อให้รันคู่กับ AVG เดิมได้
// จนกว่าเจ้าของจะมั่นใจแล้วค่อยเปิดสวิตช์ใช้งานจริงที่หน้า "ตั้งค่า"
//   fc_next = ยอดใช้ที่โมเดลคาดว่าจะเกิดเดือนหน้า · fc_mult = ตัวคูณเผื่อ (conformal) ตามกลุ่ม+ชั้น ABC
//   fc_abc  = ชั้น ABC ตามมูลค่าการใช้ · fc_seg = กลุ่มรูปแบบการใช้ (Syntetos–Boylan) · fc_ts = เวลาที่คำนวณ
// คอลัมน์ที่เพิ่มทีหลัง — สร้างเองด้วย ALTER TABLE ไม่ต้องรัน migration (ดู ensureLotsTable เป็นต้นแบบ)
const FC_COLS = [['fc_next','REAL'],['fc_mult','REAL'],['fc_abc','TEXT'],['fc_seg','TEXT'],['fc_ts','TEXT'],['fc_month','TEXT'],
  // 📅 พยากรณ์เดือนที่ 2 (26 ต.ค. 2569 · ml/horizon2.py) — ดูล่วงหน้าเท่านั้น ไม่เข้าสูตร ROP/สั่งซื้อ
  ['fc_next2','REAL'],['fc_month2','TEXT'],
  // ⚖️ จุดดุลยภาพ Demand–Supply (2 พ.ย. 2569 · ml/equilibrium_run.py) — JSON ต่อ SKU · **คำแนะนำเท่านั้น** ไม่เข้าสูตร ROP/สั่งซื้อ
  ['fc_eq','TEXT'],
  // ขนาดบรรจุ / หน่วยสั่งซื้อ (18 ก.ย. 2569) — ระบบนับเป็น UoM แต่จัดซื้อสั่งเป็นขวด/กล่อง/แพ็ค
  ['pack_qty','REAL'],['pack_label','TEXT'],
  // การเบิกรายสาขา (21 ก.ย. 2569) — {"CLP-CNI":[12 เดือน], …} จาก Odoo · ไม่ส่งออกทาง /api/items (ก้อนใหญ่) ดู /api/branches
  ['branch_json','TEXT'],
  // ⚖️ สต็อกรายสาขา (5 ต.ค. 2569) — {"CLP-CNI": Available, …} จาก Odoo (stock.quant ของ location สาขา/ห้องยา) · ใช้หา "สาขาตุน · คลังขาด"
  ['brstock_json','TEXT'],
  // ที่มาของต้นทุน (21 ก.ย. 2569): cost_src = std|avg|po|vendor · cost_po/_date/_ref = PO ล่าสุดที่จ่ายจริง (เก็บแยกเสมอ)
  ['cost_src','TEXT'],['cost_po','REAL'],['cost_po_date','TEXT'],['cost_po_ref','TEXT'],
  // ของที่ถูกจองใน Odoo (23 ก.ย. 2569): soh_* จากบอท = Available (On hand − reserved) แล้ว · reserved = Σ ที่จอง ไว้โชว์เทียบกลับเป็น On hand
  ['reserved','REAL'],
  // 🚫 ของใน location ที่ไม่นับ (6 ต.ค. 2569) — EKW-CNI/RHO = ของไม่มีคุณภาพ รอส่งคืน Supplier · บอทแยกออกจาก soh_* แล้ว เก็บไว้โชว์เฉยๆ
  ['soh_rho','REAL'],
  // 💉 ปากกา / แบ่งฉีด (22 ก.ย. 2569) — ค่าที่ทีมตั้ง (อยู่ใน TEAM_FIELDS) ไม่ถูก import Odoo ทับ
  ['pen_uses','REAL'],['pen_dose','REAL'],['pen_vol','REAL'],['pen_apply','INTEGER']];
// ── ดัชนีของเส้นทางที่ยิงถี่ที่สุด (18 ก.ย. 2569) ───────────────────────────────────────────────
// เหตุ: PK ของ items คือ (company, whs, code) แต่ทุก endpoint ที่บอทยิงเข้ามาค้นด้วย (company, code)
// SQLite จึงใช้ได้แค่ prefix `company` แล้ว **สแกนทุกแถวของบริษัทนั้น** ต่อ 1 statement
// ของจริง: master_sync ยิง ~2,500 UPDATE × 2,712 แถว ≈ 6.8 ล้านแถว/รอบ · forecast อีก 1,239 × 2,712 ≈ 3.4 ล้าน
// → ชนลิมิต "อ่าน 5 ล้านแถว/วัน" ของ D1 แผนฟรี แล้วทุก query ตอบ error ทั้งเว็บ (เจอจริง 18 ก.ย. 2569)
// มีดัชนีนี้แล้วแต่ละ statement อ่าน ~1 แถว — ลดลงหลักพันเท่า
// **ห้ามลบ** และถ้าเพิ่ม endpoint ที่ค้น items ด้วยคีย์ชุดอื่น ต้องเพิ่มดัชนีให้ด้วยเสมอ
let _idxReady = false;
async function ensureHotIndexes(env) {
  if (_idxReady) return;
  try {
    await env.DB.batch([
      env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_items_company_code ON items(company, code)'),
      env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_items_company_inv ON items(company, inv_id)'),
    ]);
    _idxReady = true;
  } catch (e) { console.error('ensureHotIndexes', String(e?.message || e)); }   // สร้างไม่ได้ก็ให้ทำงานต่อได้
}

let _fcReady = false;
async function ensureForecastCols(env) {
  if (_fcReady) return;
  for (const [col, type] of FC_COLS) {
    // D1 ไม่มี ADD COLUMN IF NOT EXISTS — ยิงแล้วกลืน error "duplicate column name" ทิ้ง (เหมือน ensureLotsTable)
    try { await env.DB.prepare(`ALTER TABLE items ADD COLUMN ${col} ${type}`).run(); } catch (e) { if (!/duplicate column/i.test(String(e))) throw e; }
  }
  _fcReady = true;
}
// 🏆 กระดานคะแนน AI (4 ต.ค. 2569) — เก็บค่าพยากรณ์ "ทุกเดือนที่เคยส่ง" ไว้เทียบกับของจริงตอนเดือนนั้นปิด
// items.fc_* เก็บแค่รอบล่าสุด (ส่งใหม่ = ทับ) → ถ้าไม่เก็บแยก จะไม่มีวันรู้ว่าเดือนที่แล้ว AI ทายไว้เท่าไร
// 1 แถว = บริษัท × เดือนที่พยากรณ์ × รหัส · ส่งเดือนเดิมซ้ำ = แทนที่ทั้งเดือนของบริษัทนั้น (ก้อนแรกที่ replace:true)
// ขนาด ≈ 1,300 แถว/บริษัท/เดือน — เล็กมาก ไม่ต้องลบของเก่า
let _fchReady = false;
async function ensureFcHistory(env) {
  if (_fchReady) return;
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS fc_history (
    company TEXT NOT NULL, month TEXT NOT NULL, code TEXT NOT NULL,
    fc REAL, mult REAL, abc TEXT, seg TEXT, pushed_at TEXT, team TEXT,
    PRIMARY KEY (company, month, code))`).run();
  _fchReady = true;
}
// เดือนถัดไปในรูปแบบ YYYY-MM (ใช้เมื่อผู้ส่งไม่ได้ระบุเดือนมา)
function nextMonth(d = new Date()) {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}`;
}
// body: { company, month, rows:[{code, fc_next, fc_mult, abc, seg}], replace, final, totals, note }
// จับคู่ด้วย (company, code) ทุกแถวของรหัสนั้น ไม่สน whs — ค่าพยากรณ์เป็นของ "สินค้า" ไม่ใช่ของคลัง
app.post('/api/import/forecast', requirePlanner, async c => {
  await ensureHotIndexes(c.env);
  await ensureForecastCols(c.env);
  const body = await c.req.json();
  const company = String(body.company || 'SLC');
  const rows = Array.isArray(body.rows) ? body.rows : [];
  // ⚠️ 19 ก.ย. 2569: push_to_dp.py มี --month ปริยายเป็น '' ทำให้ fc_month ถูกเก็บเป็นค่าว่าง
  // แล้วหน้า "เสนอซื้อ (AI)" ตัดทุกแถวทิ้งจนว่างทั้งหน้า — ถ้าไม่ได้ส่งเดือนมา ให้ถือว่าเป็น "เดือนถัดไป"
  // ตามความหมายของไฟล์ forecast_next_month.csv (เป็นค่าพยากรณ์ของเดือนหน้าเสมอ)
  const ts = nowISO();
  const month = String(body.month || '').slice(0, 7) || nextMonth();
  // ก้อนแรกล้างค่าเก่าของบริษัทนี้ทิ้งก่อน — SKU ที่โมเดลไม่ส่งมารอบนี้ต้องไม่ค้างค่าเดือนที่แล้วไว้หลอกตา
  if (body.replace) await c.env.DB.prepare('UPDATE items SET fc_next = NULL, fc_mult = NULL, fc_abc = NULL, fc_seg = NULL, fc_ts = NULL, fc_month = NULL, fc_next2 = NULL, fc_month2 = NULL, fc_eq = NULL WHERE company = ?').bind(company).run();
  const num = v => (v === undefined || v === null || v === '' || isNaN(v)) ? null : +v;
  const month2 = String(body.month2 || '').slice(0, 7) || null;   // 📅 เดือนที่ 2 (ไฟล์เก่าไม่มี = null)
  const stmt = c.env.DB.prepare('UPDATE items SET fc_next = ?, fc_mult = ?, fc_abc = ?, fc_seg = ?, fc_ts = ?, fc_month = ?, fc_next2 = ?, fc_month2 = ?, fc_eq = ? WHERE company = ? AND code = ?');
  let touched = 0;
  for (let i = 0; i < rows.length; i += 80) {
    const batch = rows.slice(i, i + 80).map(r => stmt.bind(num(r.fc_next), num(r.fc_mult), r.abc || null, r.seg || null, ts, month, month2 ? num(r.fc_next2) : null, month2 && num(r.fc_next2) !== null ? month2 : null, (r.eq && typeof r.eq === 'object') ? JSON.stringify(r.eq).slice(0, 4000) : null, company, String(r.code || '').trim()));
    const res = await c.env.DB.batch(batch);
    touched += res.reduce((s, r) => s + (r.meta?.changes || 0), 0);
  }
  // 🏆 เก็บสำเนาไว้ให้กระดานคะแนน (ล้มได้ ไม่ทำให้การส่งค่าพยากรณ์ล้ม)
  try {
    await ensureFcHistory(c.env);
    const team = c.get('session')?.team || null;
    if (body.replace) await c.env.DB.prepare('DELETE FROM fc_history WHERE company = ? AND month = ?').bind(company, month).run();
    const hs = c.env.DB.prepare('INSERT OR REPLACE INTO fc_history (company, month, code, fc, mult, abc, seg, pushed_at, team) VALUES (?,?,?,?,?,?,?,?,?)');
    for (let i = 0; i < rows.length; i += 80) {
      const part = rows.slice(i, i + 80).filter(r => String(r.code || '').trim() && num(r.fc_next) !== null);
      if (part.length) await c.env.DB.batch(part.map(r => hs.bind(company, month, String(r.code).trim(), num(r.fc_next), num(r.fc_mult), r.abc || null, r.seg || null, ts, team)));
    }
  } catch (e) { console.error('fc_history', String(e?.message || e)); }
  if (body.final) {
    const team = c.get('session').team;
    const s = await getSettings(c.env);
    const fcMeta = { ...(s.fcMeta || {}), [company]: { ts, month, rows: body.totals?.rows ?? rows.length, team } };
    await c.env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
      .bind('fcMeta', JSON.stringify(fcMeta)).run();
    await c.env.DB.batch([
      c.env.DB.prepare('INSERT INTO imports (ts, source, team, items, usage_rows, months, note) VALUES (?,?,?,?,?,?,?)')
        .bind(ts, 'ml-forecast', team, body.totals?.rows ?? rows.length, 0, JSON.stringify([month]), body.note || '')]);
    await log(c.env, c, team, 'IMPORT', 'ml-forecast', { company, month, rows: body.totals?.rows ?? rows.length, rowsUpdated: touched, note: body.note });
  }
  return c.json({ ok: true, rows: rows.length, rowsUpdated: touched });
});

// GET /api/fc-history?company=SLC — ค่าพยากรณ์ทุกเดือนที่เคยส่ง (ให้หน้า 🏆 กระดานคะแนน เทียบกับของจริง)
// ส่งแบบย่อ: rows = [[month, code, fc, abc], …] · ทุกทีมดูได้ (อ่านอย่างเดียว)
app.get('/api/fc-history', async c => {
  await ensureFcHistory(c.env);
  const company = String(c.req.query('company') || 'SLC');
  const rs = (await c.env.DB.prepare('SELECT month, code, fc, abc FROM fc_history WHERE company = ? ORDER BY month, code').bind(company).all()).results || [];
  const meta = (await c.env.DB.prepare('SELECT month, COUNT(*) AS n, MAX(pushed_at) AS pushed_at FROM fc_history WHERE company = ? GROUP BY month ORDER BY month').bind(company).all()).results || [];
  return c.json({ company, months: meta, rows: rs.map(r => [r.month, r.code, r.fc, r.abc]) });
});

// ============================================================
//  ตะกร้าเสนอซื้อ (PR queue) — 18 ก.ย. 2569
// ============================================================
// สายงาน: คนดูรายการที่ AI เสนอในเว็บ dp → ติ๊กเลือก/แก้จำนวน → ส่งเข้าคิวที่นี่
//         → บอท Auto_Approve_Odoo ดึงคิวไปแสดงให้ "คนกดยืนยันอีกครั้ง" → เปิด PR เป็น **ร่าง (draft)**
//         → บอทรายงานเลขที่ PR กลับมาลงแถวเดิม
// กฎที่ห้ามละเมิด (เหมือนหลักการข้อ 1 ของบอท): **dp ไม่เคยคุยกับ Odoo เอง** และ **ไม่มีการเปิด PR โดยไม่มีคนกด 2 จังหวะ**
// สถานะ: queued (รอบอท) → sent (บอทดึงไปแล้ว) → done (เปิด PR สำเร็จ) | failed (ล้มเหลว) | cancelled (คนยกเลิก)
const PRQ_STATUS = ['queued', 'sent', 'done', 'failed', 'cancelled'];
let _prqReady = false;
async function ensurePrQueue(env) {
  if (_prqReady) return;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS pr_queue (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch TEXT NOT NULL, company TEXT NOT NULL, whs TEXT, code TEXT NOT NULL,
      inv_id TEXT, name TEXT, uom TEXT, supplier TEXT,
      qty REAL NOT NULL, pack_qty REAL, pack_label TEXT,
      reason TEXT, fc_next REAL, fc_mult REAL, fc_abc TEXT, fc_seg TEXT,
      avail REAL, po_out REAL, cov_days REAL, suggest_qty REAL, cost REAL,
      status TEXT NOT NULL DEFAULT 'queued', odoo_pr TEXT, odoo_msg TEXT,
      created_by TEXT, created_at TEXT, updated_at TEXT)`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_prq_status ON pr_queue(status, company)'),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_prq_batch ON pr_queue(batch)'),
  ]);
  // 23 ก.ย. 2569 — รายละเอียดใบ PR ที่คนกรอกตอนกด "เปิด PR" (เจ้าของขอ: Urgency/Impact = High · Target date = วันนี้ + LT แก้ได้ · Delivery Location = EKW-WHS · Note "สินค้าเร่งด่วนพิเศษ")
  // ตารางเก่าบน D1 ไม่มีคอลัมน์เหล่านี้ → ALTER แล้วกลืน "duplicate column" แบบเดียวกับ ensureForecastCols (D1 ไม่มี ADD COLUMN IF NOT EXISTS) · บอทอ่านผ่าน SELECT * จึงเห็นเอง
  for (const [col, type] of PRQ_DETAIL_COLS) {
    try { await env.DB.prepare(`ALTER TABLE pr_queue ADD COLUMN ${col} ${type}`).run(); }
    catch (e) { if (!/duplicate column/i.test(String(e?.message || e))) throw e; }
  }
  _prqReady = true;
}
// คอลัมน์รายละเอียดใบ PR (ค่าที่บอท pr_create.py เอาไปใส่หัวใบ/บรรทัดใน Odoo — ไม่มีค่า = บอทใช้วิธีเดิม "ดูจากใบล่าสุดของบริษัท")
const PRQ_DETAIL_COLS = [['urgency', 'TEXT'], ['impact', 'TEXT'], ['target_date', 'TEXT'], ['location', 'TEXT'], ['pr_note', 'TEXT']];
const PRQ_LEVELS = ['high', 'medium', 'low'];
const prqLvl = v => { const x = String(v || '').trim().toLowerCase(); return PRQ_LEVELS.includes(x) ? x : null; };
const prqDate = v => { const x = String(v || '').trim().slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(x) && !isNaN(new Date(x)) ? x : null; };
const prqNum = v => (v === undefined || v === null || v === '' || isNaN(v)) ? null : +v;
const prqTxt = (v, n = 160) => (v === undefined || v === null || v === '') ? null : String(v).slice(0, n);

// GET /api/pr-queue?status=queued,sent&limit=  — ใช้ทั้งหน้าเว็บ dp และบอท (บอทเรียกผ่าน /api/import/pr-queue)
async function prqList(c) {
  await ensurePrQueue(c.env);
  const raw = String(c.req.query('status') || '').split(',').map(s => s.trim()).filter(s => PRQ_STATUS.includes(s));
  const lim = Math.min(2000, Math.max(1, +(c.req.query('limit') || 500) || 500));
  const where = raw.length ? `WHERE status IN (${raw.map(() => '?').join(',')})` : '';
  const rows = (await c.env.DB.prepare(`SELECT * FROM pr_queue ${where} ORDER BY id DESC LIMIT ?`).bind(...raw, lim).all()).results || [];
  const counts = (await c.env.DB.prepare('SELECT status, COUNT(*) AS n FROM pr_queue GROUP BY status').all()).results || [];
  return c.json({ rows, counts: Object.fromEntries(counts.map(r => [r.status, r.n])) });
}
app.get('/api/pr-queue', prqList);
app.get('/api/import/pr-queue', prqList);          // ทางเดียวกัน แต่บอทใช้ x-import-key ได้ (middleware ยอมเฉพาะ /api/import*)

// POST /api/pr-queue — คนในเว็บ dp กด "ส่งเข้าคิวให้บอทเปิด PR"
// body: { items:[{company, whs, code, inv_id, name, uom, supplier, qty, pack_qty, pack_label, reason,
//                 fc_next, fc_mult, fc_abc, fc_seg, avail, po_out, cov_days, suggest_qty, cost,
//                 urgency, impact, target_date, location, pr_note   ← 23 ก.ย. 2569 รายละเอียดใบ PR (ไม่บังคับ · high|medium|low · YYYY-MM-DD)}], note }
app.post('/api/pr-queue', requirePlanner, async c => {
  await ensurePrQueue(c.env);
  const body = await c.req.json().catch(() => ({}));
  const items = Array.isArray(body.items) ? body.items : [];
  if (!items.length) return c.json({ error: 'ไม่มีรายการ' }, 400);
  if (items.length > 300) return c.json({ error: 'ส่งได้ครั้งละไม่เกิน 300 รายการ' }, 400);
  const bad = items.find(r => !r.code || !(prqNum(r.qty) > 0));
  if (bad) return c.json({ error: `รายการ ${bad.code || '(ไม่มีรหัส)'} ไม่มีจำนวนที่จะสั่ง` }, 400);
  const ts = nowISO(), team = c.get('session').team;
  const batch = 'PRQ-' + ts.slice(0, 10).replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
  const cols = ['batch', 'company', 'whs', 'code', 'inv_id', 'name', 'uom', 'supplier', 'qty', 'pack_qty', 'pack_label',
    'reason', 'fc_next', 'fc_mult', 'fc_abc', 'fc_seg', 'avail', 'po_out', 'cov_days', 'suggest_qty', 'cost',
    'urgency', 'impact', 'target_date', 'location', 'pr_note',
    'status', 'created_by', 'created_at', 'updated_at'];
  const stmt = c.env.DB.prepare(`INSERT INTO pr_queue (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`);
  for (let i = 0; i < items.length; i += 50) {
    await c.env.DB.batch(items.slice(i, i + 50).map(r => stmt.bind(
      batch, prqTxt(r.company || 'SLC', 40), prqTxt(r.whs, 10), prqTxt(r.code, 60), prqTxt(r.inv_id, 60),
      prqTxt(r.name, 200), prqTxt(r.uom, 30), prqTxt(r.supplier, 120),
      prqNum(r.qty), prqNum(r.pack_qty), prqTxt(r.pack_label, 30), prqTxt(r.reason, 300),
      prqNum(r.fc_next), prqNum(r.fc_mult), prqTxt(r.fc_abc, 4), prqTxt(r.fc_seg, 60),
      prqNum(r.avail), prqNum(r.po_out), prqNum(r.cov_days), prqNum(r.suggest_qty), prqNum(r.cost),
      prqLvl(r.urgency), prqLvl(r.impact), prqDate(r.target_date), prqTxt(r.location, 80), prqTxt(r.pr_note, 1500),
      'queued', team, ts, ts)));
  }
  await log(c.env, c, team, 'PR_QUEUE_ADD', batch, { n: items.length, note: body.note || '', codes: items.slice(0, 40).map(r => r.code),
    detail: { urgency: prqLvl(items[0].urgency), impact: prqLvl(items[0].impact), target_date: prqDate(items[0].target_date), location: prqTxt(items[0].location, 80), pr_note: prqTxt(items[0].pr_note, 200) } });
  return c.json({ ok: true, batch, n: items.length });
});

// POST /api/pr-queue/cancel — คนยกเลิกรายการที่ยังไม่ถูกบอทหยิบไป
app.post('/api/pr-queue/cancel', requirePlanner, async c => {
  await ensurePrQueue(c.env);
  const { ids } = await c.req.json().catch(() => ({}));
  const list = (Array.isArray(ids) ? ids : []).map(Number).filter(Number.isFinite).slice(0, 300);
  if (!list.length) return c.json({ error: 'ไม่ได้ระบุรายการ' }, 400);
  const ts = nowISO();
  const r = await c.env.DB.prepare(
    `UPDATE pr_queue SET status = 'cancelled', updated_at = ? WHERE id IN (${list.map(() => '?').join(',')}) AND status IN ('queued','failed')`)
    .bind(ts, ...list).run();
  await log(c.env, c, c.get('session').team, 'PR_QUEUE_CANCEL', '', { ids: list, changed: r.meta?.changes || 0 });
  return c.json({ ok: true, cancelled: r.meta?.changes || 0 });
});

// POST /api/import/pr-queue/result — บอทรายงานผลกลับ (คนเป็นคนกดเปิด PR ในหน้าบอท ไม่ใช่ endpoint นี้)
// body: { results:[{id, status:'sent'|'done'|'failed', odoo_pr, msg}] }
app.post('/api/import/pr-queue/result', requirePlanner, async c => {
  await ensurePrQueue(c.env);
  const body = await c.req.json().catch(() => ({}));
  const rows = Array.isArray(body.results) ? body.results : [];
  if (!rows.length) return c.json({ error: 'ไม่มีผลลัพธ์' }, 400);
  const ts = nowISO();
  const stmt = c.env.DB.prepare('UPDATE pr_queue SET status = ?, odoo_pr = ?, odoo_msg = ?, updated_at = ? WHERE id = ?');
  let n = 0;
  for (let i = 0; i < rows.length; i += 50) {
    const part = rows.slice(i, i + 50).filter(r => PRQ_STATUS.includes(String(r.status)) && Number.isFinite(+r.id));
    if (!part.length) continue;
    const res = await c.env.DB.batch(part.map(r => stmt.bind(String(r.status), prqTxt(r.odoo_pr, 60), prqTxt(r.msg, 400), ts, +r.id)));
    n += res.reduce((s, x) => s + (x.meta?.changes || 0), 0);
  }
  await log(c.env, c, c.get('session').team, 'PR_QUEUE_RESULT', '', { updated: n, sample: rows.slice(0, 10) });
  return c.json({ ok: true, updated: n });
});

// ============================================================
//  🎁 โปรพิเศษ / แคมเปญ (19 ก.ย. 2569) — "ความต้องการที่ผูกพันแล้ว" (committed demand)
// ============================================================
// ทำไมต้องมี: คูปองที่ขายในไลฟ์ = ของที่ถูกจองไว้แล้วแต่ยังไม่ถูกเบิก · โมเดลพยากรณ์เรียนจากการเบิกย้อนหลัง
// มันจะ "เห็น" ก็ต่อเมื่อลูกค้า redeem แล้ว ซึ่งตอนนั้นของขาดไปแล้ว → ตารางนี้เก็บสิ่งที่โมเดลมองไม่เห็น
// **ไม่ใช่การพยากรณ์** เป็นการคำนวณตรงๆ: (ขาย − ใช้ไปแล้ว) × %ที่คาดว่าจะมาใช้ × วัสดุต่อ 1 คูปอง
// ค่า redeem_pct / redeem_days เป็น "ข้อสมมติ" ไม่ใช่ของจริง — UI ต้องบอกเสมอ (กฎ "ทุกอย่างต้องมีที่มาที่ไป")
let _promoReady = false;
async function ensurePromoTables(env) {
  if (_promoReady) return;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS promo_campaigns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company TEXT NOT NULL, name TEXT NOT NULL, channel TEXT, live_date TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      redeem_pct REAL NOT NULL DEFAULT 70, redeem_days INTEGER NOT NULL DEFAULT 90,
      note TEXT, created_by TEXT, created_at TEXT, updated_by TEXT, updated_at TEXT)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS promo_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      campaign_id INTEGER NOT NULL, item_name TEXT NOT NULL, price REAL,
      coupons_ready REAL, coupons_sold REAL, coupons_used REAL, note TEXT, sort_no INTEGER)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS promo_skus (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER NOT NULL, company TEXT NOT NULL, code TEXT NOT NULL,
      qty_per REAL NOT NULL, note TEXT)`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_promo_item_camp ON promo_items(campaign_id)'),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_promo_sku_item ON promo_skus(item_id)'),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_promo_camp_co ON promo_campaigns(company, status)'),
    // ── ประวัติยอดขายคูปอง (21 ก.ย. 2569) — ใช้คำนวณ "ความเร็วขายหลังไลฟ์" แล้วคาดว่าจะขายได้อีกเท่าไรจนจบโปร ──
    // 1 แถว = ยอดขายสะสมของรายการนั้น ณ วันหนึ่ง (วันเดียวกันแก้หลายครั้ง = เก็บค่าล่าสุดของวัน)
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS promo_sales_log (
      item_id INTEGER NOT NULL, d TEXT NOT NULL, sold REAL NOT NULL, by_team TEXT,
      PRIMARY KEY (item_id, d))`),
  ]);
  // sale_end = วันสุดท้ายที่ยังขายคูปองได้ (ต่างจาก live_date ที่เป็นวันจัดไลฟ์) — D1 ไม่มี ADD COLUMN IF NOT EXISTS
  try { await env.DB.prepare('ALTER TABLE promo_campaigns ADD COLUMN sale_end TEXT').run(); }
  catch (e) { if (!/duplicate column/i.test(String(e))) throw e; }
  // ทำครั้งเดียวตลอดกาล (ธง settings.promoV2) — เขียนแค่ไม่กี่แถว
  const st = await getSettings(env);
  if (!st.promoV2) {
    // ① จุดเริ่มของประวัติยอดขาย = ยอดที่มีอยู่ตอนนี้ ณ วันไลฟ์ (ตัวเลขตั้งต้นมาจากสรุปยอดหลังจบไลฟ์)
    await env.DB.prepare(`INSERT OR IGNORE INTO promo_sales_log (item_id, d, sold, by_team)
      SELECT i.id, COALESCE(c.live_date, substr(c.created_at, 1, 10)), COALESCE(i.coupons_sold, 0), 'ตั้งต้น'
      FROM promo_items i JOIN promo_campaigns c ON c.id = i.campaign_id
      WHERE COALESCE(c.live_date, c.created_at) IS NOT NULL`).run();
    // ② เจ้าของบอกเอง 21 ก.ย. 2569: "โปรนี้คือสิ้นสุด 31/12/2026" (LUMIÉ LIVE FESTIVAL)
    await env.DB.prepare(`UPDATE promo_campaigns SET sale_end = '2026-12-31'
      WHERE sale_end IS NULL AND company = 'Lumie' AND name = 'LUMIÉ LIVE FESTIVAL'`).run();
    await env.DB.prepare(`INSERT INTO settings (key, value) VALUES ('promoV2', '1')
      ON CONFLICT(key) DO UPDATE SET value = excluded.value`).run();
  }
  _promoReady = true;
}
// วันที่แบบไทย (UTC+7) — ใช้เป็นวันของประวัติยอดขาย ให้ตรงกับวันที่ทีมเห็นบนปฏิทิน
const thDay = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const pmDate = v => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) ? v : null;
async function logPromoSold(env, itemId, sold, team) {
  if (!itemId || sold === null || sold === undefined || !Number.isFinite(+sold)) return;
  await env.DB.prepare(`INSERT INTO promo_sales_log (item_id, d, sold, by_team) VALUES (?,?,?,?)
    ON CONFLICT(item_id, d) DO UPDATE SET sold = excluded.sold, by_team = excluded.by_team
    WHERE promo_sales_log.sold IS NOT excluded.sold`).bind(+itemId, thDay(), +sold, team || null).run();
}
const pmNum = v => (v === undefined || v === null || v === '' || isNaN(v)) ? null : +v;
const pmTxt = (v, n = 200) => (v === undefined || v === null || v === '') ? null : String(v).slice(0, n);
const pmClamp = (v, lo, hi, dflt) => { const n = +v; return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt; };

// GET /api/promo — แคมเปญ + รายการ + การผูกวัสดุ ทั้งหมด (หน้าเว็บคำนวณความต้องการเองฝั่ง client
// เพราะต้องใช้ S.rows ที่โหลดอยู่แล้ว — ไม่ยิง query ซ้ำ กันโควตาอ่านของ D1)
app.get('/api/promo', async c => {
  await ensurePromoTables(c.env);
  const camps = (await c.env.DB.prepare('SELECT * FROM promo_campaigns ORDER BY COALESCE(live_date, created_at) DESC, id DESC LIMIT 200').all()).results || [];
  if (!camps.length) {
    const st = await getSettings(c.env);
    return c.json({ campaigns: [], items: [], skus: [], seeded: !!st.promoSeeded });
  }
  const ids = camps.map(x => x.id);
  const items = (await c.env.DB.prepare(
    `SELECT * FROM promo_items WHERE campaign_id IN (${ids.map(() => '?').join(',')}) ORDER BY campaign_id, COALESCE(sort_no, id)`).bind(...ids).all()).results || [];
  let skus = [], sales = [];
  if (items.length) {
    const iid = items.map(x => x.id);
    skus = (await c.env.DB.prepare(
      `SELECT * FROM promo_skus WHERE item_id IN (${iid.map(() => '?').join(',')}) ORDER BY id`).bind(...iid).all()).results || [];
    sales = (await c.env.DB.prepare(
      `SELECT item_id, d, sold FROM promo_sales_log WHERE item_id IN (${iid.map(() => '?').join(',')}) ORDER BY item_id, d`).bind(...iid).all()).results || [];
  }
  return c.json({ campaigns: camps, items, skus, sales, today: thDay() });
});

// POST /api/promo/seed — สร้างแคมเปญตั้งต้นให้ "ครั้งเดียวตลอดกาล" (19 ก.ย. 2569 รอบเย็น)
// เจ้าของ: "ฉันต้องกดเองใช่ไหม ใส่ไอ Lumie Live ให้หน่อยสิ" → หน้าเว็บเรียกให้เองตอนที่ยังไม่มีแคมเปญเลย
// ป้องกัน 2 ชั้น: ① ธงใน settings.promoSeeded ② ถ้ามีแคมเปญอยู่แล้วแม้แต่อันเดียวก็ไม่สร้าง
// → เปิดหน้าซ้ำ / เปิดพร้อมกันหลายเครื่อง / ลบแล้วเปิดใหม่ ก็ไม่มีวันได้ของซ้ำหรือของที่ลบไปแล้วกลับมา
app.post('/api/promo/seed', requirePlanner, async c => {
  await ensurePromoTables(c.env);
  const st = await getSettings(c.env);
  if (st.promoSeeded) return c.json({ ok: true, created: false, why: 'เคยใส่ข้อมูลตั้งต้นไปแล้ว' });
  const n = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM promo_campaigns').first();
  if ((n?.n || 0) > 0) {
    await c.env.DB.prepare(`INSERT INTO settings (key, value) VALUES ('promoSeeded', '1')
      ON CONFLICT(key) DO UPDATE SET value = excluded.value`).run();
    return c.json({ ok: true, created: false, why: 'มีแคมเปญอยู่แล้ว' });
  }
  const b = await c.req.json().catch(() => ({}));
  const items = Array.isArray(b.items) ? b.items.slice(0, 60) : [];
  if (!items.length) return c.json({ error: 'ไม่มีรายการในข้อมูลตั้งต้น' }, 400);
  const ts = nowISO(), team = c.get('session').team;
  const pct = pmClamp(b.redeem_pct, 0, 100, 70), days = Math.round(pmClamp(b.redeem_days, 1, 730, 90));
  const r = await c.env.DB.prepare(`INSERT INTO promo_campaigns
    (company, name, channel, live_date, status, redeem_pct, redeem_days, note, created_by, created_at, updated_by, updated_at, sale_end)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .bind(pmTxt(b.company || 'Lumie', 40), pmTxt(b.name, 200) || '(ไม่มีชื่อ)', pmTxt(b.channel, 60), pmTxt(b.live_date, 20),
      'active', pct, days, pmTxt(b.note, 600), team, ts, team, ts, pmDate(b.sale_end)).run();
  const id = r.meta?.last_row_id;
  let i = 0;
  for (const it of items) {
    // ⚠️ ตาราง promo_items ไม่มีคอลัมน์ created_at/updated_at (ต่างจาก promo_campaigns) — อย่าเผลอใส่
    await c.env.DB.prepare(`INSERT INTO promo_items
      (campaign_id, item_name, price, coupons_ready, coupons_sold, coupons_used, sort_no, note)
      VALUES (?,?,?,?,?,?,?,?)`)
      .bind(id, pmTxt(it.item_name, 200) || '(ไม่มีชื่อ)', pmClamp(it.price, 0, 1e9, 0),
        pmClamp(it.coupons_ready, 0, 1e6, 0), pmClamp(it.coupons_sold, 0, 1e6, 0), 0, i++, pmTxt(it.note, 300)).run();
  }
  // จุดเริ่มของประวัติยอดขาย = ตัวเลขสรุปหลังจบไลฟ์ ณ วันไลฟ์
  await c.env.DB.prepare(`INSERT OR IGNORE INTO promo_sales_log (item_id, d, sold, by_team)
    SELECT id, ?, COALESCE(coupons_sold, 0), 'ตั้งต้น' FROM promo_items WHERE campaign_id = ?`)
    .bind(pmDate(b.live_date) || thDay(), id).run();
  await c.env.DB.prepare(`INSERT INTO settings (key, value) VALUES ('promoSeeded', '1')
    ON CONFLICT(key) DO UPDATE SET value = excluded.value`).run();
  await log(c.env, c, team, 'PROMO_SEED', String(id), { name: b.name, items: items.length });
  return c.json({ ok: true, created: true, id, items: items.length });
});

// POST /api/promo/campaign — สร้าง/แก้แคมเปญ · body: {id?, company, name, channel, live_date, status, redeem_pct, redeem_days, note}
app.post('/api/promo/campaign', requirePlanner, async c => {
  await ensurePromoTables(c.env);
  const b = await c.req.json().catch(() => ({}));
  const ts = nowISO(), team = c.get('session').team;
  const pct = pmClamp(b.redeem_pct, 0, 100, 70), days = Math.round(pmClamp(b.redeem_days, 1, 730, 90));
  if (b.id) {
    await c.env.DB.prepare(`UPDATE promo_campaigns SET company=?, name=?, channel=?, live_date=?, status=?,
      redeem_pct=?, redeem_days=?, note=?, updated_by=?, updated_at=?, sale_end=? WHERE id=?`)
      .bind(pmTxt(b.company || 'SLC', 40), pmTxt(b.name, 200) || '(ไม่มีชื่อ)', pmTxt(b.channel, 60), pmTxt(b.live_date, 20),
        pmTxt(b.status, 20) || 'active', pct, days, pmTxt(b.note, 600), team, ts, pmDate(b.sale_end), +b.id).run();
    await log(c.env, c, team, 'PROMO_EDIT', String(b.id), { name: b.name, redeem_pct: pct, redeem_days: days, sale_end: pmDate(b.sale_end) });
    return c.json({ ok: true, id: +b.id });
  }
  const r = await c.env.DB.prepare(`INSERT INTO promo_campaigns
    (company, name, channel, live_date, status, redeem_pct, redeem_days, note, created_by, created_at, updated_by, updated_at, sale_end)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .bind(pmTxt(b.company || 'SLC', 40), pmTxt(b.name, 200) || '(ไม่มีชื่อ)', pmTxt(b.channel, 60), pmTxt(b.live_date, 20),
      'active', pct, days, pmTxt(b.note, 600), team, ts, team, ts, pmDate(b.sale_end)).run();
  const id = r.meta?.last_row_id;
  // เผื่อสร้างพร้อมรายการมาเลย (ปุ่ม "เริ่มจากสรุปไลฟ์")
  const rows = Array.isArray(b.items) ? b.items.slice(0, 200) : [];
  if (rows.length && id) {
    const st = c.env.DB.prepare('INSERT INTO promo_items (campaign_id, item_name, price, coupons_ready, coupons_sold, coupons_used, note, sort_no) VALUES (?,?,?,?,?,?,?,?)');
    await c.env.DB.batch(rows.map((r2, i) => st.bind(id, pmTxt(r2.item_name, 200) || `รายการ ${i + 1}`, pmNum(r2.price),
      pmNum(r2.coupons_ready), pmNum(r2.coupons_sold), pmNum(r2.coupons_used), pmTxt(r2.note, 300), i + 1)));
    await c.env.DB.prepare(`INSERT OR IGNORE INTO promo_sales_log (item_id, d, sold, by_team)
      SELECT id, ?, COALESCE(coupons_sold, 0), 'ตั้งต้น' FROM promo_items WHERE campaign_id = ?`)
      .bind(pmDate(b.live_date) || thDay(), id).run();
  }
  await log(c.env, c, team, 'PROMO_ADD', String(id || ''), { name: b.name, company: b.company, items: rows.length });
  return c.json({ ok: true, id });
});

// POST /api/promo/item — สร้าง/แก้รายการในแคมเปญ · body: {id?, campaign_id, item_name, price, coupons_*, note, sort_no}
app.post('/api/promo/item', requirePlanner, async c => {
  await ensurePromoTables(c.env);
  const b = await c.req.json().catch(() => ({}));
  const team = c.get('session').team;
  if (b.id) {
    await c.env.DB.prepare(`UPDATE promo_items SET item_name=?, price=?, coupons_ready=?, coupons_sold=?, coupons_used=?, note=? WHERE id=?`)
      .bind(pmTxt(b.item_name, 200) || '(ไม่มีชื่อ)', pmNum(b.price), pmNum(b.coupons_ready), pmNum(b.coupons_sold),
        pmNum(b.coupons_used), pmTxt(b.note, 300), +b.id).run();
    await logPromoSold(c.env, +b.id, pmNum(b.coupons_sold), team);   // ประวัติยอดขาย → ความเร็วขาย
    await log(c.env, c, team, 'PROMO_ITEM_EDIT', String(b.id), { name: b.item_name, sold: b.coupons_sold, used: b.coupons_used });
    return c.json({ ok: true, id: +b.id });
  }
  if (!b.campaign_id) return c.json({ error: 'ไม่ได้ระบุแคมเปญ' }, 400);
  const r = await c.env.DB.prepare('INSERT INTO promo_items (campaign_id, item_name, price, coupons_ready, coupons_sold, coupons_used, note, sort_no) VALUES (?,?,?,?,?,?,?,?)')
    .bind(+b.campaign_id, pmTxt(b.item_name, 200) || '(ไม่มีชื่อ)', pmNum(b.price), pmNum(b.coupons_ready),
      pmNum(b.coupons_sold), pmNum(b.coupons_used), pmTxt(b.note, 300), pmNum(b.sort_no) || 999).run();
  await logPromoSold(c.env, r.meta?.last_row_id, pmNum(b.coupons_sold), team);
  await log(c.env, c, team, 'PROMO_ITEM_ADD', String(r.meta?.last_row_id || ''), { campaign_id: b.campaign_id, name: b.item_name });
  return c.json({ ok: true, id: r.meta?.last_row_id });
});

// POST /api/promo/sku — ผูกวัสดุเข้ากับรายการโปร (1 คูปอง = วัสดุนี้กี่หน่วย) · body: {id?, item_id, company, code, qty_per, note}
app.post('/api/promo/sku', requirePlanner, async c => {
  await ensurePromoTables(c.env);
  const b = await c.req.json().catch(() => ({}));
  const team = c.get('session').team, qty = pmNum(b.qty_per);
  if (!(qty > 0)) return c.json({ error: 'จำนวนวัสดุต่อ 1 คูปองต้องมากกว่า 0' }, 400);
  if (b.id) {
    await c.env.DB.prepare('UPDATE promo_skus SET company=?, code=?, qty_per=?, note=? WHERE id=?')
      .bind(pmTxt(b.company || 'SLC', 40), pmTxt(b.code, 60), qty, pmTxt(b.note, 200), +b.id).run();
    await log(c.env, c, team, 'PROMO_SKU_EDIT', String(b.id), { code: b.code, qty_per: qty });
    return c.json({ ok: true, id: +b.id });
  }
  if (!b.item_id || !b.code) return c.json({ error: 'ต้องระบุรายการโปรและรหัสสินค้า' }, 400);
  const r = await c.env.DB.prepare('INSERT INTO promo_skus (item_id, company, code, qty_per, note) VALUES (?,?,?,?,?)')
    .bind(+b.item_id, pmTxt(b.company || 'SLC', 40), pmTxt(b.code, 60), qty, pmTxt(b.note, 200)).run();
  await log(c.env, c, team, 'PROMO_SKU_ADD', String(r.meta?.last_row_id || ''), { item_id: b.item_id, code: b.code, qty_per: qty });
  return c.json({ ok: true, id: r.meta?.last_row_id });
});

// POST /api/promo/delete — ลบ · body: {kind:'campaign'|'item'|'sku', id}
// ลบแคมเปญ = ลบรายการและการผูกวัสดุใต้มันด้วย (ไม่มี FK cascade ใน D1 ต้องลบเอง)
app.post('/api/promo/delete', requirePlanner, async c => {
  await ensurePromoTables(c.env);
  const { kind, id } = await c.req.json().catch(() => ({}));
  const n = +id;
  if (!Number.isFinite(n)) return c.json({ error: 'ไม่ได้ระบุรายการ' }, 400);
  const team = c.get('session').team;
  if (kind === 'sku') {
    await c.env.DB.prepare('DELETE FROM promo_skus WHERE id = ?').bind(n).run();
  } else if (kind === 'item') {
    await c.env.DB.batch([
      c.env.DB.prepare('DELETE FROM promo_sales_log WHERE item_id = ?').bind(n),
      c.env.DB.prepare('DELETE FROM promo_skus WHERE item_id = ?').bind(n),
      c.env.DB.prepare('DELETE FROM promo_items WHERE id = ?').bind(n),
    ]);
  } else if (kind === 'campaign') {
    const its = (await c.env.DB.prepare('SELECT id FROM promo_items WHERE campaign_id = ?').bind(n).all()).results || [];
    const stmts = [];
    if (its.length) stmts.push(c.env.DB.prepare(`DELETE FROM promo_skus WHERE item_id IN (${its.map(() => '?').join(',')})`).bind(...its.map(x => x.id)));
    if (its.length) stmts.push(c.env.DB.prepare(`DELETE FROM promo_sales_log WHERE item_id IN (${its.map(() => '?').join(',')})`).bind(...its.map(x => x.id)));
    stmts.push(c.env.DB.prepare('DELETE FROM promo_items WHERE campaign_id = ?').bind(n));
    stmts.push(c.env.DB.prepare('DELETE FROM promo_campaigns WHERE id = ?').bind(n));
    await c.env.DB.batch(stmts);
  } else return c.json({ error: 'ไม่รู้จักชนิดที่จะลบ' }, 400);
  await log(c.env, c, team, 'PROMO_DELETE', String(n), { kind });
  return c.json({ ok: true });
});

// ============================================================
//  📊 KPI · 💡 บันทึกสิ่งที่พบ · 😊 เสียงจากหน้างาน (19 ก.ย. 2569)
// ============================================================
// 3 ตารางนี้เกิดจากคำขอเดียวกัน: "อยากได้ KPI ที่ควรวัดในฐานะหัวหน้าทีม Demand Planning + Head of Corporate Finance"
//   kpi_snapshots    — KPI ส่วนใหญ่เป็น "ภาพนิ่ง ณ วันนี้" ถ้าไม่เก็บ snapshot ไว้จะทำ trend ไม่ได้เลย
//                      เก็บวันละ 1 แถวต่อบริษัท (UNIQUE company+d) · เขียนทับได้ถ้ารันซ้ำในวันเดียวกัน
//   ai_findings      — บันทึกสิ่งที่เจอระหว่างทาง (ทั้งที่ Claude เจอและที่คนเจอ) เจ้าของอยากอ่านย้อนหลังเอง
//   survey_responses — แบบสอบถามความพึงพอใจ 3 ชั้น (pulse รายเดือน / full ปีละ 2 ครั้ง)
//   stockout_reports — **ตัวสำคัญที่สุดในชุดนี้**: ให้หน้างานกดรายงาน "ของขาดจนทำงานไม่ได้" ใน 5 วินาที
//                      เป็น KPI ที่เถียงไม่ได้ (ไม่ขึ้นกับอารมณ์เหมือนคะแนน survey) และได้ feedback loop
//                      เอาไปปรับ min/max ได้จริง
// **survey กับ stockout ต้องให้ viewer ส่งได้** (ทีมสาขา/warehouse ใช้ PIN viewer) — ห้ามใส่ requirePlanner
// ที่ 2 endpoint นั้นเด็ดขาด ไม่งั้นคนหน้างานรายงานไม่ได้ = ฟีเจอร์ตาย
let _kpiReady = false;
async function ensureKpiTables(env) {
  if (_kpiReady) return;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS kpi_snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company TEXT NOT NULL, d TEXT NOT NULL, metrics TEXT NOT NULL,
      created_by TEXT, created_at TEXT)`),
    env.DB.prepare('CREATE UNIQUE INDEX IF NOT EXISTS idx_kpi_co_d ON kpi_snapshots(company, d)'),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS ai_findings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company TEXT, found_on TEXT, title TEXT NOT NULL, body TEXT, tag TEXT,
      pinned INTEGER DEFAULT 0, created_by TEXT, created_at TEXT)`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_find_on ON ai_findings(found_on DESC)'),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS survey_responses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company TEXT, branch TEXT, unit TEXT, kind TEXT NOT NULL DEFAULT 'pulse',
      score REAL, scores TEXT, comment TEXT, created_by TEXT, created_at TEXT)`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_survey_at ON survey_responses(created_at DESC)'),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS stockout_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company TEXT, branch TEXT, unit TEXT, code TEXT, item_name TEXT,
      qty_needed REAL, impact TEXT, note TEXT,
      status TEXT NOT NULL DEFAULT 'open', reported_by TEXT, created_at TEXT,
      resolved_by TEXT, resolved_at TEXT, resolved_note TEXT)`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_so_status ON stockout_reports(status, created_at DESC)'),
  ]);
  _kpiReady = true;
}
const kpTxt = (v, n = 300) => (v === undefined || v === null || v === '') ? null : String(v).slice(0, n);
const kpNum = v => (v === undefined || v === null || v === '' || isNaN(v)) ? null : +v;

// ---------- KPI snapshot (ไว้ทำ trend) ----------
// GET /api/kpi?days=  → snapshot ย้อนหลัง + สรุป survey/stockout + ผล backtest ของโมเดล (FVA)
app.get('/api/kpi', async c => {
  await ensureKpiTables(c.env);
  const days = Math.min(400, Math.max(7, +(c.req.query('days') || 120) || 120));
  const from = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
  const snaps = (await c.env.DB.prepare('SELECT company, d, metrics FROM kpi_snapshots WHERE d >= ? ORDER BY d').bind(from).all()).results || [];
  const surveys = (await c.env.DB.prepare('SELECT * FROM survey_responses ORDER BY id DESC LIMIT 500').all()).results || [];
  const stockouts = (await c.env.DB.prepare('SELECT * FROM stockout_reports ORDER BY id DESC LIMIT 500').all()).results || [];
  const s = await getSettings(c.env);
  return c.json({
    snapshots: snaps.map(r => ({ company: r.company, d: r.d, ...(JSON.parse(r.metrics || '{}')) })),
    surveys, stockouts, fcMetrics: s.fcMetrics || null, fcMetricsTs: s.fcMetricsTs || null,
  });
});

// POST /api/kpi/snapshot — หน้าเว็บคำนวณ KPI จาก S.rows แล้วส่งมาเก็บ (วันละครั้งต่อบริษัท)
// ตั้งใจให้ client คำนวณ เพราะตัวเลขต้องมาจาก evaluate() ชุดเดียวกับหน้าอื่น (กฎข้อ 1 ของโปรเจกต์)
app.post('/api/kpi/snapshot', requirePlanner, async c => {
  await ensureKpiTables(c.env);
  const b = await c.req.json().catch(() => ({}));
  const rows = Array.isArray(b.rows) ? b.rows.slice(0, 20) : [];
  if (!rows.length) return c.json({ error: 'ไม่มีข้อมูลที่จะบันทึก' }, 400);
  const ts = nowISO(), team = c.get('session').team, d = kpTxt(b.d, 10) || ts.slice(0, 10);
  const st = c.env.DB.prepare(`INSERT INTO kpi_snapshots (company, d, metrics, created_by, created_at) VALUES (?,?,?,?,?)
    ON CONFLICT(company, d) DO UPDATE SET metrics = excluded.metrics, created_by = excluded.created_by, created_at = excluded.created_at`);
  await c.env.DB.batch(rows.map(r => st.bind(kpTxt(r.company || 'SLC', 40), d, JSON.stringify(r.metrics || {}), team, ts)));
  return c.json({ ok: true, saved: rows.length, d });
});

// POST /api/import/forecast-metrics — ผล backtest ของโมเดล (metrics.json ฝั่ง ml) เอาไว้โชว์การ์ด FVA
// รับได้ทั้งจากหน้าเว็บ (ลากไฟล์) และจากบอท/สคริปต์ (x-import-key) เพราะอยู่ใต้ /api/import*
app.post('/api/import/forecast-metrics', requirePlanner, async c => {
  await ensureKpiTables(c.env);
  const b = await c.req.json().catch(() => ({}));
  const m = b.metrics || b;
  if (!m || typeof m !== 'object' || !m.overall) return c.json({ error: 'ไฟล์นี้ไม่ใช่ metrics.json ของโมเดล (ไม่มีส่วน overall)' }, 400);
  const ts = nowISO();
  await c.env.DB.batch([
    c.env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
      .bind('fcMetrics', JSON.stringify({ overall: m.overall, calibration: m.calibration || null,
        by_segment: m.by_segment || null, by_origin: m.by_origin || null, company: kpTxt(b.company, 40) || 'SLC' })),
    c.env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
      .bind('fcMetricsTs', JSON.stringify(ts)),
  ]);
  await log(c.env, c, c.get('session').team, 'FC_METRICS', kpTxt(b.company, 40) || 'SLC', { keys: Object.keys(m.overall || {}) });
  return c.json({ ok: true });
});

// ---------- 💡 บันทึกสิ่งที่พบ ----------
app.get('/api/findings', async c => {
  await ensureKpiTables(c.env);
  const rows = (await c.env.DB.prepare('SELECT * FROM ai_findings ORDER BY pinned DESC, COALESCE(found_on, created_at) DESC, id DESC LIMIT 300').all()).results || [];
  return c.json({ rows });
});
app.post('/api/findings', requirePlanner, async c => {
  await ensureKpiTables(c.env);
  const b = await c.req.json().catch(() => ({}));
  const ts = nowISO(), team = c.get('session').team;
  if (b.id) {
    await c.env.DB.prepare('UPDATE ai_findings SET company=?, found_on=?, title=?, body=?, tag=?, pinned=? WHERE id=?')
      .bind(kpTxt(b.company, 40), kpTxt(b.found_on, 10), kpTxt(b.title, 300) || '(ไม่มีหัวข้อ)', kpTxt(b.body, 8000), kpTxt(b.tag, 40), b.pinned ? 1 : 0, +b.id).run();
    return c.json({ ok: true, id: +b.id });
  }
  const bulk = Array.isArray(b.rows) ? b.rows.slice(0, 50) : null;
  if (bulk) {                                   // ใส่ชุดแรกให้ตอนเปิดแท็บครั้งแรก
    const st = c.env.DB.prepare('INSERT INTO ai_findings (company, found_on, title, body, tag, pinned, created_by, created_at) VALUES (?,?,?,?,?,?,?,?)');
    await c.env.DB.batch(bulk.map(r => st.bind(kpTxt(r.company, 40), kpTxt(r.found_on, 10), kpTxt(r.title, 300) || '-',
      kpTxt(r.body, 8000), kpTxt(r.tag, 40), r.pinned ? 1 : 0, team, ts)));
    await log(c.env, c, team, 'FINDING_SEED', '', { n: bulk.length });
    return c.json({ ok: true, n: bulk.length });
  }
  const r = await c.env.DB.prepare('INSERT INTO ai_findings (company, found_on, title, body, tag, pinned, created_by, created_at) VALUES (?,?,?,?,?,?,?,?)')
    .bind(kpTxt(b.company, 40), kpTxt(b.found_on, 10) || ts.slice(0, 10), kpTxt(b.title, 300) || '(ไม่มีหัวข้อ)',
      kpTxt(b.body, 8000), kpTxt(b.tag, 40), b.pinned ? 1 : 0, team, ts).run();
  await log(c.env, c, team, 'FINDING_ADD', String(r.meta?.last_row_id || ''), { title: b.title });
  return c.json({ ok: true, id: r.meta?.last_row_id });
});
app.post('/api/findings/delete', requirePlanner, async c => {
  await ensureKpiTables(c.env);
  const { id } = await c.req.json().catch(() => ({}));
  if (!Number.isFinite(+id)) return c.json({ error: 'ไม่ได้ระบุรายการ' }, 400);
  await c.env.DB.prepare('DELETE FROM ai_findings WHERE id = ?').bind(+id).run();
  await log(c.env, c, c.get('session').team, 'FINDING_DELETE', String(id), {});
  return c.json({ ok: true });
});

// ---------- 😊 เสียงจากหน้างาน — **viewer ส่งได้** (ทีมสาขา/warehouse ใช้ PIN viewer) ----------
app.post('/api/feedback/survey', async c => {
  await ensureKpiTables(c.env);
  const b = await c.req.json().catch(() => ({}));
  const kind = ['pulse', 'full'].includes(b.kind) ? b.kind : 'pulse';
  const sc = (b.scores && typeof b.scores === 'object') ? b.scores : null;
  const vals = sc ? Object.values(sc).map(Number).filter(Number.isFinite) : [];
  const score = kpNum(b.score) ?? (vals.length ? vals.reduce((a, x) => a + x, 0) / vals.length : null);
  if (score === null) return c.json({ error: 'ยังไม่ได้ให้คะแนน' }, 400);
  if (score < 0 || score > 10) return c.json({ error: 'คะแนนต้องอยู่ระหว่าง 0–10' }, 400);
  const ts = nowISO(), team = c.get('session').team;
  await c.env.DB.prepare('INSERT INTO survey_responses (company, branch, unit, kind, score, scores, comment, created_by, created_at) VALUES (?,?,?,?,?,?,?,?,?)')
    .bind(kpTxt(b.company || 'SLC', 40), kpTxt(b.branch, 80), kpTxt(b.unit, 40), kind,
      Math.round(score * 100) / 100, sc ? JSON.stringify(sc) : null, kpTxt(b.comment, 2000), team, ts).run();
  await log(c.env, c, team, 'SURVEY_ADD', kind, { branch: b.branch, unit: b.unit, score });
  return c.json({ ok: true });
});
app.post('/api/feedback/stockout', async c => {
  await ensureKpiTables(c.env);
  const b = await c.req.json().catch(() => ({}));
  if (!kpTxt(b.item_name, 200) && !kpTxt(b.code, 60)) return c.json({ error: 'ต้องบอกว่าของอะไรขาด' }, 400);
  const ts = nowISO(), team = c.get('session').team;
  const r = await c.env.DB.prepare(`INSERT INTO stockout_reports
    (company, branch, unit, code, item_name, qty_needed, impact, note, status, reported_by, created_at) VALUES (?,?,?,?,?,?,?,?,'open',?,?)`)
    .bind(kpTxt(b.company || 'SLC', 40), kpTxt(b.branch, 80), kpTxt(b.unit, 40), kpTxt(b.code, 60),
      kpTxt(b.item_name, 200), kpNum(b.qty_needed), kpTxt(b.impact, 40), kpTxt(b.note, 2000), team, ts).run();
  await log(c.env, c, team, 'STOCKOUT_ADD', kpTxt(b.code, 60) || '', { item: b.item_name, branch: b.branch, impact: b.impact });
  return c.json({ ok: true, id: r.meta?.last_row_id });
});
app.post('/api/feedback/stockout/resolve', requirePlanner, async c => {
  await ensureKpiTables(c.env);
  const b = await c.req.json().catch(() => ({}));
  if (!Number.isFinite(+b.id)) return c.json({ error: 'ไม่ได้ระบุรายการ' }, 400);
  const ts = nowISO(), team = c.get('session').team;
  await c.env.DB.prepare('UPDATE stockout_reports SET status = ?, resolved_by = ?, resolved_at = ?, resolved_note = ? WHERE id = ?')
    .bind(b.status === 'open' ? 'open' : 'closed', team, ts, kpTxt(b.resolved_note, 1000), +b.id).run();
  await log(c.env, c, team, 'STOCKOUT_RESOLVE', String(b.id), { note: b.resolved_note });
  return c.json({ ok: true });
});

// GET /api/share-pin — PIN ของทีม "หน้างาน" ไว้ให้ planner เอาไปแปะบอร์ด/บอกทีมสาขา
// ทำเป็น endpoint แยกโดยตั้งใจ **ห้ามฝัง PIN ลงใน app.js** เพราะไฟล์นั้นถูกส่งให้ทุกคนที่เปิดเว็บ
// รวมถึง viewer ทุกทีม — ใครเปิด DevTools ก็เห็นหมด · ตรงนี้ต้องเป็น planner เท่านั้นถึงจะขอได้ และมี log กำกับ
app.get('/api/share-pin', requirePlanner, async c => {
  const t = TEAMS.find(x => x.team.startsWith('หน้างาน'));
  if (!t) return c.json({ error: 'ยังไม่ได้ตั้งทีมหน้างานใน src/pins.js' }, 404);
  await log(c.env, c, c.get('session').team, 'SHARE_PIN_VIEW', t.team);
  return c.json({ pin: t.pin, team: t.team, role: t.role });
});

// ---------- 🏷️ ระบายของใกล้หมดอายุ — บันทึกว่าส่งเรื่องให้ใครแล้ว ----------
// dp เป็น Cloudflare Worker ส่งอีเมลเองไม่ได้ (ไม่มี mail server) — หน้าเว็บจึงร่างอีเมลให้แล้วเปิดโปรแกรมเมล
// ของเครื่องผู้ใช้ · endpoint นี้มีไว้ "บันทึกว่าเคยส่งเรื่องอะไรไปให้ใครเมื่อไร" เพื่อให้ตามย้อนได้
// (กฎเจ้าของ: ทุกอย่างต้องมีที่มาที่ไป) และกันไม่ให้ส่งซ้ำเรื่องเดิมโดยไม่รู้ตัว
// 22 ก.ย. 2569: อีเมลสรุปโปรพิเศษ / งานพิเศษ — dp ส่งอีเมลเองไม่ได้ (Worker ไม่มี mail server) endpoint นี้แค่ log ว่าใครส่งเรื่องอะไรให้ใครเมื่อไร
// kind = PROMO_NOTIFY | EVENT_NOTIFY · payload เก็บยอดเงินที่อยู่ในอีเมล (ที่มาที่ไป ตรวจย้อนได้ว่าตอนส่งตัวเลขเท่าไร)
app.post('/api/notify', requirePlanner, async c => {
  const b = await c.req.json().catch(() => ({}));
  const kind = String(b.kind || '').toUpperCase();
  if (!['PROMO_NOTIFY', 'EVENT_NOTIFY', 'PAGE_REPORT'].includes(kind)) return c.json({ error: 'kind ต้องเป็น PROMO_NOTIFY / EVENT_NOTIFY / PAGE_REPORT' }, 400);   // PAGE_REPORT = ส่งเมลสรุปหน้า (23 ก.ย. 2569)
  if (!Array.isArray(b.to) || !b.to.length) return c.json({ error: 'ไม่มีผู้รับ' }, 400);
  await log(c.env, c, c.get('session').team, kind, String(b.company || b.scope || ''), {
    to: b.to.slice(0, 20), subject: String(b.subject || '').slice(0, 300), scope: String(b.scope || '').slice(0, 200),
    totals: b.totals && typeof b.totals === 'object' ? b.totals : {}, n: +b.n || 0,
  });
  return c.json({ ok: true });
});
app.post('/api/clearance/notify', requirePlanner, async c => {
  const b = await c.req.json().catch(() => ({}));
  const items = Array.isArray(b.items) ? b.items.slice(0, 200) : [];
  if (!items.length) return c.json({ error: 'ไม่มีรายการ' }, 400);
  await log(c.env, c, c.get('session').team, 'CLEARANCE_NOTIFY', String(b.company || ''), {
    to: b.to || [], n: items.length, value: b.value || 0,
    codes: items.map(x => x.code).slice(0, 60), subject: String(b.subject || '').slice(0, 300),
  });
  return c.json({ ok: true, n: items.length });
});

// ============================================================
//  Master จาก Odoo โดยตรง (17 ก.ย. 2569) — แทนการอัปโหลดไฟล์ Excel รายวัน
// ============================================================
// body: { company, months:[YYYY-MM…], rows:[{code, inv_id, name, uom, supplier, cost, soh_ekw, soh_branch, soh_tlh,
//         soh_phm, po_out_ekw, po_out_tlh, usage:[...], whs_guess, lt_guess}], replace, final, totals, note, startedAt }
//
// **กฎสำคัญ: endpoint นี้แตะเฉพาะคอลัมน์ที่ Odoo เป็นเจ้าของ** — ไม่เขียนทับค่าที่ทีม Demand Planning ตั้งเอง
// (class, whs, lt_days, active, sheet_status, remark, update_note, moq, mult, capacity, whs_max) เพราะค่าพวกนั้น
// ไม่มีใน Odoo (ตรวจแล้ว 17 ก.ย. 2569: Class ไม่มีเลย · MOQ ที่มีคือ min_qty ซึ่งเป็น 0/1 ไม่ใช่ของทีม ·
// LT มีบางส่วนที่ product.supplierinfo.delay แต่ครึ่งหนึ่งของ SKU ไม่มีผู้ขายผูกไว้)
// จึงห้ามใช้ upsertItems()/full-row upsert เด็ดขาด — จะล้างค่าที่ทีมตั้งเป็น null ทั้งตาราง
//
// จับคู่ด้วย (company, code) เป็นหลัก แล้ว fallback เป็น inv_id — **ต้องมี company เสมอ** เพราะรหัส SLC-MASTER-INV
// ซ้ำข้ามบริษัทจริง (17 ก.ย. 2569: IN000000034 ที่ Aesthetic Answer = Dexamethasone แต่ที่ Claire = Individual Single Lashes)
// แถวที่ยังไม่มีใน dp จะ INSERT ใหม่โดยใช้ whs_guess (เดาจากที่ของวางอยู่) และ active = 'ACTIVE'
// pr_po / pr_qty / pr_date / pr_eta **ไม่อยู่ในนี้โดยเจตนา** — เป็นของ /api/import/po-dates ซึ่งรันทีหลังในรอบเดียวกัน
// (ถ้าเอามารวมจะกลายเป็น 2 endpoint แย่งกันเขียนคอลัมน์เดียวกัน แล้วลำดับการรันจะกลายเป็นเรื่องเป็นตาย)
const ODOO_COLS = ['inv_id', 'name', 'uom', 'supplier', 'cost', 'soh_ekw', 'soh_branch', 'soh_tlh', 'soh_phm',
  'po_out_ekw', 'po_out_tlh', 'branch_json', 'cost_src', 'cost_po', 'cost_po_date', 'cost_po_ref', 'reserved', 'brstock_json', 'soh_rho'];
app.post('/api/import/odoo-master', requirePlanner, async c => {
  await ensureHotIndexes(c.env);
  await ensureForecastCols(c.env);          // branch_json อยู่ในชุดคอลัมน์ที่สร้างเองตอนรัน
  const body = await c.req.json();
  const company = String(body.company || 'SLC');
  const rows = Array.isArray(body.rows) ? body.rows : [];
  const ts = nowISO();

  // ก้อนแรก: ล้างตัวเลขฝั่ง Odoo ของบริษัทนี้ให้เป็น 0 ก่อน — สินค้าที่ Odoo ไม่ส่งมาแปลว่า "ไม่มีของ ไม่มีการใช้ ไม่มี PO" จริง
  // (ไม่แตะคอลัมน์ที่ทีมตั้งเอง) · แถวที่ไม่ถูกเขียนทับในรอบนี้จะนับเป็น untouched ตอน final ไว้ให้เช็คว่าจับคู่รหัสหลุดไหม
  if (body.replace) {
    // soh_tlh_branch / exp_qty เคยมาจากไฟล์ Master เท่านั้น — Odoo ไม่มีให้ ถ้าไม่ล้างจะค้างค่าเก่าไว้ตลอดกาล
    // (exp_qty มีแหล่งใหม่ที่ดีกว่าแล้ว = sku_lots → หน้าเว็บคำนวณ "ใกล้หมดอายุ" จากรายล็อตจริงแทน ดู lotsOf() ใน app.js)
    await c.env.DB.prepare(`UPDATE items SET soh_ekw = 0, soh_branch = 0, soh_tlh = 0, soh_phm = 0,
      soh_tlh_branch = 0, exp_qty = 0, po_out_ekw = 0, po_out_tlh = 0, reserved = NULL, usage_json = '[]', branch_json = NULL, brstock_json = NULL, soh_rho = NULL WHERE company = ?`).bind(company).run();
  }

  // แถวที่มีอยู่แล้วของบริษัทนี้ — ใช้ตัดสินว่า row ไหน update ได้ row ไหนต้อง insert
  const existing = (await c.env.DB.prepare('SELECT whs, code, inv_id FROM items WHERE company = ?').bind(company).all()).results || [];
  const byCode = new Map(), byInv = new Map();
  for (const r of existing) {
    if (r.code) byCode.set(String(r.code), r);
    if (r.inv_id) byInv.set(String(r.inv_id), r);
  }
  const setSql = ODOO_COLS.map(k => `${k} = ?`).join(', ');
  const updStmt = c.env.DB.prepare(`UPDATE items SET ${setSql}, usage_json = ?, updated_at = ? WHERE company = ? AND code = ?`);
  const insCols = ['company', 'whs', 'code', ...ODOO_COLS, 'usage_json', 'active', 'lt_days', 'updated_at'];
  const insStmt = c.env.DB.prepare(`INSERT INTO items (${insCols.join(',')}) VALUES (${insCols.map(() => '?').join(',')})
    ON CONFLICT(company, whs, code) DO NOTHING`);

  const num = v => (v === undefined || v === null || v === '' || isNaN(v)) ? null : +v;
  const batch = [];
  let updated = 0, inserted = 0;
  for (const r of rows) {
    const code = String(r.code || '').trim(); if (!code) continue;
    const hit = byCode.get(code) || (r.inv_id ? byInv.get(String(r.inv_id)) : null);
    const vals = ODOO_COLS.map(k => k === 'branch_json'
      ? (r.branches && typeof r.branches === 'object' && Object.keys(r.branches).length ? JSON.stringify(r.branches) : null)
      : k === 'brstock_json'   // บอทรุ่นก่อน 5 ต.ค. ไม่ส่ง branch_stock → NULL (หน้าเว็บบอกให้เปิด RUN.bat รุ่นใหม่)
      ? (r.branch_stock && typeof r.branch_stock === 'object' && Object.keys(r.branch_stock).length ? JSON.stringify(r.branch_stock) : null)
      : (['cost', 'cost_po', 'soh_ekw', 'soh_branch', 'soh_tlh', 'soh_phm', 'po_out_ekw', 'po_out_tlh', 'pr_qty', 'reserved', 'soh_rho'].includes(k)
      ? num(r[k]) : (r[k] === undefined || r[k] === '' ? null : r[k])));
    const uj = JSON.stringify(Array.isArray(r.usage) ? r.usage : []);
    if (hit) { batch.push(updStmt.bind(...vals, uj, ts, company, hit.code || code)); updated++; }
    else { batch.push(insStmt.bind(company, r.whs_guess || 'EKW', code, ...vals, uj, 'ACTIVE', num(r.lt_guess), ts)); inserted++; }
    if (batch.length >= 60) { await c.env.DB.batch(batch.splice(0, batch.length)); }
  }
  if (batch.length) await c.env.DB.batch(batch);

  let untouched = null;
  if (body.final) {
    const team = c.get('session').team;
    // แถวของบริษัทนี้ที่ไม่มีข้อมูลจาก Odoo เลยในรอบนี้ — ถ้าเยอะผิดปกติ = จับคู่รหัสหลุด ให้ไปดูก่อนเชื่อตัวเลข
    try {
      const r = await c.env.DB.prepare(`SELECT COUNT(*) AS n FROM items WHERE company = ? AND (updated_at IS NULL OR updated_at < ?)`).bind(company, body.startedAt || ts).first();
      untouched = r?.n ?? null;
    } catch {}
    await saveImportMeta(c.env, { source: 'odoo-master', team, asOf: ts.slice(0, 10), months: body.months,
                                  items: body.totals?.rows ?? (updated + inserted), note: body.note, company });
    // สรุปการเบิกรายสาขาของบริษัทนี้ — คิดครั้งเดียวตอน import แล้วเก็บ 1 แถว (แบบเดียวกับ lotsSummary) ไม่ให้หน้าเว็บอ่านทั้งตารางเอง
    try { await saveBranchSummary(c.env, company, body.months || []); } catch (e) { console.error('branchSummary', String(e?.message || e)); }
    await log(c.env, c, team, 'IMPORT', 'odoo-master', { company, updated: body.totals?.updated ?? updated, inserted: body.totals?.inserted ?? inserted, untouched, months: body.months?.length });
  }
  return c.json({ ok: true, updated, inserted, untouched });
});
// Lot / วันหมดอายุ จาก Odoo (ไฟล์ expiry_dp_*.csv จากแท็บ ⏳ วันหมดอายุ ของ Auto_Approve_Odoo)
// body: { company, rows: [{company, code, product_code, product, lot, location, qty, reserved, exp, mfg, in_date}], replace, final, totals:{rows}, note }
// แทนที่ทั้งก้อน "ต่อบริษัท" (replace=true ในก้อนแรก) — lot ที่ใช้หมดแล้วต้องหายไป ไม่ใช่ค้างอยู่ · ไม่แตะตาราง items เลย
// สร้างตาราง sku_lots ให้เองถ้ายังไม่มี — เจ้าของจะได้ไม่ต้องรัน migration 006 ด้วยมือบน remote ก่อนใช้งานครั้งแรก
// (SQL ชุดเดียวกับ db/migrations/006_sku_lots.sql เป๊ะ · CREATE ... IF NOT EXISTS ทั้งหมด รันซ้ำได้ ไม่แตะข้อมูลเดิม)
async function ensureLotsTable(env) {
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS sku_lots (
      company TEXT NOT NULL DEFAULT 'SLC', code TEXT NOT NULL DEFAULT '', product_code TEXT NOT NULL DEFAULT '', product TEXT,
      lot TEXT NOT NULL, location TEXT NOT NULL, qty REAL DEFAULT 0, reserved REAL DEFAULT 0, exp TEXT, mfg TEXT, in_date TEXT, updated_at TEXT,
      PRIMARY KEY (company, code, product_code, lot, location))`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_lots_code ON sku_lots(company, code)'),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_lots_pcode ON sku_lots(company, product_code)'),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_lots_exp ON sku_lots(exp)'),
  ]);
}
// สรุป lot ต่อสินค้า — คำนวณครั้งเดียวตอน import แล้วเก็บใน settings.lotsSummary
// "ใกล้หมดอายุ" ใช้กรอบ 90 วันเท่ากับที่หน้าเว็บใช้ · ค่าที่เก็บจะถูกคิดใหม่ทุกครั้งที่ import lot รอบใหม่
async function computeLotSummary(env) {
  const today = nowISO().slice(0, 10);
  const soon = new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10);
  return (await env.DB.prepare(`SELECT company, code, product_code, COUNT(*) AS n, SUM(qty) AS qty, MIN(exp) AS min_exp,
      SUM(CASE WHEN exp < ? THEN qty ELSE 0 END) AS expired_qty, SUM(CASE WHEN exp >= ? AND exp <= ? THEN qty ELSE 0 END) AS soon_qty,
      ROUND(AVG(CASE WHEN exp > COALESCE(NULLIF(in_date, ''), NULLIF(mfg, '')) THEN julianday(exp) - julianday(COALESCE(NULLIF(in_date, ''), NULLIF(mfg, ''))) END)) AS shelf_days
      FROM sku_lots GROUP BY company, code, product_code`).bind(today, today, soon).all()).results || [];
}
async function saveLotSummary(env, rows) {
  await env.DB.batch([
    env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
      .bind('lotsSummary', JSON.stringify(rows)),
    env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
      .bind('lotsSummaryTs', JSON.stringify(nowISO())),
  ]);
}

// ── โหมด delta กันโควตาเขียนของ D1 (สร้างใหม่ 21 ก.ย. 2569 — ของเดิม 15–17 ก.ย. หายไปตอนไฟล์ถูกเขียนทับ) ──
// ต้นเหตุที่ D1 "rows written" เกิน 100,000/วันซ้ำแล้วซ้ำอีก: เดิมทุกรอบ = DELETE ทั้งบริษัท (~12,600 ล็อต) แล้ว INSERT กลับทั้งหมด
// และ D1 นับ **ทุกดัชนีเป็นอีก 1 แถว** — sku_lots มี PK + ดัชนี 3 ตัว → ล็อตละ ~5 แถวตอนลบ + ~5 แถวตอนใส่
// = ~120,000 แถวต่อการส่งครั้งเดียว ทั้งที่ของจริงเปลี่ยนวันละไม่กี่ร้อยล็อต (17 ก.ย. โหมด delta เขียนแค่ 186 ล็อต)
//
// body เพิ่ม: mode: 'replace' (ค่าเริ่มต้น = แบบเดิม) | 'delta' · adopt: true (delta ที่คิดจากของจริงใน dp ไม่ต้องเช็ค base_fp)
//   delta → ไม่ลบทั้งชุด · rows = เฉพาะล็อตใหม่/ค่าเปลี่ยน · prune = [{code, product_code, lot, location}] ล็อตที่หายไป
//         · base_fp ต้องตรงกับ lotsMeta[company].fp ที่เก็บไว้ ไม่งั้นตอบ 409 need_full (บอทจะถอยไปส่งทั้งชุดเอง)
//   fp → ลายนิ้วมือของชุดล็อตทั้งบริษัทหลังส่งรอบนี้ (บอทคำนวณ) เก็บตอน final ไว้เทียบรอบหน้า
// upsert มี WHERE "ค่าเปลี่ยนจริง" — แถวที่ส่งมาซ้ำค่าเดิมไม่ถูกเขียน (D1 ไม่นับ) · คำตอบมี pruned เสมอ
// (บอทใช้การมี/ไม่มี pruned ตัดสินว่า dp รุ่นนี้รองรับ delta แล้วหรือยัง — ห้ามเอาออก)
app.post('/api/import/lots', requirePlanner, async c => {
  const body = await c.req.json();
  const rows = Array.isArray(body.rows) ? body.rows : [];
  const prune = Array.isArray(body.prune) ? body.prune : [];
  const company = String(body.company || rows[0]?.company || 'SLC');
  const mode = body.mode === 'delta' ? 'delta' : 'replace';
  const ts = nowISO();
  await ensureLotsTable(c.env);   // ก้อนแรกของทุก import — ไม่ต้องรัน migration ด้วยมือ
  if (mode === 'delta') {
    // adopt = บอทเพิ่งอ่านล็อตทั้งหมดจาก GET /api/lots แล้วคิด diff เทียบกับของจริงใน dp เอง
    // (ใช้ครั้งแรกหลัง deploy / snapshot ในเครื่องหาย — ไม่ต้องลบ+ใส่ทั้งชุด ~120,000 แถวเพื่อ "เริ่มนับใหม่")
    const prev = await getSettings(c.env);
    const have = String(prev.lotsMeta?.[company]?.fp || '');
    if (body.adopt !== true && (!have || have !== String(body.base_fp || ''))) {
      return c.json({ error: 'need_full', message: `ชุดล็อตของ ${company} ใน dp ไม่ตรงกับที่บอทจำไว้ — ต้องส่งใหม่ทั้งชุด` }, 409);
    }
  } else if (body.replace) {
    await c.env.DB.prepare('DELETE FROM sku_lots WHERE company = ?').bind(company).run();
  }
  const stmt = c.env.DB.prepare(`INSERT INTO sku_lots (company, code, product_code, product, lot, location, qty, reserved, exp, mfg, in_date, updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(company, code, product_code, lot, location) DO UPDATE SET
    product = excluded.product, qty = excluded.qty, reserved = excluded.reserved, exp = excluded.exp, mfg = excluded.mfg, in_date = excluded.in_date, updated_at = excluded.updated_at
    WHERE sku_lots.qty IS NOT excluded.qty OR sku_lots.reserved IS NOT excluded.reserved OR sku_lots.exp IS NOT excluded.exp
       OR sku_lots.mfg IS NOT excluded.mfg OR sku_lots.in_date IS NOT excluded.in_date OR sku_lots.product IS NOT excluded.product`);
  const sumChanges = res => (res || []).reduce((a, r) => a + (r?.meta?.changes || 0), 0);
  let n = 0, changed = 0, pruned = 0;
  for (let i = 0; i < rows.length; i += 80) {
    const batch = rows.slice(i, i + 80).filter(r => r.lot && r.location && (r.code || r.product_code)).map(r => stmt.bind(
      String(r.company || company), String(r.code || '').trim(), String(r.product_code || '').trim(), r.product || null, String(r.lot).trim(), String(r.location).trim(),
      +r.qty || 0, +r.reserved || 0, r.exp || null, r.mfg || null, r.in_date || null, ts));
    if (batch.length) { changed += sumChanges(await c.env.DB.batch(batch)); n += batch.length; }
  }
  if (prune.length) {
    const del = c.env.DB.prepare('DELETE FROM sku_lots WHERE company = ? AND code = ? AND product_code = ? AND lot = ? AND location = ?');
    for (let i = 0; i < prune.length; i += 80) {
      const batch = prune.slice(i, i + 80).filter(k => k && k.lot && k.location).map(k => del.bind(
        company, String(k.code || '').trim(), String(k.product_code || '').trim(), String(k.lot).trim(), String(k.location).trim()));
      if (batch.length) pruned += sumChanges(await c.env.DB.batch(batch));
    }
  }
  if (body.final) {
    const team = c.get('session').team;
    const prev = await getSettings(c.env);
    const lotsMeta = { ...(prev.lotsMeta || {}), [company]: { ts, rows: body.totals?.rows ?? n, team, fp: body.fp ? String(body.fp) : null, mode } };
    try { await saveLotSummary(c.env, await computeLotSummary(c.env)); } catch {}   // คิดสรุปให้หน้าเว็บใช้ทันที
    await c.env.DB.batch([
      c.env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind('lotsMeta', JSON.stringify(lotsMeta)),
      c.env.DB.prepare('INSERT INTO imports (ts, source, team, items, usage_rows, months, note) VALUES (?,?,?,?,?,?,?)').bind(ts, 'odoo-lots', team, body.totals?.rows ?? n, 0, '[]', `${body.note || ''} · ${mode}`),
    ]);
    await log(c.env, c, team, 'IMPORT', 'odoo-lots', { company, rows: body.totals?.rows ?? n, mode, changed, pruned, note: body.note });
  }
  return c.json({ ok: true, upserted: n, changed, pruned, mode, company });
});
// manual trigger of the SharePoint (Graph) sync
app.post('/api/import/graph', requirePlanner, async c => {
  try { const r = await syncFromGraph(c.env, { upsertItems, saveImportMeta }); await log(c.env, c, c.get('session').team, 'IMPORT', 'graph', r); return c.json(r); }
  catch (e) { return c.json({ error: String(e.message || e) }, 500); }
});

app.notFound(c => c.req.path.startsWith('/api/') ? c.json({ error: 'not found' }, 404) : c.env.ASSETS.fetch(c.req.raw));

export default {
  fetch: (req, env, ctx) => app.fetch(req, env, ctx),
  // Cron: daily sync from SharePoint when GRAPH_* secrets are configured (Azure App registration — see README §4)
  scheduled: async (event, env, ctx) => {
    ctx.waitUntil((async () => {
      if (env.GRAPH_TENANT_ID) return syncFromGraph(env, { upsertItems, saveImportMeta }).then(r => log(env, null, 'Sync Bot', 'IMPORT', 'graph-cron', r)).catch(e => log(env, null, 'Sync Bot', 'IMPORT_FAIL', 'graph-cron', String(e)));
    })());
  },
};
