# -*- coding: utf-8 -*-
"""monthly_forecast.py — รันโมเดลพยากรณ์รายเดือนให้เอง (บอทตัวที่ 6 ของ AURA · เพิ่ม 23 ก.ย. 2569)

เจ้าของ: "อยากให้รันโมเดลรายเดือนเป็นบอทตัวที่ 6 ใน AURA แล้วเลิกทำมือ"

สิ่งที่ทำ (ต่อบริษัท เรียงตาม --companies · ค่าเริ่มต้น Lumie ก่อน SLC ท้ายสุด
เพื่อให้ metrics.json / bt_final.pkl ที่เหลือค้างในโฟลเดอร์เป็นของ SLC ซึ่งเป็นตัวที่หน้า "ความแม่นของ AI" ใช้):
  1. pull_from_dp.py --company <co>      → master_<co>.pkl   (ดึงประวัติ 12 เดือนที่ปิดแล้วจาก dp — dp ได้จาก Odoo ทุกเช้า)
  2. growth.py (ครั้งเดียวต่อรอบ · ล้มได้ไม่เป็นไร)  → branch_activity.csv สำหรับตัวคูณสาขา
  3. run_all.py  (DP_SOURCE / DP_COMPANY ตั้งให้เอง)  → forecast_next_month.csv + metrics.json + bt_final.pkl
  4. อ่าน "เดือนที่พยากรณ์" จากผลของ forecast.py แล้วตรวจว่าเป็นเดือนปัจจุบัน
     (ถ้าได้เดือนที่แล้ว = dp ยังไม่มีเดือนที่เพิ่งปิด → หยุด ไม่ส่งของเก่าทับ)
  5. push_to_dp.py --company <co> --month <เดือนนั้น>
  6. SLC เท่านั้น: ส่ง metrics.json เข้า dp (/api/import/forecast-metrics) + สำเนาไป dp/public/data/metrics.json
     + export_backtest_detail.py (ถ้ามี) — 2 อย่างหลังจะขึ้นเว็บเมื่อ `npx wrangler deploy` ครั้งถัดไป

ทำเดือนละครั้ง: จำผลไว้ที่ logs/forecast_monthly.json · ถ้าเดือนนี้สำเร็จครบทุกบริษัทแล้ว → exit 0 ทันที (AURA รันทุกวันได้ฟรี)
· รอให้พ้นวันที่ --min-day (ตั้งต้น 2) ก่อน เพื่อให้ Odoo ปิดเดือนและบอท dp Stock Sync ส่งเดือนใหม่ขึ้นก่อน
· บริษัทไหนล้มจะลองใหม่วันถัดไปเอง (บริษัทที่สำเร็จแล้วไม่ทำซ้ำ)

PIN: --pin หรือ env DP_PIN หรืออ่านจาก Auto_Approve_Odoo/config.yaml → dp.pin (PIN ของ Sync Bot) — **ห้าม hardcode**
exit code: 0 สำเร็จ/ข้าม · 1 มีบริษัทที่ล้ม · 2 ไม่มี PIN
log: logs/forecast_monthly.log (UTF-8 BOM — PowerShell 5 อ่านไทยได้)

รันมือ:  python monthly_forecast.py            (ทำเฉพาะที่ยังไม่ได้ทำเดือนนี้)
         python monthly_forecast.py --force    (ทำใหม่ทั้งหมด)
         python monthly_forecast.py --companies Lumie --force
"""
from __future__ import annotations

import argparse
import datetime as dt
import http.cookiejar
import json
import os
import re
import shutil
import subprocess
import sys
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
LOG_DIR = os.path.join(HERE, 'logs')
MARKER = os.path.join(LOG_DIR, 'forecast_monthly.json')
LOG_FILE = os.path.join(LOG_DIR, 'forecast_monthly.log')
DEFAULT_URL = "http://localhost:8787"   # 26 ต.ค. 2569: dp รันในเครื่องตั้งแต่ 30 ก.ย. (Cloudflare เลิกใช้) · config.yaml → dp.url มาก่อน
UA = "DP-Forecast/1.0 (SLC Demand Planning internal tool; monthly_forecast.py)"
# 26 ต.ค. 2569: เดิมหาแค่ <Demand_Planning_Dashbaord>\Auto_Approve_Odoo\config.yaml — เครื่องใหม่ (Desktop\SLC\vee_Backup\Project)
#   บอทอยู่ที่ Project\Auto_Approve_Odoo\Auto_Approve\config.yaml → "ไม่มี PIN" · ไล่หาหลายตำแหน่ง + env AAO_CONFIG ทับได้
_AAO_CANDS = [os.environ.get('AAO_CONFIG', ''),
              os.path.join(HERE, '..', '..', '..', 'Auto_Approve_Odoo', 'Auto_Approve', 'config.yaml'),
              os.path.join(HERE, '..', '..', 'Auto_Approve_Odoo', 'Auto_Approve', 'config.yaml'),
              os.path.join(HERE, '..', '..', 'Auto_Approve_Odoo', 'config.yaml'),
              os.path.join(HERE, '..', '..', '..', 'Auto_Approve_Odoo', 'config.yaml')]
AAO_CONFIG = next((os.path.normpath(c) for c in _AAO_CANDS if c and os.path.exists(c)), os.path.normpath(_AAO_CANDS[1]))
DP_DIR = os.path.normpath(os.path.join(HERE, '..', 'demand-planning-dashboard', 'dp'))
METRICS_COMPANY = 'SLC'          # หน้า "ความแม่นของ AI" ของ dp โชว์ผลของบริษัทนี้ (โมเดลหลัก 1,239 SKU)


# ───────────────────────── log / marker ─────────────────────────
def _log(msg: str) -> None:
    os.makedirs(LOG_DIR, exist_ok=True)
    line = f"[{dt.datetime.now():%Y-%m-%d %H:%M:%S}] {msg}"
    print(line, flush=True)
    new = not os.path.exists(LOG_FILE) or os.path.getsize(LOG_FILE) == 0
    with open(LOG_FILE, 'a', encoding='utf-8') as f:
        if new:
            f.write('﻿')            # BOM — Get-Content ของ PowerShell 5 ถึงจะอ่านไทยถูก (บทเรียน sync_dp.log)
        f.write(line + '\n')


def load_marker() -> dict:
    try:
        with open(MARKER, encoding='utf-8') as f:
            return json.load(f) or {}
    except Exception:                       # noqa: BLE001
        return {}


def save_marker(m: dict) -> None:
    os.makedirs(LOG_DIR, exist_ok=True)
    with open(MARKER, 'w', encoding='utf-8') as f:
        json.dump(m, f, ensure_ascii=False, indent=2)


# ───────────────────────── PIN ─────────────────────────
def pin_from_config(path: str | None = None) -> str | None:
    """อ่าน dp.pin จาก config.yaml ของบอท Auto_Approve_Odoo — ไม่พึ่ง PyYAML (อาจไม่มีในเครื่อง)"""
    try:
        txt = open(path or AAO_CONFIG, encoding='utf-8').read()
    except OSError:
        return None
    try:
        import yaml                          # noqa: WPS433
        cfg = yaml.safe_load(txt) or {}
        v = (cfg.get('dp') or {}).get('pin')
        return str(v).strip() if v else None
    except Exception:                        # noqa: BLE001
        m = re.search(r'^\s*pin\s*:\s*["\']?(\d{4,8})', txt, re.M)
        return m.group(1) if m else None


def url_from_config(path: str | None = None) -> str | None:
    """dp.url จาก config.yaml ของบอท (เช่น http://localhost:8787) — ให้ชี้ dp ตัวเดียวกับที่บอทใช้"""
    try:
        txt = open(path or AAO_CONFIG, encoding='utf-8').read()
    except OSError:
        return None
    on = False
    for ln in txt.splitlines():
        if re.match(r'^dp\s*:', ln):
            on = True; continue
        if on and ln.strip() and not ln[:1].isspace():
            break                              # ออกจากบล็อก dp แล้ว
        mm = re.match(r'^\s+url\s*:\s*["\']?(https?://[^\s"\'#]+)', ln) if on else None
        if mm:
            return mm.group(1).rstrip('/')
    return None


# ───────────────────────── subprocess helper ─────────────────────────
def run(cmd: list[str], env: dict | None = None, label: str = '') -> tuple[int, str]:
    """รันสคริปต์ลูก · ส่ง output ไป log ด้วย · คืน (returncode, stdout+stderr)"""
    _log(f"▶ {label or ' '.join(os.path.basename(c) for c in cmd)}")
    e = dict(os.environ); e.update({'PYTHONUTF8': '1', 'PYTHONIOENCODING': 'utf-8'}); e.update(env or {})
    p = subprocess.run(cmd, cwd=HERE, env=e, capture_output=True, text=True, encoding='utf-8', errors='replace')
    out = (p.stdout or '') + (('\n' + p.stderr) if p.stderr else '')
    for ln in out.strip().splitlines()[-40:]:     # เก็บท้ายๆ พอให้ไล่ปัญหาได้ ไม่ให้ log บวม
        _log('   ' + ln.rstrip())
    _log(f"◀ exit {p.returncode}")
    return p.returncode, out


def forecast_month_from(out: str) -> str | None:
    m = re.search(r'เดือนที่พยากรณ์:\s*(\d{4}-\d{2})', out)
    return m.group(1) if m else None


# ───────────────────────── dp: metrics ─────────────────────────
def push_metrics(url: str, pin: str, company: str, metrics_path: str) -> dict:
    with open(metrics_path, encoding='utf-8') as f:
        metrics = json.load(f)
    jar = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))

    def post(path, payload):
        req = urllib.request.Request(url.rstrip('/') + path, method='POST', data=json.dumps(payload).encode('utf-8'),
                                     headers={'content-type': 'application/json', 'User-Agent': UA, 'Accept': 'application/json'})
        try:
            with opener.open(req, timeout=60) as r:
                return json.loads(r.read().decode('utf-8') or '{}')
        except urllib.error.HTTPError as ex:
            raise RuntimeError(f"{path} ตอบ {ex.code}: {ex.read().decode('utf-8', 'replace')[:200]}") from ex
    me = post('/api/login', {'pin': pin})
    if me.get('role') != 'planner':
        raise RuntimeError(f"PIN นี้เป็นสิทธิ์ '{me.get('role')}' ส่ง metrics ไม่ได้")
    return post('/api/import/forecast-metrics', {'company': company, 'metrics': metrics})


# ───────────────────────── งานต่อบริษัท ─────────────────────────
def do_company(co: str, pin: str, url: str, this_month: str, dry: bool) -> dict:
    """คืน {ok, month, n, error}"""
    py = sys.executable
    pkl = f"master_{co.lower()}.pkl"
    rc, out = run([py, os.path.join(HERE, 'pull_from_dp.py'), '--url', url, '--pin', pin, '--company', co], label=f'pull_from_dp --company {co}')
    if rc != 0 or not os.path.exists(os.path.join(HERE, pkl)):
        return {'ok': False, 'error': f'pull_from_dp ล้ม (exit {rc}) — ดู log'}
    env = {'DP_SOURCE': pkl, 'DP_COMPANY': co}
    rc, out = run([py, os.path.join(HERE, 'run_all.py')], env=env, label=f'run_all (DP_SOURCE={pkl} DP_COMPANY={co})')
    if rc != 0:
        return {'ok': False, 'error': f'run_all ล้ม (exit {rc}) — ดู log'}
    fm = forecast_month_from(out)
    if not fm:
        return {'ok': False, 'error': 'อ่าน "เดือนที่พยากรณ์" จากผล forecast.py ไม่ได้'}
    if fm < this_month:
        return {'ok': False, 'month': fm,
                'error': f'โมเดลพยากรณ์ได้แค่เดือน {fm} (dp ยังไม่มีข้อมูลเดือนที่เพิ่งปิด — บอท dp Stock Sync ยังไม่ได้ส่งของเดือนนี้?) ไม่ส่งทับ'}
    if dry:
        _log(f"[dry] จะส่ง {co} เดือน {fm} ขึ้น dp")
        return {'ok': True, 'month': fm, 'n': 0, 'dry': True}
    rc, out = run([py, os.path.join(HERE, 'push_to_dp.py'), '--url', url, '--pin', pin, '--company', co, '--month', fm], label=f'push_to_dp --company {co} --month {fm}')
    if rc != 0:
        return {'ok': False, 'month': fm, 'error': f'push_to_dp ล้ม (exit {rc}) — ดู log'}
    n = 0
    m = re.search(r'อัปเดต\s+([\d,]+)\s+แถว', out)
    if m:
        n = int(m.group(1).replace(',', ''))
    res = {'ok': True, 'month': fm, 'n': n}
    if co.upper() == METRICS_COMPANY.upper():
        # ผล backtest ของ SLC → การ์ด FVA / แท็บความแม่นของ dp (เก็บใน D1 ทันที ไม่ต้อง deploy)
        try:
            r = push_metrics(url, pin, co, os.path.join(HERE, 'metrics.json'))
            res['metrics'] = 'ส่งเข้า dp แล้ว' if r.get('ok', True) else str(r)
        except Exception as e:                 # noqa: BLE001
            res['metrics'] = f'ส่ง metrics ไม่ได้: {e}'
        # ไฟล์นิ่งฝั่ง dp (ต้อง npx wrangler deploy ถึงจะขึ้นเว็บ) — ทำให้เท่าที่ทำได้
        if os.path.isdir(DP_DIR):
            try:
                shutil.copy(os.path.join(HERE, 'metrics.json'), os.path.join(DP_DIR, 'public', 'data', 'metrics.json'))
                res['bundled'] = 'copy metrics.json → dp/public/data แล้ว (รอ deploy)'
            except Exception as e:             # noqa: BLE001
                res['bundled'] = f'copy metrics.json ไม่ได้: {e}'
            exp = os.path.join(HERE, 'export_backtest_detail.py')
            if os.path.exists(exp):
                rc, _ = run([py, exp], label='export_backtest_detail (backtest_detail.json → dp/public/data · รอ deploy)')
                res['detail'] = 'ok' if rc == 0 else f'exit {rc}'
    return res


def main() -> int:
    ap = argparse.ArgumentParser(description='รันโมเดลพยากรณ์รายเดือน + ส่งขึ้น dp (บอท AURA)')
    ap.add_argument('--companies', default='Lumie,SLC', help='เรียงลำดับที่จะทำ · ตัวสุดท้ายควรเป็น SLC (metrics ของหน้าเว็บ)')
    ap.add_argument('--pin', default=os.environ.get('DP_PIN'))
    ap.add_argument('--url', default=os.environ.get('DP_URL') or url_from_config() or DEFAULT_URL)
    ap.add_argument('--min-day', type=int, default=2, help='ยังไม่ทำถ้าวันที่ของเดือนน้อยกว่านี้ (รอ Odoo ปิดเดือน + dp Stock Sync)')
    ap.add_argument('--force', action='store_true', help='ทำใหม่แม้เดือนนี้ทำไปแล้ว')
    ap.add_argument('--dry', action='store_true', help='รันโมเดลแต่ไม่ส่งขึ้น dp และไม่จำ marker')
    a = ap.parse_args()

    today = dt.date.today()
    this_month = today.strftime('%Y-%m')
    _log(f"===== monthly_forecast เริ่ม · เดือน {this_month} · วันที่ {today.day} =====")
    if today.day < a.min_day and not a.force:
        _log(f"ยังไม่ถึงวันที่ {a.min_day} ของเดือน — ข้าม (รอ Odoo ปิดเดือน)")
        return 0
    companies = [c.strip() for c in a.companies.split(',') if c.strip()]
    marker = load_marker()
    done = marker.get('companies', {}) if marker.get('month') == this_month else {}
    todo = [c for c in companies if a.force or not done.get(c, {}).get('ok')]
    if not todo:
        _log(f"เดือน {this_month} ทำครบแล้ว ({', '.join(companies)}) — ข้าม")
        return 0
    pin = a.pin or pin_from_config()
    if not pin:
        _log("❌ ไม่มี PIN — ใส่ --pin หรือ env DP_PIN หรือ dp.pin ใน Auto_Approve_Odoo/config.yaml")
        return 2
    # ตัวคูณสาขา: อัปเดต branch_activity.csv จากโปรเจกต์ Daily_sale (ล้มได้ ไม่หยุดงาน)
    if os.path.exists(os.path.join(HERE, 'growth.py')):
        rc, _ = run([sys.executable, os.path.join(HERE, 'growth.py')], label='growth.py (branch_activity.csv)')
        if rc != 0:
            _log("   growth.py ล้ม — ใช้ branch_activity.csv เดิม / growth_override.json ต่อไป")

    results = dict(done)
    fails = 0
    for co in todo:
        _log(f"--- {co} ---")
        try:
            r = do_company(co, pin, a.url, this_month, a.dry)
        except Exception as e:                 # noqa: BLE001
            r = {'ok': False, 'error': f'{type(e).__name__}: {e}'}
        r['ts'] = dt.datetime.now().isoformat(timespec='seconds')
        results[co] = r
        if r.get('ok'):
            _log(f"✅ {co}: เดือน {r.get('month')} · อัปเดต {r.get('n', 0):,} แถว"
                 + (f" · metrics: {r['metrics']}" if r.get('metrics') else '') + (f" · {r['bundled']}" if r.get('bundled') else ''))
        else:
            fails += 1
            _log(f"❌ {co}: {r.get('error')}")
    if not a.dry:
        save_marker({'month': this_month, 'companies': results, 'updated': dt.datetime.now().isoformat(timespec='seconds')})
    _log(f"===== จบ · ล้ม {fails}/{len(todo)} =====")
    return 1 if fails else 0


if __name__ == '__main__':
    sys.exit(main())
