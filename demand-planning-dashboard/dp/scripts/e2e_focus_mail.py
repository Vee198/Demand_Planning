# -*- coding: utf-8 -*-
"""
E2E: 💰 ยอดเงินรวม + 📧 อีเมลสรุป — แท็บโปรพิเศษ และ งานพิเศษ (22 ก.ย. 2569)
รันคู่กับ:  npx wrangler dev --local --port 8807  →  python scripts/e2e_focus_mail.py 8807
เจ้าของ: "sum ยอด amount ให้หน่อยว่าเท่าไร ใน tab งานพิเศษ และโปรพิเศษ ไอพวกนี้ต้องโฟกัส · เพิ่ม Feature ส่งเมล TO = louis.ns@, oak.ss@"
สิ่งที่ต้องไม่พัง: ตัวเลขบนการ์ดรวม = Σ ของแต่ละแคมเปญ/งาน (promoMoney/evTotals ที่เดียว) · ยอดขายคูปอง = ราคา × ขายได้ · มูลค่าวัสดุ = ต้องใช้ × ต้นทุน
· ขาด/แนะนำสั่ง คูณต้นทุน · อีเมล: TO ถูก · หัวข้อ/เนื้อหามีตัวเลขเดียวกับหน้า · บอกชัดว่าระบบไม่ได้ส่งเอง · /api/notify log · viewer ไม่เห็นปุ่ม
สร้างบริษัทสมมติ FOCUST + แคมเปญ/งานของตัวเองแล้วลบเอง · ไม่แตะแคมเปญ/งานของเทสต์อื่น (การ์ดรวมนับเฉพาะของ FOCUST ด้วยการอ่าน byCo)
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
        headers:{'content-type':'application/json'}, body: JSON.stringify(b)}); return {status: r.status, j: await r.json()}; }""", [path, body])
J = lambda pg, path: pg.evaluate(f"fetch('{path}',{{credentials:'same-origin'}}).then(r=>r.json())")
def d1(sql):
    r = subprocess.run(['npx', 'wrangler', 'd1', 'execute', 'demand-planning', '--local', '--command', sql], cwd=ROOT, capture_output=True, text=True)
    if r.returncode != 0: print(r.stdout[-400:], r.stderr[-400:]); raise SystemExit('d1 fail')
CO = 'FOCUST'; M = ['2025-10', '2025-11', '2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09']
def row(code, name, **k):
    d = dict(code=code, inv_id='X-' + code, name=name, uom='pc', supplier='V', cost=50, cost_src='std', soh_ekw=4, soh_branch=0, soh_tlh=0, soh_phm=0,
             po_out_ekw=0, po_out_tlh=0, usage=[10] * 12, whs_guess='EKW', lt_guess=14)
    d.update(k); return d
def login(pg, pin):
    pg.goto(BASE); pg.wait_for_selector('#pinPad button')
    for d in pin: pg.click(f'#pinPad button[data-k="{d}"]')
    pg.wait_for_selector('#app:not(.hidden)', timeout=20000); pg.wait_for_timeout(1200)
def cleanup(pg):
    d = J(pg, '/api/promo')
    for c in d.get('campaigns', []):
        if c['company'] == CO: post(pg, '/api/promo/delete', {'kind': 'campaign', 'id': c['id']})
    e = J(pg, '/api/events')
    for ev in e.get('events', []):
        if ev['company'] == CO: post(pg, '/api/events/delete', {'kind': 'event', 'id': ev['id']})
with sync_playwright() as pw:
    br = pw.chromium.launch(); pg = br.new_page(viewport={'width': 1700, 'height': 1100})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    login(pg, PIN); errs.clear(); cleanup(pg)
    started = datetime.datetime.utcnow().strftime('%Y-%m-%dT%H:%M:%S.000Z')
    # FA: cost 50 · มี 4 · FB: cost 20 · มี 100 (พอ) · FC: ไม่มีต้นทุน
    ROWS = [row('FA', 'Focus Filler A'), row('FB', 'Focus Needle B', cost=20, soh_ekw=100), row('FC', 'Focus NoCost C', cost=0, cost_src=None, soh_ekw=1)]
    r = post(pg, '/api/import/odoo-master', {'company': CO, 'months': M, 'rows': ROWS, 'replace': True, 'final': True, 'startedAt': started, 'totals': {'rows': 3}})
    chk(r['j'].get('ok'), 'นำเข้า SKU ทดสอบ 3 ตัว')
    # ---------- โปร: ราคา 1,000 ขาย 10 ใบ (พร้อมขาย 20) · 1 คูปอง = FA 2 + FB 1 · 70% → FA ต้องใช้ 14 มี 4 → ขาด 10 · FB ต้องใช้ 7 มี 100 พอ ----------
    c1 = post(pg, '/api/promo/campaign', {'company': CO, 'name': 'FOCUS PROMO', 'channel': 'test', 'live_date': '2026-09-01', 'redeem_pct': 70, 'redeem_days': 90})['j']
    i1 = post(pg, '/api/promo/item', {'campaign_id': c1['id'], 'item_name': 'Course X', 'price': 1000, 'coupons_ready': 20, 'coupons_sold': 10, 'coupons_used': 0})['j']
    post(pg, '/api/promo/sku', {'item_id': i1['id'], 'company': CO, 'code': 'FA', 'qty_per': 2})
    post(pg, '/api/promo/sku', {'item_id': i1['id'], 'company': CO, 'code': 'FB', 'qty_per': 1})
    # ---------- งาน: FA 3 (us) + FA 2 (bill) + FC 5 (us ไม่มีต้นทุน) → us = 150 · bill = 100 · FA ต้องใช้ 5 มี 4 ขาด 1 → 50 ----------
    e1 = post(pg, '/api/events/event', {'company': CO, 'name': 'FOCUS EVENT', 'kind': 'demo', 'date_start': '2026-10-20', 'organizer': 'Dr. Test', 'lines': [
        {'subject': 'S1', 'code': 'FA', 'qty': 3, 'charge': 'us'}, {'subject': 'S2', 'code': 'FA', 'qty': 2, 'charge': 'bill'}, {'subject': 'S1', 'code': 'FC', 'qty': 5, 'charge': 'us'}]})['j']
    pg.reload(); pg.wait_for_selector('#app:not(.hidden)', timeout=20000); pg.wait_for_timeout(1500)

    # ================= โปรพิเศษ =================
    pg.goto(BASE + '/#/promo'); pg.wait_for_timeout(2500)
    # โหมด sold เพื่อคุมตัวเลข (proj จะสมมติขายหมดถ้า ≥70% — ที่นี่ขาย 50% จึงเท่ากันอยู่แล้ว แต่ล็อกไว้กันพลาด)
    pg.evaluate("__dp.PM.scn = 'sold'")
    m = pg.evaluate(f"(() => {{ const c = __dp.PM.data.campaigns.find(x => x.company === '{CO}'); const m = __dp.promoMoney(c, 'sold'); return {{sales: m.sales, salesReady: m.salesReady, needVal: m.needVal, shortVal: m.shortVal, orderVal: m.orderVal, skuN: m.skuN, shortN: m.shortN}}; }})()")
    chk(m['sales'] == 10000 and m['salesReady'] == 20000, f'ยอดขายคูปอง = 1,000 × 10 = 10,000 · ถ้าขายหมด 20,000 ({m})')
    chk(abs(m['needVal'] - (14 * 50 + 7 * 20)) < 1e-6, f'มูลค่าวัสดุที่ต้องเตรียม = FA 14×50 + FB 7×20 = 840 ({m["needVal"]})')
    chk(abs(m['shortVal'] - 500) < 1e-6 and m['shortN'] == 1, f'มูลค่าที่ขาด = FA (14−4) × 50 = 500 ({m["shortVal"]})')
    chk(abs(m['orderVal'] - 500) < 1e-6, f'AI แนะนำสั่ง 10 × 50 = 500 ({m["orderVal"]})')
    g = pg.evaluate(f"(() => {{ const g = __dp.promoGrand(__dp.PM.data.campaigns, 'sold'); const c = g.byCo['{CO}']; return {{co: c, n: g.n, ok: Math.abs(g.sales - Object.values(g.byCo).reduce((a, x) => a + x.sales, 0)) < 1e-6}}; }})()")
    chk(g['co'] and g['co']['sales'] == 10000 and abs(g['co']['shortVal'] - 500) < 1e-6 and g['ok'], f'การ์ดรวม: แยกบริษัท {CO} = ขาย 10,000 ขาด 500 และ Σ บริษัท = ยอดรวม')
    pg.goto(BASE + '/#/promo'); pg.wait_for_timeout(2000)
    t = pg.inner_text('#pmBody') if pg.locator('#pmBody').count() else pg.inner_text('main')
    chk('รวมทุกแคมเปญที่ยังไม่จบ' in t and 'ยอดขายคูปอง (ราคา × ขายได้)' in t and 'AI แนะนำให้สั่ง (มูลค่า)' in t, 'หน้ารายชื่อแคมเปญมีการ์ด 💰 รวมทุกแคมเปญ')
    chk(pg.locator('#pmMailAll').count() == 1, 'มีปุ่ม 📧 ส่งอีเมลสรุปทั้งหมด')
    card = pg.locator('.pm-camp', has_text='FOCUS PROMO')
    ct = card.inner_text()
    chk('ยอดขายคูปอง' in ct and '฿10,000' in ct and 'มูลค่าที่ขาด' in ct, f'การ์ดแคมเปญโชว์ยอดขายคูปอง ฿10,000 + มูลค่าที่ขาด')
    card.click(); pg.wait_for_timeout(1200)
    if pg.locator('#pmScn button[data-scn="sold"]').count(): pg.click('#pmScn button[data-scn="sold"]'); pg.wait_for_timeout(600)
    t = pg.inner_text('main')
    chk('ยอดขายคูปอง (ราคา × ขายได้)' in t and '฿10,000' in t and 'ถ้าขายหมด ฿20,000' in t, 'หน้าแคมเปญ: ยอดขายคูปอง ฿10,000 (ถ้าขายหมด ฿20,000)')
    chk('มูลค่าวัสดุที่ต้องเตรียม' in t and '฿840' in t and '฿500' in t, 'หน้าแคมเปญ: วัสดุ ฿840 · ขาด ฿500')
    chk(pg.locator('#pmMail').count() == 1, 'มีปุ่ม 📧 ส่งอีเมลสรุป (แคมเปญ)')
    pg.click('#pmMail'); pg.wait_for_timeout(600)
    chk(pg.locator('.bulk-modal').count() == 1, 'กดแล้วขึ้นกล่องร่างอีเมล')
    to = pg.input_value('#mlTo'); sub = pg.input_value('#mlSub'); body = pg.input_value('#mlBody')
    chk(to == 'louis.ns@slc-group.com, oak.ss@slc-group.com', f'TO = louis.ns@, oak.ss@ ({to})')
    chk('FOCUS PROMO' in sub and '฿10,000' in sub and '฿840' in sub and '฿500' in sub, f'หัวข้อมีชื่อโปร + ยอดขาย/วัสดุ/ขาด ({sub[:90]})')
    chk('เรียน คุณหลุยส์ และคุณโอ๊ค' in body and 'ยอดขายคูปองรวม' in body and '฿10,000' in body and 'Focus Filler A ขาด 10' in body and '฿840' in body, 'เนื้อหา: เรียน + ยอดรวม + รายการที่ขาด')
    chk('ที่มาของตัวเลข' in body and 'ค่าที่ทีมตั้งเอง' in body and 'AURA' in body, 'เนื้อหาบอกที่มาของตัวเลข + เตือน % สมมติ + ลายเซ็น AURA')
    chk('ส่งอีเมลเองไม่ได้' in pg.inner_text('.bulk-modal'), 'กล่องบอกชัดว่าระบบไม่ได้ส่งเอง')
    pg.evaluate("navigator.clipboard = { writeText: async () => {} }")
    pg.click('.bulk-modal .form-actions button:has-text("คัดลอก")'); pg.wait_for_timeout(800)
    lg = J(pg, '/api/logs?limit=10')
    l = next((x for x in lg if x.get('action') == 'PROMO_NOTIFY'), None)
    chk(l and 'oak.ss@slc-group.com' in str(l.get('detail')) and '10000' in str(l.get('detail')), f'log PROMO_NOTIFY เก็บผู้รับ + ยอดเงิน ({str(l.get("detail"))[:100] if l else None})')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    r = post(pg, '/api/notify', {'kind': 'XXX', 'to': ['a@b']})
    chk(r['status'] == 400, 'kind แปลก → 400')

    # ================= งานพิเศษ =================
    pg.goto(BASE + '/#/events'); pg.wait_for_timeout(2500)
    t = pg.evaluate(f"(() => {{ const e = __dp.EV.data.events.find(x => x.company === '{CO}'); const t = __dp.evTotals(e); return {{us: t.us, bill: t.bill, needVal: t.needVal, shortVal: t.shortVal, orderVal: t.orderVal, noCost: t.noCost}}; }})()")
    chk(t['us'] == 150 and t['bill'] == 100, f'SLC ออกเอง 3×50 = 150 · เรียกเก็บ 2×50 = 100 ({t})')
    chk(abs(t['needVal'] - 250) < 1e-6 and abs(t['shortVal'] - 50) < 1e-6 and abs(t['orderVal'] - 50) < 1e-6 and t['noCost'] == 1, f'วัสดุทั้งงาน 250 · ขาด (5−4)×50 = 50 · แนะนำสั่ง 50 · 1 บรรทัดไม่มีต้นทุน ({t})')
    g = pg.evaluate(f"(() => {{ const g = __dp.evGrand(__dp.EV.data.events); return {{co: g.byCo['{CO}'], sum: Object.values(g.byCo).reduce((a, x) => a + x.us + x.bill, 0), tot: g.us + g.bill}}; }})()")
    chk(g['co'] and g['co']['us'] == 150 and g['co']['bill'] == 100 and abs(g['sum'] - g['tot']) < 1e-6, 'การ์ดรวมงาน: Σ บริษัท = ยอดรวม')
    txt = pg.inner_text('#evBody')
    chk('รวมทุกงานที่ยังไม่จบ' in txt and 'SLC ออกเอง' in txt and 'เรียกเก็บ (คิดที่ต้นทุน)' in txt and pg.locator('#evMailAll').count() == 1, 'หน้ารายชื่องานมีการ์ด 💰 รวม + ปุ่ม 📧')
    card = pg.locator('.pm-camp', has_text='FOCUS EVENT'); ct = card.inner_text()
    chk('มูลค่าที่ขาด' in ct and '฿50' in ct and '฿150' in ct, 'การ์ดงานโชว์ ออกเอง ฿150 + มูลค่าที่ขาด ฿50')
    card.click(); pg.wait_for_timeout(1200); txt = pg.inner_text('#evBody')
    chk('มูลค่าวัสดุทั้งงาน' in txt and '฿250' in txt and 'AI แนะนำให้สั่ง (มูลค่า)' in txt, 'หน้างาน: มูลค่าวัสดุทั้งงาน ฿250 + แนะนำสั่ง')
    pg.click('#evMail'); pg.wait_for_timeout(600)
    to = pg.input_value('#mlTo'); sub = pg.input_value('#mlSub'); body = pg.input_value('#mlBody')
    chk(to == 'louis.ns@slc-group.com, oak.ss@slc-group.com' and 'FOCUS EVENT' in sub and '฿150' in sub and '฿100' in sub and '฿50' in sub, f'อีเมลงาน: TO ถูก + หัวข้อมี ออกเอง/เรียกเก็บ/ขาด ({sub[:90]})')
    chk('Dr. Test' in body and 'Focus Filler A ขาด 1' in body and 'ไม่มีต้นทุนในระบบ' in body and 'ยอดเรียกเก็บคิดที่ต้นทุน ไม่ใช่ราคาขาย' in body, 'เนื้อหา: ผู้จัด + ของที่ขาด + เตือนไม่มีต้นทุน + ที่มา')
    pg.click('.bulk-modal .form-actions button:has-text("คัดลอก")'); pg.wait_for_timeout(800)
    lg = J(pg, '/api/logs?limit=10')
    chk(any(x.get('action') == 'EVENT_NOTIFY' and 'FOCUS EVENT' in str(x.get('detail')) for x in lg), 'log EVENT_NOTIFY')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    # งานสถานะ done ไม่นับในการ์ดรวม
    post(pg, '/api/events/event', {'id': e1['id'], 'company': CO, 'name': 'FOCUS EVENT', 'kind': 'demo', 'date_start': '2026-10-20', 'status': 'done', 'organizer': 'Dr. Test'})
    pg.reload(); pg.wait_for_selector('#app:not(.hidden)', timeout=20000); pg.wait_for_timeout(1500); pg.goto(BASE + '/#/events'); pg.wait_for_timeout(2000)
    g2 = pg.evaluate(f"(() => {{ const g = __dp.evGrand(__dp.EV.data.events); return !!g.byCo['{CO}']; }})()")
    chk(g2 is False, 'งานที่จบแล้ว (done) ไม่ถูกนับในการ์ดรวม')
    # คู่มือ
    pg.goto(BASE + '/#/guide'); pg.wait_for_timeout(800)
    chk('ส่งอีเมลสรุป' in pg.inner_text('#gev') and 'oak.ss@slc-group.com' in pg.inner_text('#gev'), 'คู่มือ #gev อธิบายการ์ดรวม + อีเมล')
    chk(not errs, f'ไม่มี JS error ({errs[:2]})')
    # viewer
    pg.evaluate("fetch('/api/logout',{method:'POST',credentials:'same-origin'})"); pg.wait_for_timeout(300)
    pg.context.clear_cookies(); login(pg, VPIN)
    pg.goto(BASE + '/#/promo'); pg.wait_for_timeout(2000)
    chk(pg.locator('#pmMailAll:not(.hidden)').count() == 0 and 'รวมทุกแคมเปญ' in pg.inner_text('main'), 'viewer เห็นการ์ดรวม แต่ไม่เห็นปุ่มอีเมล')
    r = post(pg, '/api/notify', {'kind': 'PROMO_NOTIFY', 'to': ['a@b']})
    chk(r['status'] == 403, 'viewer ยิง /api/notify → 403')
    # cleanup
    pg.context.clear_cookies(); login(pg, PIN); cleanup(pg)
    d1(f"DELETE FROM items WHERE company='{CO}'; DELETE FROM sku_settings WHERE company='{CO}'")
    chk(not [c for c in J(pg, '/api/promo')['campaigns'] if c['company'] == CO] and not [i for i in J(pg, '/api/items?all=1')['items'] if i['company'] == CO], 'ลบข้อมูลทดสอบแล้ว')
    br.close()
print(f'\nผ่าน {ok} · ตก {bad}')
sys.exit(1 if bad else 0)
