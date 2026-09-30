# -*- coding: utf-8 -*-
"""
E2E: 🎪 งานพิเศษ / Event (22 ก.ย. 2569)
รันคู่กับ:  npx wrangler dev --local --port 8807  →  python scripts/e2e_events.py 8807
(ล้าง events ทั้งหมด + ธง eventSeeded ตอนเริ่ม เพื่อให้รันซ้ำได้ · สร้าง SKU สมมติ EV-* แล้วลบทิ้ง)
เจ้าของ: "งานประชุมวิชาการของหมอ เราต้องเสียค่า INV บางส่วนและจะไปเรียกเก็บเงิน ต้องเช็คว่าของพอไหม"
สิ่งที่ต้องไม่พัง
  * เปิดหน้าครั้งแรกแล้วได้งานตัวอย่าง 6 subject 32 บรรทัดจากใบเบิกจริง (สร้างครั้งเดียว ลบแล้วไม่กลับมา)
  * ต้องใช้ = Σ ทุกบรรทัดของ SKU · ขาด = ต้องใช้ − มี − PO · เงิน 2 ก้อน (SLC ออกเอง / เรียกเก็บ) = Σ qty × cost ตาม charge
  * ของพ่วงเติมให้เอง · ส่งเข้าคิว PR แล้วเหตุผลบอกงาน/subject · กดชื่อเปิด drawer
"""
import re, sys, pathlib, json, subprocess, os
from playwright.sync_api import sync_playwright
PORT = sys.argv[1] if len(sys.argv) > 1 else '8807'; BASE = f'http://127.0.0.1:{PORT}'
ROOT = pathlib.Path(__file__).resolve().parent.parent
PIN = re.search(r"pin:\s*'(\d+)'[^}]*role:\s*'planner'", (ROOT / 'src' / 'pins.js').read_text(encoding='utf-8')).group(1)
ok = bad = 0
def chk(c, m):
    global ok, bad
    if c: ok += 1; print('  ✓', m)
    else: bad += 1; print('  ✗', m)
NPX = 'npx.cmd' if os.name == 'nt' else 'npx'
def d1(sql):
    r = subprocess.run([NPX, 'wrangler', 'd1', 'execute', 'demand-planning', '--local', '--json', '--command', sql], cwd=str(ROOT), capture_output=True, text=True, shell=(os.name == 'nt'))
    try: return json.loads(r.stdout)[0]['results']
    except Exception: return []
J = lambda pg, path: pg.evaluate(f"fetch('{path}',{{credentials:'same-origin'}}).then(r=>r.json())")
def post(pg, path, body):
    return pg.evaluate("""async ([p, b]) => { const r = await fetch(p, {method:'POST', credentials:'same-origin',
        headers:{'content-type':'application/json'}, body: JSON.stringify(b)}); return {status: r.status, j: await r.json()}; }""", [path, body])
print('— เตรียม —')
d1("DELETE FROM event_lines"); d1("DELETE FROM events"); d1("DELETE FROM settings WHERE key='eventSeeded'")
d1("DELETE FROM items WHERE code IN ('EV-FILLER','EV-CANNULA','EV-NEEDLE')")
d1("""INSERT INTO items (company, whs, code, inv_id, name, uom, cost, soh_ekw, soh_branch, po_out_ekw, lt_days, usage_json, active, updated_at) VALUES
 ('SLC','EKW','EV-FILLER','EV-F','Test Filler Hard','unit',3000,10,0,5,14,'[4,4,4]','ACTIVE','2026-09-22T00:00:00Z'),
 ('SLC','EKW','EV-CANNULA','EV-C','Test Cannula 22G','pc',58,2,0,0,12,'[80,80,80]','ACTIVE','2026-09-22T00:00:00Z'),
 ('SLC','EKW','EV-NEEDLE','EV-N','Test Needle','pc',4,1,0,0,14,'[5,5,5]','ACTIVE','2026-09-22T00:00:00Z')""")
d1("DELETE FROM sku_companions WHERE code='EV-FILLER'")
with sync_playwright() as pw:
    br = pw.chromium.launch(); pg = br.new_page(viewport={'width': 1700, 'height': 1100})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_selector('#pinPad button')
    for d in PIN: pg.click(f'#pinPad button[data-k="{d}"]')
    pg.wait_for_selector('#app:not(.hidden)', timeout=20000); pg.wait_for_timeout(1000); errs.clear()
    print('\n— งานตัวอย่าง (seed ครั้งเดียว) —')
    chk(pg.locator('a[data-view="events"]').count() == 1, 'มีเมนู "งานพิเศษ"')
    pg.click('a[data-view="events"]'); pg.wait_for_timeout(3500)
    d = J(pg, '/api/events')
    chk(len(d['events']) == 1 and d['events'][0]['name'].startswith('งานประชุมวิชาการหมอ'), 'เปิดครั้งแรกได้งานตัวอย่าง "งานประชุมวิชาการหมอ 3–4 ต.ค."')
    ev = d['events'][0]; ls = [l for l in d['lines'] if l['event_id'] == ev['id']]
    chk(len(ls) == 32, f'มี 32 บรรทัดจากใบเบิก 6 หัตถการ ({len(ls)})')
    chk(len({l['subject'] for l in ls}) == 6, '6 subject (Female 1–4 · Male 1–2)')
    chk(all(l['charge'] == 'bill' for l in ls if l['subject'] == 'Female – Subject No. 2') and sum(1 for l in ls if l['charge'] == 'bill') == 5, 'Female No.2 ทั้ง 5 บรรทัดเป็น "เรียกเก็บ" ตามหมายเหตุในใบเบิก ที่เหลือ SLC ออกเอง')
    chk(ev['date_start'] == '2026-10-03' and ev['date_end'] == '2026-10-04', 'วันงาน 3–4 ต.ค. 2569')
    r = post(pg, '/api/events/seed', {'name': 'x', 'lines': [{'code': 'A', 'qty': 1}]})
    chk(r['j'].get('created') is False, 'ยิง seed ซ้ำไม่สร้างเพิ่ม (กันซ้ำ)')
    t = pg.inner_text('#evBody')
    chk('Female – Subject No. 3' in t and 'Male – Subject No. 2' in t or pg.locator('.pm-camp').count() == 1, 'หน้ารายชื่องานขึ้น')
    pg.click('.pm-camp'); pg.wait_for_timeout(1500); t = pg.inner_text('#evBody')
    chk('อีก' in t and 'วัน' in t, 'บอกว่าอีกกี่วันถึงวันงาน')
    chk('Female – Subject No. 1' in t and 'Ladylift' in t and 'Male – Subject No. 2' in t, 'แสดงรายการแยกตาม subject พร้อมชื่อหัตถการ')
    chk('ต้นทุนที่ SLC ออกเอง' in t and 'ยอดเรียกเก็บ' in t, 'สรุปเงิน 2 ก้อน')
    chk('ของที่ต้องเตรียมเพราะงานนี้' in t, 'มีตารางของที่ต้องเตรียม')

    print('\n— คำนวณด้วยของสมมติ (คุมตัวเลขได้) —')
    post(pg, '/api/events/delete', {'kind': 'event', 'id': ev['id']})
    r = post(pg, '/api/events/event', {'company': 'SLC', 'name': 'EV TEST', 'kind': 'demo', 'date_start': '2026-10-10', 'lines': [
        {'subject': 'S1', 'procedure': 'Proc A', 'code': 'EV-FILLER', 'qty': 4, 'charge': 'us'},
        {'subject': 'S2', 'procedure': 'Proc B', 'code': 'EV-FILLER', 'qty': 16, 'charge': 'bill'},
        {'subject': 'S2', 'code': 'EV-CANNULA', 'qty': 3, 'charge': 'bill'},
        {'subject': 'S1', 'code': 'NOPE-XXX', 'qty': 1, 'charge': 'us'}]})
    chk(r['status'] == 200 and r['j'].get('lines') == 4, 'สร้างงานพร้อม 4 บรรทัดในคำขอเดียว')
    eid = r['j']['id']
    post(pg, '/api/companions', {'company': 'SLC', 'code': 'EV-FILLER', 'comp_code': 'EV-NEEDLE', 'ratio': 1})
    pg.reload(); pg.wait_for_selector('#app:not(.hidden)', timeout=20000); pg.wait_for_timeout(1500)
    pg.goto(BASE + '/#/events'); pg.wait_for_timeout(1500); pg.click('.pm-camp'); pg.wait_for_timeout(1500)
    t = pg.inner_text('#evBody')
    chk('฿12,000' in t, 'SLC ออกเอง = 4 × 3,000 = ฿12,000')
    chk('฿48,174' in t, 'เรียกเก็บ = 16 × 3,000 + 3 × 58 = ฿48,174')
    rows = pg.eval_on_selector_all('#evBody .card:last-of-type tbody tr', 'rs=>rs.map(r=>r.innerText)')
    fil = next(x for x in rows if x.startswith('Test Filler Hard'))
    chk('20' in fil and 'ไม่พอ' in fil, 'Filler ต้องใช้ 4+16 = 20 · มี 10 + PO 5 → ไม่พอ')
    chk('S1: 4' in fil.replace('\t',' ') and 'S2: 16' in fil.replace('\t',' '), f'ที่มาบอกว่ามาจาก subject ไหนกี่ชิ้น ({fil[-80:]!r})')
    ndl = next(x for x in rows if 'Test Needle' in x)
    chk('ของพ่วงของ' in ndl and '20' in ndl, '🔗 ของพ่วงเติมให้เอง (เข็ม 20 × 1)')
    chk(any('NOPE-XXX' in x and 'ไม่พบรหัสนี้' in x for x in rows), 'รหัสที่ไม่มีในระบบขึ้นเตือน ไม่หายเงียบๆ')
    chk('ไม่มีต้นทุน' not in t or '1 บรรทัด' in t, 'บรรทัดไม่มีต้นทุนถูกนับแจ้ง')
    q0 = J(pg, '/api/pr-queue?status=queued')
    for rr in q0.get('rows', []): post(pg, '/api/pr-queue/cancel', {'ids': [rr['id']]})
    pg.click('#evToPr'); pg.wait_for_timeout(600); pg.click('.bulk-modal .btn-primary'); pg.wait_for_timeout(2500)
    q = J(pg, '/api/pr-queue?status=queued')
    mine = {r['code']: r for r in q['rows'] if r['code'] in ('EV-FILLER', 'EV-CANNULA', 'EV-NEEDLE')}
    chk(set(mine) == {'EV-FILLER', 'EV-CANNULA', 'EV-NEEDLE'}, f'ส่งของที่ขาดเข้าคิว 3 ตัว ({sorted(mine)})')
    chk(mine.get('EV-FILLER', {}).get('qty') == 5 and 'งาน “EV TEST”' in (mine.get('EV-FILLER', {}).get('reason') or '') and 'S2 16' in (mine['EV-FILLER']['reason']), 'Filler สั่ง 5 (20 − 10 − 5) เหตุผลบอกงาน + subject')
    for rr in mine.values(): post(pg, '/api/pr-queue/cancel', {'ids': [rr['id']]})
    pg.locator('#evBody .ev-open').first.click(); pg.wait_for_timeout(1500)
    chk(pg.is_visible('#drawer'), 'กดชื่อสินค้าเปิด drawer'); pg.click('#drClose'); pg.wait_for_timeout(300)
    # ใช้จริง + สลับ charge
    line = next(l for l in J(pg, '/api/events')['lines'] if l['event_id'] == eid and l['subject'] == 'S2' and l['code'] == 'EV-FILLER')
    post(pg, '/api/events/line', {'id': line['id'], 'subject': 'S2', 'procedure': 'Proc B', 'code': 'EV-FILLER', 'qty': 16, 'done': 12, 'charge': 'bill'})
    pg.reload(); pg.wait_for_selector('#app:not(.hidden)', timeout=20000); pg.wait_for_timeout(1500); pg.goto(BASE + '/#/events'); pg.wait_for_timeout(1500); pg.click('.pm-camp'); pg.wait_for_timeout(1500)
    t = pg.inner_text('#evBody')
    chk('ตามใช้จริง ฿36,174' in t, 'กรอกใช้จริง 12 → ยอดเรียกเก็บตามจริง 12 × 3,000 + 174 = ฿36,174')
    lg = J(pg, '/api/logs?limit=30'); acts = [x.get('action') for x in (lg if isinstance(lg, list) else lg.get('rows', []))]
    chk('EVENT_ADD' in acts and 'EVENT_LINE_EDIT' in acts and 'EVENT_SEED' in acts, 'บันทึก log ครบ (ที่มาที่ไป)')
    post(pg, '/api/events/delete', {'kind': 'event', 'id': eid})
    post(pg, '/api/companions/delete', {'company': 'SLC', 'code': 'EV-FILLER', 'comp_code': 'EV-NEEDLE'})
    real = [e for e in errs if 'ResizeObserver' not in e]
    chk(not real, f'ไม่มี JS error ({len(real)})' + ('' if not real else ' → ' + real[0][:200]))
    br.close()
d1("DELETE FROM items WHERE code IN ('EV-FILLER','EV-CANNULA','EV-NEEDLE')")
d1("DELETE FROM settings WHERE key='eventSeeded'")   # ให้เครื่อง dev ได้ตัวอย่างกลับมาเมื่อเปิดหน้าครั้งถัดไป
print(f'\n{"=" * 52}\nผ่าน {ok} · ไม่ผ่าน {bad}')
sys.exit(1 if bad else 0)
