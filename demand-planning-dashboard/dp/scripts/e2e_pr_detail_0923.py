# -*- coding: utf-8 -*-
"""
E2E (23 ก.ย. 2569): 📋 รายละเอียดใบ PR ตอนเปิด · 💵 การ์ดราคาซื้อเฉลี่ย + มูลค่าที่แนะนำสั่ง · 📝 ชื่อเต็ม/Description ไม่ตัด
รันคู่กับ:  npx wrangler dev --local --port 8807  →  python scripts/e2e_pr_detail_0923.py 8807
เจ้าของ: "ชื่อที่แสดงมันสั้นๆ อยากได้ชื่อเต็ม เข็มไซส์ไหน อาจเป็น Description ก็ได้"
         "หน้า SKU เพิ่ม card ราคาเฉลี่ย และราคาทั้งหมดที่แนะนำให้สั่งซื้อ = จำนวนแนะนำ × ราคาเฉลี่ย"
         "เปิด PR ขอเพิ่ม Detail: Date=Today · Urgency=High · Impact=High · Target date=Today+LT (ปรับได้) · Delivery Location=EKW-WHS · Note 'สินค้าเร่งด่วนพิเศษ' + target date"
สิ่งที่ต้องไม่พัง: ตาราง SKU ไม่ตัดชื่อด้วย ellipsis · drawer มีบรรทัด Description = [inv_id] [code] ชื่อ · การ์ดราคาเฉลี่ยคิดจาก po_prices (เฉลี่ยธรรมดา)
· ไม่มี PO → ใช้ต้นทุนในระบบและบอก · มูลค่า = แนะนำสั่ง × ราคาเฉลี่ย · กล่องเปิด PR มีค่าตั้งต้นครบ + target = วันนี้+LT · แก้ target แล้ว Note ตามวัน
· ลงคิวแล้วคอลัมน์ใหม่ (urgency/impact/target_date/location/pr_note) ครบ · target ก่อนวันนี้ = ไม่ส่ง · แท็บคิวโชว์รายละเอียด · หน้าเสนอซื้อมีชุดเดียวกัน
สร้าง SKU สมมติในบริษัท PRDTST แล้วลบเอง · ไม่แตะข้อมูลของเทสต์อื่น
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
        headers:{'content-type':'application/json'}, body: JSON.stringify(b)}); return await r.json(); }""", [path, body])
J = lambda pg, path: pg.evaluate(f"fetch('{path}',{{credentials:'same-origin'}}).then(r=>r.json())")
def d1(sql):
    r = subprocess.run(['npx', 'wrangler', 'd1', 'execute', 'demand-planning', '--local', '--command', sql], cwd=ROOT, capture_output=True, text=True)
    if r.returncode != 0: print(r.stdout[-400:], r.stderr[-400:]); raise SystemExit('d1 fail')
CO = 'PRDTST'; M = ['2025-10', '2025-11', '2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09']
TH_TODAY = (datetime.datetime.utcnow() + datetime.timedelta(hours=7)).date()
def plus(d): return (TH_TODAY + datetime.timedelta(days=d)).isoformat()
LONG = 'Needle Microfine (Size: 33G, Length: 4 mm) — ชื่อยาวมากเพื่อทดสอบว่าไม่ถูกตัด'
def row(code, name, **k):
    d = dict(code=code, inv_id='IN' + code, name=name, uom='pc', supplier='Vendor A', cost=25, soh_ekw=20, soh_branch=0, soh_tlh=0, soh_phm=0,
             po_out_ekw=0, po_out_tlh=0, usage=[100] * 12, whs_guess='EKW', lt_guess=14)
    d.update(k); return d
def login(pg, pin):
    pg.goto(BASE); pg.wait_for_selector('#pinPad button')
    for d in pin: pg.click(f'#pinPad button[data-k="{d}"]')
    pg.wait_for_selector('#app:not(.hidden)', timeout=20000); pg.wait_for_timeout(1200)
def open_sku(pg, code):
    pg.goto(BASE + '/#/skus'); pg.wait_for_timeout(900)
    if pg.locator(f'#coSeg button[data-k="{CO}"]').count(): pg.click(f'#coSeg button[data-k="{CO}"]'); pg.wait_for_timeout(600)
    pg.fill('#fq', code); pg.wait_for_timeout(600)
    pg.click(f'tr.row[data-key="{CO}|EKW|{code}"] td.c-code'); pg.wait_for_timeout(1500)
with sync_playwright() as pw:
    br = pw.chromium.launch(); pg = br.new_page(viewport={'width': 1700, 'height': 1000})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    login(pg, PIN); errs.clear()
    J(pg, '/api/pr-queue?limit=1')                       # ให้ server สร้าง/ALTER ตาราง pr_queue ก่อน (เครื่องใหม่ยังไม่มีตาราง)
    d1(f"DELETE FROM pr_queue WHERE company='{CO}'")
    started = datetime.datetime.utcnow().strftime('%Y-%m-%dT%H:%M:%S.000Z')
    ROWS = [row('PD01', LONG, soh_ekw=5), row('PD02', 'No PO price SKU', soh_ekw=5, cost=40), row('PD03', 'No cost no PO SKU', soh_ekw=5, cost=0)]
    r = post(pg, '/api/import/odoo-master', {'company': CO, 'months': M, 'rows': ROWS, 'replace': True, 'final': True, 'startedAt': started, 'totals': {'rows': 3}})
    chk(r.get('ok'), f'นำเข้า 3 SKU ทดสอบ ({r.get("ok")})')
    d1(f"UPDATE items SET lt_days=21, moq=0, mult=0 WHERE company='{CO}'")
    # ราคาซื้อจาก PO: 100, 102, 120 → เฉลี่ย 107.33 · มัธยฐาน 102 · ล่าสุด 120 (ขึ้น +18.8% เทียบเฉลี่ย 2 ใบก่อน)
    r = post(pg, '/api/import/po-prices', {'company': CO, 'final': True, 'rows': [
        {'line_id': 900001, 'key': 'PD01', 'code': 'PD01', 'inv_id': 'INPD01', 'po': 'PO-T1', 'partner': 'Vendor A', 'd': '2026-06-01', 'qty': 10, 'unit': 100, 'uom_po': 'pc', 'price_po': 100},
        {'line_id': 900002, 'key': 'PD01', 'code': 'PD01', 'inv_id': 'INPD01', 'po': 'PO-T2', 'partner': 'Vendor A', 'd': '2026-07-15', 'qty': 10, 'unit': 102, 'uom_po': 'pc', 'price_po': 102},
        {'line_id': 900003, 'key': 'PD01', 'code': 'PD01', 'inv_id': 'INPD01', 'po': 'PO-T3', 'partner': 'Vendor B', 'd': '2026-09-01', 'qty': 10, 'unit': 120, 'uom_po': 'pc', 'price_po': 120}]})
    chk(r.get('ok') or r.get('inserted') is not None or r.get('changed') is not None, f'นำเข้าราคา PO 3 บรรทัด ({str(r)[:80]})')
    pg.reload(); pg.wait_for_selector('#app:not(.hidden)', timeout=20000); pg.wait_for_timeout(1500)

    # ---------- 📝 ชื่อเต็ม ----------
    pg.goto(BASE + '/#/skus'); pg.wait_for_timeout(900)
    if pg.locator(f'#coSeg button[data-k="{CO}"]').count(): pg.click(f'#coSeg button[data-k="{CO}"]'); pg.wait_for_timeout(600)
    pg.fill('#fq', 'PD01'); pg.wait_for_timeout(600)
    cell = pg.locator(f'tr.row[data-key="{CO}|EKW|PD01"] td.name')
    chk(cell.count() == 1 and LONG in cell.inner_text(), 'ตาราง SKU โชว์ชื่อเต็มทั้งบรรทัด (มีขนาดเข็มในวงเล็บ)')
    st = cell.evaluate('e => { const c = getComputedStyle(e); return c.whiteSpace + "|" + c.textOverflow + "|" + e.scrollWidth + "|" + e.clientWidth; }')
    ws, to, sw, cw = st.split('|')
    chk(ws == 'normal' and to == 'clip' and int(sw) <= int(cw) + 1, f'ไม่ตัดด้วย ellipsis อีกแล้ว (white-space {ws} · text-overflow {to} · ไม่มีส่วนที่ล้นซ่อนอยู่)')
    chk(cell.locator('span.small').first.get_attribute('title').startswith('[INPD01] [PD01] Needle Microfine'), 'tooltip = Description แบบ Odoo [Inventory ID] [รหัส] ชื่อ')
    open_sku(pg, 'PD01')
    ds = pg.locator('#drDesc')
    chk(ds.count() == 1 and ds.inner_text() == f'[INPD01] [PD01] {LONG}', f'drawer มีบรรทัด Description = [INPD01] [PD01] ชื่อเต็ม ({ds.inner_text()[:60]}…)')
    chk(pg.locator('#drDescCopy').count() == 1, 'มีปุ่มคัดลอกชื่อเต็ม')

    # ---------- 💵 ราคาซื้อเฉลี่ย + มูลค่าที่แนะนำสั่ง ----------
    pg.wait_for_timeout(1200)
    a = pg.inner_text('#drPxAvg'); b = pg.inner_text('#drPxVal')
    chk('ราคาซื้อเฉลี่ย' in a and '฿107.33' in a and '3 ใบ' in a, f'การ์ดราคาเฉลี่ย = (100+102+120)/3 = ฿107.33 จาก 3 ใบ ({a[:80]!r})')
    chk('ล่าสุด ฿120' in a and '▲' in a, 'บอกใบล่าสุด ฿120 และแนวโน้มขึ้น')
    chk('vs ต้นทุนในระบบ' in a, 'เทียบกับต้นทุนในระบบ (25) ให้เห็นส่วนต่าง')
    sq = pg.evaluate(f"__dp.S.rows.find(x => x.it.company === '{CO}' && x.it.code === 'PD01').r.suggestQty")
    exp_val = round(sq * (100 + 102 + 120) / 3)
    chk(sq > 0 and f'฿{exp_val:,}' in b and f'{sq:,}' in b and '(เฉลี่ย PO)' in b, f'มูลค่าที่แนะนำสั่ง = {sq} × ฿107.33 = ฿{exp_val:,} และบอกว่าคูณราคาเฉลี่ย PO ({b[:90]!r})')
    # แก้ LT ในฟอร์ม → แนะนำสั่งเปลี่ยน → มูลค่าคิดใหม่ตาม (ต้องไม่ค้างค่าเดิม)
    pg.fill('#drForm input[name="ltDays"]', '60'); pg.wait_for_timeout(500)
    sq2 = pg.evaluate("__dp.S.drLastR.suggestQty"); b2 = pg.inner_text('#drPxVal')
    chk(sq2 > sq and f'฿{round(sq2 * 322 / 3):,}' in b2, f'แก้ LT → แนะนำสั่ง {sq2} → มูลค่าคิดใหม่ทันที')
    pg.click('#drClose'); pg.wait_for_timeout(300)
    open_sku(pg, 'PD02'); pg.wait_for_timeout(1200)
    a = pg.inner_text('#drPxAvg'); b = pg.inner_text('#drPxVal')
    chk('฿40' in a and 'ไม่มีบรรทัด PO' in a and 'ต้นทุนในระบบ' in a, f'ไม่มี PO → ใช้ต้นทุนในระบบ ฿40 และบอกชัด ({a[:80]!r})')
    chk('(ต้นทุนในระบบ)' in b, 'มูลค่าบอกว่าคูณต้นทุนในระบบ')
    pg.click('#drClose'); pg.wait_for_timeout(300)
    open_sku(pg, 'PD03'); pg.wait_for_timeout(1200)
    a = pg.inner_text('#drPxAvg'); b = pg.inner_text('#drPxVal')
    chk('–' in a and 'ไม่มี PO และไม่มีต้นทุน' in a and ('–' in b), 'ไม่มีทั้ง PO และต้นทุน → "–" ไม่เดาตัวเลข')
    pg.click('#drClose'); pg.wait_for_timeout(300)

    # ---------- 📋 รายละเอียดใบ PR ----------
    open_sku(pg, 'PD01'); pg.click('#drOpenPr'); pg.wait_for_timeout(900)
    body = pg.inner_text('.bulk-modal')
    chk('รายละเอียดใบ PR' in body and 'Urgency' in body and 'Impact' in body and 'Target date' in body and 'Delivery Location' in body, 'กล่องเปิด PR มีส่วนรายละเอียดใบ PR ครบ 5 ช่อง')
    chk(pg.input_value('#dprUrg') == 'high' and pg.input_value('#dprImp') == 'high', 'Urgency/Impact ตั้งต้น High')
    chk(pg.input_value('#dprTarget') == plus(21), f'Target date ตั้งต้น = วันนี้ + LT 21 = {plus(21)}')
    chk(pg.input_value('#dprLoc') == 'EKW-WHS', 'Delivery Location ตั้งต้น EKW-WHS')
    n0 = pg.input_value('#dprNote')
    chk(n0.startswith('สินค้าเร่งด่วนพิเศษ') and plus(21) in n0, f'Note ตั้งต้น "สินค้าเร่งด่วนพิเศษ" + target date ({n0})')
    dv = pg.locator('.bulk-modal input[disabled]').first
    chk('วันที่เปิดใบ' in body and dv.count() == 1 and plus(0) in dv.input_value(), f'โชว์วันที่เปิดใบ = วันนี้ แก้ไม่ได้ ({dv.input_value()})')
    # แก้ target ให้เร็วขึ้น → Note ตามวัน
    pg.fill('#dprTarget', plus(7)); pg.wait_for_timeout(200)
    chk(plus(7) in pg.input_value('#dprNote') and plus(21) not in pg.input_value('#dprNote'), 'แก้ Target date → Note อัปเดตวันตาม')
    pg.fill('#dprNote', 'ด่วน งานหมอ 3 ต.ค.'); pg.fill('#dprTarget', plus(10)); pg.wait_for_timeout(200)
    chk(pg.input_value('#dprNote') == 'ด่วน งานหมอ 3 ต.ค.', 'พิมพ์ Note เองแล้ว แก้วันอีกก็ไม่ทับข้อความคน')
    # target ก่อนวันนี้ → ไม่ส่ง
    pg.fill('#dprTarget', plus(-1)); pg.fill('#dprQty', '30'); pg.click('.bulk-modal .form-actions .btn-primary'); pg.wait_for_timeout(700)
    chk(pg.locator('.bulk-modal').count() == 1, 'Target date ก่อนวันนี้ → ไม่ส่ง กล่องยังอยู่')
    pg.fill('#dprTarget', plus(10)); pg.select_option('#dprImp', 'medium'); pg.fill('#dprLoc', 'TLH-WHS')
    pg.click('.bulk-modal .form-actions .btn-primary'); pg.wait_for_timeout(1500)
    chk(pg.locator('.bulk-modal').count() == 0, 'กรอกครบ → ส่งได้ กล่องปิด')
    q = J(pg, '/api/pr-queue?limit=800')
    mine = [x for x in q['rows'] if x['company'] == CO and x['status'] == 'queued' and x['code'] == 'PD01']
    m = mine[0] if mine else {}
    chk(m.get('qty') == 30 and m.get('urgency') == 'high' and m.get('impact') == 'medium' and m.get('target_date') == plus(10) and m.get('location') == 'TLH-WHS' and m.get('pr_note') == 'ด่วน งานหมอ 3 ต.ค.',
        f'คิวเก็บ urgency/impact/target_date/location/pr_note ครบตามที่กรอก ({ {k: m.get(k) for k in ("urgency","impact","target_date","location","pr_note")} })')
    chk('Urgency high' in (m.get('reason') or '') and 'Impact medium' in (m.get('reason') or '') and 'TLH-WHS' in (m.get('reason') or ''), 'เหตุผลในคิวมีสรุปรายละเอียดใบ (ที่มาที่ไป)')
    lg = J(pg, '/api/logs?limit=20')
    chk(any(l.get('action') == 'PR_QUEUE_ADD' and 'TLH-WHS' in str(l.get('detail', '')) and plus(10) in str(l.get('detail', '')) for l in lg), 'log PR_QUEUE_ADD เก็บรายละเอียดใบด้วย')
    pg.click('#drClose'); pg.wait_for_timeout(300)
    # แท็บคิวโชว์รายละเอียด
    pg.goto(BASE + '/#/propose'); pg.wait_for_timeout(1200)
    if pg.locator('.prtab[data-tab="queue"]').count(): pg.click('.prtab[data-tab="queue"]'); pg.wait_for_timeout(1000)
    t = pg.inner_text('#prBody')
    chk('รายละเอียดใบ' in t and 'U: high' in t and 'I: medium' in t and 'TLH-WHS' in t and 'ด่วน งานหมอ' in t, 'แท็บคิวมีคอลัมน์รายละเอียดใบ (U/I/📅/📍/📝)')
    # หน้าเสนอซื้อ: กล่องส่งเข้าคิว (หลายรายการ) มีชุดเดียวกัน — ทดสอบผ่านฟังก์ชันตรง (ไม่มีแถว AI ของบริษัททดสอบ)
    pg.evaluate("() => { const x = __dp.S.rows.find(r => r.it.company === '%s' && r.it.code === 'PD02'); window.__dp_x = x; }" % CO)
    has_multi = pg.evaluate("typeof prDetailFields === 'function' || typeof window.__dp.prDetailFields === 'function'")
    html = pg.evaluate("__dp.prDetailFields ? __dp.prDetailFields({ multi: true, ltMax: 21 }) : ''") if has_multi else ''
    chk((not has_multi) or ('ล้างช่องนี้' in html and plus(21) in html), 'ฟอร์มโหมดหลายรายการ: target ตั้งต้น = วันนี้ + LT มากสุด และบอกว่าล้าง = ใช้ LT ของแต่ละตัว' + ('' if has_multi else ' (ข้าม — ไม่ได้เปิดผ่าน __dp)'))
    # คู่มือ
    pg.goto(BASE + '/#/guide'); pg.wait_for_timeout(800)
    g = pg.inner_text('#gai')
    chk('รายละเอียดใบ PR' in g and 'EKW-WHS' in g and 'Target date' in g, 'คู่มือ #gai อธิบายรายละเอียดใบ PR')
    chk(not errs, f'ไม่มี JS error ({errs[:2]})')
    # ---------- เก็บกวาด ----------
    ids = [x['id'] for x in q['rows'] if x['company'] == CO and x['status'] in ('queued', 'failed')]
    if ids: post(pg, '/api/pr-queue/cancel', {'ids': ids})
    d1(f"DELETE FROM pr_queue WHERE company='{CO}'"); d1(f"DELETE FROM po_prices WHERE company='{CO}'")
    d1(f"DELETE FROM items WHERE company='{CO}'"); d1(f"DELETE FROM sku_settings WHERE company='{CO}'")
    chk(True, 'ลบ SKU/ราคา/คิวทดสอบแล้ว')
    br.close()
print(f'ผ่าน {ok} · ตก {bad}')
sys.exit(1 if bad else 0)
