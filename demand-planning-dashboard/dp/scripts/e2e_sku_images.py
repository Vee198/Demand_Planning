# -*- coding: utf-8 -*-
"""
E2E (23 ก.ย. 2569): 🖼 รูปสินค้าจาก Odoo — endpoint ที่บอทใช้ + กล่องรูปใน drawer
รันคู่กับ:  npx wrangler dev --local --port 8807  →  python scripts/e2e_sku_images.py 8807
เจ้าของ: "ฉันเห็นใน odoo มันมีรูปด้วย เอารูปมาใส่ได้ไหม"
สิ่งที่ต้องไม่พัง: /missing คืนเฉพาะรหัสที่ยังไม่มีรูป (ACTIVE) · import ใส่ให้ทุกแถว whs ของรหัส · **ไม่ทับรูปที่ทีมใส่เอง** · รูปใหญ่/ไม่ใช่รูป = 400
· drawer โชว์รูป + ป้าย "รูปจาก Odoo (แนบในใบรับของ)" · ตาราง SKU ขึ้น 📷 · log SKU_IMAGES_IMPORT
สร้าง SKU สมมติในบริษัท IMGTST แล้วลบเอง
"""
import re, sys, pathlib, datetime, subprocess
from playwright.sync_api import sync_playwright
PORT = sys.argv[1] if len(sys.argv) > 1 else '8807'; BASE = f'http://127.0.0.1:{PORT}'
ROOT = pathlib.Path(__file__).resolve().parent.parent
PINS = (ROOT / 'src' / 'pins.js').read_text(encoding='utf-8')
PIN = re.search(r"pin:\s*'(\d+)'[^}]*role:\s*'planner'", PINS).group(1)
ok = bad = 0
def chk(c, m):
    global ok, bad
    if c: ok += 1; print('  ✓', m)
    else: bad += 1; print('  ✗', m)
def post(pg, path, body):
    return pg.evaluate("""async ([p, b]) => { const r = await fetch(p, {method:'POST', credentials:'same-origin',
        headers:{'content-type':'application/json'}, body: JSON.stringify(b)}); return {status: r.status, ...(await r.json())}; }""", [path, body])
def put(pg, path, body):
    return pg.evaluate("""async ([p, b]) => { const r = await fetch(p, {method:'PUT', credentials:'same-origin',
        headers:{'content-type':'application/json'}, body: JSON.stringify(b)}); return await r.json(); }""", [path, body])
J = lambda pg, path: pg.evaluate(f"fetch('{path}',{{credentials:'same-origin'}}).then(r=>r.json())")
def d1(sql):
    r = subprocess.run(['npx', 'wrangler', 'd1', 'execute', 'demand-planning', '--local', '--command', sql], cwd=ROOT, capture_output=True, text=True)
    if r.returncode != 0: print(r.stdout[-400:], r.stderr[-400:]); raise SystemExit('d1 fail')
CO = 'IMGTST'; M = ['2025-10', '2025-11', '2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09']
# PNG 1×1 จริง (ให้ <img> โหลดได้)
PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
TEAM_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg=='
def row(code, name, **k):
    d = dict(code=code, inv_id='IN' + code, name=name, uom='pc', supplier='Vendor A', cost=25, soh_ekw=20, soh_branch=0, soh_tlh=0, soh_phm=0,
             po_out_ekw=0, po_out_tlh=0, usage=[10] * 12, whs_guess='EKW', lt_guess=14)
    d.update(k); return d
def login(pg, pin):
    pg.goto(BASE); pg.wait_for_selector('#pinPad button')
    for d in pin: pg.click(f'#pinPad button[data-k="{d}"]')
    pg.wait_for_selector('#app:not(.hidden)', timeout=20000); pg.wait_for_timeout(1200)
def open_sku(pg, code, whs='EKW'):
    pg.goto(BASE + '/#/skus'); pg.wait_for_timeout(900)
    if pg.locator(f'#coSeg button[data-k="{CO}"]').count(): pg.click(f'#coSeg button[data-k="{CO}"]'); pg.wait_for_timeout(600)
    pg.fill('#fq', code); pg.wait_for_timeout(600)
    pg.click(f'tr.row[data-key="{CO}|{whs}|{code}"] td.c-code'); pg.wait_for_timeout(1500)
with sync_playwright() as pw:
    br = pw.chromium.launch(); pg = br.new_page(viewport={'width': 1700, 'height': 1000})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    login(pg, PIN); errs.clear()
    d1(f"DELETE FROM items WHERE company='{CO}'"); d1(f"DELETE FROM sku_media WHERE company='{CO}'")   # กู้สถานะถ้ารอบก่อนถูกขัดจังหวะ
    started = datetime.datetime.utcnow().strftime('%Y-%m-%dT%H:%M:%S.000Z')
    ROWS = [row('IM01', 'Needle Microfine (Size: 33G, Length: 4 mm)'), row('IM02', 'Has team photo'), row('IM03', 'Inactive one'), row('IM04', 'Never gets image')]
    r = post(pg, '/api/import/odoo-master', {'company': CO, 'months': M, 'rows': ROWS, 'replace': True, 'final': True, 'startedAt': started, 'totals': {'rows': 4}})
    chk(r.get('ok'), f'นำเข้า 4 SKU ทดสอบ ({r.get("ok")})')
    d1(f"UPDATE items SET active='INACTIVE' WHERE company='{CO}' AND code='IM03'")
    # IM01 มี 2 แถว (EKW + TLH) — บอทส่งรูปต่อ "รหัส" ครั้งเดียว dp ต้องใส่ให้ทุกแถว whs
    d1(f"INSERT OR IGNORE INTO items (company, whs, code, inv_id, name, active, usage_json, lt_days) SELECT company, 'TLH', code, inv_id, name, active, usage_json, lt_days FROM items WHERE company='{CO}' AND code='IM01'")
    d1(f"DELETE FROM sku_media WHERE company='{CO}'")
    # ทีมใส่รูป IM02 เองก่อน
    put(pg, f'/api/items/{CO}/EKW/IM02/media', {'image': TEAM_PNG, 'dims': 'กล่อง 10 ชิ้น'})
    # ---------- /missing ----------
    m = J(pg, f'/api/import/sku-images/missing?company={CO}')
    codes = {x['code']: x for x in m['rows']}
    chk(set(codes) == {'IM01', 'IM04'}, f'/missing คืนเฉพาะที่ยังไม่มีรูปและ ACTIVE → IM01, IM04 (ได้ {sorted(codes)})')
    chk(sorted(codes['IM01']['whs']) == ['EKW', 'TLH'] and codes['IM01']['inv_id'] == 'INIM01', 'บอกทุก whs + inv_id ให้บอทจับคู่')
    m2 = J(pg, f'/api/import/sku-images/missing?company={CO}&all=1')
    chk({x['code'] for x in m2['rows']} == {'IM01', 'IM03', 'IM04'}, 'all=1 รวม INACTIVE ด้วย')
    # ---------- import ----------
    r = post(pg, '/api/import/sku-images', {'company': CO, 'rows': [
        {'code': 'IM01', 'image': PNG, 'src': 'receipt REC/EKW-WHS-2509-0103'},
        {'code': 'IM02', 'image': PNG, 'src': 'product'},          # ทีมมีรูปแล้ว → ต้องไม่ทับ
        {'code': 'NOPE', 'image': PNG, 'src': 'product'}], 'note': 'e2e'})
    chk(r.get('ok') and r.get('written') == 2 and r.get('skipped') == 1 and r.get('unknown') == 1, f'import: IM01 เขียน 2 แถว (EKW+TLH) · IM02 ข้าม (มีรูปทีม) · NOPE ไม่รู้จัก ({ {k: r.get(k) for k in ("written","skipped","unknown")} })')
    mm = J(pg, f'/api/items/{CO}/EKW/IM02/media')
    chk(mm.get('image') == TEAM_PNG and mm.get('dims') == 'กล่อง 10 ชิ้น', 'รูปที่ทีมใส่เองยังอยู่ (บอทไม่ทับ) และ dims ไม่หาย')
    mm = J(pg, f'/api/items/{CO}/TLH/IM01/media')
    chk(mm.get('image') == PNG and str(mm.get('updated_by', '')).startswith('Odoo (receipt'), f'แถว TLH ของ IM01 ได้รูปด้วย · updated_by บอกที่มา ({mm.get("updated_by")})')
    r2 = post(pg, '/api/import/sku-images', {'company': CO, 'rows': [{'code': 'IM04', 'image': 'data:text/plain;base64,QUJD', 'src': 'product'}]})
    chk(r2.get('status') == 400, 'ไม่ใช่ data:image → 400')
    r3 = post(pg, '/api/import/sku-images', {'company': CO, 'rows': [{'code': 'IM04', 'image': 'data:image/png;base64,' + 'A' * 400001, 'src': 'product'}]})
    chk(r3.get('status') == 400, 'รูปใหญ่เกิน 400KB → 400')
    r4 = post(pg, '/api/import/sku-images', {'company': CO, 'rows': [{'code': 'IM01', 'image': TEAM_PNG, 'src': 'product'}]})
    chk(r4.get('written') == 0 and r4.get('skipped') == 2, 'ส่งซ้ำรหัสที่มีรูปแล้ว → ไม่เขียน (skipped 2)')
    m3 = J(pg, f'/api/import/sku-images/missing?company={CO}')
    chk({x['code'] for x in m3['rows']} == {'IM04'}, 'หลัง import /missing เหลือแค่ IM04')
    lg = J(pg, '/api/logs?limit=30')
    chk(any(l.get('action') == 'SKU_IMAGES_IMPORT' and CO in str(l.get('target', '')) for l in lg), 'มี log SKU_IMAGES_IMPORT')
    # ---------- หน้าเว็บ ----------
    pg.reload(); pg.wait_for_selector('#app:not(.hidden)', timeout=20000); pg.wait_for_timeout(1500)
    pg.goto(BASE + '/#/skus'); pg.wait_for_timeout(900)
    if pg.locator(f'#coSeg button[data-k="{CO}"]').count(): pg.click(f'#coSeg button[data-k="{CO}"]'); pg.wait_for_timeout(600)
    pg.fill('#fq', 'IM01'); pg.wait_for_timeout(600)
    chk('📷' in pg.inner_text(f'tr.row[data-key="{CO}|EKW|IM01"] td.name'), 'ตาราง SKU ขึ้นไอคอน 📷 ที่ IM01')
    open_sku(pg, 'IM01'); pg.wait_for_timeout(1000)
    box = pg.inner_text('#drMedia')
    chk(pg.locator('#drMedia img#drImg').count() == 1 and 'รูปจาก Odoo' in box and 'แนบในใบรับของ' in box, f'drawer โชว์รูป + ป้าย "รูปจาก Odoo (แนบในใบรับของ)" ({box[:60]!r})')
    chk(pg.locator('#drImgDel').count() == 1, 'ทีมยังลบ/เปลี่ยนรูปทับได้ (มีปุ่มลบรูป)')
    pg.click('#drClose'); pg.wait_for_timeout(300)
    open_sku(pg, 'IM02'); pg.wait_for_timeout(1000)
    chk('รูปจาก Odoo' not in pg.inner_text('#drMedia'), 'รูปของทีมไม่ติดป้าย Odoo')
    pg.click('#drClose'); pg.wait_for_timeout(300)
    chk(not errs, f'ไม่มี JS error ({errs[:2]})')
    d1(f"DELETE FROM sku_media WHERE company='{CO}'"); d1(f"DELETE FROM items WHERE company='{CO}'"); d1(f"DELETE FROM sku_settings WHERE company='{CO}'")
    chk(True, 'ลบ SKU/รูปทดสอบแล้ว')
    br.close()
print(f'ผ่าน {ok} · ตก {bad}')
sys.exit(1 if bad else 0)
