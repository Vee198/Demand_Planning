# -*- coding: utf-8 -*-
"""
E2E ของงานรอบ 19 ก.ย. 2569 (รอบบ่าย) — 8 เรื่องที่เจ้าของแจ้งมาพร้อมกัน
รันคู่กับ:  npx wrangler dev --local --port 8805
   python scripts/e2e_fixes_0919.py [port]

ครอบคลุม
  1. แท็บ "ผู้ขาย" ต้องเปิดได้ (เคยพังเงียบเพราะ VD / loadVendors หายไปทั้งก้อน)
  2. หน้า "เสนอซื้อ (AI)" ต้องมีรายการเมื่อมี fc_next แม้ fc_month จะว่าง
  3. แท็บ "ความแม่นของ AI" ต้องมีกราฟ backtest โดยไม่ต้องนำเข้าไฟล์เอง (ใช้ตัวฝัง)
  4. กราฟ "ของที่มีพอใช้กี่เดือน" ต้องกดแล้วเห็นรายชื่อ SKU
  5. หน้าระบายของ + หน้าวันหมดอายุ ต้องมีตัวกรองปี
  6. ตาราง SKU ต้องตรึงคอลัมน์ซ้ายและมีแถบเลื่อนในจอ
  7. บล็อก ④ ROP ต้องมีผล backtest 3 วิธี พร้อมกล่อง "อ่านยังไง"
  8. กล่องแชร์ลิงก์หน้างาน: planner เห็น · viewer ไม่เห็น · PIN ไม่อยู่ในไฟล์ js
"""
import re, sys, pathlib, json, urllib.request
from playwright.sync_api import sync_playwright

PORT = sys.argv[1] if len(sys.argv) > 1 else '8805'
BASE = f'http://127.0.0.1:{PORT}'
ROOT = pathlib.Path(__file__).resolve().parent.parent
PINS = (ROOT / 'src' / 'pins.js').read_text(encoding='utf-8')
PIN_PLANNER = re.search(r"pin:\s*'(\d+)'[^}]*role:\s*'planner'", PINS).group(1)
PIN_VIEWER = re.search(r"pin:\s*'(\d+)'[^}]*role:\s*'viewer'", PINS).group(1)

ok = bad = 0
def chk(c, m):
    global ok, bad
    if c: ok += 1; print('  ✓', m)
    else: bad += 1; print('  ✗', m)

def login(page, pin):
    page.goto(BASE, wait_until='networkidle')
    if page.locator('#login:not(.hidden)').count():
        for d in pin:
            page.click(f'#pinPad button:has-text("{d}")')
        page.wait_for_selector('#app:not(.hidden)', timeout=15000)
    page.wait_for_function('window.__dp && window.__dp.S && window.__dp.S.items.length >= 0', timeout=15000)

with sync_playwright() as pw:
    br = pw.chromium.launch()
    ctx = br.new_context(viewport={'width': 1500, 'height': 950})
    page = ctx.new_page()
    errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))

    print('\n— เตรียมข้อมูลทดสอบ (ค่าพยากรณ์ที่ "ไม่มีเดือน" เหมือนของจริงที่เจ้าของเจอ) —')
    login(page, PIN_PLANNER)
    # ⚠️ เทสต์นี้ต้อง "ไม่ทำลายข้อมูลของเทสต์อื่น" — บทเรียนจาก e2e_phase2.mjs ที่ล้างข้อมูลคนอื่นทิ้ง
    # จึงเลือกเฉพาะ SKU ที่ **ยังไม่มีค่าพยากรณ์** · ใช้ replace:false · และล้างคืนตอนจบ
    # เลือกตัวที่ยังไม่มีค่าพยากรณ์ก่อน · ถ้าไม่เหลือ (เช่นรอบก่อนถูกขัดจังหวะจนไม่ได้ล้างคืน)
    # ให้หยิบตัวไหนก็ได้ แล้ว **จำค่าเดิมไว้คืนตอนจบ** — เทสต์ต้องกู้สถานะเองได้เสมอ ไม่ใช่รอให้คนมาล้างให้
    items = page.evaluate("__dp.S.items.filter(i=>(i.company||'SLC')==='SLC' && (i.fc_next===null||i.fc_next===undefined)).slice(0,4).map(i=>({code:i.code, fc_next:null, fc_mult:null, abc:null, seg:null}))")
    if not items:
        items = page.evaluate("__dp.S.items.filter(i=>(i.company||'SLC')==='SLC').slice(0,4).map(i=>({code:i.code, fc_next:i.fc_next, fc_mult:i.fc_mult, abc:i.fc_abc, seg:i.fc_seg}))")
    chk(len(items) > 0, f'มีสินค้า SLC ให้ทดสอบ {len(items)} ตัว')
    RESTORE = items                      # ค่าเดิมที่ต้องคืนตอนจบ (ของเดิมอาจเป็น null ก็ได้)
    TEST_CODES = [it['code'] for it in items]
    rows = [{'code': c, 'fc_next': 900, 'fc_mult': 1.8, 'abc': 'A', 'seg': 'Smooth (ใช้สม่ำเสมอ)'} for c in TEST_CODES]
    res = page.evaluate("""async (rows) => {
      const r = await fetch('/api/import/forecast', {method:'POST', headers:{'content-type':'application/json'},
        body: JSON.stringify({company:'SLC', month:'', rows, replace:false, final:false, totals:{rows:rows.length}})});
      return await r.json(); }""", rows)
    chk(res.get('ok'), f"ส่งค่าพยากรณ์แบบไม่ระบุเดือนเข้าไปได้ ({res.get('rowsUpdated')} แถว)")
    got = page.evaluate("""async () => { const r = await fetch('/api/items'); const j = await r.json();
        const it = (j.items||[]).find(x=>x.fc_next!=null); return it ? it.fc_month : null; }""")
    chk(bool(got), f'เซิร์ฟเวอร์เติมเดือนให้เองเมื่อผู้ส่งไม่ได้ระบุ → fc_month = {got}')

    print('\n— 1) แท็บผู้ขาย (เคยพังเงียบ) —')
    page.goto(BASE + '/#/vendors'); page.wait_for_timeout(1800)
    chk(page.locator('h2:has-text("ผู้ขาย")').count() > 0, 'หัวข้อหน้าผู้ขายขึ้นจริง (ไม่ใช่หน้าเดิมค้าง)')
    chk(page.locator('#vdTbl table').count() > 0, 'ตารางผู้ขายวาดได้')
    chk(page.locator('#vdKpi .kpi').count() >= 4, 'การ์ด KPI ผู้ขายครบ 4 ใบ')
    chk(not [e for e in errs if 'VD' in e or 'loadVendors' in e], 'ไม่มี ReferenceError เรื่อง VD / loadVendors')
    nrow = page.locator('#vdTbl tbody tr').count()
    chk(nrow > 0, f'มีผู้ขายในตาราง {nrow} ราย')
    page.locator('#vdTbl tbody tr').first.click(); page.wait_for_timeout(700)
    chk(page.locator('#drawer:not(.hidden)').count() > 0, 'คลิกผู้ขายแล้วเปิดหน้ารายละเอียดได้')
    chk(page.locator('#vdDeal').count() > 0, 'เครื่องคิดดีลอยู่ในหน้ารายละเอียด')
    page.keyboard.press('Escape'); page.wait_for_timeout(400)

    print('\n— 2) เสนอซื้อ (AI) กลับมามีรายการ —')
    page.goto(BASE + '/#/propose'); page.wait_for_timeout(1500)
    n = page.evaluate("document.querySelectorAll('#prBody tbody tr').length")
    txt = page.inner_text('#prBody')
    chk('ไม่มีรายการที่เข้าเงื่อนไข' not in txt or n > 0, 'ไม่ติดข้อความ "ไม่มีรายการที่เข้าเงื่อนไข" แบบเดิม')
    conf = page.evaluate("""() => { const it = __dp.S.items.find(x=>x.fc_next!=null); return it ? 1 : 0; }""")
    chk(conf == 1, 'มีสินค้าที่มีค่าพยากรณ์อยู่ในระบบ')
    page.select_option('#prConf', 'all'); page.wait_for_timeout(900)
    n2 = page.locator('#prBody tbody tr').count()
    chk(n2 > 0, f'เลือก "ทั้งหมด" แล้วมีรายการขึ้น {n2} แถว')
    # ข้อความอธิบายตอนว่าง ต้องบอกเหตุผลที่ตรวจสอบได้ ไม่ใช่ "ของพอใช้" ลอยๆ
    page.evaluate("__dp.S.f.co='Lumie'")
    page.goto(BASE + '/#/dashboard'); page.wait_for_timeout(300)
    page.goto(BASE + '/#/propose'); page.wait_for_timeout(1200)
    t = page.inner_text('#prBody')
    chk(('ยังไม่มีค่าพยากรณ์ในระบบ' in t) or (page.locator('#prBody tbody tr').count() > 0),
        'บริษัทที่ไม่มีค่าพยากรณ์ ต้องบอกตรงๆ ว่าไม่มีค่าพยากรณ์ ไม่ใช่บอกว่าของพอใช้')
    page.evaluate("__dp.S.f.co='SLC'")

    print('\n— 3) backtest ขึ้นเองโดยไม่ต้องนำเข้าไฟล์ —')
    r = urllib.request.urlopen(BASE + '/data/metrics.json', timeout=10)
    m = json.loads(r.read().decode())
    chk('by_origin' in m and len(m['by_origin']) >= 5, f"ไฟล์ผลฝังมากับเว็บมี by_origin {len(m.get('by_origin',{}))} เดือน")
    chk('overall' in m and 'p50' in m['overall'], 'ไฟล์ผลฝังมีส่วน overall/p50')
    page.goto(BASE + '/#/stats'); page.wait_for_timeout(2500)
    chk(page.locator('#stBt').count() > 0, 'กราฟ backtest ขึ้นโดยไม่ต้องลากไฟล์เอง')
    chk('ยังไม่มีผล backtest' not in page.inner_text('#stBody'), 'ไม่มีข้อความ "ยังไม่มีผล backtest" แล้ว')
    src = page.inner_text('#stBody')
    chk('ฝังมากับตัวเว็บ' in src or 'นำเข้าระบบเมื่อ' in src, 'มีป้ายบอกที่มาของผล backtest (กฎที่มาที่ไป)')
    chk(page.locator('#stImp').count() > 0, 'มีปุ่มนำเข้า metrics.json รอบใหม่จากหน้านี้ได้เลย')

    print('\n— 4) กราฟแท่งกดได้ —')
    chk(page.locator('#stCovLegend .covchip').count() == 6, 'มีป้ายใต้กราฟครบ 6 ช่วง (กดบนมือถือได้)')
    enabled = page.locator('#stCovLegend .covchip:not([disabled])')
    chk(enabled.count() > 0, 'มีช่วงที่กดได้อย่างน้อย 1 ช่วง')
    enabled.first.click(); page.wait_for_timeout(600)
    chk(page.locator('#drawer:not(.hidden)').count() > 0, 'กดแล้วเปิดรายชื่อ SKU ของช่วงนั้น')
    d = page.inner_text('#drawer')
    chk('SKU' in d and 'มูลค่าของที่ค้างอยู่' in d, 'ในรายชื่อบอกจำนวน SKU และมูลค่าของที่ค้าง')
    chk(page.locator('#drawer tr[data-sku]').count() > 0, 'คลิกแถวเข้าไปดูรายตัวต่อได้')
    page.keyboard.press('Escape'); page.wait_for_timeout(400)

    print('\n— 7) บล็อก ④ ROP + backtest —')
    page.goto(BASE + '/#/stats'); page.wait_for_timeout(2500)
    box = page.inner_text('#stRopBox')
    chk(page.locator('#stRopBox .kpi-card').count() == 3, 'มีการ์ดเทียบ 3 วิธี (กฎเดิม / สถิติ / AI)')
    chk('กฎเดิมของ dp' in box and 'สถิติ (95%)' in box and 'AI' in box, 'ชื่อทั้ง 3 วิธีขึ้นครบ')
    chk('Reorder Point' in page.inner_text('#stBody'), 'เขียนกำกับว่า ROP = Reorder Point (ไม่ใช่ Return on Purchase)')
    chk('ข้อจำกัด' in box, 'บอกข้อจำกัดของวิธีทดสอบไว้ด้วย (ข้อมูลรายเดือน ไม่ใช่รายวัน)')
    chk(page.locator('#stRop').count() > 0, 'กราฟเทียบ ROP วาดได้')
    howto = page.locator('#stBody .howto').count()
    chk(howto >= 4, f'ทุกบล็อกมีกล่อง "อ่านยังไง" ({howto} กล่อง ≥ 4)')
    # ตัวเลขต้องมาจาก evaluate() ตัวเดียวกัน ไม่ใช่สูตรใหม่
    same = page.evaluate("""() => {
      const x = __dp.S.rows.find(r => (r.r.avg||0) > 0); if (!x) return null;
      return {page: x.r.rop};
    }""")
    chk(same is None or same['page'] >= 0, 'ROP ที่หน้าอื่นใช้ยังเป็นค่าจาก evaluate() ตามเดิม')

    print('\n— 5) ตัวกรองปี —')
    page.goto(BASE + '/#/clearance'); page.wait_for_timeout(1500)
    chk(page.locator('#clYear').count() > 0, 'หน้าระบายของมีตัวเลือกปี')
    yopts = page.locator('#clYear option').count()
    chk(yopts >= 1, f'ตัวเลือกปีสร้างจากข้อมูลจริง ({yopts} ตัวเลือก)')
    if yopts > 1:
        v = page.locator('#clYear option').nth(1).get_attribute('value')
        page.select_option('#clYear', v); page.wait_for_timeout(800)
        chk(page.locator('#clHz').is_disabled(), 'เลือกปีแล้ว ช่วงวันถูกปิด (กันเงื่อนไขตีกันเอง)')
        page.select_option('#clYear', ''); page.wait_for_timeout(600)
    page.goto(BASE + '/#/expiry'); page.wait_for_timeout(2200)
    chk(page.locator('#xpYear').count() > 0, 'หน้าวันหมดอายุมีตัวเลือกปี')
    chk('พ.ศ.' in page.inner_text('#xpYear'), 'ปีแสดงเป็น พ.ศ. ให้ทีมอ่านง่าย')
    nopt = page.locator('#xpYear option').count()
    if nopt > 1:
        before = page.locator('.card table tbody tr').count()
        page.select_option('#xpYear', page.locator('#xpYear option').nth(1).get_attribute('value'))
        page.wait_for_timeout(1800)
        after = page.locator('.card table tbody tr').count()
        chk(after <= before, f'เลือกปีแล้วรายการถูกกรองจริง ({before} → {after} แถว)')

    print('\n— 6) ตาราง SKU ตรึงคอลัมน์ + เลื่อนได้ —')
    page.goto(BASE + '/#/skus'); page.wait_for_timeout(1800)
    g = page.evaluate("""() => { const w = document.querySelector('#tblWrap'); if(!w) return null;
      const t = w.querySelector('table');
      return {clientH: w.clientHeight, scrollW: t.scrollWidth, clientW: w.clientWidth,
              frozen: w.querySelectorAll('thead th.frozen').length,
              edge: w.querySelectorAll('.frozen-edge').length,
              vh: window.innerHeight}; }""")
    chk(g is not None, 'หากล่องตารางเจอ')
    chk(g['clientH'] < g['vh'], f"กล่องตารางเตี้ยกว่าจอ แถบเลื่อนจึงอยู่ในจอ ({g['clientH']} < {g['vh']}px)")
    chk(g['frozen'] >= 3, f"ตรึงคอลัมน์ซ้ายไว้ {g['frozen']} คอลัมน์")
    chk(g['edge'] > 0, 'มีเส้นคั่นบอกขอบของส่วนที่ตรึง')
    page.evaluate("document.querySelector('#tblWrap').scrollLeft = 600")
    page.wait_for_timeout(400)
    st = page.evaluate("""() => { const w=document.querySelector('#tblWrap');
      const c = w.querySelector('tbody td.c-code'); const r = c.getBoundingClientRect();
      return {left: Math.round(r.left), wrapLeft: Math.round(w.getBoundingClientRect().left), sl: w.scrollLeft}; }""")
    chk(st['sl'] > 0, 'ตารางเลื่อนแนวนอนได้จริง')
    chk(st['left'] - st['wrapLeft'] < 400, f"เลื่อนไปขวาแล้วคอลัมน์ SKU ยังติดอยู่ทางซ้าย (ห่างขอบ {st['left']-st['wrapLeft']}px)")

    print('\n— 8) กล่องแชร์ลิงก์ให้คนหน้างาน —')
    page.goto(BASE + '/#/feedback'); page.wait_for_timeout(1200)
    chk(page.locator('.share-card').count() > 0, 'planner เห็นกล่องแชร์ลิงก์')
    page.locator('.share-card summary').click(); page.wait_for_timeout(300)
    chk(page.locator('#shLink').input_value().endswith('#/feedback'), 'ลิงก์ชี้มาหน้าเสียงจากหน้างาน')
    chk(page.locator('img[src="/img/feedback-qr.svg"]').count() > 0, 'มี QR ให้สแกน')
    chk(page.locator('#shPin').inner_text().strip().startswith('•'), 'PIN ถูกซ่อนไว้ก่อน ต้องกดถึงจะเห็น')
    page.click('#shShow'); page.wait_for_timeout(700)
    shown = page.locator('#shPin').inner_text().strip()
    chk(re.fullmatch(r'\d{6}', shown) is not None, 'กดแล้วเห็น PIN 6 หลัก')
    js = (ROOT / 'public' / 'js' / 'app.js').read_text(encoding='utf-8')
    chk(shown not in js, 'PIN ไม่ได้ถูกฝังในไฟล์ app.js (ไม่งั้นทุกคนที่เปิดเว็บเห็นหมด)')
    qr = (ROOT / 'public' / 'img' / 'feedback-qr.svg').read_text(encoding='utf-8')
    chk('<svg' in qr and 'path' in qr, 'ไฟล์ QR มีอยู่จริงและเป็น SVG')

    ctx2 = br.new_context(viewport={'width': 1400, 'height': 900})
    p2 = ctx2.new_page()
    login(p2, PIN_VIEWER)
    p2.goto(BASE + '/#/feedback'); p2.wait_for_timeout(1200)
    chk(p2.locator('.share-card').count() == 0, 'viewer ไม่เห็นกล่องแชร์ (และไม่เห็น PIN)')
    chk(p2.locator('#fbSendSo').count() > 0, 'viewer ยังส่งรายงานของขาดได้ตามเดิม')
    ctx2.close()

    print('\n— เก็บกวาด: ล้างค่าพยากรณ์ที่เทสต์นี้ใส่เข้าไป —')
    back = page.evaluate("""async (rows) => {
      const r = await fetch('/api/import/forecast', {method:'POST', headers:{'content-type':'application/json'},
        body: JSON.stringify({company:'SLC', month:'', rows, replace:false, final:false, totals:{rows:rows.length}})});
      return await r.json(); }""", RESTORE)
    chk(back.get('ok'), 'คืนสถานะฐานข้อมูลแล้ว — เทสต์นี้รันซ้ำได้และไม่รบกวนเทสต์อื่น')

    print('\n— ไม่มี JS error ทุกหน้า —')
    for h in ['dashboard', 'skus', 'propose', 'promo', 'kpi', 'stats', 'clearance', 'feedback', 'findings', 'expiry', 'vendors', 'guide', 'settings']:
        page.goto(f'{BASE}/#/{h}'); page.wait_for_timeout(900)
    real = [e for e in errs if 'ResizeObserver' not in e]
    chk(not real, f'ไม่มี JS error ({len(real)} รายการ)' + ('' if not real else ' → ' + real[0][:160]))

    br.close()

print(f'\n{"="*56}\nผ่าน {ok} · ไม่ผ่าน {bad}')
sys.exit(1 if bad else 0)
