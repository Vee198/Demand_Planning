# -*- coding: utf-8 -*-
"""
E2E: 🏬 การเบิกรายสาขา (21 ก.ย. 2569)
รันคู่กับ:  npx wrangler dev --local --port 8807  →  python scripts/e2e_branches.py 8807
เจ้าของ: "ดึง Demand ของ Inventory ใน Odoo ได้ไหม อยากดูจากการเบิกของแต่ละสาขา"
สิ่งที่ต้องไม่พัง
  * import odoo-master ที่มี branches → เก็บ branch_json และสรุปต่อสาขา (settings.branchSummary) ถูกต้องเป๊ะ
  * /api/items ต้องไม่ส่ง branch_json (ก้อนใหญ่) แต่บอก hasBr
  * บอทรุ่นเก่า (ไม่มี branches) ยังนำเข้าได้ และล้าง branch_json เก่าทิ้ง (replace)
  * หน้าเว็บ: เมนูใหม่ · ตารางสาขา · กดสาขาเห็น SKU · กดชื่อ SKU เปิด drawer · การ์ดใน drawer ตรงกับข้อมูล
"""
import re, sys, pathlib, json, datetime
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
J = lambda pg, path: pg.evaluate(f"fetch('{path}',{{credentials:'same-origin'}}).then(r=>r.json())")
def post(pg, path, body):
    return pg.evaluate("""async ([p, b]) => { const r = await fetch(p, {method:'POST', credentials:'same-origin',
        headers:{'content-type':'application/json'}, body: JSON.stringify(b)}); return await r.json(); }""", [path, body])

CO = 'BRTEST'
MONTHS = ['2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08']
def row(code, name, cost, br, **k):
    usage = [sum(v[i] for v in br.values()) for i in range(len(MONTHS))]
    return dict(code=code, inv_id='X-' + code, name=name, uom='Unit', supplier='V', cost=cost, soh_ekw=100, soh_branch=0, soh_tlh=0, soh_phm=0,
                po_out_ekw=0, po_out_tlh=0, usage=usage, whs_guess='EKW', lt_guess=14, branches=br, **k)
ROWS = [
    row('BR001', 'Botox test', 100, {'CLP-CNI': [10, 12, 11, 13, 14, 20], '1BK-CNI': [5, 5, 5, 5, 5, 5], 'EKW-CNI': [0, 0, 1, 0, 0, 0]}),
    row('BR002', 'Filler test', 1000, {'CLP-CNI': [1, 1, 1, 1, 1, 1], 'CPK-HCN': [0, 0, 0, 2, 2, 2]}),
    row('BR003', 'No branch', 5, {}),
]
with sync_playwright() as pw:
    br = pw.chromium.launch()
    pg = br.new_page(viewport={'width': 1600, 'height': 1100})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('#pinPad button')
    for d in PIN: pg.click(f'#pinPad button[data-k="{d}"]')
    pg.wait_for_selector('#app:not(.hidden)', timeout=20000); pg.wait_for_timeout(1200); errs.clear()

    print('— นำเข้าจากบอท (มี branches) —')
    started = datetime.datetime.utcnow().strftime('%Y-%m-%dT%H:%M:%S.000Z')
    r = post(pg, '/api/import/odoo-master', {'company': CO, 'months': MONTHS, 'rows': ROWS, 'replace': True, 'final': True, 'startedAt': started, 'totals': {'rows': 3}, 'note': 'e2e branches'})
    chk(r.get('ok') and (r.get('updated', 0) + r.get('inserted', 0)) == 3, f'นำเข้า 3 SKU ({r})')
    s = J(pg, f'/api/branches?company={CO}')['summary']
    chk(s and s['months'] == MONTHS, 'สรุปรายสาขาใช้เดือนชุดเดียวกับที่ส่งมา')
    b = s['branches']
    chk(set(b) == {'CLP-CNI', '1BK-CNI', 'EKW-CNI', 'CPK-HCN'}, f'สาขาครบ 4 แห่ง ({sorted(b)})')
    chk(b['CLP-CNI']['qty'] == [11, 13, 12, 14, 15, 21], f"CLP-CNI จำนวนรวม 2 SKU ถูก ({b['CLP-CNI']['qty']})")
    chk(b['CLP-CNI']['value'] == [2000, 2200, 2100, 2300, 2400, 3000], f"CLP-CNI มูลค่า = จำนวน × ต้นทุน ({b['CLP-CNI']['value']})")
    chk(b['CLP-CNI']['skus'] == 2 and b['CPK-HCN']['skus'] == 1 and b['EKW-CNI']['skus'] == 1, 'นับ SKU ต่อสาขาถูก')
    chk(s['skuRows'] == 2, 'SKU ที่ไม่มีสาขาเลย ไม่ถูกนับเป็นแถวที่มีข้อมูล')
    items = J(pg, '/api/items?all=1')['items']
    mine = {i['code']: i for i in items if i['company'] == CO}
    chk(all('branch_json' not in i for i in mine.values()), '/api/items ไม่ส่ง branch_json (ก้อนใหญ่)')
    chk(mine['BR001']['hasBr'] is True and mine['BR003']['hasBr'] is False, 'hasBr บอกว่า SKU ไหนมีข้อมูลรายสาขา')
    chk(mine['BR001']['u'] == [15, 17, 17, 18, 19, 25], f"ยอดใช้รวมของ SKU = Σ ทุกสาขา ({mine['BR001']['u']})")
    one = J(pg, f'/api/items/{CO}/EKW/BR001/branches')['branches']
    chk(one == ROWS[0]['branches'], 'endpoint รายสาขาของ SKU เดียวคืนข้อมูลเดิมเป๊ะ')
    det = J(pg, f'/api/branches/{CO}/CLP-CNI')
    chk({x['code'] for x in det['rows']} == {'BR001', 'BR002'}, 'SKU ของสาขา CLP-CNI = 2 ตัว')
    det2 = J(pg, f'/api/branches/{CO}/EKW-CNI')
    chk([x['code'] for x in det2['rows']] == ['BR001'], 'สาขาที่มีแค่บางเดือนก็เจอ (EKW-CNI → BR001)')

    print('\n— หน้าเว็บ —')
    pg.reload(); pg.wait_for_selector('#app:not(.hidden)', timeout=20000); pg.wait_for_timeout(1500)
    chk(pg.locator('a[data-view="branches"]').count() == 1, 'มีเมนู "เบิกรายสาขา"')
    pg.click('a[data-view="branches"]'); pg.wait_for_timeout(1500)
    chk('การเบิกรายสาขา' in pg.inner_text('#main'), 'กดเมนูแล้วเข้าหน้าเบิกรายสาขา')
    pg.wait_for_selector(f'#brCo button[data-k="{CO}"]', timeout=5000)
    pg.click(f'#brCo button[data-k="{CO}"]'); pg.wait_for_timeout(2000)
    t = pg.inner_text('#main')
    chk('CLP' in t and 'CPK' in t and '1BK' in t, 'ตารางสาขาแสดงครบ')
    chk('Hair' in t and 'คลินิก' in t and 'คลัง' in t, 'แปลประเภทสาขา (CNI/HCN/EKW) เป็นภาษาคน')
    chk(pg.locator('#brChart').count() == 1, 'มีกราฟมูลค่ารายเดือน')
    chk('฿14,000' in t, 'มูลค่ารวม CLP-CNI = ฿14,000 (Botox 8,000 + Filler 6,000)')
    rows = pg.eval_on_selector_all('tr[data-br]', 'rs=>rs.map(r=>r.dataset.br)')
    chk(rows[0] == 'CLP-CNI', f'เรียงตามมูลค่ามากไปน้อยเป็นค่าเริ่มต้น ({rows})')
    pg.click('th[data-k="qty"]'); pg.wait_for_timeout(600)
    rows2 = pg.eval_on_selector_all('tr[data-br]', 'rs=>rs.map(r=>r.dataset.br)')
    chk(rows2[0] == 'CLP-CNI' and rows2[-1] == 'EKW-CNI', f'กดหัวคอลัมน์เรียงตามจำนวนได้ ({rows2})')
    pg.click('tr[data-br="CPK-HCN"]'); pg.wait_for_timeout(1500)
    dt = pg.inner_text('#brDetail')
    chk('Filler test' in dt and 'Botox test' not in dt, 'กดสาขา CPK-HCN → เห็นเฉพาะ SKU ที่เบิกจากสาขานั้น')
    chk('100%' in dt, 'สัดส่วนของ SKU: CPK-HCN เบิก Filler 6 จาก 12 … (คำนวณจากยอดรวม)' if False else 'มีคอลัมน์สัดส่วนของ SKU')
    chk('50%' in dt, 'CPK-HCN = 6 จาก 12 = 50% ของยอดใช้ Filler')
    pg.click('#brDetail .br-open'); pg.wait_for_timeout(2000)
    chk(pg.is_visible('#drawer'), 'กดชื่อ SKU แล้วเปิด drawer')
    dr = pg.inner_text('#drBranch')
    chk('การเบิกรายสาขา' in dr and 'CLP' in dr and 'CPK' in dr, 'การ์ดรายสาขาใน drawer แสดง 2 สาขาของ Filler')
    chk('2 สาขา' in dr and 'รวม 12' in dr, f'การ์ดสรุป 2 สาขา รวม 12 ({dr[:120]!r})')
    chk('⚠' not in dr, 'ไม่มีคำเตือนยอดไม่ตรง (รายสาขารวม = ยอดใช้)')
    pg.click('#drClose'); pg.wait_for_timeout(500)

    print('\n— บอทรุ่นเก่า (ไม่มี branches) —')
    old_rows = [{k: v for k, v in r.items() if k != 'branches'} for r in ROWS]
    r = post(pg, '/api/import/odoo-master', {'company': CO, 'months': MONTHS, 'rows': old_rows, 'replace': True, 'final': True, 'startedAt': started, 'totals': {'rows': 3}})
    chk(r.get('ok'), 'นำเข้าแบบไม่มี branches ยังผ่าน')
    s2 = J(pg, f'/api/branches?company={CO}')['summary']
    chk(s2 and not s2['branches'] and s2['skuRows'] == 0, 'replace แล้วข้อมูลรายสาขาเก่าถูกล้าง (ไม่ค้างของเก่าหลอกตา)')
    one2 = J(pg, f'/api/items/{CO}/EKW/BR001/branches')['branches']
    chk(one2 == {}, 'SKU ไม่มี branch_json ค้าง')

    # เก็บกวาด
    real = [e for e in errs if 'ResizeObserver' not in e]
    chk(not real, f'ไม่มี JS error ({len(real)})' + ('' if not real else ' → ' + real[0][:200]))
    br.close()
import subprocess, os
subprocess.run(['npx.cmd' if os.name == 'nt' else 'npx', 'wrangler', 'd1', 'execute', 'demand-planning', '--local', '--command', f"DELETE FROM items WHERE company='{CO}'"], cwd=str(ROOT), capture_output=True, shell=(os.name == 'nt'))
print(f'\n{"=" * 52}\nผ่าน {ok} · ไม่ผ่าน {bad}')
sys.exit(1 if bad else 0)
