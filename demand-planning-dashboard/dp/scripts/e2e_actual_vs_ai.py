# -*- coding: utf-8 -*-
"""
E2E: ① "ของจริง vs ที่ทาย" รายเดือน + รายสินค้า (19 ก.ย. 2569 รอบดึก)
รันคู่กับ:  npx wrangler dev --local --port 8807
   python scripts/e2e_actual_vs_ai.py [port]

เจ้าของขอ: "มีที่บอก Actual vs AI ไหม เช่น Actual เดือน 7 คือ 70 ai ได้ 68 ค่าเฉลี่ยเดิม 60
ให้เห็นภาพเลย ทำเป็นแบบ by month และ by sku โดยให้พิมพ์เลือก sku ได้ด้วย"

สิ่งที่ต้องไม่พังเด็ดขาด
  * ความแม่น % ที่คิดสดในหน้านี้ ต้องตรงกับ metrics.json ทุกเดือน (ห้ามมี 2 สูตรบนจอเดียวกัน)
  * ต้องเตือนเรื่อง "ยอดรวมตรงแต่รายตัวผิด" เพราะความผิดพลาดหักล้างกันเองได้
  * พิมพ์รหัสแล้วเปลี่ยนสินค้าได้จริง
"""
import json, re, sys, pathlib, urllib.request
from playwright.sync_api import sync_playwright

PORT = sys.argv[1] if len(sys.argv) > 1 else '8807'
BASE = f'http://127.0.0.1:{PORT}'
ROOT = pathlib.Path(__file__).resolve().parent.parent
PIN = re.search(r"pin:\s*'(\d+)'[^}]*role:\s*'planner'",
                (ROOT / 'src' / 'pins.js').read_text(encoding='utf-8')).group(1)

ok = bad = 0
def chk(c, m):
    global ok, bad
    if c: ok += 1; print('  ✓', m)
    else: bad += 1; print('  ✗', m)

def num(t):
    t = re.sub(r'[^0-9.\-]', '', t or '')
    try: return float(t)
    except ValueError: return None

print('— ตรวจไฟล์ผลรายสินค้าก่อน —')
d = json.loads(urllib.request.urlopen(BASE + '/data/backtest_detail.json', timeout=20).read().decode())
chk(len(d['months']) >= 5, f"ไฟล์มี {len(d['months'])} เดือน")
chk(len(d['skus']) > 100, f"ไฟล์มี {len(d['skus']):,} สินค้า")
chk(all(k in d['skus'][0] for k in ('c', 'y', 'p', 'n', 'a')), 'มีครบ: รหัส · ของจริง · ที่ทาย · เดาเท่าเดือนก่อน · เฉลี่ย 12 เดือน')

m = json.loads(urllib.request.urlopen(BASE + '/data/metrics.json', timeout=20).read().decode())
# ความแม่นที่หน้าเว็บคิดสด ต้องตรงกับที่โมเดลรายงานไว้ใน metrics.json
worst = 0
for i, mo in enumerate(d['months']):
    sy = sum((s['y'][i] or 0) for s in d['skus'])
    err = sum(abs((s['y'][i] or 0) - (s['p'][i] or 0)) for s in d['skus'])
    mine = 1 - err / sy if sy else None
    ref = (m.get('by_origin', {}).get(mo) or {}).get('p50')
    if mine is not None and ref is not None:
        worst = max(worst, abs(mine - ref))
chk(worst < 0.002, f'ความแม่นที่คิดสดจากไฟล์ตรงกับ metrics.json ทุกเดือน (ต่างสูงสุด {worst*100:.3f} จุด)')

with sync_playwright() as pw:
    b = pw.chromium.launch()
    pg = b.new_page(viewport={'width': 1560, 'height': 1050})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('#pinPad button')
    for x in PIN: pg.click(f'#pinPad button[data-k="{x}"]')
    pg.wait_for_selector('#app:not(.hidden)', timeout=20000)
    pg.wait_for_timeout(1000); errs.clear()

    print('\n— แท็บของบล็อก ① —')
    pg.goto(BASE + '/#/stats'); pg.wait_for_timeout(3000)
    tabs = pg.eval_on_selector_all('#btTabs button', 'bs=>bs.map(x=>x.dataset.t)')
    chk(tabs == ['acc', 'month', 'sku'], f'มี 3 แท็บ: ความแม่น% / ของจริงvsที่ทาย / รายสินค้า ({tabs})')
    chk(pg.locator('#stBt').count() > 0, 'แท็บแรกยังเป็นกราฟความแม่นเหมือนเดิม (ไม่ทำของเดิมพัง)')
    chk('กดแท็บ' in pg.inner_text('#btBody'), 'บอกทางไปแท็บที่มีตัวเลขจริง')

    print('\n— รายเดือน: ของจริง vs ที่ทาย —')
    pg.click('#btTabs button[data-t="month"]'); pg.wait_for_timeout(2500)
    chk(pg.locator('#btMon').count() > 0, 'กราฟรายเดือนถูกวาด')
    body = pg.inner_text('#btBody')
    chk('ของจริงที่ใช้' in body and 'AI ทายไว้' in body, 'ตารางมีทั้งของจริงและที่ AI ทาย')
    chk('ถ้าใช้เฉลี่ย 12 เดือน' in body, 'เทียบกับสูตรเดิมให้เห็นด้วย')
    rows = pg.eval_on_selector_all('#btBody tbody tr', 'rs=>rs.map(r=>[...r.cells].map(c=>c.textContent))')
    chk(len(rows) == len(d['months']) + 1, f'มีครบทุกเดือน + แถวรวม ({len(rows)} แถว)')
    # เทียบเลขบนจอกับไฟล์ต้นทางตรงๆ — เดือนแรก
    y0 = sum((s['y'][0] or 0) for s in d['skus'])
    p0 = sum((s['p'][0] or 0) for s in d['skus'])
    chk(abs(num(rows[0][1]) - round(y0)) <= 2, f'ยอดของจริงเดือนแรกบนจอตรงกับไฟล์ ({rows[0][1].strip()} ≈ {y0:,.0f})')
    chk(abs(num(rows[0][2]) - round(p0)) <= 2, f'ยอดที่ AI ทายเดือนแรกตรงกับไฟล์ ({rows[0][2].strip()} ≈ {p0:,.0f})')
    accs = [num(r[6]) for r in rows[:-1]]
    ref = [round((m['by_origin'][mo]['p50']) * 100, 1) for mo in d['months']]
    chk(all(a is not None and abs(a - r) <= 0.2 for a, r in zip(accs, ref)),
        f'คอลัมน์ความแม่นตรงกับ metrics.json ({accs[:3]} vs {ref[:3]})')
    chk('ความผิดพลาดหักล้างกันเองได้' in body, '**เตือนเรื่องยอดรวมตรงแต่รายตัวผิด** (ไม่ปล่อยให้เข้าใจผิด)')
    chk('ซื้อของครบแต่ซื้อผิดตัว' in body, 'อธิบายว่าถ้ายอดรวมตรงแต่รายตัวไม่แม่นแปลว่าอะไร')

    print('\n— รายสินค้า: พิมพ์เลือกได้ —')
    pg.click('#btTabs button[data-t="sku"]'); pg.wait_for_timeout(2500)
    chk(pg.locator('#btSku').count() > 0, 'มีช่องพิมพ์ค้นหาสินค้า')
    chk(pg.locator('#btSkuList option').count() > 100, 'มีรายชื่อสินค้าให้เลือกครบ (พิมพ์แล้วขึ้นรายการ)')
    chk(pg.locator('#btSkuChart').count() > 0, 'กราฟรายสินค้าถูกวาด')
    first = pg.input_value('#btSku')
    chk(bool(first), f'เลือกตัวตั้งต้นให้เอง ({first})')
    t1 = pg.inner_text('#btBody')
    chk('ใช้จริงรวม 7 เดือน' in t1 and 'ความแม่นของ AI' in t1, 'มีการ์ดสรุปของสินค้าตัวนั้น')
    chk('เดาเท่าเดือนก่อน' in t1 and 'เฉลี่ย 3 เดือน' in t1, 'ตารางเทียบครบทุกวิธี')

    # ตัวเลขรายสินค้าบนจอ ต้องตรงกับไฟล์ต้นทาง
    ent = next(s for s in d['skus'] if s['c'] == first)
    srows = pg.eval_on_selector_all('#btBody tbody tr', 'rs=>rs.map(r=>[...r.cells].map(c=>c.textContent))')
    okrow = all(abs((num(srows[i][1]) or 0) - (ent['y'][i] or 0)) <= 1 for i in range(len(d['months'])))
    chk(okrow, 'ของจริงรายเดือนของสินค้านี้ตรงกับไฟล์ทุกเดือน')
    okp = all(abs((num(srows[i][2]) or 0) - (ent['p'][i] or 0)) <= 1 for i in range(len(d['months'])))
    chk(okp, 'ตัวเลขที่ AI ทายตรงกับไฟล์ทุกเดือน')

    # เปลี่ยนสินค้าด้วยการพิมพ์
    other = next(s['c'] for s in d['skus'] if s['c'] != first and sum(v or 0 for v in s['y']) > 0)
    pg.fill('#btSku', other); pg.press('#btSku', 'Enter'); pg.wait_for_timeout(1800)
    chk(pg.input_value('#btSku') == other, f'พิมพ์รหัสแล้วเปลี่ยนสินค้าได้ ({other})')
    t2 = pg.inner_text('#btBody')
    chk(t2 != t1, 'ตัวเลขเปลี่ยนตามสินค้าที่เลือกจริง')
    ent2 = next(s for s in d['skus'] if s['c'] == other)
    srows2 = pg.eval_on_selector_all('#btBody tbody tr', 'rs=>rs.map(r=>[...r.cells].map(c=>c.textContent))')
    chk(all(abs((num(srows2[i][1]) or 0) - (ent2['y'][i] or 0)) <= 1 for i in range(len(d['months']))),
        'ตัวเลขของสินค้าตัวใหม่ก็ตรงกับไฟล์')
    pg.fill('#btSku', 'ไม่มีรหัสนี้แน่นอน'); pg.press('#btSku', 'Enter'); pg.wait_for_timeout(900)
    chk(pg.locator('#btSkuChart').count() > 0, 'พิมพ์รหัสมั่วแล้วหน้าไม่พัง (ยังอยู่ที่ตัวเดิม)')

    print('\n— สลับแท็บไปมาแล้วไม่พัง —')
    for t in ['acc', 'month', 'sku', 'month', 'acc']:
        pg.click(f'#btTabs button[data-t="{t}"]'); pg.wait_for_timeout(1100)
    chk(pg.locator('#stBt').count() > 0, 'กลับมาแท็บความแม่นแล้วกราฟยังวาดได้')
    real = [e for e in errs if 'ResizeObserver' not in e]
    chk(not real, f'ไม่มี JS error ({len(real)})' + ('' if not real else ' → ' + real[0][:200]))
    b.close()

print(f'\n{"="*52}\nผ่าน {ok} · ไม่ผ่าน {bad}')
sys.exit(1 if bad else 0)
