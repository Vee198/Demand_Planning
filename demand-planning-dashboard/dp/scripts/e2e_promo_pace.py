# -*- coding: utf-8 -*-
"""
E2E: หน้าโปรพิเศษ — กดชื่อสินค้าไปหน้า SKU + คาดยอดขายคูปองถึงวันจบโปร (กัน Over demand) · 21 ก.ย. 2569
รันคู่กับ:  npx wrangler dev --local --port 8807
   python scripts/seed_propose_fixtures.py      (ต้องมีสินค้า Lumie สมมติ LM-*)
   python scripts/e2e_promo_pace.py 8807

เจ้าของขอ:
  "อยากดู SLC Amino Complex Serum ก็ link ไปหน้ารายการ SKU ได้เลย ดู ROP จุดสั่งซื้อ เส้น trend"
  "โปรนี้สิ้นสุด 31/12/2026 แต่บางตัวขายดีจนจะหมดแล้ว เสี่ยง Over demand เอาตัวแปรนี้เข้าไปคำนวณด้วย"
สิ่งที่ต้องไม่พัง
  * ความเร็วขายต้องมาจาก "หลังไลฟ์" เท่านั้น (ยอดวันไลฟ์ → ยอดล่าสุด) ห้ามเอาความเร็ว 4 ชม. ของไลฟ์มาคูณ
  * ทุกคูปองที่ "คาด/สมมติ" ต้องมีป้ายบอกบนจอ ไม่ปนกับยอดจริงเงียบๆ
  * เปลี่ยนโหมดแล้วตัวเลขเปลี่ยนตามสูตร · เหตุผลที่ส่งเข้าคิว PR บอกโหมดที่ใช้
"""
import re, sys, pathlib, datetime
from playwright.sync_api import sync_playwright

PORT = sys.argv[1] if len(sys.argv) > 1 else '8807'
BASE = f'http://127.0.0.1:{PORT}'
ROOT = pathlib.Path(__file__).resolve().parent.parent
PIN = re.search(r"pin:\s*'(\d+)'[^}]*role:\s*'planner'", (ROOT / 'src' / 'pins.js').read_text(encoding='utf-8')).group(1)
ok = bad = 0
def chk(c, m):
    global ok, bad
    if c: ok += 1; print('  ✓', m)
    else: bad += 1; print('  ✗', m)
J = lambda pg, path: pg.evaluate(f"fetch('{path}',{{credentials:'same-origin'}}).then(r=>r.json())")
def post(pg, path, body):
    return pg.evaluate("""async ([p, b]) => (await fetch(p, {method:'POST', credentials:'same-origin',
        headers:{'content-type':'application/json'}, body: JSON.stringify(b)})).json()""", [path, body])

with sync_playwright() as pw:
    br = pw.chromium.launch()
    pg = br.new_page(viewport={'width': 1600, 'height': 1100})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('#pinPad button')
    for d in PIN: pg.click(f'#pinPad button[data-k="{d}"]')
    pg.wait_for_selector('#app:not(.hidden)', timeout=20000); pg.wait_for_timeout(1200); errs.clear()

    # ── เตรียม: แคมเปญ LUMIÉ ใหม่ (ลบของเก่าทิ้ง) + ผูก Botox เกาหลี 10 Unit/คูปอง ──
    j = J(pg, '/api/promo')
    for c in j.get('campaigns', []): post(pg, '/api/promo/delete', {'kind': 'campaign', 'id': c['id']})
    # ใช้ข้อมูลตั้งต้นชุดเดียวกับหน้าเว็บ (PM_SEED_LUMIE อยู่ในโมดูล → ดึงผ่านปุ่มสำรอง #pmSeed)
    pg.goto(BASE + '/#/promo'); pg.wait_for_timeout(2500)
    if pg.query_selector('#pmSeed'):
        pg.click('#pmSeed'); pg.wait_for_timeout(500); pg.click('.bulk-modal .btn-primary'); pg.wait_for_timeout(2500)
    j = J(pg, '/api/promo')
    camp = next((c for c in j['campaigns'] if c['name'] == 'LUMIÉ LIVE FESTIVAL'), None)
    chk(camp is not None, 'มีแคมเปญ LUMIÉ LIVE FESTIVAL')
    chk(camp and camp.get('sale_end') == '2026-12-31', f"วันจบโปร = 31 ธ.ค. 2569 ตามที่เจ้าของบอก ({camp and camp.get('sale_end')})")
    items = {it['item_name']: it for it in j['items'] if it['campaign_id'] == camp['id']}
    live_pts = [s for s in j.get('sales', []) if s['item_id'] in {i['id'] for i in items.values()}]
    chk(len(live_pts) == 11 and all(s['d'] == '2026-09-18' for s in live_pts),
        f'ประวัติยอดขายเริ่มที่วันไลฟ์ 18 ก.ย. ครบ 11 รายการ ({len(live_pts)})')
    btx = items['Botox เกาหลี 10 Units']; ult = items['Ultraformer III 150 Shot + Botox 10 Unit']
    post(pg, '/api/promo/sku', {'item_id': btx['id'], 'company': 'Lumie', 'code': 'LM-BTX-KR', 'qty_per': 10})
    post(pg, '/api/promo/sku', {'item_id': ult['id'], 'company': 'Lumie', 'code': 'LM-ULT-150', 'qty_per': 150})

    # หน้าเว็บแคชข้อมูลโปรไว้ (PM.data) — ต้อง reload ให้โหลดใหม่หลังยิง API ตรง
    pg.goto(BASE + '/#/promo'); pg.reload(); pg.wait_for_selector('#app:not(.hidden)', timeout=20000); pg.wait_for_timeout(2500)
    pg.click('.pm-camp'); pg.wait_for_timeout(1500)
    txt = pg.inner_text('#main')
    print('\n— วันจบโปร + ความเสี่ยงขายหมด —')
    chk('ขายคูปองได้ถึง' in txt, 'หัวแคมเปญบอกวันจบโปรและจำนวนวันที่เหลือ')
    chk('คาดขายถึงวันจบโปร' in txt, 'ตารางรายการมีคอลัมน์ "คาดขายถึงวันจบโปร"')
    chk('ขายหมดแล้ว' in txt, 'V-Fat 81/81 → ป้าย "ขายหมดแล้ว"')
    chk('เสี่ยงขายหมด' in txt, 'Ultraformer+Botox ขายไป 75% → ป้าย "เสี่ยงขายหมด"')
    chk('ไม่ใช้ความเร็วของวันไลฟ์' in txt, 'อธิบายวิธีคิดใต้ตาราง รวมถึงเหตุผลที่ไม่ใช้ความเร็ววันไลฟ์')

    print('\n— โหมดคำนวณ 3 แบบ —')
    chk(pg.locator('#pmScn button').count() == 3, 'มีปุ่มเลือกโหมด 3 แบบ')
    chk(pg.locator('#pmScn button.on').get_attribute('data-scn') == 'proj', 'ค่าเริ่มต้น = คาดการณ์ถึงวันจบโปร')
    # Botox 249/500 (<70%) ยังไม่มีความเร็ว → ใช้ยอดจริง 249 × 70% × 10 = 1,743
    # Ultraformer 375/500 (≥70%) → สมมติขายหมด 500 × 70% × 150 = 52,500
    chk('1,743' in txt and '52,500' in txt, 'คาดการณ์: Botox ใช้ยอดจริง 1,743 · Ultraformer สมมติขายหมด 52,500')
    chk('สมมติขายหมด' in txt, 'ที่มาบอกว่าเป็นข้อสมมติ')
    pg.click('#pmScn button[data-scn="sold"]'); pg.wait_for_timeout(700); t2 = pg.inner_text('#main')
    chk('39,375' in t2, 'โหมดขายแล้วจริง: 375 × 70% × 150 = 39,375 (สูตรเดิม)')
    chk('ถ้าขายหมด' in t2 and '52,500' in t2, 'โหมดเดิมยังเห็นคอลัมน์ "ถ้าขายหมด" 52,500 ให้เทียบ')
    pg.click('#pmScn button[data-scn="max"]'); pg.wait_for_timeout(700); t3 = pg.inner_text('#main')
    chk('3,500' in t3, 'โหมดขายหมดทุกใบ: Botox 500 × 70% × 10 = 3,500')
    pg.click('#pmScn button[data-scn="proj"]'); pg.wait_for_timeout(700)

    print('\n— ความเร็วขายหลังไลฟ์ (จากประวัติ) —')
    today = J(pg, '/api/promo')['today']
    days_since_live = (datetime.date.fromisoformat(today) - datetime.date(2026, 9, 18)).days
    days_left = (datetime.date(2026, 12, 31) - datetime.date.fromisoformat(today)).days
    add = 2 * days_since_live                              # จำลองขายได้วันละ 2 ใบหลังไลฟ์
    b2 = dict(btx); b2['coupons_sold'] = 249 + add
    post(pg, '/api/promo/item', {k: b2[k] for k in ('id', 'campaign_id', 'item_name', 'price', 'coupons_ready', 'coupons_sold', 'coupons_used', 'note')})
    j = J(pg, '/api/promo')
    pts = sorted([s for s in j['sales'] if s['item_id'] == btx['id']], key=lambda s: s['d'])
    chk(len(pts) == 2 and pts[-1]['d'] == today and pts[-1]['sold'] == 249 + add, f'แก้ยอดขายแล้วระบบจดประวัติวันนี้ให้เอง ({pts})')
    proj = min(500, 249 + add + 2 * days_left)
    pg.reload(); pg.wait_for_selector('#app:not(.hidden)', timeout=20000); pg.wait_for_timeout(2500)
    pg.click('.pm-camp'); pg.wait_for_timeout(1500)
    txt = pg.inner_text('#main')
    chk('~2 ใบ/วัน' in txt, 'คำนวณความเร็วหลังไลฟ์ได้ ~2 ใบ/วัน (ไม่ใช่ความเร็ววันไลฟ์)')
    chk(f'คาด {proj:,}' in txt, f'คาดขายถึงวันจบ = {249 + add} + 2 × {days_left} วัน = {proj:,} ใบ')
    need = round(proj * 0.7 * 10)
    chk(f'{need:,}' in txt, f'ของที่ต้องเตรียมใช้ยอดคาดการณ์: {proj:,} × 70% × 10 = {need:,}')
    chk('คาดขายเพิ่ม' in txt, 'ที่มาบอกว่ามีคูปองที่ "คาดขายเพิ่ม" รวมอยู่')

    print('\n— กดชื่อสินค้า → หน้ารายละเอียด SKU —')
    links = pg.locator('.pm-open')
    chk(links.count() >= 2, f'ชื่อสินค้าในตารางของที่ต้องเตรียมกดได้ ({links.count()} ลิงก์)')
    name = pg.locator('.pm-open').first.inner_text().replace('↗', '').strip()
    pg.locator('.pm-open').first.click(); pg.wait_for_timeout(1500)
    chk(pg.is_visible('#drawer') and not pg.locator('#drawer').get_attribute('class').count('hidden'), 'เปิด drawer รายละเอียด SKU')
    dtxt = pg.inner_text('#drawer')
    chk(name[:15] in dtxt, f'drawer เป็นของสินค้าที่กดจริง ({name[:30]})')
    chk('ROP' in dtxt or 'จุดสั่ง' in dtxt, 'drawer มี ROP / จุดสั่งซื้อ')
    chk(pg.locator('#drawer canvas').count() > 0, 'drawer มีกราฟ (trend การใช้ / คาดการณ์)')
    chk('มีโปรที่จองวัสดุตัวนี้ไว้' in dtxt and 'ยังไม่รวมคูปองโปร' in dtxt,
        'drawer เตือนว่ามีโปรจองวัสดุไว้ และ ROP ในหน้านี้ยังไม่รวมโปร (กันอ่านขัดกันเอง)')
    pg.click('#drClose'); pg.wait_for_timeout(600)
    chk('ของที่ต้องเตรียมเพราะโปรนี้' in pg.inner_text('#main'), 'ปิด drawer แล้วยังอยู่หน้าโปรเดิม')

    print('\n— ส่งเข้าคิว PR บอกโหมดที่ใช้ —')
    q0 = J(pg, '/api/pr-queue?status=queued')
    for rr in q0.get('rows', []):
        post(pg, '/api/pr-queue/cancel', {'ids': [rr['id']]})
    if not pg.is_disabled('#pmToPr'):
        pg.click('#pmToPr'); pg.wait_for_timeout(600); pg.click('.bulk-modal .btn-primary'); pg.wait_for_timeout(2000)
        q = J(pg, '/api/pr-queue?status=queued')
        mine = [r for r in q['rows'] if r['code'] in ('LM-ULT-150', 'LM-BTX-KR')]
        chk(mine and all('[คาดการณ์ถึงวันจบโปร]' in (r['reason'] or '') for r in mine), 'เหตุผลในคิวบอกโหมด "คาดการณ์ถึงวันจบโปร"')
        chk(any('คาดขายเพิ่ม' in (r['reason'] or '') for r in mine), 'เหตุผลบอกจำนวนคูปองที่คาดขายเพิ่มจนจบโปร')
        for rr in mine: post(pg, '/api/pr-queue/cancel', {'ids': [rr['id']]})
    else:
        chk(False, 'ควรมีของขาดอย่างน้อย 1 ตัวในโหมดคาดการณ์ (Ultraformer 52,500 > 48,000)')

    print('\n— 🎚 slicer % ที่คาดว่าจะมาใช้ (21 ก.ย. 2569) —')
    chk(pg.locator('#pmPct').count() == 1, 'มีแถบเลื่อน % บนหน้าแคมเปญ')
    chk('ค่าที่ทีมตั้งเอง ไม่ได้มาจากข้อมูล' in pg.inner_text('#pmBody'), 'บอกชัดว่า 70% เป็นค่าที่ตั้งเอง ไม่ใช่จากข้อมูล')
    chk('ของจริงถึงวันนี้' in pg.inner_text('#pmBody'), 'โชว์ % ใช้จริงถึงวันนี้ (ใช้แล้ว ÷ ขายได้) ให้เทียบ')
    pg.click('#pmScn button[data-scn="sold"]'); pg.wait_for_timeout(600)
    pg.evaluate("(() => { const s = document.querySelector('#pmPct'); s.value = 100; s.dispatchEvent(new Event('input', {bubbles:true})); })()")
    pg.wait_for_timeout(900)
    t = pg.inner_text('#pmBody')
    chk('56,250' in t, 'เลื่อนเป็น 100% → ตัวเลขทั้งหน้าคิดใหม่ทันที (375 × 100% × 150 = 56,250)')
    chk('ยังไม่บันทึก' in t and pg.locator('#pmPctSave').count() == 1, 'บอกว่ายังไม่บันทึก + มีปุ่มบันทึก (planner)')
    pg.click('#pmPctReset'); pg.wait_for_timeout(700)
    chk('39,375' in pg.inner_text('#pmBody'), 'กดคืนค่า → กลับเป็น 70% (39,375)')
    pg.evaluate("(() => { const s = document.querySelector('#pmPct'); s.value = 80; s.dispatchEvent(new Event('input', {bubbles:true})); })()")
    pg.wait_for_timeout(900); pg.click('#pmPctSave'); pg.wait_for_timeout(2500)
    c2 = next(c for c in J(pg, '/api/promo')['campaigns'] if c['id'] == camp['id'])
    chk(c2['redeem_pct'] == 80, f"บันทึกแล้วค่าในแคมเปญเป็น 80% ({c2['redeem_pct']})")
    chk('45,000' in pg.inner_text('#pmBody') and '= ค่าที่บันทึกไว้' in pg.inner_text('#pmBody'), 'หลังบันทึก หน้าใช้ 80% (375 × 80% × 150 = 45,000) และไม่ขึ้นว่ายังไม่บันทึก')
    post(pg, '/api/promo/campaign', {**camp, 'redeem_pct': 70})   # คืนค่าให้เทสต์อื่น

    print('\n— แก้วันจบโปรได้จากหน้าเว็บ —')
    pg.click('#pmEdit'); pg.wait_for_timeout(500)
    chk(pg.input_value('#pmC-end') == '2026-12-31', 'กล่องแก้แคมเปญมีช่อง "ขายคูปองได้ถึงวันที่"')
    pg.click('.bulk-modal .btn-ghost'); pg.wait_for_timeout(300)

    real = [e for e in errs if 'ResizeObserver' not in e]
    chk(not real, f'ไม่มี JS error ({len(real)})' + ('' if not real else ' → ' + real[0][:200]))
    br.close()

print(f'\n{"=" * 52}\nผ่าน {ok} · ไม่ผ่าน {bad}')
sys.exit(1 if bad else 0)
