# -*- coding: utf-8 -*-
"""ทดสอบ E2E หน้า "เสนอซื้อ (AI)" + คิวเปิด PR (18 ก.ย. 2569)

วิธีรัน (2 หน้าต่าง):
  1)  npx wrangler dev --local --port 8787
  2)  python scripts/e2e_propose.py

⚠️ เขียนข้อมูลจริงลงฐานข้อมูล local (.wrangler/state) — **ห้ามชี้ไปที่ฐานข้อมูล remote เด็ดขาด**
ครอบคลุม: กติกาคัดของที่ AI มั่นใจ · กรองความมั่นใจ · แก้จำนวนมือ · ส่งเข้าคิว ·
บอทดึงคิว/รายงานผลกลับ · หน้าเว็บโชว์เลขที่ PR · ไม่มี JS error
"""
import sys, json, urllib.request
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8787'
# อ่าน PIN จาก src/pins.js ตรงๆ — ห้าม hardcode (19 ก.ย. 2569 แยก PIN รายทีมแล้ว ตัวเลขเปลี่ยนได้)
import re as _re, pathlib as _pl
PIN  = _re.search(r"pin: '(\d+)'[^}]*role: 'planner'", (_pl.Path(__file__).resolve().parent.parent/'src'/'pins.js').read_text(encoding='utf-8')).group(1)
ok_n = bad_n = 0
def chk(cond, msg):
    global ok_n, bad_n
    if cond: ok_n += 1; print('  ✓', msg)
    else:    bad_n += 1; print('  ✗', msg)

with sync_playwright() as pw:
    b = pw.chromium.launch()
    pg = b.new_page(viewport={'width': 1440, 'height': 980})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)

    print('1) เข้าระบบ')
    pg.goto(BASE); pg.wait_for_selector('#pinPad button')
    for d in PIN: pg.click(f'#pinPad button[data-k="{d}"]')
    pg.wait_for_selector('#app:not(.hidden)', timeout=20000)
    chk(True, 'login ผ่าน')
    errs.clear()          # 401 ของ /api/me ก่อน login เป็นเรื่องปกติ ไม่ใช่ error ของหน้า

    print('2) เปิดหน้าเสนอซื้อ')
    pg.click('a[data-view="propose"]'); pg.wait_for_selector('.prtabs')
    keys = pg.eval_on_selector_all('tr[data-prkey]', 'rs => rs.map(r => r.dataset.prkey)')
    chk(len(keys) > 0, f'มีรายการที่ AI เสนอ {len(keys)} รายการ')
    chk(not any('IN000009999' in k for k in keys), 'ไม่เสนอของกลุ่ม Lumpy (backtest บอกว่าทายไม่ได้)')
    chk(not any('IN000008888' in k for k in keys), 'ไม่เสนอของกลุ่ม Erratic')
    chk(not any('IN000007777' in k for k in keys), 'ไม่เสนอของที่ประวัติสั้นกว่า 6 เดือน')

    print('3) กรองเฉพาะที่มั่นใจสูง')
    pg.select_option('#prConf', 'high'); pg.wait_for_timeout(350)
    chips = [t.strip() for t in pg.eval_on_selector_all('tr[data-prkey] .chip[class*=conf-]', 'cs => cs.map(c => c.textContent)')]
    chk(len(chips) > 0 and all(t == 'สูง' for t in chips), f'เหลือเฉพาะความมั่นใจสูง ({len(chips)} รายการ)')
    pg.select_option('#prConf', 'good'); pg.wait_for_timeout(350)

    print('3b) ไทล์ความเร่งด่วน + กล่อง AI ในหน้ารายละเอียด')
    tiles = pg.eval_on_selector_all('.prtile', 'bs => bs.map(b => b.dataset.lvl)')
    chk(tiles == ['red', 'orange', 'yellow', ''], f'มีไทล์ วิกฤต/ระวัง/เฝ้าดู/ทั้งหมด ({tiles})')
    total_before = len(pg.query_selector_all('tr[data-prkey]'))
    live = [t for t in ['red', 'orange', 'yellow'] if not pg.is_disabled(f'.prtile[data-lvl="{t}"]')]
    chk(bool(live), f'มีอย่างน้อย 1 ระดับที่กดได้ ({live})')
    pg.click(f'.prtile[data-lvl="{live[0]}"]'); pg.wait_for_timeout(400)
    n_f = len(pg.query_selector_all('tr[data-prkey]'))
    chk(0 < n_f <= total_before, f'กดไทล์แล้วกรองจริง ({total_before} → {n_f})')
    chk(pg.eval_on_selector_all('tr[data-prkey] td .chip.lv-' + live[0], 'c => c.length') == n_f, 'ทุกแถวที่เหลือเป็นระดับที่เลือก')
    pg.click('.prtile[data-lvl=""]'); pg.wait_for_timeout(400)
    chk(len(pg.query_selector_all('tr[data-prkey]')) == total_before, 'กด "ทั้งหมด" แล้วกลับมาครบ')

    pg.click('tr[data-prkey] td.lnk'); pg.wait_for_selector('#drawer:not(.hidden)')
    pg.wait_for_timeout(500)
    chk(pg.is_visible('.ai-advice'), 'หน้ารายละเอียด SKU มีกล่อง "AI แนะนำให้สั่งตอนนี้"')
    dq = pg.inner_text('.ai-advice-qty').replace(',', '').split()[0]
    chk(dq.replace('.', '').isdigit() and float(dq) > 0, f'กล่องบอกจำนวนที่ควรสั่ง ({dq})')
    chk(pg.is_visible('#drAiBasket'), 'มีปุ่มใส่ตะกร้าในหน้ารายละเอียด')
    pg.click('#drAiBasket'); pg.wait_for_timeout(400)
    chk(pg.is_disabled('#drAiBasket'), 'กดแล้วปุ่มเปลี่ยนเป็น "อยู่ในตะกร้าแล้ว"')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
    chk(pg.is_visible('#prBar'), 'ของที่ใส่จากหน้ารายละเอียด โผล่ในตะกร้าจริง')

    print('4) เลือกทั้งหมด + แก้จำนวนมือ')
    pg.click('#prAll'); pg.wait_for_timeout(300)
    chk(pg.is_visible('#prBar'), 'แถบสรุปด้านล่างโผล่')
    first = pg.eval_on_selector_all('tr[data-prkey]', 'rs => rs.map(r => r.dataset.prkey)')[0]
    pg.fill(f'input[data-prqty="{first}"]', '1234')
    pg.dispatch_event(f'input[data-prqty="{first}"]', 'change'); pg.wait_for_timeout(350)
    chk(pg.input_value(f'input[data-prqty="{first}"]') == '1234', 'แก้จำนวนแล้วค่าอยู่')

    print('5) ส่งเข้าคิว')
    pg.click('#prSend'); pg.wait_for_selector('.bulk-modal')
    chk(pg.is_visible('.bulk-modal .callout.warn'), 'มีคำเตือนว่ายังไม่มีอะไรถูกสั่งซื้อจริง')
    pg.click('.bulk-modal .btn-primary'); pg.wait_for_timeout(1200)
    chk('รอบอทหยิบ' in pg.content(), 'รายการเข้าคิวสถานะ "รอบอทหยิบ"')

    print('6) บอทดึงคิว + รายงานผลกลับ')
    cookies = pg.context.cookies()
    ck = '; '.join(f"{c['name']}={c['value']}" for c in cookies)
    def call(path, body=None):
        req = urllib.request.Request(BASE + path, headers={'content-type': 'application/json', 'cookie': ck,
                                                           'user-agent': 'dp-e2e/1.0'},
                                     data=json.dumps(body).encode() if body else None)
        return json.load(urllib.request.urlopen(req))
    lst = call('/api/pr-queue?status=queued')
    chk(len(lst['rows']) > 0, f"บอทดึงคิวได้ {len(lst['rows'])} รายการ")
    chk(any(float(r['qty']) == 1234 for r in lst['rows']), 'จำนวนที่แก้มือถูกส่งไปจริง')
    chk(all(r['reason'] for r in lst['rows']), 'ทุกแถวมีเหตุผลกำกับ (ที่มาที่ไปครบ)')
    res = call('/api/import/pr-queue/result',
               {'results': [{'id': r['id'], 'status': 'done', 'odoo_pr': 'PR2609-TEST', 'msg': 'เปิดร่างแล้ว'} for r in lst['rows']]})
    chk(res['updated'] == len(lst['rows']), f"อัปเดตผลกลับครบ {res['updated']} แถว")

    pg.reload(); pg.wait_for_selector('#app:not(.hidden)')
    pg.click('a[data-view="propose"]'); pg.wait_for_selector('.prtabs')
    pg.click('.prtab[data-tab="queue"]'); pg.wait_for_timeout(1200)
    chk('PR2609-TEST' in pg.content(), 'หน้าเว็บโชว์เลขที่ PR ที่บอทเปิดให้')
    chk(len(call('/api/pr-queue?status=queued')['rows']) == 0, 'ไม่มีอะไรค้างสถานะ queued แล้ว')

    pg.click('.prtab[data-tab="propose"]'); pg.wait_for_timeout(600)
    pg.screenshot(path='/tmp/propose.png', full_page=True)
    chk(not errs, 'ไม่มี JS error ในหน้า' + ((' → ' + ' | '.join(errs[:3])) if errs else ''))
    b.close()

print(f'\nสรุป: ผ่าน {ok_n} · ไม่ผ่าน {bad_n}')
sys.exit(1 if bad_n else 0)
