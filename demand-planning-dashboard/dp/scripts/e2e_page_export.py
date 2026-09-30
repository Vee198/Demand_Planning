# -*- coding: utf-8 -*-
"""
E2E (23 ก.ย. 2569): ⇩ Export หน้านี้ (Excel) + 📧 ส่งเมล — แถบลอยทุกหน้า
รันคู่กับ:  npx wrangler dev --local --port 8807  →  python scripts/e2e_page_export.py 8807
เจ้าของ: "ทำให้กด Export report ทุกหน้าให้ได้หน่อย พร้อมปุ่มส่งเมลด้วย"
สิ่งที่ต้องไม่พัง: ปุ่มมีทุกหน้ารายงาน ไม่มีที่ import/settings/guide · ไฟล์ .xlsx ดาวน์โหลดได้จริง มีชีต "สรุป" + ชีตต่อตาราง
· ตารางในไฟล์ = ตารางบนจอ (จำนวนแถว/หัวคอลัมน์/ค่าที่กรอกในช่อง input) · ตัวเลข "1,234" เป็นตัวเลข · กล่องอีเมลมีผู้รับตั้งต้น แก้ได้ · เนื้อหามีหัวเรื่อง/ตาราง
· ปุ่ม Excel ในกล่องอีเมลกดแล้วกล่องยังอยู่ · log PAGE_REPORT · ไม่มี JS error
ใช้ข้อมูลที่มีอยู่ในฐาน local (SLC) ไม่สร้าง/ลบอะไร
"""
import re, sys, pathlib, tempfile
from playwright.sync_api import sync_playwright
PORT = sys.argv[1] if len(sys.argv) > 1 else '8807'; BASE = f'http://127.0.0.1:{PORT}'
ROOT = pathlib.Path(__file__).resolve().parent.parent
PINS = (ROOT / 'src' / 'pins.js').read_text(encoding='utf-8')
PIN = re.search(r"pin:\s*'(\d+)'[^}]*role:\s*'planner'", PINS).group(1)
ok = bad = 0
def chk(c, m):
    global ok, bad
    if c: ok += 1; print('  ✓', m)
    else: bad += 1; print('  ✗', m)
J = lambda pg, path: pg.evaluate(f"fetch('{path}',{{credentials:'same-origin'}}).then(r=>r.json())")
def login(pg, pin):
    pg.goto(BASE); pg.wait_for_selector('#pinPad button')
    for d in pin: pg.click(f'#pinPad button[data-k="{d}"]')
    pg.wait_for_selector('#app:not(.hidden)', timeout=20000); pg.wait_for_timeout(1200)
try:
    import openpyxl
except ImportError:
    openpyxl = None
def read_xlsx(path):
    if openpyxl:
        wb = openpyxl.load_workbook(path, read_only=True)
        return {ws.title: [list(r) for r in ws.iter_rows(values_only=True)] for ws in wb.worksheets}
    return None
tmp = pathlib.Path(tempfile.mkdtemp())
with sync_playwright() as pw:
    br = pw.chromium.launch(); ctx = br.new_context(viewport={'width': 1700, 'height': 1000}, accept_downloads=True); pg = ctx.new_page()
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    login(pg, PIN); errs.clear()
    # ---------- มี/ไม่มีปุ่ม ----------
    for name in ['dashboard', 'skus', 'propose', 'vendors', 'kpi', 'expiry', 'logs']:
        pg.goto(BASE + f'/#/{name}'); pg.wait_for_timeout(900)
        chk(pg.locator('#pageTools #ptXlsx').count() == 1 and pg.locator('#pageTools #ptMail').count() == 1, f'หน้า {name} มีปุ่ม Export + ส่งเมล')
    for name in ['import', 'settings', 'guide']:
        pg.goto(BASE + f'/#/{name}'); pg.wait_for_timeout(700)
        chk(pg.locator('#pageTools').count() == 0, f'หน้า {name} ไม่มีแถบ (ไม่ใช่รายงาน)')
    # ---------- Export หน้ารายการ SKU: ตารางในไฟล์ = ตารางบนจอ ----------
    pg.goto(BASE + '/#/skus'); pg.wait_for_timeout(1200)
    if pg.locator('#coSeg button[data-k="SLC"]').count(): pg.click('#coSeg button[data-k="SLC"]'); pg.wait_for_timeout(600)
    pg.fill('#fq', 'IN0000'); pg.wait_for_timeout(700)
    on_screen = pg.locator('#tblWrap tbody tr.row').count()
    hdrs = [h.strip() for h in pg.locator('#tblWrap thead th').all_inner_texts()]
    with pg.expect_download() as dl:
        pg.click('#ptXlsx')
    d = dl.value; f = tmp / d.suggested_filename; d.save_as(str(f))
    chk(d.suggested_filename.startswith('dp_skus_') and d.suggested_filename.endswith('.xlsx') and f.stat().st_size > 2000, f'ดาวน์โหลด {d.suggested_filename} ({f.stat().st_size:,} B)')
    wb = read_xlsx(f)
    if wb is None:
        chk(True, '(ไม่มี openpyxl — ข้ามการอ่านไฟล์ · pip install openpyxl เพื่อตรวจเนื้อหา)')
    else:
        names = list(wb)
        chk(names[0] == 'สรุป' and len(names) >= 2, f'ชีตแรก "สรุป" + ชีตตาราง ({names})')
        summ = wb['สรุป']
        chk(any(r and r[0] and 'รายการ SKU' in str(r[0]) for r in summ[:2]), 'ชีตสรุปมีหัวเรื่องหน้า')
        chk(any(r and r[0] == 'ตัวเลขบนหน้า' for r in summ), 'ชีตสรุปมีส่วน "ตัวเลขบนหน้า"')
        big = max((wb[n] for n in names[1:]), key=lambda rows: len(rows))
        body = [r for r in big[2:] if any(c not in (None, '') for c in r)]
        chk(len(body) == on_screen and on_screen > 0, f'ชีตตาราง SKU มี {len(body)} แถว = บนจอ {on_screen} แถว (ตามที่กรอง IN0000)')
        chk(sum(1 for h in big[1] if h) >= len([h for h in hdrs if h]) - 2, f'หัวคอลัมน์ครบ ({sum(1 for h in big[1] if h)} vs {len([h for h in hdrs if h])})')
        chk(any(isinstance(c, (int, float)) for r in body[:10] for c in r), 'ตัวเลขในชีตเป็นตัวเลขจริง (ไม่ใช่ข้อความ "1,234")')
    # ---------- Export หน้าเสนอซื้อ: ค่าที่กรอกในช่อง "จำนวนที่จะสั่ง" ติดไปด้วย ----------
    pg.goto(BASE + '/#/propose'); pg.wait_for_timeout(1500)
    qty_in = pg.locator('input.qty-in').first
    if qty_in.count():
        qty_in.fill('777'); pg.wait_for_timeout(200)
        with pg.expect_download() as dl:
            pg.click('#ptXlsx')
        d = dl.value; f2 = tmp / d.suggested_filename; d.save_as(str(f2))
        wb2 = read_xlsx(f2)
        if wb2:
            found = any(c == 777 or (isinstance(c, str) and '777' in c) for n in list(wb2)[1:] for r in wb2[n] for c in r)
            chk(found, 'ค่าที่กรอกในช่องจำนวน (777) ติดไปในไฟล์ Export')
    else:
        chk(True, '(หน้าเสนอซื้อไม่มีแถว AI ในฐาน local — ข้ามตรวจช่องกรอก)')
    # ---------- ส่งเมล ----------
    pg.goto(BASE + '/#/dashboard'); pg.wait_for_timeout(1200)
    pg.click('#ptMail'); pg.wait_for_timeout(700)
    chk(pg.locator('.bulk-modal').count() == 1 and 'ส่งเมลสรุปหน้า' in pg.inner_text('.bulk-modal h3'), 'กดส่งเมลแล้วขึ้นกล่องร่างอีเมล')
    to = pg.input_value('#mlTo'); sub = pg.input_value('#mlSub'); body = pg.input_value('#mlBody')
    chk('louis.ns@slc-group.com' in to and pg.locator('#mlTo[readonly]').count() == 0, f'ผู้รับตั้งต้น louis/oak และแก้ได้ ({to})')
    chk(sub.startswith('[AURA]') and 'ภาพรวม' in sub, f'หัวข้อ: {sub}')
    chk('■ ตัวเลขสำคัญ' in body and 'Excel' in body and '■' in body, 'เนื้อหามีตัวเลขสำคัญ + ตาราง + บอกให้แนบ Excel')
    pg.fill('#mlTo', 'vee.vs@slc-group.com')
    with pg.expect_download() as dl:
        pg.click('.bulk-modal .form-actions button:has-text("Excel")')
    chk(dl.value.suggested_filename.startswith('dp_dashboard_') and pg.locator('.bulk-modal').count() == 1, 'ปุ่ม Excel ในกล่องอีเมล ดาวน์โหลดได้ และกล่องยังอยู่')
    pg.click('.bulk-modal .form-actions button:has-text("คัดลอก")'); pg.wait_for_timeout(900)
    lg = J(pg, '/api/logs?limit=10')
    hit = [l for l in lg if l.get('action') == 'PAGE_REPORT']
    chk(hit and 'vee.vs@slc-group.com' in str(hit[0].get('detail', '')) and 'dashboard' in str(hit[0].get('detail', '')), 'log PAGE_REPORT เก็บผู้รับที่แก้ + หน้า')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    # คู่มือ
    pg.goto(BASE + '/#/guide'); pg.wait_for_timeout(800)
    chk(pg.locator('#gexport').count() == 1 and 'Excel ไว้แนบ' in pg.inner_text('#gexport'), 'คู่มือมีการ์ด Export/ส่งเมล')
    chk(not errs, f'ไม่มี JS error ({errs[:2]})')
    br.close()
print(f'ผ่าน {ok} · ตก {bad}')
sys.exit(1 if bad else 0)
