# -*- coding: utf-8 -*-
"""
E2E 2 แท็บใหม่ (19 ก.ย. 2569): 🧠 ความแม่นของ AI (bell curve + backtest) · 🏷️ ระบายของใกล้หมดอายุ
รันคู่กับ:  npx wrangler dev --local --port 8803
   python scripts/e2e_stats_clearance.py [port]

จุดที่ต้องไม่พังเด็ดขาด:
  * ทุกกราฟต้องมีกล่อง "อ่านยังไง" — เจ้าของบอกเองว่า "หัวหน้าฉันเก่ง แต่ฉันโง่ อยากได้ที่เข้าใจง่าย"
  * ตัวเลข "จะใช้ทัน / เหลือค้าง / มูลค่าเสี่ยง" ต้องคำนวณถูกตามสูตรที่ประกาศไว้ใต้ตาราง
  * อีเมลต้องมีชื่อบอท + ผู้รับครบ 4 คน + ไม่ส่งเองอัตโนมัติ (ต้องให้คนกดส่งเอง)
"""
import re, sys, pathlib
from playwright.sync_api import sync_playwright

PORT = sys.argv[1] if len(sys.argv) > 1 else '8803'
BASE = f'http://127.0.0.1:{PORT}'
ROOT = pathlib.Path(__file__).resolve().parent.parent
PINS = (ROOT / 'src' / 'pins.js').read_text(encoding='utf-8')
PIN_PLANNER = re.search(r"pin:\s*'(\d+)'[^}]*role:\s*'planner'", PINS).group(1)
METRICS = {"overall": {"p50": {"Accuracy": .787, "Bias": -.0157}, "naive": {"Accuracy": .770, "Bias": .0118},
                       "avg12": {"Accuracy": .641, "Bias": .0449}},
           "by_origin": {f"2026-0{i}": {"p50": .70 + i * .02, "naive": .69 + i * .015, "avg12": .60 + i * .01} for i in range(1, 8)}}

ok = bad = 0
def chk(c, m):
    global ok, bad
    if c: ok += 1; print('  ✓', m)
    else: bad += 1; print('  ✗', m)

with sync_playwright() as pw:
    b = pw.chromium.launch()
    pg = b.new_page(viewport={'width': 1600, 'height': 1200})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
    pg.goto(BASE); pg.wait_for_selector('#pinPad button')
    for d in PIN_PLANNER: pg.click(f'#pinPad button[data-k="{d}"]')
    pg.wait_for_timeout(2600); errs.clear()
    chk(pg.is_visible('#app'), f'เข้าระบบด้วย PIN ทีม planner ที่แยกรายทีมแล้ว')
    chk('Veerachai' in pg.inner_text('#teamName') or 'Demand Planning' in pg.inner_text('#teamName'),
        f'ชื่อทีมขึ้นถูก ({pg.inner_text("#teamName")})')

    pg.evaluate("""(m) => fetch('/api/import/forecast-metrics',{method:'POST',credentials:'same-origin',
        headers:{'content-type':'application/json'},body:JSON.stringify({metrics:m,company:'SLC'})}).then(r=>r.json())""", METRICS)

    print('\n🧠 ความแม่นของ AI + bell curve')
    pg.click('a[data-view="stats"]'); pg.wait_for_timeout(2800)
    txt = pg.inner_text('#main')
    chk('หน้านี้ตอบ 3 คำถาม' in txt, 'มีคำนำบอกว่าหน้านี้ตอบอะไรบ้าง')
    chk(txt.count('อ่านยังไง') >= 3, f'ทุกบล็อกมีกล่อง "อ่านยังไง" (เจอ {txt.count("อ่านยังไง")} ที่)')
    chk('ทดสอบย้อนหลัง 7 เดือน' in txt, 'บล็อกผล backtest ขึ้น')
    chk(pg.query_selector('#stBt') is not None, 'กราฟ backtest ถูกวาด')
    chk('ระฆังคว่ำของจริง' in txt, 'บล็อก bell curve ขึ้น')
    chk(pg.query_selector('#stBell') is not None, 'กราฟระฆังถูกวาด')
    chk('นี่คือเหตุผลทั้งหมดของการมีของเผื่อ' in txt, 'อธิบายว่าทำไมต้องมีของเผื่อ (ไม่ปล่อยกราฟลอยๆ)')
    chk('ไม่ใช่' in txt and 'หางยาว' in txt, 'บอกตรงๆ ว่าข้อมูลคลังไม่ใช่ระฆัง แต่เป็นหางยาว')
    chk(pg.query_selector('#stPareto') is not None and pg.query_selector('#stCover') is not None, 'กราฟ Pareto + กราฟเดือนที่พอใช้ ถูกวาดทั้งคู่')

    # ตัวเลขในกล่องข้อเท็จจริงต้องมาจาก analyzeSeries ชุดเดียวกับที่ระบบใช้จริง
    facts = pg.inner_text('#stBellFacts')
    chk('ใช้เฉลี่ย/เดือน' in facts and 'SD' in facts and 'ของเผื่อที่ระบบคิดให้' in facts,
        'กล่องข้อเท็จจริงโชว์ ค่าเฉลี่ย / SD / CV / ของเผื่อ ครบ')
    n_charts = pg.evaluate("() => Object.keys(__dp.S.charts || {}).length")
    chk(n_charts >= 4, f'วาดกราฟครบทุกตัว ({n_charts} กราฟ)')

    # เปลี่ยน SKU แล้วกราฟต้องเปลี่ยนตาม
    opts = pg.eval_on_selector_all('#stSku option', 'els => els.length')
    chk(opts > 1, f'เลือกดู SKU ตัวอื่นได้ ({opts} ตัวเลือก)')
    if opts > 1:
        first = pg.inner_text('#stBellFacts')
        pg.select_option('#stSku', index=1); pg.wait_for_timeout(1400)
        chk(pg.inner_text('#stBellFacts') != first, 'เปลี่ยน SKU แล้วตัวเลขเปลี่ยนตามจริง')

    print('\n🏷️ ระบายของใกล้หมดอายุ')
    pg.click('a[data-view="clearance"]'); pg.wait_for_timeout(2200)
    txt = pg.inner_text('#main')
    chk('มูลค่าที่จะเสียถ้าไม่ทำอะไร' in txt, 'การ์ดมูลค่าความเสี่ยงขึ้น')
    chk('Wegovy' in txt, 'เจอของที่ไม่มีการใช้เลยและใกล้หมดอายุ (ปากกาลดน้ำหนัก)')
    chk('ของนิ่งสนิท' in txt, 'ติดป้ายว่าเป็นของนิ่งสนิท (ไม่มีการเบิกเลย)')
    chk('ไม่มีการเบิกใช้เลยใน 12 เดือน' in txt, 'บอกเหตุผลว่าทำไมถึงจัดอยู่กลุ่มนี้')
    chk('จับคู่' in txt or 'ของแถม' in txt or 'ลดราคา' in txt, 'มีข้อเสนอว่าจะระบายยังไง')

    # ตรวจเลข: Wegovy 40 ชิ้น ใช้ 0/เดือน → จะใช้ทัน 0 → เหลือค้าง 40 → มูลค่า 40 × 8,900 = 356,000
    calc = pg.evaluate("""() => {
        const rows = __dp.clearanceRows ? __dp.clearanceRows('SLC') : null; return null; }""")
    chk('฿356,000' in txt, 'มูลค่าเสี่ยงคำนวณถูก (40 ชิ้น × ฿8,900 = ฿356,000)')

    # ร่างอีเมล
    pg.click('#clAll'); pg.wait_for_timeout(900)
    chk(not pg.is_disabled('#clMail'), 'เลือกรายการแล้วปุ่มร่างอีเมลเปิดใช้ได้')
    pg.click('#clMail'); pg.wait_for_timeout(1000)
    m = pg.inner_text('.bulk-modal')
    to = pg.input_value('#clTo'); sub = pg.input_value('#clSub'); bodytxt = pg.input_value('#clBodyTxt')
    for addr in ['louis.ns@slc-group.com', 'kwan.kt@slc-group.com', 'koi.tt@slc-group.com', 'katai.su@slc-group.com']:
        chk(addr in to, f'ผู้รับมี {addr}')
    chk('AURA' in sub, 'หัวข้ออีเมลมีชื่อบอท')
    chk('เรียน คุณหลุยส์' in bodytxt, 'ขึ้นต้นอีเมลสุภาพ ระบุชื่อผู้รับ')
    chk('ขอแสดงความนับถือ' in bodytxt, 'ลงท้ายเป็นทางการ')
    # 19 ก.ย. 2569 เจ้าของเคาะชื่อเต็มของบอท ลายเซ็นจึงเปลี่ยนจาก "Finance and Demand Planning Bot"
    # เป็นชื่อเต็ม + บรรทัดรองที่ให้เครดิตทีม — เช็คทั้งสองส่วน
    chk('Aesthetic Unified Resource Advisor' in bodytxt, 'ลายเซ็นใช้ชื่อเต็มของบอทที่เจ้าของเคาะ')
    chk('Corporate Finance and Demand Planning Management' in bodytxt, 'ให้เครดิตทีม Corporate Finance and Demand Planning Management')
    chk('ดีกว่าปล่อยให้หมดอายุซึ่งสูญเสียต้นทุนเต็มจำนวน' in bodytxt, 'อีเมลอธิบายเหตุผลเชิงธุรกิจ ไม่ใช่แค่ลิสต์ของ')
    chk('Wegovy' in bodytxt, 'อีเมลมีรายการสินค้าจริง')
    chk('ตรวจสอบที่มาของตัวเลข' in bodytxt, 'บอกที่มาของตัวเลขในอีเมล (ทุกอย่างต้องมีที่มาที่ไป)')
    chk('เปิดโปรแกรมอีเมล' in m and 'คัดลอก' in m, 'มีทั้งปุ่มคัดลอกและเปิดโปรแกรมเมล')
    chk('ส่งอีเมลเองไม่ได้' in m, 'บอกตรงๆ ว่าระบบไม่ได้ส่งให้เอง ต้องคนกดส่ง')

    pg.screenshot(path='/tmp/dp_clearmail.png')
    pg.click('.bulk-modal .btn-ghost'); pg.wait_for_timeout(600)
    pg.screenshot(path='/tmp/dp_clearance.png', full_page=True)
    pg.click('a[data-view="stats"]'); pg.wait_for_timeout(2500)
    pg.screenshot(path='/tmp/dp_stats.png', full_page=True)
    chk(not errs, 'ไม่มี JS error' + ((' → ' + ' | '.join(errs[:3])) if errs else ''))
    b.close()

print(f'\nสรุป: ผ่าน {ok} · ไม่ผ่าน {bad}')
sys.exit(1 if bad else 0)
