# -*- coding: utf-8 -*-
"""
E2E: 💵 ราคาซื้อ/หน่วย + แนวโน้มราคา ในหน้าผู้ขาย (22 ก.ย. 2569)
รันคู่กับ:  npx wrangler dev --local --port 8807  →  python scripts/e2e_vendor_prices.py 8807
เจ้าของ: "ตอนกดดู SKU ใน Vendor ขอโชว์ราคาด้วยว่าผู้ขายนี้ขายเท่าไร ดูสถิติว่าขึ้น/ลง/stable และเลือกดู Average, Max, Median, Min"
สิ่งที่ต้องไม่พัง: import po-prices upsert นับเฉพาะที่เปลี่ยน (โควตา D1) · query ด้วย code/inv_id · ตารางผู้ขายมีคอลัมน์ราคา+แนวโน้ม
· สลับสถิติแล้วตัวเลขเปลี่ยนตรงสูตร (avg/median/max/min ตรวจย้อนจากบรรทัด) · แนวโน้ม ±3% · ผู้ขายอื่น · กล่องประวัติ · ไม่มีข้อมูล = "–"
สร้างบริษัทสมมติ PXTEST แล้วลบเอง · ไม่แตะข้อมูลของเทสต์อื่น
"""
import re, sys, pathlib, datetime, subprocess, statistics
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
def d1(sql):
    r = subprocess.run(['npx', 'wrangler', 'd1', 'execute', 'demand-planning', '--local', '--command', sql], cwd=ROOT, capture_output=True, text=True)
    if r.returncode != 0: print(r.stdout[-400:], r.stderr[-400:]); raise SystemExit('d1 fail')
CO = 'PXTEST'; VENDOR = 'Vendor Price Co'; M = ['2025-10', '2025-11', '2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09']
def row(code, name, inv=None, **k):
    d = dict(code=code, inv_id=inv or 'X-' + code, name=name, uom='pc', supplier=VENDOR, cost=100, soh_ekw=50, soh_branch=0, soh_tlh=0, soh_phm=0,
             po_out_ekw=0, po_out_tlh=0, usage=[10] * 12, whs_guess='EKW', lt_guess=14)
    d.update(k); return d
# ราคาจำลอง — ทุกตัวเลขในเทสต์ตรวจย้อนได้จากตรงนี้
L = lambda i, key, d, unit, partner=VENDOR, qty=10, code=None, inv=None: dict(line_id=i, code=code if code is not None else key, inv_id=inv or '', po=f'PO{i}', partner=partner, d=d, qty=qty, unit=unit, uom_po='Box', price_po=unit * 10)
UP = [L(1, 'PX-UP', '2026-01-05', 100), L(2, 'PX-UP', '2026-03-05', 102), L(3, 'PX-UP', '2026-05-05', 104), L(4, 'PX-UP', '2026-08-05', 120)]   # ล่าสุด 120 vs เฉลี่ย(100,102,104)=102 → +17.6% ขึ้น
DN = [L(5, 'PX-DN', '2026-02-01', 50), L(6, 'PX-DN', '2026-06-01', 40)]                                                                   # 40 vs 50 → −20% ลง
FL = [L(7, 'PX-FL', '2026-01-01', 200), L(8, 'PX-FL', '2026-04-01', 202), L(9, 'PX-FL', '2026-07-01', 203)]                                # 203 vs 201 → +1% คงที่
ONE = [L(10, 'PX-ONE', '2026-05-20', 77)]
OTH = [L(11, 'PX-OTH', '2026-03-03', 30, partner='Someone Else'), L(12, 'PX-OTH', '2026-07-03', 33, partner='Someone Else')]               # ไม่มีใบจากผู้ขายเรา
INV = [L(13, 'INV-ONLY-1', '2026-04-04', 9, code='', inv='INV-ONLY-1'), L(14, 'INV-ONLY-1', '2026-08-04', 9.5, code='', inv='INV-ONLY-1')]  # จับคู่ด้วย inv_id (Lumie ไม่มี ref_old_id)
ROWS_PX = UP + DN + FL + ONE + OTH + INV
with sync_playwright() as pw:
    br = pw.chromium.launch(); pg = br.new_page(viewport={'width': 1700, 'height': 1000})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('#pinPad button')
    for dch in PIN: pg.click(f'#pinPad button[data-k="{dch}"]')
    pg.wait_for_selector('#app:not(.hidden)', timeout=20000); pg.wait_for_timeout(1200); errs.clear()
    post(pg, '/api/import/po-prices', {'company': CO, 'rows': []})   # ให้ endpoint สร้างตารางก่อน (ครั้งแรกบนเครื่องนี้)
    d1(f"DELETE FROM po_prices WHERE company='{CO}'")               # กู้สถานะเองถ้ารอบก่อนถูกขัดจังหวะ
    started = datetime.datetime.utcnow().strftime('%Y-%m-%dT%H:%M:%S.000Z')
    ROWS = [row('PX-UP', 'Price going up'), row('PX-DN', 'Price going down'), row('PX-FL', 'Price flat'), row('PX-ONE', 'Bought once'),
            row('PX-OTH', 'Other vendor only'), row('PX-NONE', 'Never bought'), row('PX-INV', 'Matched by inv id', inv='INV-ONLY-1')]
    r = post(pg, '/api/import/odoo-master', {'company': CO, 'months': M, 'rows': ROWS, 'replace': True, 'final': True, 'startedAt': started, 'totals': {'rows': len(ROWS)}})
    chk(r.get('ok'), 'นำเข้า 7 SKU ทดสอบ (ผู้ขายเดียวกัน)')
    # ---------- import ราคา ----------
    r1 = post(pg, '/api/import/po-prices', {'company': CO, 'rows': ROWS_PX, 'final': True, 'totals': {'rows': len(ROWS_PX)}, 'note': 'e2e'})
    chk(r1.get('ok') and r1['rows'] == len(ROWS_PX) and r1['changed'] == len(ROWS_PX), f'import ราคา {len(ROWS_PX)} บรรทัด → changed = {r1.get("changed")}')
    r2 = post(pg, '/api/import/po-prices', {'company': CO, 'rows': ROWS_PX, 'final': True, 'totals': {'rows': len(ROWS_PX)}})
    chk(r2['changed'] == 0, 'ส่งซ้ำค่าเดิม → changed = 0 (ไม่กินโควตาเขียน D1)')
    r3 = post(pg, '/api/import/po-prices', {'company': CO, 'rows': [dict(UP[3], unit=121)], 'final': False})
    chk(r3['changed'] == 1, 'แก้ราคา 1 บรรทัด → changed = 1')
    post(pg, '/api/import/po-prices', {'company': CO, 'rows': [UP[3]], 'final': False})   # คืนค่า
    q = post(pg, '/api/prices/query', {'company': CO, 'keys': ['PX-UP', 'INV-ONLY-1', 'NOPE']})
    chk(len(q['rows']) == 6 and q['meta'] and q['meta'].get('rows') == len(ROWS_PX), f'query คืน 6 บรรทัด (code 4 + inv_id 2) + meta ({q.get("meta")})')
    chk([x['unit'] for x in q['rows'] if x['key'] == 'PX-UP'] == [100, 102, 104, 120], 'เรียงตามวันที่')
    h = J(pg, '/api/health?db=1')
    chk('po_prices' in (h.get('db') or {}), 'health?db=1 นับตาราง po_prices')
    # ---------- หน้าผู้ขาย ----------
    pg.reload(); pg.wait_for_selector('#app:not(.hidden)', timeout=20000); pg.wait_for_timeout(1500)
    pg.evaluate("localStorage.removeItem('dp-vd-stat')")
    pg.goto(BASE + '/#/vendors'); pg.wait_for_timeout(1500)
    if pg.locator(f'#coSeg button[data-k="{CO}"]').count(): pg.click(f'#coSeg button[data-k="{CO}"]'); pg.wait_for_timeout(800)
    if pg.locator('#vdq').count(): pg.fill('#vdq', 'Vendor Price'); pg.wait_for_timeout(600)
    vrow = pg.locator('tr.row', has_text=VENDOR).first
    chk(vrow.count() == 1, 'เจอผู้ขายทดสอบในตาราง')
    vrow.click(); pg.wait_for_timeout(2000)
    chk(pg.locator('#vdStat').count() == 1 and pg.locator('th', has_text='ราคาซื้อ/หน่วย').count() == 1 and pg.locator('th', has_text='แนวโน้มราคา').count() == 1, 'หน้าผู้ขายมีกล่องเลือกสถิติ + คอลัมน์ราคา/แนวโน้ม')
    def P(code): return pg.locator(f'td.vd-price[data-code="{code}"]').inner_text()
    def T(code): return pg.locator(f'td.vd-trend[data-code="{code}"]').inner_text()
    chk(pg.input_value('#vdStat') == 'last' and '฿120' in P('PX-UP') and '4 ใบ' in P('PX-UP'), f'ค่าเริ่มต้น = ใบล่าสุด: PX-UP ฿120 · 4 ใบ ({P("PX-UP")[:40]!r})')
    chk('▲ ขึ้น' in T('PX-UP') and '+17.6%' in T('PX-UP'), f'PX-UP แนวโน้มขึ้น +17.6% (120 vs เฉลี่ย 102) ({T("PX-UP")!r})')
    chk('▼ ลง' in T('PX-DN') and '-20' in T('PX-DN'), f'PX-DN แนวโน้มลง −20% ({T("PX-DN")!r})')
    chk('คงที่' in T('PX-FL'), f'PX-FL +1% = คงที่ ({T("PX-FL")!r})')
    chk('ซื้อครั้งเดียว' in T('PX-ONE'), 'PX-ONE = ซื้อครั้งเดียว')
    chk('ผู้ขายอื่น' in P('PX-OTH') and '฿33' in P('PX-OTH'), f'PX-OTH ไม่มีใบจากผู้ขายเรา → ป้าย "ผู้ขายอื่น" + ราคาจากผู้ขายอื่น ({P("PX-OTH")[:50]!r})')
    chk(P('PX-NONE').strip() == '–' and 'ไม่มี PO' in T('PX-NONE'), 'ไม่เคยซื้อ = "–" / ไม่มี PO')
    chk('฿9.5' in P('PX-INV'), f'จับคู่ด้วย inv_id ได้ (฿9.5) ({P("PX-INV")[:30]!r})')
    chk('+20% vs ต้นทุนในระบบ' in P('PX-UP'), 'เทียบต้นทุนในระบบ (120 vs 100 = +20%)')
    chk(pg.locator('td.vd-trend[data-code="PX-UP"] svg').count() == 1 and pg.locator('td.vd-trend[data-code="PX-ONE"] svg').count() == 0, 'มี sparkline เฉพาะที่มี ≥ 2 ใบ')
    sm = pg.inner_text('#vdPriceSum')
    chk('▲ ขึ้น 3' in sm and '▼ ลง 1' in sm and 'คงที่ 1' in sm and 'ซื้อครั้งเดียว 1' in sm and 'ไม่มี PO 1' in sm and 'ผู้ขายอื่น 1' in sm, f'สรุปแนวโน้ม: ขึ้น 3 (UP/OTH/INV) · ลง 1 · คงที่ 1 · ครั้งเดียว 1 · ไม่มี 1 · ผู้ขายอื่น 1 ({sm[:120]!r})')
    # สลับสถิติ — ตรวจย้อนจากตัวเลขต้นทาง
    up = [100, 102, 104, 120]
    for k, want in [('avg', statistics.mean(up)), ('median', statistics.median(up)), ('max', 120), ('min', 100)]:
        pg.select_option('#vdStat', k); pg.wait_for_timeout(300)
        s_txt = P('PX-UP'); want_txt = f'฿{want:,.2f}'.rstrip('0').rstrip('.') if want != int(want) else f'฿{int(want):,}'
        chk(want_txt in s_txt, f'สถิติ {k} → PX-UP {want_txt} ({s_txt[:20]!r})')
    pg.select_option('#vdStat', 'median'); pg.wait_for_timeout(300)
    chk(pg.evaluate("localStorage.getItem('dp-vd-stat')") == 'median', 'จำตัวเลือกสถิติไว้ใน localStorage')
    chk('มัธยฐาน' in pg.inner_text('#vdPriceSum'), 'บรรทัดสรุปบอกว่ากำลังโชว์สถิติไหน')
    # กล่องประวัติ
    pg.click('td.vd-price[data-code="PX-UP"] a.px-open'); pg.wait_for_timeout(600)
    m = pg.inner_text('.bulk-modal')
    chk('ประวัติราคาซื้อ' in m and 'Price going up' in m, 'กดราคาเปิดกล่องประวัติ')
    chk(m.count('PO') >= 4 and '฿1,200' in m and '/Box' in m, 'ตารางมีทุกใบ + ราคา/หน่วยซื้อ (฿1,200/Box)')
    chk('+15.4%' in m, 'คอลัมน์เทียบใบก่อน: 120 vs 104 = +15.4%')
    chk('เฉลี่ย' in m and '฿106.5' in m and 'มัธยฐาน' in m and '฿103' in m and '฿100' in m and '฿120' in m, 'สถิติในกล่อง: เฉลี่ย 106.5 · มัธยฐาน 103 · ต่ำสุด 100 · สูงสุด 120')
    chk('ครั้งแรก → ล่าสุด' in m and '+20%' in m, 'ครั้งแรก → ล่าสุด +20% (100 → 120)')
    chk('ไม่รวม VAT' in m and 'purchase.order.line' in m, 'บอกที่มาของราคาในกล่อง')
    chk(pg.locator('#drawer').evaluate('e => !e.classList.contains("hidden")'), 'เปิดกล่องแล้ว drawer ผู้ขายยังอยู่ (ไม่เด้งไปหน้า SKU)')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    chk(pg.locator('.bulk-modal').count() == 0, 'Esc ปิดกล่อง')
    pg.click('td.vd-price[data-code="PX-OTH"] a.px-open'); pg.wait_for_timeout(500)
    chk('ไม่มี PO จาก' in pg.inner_text('.bulk-modal') and 'Someone Else' in pg.inner_text('.bulk-modal'), 'กล่องของ PX-OTH เตือนว่าราคามาจากผู้ขายอื่น')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    # คู่มือ
    pg.click('#drClose'); pg.wait_for_timeout(300)
    pg.goto(BASE + '/#/guide'); pg.wait_for_timeout(800)
    g = pg.inner_text('#gpx')
    chk('±3%' in g and 'มัธยฐาน' in g and 'ไม่รวม VAT' in g, 'คู่มืออธิบายสถิติ/เกณฑ์แนวโน้ม/ที่มา')
    chk(not errs, f'ไม่มี JS error ({errs[:2]})')
    # cleanup
    d1(f"DELETE FROM po_prices WHERE company='{CO}'; DELETE FROM items WHERE company='{CO}'; DELETE FROM sku_settings WHERE company='{CO}'")
    left = [i for i in J(pg, '/api/items?all=1')['items'] if i['company'] == CO]
    chk(not left, 'ลบ SKU ทดสอบแล้ว')
    br.close()
print(f'\nผ่าน {ok} · ตก {bad}')
sys.exit(1 if bad else 0)
