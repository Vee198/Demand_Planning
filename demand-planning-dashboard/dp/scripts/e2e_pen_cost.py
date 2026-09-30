# -*- coding: utf-8 -*-
"""
E2E: 💉 ปากกา / แบ่งฉีด — ต้นทุนต่อ shot (ค่าปักปากกา) (22 ก.ย. 2569)
รันคู่กับ:  npx wrangler dev --local --port 8807  →  python scripts/e2e_pen_cost.py 8807
เจ้าของ: "SLC กับ Lumie คิดค่าปักปากกาเป็นต่อ Shot — Wegovy 7,479/แท่ง 10 ml ปัก 4 ครั้ง แบ่งฉีด 2.5 ml → 7,479 ÷ (4×4) = 468/shot
          ตัวแปรปัก 4 ครั้ง ทำเป็นช่องกรอก (เผื่อ golden dose 5) · ปริมาณ 2.5 ml ทำเป็นช่องกรอก default 2.5"
สิ่งที่ต้องไม่พัง: สูตร shot/แท่ง = ครั้ง × (ml ÷ dose) · ต้นทุน/shot = ต้นทุนต่อแท่ง ÷ shot · ค่าตั้งต้น 4 / 2.5 · ml อ่านจากชื่อ "(Volume: N ml)"
· แก้ครั้งเป็น 5 แล้วเลขเปลี่ยนสด · pen_apply=1 บันทึกแล้ว it.cost ทุกหน้าเป็นต่อ shot + ป้าย "ต่อ shot" (ที่มาที่ไป) · ปิดกลับ = ต้นทุน Odoo เดิม + ป้ายเดิม
· TEAM_FIELDS persist ผ่าน PUT (ไม่ถูก import Odoo ทับ) · viewer แก้ไม่ได้ · หน่วยไม่ใช่ Shot เตือน · คู่มือ
สร้าง SKU สมมติในบริษัท PENTST แล้วลบเอง · ไม่แตะข้อมูลของเทสต์อื่น
"""
import re, sys, pathlib, datetime, subprocess
from playwright.sync_api import sync_playwright
PORT = sys.argv[1] if len(sys.argv) > 1 else '8807'; BASE = f'http://127.0.0.1:{PORT}'
ROOT = pathlib.Path(__file__).resolve().parent.parent
PINS = (ROOT / 'src' / 'pins.js').read_text(encoding='utf-8')
PIN = re.search(r"pin:\s*'(\d+)'[^}]*role:\s*'planner'", PINS).group(1)
VPIN = re.search(r"pin:\s*'(\d+)'[^}]*role:\s*'viewer'", PINS).group(1)
ok = bad = 0
def chk(c, m):
    global ok, bad
    if c: ok += 1; print('  ✓', m)
    else: bad += 1; print('  ✗', m)
def post(pg, path, body):
    return pg.evaluate("""async ([p, b]) => { const r = await fetch(p, {method:'POST', credentials:'same-origin',
        headers:{'content-type':'application/json'}, body: JSON.stringify(b)}); return await r.json(); }""", [path, body])
def put(pg, path, body):
    return pg.evaluate("""async ([p, b]) => { const r = await fetch(p, {method:'PUT', credentials:'same-origin',
        headers:{'content-type':'application/json'}, body: JSON.stringify(b)}); return {status: r.status, body: await r.json()}; }""", [path, body])
J = lambda pg, path: pg.evaluate(f"fetch('{path}',{{credentials:'same-origin'}}).then(r=>r.json())")
def d1(sql):
    r = subprocess.run(['npx', 'wrangler', 'd1', 'execute', 'demand-planning', '--local', '--command', sql], cwd=ROOT, capture_output=True, text=True)
    if r.returncode != 0: print(r.stdout[-400:], r.stderr[-400:]); raise SystemExit('d1 fail')
CO = 'PENTST'; M = ['2025-10', '2025-11', '2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09']
def row(code, name, **k):
    d = dict(code=code, inv_id='X-' + code, name=name, uom='Shot', supplier='Novo', cost=7479, cost_src='std', soh_ekw=32, soh_branch=0, soh_tlh=0, soh_phm=0,
             po_out_ekw=0, po_out_tlh=0, usage=[16] * 12, whs_guess='EKW', lt_guess=14)
    d.update(k); return d
def login(pg, pin):
    pg.goto(BASE); pg.wait_for_selector('#pinPad button')
    for d in pin: pg.click(f'#pinPad button[data-k="{d}"]')
    pg.wait_for_selector('#app:not(.hidden)', timeout=20000); pg.wait_for_timeout(1200)
def open_sku(pg, code):
    pg.goto(BASE + '/#/skus'); pg.wait_for_timeout(900)
    if pg.locator(f'#coSeg button[data-k="{CO}"]').count(): pg.click(f'#coSeg button[data-k="{CO}"]'); pg.wait_for_timeout(600)
    pg.fill('#fq', code); pg.wait_for_timeout(600)
    pg.click(f'tr.row[data-key="{CO}|EKW|{code}"] td.c-code'); pg.wait_for_timeout(1200)
with sync_playwright() as pw:
    br = pw.chromium.launch(); pg = br.new_page(viewport={'width': 1700, 'height': 1000})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    login(pg, PIN); errs.clear()
    started = datetime.datetime.utcnow().strftime('%Y-%m-%dT%H:%M:%S.000Z')
    ROWS = [row('PN01', 'Test Wegovy Pen (Volume: 10 ml)'),
            row('PN02', 'Test Mounjaro Pen (Volume: 3 ml)', uom='Unit', cost=6000, soh_ekw=4, usage=[2] * 12),
            row('PN03', 'Plain Needle 32G', uom='pc', cost=5, soh_ekw=500, usage=[100] * 12)]
    r = post(pg, '/api/import/odoo-master', {'company': CO, 'months': M, 'rows': ROWS, 'replace': True, 'final': True, 'startedAt': started, 'totals': {'rows': 3}})
    chk(r.get('ok'), f'นำเข้า 3 SKU ทดสอบ ({r.get("ok")})')
    pg.reload(); pg.wait_for_selector('#app:not(.hidden)', timeout=20000); pg.wait_for_timeout(1500)

    # ---------- 1) โชว์เฉยๆ: สูตรตั้งต้น 4 ครั้ง × (10 ÷ 2.5) = 16 shot → 7,479 ÷ 16 = 467.44 ----------
    open_sku(pg, 'PN01')
    chk(pg.locator('#drPen[open]').count() == 1, 'ชื่อมี Wegovy → การ์ด 💉 ปากกา กางให้เอง')
    calc = pg.inner_text('#drPenCalc')
    chk('16 shot/แท่ง' in calc and '10 ÷ 2.5 = 4 ครั้ง' in calc, f'ปริมาณ 10 ml อ่านจากชื่อ · 4 × (10 ÷ 2.5) = 16 shot/แท่ง ({calc[:80]})')
    chk('฿467.44' in calc and '฿7,479' in calc, f'ต้นทุน/shot = 7,479 ÷ 16 = ฿467.44 ({calc[:120]})')
    chk('ยังโชว์เฉยๆ' in calc, 'ค่าเริ่มต้น = โชว์เฉยๆ ยังไม่แทนต้นทุน Odoo')
    chk(pg.get_attribute('#drMasterForm [name=pen_uses]', 'placeholder') == '4' and pg.get_attribute('#drMasterForm [name=pen_dose]', 'placeholder') == '2.5', 'ช่องว่าง = ตั้งต้น 4 ครั้ง / 2.5 ml (placeholder)')
    chk(pg.get_attribute('#drMasterForm [name=pen_vol]', 'placeholder') == '10', 'ช่องปริมาณต่อแท่ง placeholder = 10 (จากชื่อ)')
    chk('หน่วยนับเป็น Shot อยู่แล้ว' in pg.inner_text('#drPen'), 'UoM = Shot → ไม่เตือน')
    head = pg.inner_text('.drawer-head')
    chk('฿7,479' in head and 'ต่อ shot' not in head, 'หัว drawer ยังเป็นต้นทุนต่อแท่ง ฿7,479 (ยังไม่เปิดใช้)')
    # golden dose: 5 ครั้ง → 20 shot → 373.95 (คิดสดไม่ต้องบันทึก)
    pg.fill('#drMasterForm [name=pen_uses]', '5'); pg.wait_for_timeout(200)
    calc = pg.inner_text('#drPenCalc')
    chk('20 shot/แท่ง' in calc and '฿373.95' in calc, f'แก้เป็น 5 ครั้ง (golden dose) → 20 shot · ฿373.95 สด ({calc[:80]})')
    # แบ่งฉีด 5 ml → 4 × 2 = 8 shot → 934.88
    pg.fill('#drMasterForm [name=pen_uses]', ''); pg.fill('#drMasterForm [name=pen_dose]', '5'); pg.wait_for_timeout(200)
    calc = pg.inner_text('#drPenCalc')
    chk('8 shot/แท่ง' in calc and '฿934.88' in calc, f'แบ่งฉีด 5 ml → 4 × (10 ÷ 5) = 8 shot · ฿934.88 ({calc[:80]})')
    pg.fill('#drMasterForm [name=pen_dose]', '')
    # ---------- 2) เปิดใช้ pen_apply=1 บันทึก → ต้นทุนทุกหน้าเป็นต่อ shot ----------
    pg.select_option('#drMasterForm [name=pen_apply]', '1'); pg.wait_for_timeout(200)
    chk('กำลังใช้ค่านี้แทน' in pg.inner_text('#drPenCalc'), 'เลือก "ใช่" → พรีวิวบอกว่าจะใช้ค่านี้แทนต้นทุน Odoo')
    pg.click('#drMasterSave'); pg.wait_for_timeout(1500)
    chk(pg.locator('#drawer').evaluate('e => e.classList.contains("hidden")'), 'บันทึกแล้ว drawer ปิด')
    it = [i for i in J(pg, '/api/items?all=1')['items'] if i['company'] == CO and i['code'] == 'PN01'][0]
    chk(it.get('pen_apply') == 1 and it.get('pen_uses') is None and it.get('pen_dose') is None and it.get('cost') == 7479, f'D1: pen_apply=1 · ครั้ง/ml ว่าง (ใช้ตั้งต้น) · cost ใน D1 ยังเป็นต่อแท่ง 7479 (Odoo เป็นเจ้าของ) ({it.get("pen_apply")},{it.get("pen_uses")},{it.get("cost")})')
    st = pg.evaluate(f"(() => {{ const r = __dp.S.rows.find(x => x.it.company === '{CO}' && x.it.code === 'PN01'); return {{cost: r.it.cost, src: r.it.cost_src, pen: r.it.cost_pen, odoo: r.it.cost_src_odoo}}; }})()")
    chk(abs(st['cost'] - 467.4375) < 1e-6 and st['src'] == 'shot' and st['pen'] == 7479 and st['odoo'] == 'std', f'หน้าเว็บ: it.cost = 467.4375 (ต่อ shot) · cost_src = shot · จำต้นทุนต่อแท่ง 7479 + ที่มาเดิม std ไว้ ({st})')
    pg.goto(BASE + '/#/skus'); pg.wait_for_timeout(900)
    if pg.locator(f'#coSeg button[data-k="{CO}"]').count(): pg.click(f'#coSeg button[data-k="{CO}"]'); pg.wait_for_timeout(600)
    pg.fill('#fq', 'PN01'); pg.wait_for_timeout(600)
    rowtxt = pg.inner_text(f'tr.row[data-key="{CO}|EKW|PN01"]')
    chk('฿467.44/shot' in rowtxt and 'ต่อ shot' in rowtxt, f'ตาราง SKU: ต้นทุน/หน่วย = ฿467.44/shot + ป้าย "ต่อ shot"')
    tip = pg.get_attribute(f'tr.row[data-key="{CO}|EKW|PN01"] .tag.tag-warn', 'title') or ''
    chk('7,479' in tip and '÷ (4 × 10 ÷ 2.5)' in tip and '467.44/shot' in tip, f'ชี้ป้ายเห็นสูตรเต็ม (ที่มาที่ไป) ({tip[-90:]})')
    # ทุกหน้าใช้ it.cost ตัวเดียว → มูลค่าสต็อก 32 shot × 467.44 = 14,958 ไม่ใช่ 32 × 7,479
    val = pg.evaluate(f"(() => {{ const r = __dp.S.rows.find(x => x.it.company === '{CO}' && x.it.code === 'PN01'); return r.r.available * r.it.cost; }})()")
    chk(abs(val - 32 * 467.4375) < 0.01, f'มูลค่าสต็อก = 32 × 467.44 = ฿{val:,.2f} (ไม่ใช่ 32 × 7,479 = 239,328)')
    open_sku(pg, 'PN01')
    head = pg.inner_text('.drawer-head')
    chk('฿467.44/Shot' in head and 'ต่อ shot' in head and 'แท่งละ ฿7,479' in head, f'หัว drawer: ฿467.44/Shot + ป้าย + (แท่งละ ฿7,479) ({head[-120:]})')
    chk(pg.locator('#drMasterForm [name=pen_apply]').evaluate('e => e.value') == '1' and '฿467.44' in pg.inner_text('#drPenCalc') and 'กำลังใช้ค่านี้แทน' in pg.inner_text('#drPenCalc'), 'เปิดใหม่ ค่าที่บันทึกยังอยู่ · พรีวิวคิดจากต้นทุนต่อแท่ง (ไม่หารซ้ำ)')
    # ---------- 3) บันทึกครั้ง 5 + ปิดกลับ → ต้นทุน Odoo เดิม ----------
    pg.fill('#drMasterForm [name=pen_uses]', '5'); pg.select_option('#drMasterForm [name=pen_apply]', '0')
    pg.click('#drMasterSave'); pg.wait_for_timeout(1500)
    st = pg.evaluate(f"(() => {{ const r = __dp.S.rows.find(x => x.it.company === '{CO}' && x.it.code === 'PN01'); return {{cost: r.it.cost, src: r.it.cost_src, uses: r.it.pen_uses}}; }})()")
    chk(st['cost'] == 7479 and st['src'] == 'std' and st['uses'] == 5, f'ปิดใช้ → it.cost กลับเป็น 7,479 + ที่มา std เดิม · pen_uses = 5 บันทึกไว้ ({st})')
    it = [i for i in J(pg, '/api/items?all=1')['items'] if i['company'] == CO and i['code'] == 'PN01'][0]
    chk(it.get('pen_uses') == 5 and it.get('pen_apply') == 0, 'D1: pen_uses=5 · pen_apply=0')
    lg = J(pg, '/api/logs?limit=30')
    chk(any(l.get('action') == 'SKU_FIELDS' and 'pen_apply' in str(l.get('detail', '')) for l in lg), 'log SKU_FIELDS เก็บว่า pen_apply เปลี่ยน (ที่มาที่ไป)')
    # import Odoo ทับ → ค่าที่ทีมตั้ง (pen_*) ต้องยังอยู่ ต้นทุนต่อแท่งใหม่ 8,000 → 8,000 ÷ 20 = 400
    d1(f"UPDATE items SET pen_apply=1 WHERE company='{CO}' AND code='PN01'")
    r = post(pg, '/api/import/odoo-master', {'company': CO, 'months': M, 'rows': [row('PN01', 'Test Wegovy Pen (Volume: 10 ml)', cost=8000)], 'replace': False, 'final': True, 'startedAt': started, 'totals': {'rows': 1}})
    it = [i for i in J(pg, '/api/items?all=1')['items'] if i['company'] == CO and i['code'] == 'PN01'][0]
    chk(it.get('cost') == 8000 and it.get('pen_uses') == 5 and it.get('pen_apply') == 1, 'import Odoo ทับต้นทุน 8,000 แล้ว pen_uses/pen_apply ของทีมยังอยู่')
    pg.reload(); pg.wait_for_selector('#app:not(.hidden)', timeout=20000); pg.wait_for_timeout(1500)
    st = pg.evaluate(f"(() => {{ const r = __dp.S.rows.find(x => x.it.company === '{CO}' && x.it.code === 'PN01'); return r.it.cost; }})()")
    chk(st == 400, f'โหลดใหม่: 8,000 ÷ (5 × 4) = 400/shot ({st})')
    # ---------- 4) หน่วยไม่ใช่ Shot เตือน · กรอก ml เองทับที่อ่านจากชื่อ ----------
    open_sku(pg, 'PN02')
    chk(pg.locator('#drPen[open]').count() == 1 and 'ไม่ใช่ Shot' in pg.inner_text('#drPen') and 'Unit' in pg.inner_text('#drPen'), 'UoM = Unit → เตือน "หน่วยนับคือ Unit ไม่ใช่ Shot"')
    calc = pg.inner_text('#drPenCalc')
    chk('4.8 shot/แท่ง' in calc and '฿1,250 ' in calc, f'Mounjaro 3 ml: 4 × (3 ÷ 2.5) = 4.8 shot → 6,000 ÷ 4.8 = ฿1,250 ({calc[-120:]})')
    pg.fill('#drMasterForm [name=pen_vol]', '6'); pg.wait_for_timeout(200)
    calc = pg.inner_text('#drPenCalc')
    chk('9.6 shot/แท่ง' in calc and '฿625 ' in calc, f'กรอก 6 ml ทับ → 4 × (6 ÷ 2.5) = 9.6 shot → ฿625 ({calc[-120:]})')
    pg.click('#drClose'); pg.wait_for_timeout(300)
    open_sku(pg, 'PN03')
    chk(pg.locator('#drPen').count() == 1 and pg.locator('#drPen[open]').count() == 0, 'ไม่ใช่ปากกา → การ์ดยุบไว้ (กางเองได้)')
    pg.click('#drClose'); pg.wait_for_timeout(300)
    # ---------- 5) validation ฝั่ง server ----------
    r = put(pg, f'/api/items/{CO}/EKW/PN01/fields', {'fields': {'pen_uses': 200}})
    chk(r['status'] == 400 and 'ปักได้กี่ครั้ง' in r['body'].get('error', ''), f'pen_uses 200 → 400 ({r["body"].get("error", "")[:60]})')
    r = put(pg, f'/api/items/{CO}/EKW/PN01/fields', {'fields': {'pen_apply': 2}})
    chk(r['status'] == 400, 'pen_apply 2 → 400')
    # ---------- 6) คู่มือ ----------
    pg.goto(BASE + '/#/guide'); pg.wait_for_timeout(800)
    g = pg.inner_text('#gpen')
    chk('ครั้ง × (ปริมาณต่อแท่ง ÷ ปริมาณต่อครั้ง)' in g and '467.44' in g and 'golden dose' in g, 'คู่มือ #gpen มีสูตร ตัวอย่าง 7,479 → 467.44 และ golden dose')
    chk(not errs, f'ไม่มี JS error ({errs[:2]})')
    # ---------- 7) viewer แก้ไม่ได้ แต่เห็นตัวเลข ----------
    pg.evaluate("fetch('/api/logout',{method:'POST',credentials:'same-origin'})"); pg.wait_for_timeout(300)
    pg.context.clear_cookies(); login(pg, VPIN); open_sku(pg, 'PN01')
    chk(pg.locator('#drMasterForm [name=pen_uses][disabled]').count() == 1 and pg.locator('#drMasterSave').count() == 0 and '฿400 ' in pg.inner_text('#drPenCalc'), f'viewer: ช่องปิด ไม่มีปุ่มบันทึก แต่เห็น ฿400/shot ({pg.locator("#drMasterForm [name=pen_uses][disabled]").count()},{pg.locator("#drMasterSave").count()},{pg.inner_text("#drPenCalc")[-80:]})')
    pg.click('#drClose')
    # cleanup
    pg.context.clear_cookies(); login(pg, PIN)
    d1(f"DELETE FROM items WHERE company='{CO}'; DELETE FROM sku_settings WHERE company='{CO}'")
    left = [i for i in J(pg, '/api/items?all=1')['items'] if i['company'] == CO]
    chk(not left, 'ลบ SKU ทดสอบแล้ว')
    br.close()
print(f'\nผ่าน {ok} · ตก {bad}')
sys.exit(1 if bad else 0)
