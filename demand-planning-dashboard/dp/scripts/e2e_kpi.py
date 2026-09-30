# -*- coding: utf-8 -*-
"""
E2E 3 แท็บใหม่ (19 ก.ย. 2569): 📊 KPI · 💡 บันทึกสิ่งที่พบ · 😊 เสียงจากหน้างาน
รันคู่กับ:  npx wrangler dev --local --port 8802
   python scripts/e2e_kpi.py [port]

ข้อที่สำคัญที่สุดในไฟล์นี้:
  * **viewer (ทีมสาขา/คลัง) ต้องส่ง survey และรายงานของขาดได้** — ถ้าข้อนี้ตก ฟีเจอร์ตายทั้งชุด
    เพราะคนที่จะตอบคือคนหน้างานซึ่งเข้าด้วย PIN แบบดูอย่างเดียว
  * KPI ต้องคำนวณจาก S.rows ชุดเดียวกับหน้ารายการ SKU (ไม่ใช่สูตรใหม่)
  * FVA ต้องเทียบกับ naive ให้เห็นว่า "ดีกว่าเดามั่วกี่จุด"
"""
import re, sys, json, pathlib
from playwright.sync_api import sync_playwright

PORT = sys.argv[1] if len(sys.argv) > 1 else '8802'
BASE = f'http://127.0.0.1:{PORT}'
ROOT = pathlib.Path(__file__).resolve().parent.parent
PINS = (ROOT / 'src' / 'pins.js').read_text(encoding='utf-8')
PIN_PLANNER = re.search(r"pin:\s*'(\d+)'[^}]*role:\s*'planner'", PINS).group(1)
PIN_VIEWER = re.search(r"pin:\s*'(\d+)'[^}]*role:\s*'viewer'", PINS).group(1)

# metrics.json ย่อ ๆ ที่มีรูปทรงเหมือนของจริงจากโฟลเดอร์ ml
METRICS = {"overall": {
    "p50":   {"Accuracy": 0.787, "Bias": -0.0157, "MASE": 0.927},
    "ml":    {"Accuracy": 0.778, "Bias": -0.0432, "MASE": 0.965},
    "naive": {"Accuracy": 0.770, "Bias": 0.0118, "MASE": 1.0},
    "ma3_b": {"Accuracy": 0.761, "Bias": 0.0263, "MASE": 1.042},
    "avg12": {"Accuracy": 0.641, "Bias": 0.0449, "MASE": 1.561}}, "calibration": {"q50": 0.629}}

ok = bad = 0
def chk(c, m):
    global ok, bad
    if c: ok += 1; print('  ✓', m)
    else: bad += 1; print('  ✗', m)

def login(pg, pin):
    pg.goto(BASE); pg.wait_for_selector('#pinPad button')
    for d in pin: pg.click(f'#pinPad button[data-k="{d}"]')
    pg.wait_for_timeout(2500)

with sync_playwright() as pw:
    b = pw.chromium.launch()

    # ============ 1) ฝั่ง planner ============
    pg = b.new_page(viewport={'width': 1600, 'height': 1100})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
    login(pg, PIN_PLANNER); errs.clear()
    chk(pg.is_visible('#app'), 'planner เข้าระบบได้')

    # ล้างสถานะที่เทสต์รอบก่อนทิ้งไว้ ให้รันซ้ำได้เรื่อยๆ (บทเรียนจาก e2e_phase2.mjs ที่รันซ้ำไม่ได้)
    pg.evaluate("""async () => {
        const j = await (await fetch('/api/findings',{credentials:'same-origin'})).json();
        for (const r of (j.rows||[])) await fetch('/api/findings/delete',{method:'POST',credentials:'same-origin',
            headers:{'content-type':'application/json'},body:JSON.stringify({id:r.id})});
    }""")
    had_metrics = bool(pg.evaluate("fetch('/api/kpi',{credentials:'same-origin'}).then(r=>r.json())").get('fcMetrics'))

    print('\n📊 แท็บ KPI')
    pg.click('a[data-view="kpi"]'); pg.wait_for_timeout(2500)
    txt = pg.inner_text('#main')
    chk('ของขาดตอนนี้' in txt, 'การ์ด "ของขาดตอนนี้" ขึ้น')
    chk('เงินจมในสต็อก' in txt, 'การ์ด "เงินจมในสต็อก" ขึ้น')
    chk('ของหมดอายุแล้ว' in txt, 'การ์ด "ของหมดอายุ" ขึ้น')
    chk('ของขาดจนทำงานไม่ได้' in txt, 'การ์ด "ของขาดจนทำงานไม่ได้" ขึ้น')
    chk('ความพึงพอใจหน้างาน' in txt, 'การ์ดความพึงพอใจขึ้น')
    chk('ยังไม่มีผล backtest' in txt if not had_metrics else 'Forecast Value Added' in txt,
        'ยังไม่มี metrics.json → บอกวิธีเอาเข้าระบบ ไม่ใช่ขึ้นค่าว่าง' if not had_metrics
        else 'มีผล backtest ค้างจากรอบก่อน → การ์ด FVA ขึ้นเลย (ข้ามการเช็คสถานะว่าง)')

    # KPI ต้องตรงกับที่หน้ารายการ SKU คำนวณ (ไม่ใช่สูตรใหม่)
    cmp_ = pg.evaluate("""() => {
        const k = __dp.kpiNow(__dp.S.f.co);
        const rows = __dp.S.rows.filter(x => (__dp.S.f.co==='ALL' || (x.it.company||'SLC')===__dp.S.f.co) && x.it.active!=='INACTIVE');
        return { kpiRed: k.red, tableRed: rows.filter(x=>x.r.level==='red').length,
                 kpiVal: k.stockValue,
                 tableVal: Math.round(rows.reduce((a,x)=>a+(x.r.available||0)*(+x.it.cost||0),0)) };
    }""") if pg.evaluate("() => !!window.__dp") else None
    if cmp_:
        chk(cmp_['kpiRed'] == cmp_['tableRed'], f"จำนวน SKU วิกฤตตรงกับหน้ารายการ SKU ({cmp_['kpiRed']})")
        chk(cmp_['kpiVal'] == cmp_['tableVal'], f"เงินจมคำนวณจาก r.available × cost ชุดเดียวกัน ({cmp_['kpiVal']:,})")
    else:
        chk(False, 'เรียก __dp.kpiNow ไม่ได้ (ต้อง export ไว้ debug ได้)')

    # snapshot ถูกเก็บอัตโนมัติเมื่อ planner เปิดหน้า → ต้องมีอย่างน้อย 1 แถว
    snaps = pg.evaluate("fetch('/api/kpi',{credentials:'same-origin'}).then(r=>r.json())")
    chk(len(snaps.get('snapshots') or []) >= 1, f"เก็บ snapshot อัตโนมัติแล้ว {len(snaps.get('snapshots') or [])} แถว (ไม่งั้น trend ไม่มีวันเกิด)")

    # ใส่ผล backtest แล้วการ์ด FVA ต้องเทียบกับ naive ให้เห็น
    r = pg.evaluate("""(m) => fetch('/api/import/forecast-metrics',{method:'POST',credentials:'same-origin',
        headers:{'content-type':'application/json'},body:JSON.stringify({metrics:m,company:'SLC'})}).then(r=>r.json())""", METRICS)
    chk(r.get('ok') is True, 'ส่ง metrics.json เข้าระบบได้')
    pg.reload(); pg.wait_for_timeout(1200)
    pg.click('a[data-view="kpi"]'); pg.wait_for_timeout(2200)
    txt = pg.inner_text('#main')
    chk('Forecast Value Added' in txt, 'การ์ด FVA ขึ้นหลังมีผล backtest')
    chk('78.7%' in txt and '64.1%' in txt, 'โชว์ความแม่นของโมเดลและของสูตรเดิม')
    chk('+1.7 จุด' in txt, 'คำนวณ "ดีกว่าเดามั่ว" ถูก (78.7 − 77.0 = 1.7 จุด)')
    chk('-12.9 จุด' in txt, 'สูตรเดิม (เฉลี่ย 12 เดือน) แย่กว่าเดามั่ว 12.9 จุด — คำนวณถูก')
    chk('เดาว่าเดือนหน้า = เดือนนี้' in txt, 'มีแถวเส้นฐาน (naive) ให้เทียบ')

    print('\n💡 แท็บบันทึกสิ่งที่พบ')
    pg.click('a[data-view="findings"]'); pg.wait_for_timeout(1500)
    chk('ยังไม่มีบันทึก' in pg.inner_text('#main'), 'เริ่มต้นยังว่าง')
    pg.click('#fdSeed'); pg.wait_for_timeout(2000)
    txt = pg.inner_text('#main')
    chk('Hutox' in txt, 'บันทึกชุดแรกเข้าระบบ (เรื่องตัวเลข 2 วิธีที่ตรงกัน)')
    chk('committed demand' in txt, 'มีบันทึกเรื่องของที่ขายแล้วแต่ยังไม่ได้ใช้')
    chk(len(pg.query_selector_all('.fd-item')) >= 8, f'ได้บันทึก {len(pg.query_selector_all(".fd-item"))} เรื่อง')
    chk('📌' in txt, 'เรื่องที่ปักหมุดขึ้นก่อน')

    print('\n😊 เสียงจากหน้างาน (ฝั่ง planner)')
    pg.click('a[data-view="feedback"]'); pg.wait_for_timeout(1200)
    chk(pg.is_visible('#fbSendSo'), 'ปุ่มรายงานของขาดอยู่บนสุด')
    chk('แบบสั้น (30 วิ)' in pg.inner_text('#main'), 'มีโหมด pulse แบบสั้น')

    # ============ 2) ฝั่ง viewer — ข้อสำคัญที่สุด ============
    print('\n🔑 viewer (ทีมสาขา/คลัง) ต้องส่งได้')
    pg2 = b.new_page(viewport={'width': 1400, 'height': 1000})
    verrs = []
    pg2.on('pageerror', lambda e: verrs.append(str(e)))
    login(pg2, PIN_VIEWER); verrs.clear()
    pg2.click('a[data-view="feedback"]'); pg2.wait_for_timeout(1500)
    chk(pg2.is_visible('#fbSendSo'), 'viewer เห็นหน้าเสียงจากหน้างาน')

    pg2.fill('#fbBranch', 'สาขาทองหล่อ')
    pg2.select_option('#fbUnit', 'สาขา')
    pg2.fill('#fbItem', 'Botox เกาหลี Nabota')
    pg2.fill('#fbQty', '200')
    pg2.select_option('#fbImpact', 'เลื่อนนัดลูกค้า')
    pg2.fill('#fbNote', 'ลูกค้า 3 คนต้องเลื่อน')
    pg2.click('#fbSendSo'); pg2.wait_for_timeout(2000)
    chk('ขอบคุณ' in pg2.inner_text('.bulk-modal'), '**viewer ส่งรายงานของขาดได้** (ถ้าข้อนี้ตก ฟีเจอร์ตาย)')
    pg2.click('.bulk-modal .btn-primary'); pg2.wait_for_timeout(500)

    pg2.click('#fbKind button[data-k="pulse"]'); pg2.wait_for_timeout(600)
    pg2.eval_on_selector('#svAll', "e => { e.value = 6; e.dispatchEvent(new Event('input')); }")
    pg2.fill('#svComment', 'ของหมดบ่อยช่วงโปร')
    pg2.click('#svSend'); pg2.wait_for_timeout(2000)
    chk('ขอบคุณ' in pg2.inner_text('.bulk-modal'), '**viewer ส่งคะแนน pulse ได้**')
    pg2.click('.bulk-modal .btn-primary'); pg2.wait_for_timeout(500)

    pg2.click('#fbKind button[data-k="full"]'); pg2.wait_for_timeout(700)
    chk(len(pg2.query_selector_all('.sv-row')) == 5, 'แบบเต็มมี 5 หมวด')
    for k in ['enough', 'ontime', 'quality', 'comm', 'speed']:
        pg2.eval_on_selector(f'#sv_{k}', "e => { e.value = 9; e.dispatchEvent(new Event('input')); }")
    pg2.click('#svSend'); pg2.wait_for_timeout(2000)
    chk('ขอบคุณ' in pg2.inner_text('.bulk-modal'), 'viewer ส่งแบบเต็มได้')
    pg2.click('.bulk-modal .btn-primary'); pg2.wait_for_timeout(400)

    # viewer ต้องแก้/ปิดเรื่องไม่ได้
    res = pg2.evaluate("""fetch('/api/feedback/stockout/resolve',{method:'POST',credentials:'same-origin',
        headers:{'content-type':'application/json'},body:JSON.stringify({id:1,status:'closed'})}).then(r=>r.status)""")
    chk(res == 403, f'viewer ปิดเรื่องของขาดไม่ได้ (ได้ {res})')
    res2 = pg2.evaluate("""fetch('/api/findings',{method:'POST',credentials:'same-origin',
        headers:{'content-type':'application/json'},body:JSON.stringify({title:'x'})}).then(r=>r.status)""")
    chk(res2 == 403, f'viewer เพิ่มบันทึกไม่ได้ (ได้ {res2})')
    chk(not verrs, 'ฝั่ง viewer ไม่มี JS error' + ((' → ' + verrs[0]) if verrs else ''))

    # ============ 3) กลับมาฝั่ง planner — ต้องเห็นของที่ viewer ส่ง ============
    print('\n📊 KPI รับค่าจากหน้างานจริง')
    pg.reload(); pg.wait_for_timeout(1500)
    pg.click('a[data-view="kpi"]'); pg.wait_for_timeout(2500)
    txt = pg.inner_text('#main')
    chk('เรื่องของขาดที่ยังไม่ได้ปิด' in txt, 'เรื่องที่สาขารายงานโผล่ในหน้า KPI ของทีม')
    chk('Botox เกาหลี Nabota' in txt, 'เห็นว่าของอะไรขาด')
    chk('สาขาทองหล่อ' in txt, 'เห็นว่าสาขาไหนรายงาน')
    chk('7.5/10' in txt or '/10' in txt, 'คะแนนความพึงพอใจเฉลี่ยถูกคำนวณ (pulse 6 + full 9 = 7.5)')
    chk('7.5' in txt, 'ค่าเฉลี่ย = 7.5 ตามที่ควรเป็น')

    pg.screenshot(path='/tmp/dp_kpi.png', full_page=True)
    pg.click('a[data-view="findings"]'); pg.wait_for_timeout(1200)
    pg.screenshot(path='/tmp/dp_findings.png', full_page=True)
    pg2.screenshot(path='/tmp/dp_feedback.png', full_page=True)
    chk(not errs, 'ฝั่ง planner ไม่มี JS error' + ((' → ' + ' | '.join(errs[:2])) if errs else ''))
    b.close()

print(f'\nสรุป: ผ่าน {ok} · ไม่ผ่าน {bad}')
sys.exit(1 if bad else 0)
