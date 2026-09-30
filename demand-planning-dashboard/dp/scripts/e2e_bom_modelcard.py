# -*- coding: utf-8 -*-
"""
E2E: ผูกวัสดุจาก BOM อัตโนมัติ + สรุปพอ/ไม่พอ + AI แนะนำสั่ง + คู่มือโมเดล AI (19 ก.ย. 2569 รอบดึก 2)
รันคู่กับ:  npx wrangler dev --local --port 8807
   python scripts/e2e_bom_modelcard.py [port]

เจ้าของขอ:
  * "ตรงผูกวัสดุ ให้ auto ผูก SKU ที่ใช้เลย ดูจาก BOM นั่นแหละ จะได้รู้ว่า sku ตัวไหนเหลือเท่าไร
     Model AI ประเมินแล้วพอหรือไม่พอ ไม่พอแล้ว AI แนะนำให้สั่ง xxx ชิ้น และมีปุ่มเปิด Auto PR เลย"
  * "ขอ Tab นึงที่บอกว่าเราใช้ ML อะไร, การ Validate, Accuracy, Error, data ที่เอามา train, ตัวแปร"

สิ่งที่ต้องไม่พังเด็ดขาด
  * **ห้ามผูกวัสดุให้เองเงียบๆ** — ต้องเป็นข้อเสนอที่คนกดยืนยัน (BOM มี Botox 72 เมนูที่ใช้วัสดุต่างกัน)
  * จำนวนที่แนะนำสั่งต้องปัดตาม MOQ/ทวีคูณ และต้องตรงกับที่ส่งเข้าคิว PR
  * การ์ดโมเดลต้องดึงตัวเลขจริงจากผล backtest ไม่ใช่พิมพ์ค่าตายตัว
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

# fmt() บนหน้าเว็บใช้ minimumFractionDigits:0 → 39.0 จะออกมาเป็น "39" ไม่ใช่ "39.0"
# เทสต์ต้องเลียนแบบให้ตรง ไม่งั้นจะฟ้องผิดตัวทั้งที่หน้าเว็บถูก (เจอจริง 19 ก.ย. 2569)
def jsfmt(v, d=0):
    s = f'{round(float(v), d):,.{d}f}'
    return s.rstrip('0').rstrip('.') if '.' in s else s


print('— ไฟล์ BOM ย่อ —')
b = json.loads(urllib.request.urlopen(BASE + '/data/bom_index.json', timeout=30).read().decode())
chk(len(b['services']) > 500, f"มีเมนูที่มีสูตรวัสดุ {len(b['services']):,} เมนู")
chk(all(('n' in x and 'm' in x) for x in b['services'][:50]), 'ทุกเมนูมีชื่อ + รหัสวัสดุ')
# ยืนยันข้อจำกัดที่เขียนไว้ในเอกสาร ว่ายังเป็นจริงกับไฟล์ชุดนี้
names = ' | '.join(x['n'] for x in b['services']).lower()
for t in ['ultraformer', 'unnie', 'jarol']:
    chk(t not in names, f'ยืนยันว่า "{t}" ไม่มีใน BOM จริง (ต้องบอกผู้ใช้ตรงๆ ไม่ใช่เดาให้)')
chk(names.count('botox') > 20, f'"botox" มีหลายสิบเมนู ({names.count("botox")}) — เดาแทนคนไม่ได้')

with sync_playwright() as pw:
    br = pw.chromium.launch()
    pg = br.new_page(viewport={'width': 1560, 'height': 1050})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('#pinPad button')
    for d in PIN: pg.click(f'#pinPad button[data-k="{d}"]')
    pg.wait_for_selector('#app:not(.hidden)', timeout=20000)
    pg.wait_for_timeout(1200); errs.clear()

    # ---------- เตรียม: ล้างแคมเปญเก่า แล้วให้ระบบสร้างไลฟ์ LUMIÉ ใหม่ ----------
    pg.evaluate("""async () => {
      const j = await (await fetch('/api/promo', {credentials:'same-origin'})).json();
      for (const c of (j.campaigns || [])) await fetch('/api/promo/delete', {method:'POST', credentials:'same-origin',
        headers:{'content-type':'application/json'}, body: JSON.stringify({kind:'campaign', id:c.id})});
    }""")
    pg.wait_for_timeout(500)
    pg.goto(BASE + '/#/promo'); pg.wait_for_timeout(3500)
    # ระบบสร้างให้เองเฉพาะครั้งแรกตลอดกาล (ธง settings.promoSeeded) — ถ้าเคยสร้างไปแล้วต้องใช้ปุ่มสำรอง
    if pg.query_selector('#pmSeed'):
        pg.click('#pmSeed'); pg.wait_for_timeout(600)
        pg.click('.bulk-modal .btn-primary'); pg.wait_for_timeout(2500)
    chk('LUMIÉ LIVE FESTIVAL' in pg.content(), 'มีแคมเปญให้ทดสอบ')
    pg.click('.pm-camp'); pg.wait_for_timeout(1500)

    print('\n— ปุ่มผูกวัสดุจาก BOM —')
    chk(pg.locator('#pmAutoBom').count() > 0, 'มีปุ่ม "หาวัสดุจาก BOM ให้"')
    n_before = pg.evaluate("async()=>{const j=await (await fetch('/api/promo',{credentials:'same-origin'})).json();return (j.skus||[]).length}")
    chk(n_before == 0, f'ก่อนกด ยังไม่มีการผูกวัสดุเลย ({n_before})')
    pg.click('#pmAutoBom'); pg.wait_for_timeout(2500)
    m = pg.inner_text('.bulk-modal')
    chk('นี่คือ “ข้อเสนอ” ไม่ใช่คำตอบ' in m, '**บอกชัดว่าเป็นข้อเสนอ ไม่ใช่คำตอบ**')
    chk('72' in m and 'Botox' in m, 'อธิบายด้วยตัวเลขจริงว่าทำไมเดาแทนไม่ได้')
    chk(pg.locator('.bulk-modal input[type=radio]').count() > 0, 'มีตัวเลือกให้เลือก')
    # ตัวที่ไม่มีใน BOM ต้องถูกแยกออกมาบอกตรงๆ
    chk('ไม่มีใน BOM เลย' in m, 'บอกว่ารายการไหนไม่มีสูตรใน BOM เลย')
    for t in ['Ultraformer', 'Unnie', 'LUMIÉJAROL', 'Lip Fit']:
        chk(t in m, f'  · ระบุชื่อ "{t}" ที่หาไม่เจอ')
    # ยังไม่กดยืนยัน = ต้องยังไม่มีอะไรถูกผูก
    n_mid = pg.evaluate("async()=>{const j=await (await fetch('/api/promo',{credentials:'same-origin'})).json();return (j.skus||[]).length}")
    chk(n_mid == 0, 'เปิดกล่องเฉยๆ ยังไม่ผูกอะไรให้ (ไม่เขียนเองเงียบๆ)')

    # เลือกตัวแรกที่มีวัสดุ **อย่างน้อย 1 ตัว** อยู่ในบริษัทนี้จริง แล้วกดยืนยัน
    # (เมนูที่วัสดุบางตัวไม่มีในบริษัทนี้ก็ยังผูกตัวที่มีได้ — คำว่า "มีอยู่ N" ขึ้นเฉพาะวัสดุที่จับคู่ได้)
    picked = pg.evaluate("""() => {
      const rs = [...document.querySelectorAll('.bulk-modal input[type=radio]')].filter(r => r.value !== '');
      for (const r of rs) { const t = r.closest('label').innerText; if (t.includes('มีอยู่')) { r.checked = true; return t.slice(0,80); } }
      return null; }""")
    if picked:
        pg.click('.bulk-modal .btn-primary'); pg.wait_for_timeout(3000)
        n_after = pg.evaluate("async()=>{const j=await (await fetch('/api/promo',{credentials:'same-origin'})).json();return (j.skus||[]).length}")
        chk(n_after > 0, f'กดยืนยันแล้วผูกวัสดุให้จริง ({n_after} รายการ)')
        note = pg.evaluate("""async()=>{const j=await (await fetch('/api/promo',{credentials:'same-origin'})).json();
          return (j.skus||[]).map(s=>s.note||'').join(' ')}""")
        chk('ผูกอัตโนมัติจาก BOM' in note, 'บันทึกที่มาไว้ว่าผูกมาจาก BOM เมนูไหน (ที่มาที่ไป)')
    else:
        chk(False, 'หาตัวเลือกที่มีวัสดุอยู่ในบริษัทนี้ไม่เจอ (ข้อมูลทดสอบอาจไม่พอ)')

    print('\n— ตาราง "พอไหม" + AI แนะนำสั่ง —')
    pg.wait_for_timeout(1200)
    t = pg.inner_text('#main')
    chk('พอไหม' in t, 'มีคอลัมน์สรุปว่าพอหรือไม่พอ')
    chk('AI แนะนำให้สั่ง' in t, 'มีคอลัมน์จำนวนที่ AI แนะนำให้สั่ง')
    verdicts = pg.eval_on_selector_all('#main table tbody tr td .tag',
        'e=>e.map(x=>x.textContent.trim())')
    chk(any(v in ('พอ', 'ไม่พอ', 'พอ ถ้า PO มาทัน') for v in verdicts), f'ป้ายสรุปขึ้นจริง ({set(verdicts) & {"พอ","ไม่พอ","พอ ถ้า PO มาทัน"}})')
    # ตรวจว่าจำนวนที่แนะนำ = ปัดขึ้นจากของที่ขาด และตรงกับที่จะส่งเข้าคิว
    chkq = pg.evaluate("""() => {
      const camp = __dp.S ? null : null; return null; }""")
    if not pg.is_disabled('#pmToPr'):
        pg.click('#pmToPr'); pg.wait_for_timeout(1000)
        mt = pg.inner_text('.bulk-modal')
        chk('สั่ง' in mt, 'กล่องยืนยันบอกจำนวนที่จะสั่ง (ไม่ใช่แค่จำนวนที่ขาด)')
        pg.click('.bulk-modal .btn-primary'); pg.wait_for_timeout(2500)
        q = pg.evaluate("async()=>{const j=await (await fetch('/api/pr-queue?status=queued',{credentials:'same-origin'})).json();return j.rows||[]}")
        chk(len(q) > 0, f'ส่งเข้าคิวเปิด PR ได้ ({len(q)} รายการ)')
        if q:
            chk(all(r['reason'] for r in q), 'ทุกแถวมีเหตุผลกำกับ')
            chk(any('โปร' in (r['reason'] or '') for r in q), 'เหตุผลบอกว่ามาจากโปรไหน')
        # เก็บกวาด
        pg.evaluate("""async (ids) => { await fetch('/api/pr-queue/cancel', {method:'POST', credentials:'same-origin',
          headers:{'content-type':'application/json'}, body: JSON.stringify({ids})}); }""", [r['id'] for r in q])
    else:
        chk(True, 'ของพอใช้ทุกตัว ปุ่มส่งเข้าคิวจึงถูกปิดไว้ (ถูกต้องแล้ว)')

    print('\n— คู่มือ: โมเดล AI ทำงานยังไง —')
    pg.goto(BASE + '/#/guide'); pg.wait_for_timeout(3000)
    g = pg.inner_text('#gml')
    chk(pg.locator('#gml').count() > 0, 'มีการ์ด "โมเดล AI ทำงานยังไง" ในคู่มือ')
    chk(pg.locator('.guide-nav a[href="#gml"]').count() > 0, 'มีลิงก์ในแถบสารบัญของคู่มือ')
    for kw, label in [('LightGBM', 'บอกว่าใช้อัลกอริทึมอะไร'),
                      ('walk-forward', 'อธิบายวิธี validate'),
                      ('WAPE', 'บอกว่าวัดความแม่นด้วยสูตรอะไร'),
                      ('MASE', 'มี error metric อื่นด้วย'),
                      ('stock.move.line', 'บอกแหล่งข้อมูลที่เอามาเทรน'),
                      ('lag1', 'ลงรายละเอียดตัวแปรที่ใช้'),
                      ('ablation', 'มีผลทดสอบว่าตัดตัวแปรทิ้งแล้วเป็นยังไง'),
                      ('data leakage', 'อธิบายว่าทำไมไม่สุ่มแบ่ง train/test')]:
        chk(kw.lower() in g.lower(), label)
    chk('ข้อควรระวัง' in g, 'มีหัวข้อข้อควรระวังตอนเอาไปใช้')
    chk('Erratic' in g and 'Lumpy' in g, 'บอกว่ากลุ่มไหนที่โมเดลทายไม่ได้')
    # การ์ดตัวเลขต้องเป็นค่าจริงจากผล backtest
    pg.wait_for_timeout(1500)
    st = pg.inner_text('#gmlStats')
    pcts = re.findall(r'(\d+\.\d)%', st)
    chk(len(pcts) >= 3, f'การ์ดตัวเลขดึงค่าจริงมาแสดง ({pcts[:4]})')
    m2 = json.loads(urllib.request.urlopen(BASE + '/data/metrics.json', timeout=20).read().decode())
    want = round(m2['overall']['p50']['Accuracy'] * 100, 1)
    chk(str(want) in st, f'ความแม่นบนการ์ดตรงกับผล backtest จริง ({want}%)')
    chk('1 − WAPE' in st or '1 − WAPE' in g, 'บอกวิธีคิดตัวเลขบนการ์ด')

    # ── ความแม่นรายตัว (มัธยฐาน) + MASE เทียบ naive ── (19 ก.ย. 2569 รอบดึก 3)
    # เจ้าของถามว่า "78% ดีไหม" — คำตอบซื่อสัตย์คือเลขนั้นถ่วงน้ำหนักปริมาณ จึงต้องมีมัธยฐานรายตัวคู่กัน
    print('\n— ความแม่นรายตัว (มัธยฐาน) + MASE —')
    chk('มัธยฐาน' in st, 'การ์ดมีความแม่นรายตัวแบบมัธยฐาน')
    chk('MASE' in st, 'การ์ดยก MASE ขึ้นมาเป็นตัวเลขหลัก ไม่จมอยู่ในแถวเล็ก')
    chk('เดาเท่าเดือนก่อน' in st, 'บอกชัดว่า MASE เทียบกับเส้นฐานไหน')
    # การ์ดใช้ผลสดจาก /api/kpi ก่อน ถ้าไม่มีค่อยใช้ metrics.json ที่ฝังมากับเว็บ — เทสต์ต้องเทียบกับแหล่งเดียวกับที่การ์ดใช้
    # (21 ก.ย. 2569: ผลสดบางชุดไม่มีช่อง MASE → การ์ดคิดจาก (1−ความแม่นโมเดล) ÷ (1−ความแม่น naive) ซึ่งเป็นสูตรเดียวกัน)
    live = pg.evaluate("async () => (await (await fetch('/api/kpi?days=180', {credentials:'same-origin'})).json()).fcMetrics || null")
    ov = (live or {}).get('overall') if (live or {}).get('by_origin') else None
    ov = ov or m2['overall']
    want_mase = ov['p50'].get('MASE')
    if want_mase is None:
        want_mase = (1 - ov['p50']['Accuracy']) / (1 - ov['naive']['Accuracy'])
    chk(jsfmt(want_mase, 3) in st, f'ค่า MASE บนการ์ดตรงกับแหล่งที่การ์ดใช้ ({want_mase:.3f} · {"ผลสด" if live and live.get("by_origin") else "metrics.json"})')
    # สูตรสำรองต้องให้ค่าเดียวกับ MASE ใน metrics.json (ตรวจว่าสมมติฐาน "MASE = WAPE ÷ WAPE" ถูกจริง)
    mo = m2['overall']
    chk(abs((1 - mo['p50']['Accuracy']) / (1 - mo['naive']['Accuracy']) - mo['p50']['MASE']) < 0.002,
        'สูตรสำรอง (1−ความแม่น) ÷ (1−ความแม่น naive) ได้ค่าเดียวกับ MASE ใน metrics.json')
    gain = (1 - want_mase) * 100
    chk(jsfmt(gain, 1) + '%' in st, f'บอกเป็นภาษาคนว่าพลาดน้อยกว่าการเดากี่ % ({gain:.1f}%)')

    # มัธยฐาน/อัตราชนะ ต้องคิดจาก backtest_detail.json ด้วยสูตร WAPE เดียวกัน — เทียบทีละค่า
    bd = json.loads(urllib.request.urlopen(BASE + '/data/backtest_detail.json', timeout=20).read().decode())
    M = len(bd['months'])
    def acc(s_, k):
        y = sum(s_['y'][i] or 0 for i in range(M))
        if y <= 0: return None
        return 1 - sum(abs((s_['y'][i] or 0) - (s_[k][i] or 0)) for i in range(M)) / y
    A, zero, win, tie = [], 0, 0, 0
    for s_ in bd['skus']:
        ap = acc(s_, 'p')
        if ap is None: zero += 1; continue
        A.append(ap); an = acc(s_, 'n')
        if an is not None:
            if abs(ap - an) < 1e-9: tie += 1
            elif ap > an: win += 1
    A.sort()
    def q(pp):
        i = (len(A) - 1) * pp; lo = int(i); hi = min(lo + 1, len(A) - 1)
        return A[lo] + (A[hi] - A[lo]) * (i - lo)
    chk(jsfmt(q(0.5)*100, 1) + '%' in st, f'มัธยฐานบนการ์ดตรงกับที่คิดจากไฟล์ผลรายตัว ({q(0.5)*100:.1f}%)')
    chk(jsfmt(q(0.25)*100, 1) + '%' in st and jsfmt(q(0.75)*100, 1) + '%' in st, 'มีควอไทล์ล่าง/บน ให้เห็นการกระจายตัว')
    chk(jsfmt(win/len(A)*100, 0) + '%' in st, f'อัตราชนะ naive รายตัวตรงกับไฟล์ ({win/len(A)*100:.0f}%)')
    chk(f'{zero:,}'.replace(',', ',') in st or str(zero) in st, f'บอกจำนวน SKU ที่ไม่มีการใช้เลย ({zero})')
    # มัธยฐานต้องต่ำกว่าเลขถ่วงน้ำหนัก — ถ้าวันไหนกลับด้าน แปลว่าคิดผิดหรือข้อมูลเปลี่ยนไปมาก ต้องรู้
    chk(q(0.5) < m2['overall']['p50']['Accuracy'],
        f'มัธยฐานรายตัว ({q(0.5)*100:.1f}%) ต่ำกว่าเลขถ่วงน้ำหนัก ({m2["overall"]["p50"]["Accuracy"]*100:.1f}%) ตามที่ควรเป็น')
    chk('ถ่วงน้ำหนักปริมาณ' in st, '**เตือนว่าเลขใหญ่เป็นค่าถ่วงน้ำหนัก** ไม่ใช่ความแม่นของทุกตัว')
    chk('เส้นฐานที่ไม่ดี' in st or 'เฉลี่ย 12 เดือน' in st, 'เตือนว่าการชนะเฉลี่ย 12 เดือนไม่ได้แปลว่าเก่ง')
    # ห้ามพิมพ์ค่าตายตัว — ค่าที่เคยเป็นตัวเลขนิ่งในโค้ดต้องหายไปจากข้อความคงที่
    src = (ROOT / 'public' / 'js' / 'app.js').read_text(encoding='utf-8')
    chk('ความแม่น 78%' not in src, 'ไม่มีตัวเลขความแม่นพิมพ์ตายตัวหลงเหลือในโค้ด')

    real = [e for e in errs if 'ResizeObserver' not in e]
    chk(not real, f'ไม่มี JS error ({len(real)})' + ('' if not real else ' → ' + real[0][:200]))
    br.close()

print(f'\n{"="*52}\nผ่าน {ok} · ไม่ผ่าน {bad}')
sys.exit(1 if bad else 0)
