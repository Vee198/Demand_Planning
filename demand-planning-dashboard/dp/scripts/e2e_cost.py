# -*- coding: utf-8 -*-
"""
E2E: ต้นทุน/หน่วยจาก Odoo + ป้ายที่มา (22 ก.ย. 2569)
รันคู่กับ:  npx wrangler dev --local --port 8807  →  python scripts/e2e_cost.py 8807
เจ้าของ: "รายการ SKU ใส่ต้นทุนต่อหน่วยลงไปด้วยได้ไหม ใน Odoo น่าจะมี"
สิ่งที่ต้องไม่พัง: import odoo-master เก็บ cost_src/cost_po/cost_po_date/cost_po_ref · ตาราง SKU มีคอลัมน์ต้นทุน/หน่วย (ไม่ซ่อน)
พร้อมป้ายที่มาเมื่อไม่ใช่ Cost ของ Odoo · drawer โชว์ต้นทุน + ที่มา + "ไม่มีต้นทุน" เมื่อไม่มี · บอทรุ่นเก่า (ไม่ส่ง cost_src) ยังผ่าน
"""
import re, sys, pathlib, json, subprocess, os, datetime
from playwright.sync_api import sync_playwright
PORT = sys.argv[1] if len(sys.argv) > 1 else '8807'; BASE = f'http://127.0.0.1:{PORT}'
ROOT = pathlib.Path(__file__).resolve().parent.parent
PIN = re.search(r"pin:\s*'(\d+)'[^}]*role:\s*'planner'", (ROOT / 'src' / 'pins.js').read_text(encoding='utf-8')).group(1)
ok = bad = 0
def chk(c, m):
    global ok, bad
    if c: ok += 1; print('  ✓', m)
    else: bad += 1; print('  ✗', m)
def post(pg, path, body):
    return pg.evaluate("""async ([p, b]) => { const r = await fetch(p, {method:'POST', credentials:'same-origin',
        headers:{'content-type':'application/json'}, body: JSON.stringify(b)}); return await r.json(); }""", [path, body])
J = lambda pg, path: pg.evaluate(f"fetch('{path}',{{credentials:'same-origin'}}).then(r=>r.json())")
CO = 'COSTTEST'; M = ['2026-07', '2026-08']
def row(code, name, cost, src, po=None, **k):
    return dict(code=code, inv_id='X-' + code, name=name, uom='pc', supplier='V', cost=cost, cost_src=src, soh_ekw=10, soh_branch=0, soh_tlh=0, soh_phm=0,
                po_out_ekw=0, po_out_tlh=0, usage=[3, 4], whs_guess='EKW', lt_guess=14, cost_po=(po or {}).get('unit'), cost_po_date=(po or {}).get('date'), cost_po_ref=(po or {}).get('ref'), **k)
ROWS = [row('CT01', 'Cost from Odoo', 55, 'std', {'unit': 60, 'date': '2026-09-01', 'ref': 'PO2609-0001'}),
        row('CT02', 'Cost from PO', 100, 'po', {'unit': 100, 'date': '2026-09-15', 'ref': 'PO2609-0002'}),
        row('CT03', 'No cost at all', 0, '')]
with sync_playwright() as pw:
    br = pw.chromium.launch(); pg = br.new_page(viewport={'width': 1700, 'height': 1000})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('#pinPad button')
    for d in PIN: pg.click(f'#pinPad button[data-k="{d}"]')
    pg.wait_for_selector('#app:not(.hidden)', timeout=20000); pg.wait_for_timeout(1000); errs.clear()
    started = datetime.datetime.utcnow().strftime('%Y-%m-%dT%H:%M:%S.000Z')
    r = post(pg, '/api/import/odoo-master', {'company': CO, 'months': M, 'rows': ROWS, 'replace': True, 'final': True, 'startedAt': started, 'totals': {'rows': 3}})
    chk(r.get('ok'), f'นำเข้า 3 SKU พร้อม cost_src ({r})')
    items = {i['code']: i for i in J(pg, '/api/items?all=1')['items'] if i['company'] == CO}
    chk(items['CT01']['cost'] == 55 and items['CT01']['cost_src'] == 'std' and items['CT01']['cost_po'] == 60 and items['CT01']['cost_po_ref'] == 'PO2609-0001', 'เก็บ cost + cost_src + PO ล่าสุดแยกกัน')
    chk(items['CT02']['cost'] == 100 and items['CT02']['cost_src'] == 'po' and items['CT02']['cost_po_date'] == '2026-09-15', 'SKU ที่ต้นทุนมาจาก PO เก็บวันที่ PO')
    chk(not items['CT03']['cost'] and not items['CT03']['cost_src'], 'SKU ไม่มีต้นทุน = 0 และ cost_src ว่าง')
    pg.reload(); pg.wait_for_selector('#app:not(.hidden)', timeout=20000); pg.wait_for_timeout(1500)
    pg.goto(BASE + '/#/skus'); pg.wait_for_timeout(1200)
    if pg.locator(f'#coSeg button[data-k="{CO}"]').count(): pg.click(f'#coSeg button[data-k="{CO}"]'); pg.wait_for_timeout(800)
    th = pg.locator('th[data-key="unitCost"]')
    chk(th.count() == 1 and 'ต้นทุน/หน่วย' in th.inner_text(), 'ตาราง SKU มีคอลัมน์ "ต้นทุน/หน่วย"')
    chk('m-hide' not in (th.get_attribute('class') or ''), 'คอลัมน์ไม่ถูกซ่อน')
    def cell(code): return pg.locator(f'tr.row[data-key="{CO}|EKW|{code}"] td.c-unitCost')
    chk('฿55' in cell('CT01').inner_text() and 'PO' not in cell('CT01').inner_text(), 'ต้นทุนจาก Odoo โชว์ตัวเลขเฉยๆ ไม่มีป้าย')
    chk('฿100' in cell('CT02').inner_text() and 'PO ล่าสุด' in cell('CT02').inner_text(), 'ต้นทุนจาก PO มีป้าย "PO ล่าสุด"')
    chk('2026' not in cell('CT02').inner_text() and 'PO2609-0002' in (cell('CT02').locator('.tag').get_attribute('title') or ''), 'ชี้ป้ายเห็นเลข PO ที่มา')
    chk(cell('CT03').inner_text().strip() == '–', 'ไม่มีต้นทุน = "–"')
    pg.click(f'tr.row[data-key="{CO}|EKW|CT02"] td.c-code'); pg.wait_for_timeout(1200)
    h = pg.inner_text('.drawer-head')
    chk('ต้นทุน ฿100' in h and 'PO ล่าสุด' in h, 'drawer โชว์ต้นทุน + ป้าย PO ล่าสุด')
    pg.click('#drClose'); pg.wait_for_timeout(300)
    pg.click(f'tr.row[data-key="{CO}|EKW|CT03"] td.c-code'); pg.wait_for_timeout(1200)
    chk('ไม่มีต้นทุน' in pg.inner_text('.drawer-head'), 'drawer ของ SKU ไม่มีต้นทุนขึ้นป้าย "ไม่มีต้นทุน"')
    pg.click('#drClose')
    # บอทรุ่นเก่า
    old = [{k: v for k, v in x.items() if not k.startswith('cost_')} for x in ROWS]
    r = post(pg, '/api/import/odoo-master', {'company': CO, 'months': M, 'rows': old, 'replace': True, 'final': True, 'startedAt': started, 'totals': {'rows': 3}})
    items = {i['code']: i for i in J(pg, '/api/items?all=1')['items'] if i['company'] == CO}
    chk(r.get('ok') and items['CT01']['cost'] == 55 and not items['CT01']['cost_src'], 'บอทรุ่นเก่า (ไม่ส่ง cost_src) นำเข้าได้ และล้างที่มาเก่า')
    real = [e for e in errs if 'ResizeObserver' not in e]
    chk(not real, f'ไม่มี JS error ({len(real)})' + ('' if not real else ' → ' + real[0][:200]))
    br.close()
subprocess.run(['npx.cmd' if os.name == 'nt' else 'npx', 'wrangler', 'd1', 'execute', 'demand-planning', '--local', '--command', f"DELETE FROM items WHERE company='{CO}'"], cwd=str(ROOT), capture_output=True, shell=(os.name == 'nt'))
print(f'\n{"=" * 52}\nผ่าน {ok} · ไม่ผ่าน {bad}')
sys.exit(1 if bad else 0)
