# -*- coding: utf-8 -*-
"""tests/test_monthly_forecast.py — บอทรายเดือน (AURA ตัวที่ 6) · ไม่แตะ dp/Odoo จริง
จำลอง pull_from_dp / run_all / push_to_dp ด้วยสคริปต์ปลอมในโฟลเดอร์ชั่วคราว + dp ปลอม (HTTP server ในเครื่อง)
ตรวจ: ข้ามก่อนวัน min-day · ไม่มี PIN → 2 · ลำดับ Lumie→SLC · env DP_SOURCE/DP_COMPANY ถูก · --month = เดือนที่ forecast บอก
· เดือนเก่ากว่าปัจจุบัน → ไม่ push exit 1 · marker กันซ้ำ + ทำเฉพาะที่ล้ม · --force · SLC ส่ง metrics + copy ไป dp/public/data
· PIN อ่านจาก config.yaml ของบอท · --dry ไม่ push ไม่จำ marker
รัน: python tests\\test_monthly_forecast.py
"""
import datetime as dt, importlib.util, json, os, shutil, sys, tempfile, threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ok = bad = 0
def chk(c, m):
    global ok, bad
    if c: ok += 1; print('  ✓', m)
    else: bad += 1; print('  ✗', m)

TODAY = dt.date.today().strftime('%Y-%m')
FAKE_PULL = """import sys, os
a = sys.argv; co = a[a.index('--company')+1]
open(os.path.join(os.path.dirname(__file__), 'calls.log'), 'a', encoding='utf-8').write('pull ' + co + ' pin=' + a[a.index('--pin')+1] + '\\n')
if os.environ.get('FAKE_PULL_FAIL') == co: sys.exit(3)
open(os.path.join(os.path.dirname(__file__), 'master_' + co.lower() + '.pkl'), 'w').write('x')
"""
FAKE_RUNALL = """import os, sys
d = os.path.dirname(__file__)
open(os.path.join(d, 'calls.log'), 'a', encoding='utf-8').write('run_all src=' + os.environ.get('DP_SOURCE','') + ' co=' + os.environ.get('DP_COMPANY','') + '\\n')
open(os.path.join(d, 'metrics.json'), 'w', encoding='utf-8').write('{"overall": {"model": {"Accuracy": 0.78}}, "co": "' + os.environ.get('DP_COMPANY','') + '"}')
print('เดือนที่พยากรณ์:', os.environ.get('FAKE_MONTH', '%s'), '| SKU: 170')
""" % TODAY
FAKE_PUSH = """import sys, os
a = sys.argv
open(os.path.join(os.path.dirname(__file__), 'calls.log'), 'a', encoding='utf-8').write('push ' + a[a.index('--company')+1] + ' month=' + a[a.index('--month')+1] + '\\n')
print('✅ เสร็จ — อัปเดต 1,234 แถวใน dp')
"""
POSTS = []
class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers.get('content-length', 0)) or b'{}'))
        POSTS.append((self.path, body))
        out = {'team': 'Sync Bot', 'role': 'planner'} if self.path == '/api/login' else {'ok': True}
        data = json.dumps(out).encode(); self.send_response(200); self.send_header('content-type', 'application/json'); self.send_header('content-length', str(len(data))); self.end_headers(); self.wfile.write(data)

def load_mod(tmp):
    shutil.copy(ROOT / 'monthly_forecast.py', tmp / 'monthly_forecast.py')
    for name, src in (('pull_from_dp.py', FAKE_PULL), ('run_all.py', FAKE_RUNALL), ('push_to_dp.py', FAKE_PUSH)):
        (tmp / name).write_text(src, encoding='utf-8')
    spec = importlib.util.spec_from_file_location('mf', tmp / 'monthly_forecast.py'); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
    m.DP_DIR = str(tmp / 'dp'); (tmp / 'dp' / 'public' / 'data').mkdir(parents=True)
    m.AAO_CONFIG = str(tmp / 'config.yaml')
    return m

def calls(tmp):
    p = tmp / 'calls.log'; return p.read_text(encoding='utf-8').strip().splitlines() if p.exists() else []

def main():
    srv = HTTPServer(('127.0.0.1', 0), H); port = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{port}'
    with tempfile.TemporaryDirectory() as td:
        tmp = Path(td); m = load_mod(tmp)
        day = dt.date.today().day
        # 1) ยังไม่ถึง min-day → ข้าม exit 0 ไม่เรียกอะไร
        sys.argv = ['x', '--min-day', str(day + 1), '--pin', '000000', '--url', url]
        chk(m.main() == 0 and not calls(tmp), 'ก่อนวัน min-day → ข้าม exit 0 ไม่รันอะไร')
        # 2) ไม่มี PIN → 2
        os.environ.pop('DP_PIN', None); sys.argv = ['x', '--min-day', '1', '--url', url]
        chk(m.main() == 2, 'ไม่มี PIN → exit 2')
        # 3) PIN จาก config.yaml ของบอท + รันครบ Lumie → SLC
        (tmp / 'config.yaml').write_text('dp:\n  url: x\n  pin: "654321"\nother: 1\n', encoding='utf-8')
        sys.argv = ['x', '--min-day', '1', '--url', url]
        rc = m.main(); c = calls(tmp)
        chk(rc == 0, f'รันสำเร็จ exit 0 ({rc})')
        chk(c[0] == 'pull Lumie pin=654321' and 'run_all src=master_lumie.pkl co=Lumie' in c and f'push Lumie month={TODAY}' in c, f'Lumie: pull (PIN จาก config.yaml) → run_all env ถูก → push เดือน {TODAY}')
        chk(c.index('push Lumie month=' + TODAY) < c.index('pull SLC pin=654321') and f'push SLC month={TODAY}' in c, 'ทำ Lumie จบก่อนแล้วค่อย SLC (metrics ที่เหลือ = SLC)')
        mk = json.loads((tmp / 'logs' / 'forecast_monthly.json').read_text(encoding='utf-8'))
        chk(mk['month'] == TODAY and mk['companies']['Lumie']['ok'] and mk['companies']['SLC']['ok'] and mk['companies']['SLC']['n'] == 1234, 'marker จำผลทั้ง 2 บริษัท (n จากผล push)')
        chk(any(p == '/api/import/forecast-metrics' and b.get('company') == 'SLC' and b['metrics']['co'] == 'SLC' for p, b in POSTS), 'SLC ส่ง metrics.json (ของ SLC) เข้า dp')
        chk(not any(b.get('company') == 'Lumie' for p, b in POSTS if p == '/api/import/forecast-metrics'), 'Lumie ไม่ส่ง metrics')
        chk((tmp / 'dp' / 'public' / 'data' / 'metrics.json').exists() and 'SLC' in (tmp / 'dp' / 'public' / 'data' / 'metrics.json').read_text(encoding='utf-8'), 'copy metrics.json ของ SLC ไป dp/public/data')
        log = (tmp / 'logs' / 'forecast_monthly.log').read_bytes()
        chk(log.startswith(b'\xef\xbb\xbf') and log.count(b'\xef\xbb\xbf') == 1, 'log มี UTF-8 BOM ตัวเดียว')
        # 4) รันซ้ำเดือนเดียวกัน → ข้าม ไม่เรียกอะไรเพิ่ม
        n0 = len(calls(tmp)); rc = m.main()
        chk(rc == 0 and len(calls(tmp)) == n0, 'เดือนนี้ทำแล้ว → ข้าม ไม่รันซ้ำ')
        # 5) --force ทำใหม่
        sys.argv = ['x', '--min-day', '1', '--url', url, '--force']; m.main()
        chk(len(calls(tmp)) > n0, '--force ทำใหม่')
        # 6) เดือนที่ forecast เก่ากว่าเดือนปัจจุบัน → ไม่ push exit 1 · marker บันทึกว่าล้ม
        prev = (dt.date.today().replace(day=1) - dt.timedelta(days=1)).strftime('%Y-%m')
        os.environ['FAKE_MONTH'] = prev
        sys.argv = ['x', '--min-day', '1', '--url', url, '--force']; n0 = len(calls(tmp)); rc = m.main()
        chk(rc == 1 and not any(l.startswith('push') for l in calls(tmp)[n0:]), f'forecast ได้เดือน {prev} (dp ยังไม่ปิดเดือน) → ไม่ push · exit 1')
        mk = json.loads((tmp / 'logs' / 'forecast_monthly.json').read_text(encoding='utf-8'))
        chk(not mk['companies']['SLC']['ok'] and 'ยังไม่มีข้อมูลเดือนที่เพิ่งปิด' in mk['companies']['SLC']['error'], 'marker บอกสาเหตุที่ล้ม')
        os.environ.pop('FAKE_MONTH')
        # 7) รอบถัดไป (ไม่ force) ทำเฉพาะที่ล้ม — ทั้งคู่ล้มในข้อ 6 · ให้ Lumie ล้มที่ pull → SLC ยังทำต่อ · exit 1 · marker Lumie ล้ม SLC ok
        os.environ['FAKE_PULL_FAIL'] = 'Lumie'
        sys.argv = ['x', '--min-day', '1', '--url', url]; n0 = len(calls(tmp)); rc = m.main(); new = calls(tmp)[n0:]
        chk(rc == 1 and any(l.startswith('pull SLC') for l in new) and not any(l.startswith('push Lumie') for l in new) and any(l.startswith('push SLC') for l in new), 'Lumie pull ล้ม → ข้าม Lumie · SLC ทำต่อจนส่ง · exit 1')
        os.environ.pop('FAKE_PULL_FAIL')
        n0 = len(calls(tmp)); rc = m.main(); new = calls(tmp)[n0:]
        chk(rc == 0 and any(l.startswith('pull Lumie') for l in new) and not any(l.startswith('pull SLC') for l in new), 'รอบถัดไปทำเฉพาะ Lumie ที่ค้าง (SLC สำเร็จแล้วไม่ทำซ้ำ) → exit 0')
        # 8) --dry ไม่ push ไม่จำ marker
        mk0 = (tmp / 'logs' / 'forecast_monthly.json').read_text(encoding='utf-8')
        sys.argv = ['x', '--min-day', '1', '--url', url, '--force', '--dry']; n0 = len(calls(tmp)); rc = m.main(); new = calls(tmp)[n0:]
        chk(rc == 0 and not any(l.startswith('push') for l in new) and (tmp / 'logs' / 'forecast_monthly.json').read_text(encoding='utf-8') == mk0, '--dry รันโมเดลแต่ไม่ push ไม่จำ marker')
        # 9) กัน PIN รั่ว: ไม่มีตัวเลข PIN ในไฟล์สคริปต์
        src = (ROOT / 'monthly_forecast.py').read_text(encoding='utf-8')
        import re
        chk(not re.search(r"pin\s*=\s*['\"]\d{6}['\"]", src, re.I), 'ไม่มี PIN hardcode ในสคริปต์')
    srv.shutdown()
    print(f'\ntest_monthly_forecast: ผ่าน {ok} · ตก {bad}')
    sys.exit(1 if bad else 0)

if __name__ == '__main__':
    main()
