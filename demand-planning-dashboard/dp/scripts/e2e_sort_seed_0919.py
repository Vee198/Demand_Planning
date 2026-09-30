# -*- coding: utf-8 -*-
"""
E2E รอบเย็น 19 ก.ย. 2569 — กดเรียงได้ทุกตาราง · ใส่ไลฟ์ LUMIÉ ให้เอง · ผล backtest สำรอง · วิธีอ่านกราฟหางยาว

รันคู่กับ:  npx wrangler dev --local --port 8807
   python scripts/e2e_sort_seed_0919.py [port]

⚠️ ต้องล้าง 3 อย่างก่อนรัน ไม่งั้นเทสต์จะ "ผ่านเพราะของเก่า" ไม่ใช่เพราะโค้ดทำงาน
   (เคยพลาดมาแล้ว: เทสต์ผล backtest ผ่านเพราะ D1 มี fcMetrics ค้างอยู่ ทั้งที่ตัวสำรองไม่เคยถูกเรียกเลย)
   npx wrangler d1 execute demand-planning --local --command "DELETE FROM settings WHERE key IN ('fcMetrics','fcMetricsTs','promoSeeded'); DELETE FROM promo_skus; DELETE FROM promo_items; DELETE FROM promo_campaigns"
"""
import re, sys, json, pathlib
from playwright.sync_api import sync_playwright

PORT = sys.argv[1] if len(sys.argv) > 1 else '8807'
BASE = f'http://127.0.0.1:{PORT}'
ROOT = pathlib.Path(__file__).resolve().parent.parent
PINS = (ROOT / 'src' / 'pins.js').read_text(encoding='utf-8')
PIN_PLANNER = re.search(r"pin:\s*'(\d+)'[^}]*role:\s*'planner'", PINS).group(1)

ok = bad = 0
def chk(c, m):
    global ok, bad
    if c: ok += 1; print('  ✓', m)
    else: bad += 1; print('  ✗', m)

with sync_playwright() as pw:
    b = pw.chromium.launch()
    pg = b.new_page(viewport={'width': 1560, 'height': 1000})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('#pinPad button')
    for d in PIN_PLANNER: pg.click(f'#pinPad button[data-k="{d}"]')
    pg.wait_for_selector('#app:not(.hidden)', timeout=20000)
    pg.wait_for_timeout(1200); errs.clear()

    print('\n— ① ผล backtest สำรอง ต้องขึ้นแม้ฐานข้อมูลไม่มีผลเก็บไว้ —')
    # ⚠️ ห้ามพึ่งว่า "ฐานข้อมูลว่างอยู่แล้ว" — เทสต์ตัวอื่น (e2e_stats_clearance) นำเข้า fcMetrics ไว้
    # ถ้ารันตามหลังกัน เทสต์นี้จะผ่านเพราะของสด ไม่ใช่เพราะตัวสำรองทำงาน (เคยพลาดมาแล้วจริงๆ)
    # จึงดักคำตอบของ /api/kpi แล้ว "ตัด fcMetrics ทิ้ง" เพื่อบังคับให้เข้าเส้นทางตัวสำรองเสมอ
    def strip_metrics(route):
        try:
            resp = route.fetch()
            j = resp.json()
        except Exception:
            return route.continue_()
        j.pop('fcMetrics', None); j.pop('fcMetricsTs', None)
        route.fulfill(status=200, body=json.dumps(j), headers={'content-type': 'application/json'})
    pg.route('**/api/kpi**', strip_metrics)
    live = pg.evaluate("async()=>{const r=await fetch('/api/kpi?days=180');const j=await r.json();return !!(j.fcMetrics&&j.fcMetrics.by_origin)}")
    chk(live is False, 'บังคับให้ /api/kpi ไม่มีผล backtest แล้ว (เทสต์จึงวัดตัวสำรองจริงๆ ไม่ใช่ของสด)')
    ct = pg.evaluate("async()=>{const r=await fetch('/data/metrics.json');return r.headers.get('content-type')}")
    chk('json' in (ct or ''), f'ไฟล์สำรองถูกเสิร์ฟเป็น JSON จริง ({ct})')
    pg.goto(BASE + '/#/stats'); pg.wait_for_timeout(3000)
    t = pg.inner_text('#stBody')
    chk('ยังไม่มีผล backtest' not in t, 'ไม่ขึ้นข้อความ "ยังไม่มีผล backtest" แล้ว')
    chk(pg.locator('#stBt').count() > 0, 'กราฟ backtest ถูกวาด')
    chk('ฝังมากับตัวเว็บ' in t, 'ติดป้ายบอกว่าเป็นผลที่ฝังมากับเว็บ ไม่ได้ทำเนียนว่าเป็นของสด')
    # ตัวสำรองต้องไม่ผูกกับ /api/kpi — จำลองว่า endpoint นั้นล้ม แล้วกราฟต้องยังขึ้น
    # ⚠️ ต้องโหลดหน้าใหม่ที่ "ไม่ใช่" หน้า stats ก่อน ไม่งั้น renderStats จะวิ่งตอน reload
    # แล้ว KP.data ถูก cache ไว้ตั้งแต่ก่อนดัก request — เทสต์จะวัดอะไรไม่ได้เลย
    pg.unroute('**/api/kpi**')
    pg.goto(BASE + '/#/dashboard'); pg.reload(); pg.wait_for_selector('#app:not(.hidden)', timeout=20000); pg.wait_for_timeout(1000)
    pg.route('**/api/kpi**', lambda r: r.fulfill(status=500, body='{"error":"จำลองว่าเซิร์ฟเวอร์ล่ม"}',
                                                 headers={'content-type': 'application/json'}))
    pg.goto(BASE + '/#/stats'); pg.wait_for_timeout(3000)
    t2 = pg.inner_text('#stBody')
    chk(pg.locator('#stBt').count() > 0, '**สำคัญ**: /api/kpi ล่ม กราฟ backtest ก็ยังขึ้นจากตัวสำรอง')
    chk('ดึงข้อมูลฝั่งเซิร์ฟเวอร์ไม่สำเร็จ' in t2, 'บอกผู้ใช้ตรงๆ ว่าดึงข้อมูลเซิร์ฟเวอร์ไม่สำเร็จ ไม่เงียบหาย')
    pg.unroute('**/api/kpi**')

    print('\n— ② วิธีอ่านกราฟหางยาว —')
    pg.goto(BASE + '/#/stats'); pg.wait_for_timeout(2600)
    mini = pg.inner_text('#stParetoMini')
    chk('วิธีอ่านทีละขั้น' in mini, 'มีคำอธิบายติดอยู่ใต้กราฟโดยตรง (ไม่ใช่รวมไว้ท้ายบล็อกอย่างเดียว)')
    chk('SKU 10% แรก' in mini and 'ครึ่งหนึ่ง' in mini, 'อ่านค่าให้เลยที่ 10% / 20% / 50%')
    nums = re.findall(r'(\d+)%', mini)
    chk(len(nums) >= 4, f'มีตัวเลขจริงจากข้อมูลของบริษัทนี้ ({len(nums)} ค่า)')
    chk('กดที่แท่งได้' in pg.inner_text('#stBody'), 'กราฟขวาบอกว่ากดแท่งได้')

    print('\n— ③ กดเรียงได้: ตาราง SKU —')
    pg.goto(BASE + '/#/skus'); pg.wait_for_timeout(1800)
    ind = pg.locator('#tblWrap thead th.sortable .sort-ind').count()
    chk(ind >= 10, f'ทุกหัวคอลัมน์มีลูกศรบอกว่ากดเรียงได้ ({ind} คอลัมน์)')
    chk(pg.locator('#tblWrap thead th.selcol.sortable').count() == 0, 'ช่องติ๊กไม่ถูกทำเป็นปุ่มเรียง (เคยกดแล้วเรียงด้วยคีย์ว่าง)')
    def codes():
        return pg.eval_on_selector_all('#tblWrap tbody tr td.c-code b', 'e=>e.map(x=>x.textContent)')
    # เทียบด้วย "ค่าในคอลัมน์" ไม่ใช่ลำดับรหัส — ของที่ค่าเท่ากันไม่จำเป็นต้องสลับที่กัน (stable sort)
    def avgs():
        return pg.eval_on_selector_all('#tblWrap tbody tr td.c-avg',
            "e=>e.map(x=>parseFloat(x.textContent.replace(/[^0-9.]/g,''))||0)")
    pg.click('#tblWrap thead th.c-avg'); pg.wait_for_timeout(600)
    up = avgs()
    pg.click('#tblWrap thead th.c-avg'); pg.wait_for_timeout(600)
    down = avgs()
    chk(up == sorted(up) and down == sorted(down, reverse=True),
        f'กดเรียงน้อย→มาก แล้วกดซ้ำกลับเป็นมาก→น้อย (ขึ้น {up[:3]} · ลง {down[:3]})')
    chk(pg.locator('#tblWrap thead th.c-avg.sorted').count() == 1, 'คอลัมน์ที่เรียงอยู่ถูกไฮไลต์')

    print('\n— ④ กดเรียงได้: หน้าเสนอซื้อ (AI) —')
    pg.goto(BASE + '/#/propose'); pg.wait_for_timeout(1800)
    pg.select_option('#prConf', 'all'); pg.wait_for_timeout(800)
    n = pg.locator('tr[data-prkey]').count()
    chk(n > 1, f'มีรายการให้เรียง {n} แถว')
    chk(pg.locator('#prBody thead th.sortable').count() >= 8, 'หัวตารางกดเรียงได้ทุกคอลัมน์')
    def vals():
        return pg.eval_on_selector_all('tr[data-prkey] td:last-child', 'e=>e.length') and \
               pg.eval_on_selector_all('tr[data-prkey]', 'rs=>rs.map(r=>r.dataset.prkey)')
    pg.click('#prBody thead th[data-k="value"]'); pg.wait_for_timeout(700)
    a1 = vals()
    chk(pg.locator('#prBody thead th[data-k="value"].sorted').count() == 1, 'กดคอลัมน์ "มูลค่า" แล้วไฮไลต์ถูกคอลัมน์')
    money = pg.eval_on_selector_all('tr[data-prkey]',
        "rs=>rs.map(r=>{const t=r.querySelector('td:nth-last-child(2)').textContent.replace(/[^0-9.]/g,'');return parseFloat(t)||0})")
    chk(money == sorted(money, reverse=True), f'เรียงมูลค่าจากมากไปน้อยถูกต้อง ({money[:4]})')
    pg.click('#prBody thead th[data-k="value"]'); pg.wait_for_timeout(700)
    a2 = vals()
    chk(a1 == list(reversed(a2)), 'กดซ้ำแล้วกลับด้าน')
    chk(pg.locator('#prSortReset').count() > 0, 'มีปุ่มกลับไปเรียงแบบแนะนำ')
    pg.click('#prSortReset'); pg.wait_for_timeout(700)
    chk(pg.locator('#prBody thead th[data-k="urgent"].sorted').count() == 1, 'กดแล้วกลับไปเรียงตามความเร่งด่วน')

    print('\n— ⑤ กดเรียงได้: หน้าระบายของใกล้หมดอายุ —')
    pg.goto(BASE + '/#/clearance'); pg.wait_for_timeout(2000)
    chk(pg.locator('#clBody thead th.sortable').count() >= 6, 'หัวตารางระบายของกดเรียงได้')
    def risk():
        return pg.eval_on_selector_all('#clBody tbody tr td:nth-last-child(2)',
            "e=>e.map(x=>parseFloat(x.textContent.replace(/[^0-9.]/g,''))||0)")
    r1 = risk()
    chk(len(r1) > 1, f'มีรายการให้เรียง {len(r1)} แถว')
    chk(r1 == sorted(r1, reverse=True), 'ค่าเริ่มต้นเรียงตามมูลค่าเสี่ยงมากไปน้อย')
    pg.click('#clBody thead th[data-k="value"]'); pg.wait_for_timeout(800)
    r2 = risk()
    chk(r2 == sorted(r2), 'กดคอลัมน์มูลค่าเสี่ยงแล้วกลับด้านเป็นน้อยไปมาก')
    pg.click('#clBody thead th[data-k="qty"]'); pg.wait_for_timeout(800)
    q = pg.eval_on_selector_all('#clBody tbody tr td:nth-child(3)',
        "e=>e.map(x=>parseFloat(x.textContent.replace(/[^0-9.]/g,''))||0)")
    chk(q == sorted(q, reverse=True), 'เรียงตามจำนวนของที่มีได้')

    print('\n— ⑥ ใส่ไลฟ์ LUMIÉ ให้เอง —')
    pg.goto(BASE + '/#/promo'); pg.wait_for_timeout(3200)
    t = pg.inner_text('#pmBody') if pg.locator('#pmBody').count() else pg.inner_text('#main')
    chk('LUMIÉ LIVE FESTIVAL' in t, 'แคมเปญไลฟ์ LUMIÉ ถูกสร้างให้เองโดยไม่ต้องกดปุ่ม')
    seeded = pg.evaluate("async()=>{const r=await fetch('/api/promo');const j=await r.json();"
                         "return {camps:(j.campaigns||[]).length, items:(j.items||[]).length}}")
    chk(seeded['camps'] == 1, f"มีแคมเปญ 1 อัน (ได้ {seeded['camps']})")
    chk(seeded['items'] == 11, f"มีรายการครบ 11 ตัวตามใบสรุปยอดขาย (ได้ {seeded['items']})")
    sold = pg.evaluate("async()=>{const r=await fetch('/api/promo');const j=await r.json();"
                       "return (j.items||[]).reduce((a,x)=>a+(+x.coupons_sold||0),0)}")
    chk(sold == 1416, f'คูปองที่ขายได้รวม 1,416 ใบ ตรงกับใบสรุป (ได้ {sold})')
    # กันซ้ำ: เปิดหน้าใหม่อีกกี่รอบก็ต้องไม่ได้แคมเปญเพิ่ม
    for _ in range(2):
        pg.goto(BASE + '/#/dashboard'); pg.wait_for_timeout(400)
        pg.goto(BASE + '/#/promo'); pg.wait_for_timeout(1800)
    again = pg.evaluate("async()=>{const r=await fetch('/api/promo');const j=await r.json();return (j.campaigns||[]).length}")
    chk(again == 1, f'เปิดหน้าซ้ำแล้วไม่สร้างซ้ำ (ยังมี {again} แคมเปญ)')
    r = pg.evaluate("async()=>{const x=await fetch('/api/promo/seed',{method:'POST',headers:{'content-type':'application/json'},"
                    "body:JSON.stringify({name:'ซ้ำ',items:[{item_name:'x',price:1,coupons_ready:1,coupons_sold:1}]})});return await x.json()}")
    chk(r.get('created') is False, 'ยิง /api/promo/seed ซ้ำโดยตรงก็ไม่สร้างให้ (กันซ้ำฝั่งเซิร์ฟเวอร์)')

    print('\n— ไม่มี JS error —')
    for h in ['dashboard', 'skus', 'propose', 'promo', 'kpi', 'stats', 'clearance', 'feedback', 'expiry', 'vendors', 'guide']:
        pg.goto(f'{BASE}/#/{h}'); pg.wait_for_timeout(800)
    real = [e for e in errs if 'ResizeObserver' not in e]
    chk(not real, f'ไม่มี JS error ({len(real)})' + ('' if not real else ' → ' + real[0][:200]))
    b.close()

print(f'\n{"="*52}\nผ่าน {ok} · ไม่ผ่าน {bad}')
sys.exit(1 if bad else 0)
