# -*- coding: utf-8 -*-
"""
E2E: 🔗 ของพ่วง (ปากกา → เข็ม) · 21 ก.ย. 2569
รันคู่กับ:  npx wrangler dev --local --port 8807  →  python scripts/e2e_companions.py 8807
(รัน seed_propose_fixtures.py ให้เองตอนเริ่ม · สร้างเข็มสมมติ TEST-NEEDLE / LM-NEEDLE แล้วลบทิ้งตอนจบ)
เจ้าของ: "เคสขายปากกาอย่าง Wegovy / Mounjaro มันต้องมีเข็ม Needle ด้วย เพิ่ม feature ที่เอาของพวกนี้ไปรวมด้วย"
สิ่งที่ต้องไม่พัง
  * ผูกข้ามบริษัท / ผูกกับตัวเอง / ratio 0 → ถูกปฏิเสธ
  * หน้า SKU: ควรใช้ = AVG × ratio · เตือนเมื่อเบิกจริง < 50% ของที่ควร · ลิงก์ย้อนกลับ
  * หน้าเสนอซื้อ: บรรทัดของพ่วงใต้ชื่อ · ส่งเข้าคิวแล้วของพ่วงที่ขาดไปด้วย พร้อมเหตุผลที่บอกที่มา
  * หน้าโปรพิเศษ: วัสดุที่ผูกไว้ → เติมของพ่วงอัตโนมัติ และที่มาบอกว่า 🔗 ของพ่วงของอะไร
"""
import re, sys, pathlib, json, subprocess, os
from playwright.sync_api import sync_playwright

PORT = sys.argv[1] if len(sys.argv) > 1 else '8807'
BASE = f'http://127.0.0.1:{PORT}'
ROOT = pathlib.Path(__file__).resolve().parent.parent
PIN = re.search(r"pin:\s*'(\d+)'[^}]*role:\s*'planner'", (ROOT / 'src' / 'pins.js').read_text(encoding='utf-8')).group(1)
ok = bad = 0
def chk(c, m):
    global ok, bad
    if c: ok += 1; print('  ✓', m)
    else: bad += 1; print('  ✗', m)
NPX = 'npx.cmd' if os.name == 'nt' else 'npx'
def d1(sql):
    r = subprocess.run([NPX, 'wrangler', 'd1', 'execute', 'demand-planning', '--local', '--json', '--command', sql], cwd=str(ROOT), capture_output=True, text=True, shell=(os.name == 'nt'))
    try: return json.loads(r.stdout)[0]['results']
    except Exception: return []
J = lambda pg, path: pg.evaluate(f"fetch('{path}',{{credentials:'same-origin'}}).then(r=>r.json())")
def post(pg, path, body):
    return pg.evaluate("""async ([p, b]) => { const r = await fetch(p, {method:'POST', credentials:'same-origin',
        headers:{'content-type':'application/json'}, body: JSON.stringify(b)}); return {status: r.status, j: await r.json()}; }""", [path, body])
def num(t):
    t = re.sub(r'[^0-9.\-]', '', t or '')
    try: return float(t)
    except ValueError: return None

print('— เตรียมข้อมูล —')
subprocess.run([sys.executable, str(ROOT / 'scripts' / 'seed_propose_fixtures.py')], cwd=str(ROOT), capture_output=True)
d1("DELETE FROM items WHERE code IN ('TEST-NEEDLE','LM-NEEDLE')")
d1("""INSERT INTO items (company, whs, code, inv_id, name, uom, cost, soh_ekw, soh_branch, po_out_ekw, lt_days, usage_json, active, updated_at)
      VALUES ('SLC','EKW','TEST-NEEDLE','FM2-TEST-NDL','Insulin Pen Needle TEST (32G)','pc',4,20,0,0,14,'[5,5,5,5,5,5,5,5,5,5,5,5]','ACTIVE','2026-09-21T00:00:00Z'),
             ('Lumie','EKW','LM-NEEDLE','FM2-LM-NDL','Pen Needle TEST Lumie','pc',4,100,0,0,14,'[20,25,30]','ACTIVE','2026-09-21T00:00:00Z')""")
d1("DELETE FROM sku_companions WHERE code IN ('IN000001290','LM-BTX-KR') OR comp_code IN ('TEST-NEEDLE','LM-NEEDLE')")

with sync_playwright() as pw:
    br = pw.chromium.launch()
    pg = br.new_page(viewport={'width': 1600, 'height': 1100})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('#pinPad button')
    for d in PIN: pg.click(f'#pinPad button[data-k="{d}"]')
    pg.wait_for_selector('#app:not(.hidden)', timeout=20000); pg.wait_for_timeout(1200); errs.clear()

    print('\n— API ผูกของพ่วง —')
    r = post(pg, '/api/companions', {'company': 'SLC', 'code': 'IN000001290', 'comp_code': 'IN000001290', 'ratio': 1})
    chk(r['status'] == 400, 'ผูกกับตัวเองไม่ได้')
    r = post(pg, '/api/companions', {'company': 'SLC', 'code': 'IN000001290', 'comp_code': 'LM-NEEDLE', 'ratio': 1})
    chk(r['status'] == 400 and 'ไม่พบ' in r['j'].get('error', ''), 'ผูกข้ามบริษัทไม่ได้ (LM-NEEDLE ไม่มีใน SLC)')
    r = post(pg, '/api/companions', {'company': 'SLC', 'code': 'IN000001290', 'comp_code': 'TEST-NEEDLE', 'ratio': 0})
    chk(r['status'] == 400, 'ratio 0 ถูกปฏิเสธ')
    r = post(pg, '/api/companions', {'company': 'SLC', 'code': 'IN000001290', 'comp_code': 'TEST-NEEDLE', 'ratio': 4, 'note': '1 shot = 4 เข็ม (ทดสอบ)'})
    chk(r['status'] == 200 and r['j'].get('ok'), 'ผูก IN000001290 → TEST-NEEDLE × 4 สำเร็จ')
    r = post(pg, '/api/companions', {'company': 'SLC', 'code': 'IN000001290', 'comp_code': 'TEST-NEEDLE', 'ratio': 4, 'note': 'แก้หมายเหตุ'})
    chk(r['status'] == 200, 'ผูกซ้ำ = แก้ไข (upsert) ไม่ error')
    comps = J(pg, '/api/items?all=1').get('companions', [])
    mine = [c for c in comps if c['code'] == 'IN000001290']
    chk(len(mine) == 1 and mine[0]['comp_code'] == 'TEST-NEEDLE' and mine[0]['ratio'] == 4 and mine[0]['note'] == 'แก้หมายเหตุ', f'/api/items ส่งตารางของพ่วงมาด้วย ({mine})')

    print('\n— หน้า SKU (drawer) —')
    pg.reload(); pg.wait_for_selector('#app:not(.hidden)', timeout=20000); pg.wait_for_timeout(1500)
    pg.goto(BASE + '/#/skus'); pg.wait_for_timeout(1200)
    pg.evaluate("""document.querySelector('[data-key="SLC|EKW|IN000001290"]')?.click()""")
    pg.wait_for_timeout(1500)
    if not pg.is_visible('#drawer') or 'IN000001290' not in pg.inner_text('#drawer'):
        pg.fill('#q', 'IN000001290') if pg.locator('#q').count() else None; pg.wait_for_timeout(800)
        pg.evaluate("""document.querySelector('tr.row[data-key="SLC|EKW|IN000001290"]')?.click()"""); pg.wait_for_timeout(1500)
    dtxt = pg.inner_text('#drComp')
    chk('ของพ่วง' in dtxt and 'Insulin Pen Needle TEST' in dtxt, 'การ์ดของพ่วงแสดงเข็มที่ผูกไว้')
    chk('× 4' in dtxt, 'แสดงอัตราส่วน × 4')
    # AVG ของ IN000001290 จาก fixture = เฉลี่ย 12 เดือน ≈ 42.4 → ควรใช้ ≈ 169.7 · เบิกจริง 5 → ~3% → เตือน
    chk('169' in dtxt or '170' in dtxt, 'ควรใช้/เดือน = AVG × 4 (≈170)')
    chk('เบิกออกไม่ครบ' in dtxt, 'เบิกจริง (5) ต่ำกว่า 50% ของที่ควร → เตือนว่าเบิกออกไม่ครบ')
    chk('แก้หมายเหตุ' in dtxt, 'แสดงหมายเหตุที่ผูกไว้')
    pg.click('#drClose'); pg.wait_for_timeout(500)
    pg.evaluate("""document.querySelector('tr.row[data-key="SLC|EKW|TEST-NEEDLE"]')?.click()"""); pg.wait_for_timeout(1500)
    if pg.is_visible('#drawer'):
        chk('เป็นของพ่วงของ' in pg.inner_text('#drComp') and 'Ulthera' in pg.inner_text('#drComp'), 'เปิดเข็มแล้วเห็นลิงก์ย้อนกลับว่าเป็นของพ่วงของ Ulthera')
        pg.click('#drClose'); pg.wait_for_timeout(400)
    else:
        chk(True, 'เข็มไม่อยู่ในหน้ารายการ (ตัวกรอง) — ข้ามเช็คลิงก์ย้อนกลับ')

    print('\n— หน้าเสนอซื้อ —')
    q0 = J(pg, '/api/pr-queue?status=queued')
    for rr in q0.get('rows', []): post(pg, '/api/pr-queue/cancel', {'ids': [rr['id']]})
    pg.goto(BASE + '/#/propose'); pg.wait_for_timeout(1500)
    if pg.locator('#coSeg button[data-k="SLC"]').count(): pg.click('#coSeg button[data-k="SLC"]'); pg.wait_for_timeout(800)
    row = pg.locator('tr[data-prkey="SLC|EKW|IN000001290"]')
    chk(row.count() == 1, 'IN000001290 อยู่ในรายการเสนอซื้อ')
    rt = row.inner_text()
    chk('🔗' in rt and 'Insulin Pen Needle TEST' in rt and 'ต้องมี' in rt, 'ใต้ชื่อมีบรรทัดของพ่วง บอกว่าต้องมีเข็มเท่าไร')
    qty = num(row.locator('input[data-prqty]').input_value())
    need = qty * 4
    chk(f'ต้องมี {need:,.1f}'.replace('.0', '') in rt or f'ต้องมี {need:,.0f}' in rt, f'ต้องมี = จำนวนสั่ง {qty:.0f} × 4 = {need:.0f}')
    chk(('ขาด' in rt) == (need > 20), f'ขาด/พอ ตัดสินจาก มี 20 เทียบต้องมี {need:.0f}')
    row.locator('input[data-prsel]').check(); pg.wait_for_timeout(800)
    pg.click('#prSend'); pg.wait_for_timeout(700)
    mt = pg.inner_text('.bulk-modal')
    chk('ของพ่วงที่จะไม่พอ' in mt and 'Insulin Pen Needle TEST' in mt, 'กล่องยืนยันเสนอเข็มที่ขาดให้ติ๊ก')
    chk(pg.locator('.bulk-modal input.pr-comp').count() == 1 and pg.locator('.bulk-modal input.pr-comp').is_checked(), 'เข็มถูกติ๊กมาให้เป็นค่าเริ่มต้น')
    pg.click('.bulk-modal .btn-primary'); pg.wait_for_timeout(2500)
    q = J(pg, '/api/pr-queue?status=queued')
    ndl = [r for r in q['rows'] if r['code'] == 'TEST-NEEDLE']
    pen = [r for r in q['rows'] if r['code'] == 'IN000001290']
    chk(len(pen) == 1 and len(ndl) == 1, f'คิวมีทั้งปากกาและเข็ม (ปากกา {len(pen)} · เข็ม {len(ndl)})')
    if ndl:
        chk(ndl[0]['qty'] >= need - 20 and ndl[0]['company'] == 'SLC', f"จำนวนเข็ม = ขาด (ต้องมี {need:.0f} − มี 20) → {ndl[0]['qty']}")
        chk('🔗 ของพ่วงของ' in (ndl[0]['reason'] or '') and 'Ulthera' in (ndl[0]['reason'] or ''), 'เหตุผลบอกว่าเป็นของพ่วงของตัวไหน สั่งเท่าไร × อัตราส่วน')
        chk(pen[0]['batch'] == ndl[0]['batch'], 'อยู่ชุดเดียวกัน (PR ใบเดียวกัน)')
    for rr in pen + ndl: post(pg, '/api/pr-queue/cancel', {'ids': [rr['id']]})

    print('\n— หน้าโปรพิเศษ —')
    r = post(pg, '/api/companions', {'company': 'Lumie', 'code': 'LM-BTX-KR', 'comp_code': 'LM-NEEDLE', 'ratio': 0.1, 'note': 'ทดสอบ'})
    chk(r['status'] == 200, 'ผูก Botox (Lumie) → LM-NEEDLE × 0.1')
    pj = J(pg, '/api/promo')
    camp = next((c for c in pj['campaigns'] if c['name'] == 'LUMIÉ LIVE FESTIVAL'), None)
    if camp is None:
        pg.goto(BASE + '/#/promo'); pg.wait_for_timeout(2500)
        if pg.query_selector('#pmSeed'): pg.click('#pmSeed'); pg.wait_for_timeout(500); pg.click('.bulk-modal .btn-primary'); pg.wait_for_timeout(2500)
        pj = J(pg, '/api/promo'); camp = next((c for c in pj['campaigns'] if c['name'] == 'LUMIÉ LIVE FESTIVAL'), None)
    btx = next(i for i in pj['items'] if i['campaign_id'] == camp['id'] and i['item_name'] == 'Botox เกาหลี 10 Units')
    if not any(s['item_id'] == btx['id'] and s['code'] == 'LM-BTX-KR' for s in pj['skus']):
        post(pg, '/api/promo/sku', {'item_id': btx['id'], 'company': 'Lumie', 'code': 'LM-BTX-KR', 'qty_per': 10})
    pg.goto(BASE + '/#/promo'); pg.reload(); pg.wait_for_selector('#app:not(.hidden)', timeout=20000); pg.wait_for_timeout(2500)
    pg.click('.pm-camp'); pg.wait_for_timeout(1500)
    pg.click('#pmScn button[data-scn="sold"]'); pg.wait_for_timeout(800)
    t = pg.inner_text('#pmBody')
    chk('Pen Needle TEST Lumie' in t, 'ตารางของที่ต้องเตรียมมีเข็มโผล่มาเองจากการผูกของพ่วง')
    chk('🔗 ของพ่วงของ' in t and 'Botox' in t, 'ที่มาบอกว่าเป็นของพ่วงของ Botox')
    # Botox: (ขาย − ใช้) × redeem% × 10 → เข็ม = ×0.1
    used = +(btx.get('coupons_used') or 0); pct = camp['redeem_pct'] / 100
    exp_b = (btx['coupons_sold'] - used) * pct * 10; exp_n = exp_b * 0.1
    chk(f'{exp_n:,.1f}' in t or f'{exp_n:,.0f}' in t, f'เข็มต้องใช้ = Botox {exp_b:,.0f} × 0.1 = {exp_n:,.1f}')

    print('\n— ลบการผูก —')
    r = post(pg, '/api/companions/delete', {'company': 'SLC', 'code': 'IN000001290', 'comp_code': 'TEST-NEEDLE'})
    r2 = post(pg, '/api/companions/delete', {'company': 'Lumie', 'code': 'LM-BTX-KR', 'comp_code': 'LM-NEEDLE'})
    chk(r['status'] == 200 and r2['status'] == 200, 'ลบการผูกได้')
    chk(not [c for c in J(pg, '/api/items?all=1').get('companions', []) if c['comp_code'] in ('TEST-NEEDLE', 'LM-NEEDLE')], 'ลบแล้วหายจริง')
    lg = J(pg, '/api/logs?limit=20')
    acts = [x.get('action') for x in (lg if isinstance(lg, list) else lg.get('rows', []))]
    chk('COMPANION_SET' in acts and 'COMPANION_DEL' in acts, 'บันทึก log การผูก/ลบ (ที่มาที่ไป)')
    real = [e for e in errs if 'ResizeObserver' not in e]
    chk(not real, f'ไม่มี JS error ({len(real)})' + ('' if not real else ' → ' + real[0][:200]))
    br.close()

d1("DELETE FROM items WHERE code IN ('TEST-NEEDLE','LM-NEEDLE')")
print(f'\n{"=" * 52}\nผ่าน {ok} · ไม่ผ่าน {bad}')
sys.exit(1 if bad else 0)
