# -*- coding: utf-8 -*-
"""
E2E หน้า "โปรพิเศษ / แคมเปญ" (committed demand) — 19 ก.ย. 2569
รันคู่กับ:  npx wrangler dev --local --port 8801
   python scripts/e2e_promo.py [port]

ตรวจ 3 เรื่องที่พังแล้วเจ็บที่สุด:
  1. ตัวเลข "ต้องใช้จากโปร" ต้องเท่ากับ (ขาย − ใช้แล้ว) × %redeem × วัสดุต่อคูปอง เป๊ะ ๆ
  2. รายการที่ยังไม่ผูกวัสดุ ต้องไม่ถูกนับเงียบ ๆ (ต้องมีคำเตือนบนจอ)
  3. ของที่ขาดส่งเข้าคิวเปิด PR ได้จริง และเหตุผลที่ส่งไปต้องบอกที่มา (กฎ "ทุกอย่างต้องมีที่มาที่ไป")
ของที่ตัดออกแล้ว (Insights / ต่างจากชีท / ✨ หารูป) ต้องไม่เหลือร่องรอยในหน้าเว็บ
"""
import re, sys, pathlib, json
from playwright.sync_api import sync_playwright

PORT = sys.argv[1] if len(sys.argv) > 1 else '8801'
BASE = f'http://127.0.0.1:{PORT}'
ROOT = pathlib.Path(__file__).resolve().parent.parent
# อ่าน PIN ของทีม planner จากซอร์สโดยตรง — ห้าม hardcode ไว้ในไฟล์เทสต์
PIN = re.search(r"pin:\s*'(\d+)'[^}]*role:\s*'planner'", (ROOT / 'src' / 'pins.js').read_text(encoding='utf-8')).group(1)

ok = bad = 0
def chk(cond, msg):
    global ok, bad
    if cond: ok += 1; print('  ✓', msg)
    else: bad += 1; print('  ✗', msg)

with sync_playwright() as pw:
    b = pw.chromium.launch()
    pg = b.new_page(viewport={'width': 1600, 'height': 1100})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)

    pg.goto(BASE); pg.wait_for_selector('#pinPad button')
    for d in PIN: pg.click(f'#pinPad button[data-k="{d}"]')
    pg.wait_for_timeout(2500)
    errs.clear()          # 401 ของ /api/me ก่อน login เป็นเรื่องปกติ ไม่ใช่ error ของหน้า
    chk(pg.is_visible('#app'), 'เข้าระบบด้วย PIN ทีม planner ได้')

    # ---------- ของที่ตัดออกแล้วต้องหายจริง ----------
    chk(pg.query_selector('a[data-view="insights"]') is None, 'เมนู Insights ถูกตัดออกแล้ว')
    chk(pg.query_selector('a[data-view="promo"]') is not None, 'มีเมนู "โปรพิเศษ" ใหม่')
    pg.click('a[data-view="skus"]'); pg.wait_for_timeout(1200)
    chk(pg.query_selector('#fMis') is None, 'ตัวกรอง "ต่างจากชีท" ถูกตัดออกจากหน้ารายการ SKU')
    chk('ต่างจากชีท' not in pg.inner_text('#main'), 'ไม่มีคำว่า "ต่างจากชีท" เหลือในหน้ารายการ SKU')

    # ---------- ล้างสถานะเก่าก่อน เพื่อให้รันซ้ำได้ ----------
    # เทสต์นี้แก้ %redeem / ผูกวัสดุ / บันทึก coupons_used ระหว่างทาง
    # ถ้าไม่ล้างก่อน รอบถัดไปจะเริ่มจากสถานะที่ถูกแก้ไปแล้ว แล้วตกเป็นสิบข้อโดยไม่ใช่ความผิดของโค้ด
    # (เคยต้องไปสั่ง DELETE ในฐานข้อมูลด้วยมือทุกครั้ง — ย้ายมาทำให้เองตรงนี้ 19 ก.ย. 2569)
    pg.evaluate("""async () => {
      const j = await (await fetch('/api/promo', {credentials:'same-origin'})).json();
      for (const c of (j.campaigns || [])) {
        await fetch('/api/promo/delete', {method:'POST', credentials:'same-origin',
          headers:{'content-type':'application/json'}, body: JSON.stringify({kind:'campaign', id:c.id})});
      }
    }""")
    # คิวเปิด PR ที่ค้างจากรอบก่อนก็ต้องเคลียร์ ไม่งั้นตอนนับ "1 แถว" จะได้ 2, 3, 4… เพิ่มทุกรอบ
    pg.evaluate("""async () => {
      const j = await (await fetch('/api/pr-queue?status=queued', {credentials:'same-origin'})).json();
      const ids = (j.rows || []).map(r => r.id);
      if (ids.length) await fetch('/api/pr-queue/cancel', {method:'POST', credentials:'same-origin',
        headers:{'content-type':'application/json'}, body: JSON.stringify({ids})});
    }""")
    pg.wait_for_timeout(600)

    # ---------- สร้างแคมเปญจากปุ่มลัด ----------
    pg.click('a[data-view="promo"]'); pg.wait_for_timeout(1200)
    chk('ไม่ใช่การพยากรณ์' in pg.inner_text('#main'), 'หน้าโปรบอกชัดว่าไม่ใช่การพยากรณ์')
    # 19 ก.ย. 2569 (รอบเย็น): เจ้าของขอให้ "ใส่ให้เลย" ไม่ต้องกดปุ่มเอง
    # หน้านี้จึงสร้างไลฟ์ LUMIÉ ให้อัตโนมัติเมื่อยังไม่มีแคมเปญใดๆ (ดู /api/promo/seed)
    # ปุ่ม #pmSeed จะเหลือไว้เป็นทางสำรองเฉพาะตอนที่ระบบสร้างให้ไม่สำเร็จเท่านั้น
    if pg.query_selector('#pmSeed'):
        pg.click('#pmSeed'); pg.wait_for_timeout(500)
        pg.click('.bulk-modal .btn-primary')
    pg.wait_for_timeout(2500)
    chk('LUMIÉ LIVE FESTIVAL' in pg.content(), 'มีแคมเปญไลฟ์ LUMIÉ (ระบบสร้างให้เอง หรือกดปุ่มสำรอง)')
    pg.click('.pm-camp'); pg.wait_for_timeout(1200)
    chk('1,416' in pg.content(), 'คูปองที่ขายได้รวม = 1,416 ใบ ตรงกับสรุปของทีม')
    chk('ยังผูกวัสดุไม่ครบ 11 รายการ' in pg.content(), 'เตือนว่ายังผูกวัสดุไม่ครบ (ไม่นับเงียบ ๆ)')

    # ---------- ผูกวัสดุให้รายการ Botox เกาหลี (ขายได้ 249 ใบ) ----------
    rows = pg.query_selector_all('tbody tr')
    btn = None
    for r in rows:
        if 'Botox เกาหลี 10 Units' in (r.inner_text() or ''):
            btn = r.query_selector('.pm-item-sku'); break
    chk(btn is not None, 'เจอแถว "Botox เกาหลี 10 Units" ในตารางรายการโปร')
    btn.click(); pg.wait_for_timeout(600)
    pg.fill('#pmS-q', 'Botox'); pg.wait_for_timeout(400)
    pg.click('.pmS-pick'); pg.wait_for_timeout(200)
    chk(pg.input_value('#pmS-code') == 'LM-BTX-KR', 'เลือกสินค้าจากรายการของ Lumie ได้ (ไม่ต้องพิมพ์รหัสเอง)')
    pg.fill('#pmS-qty', '10')                       # 1 คูปอง = 10 Unit
    pg.click('.bulk-modal .btn-primary'); pg.wait_for_timeout(2000)

    txt = pg.inner_text('#main')
    chk('ยังผูกวัสดุไม่ครบ 10 รายการ' in txt, 'คำเตือนลดจาก 11 เหลือ 10 รายการ')
    # 249 ใบ × 70% × 10 Unit = 1,743
    chk('1,743' in txt, 'ต้องใช้จากโปร = 249 ใบ × 70% × 10 = 1,743 Unit (คำนวณถูก)')
    chk('9,000' in txt, 'โชว์คงเหลือจริงของ SKU นั้น (9,000)')
    chk('249 ใบ × 10' in txt, 'ตารางบอกที่มาว่ามาจากคูปองกี่ใบ × วัสดุต่อใบเท่าไร')
    chk('× 70% ที่คาดว่าจะมาใช้' in txt, 'บอกด้วยว่าคูณด้วยข้อสมมติ %redeem เท่าไร')
    chk('ค่าที่ทีมตั้งเอง ไม่ได้มาจากข้อมูล' in txt, 'ประกาศชัดว่า %redeem เป็นข้อสมมติ ไม่ใช่ของจริง')
    chk(pg.is_disabled('#pmToPr'), 'ของยังพอ → ปุ่มส่งเข้าคิว PR ถูกปิดไว้ (ไม่ให้สั่งของที่ไม่ต้องสั่ง)')

    # ---------- ทำให้ของขาดจริง: แก้ %redeem เป็น 100 แล้วใส่วัสดุต่อคูปองสูงขึ้น ----------
    pg.click('#pmEdit'); pg.wait_for_timeout(500)
    pg.fill('#pmC-pct', '100')
    pg.click('.bulk-modal .btn-primary'); pg.wait_for_timeout(2000)
    txt = pg.inner_text('#main')
    chk('2,490' in txt, 'แก้ %redeem เป็น 100% แล้วตัวเลขเปลี่ยนตาม (249 × 100% × 10 = 2,490)')

    # ผูก Ultraformer 150 shot: 375 ใบ × 150 shot = 56,250 > คงเหลือ 48,000 → ขาด
    rows = pg.query_selector_all('tbody tr')
    for r in rows:
        if 'Ultraformer III 150 Shot + Botox' in (r.inner_text() or ''):
            r.query_selector('.pm-item-sku').click(); break
    pg.wait_for_timeout(600)
    pg.fill('#pmS-q', 'Ultraformer'); pg.wait_for_timeout(400)
    pg.click('.pmS-pick'); pg.fill('#pmS-qty', '150')
    pg.click('.bulk-modal .btn-primary'); pg.wait_for_timeout(2000)
    txt = pg.inner_text('#main')
    # 21 ก.ย. 2569: ค่าเริ่มต้นเปลี่ยนเป็นโหมด "คาดการณ์ถึงวันจบโปร" (จบ 31 ธ.ค.) — Ultraformer ขายไป 375/500 = 75%
    # ยังไม่มีประวัติยอดขายหลังไลฟ์ → สมมติว่าขายหมด 500 ใบ × 100% × 150 = 75,000 (ต้องบอกบนจอว่าเป็นข้อสมมติ)
    chk('75,000' in txt, 'โหมดคาดการณ์ (ค่าเริ่มต้น): ขายไป 75% → สมมติขายหมด 500 × 150 = 75,000 Shot')
    chk('สมมติขายหมด' in txt, 'ที่มาบอกชัดว่า +125 ใบ เป็นข้อสมมติ ไม่ใช่ยอดจริง')
    # ข้อเช็คเดิมทั้งหมดข้างล่างเป็นสูตร "ขายแล้วจริง" → สลับโหมดก่อน
    pg.click('#pmScn button[data-scn="sold"]'); pg.wait_for_timeout(800)
    txt = pg.inner_text('#main')
    chk('56,250' in txt, 'Ultraformer: 375 ใบ × 150 shot = 56,250 Shot')
    chk('8,250' in txt, 'ขาด = 56,250 − 48,000 คงเหลือ = 8,250 Shot')
    chk(not pg.is_disabled('#pmToPr'), 'พอมีของขาด ปุ่มส่งเข้าคิว PR เปิดใช้ได้')

    # ---------- ส่งเข้าคิวเปิด PR ----------
    pg.click('#pmToPr'); pg.wait_for_timeout(700)
    mtxt = pg.inner_text('.bulk-modal')
    chk('Ultraformer III Cartridge' in mtxt, 'กล่องยืนยันโชว์สินค้าที่จะส่งเข้าคิว')
    pg.click('.bulk-modal .btn-primary'); pg.wait_for_timeout(2500)

    q = pg.evaluate("fetch('/api/pr-queue?status=queued',{credentials:'same-origin'}).then(r=>r.json())")
    mine = [r for r in q['rows'] if r['code'] == 'LM-ULT-150']
    chk(len(mine) == 1, 'รายการที่ขาดเข้าไปอยู่ในคิวเปิด PR จริง 1 แถว')
    if mine:
        r = mine[0]
        chk(r['company'] == 'Lumie' and r['qty'] == 8250, f"คิวเก็บบริษัท/จำนวนถูก (Lumie, {r['qty']})")
        chk('โปร “LUMIÉ LIVE FESTIVAL”' in (r['reason'] or ''), 'เหตุผลในคิวบอกว่ามาจากโปรไหน')
        chk('ขาด 8,250' in (r['reason'] or ''), 'เหตุผลมีที่มาที่ไปครบ (คูปอง → ต้องใช้ → มีอยู่ → ขาด)')

    # ---------- อัปเดต "ใช้ไปแล้ว" แล้วของที่ต้องเตรียมต้องลดลง ----------
    rows = pg.query_selector_all('tbody tr')
    for r in rows:
        if 'Ultraformer III 150 Shot + Botox' in (r.inner_text() or ''):
            r.query_selector('.pm-item-edit').click(); break
    pg.wait_for_timeout(600)
    pg.fill('#pmI-used', '75')          # redeem ไปแล้ว 75 ใบ → เหลือ 300 ใบ × 150 = 45,000 < 48,000 = ไม่ขาดแล้ว
    pg.click('.bulk-modal .btn-primary'); pg.wait_for_timeout(2000)
    txt = pg.inner_text('#main')
    chk('45,000' in txt, 'พอบันทึกว่า redeem ไปแล้ว 75 ใบ ของที่ต้องเตรียมลดเหลือ 45,000')

    pg.screenshot(path='/tmp/dp_promo.png', full_page=True)
    chk(not errs, 'ไม่มี JS error' + ((' → ' + ' | '.join(errs[:3])) if errs else ''))
    b.close()

print(f'\nสรุป: ผ่าน {ok} · ไม่ผ่าน {bad}')
sys.exit(1 if bad else 0)
