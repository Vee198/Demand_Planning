# -*- coding: utf-8 -*-
"""
E2E: 🛒 เปิด PR จากหน้ารายละเอียด SKU + "คาดว่าของเข้า" (Odoo / คำนวณ) ในการ์ดสต็อกตามที่เก็บ (22 ก.ย. 2569)
รันคู่กับ:  npx wrangler dev --local --port 8807  →  python scripts/e2e_sku_pr.py 8807
เจ้าของ: "ตอนดูราย SKU ให้กดออก PR ได้เลย แล้ววิ่งไป Auto approve ที่ทำไว้แล้ว"
         "card stock ตามที่เก็บ เช็ควันที่ของเข้าคลังได้ไหม ถ้าไม่มีเอาวัน PO + LT แล้วบอกว่ามาจากการคำนวณแบบนี้"
สิ่งที่ต้องไม่พัง: ปุ่มเห็นเฉพาะ planner · จำนวนตั้งต้น = AI แนะนำ (ปัด MOQ/ทวีคูณ) · แก้จำนวน+เหตุผลแล้วลงคิว /api/pr-queue จริง
· เหตุผลบอกที่มาทุกตัวเลข · เตือนซ้ำเมื่อมีในคิว · การ์ดสต็อก: มี pr_eta → ป้าย Odoo · ไม่มี → ป้าย "คำนวณ" + สั่ง+LT ตรงตัวเลข
สร้าง SKU สมมติในบริษัท SKUPRT แล้วลบเอง · ยกเลิกคิวที่สร้างเอง · ไม่แตะข้อมูลของเทสต์อื่น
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
J = lambda pg, path: pg.evaluate(f"fetch('{path}',{{credentials:'same-origin'}}).then(r=>r.json())")
def d1(sql):
    r = subprocess.run(['npx', 'wrangler', 'd1', 'execute', 'demand-planning', '--local', '--command', sql], cwd=ROOT, capture_output=True, text=True)
    if r.returncode != 0: print(r.stdout[-400:], r.stderr[-400:]); raise SystemExit('d1 fail')
CO = 'SKUPRT'; M = ['2025-10', '2025-11', '2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09'][-12:]
def row(code, name, **k):
    d = dict(code=code, inv_id='X-' + code, name=name, uom='pc', supplier='Vendor A', cost=25, soh_ekw=20, soh_branch=0, soh_tlh=0, soh_phm=0,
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
    pg.click(f'tr.row[data-key="{CO}|EKW|{code}"] td.c-code'); pg.wait_for_timeout(1200)
with sync_playwright() as pw:
    br = pw.chromium.launch(); pg = br.new_page(viewport={'width': 1700, 'height': 1000})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    login(pg, PIN); errs.clear()
    d1(f"DELETE FROM pr_queue WHERE company='{CO}'")   # กู้สถานะเองถ้ารอบก่อนถูกขัดจังหวะ
    started = datetime.datetime.utcnow().strftime('%Y-%m-%dT%H:%M:%S.000Z')
    ROWS = [row('SP01', 'Test Pen SKU-PR', po_out_ekw=30), row('SP02', 'Test Needle SKU-PR', soh_ekw=5), row('SP03', 'No PO date SKU-PR', po_out_ekw=12)]
    r = post(pg, '/api/import/odoo-master', {'company': CO, 'months': M, 'rows': ROWS, 'replace': True, 'final': True, 'startedAt': started, 'totals': {'rows': 3}})
    chk(r.get('ok'), f'นำเข้า 3 SKU ทดสอบ ({r.get("ok")})')
    # ค่าพยากรณ์ + MOQ/ทวีคูณ + วันที่ PO ตรงใน D1 (endpoint po-dates จำกัด SLC จึงตั้งตรง)
    d1(f"UPDATE items SET fc_next=120, fc_mult=1.5, fc_seg='Smooth (สม่ำเสมอ)', fc_month='2026-10', moq=50, mult=10 WHERE company='{CO}' AND code='SP01'")
    d1(f"UPDATE items SET pr_po='PO2609-0164', pr_qty=36, pr_date='2026-09-17', pr_eta='2026-10-05', lt_days=14 WHERE company='{CO}' AND code='SP01'")
    d1(f"UPDATE items SET pr_po='PO2609-0200', pr_qty=12, pr_date='2026-09-10', pr_eta=NULL, lt_days=21 WHERE company='{CO}' AND code='SP03'")
    d1(f"UPDATE items SET fc_next=NULL, fc_mult=NULL, fc_seg=NULL WHERE company='{CO}' AND code IN ('SP02','SP03')")
    post(pg, '/api/companions', {'company': CO, 'code': 'SP01', 'comp_code': 'SP02', 'ratio': 4, 'note': 'e2e'})
    pg.reload(); pg.wait_for_selector('#app:not(.hidden)', timeout=20000); pg.wait_for_timeout(1500)

    # ---------- การ์ดสต็อก: คาดว่าของเข้า ----------
    open_sku(pg, 'SP01')
    eta = pg.locator('#drEta')
    chk(eta.count() == 1 and eta.get_attribute('data-src') == 'odoo', 'SP01 มี pr_eta → ช่อง "คาดว่าของเข้า" ที่มา = Odoo')
    t = eta.inner_text()
    chk('Odoo' in t and '5 ต.ค. 69' in t, f'โชว์วันที่จาก Odoo 5 ต.ค. 69 ({t.strip()[:60]})')
    note = pg.inner_text('#drEtaNote')
    chk('date_planned' in note and 'PO2609-0164' in note, 'บรรทัดที่มาบอกว่ามาจาก Expected Arrival ของใบ PO2609-0164')
    chk('สั่ง 17 ก.ย. 69' in pg.inner_text('.drawer-inner'), 'ช่อง PR/PO ล่าสุดโชว์วันที่สั่ง')
    pg.click('#drClose'); pg.wait_for_timeout(300)
    open_sku(pg, 'SP03')
    eta = pg.locator('#drEta')
    chk(eta.count() == 1 and eta.get_attribute('data-src') == 'calc', 'SP03 ไม่มี pr_eta → ที่มา = คำนวณ')
    t = eta.inner_text(); note = pg.inner_text('#drEtaNote')
    chk('คำนวณ' in t and '1 ต.ค. 69' in t and 'LT 21' in t, f'วันที่ = สั่ง 10 ก.ย. + LT 21 วัน = 1 ต.ค. 69 ({t.strip()[:70]})')
    chk('10 ก.ย. 69' in note and '21 วัน' in note and '1 ต.ค. 69' in note and 'RFQ' in note, 'บรรทัดที่มาเขียนสูตร วันที่สั่ง + LT = วันที่ และบอกเหตุที่ Odoo ยังไม่ส่ง')
    pg.click('#drClose'); pg.wait_for_timeout(300)
    open_sku(pg, 'SP02')
    chk(pg.locator('#drEta').count() == 0 and pg.locator('#drEtaNote').count() == 0, 'SP02 ไม่มี PO/ไม่มีใบ → ไม่มีช่องคาดว่าของเข้า (ไม่โชว์ของที่ไม่มี)')
    pg.click('#drClose'); pg.wait_for_timeout(300)

    # ---------- ปุ่ม 🛒 เปิด PR ----------
    open_sku(pg, 'SP01')
    chk(pg.locator('#drOpenPr').count() == 1, 'planner เห็นปุ่ม "🛒 เปิด PR" ที่หัว drawer')
    pg.click('#drOpenPr'); pg.wait_for_timeout(900)
    chk(pg.locator('.bulk-modal').count() == 1 and 'เปิด PR' in pg.inner_text('.bulk-modal h3'), 'กดแล้วขึ้นกล่องยืนยัน')
    q0 = float(pg.input_value('#dprQty') or 0)
    body = pg.inner_text('.bulk-modal')
    chk(q0 > 0 and q0 % 10 == 0 and q0 >= 50, f'จำนวนตั้งต้น {q0:g} ปัดตาม MOQ 50 / ทวีคูณ 10 แล้ว')
    chk('AI แนะนำ' in body and 'กฎเดิมแนะนำ' in body and 'ROP' in body, 'กล่องโชว์ที่มา: AI แนะนำ / กฎเดิม / ROP / เหลือใช้')
    chk('ตั้งต้นจาก AI แนะนำ' in body, 'บอกว่าตัวเลขตั้งต้นมาจาก AI แนะนำ')
    chk('ยังไม่มีอะไรถูกสั่งซื้อ' in body and 'PR รอเปิด' in body and 'Approve' in body, 'อธิบายขั้นต่อไป: RUN.bat → PR รอเปิด → Approve ตามปกติ')
    chk('ของพ่วง' in body and 'Test Needle SKU-PR' in body, 'เห็นของพ่วง (เข็ม) ที่จะไม่พอ ติ๊กมาให้')
    pg.wait_for_timeout(600)
    chk('ยังไม่มีสินค้านี้รออยู่ในคิว' in pg.inner_text('#dprInQ'), 'ตรวจคิวแล้วบอกว่ายังไม่มี')
    pg.fill('#dprQty', '75'); pg.wait_for_timeout(300)
    pk = pg.inner_text('#dprPack')
    chk('฿1,875' in pk and 'ไม่ใช่ทวีคูณของ 10' in pk, f'แก้เป็น 75 → มูลค่า ฿1,875 + เตือนไม่ใช่ทวีคูณ 10 ({pk[:60]})')
    chk('ถ้าสั่ง 75' in pg.inner_text('#dprComp'), 'ของพ่วงคิดใหม่ตามจำนวนที่แก้')
    pg.fill('#dprQty', '80'); pg.wait_for_timeout(300)
    chk('ไม่ใช่ทวีคูณ' not in pg.inner_text('#dprPack'), '80 = ทวีคูณ 10 ไม่เตือน')
    pg.fill('#dprWhy', 'ลูกค้าจองไว้ในงาน 3 ต.ค.')
    pg.click('.bulk-modal .form-actions .btn-primary'); pg.wait_for_timeout(1500)
    chk(pg.locator('.bulk-modal').count() == 0, 'ส่งแล้วกล่องปิด')
    chk('อยู่ในคิวแล้ว' in pg.inner_text('#drOpenPr'), 'ปุ่มเปลี่ยนเป็น "✓ อยู่ในคิวแล้ว"')
    q = J(pg, '/api/pr-queue?limit=800')
    mine = [x for x in q['rows'] if x['company'] == CO and x['status'] == 'queued']
    main = [x for x in mine if x['code'] == 'SP01']; comp = [x for x in mine if x['code'] == 'SP02']
    chk(len(main) == 1 and main[0]['qty'] == 80 and main[0]['whs'] == 'EKW' and main[0]['inv_id'] == 'X-SP01', 'คิวมี SP01 จำนวน 80 พร้อม whs/inv_id (บอทใช้จับคู่สินค้าใน Odoo)')
    rs = main[0]['reason'] if main else ''
    chk(rs.startswith('[หน้า SKU] สั่ง 80') and 'AI แนะนำ' in rs and 'กฎเดิม' in rs and 'ROP' in rs and 'เหตุผล: ลูกค้าจองไว้ในงาน 3 ต.ค.' in rs, f'เหตุผลบอกที่มาครบ + ข้อความที่พิมพ์ ({rs[:90]}…)')
    chk(len(comp) == 1 and comp[0]['reason'].startswith('🔗 ของพ่วงของ Test Pen SKU-PR (สั่ง 80 × 4)') and 'ขาด 315' in comp[0]['reason'] and comp[0]['qty'] >= 80 * 4 - 5, f'ของพ่วงลงคิวด้วย qty {comp[0]["qty"] if comp else "-"} เหตุผลบอกอัตราส่วน')
    chk(main and comp and main[0]['batch'] == comp[0]['batch'], 'ตัวหลักกับของพ่วงอยู่ชุดเดียวกัน')
    lg = J(pg, '/api/logs?limit=20')
    chk(any(l.get('action') == 'PR_QUEUE_ADD' and 'SP01' in str(l.get('detail', '')) for l in lg), 'มี log PR_QUEUE_ADD (ที่มาที่ไป)')
    # เปิดอีกครั้ง → เตือนว่ามีในคิวแล้ว
    pg.click('#drClose'); pg.wait_for_timeout(300); open_sku(pg, 'SP01')
    pg.click('#drOpenPr'); pg.wait_for_timeout(1200)
    chk('มีในคิวอยู่แล้ว' in pg.inner_text('#dprInQ') and '80' in pg.inner_text('#dprInQ'), 'เปิดซ้ำ → เตือนว่ามีในคิวแล้ว 80 (ไม่ห้าม แค่บอก)')
    pg.fill('#dprQty', ''); pg.click('.bulk-modal .form-actions .btn-primary'); pg.wait_for_timeout(600)
    chk(pg.locator('.bulk-modal').count() == 1, 'จำนวนว่าง → ไม่ส่ง กล่องยังอยู่')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    chk(pg.locator('.bulk-modal').count() == 0 and not pg.locator('#drawer').evaluate('e => e.classList.contains("hidden")'), 'Esc ปิดเฉพาะกล่อง drawer ยังอยู่')
    pg.click('#drClose'); pg.wait_for_timeout(300)
    # SKU ไม่มีค่าพยากรณ์ → ตั้งต้นจากกฎเดิม
    open_sku(pg, 'SP03'); pg.click('#drOpenPr'); pg.wait_for_timeout(800)
    body = pg.inner_text('.bulk-modal')
    chk('ไม่มีค่าพยากรณ์ของ SKU นี้' in body and 'ตั้งต้นจาก กฎเดิมแนะนำ' in body, f'SKU ไม่มีพยากรณ์ → บอกตรงๆ และตั้งต้นจากกฎเดิม ({body[:300]!r})')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200); pg.click('#drClose'); pg.wait_for_timeout(300)
    # หน้าเสนอซื้อเห็นคิวชุดนี้
    pg.goto(BASE + '/#/propose'); pg.wait_for_timeout(1200)
    if pg.locator('.prtab[data-tab="queue"]').count(): pg.click('.prtab[data-tab="queue"]'); pg.wait_for_timeout(1000)
    chk('Test Pen SKU-PR' in pg.inner_text('#prBody'), 'คิวเดียวกันโผล่ในหน้าเสนอซื้อ (AI) แท็บคิว')
    # คู่มือ
    pg.goto(BASE + '/#/guide'); pg.wait_for_timeout(800)
    g = pg.inner_text('#gai')
    chk('🛒 เปิด PR' in g and '[หน้า SKU]' in g, 'คู่มือ #gai มีขั้นทางลัดเปิด PR จากหน้า SKU')
    chk('date_planned' in pg.inner_text('main') and 'คำนวณ' in pg.inner_text('main'), 'คู่มือวันที่ PO อธิบาย Odoo/คำนวณ')
    chk(not errs, f'ไม่มี JS error ({errs[:2]})')
    # viewer ไม่เห็นปุ่ม
    pg.evaluate("fetch('/api/logout',{method:'POST',credentials:'same-origin'})"); pg.wait_for_timeout(300)
    pg.context.clear_cookies(); login(pg, VPIN); open_sku(pg, 'SP01')
    chk(pg.locator('#drOpenPr').count() == 0 and pg.locator('#drEta').count() == 1, 'viewer ไม่เห็นปุ่มเปิด PR แต่ยังเห็นคาดว่าของเข้า')
    pg.click('#drClose')
    # cleanup
    pg.context.clear_cookies(); login(pg, PIN)
    ids = [x['id'] for x in mine]
    if ids: post(pg, '/api/pr-queue/cancel', {'ids': ids})
    post(pg, '/api/companions/delete', {'company': CO, 'code': 'SP01', 'comp_code': 'SP02'})
    d1(f"DELETE FROM pr_queue WHERE company='{CO}'; DELETE FROM items WHERE company='{CO}'; DELETE FROM sku_settings WHERE company='{CO}'; DELETE FROM sku_companions WHERE company='{CO}'")
    left = [i for i in J(pg, '/api/items?all=1')['items'] if i['company'] == CO]
    chk(not left, 'ลบ SKU ทดสอบแล้ว')
    br.close()
print(f'\nผ่าน {ok} · ตก {bad}')
sys.exit(1 if bad else 0)
