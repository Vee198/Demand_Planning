// ============================================================
//  SharePoint / OneDrive connector using the planner's OWN Microsoft account
//  (OAuth device-code flow, delegated Graph permissions — no Azure app registration needed
//   as long as the tenant allows the public client below; override with MS_CLIENT_ID secret)
//
//  Flow:  POST /api/ms/start  -> {user_code, verification_uri}   user signs in at microsoft.com/devicelogin
//         POST /api/ms/poll   -> stores refresh token in D1 settings (key ms_auth)
//         POST /api/ms/sync   -> reads the shared workbook through the Graph *workbook* API (computed values,
//                                no xlsx parsing) and imports it.  Cron does the same nightly.
// ============================================================
import { parseMaster, parseCostSheet, parseVendorSheet, applyCosts } from '../public/js/parser.js';

const DEFAULT_CLIENT = '14d82eec-204b-4c2f-b7e8-296a70dab67e'; // Microsoft Graph PowerShell public client (multi-tenant, supports Graph Files scopes via user consent)
const SCOPE = 'https://graph.microsoft.com/Files.Read.All https://graph.microsoft.com/Sites.Read.All offline_access openid profile';
const SHEETS = { master: ['Master Special', 'Master (new UOM) #2'], cost: 'Cost per Unit', vendor: 'Cost_Vender' };
const clientId = env => env.MS_CLIENT_ID || DEFAULT_CLIENT;
const tenant = env => env.MS_TENANT || 'organizations';

async function getSetting(env, key) { const r = await env.DB.prepare('SELECT value FROM settings WHERE key = ?').bind(key).first(); try { return r ? JSON.parse(r.value) : null; } catch { return null; } }
async function setSetting(env, key, val) { await env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind(key, JSON.stringify(val)).run(); }

export async function msDeviceStart(env) {
  const r = await fetch(`https://login.microsoftonline.com/${tenant(env)}/oauth2/v2.0/devicecode`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: clientId(env), scope: SCOPE }) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error_description || j.error || 'device code failed');
  return { user_code: j.user_code, device_code: j.device_code, verification_uri: j.verification_uri, expires_in: j.expires_in, interval: j.interval || 5, message: j.message };
}
export async function msDevicePoll(env, device_code, team) {
  const r = await fetch(`https://login.microsoftonline.com/${tenant(env)}/oauth2/v2.0/token`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: clientId(env), grant_type: 'urn:ietf:params:oauth:grant-type:device_code', device_code }) });
  const j = await r.json();
  if (j.error === 'authorization_pending' || j.error === 'slow_down') return { pending: true };
  if (!r.ok) throw new Error(j.error_description || j.error);
  const me = await fetch('https://graph.microsoft.com/v1.0/me?$select=displayName,userPrincipalName', { headers: { authorization: 'Bearer ' + j.access_token } }).then(x => x.json()).catch(() => ({}));
  await setSetting(env, 'ms_auth', { refresh_token: j.refresh_token, access_token: j.access_token, expires_at: Date.now() + (j.expires_in - 60) * 1000, user: me.userPrincipalName || me.displayName || '', connected_by: team, connected_at: new Date().toISOString() });
  return { ok: true, user: me.userPrincipalName || '' };
}
async function accessToken(env) {
  const a = await getSetting(env, 'ms_auth');
  if (!a?.refresh_token) throw new Error('ยังไม่ได้เชื่อมบัญชี Microsoft (กด "เชื่อม SharePoint" ที่หน้า อัปเดตข้อมูล)');
  if (a.access_token && a.expires_at > Date.now()) return a.access_token;
  const r = await fetch(`https://login.microsoftonline.com/${tenant(env)}/oauth2/v2.0/token`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: clientId(env), grant_type: 'refresh_token', refresh_token: a.refresh_token, scope: SCOPE }) });
  const j = await r.json();
  if (!r.ok) throw new Error('ต่ออายุ token ไม่สำเร็จ (' + (j.error_description || j.error) + ') — กรุณาเชื่อมบัญชีใหม่');
  await setSetting(env, 'ms_auth', { ...a, refresh_token: j.refresh_token || a.refresh_token, access_token: j.access_token, expires_at: Date.now() + (j.expires_in - 60) * 1000 });
  return j.access_token;
}
export async function msStatus(env) {
  const a = await getSetting(env, 'ms_auth'); const cfg = await getSetting(env, 'ms_share');
  return { connected: !!a?.refresh_token, user: a?.user || null, connected_at: a?.connected_at || null, shareUrl: cfg?.url || null, lastSync: cfg?.lastSync || null, lastError: cfg?.lastError || null };
}
export async function msDisconnect(env) { await env.DB.prepare("DELETE FROM settings WHERE key IN ('ms_auth')").run(); }

// Graph "shares" API accepts the SharePoint link itself:  /shares/u!{base64url(url)}/driveItem
const shareId = url => 'u!' + btoa(url).replace(/=+$/, '').replace(/\//g, '_').replace(/\+/g, '-');
async function sheetValues(tok, item, name) {
  const u = `https://graph.microsoft.com/v1.0/shares/${item}/driveItem/workbook/worksheets('${encodeURIComponent(name.replace(/'/g, "''"))}')/usedRange(valuesOnly=true)?$select=values`;
  const r = await fetch(u, { headers: { authorization: 'Bearer ' + tok } });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`อ่าน sheet "${name}" ไม่สำเร็จ: ${r.status} ${(await r.text()).slice(0, 200)}`);
  return (await r.json()).values;
}
export async function syncFromShare(env, io, shareUrl) {
  const cfg = (await getSetting(env, 'ms_share')) || {};
  const url = (shareUrl || cfg.url || '').trim();
  if (!url) throw new Error('ยังไม่ได้ใส่ลิงก์ไฟล์ SharePoint');
  try { return await doSync(env, io, url, cfg); }
  catch (e) { await setSetting(env, 'ms_share', { ...cfg, url, lastError: String(e.message || e), lastErrorAt: new Date().toISOString() }); throw e; }
}
async function doSync(env, { upsertItems, saveImportMeta }, url, cfg) {
  const tok = await accessToken(env);
  const item = shareId(url.split('?')[0].includes('_layouts') ? url : url); // full link works; Graph resolves it
  // sanity: resolve the item first (gives a clearer error than the workbook call)
  const meta = await fetch(`https://graph.microsoft.com/v1.0/shares/${item}/driveItem?$select=name,lastModifiedDateTime,size`, { headers: { authorization: 'Bearer ' + tok } });
  if (!meta.ok) throw new Error(`เปิดไฟล์จากลิงก์ไม่ได้ (${meta.status}): ${(await meta.text()).slice(0, 200)}`);
  const info = await meta.json();
  let master = null, sheetName = null;
  for (const n of SHEETS.master) { master = await sheetValues(tok, item, n); if (master) { sheetName = n; break; } }
  if (!master) throw new Error('ไม่พบ sheet Master Special / Master (new UOM) #2 ในไฟล์');
  const costs = parseCostSheet((await sheetValues(tok, item, SHEETS.cost)) || []);
  const vendors = parseVendorSheet((await sheetValues(tok, item, SHEETS.vendor)) || []);
  const parsed = parseMaster(master);
  applyCosts(parsed.items, costs, vendors);
  const ts = new Date().toISOString();
  await env.DB.prepare('DELETE FROM items').run();
  const n = await upsertItems(env, parsed.items, ts);
  await env.DB.batch(['sku_settings', 'sku_media'].map(t => env.DB.prepare(`UPDATE OR IGNORE ${t} SET whs = (SELECT i.whs FROM items i WHERE i.code = ${t}.code LIMIT 1) WHERE NOT EXISTS (SELECT 1 FROM items i WHERE i.code = ${t}.code AND i.whs = ${t}.whs) AND EXISTS (SELECT 1 FROM items i WHERE i.code = ${t}.code)`)));
  await saveImportMeta(env, { source: 'sharepoint', team: 'Sync', asOf: parsed.asOf, months: parsed.months, items: n, note: `${info.name} · ${sheetName} · แก้ไขล่าสุด ${info.lastModifiedDateTime}` });
  await setSetting(env, 'ms_share', { url, lastSync: ts, lastError: null, file: info.name, modified: info.lastModifiedDateTime });
  return { ok: true, items: n, months: parsed.months, asOf: parsed.asOf, sheet: sheetName, file: info.name, modified: info.lastModifiedDateTime };
}
