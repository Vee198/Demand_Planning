// ============================================================
//  Connector: SharePoint / OneDrive Excel via Microsoft Graph (Phase 2 — optional)
//  Requires secrets:  GRAPH_TENANT_ID, GRAPH_CLIENT_ID, GRAPH_CLIENT_SECRET
//                     GRAPH_DRIVE_ID, GRAPH_ITEM_ID   (the workbook)
//  App registration needs Application permission Files.Read.All (admin consent).
//  Reads computed cell VALUES through the Workbook API — no xlsx parsing needed.
// ============================================================
import { parseMaster, parseCostSheet, parseVendorSheet, applyCosts } from '../public/js/parser.js';

const SHEET_MASTER = 'Master (new UOM) #2';
const SHEET_COST = 'Cost per Unit';
const SHEET_VENDOR = 'Cost_Vender';

async function token(env) {
  const r = await fetch(`https://login.microsoftonline.com/${env.GRAPH_TENANT_ID}/oauth2/v2.0/token`, {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: env.GRAPH_CLIENT_ID, client_secret: env.GRAPH_CLIENT_SECRET, scope: 'https://graph.microsoft.com/.default', grant_type: 'client_credentials' }),
  });
  if (!r.ok) throw new Error('Graph token failed: ' + await r.text());
  return (await r.json()).access_token;
}
async function usedRange(env, tok, sheet) {
  const url = `https://graph.microsoft.com/v1.0/drives/${env.GRAPH_DRIVE_ID}/items/${env.GRAPH_ITEM_ID}/workbook/worksheets('${encodeURIComponent(sheet)}')/usedRange(valuesOnly=true)?$select=values`;
  const r = await fetch(url, { headers: { authorization: 'Bearer ' + tok } });
  if (!r.ok) throw new Error(`Graph read ${sheet} failed: ` + await r.text());
  return (await r.json()).values;
}
export async function syncFromGraph(env, { upsertItems, saveImportMeta }) {
  if (!env.GRAPH_TENANT_ID || !env.GRAPH_CLIENT_ID || !env.GRAPH_CLIENT_SECRET || !env.GRAPH_DRIVE_ID || !env.GRAPH_ITEM_ID)
    throw new Error('ยังไม่ได้ตั้งค่า GRAPH_* secrets (ดู README ส่วน "เชื่อมต่อ SharePoint อัตโนมัติ")');
  const tok = await token(env);
  const master = await usedRange(env, tok, SHEET_MASTER);
  let costs = {}, vendors = {};
  try { costs = parseCostSheet(await usedRange(env, tok, SHEET_COST)); } catch (e) { console.warn(e.message); }
  try { vendors = parseVendorSheet(await usedRange(env, tok, SHEET_VENDOR)); } catch (e) { console.warn(e.message); }
  const parsed = parseMaster(master);
  applyCosts(parsed.items, costs, vendors);
  const ts = new Date().toISOString();
  const n = await upsertItems(env, parsed.items, ts);
  await saveImportMeta(env, { source: 'graph', team: 'Sync Bot', asOf: parsed.asOf, months: parsed.months, items: n });
  return { ok: true, items: n, months: parsed.months, asOf: parsed.asOf };
}
