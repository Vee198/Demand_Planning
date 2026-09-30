# -*- coding: utf-8 -*-
"""pull_from_dp.py — ดึงประวัติการใช้สินค้ารายเดือนจากเว็บ dp มาเป็นข้อมูลตั้งต้นของโมเดล

ทำไมต้องมี (18 ก.ย. 2569):
  ไฟล์ Master ที่โมเดลใช้อยู่ (`5_Inventory Management EKW_HOS_*.xlsx`) เป็นของ **SLC บริษัทเดียว**
  → **Lumie ไม่เคยอยู่ในโมเดลเลย และไม่เคยมีค่าพยากรณ์** แม้จะขยายเป็น 4 สาขาแล้วก็ตาม
  แต่เว็บ dp มีข้อมูลของทุกบริษัทอยู่แล้ว (บอท master_sync ดึงจาก Odoo ให้ทุกวัน)
  ไฟล์นี้จึงดึงจาก dp มาทำเป็นตารางหน้าตาเดียวกับไฟล์ Master แล้วโมเดลก็ใช้ต่อได้ทันที

รัน:
  python pull_from_dp.py --pin 111111 --company Lumie     → master_lumie.pkl
  python pull_from_dp.py --pin 111111 --company SLC       → master_slc.pkl (ไว้เทียบกับไฟล์ Excel)
แล้วพยากรณ์ของบริษัทนั้น:
  set DP_SOURCE=master_lumie.pkl
  set DP_COMPANY=Lumie
  python run_all.py

⚠️ อ่านอย่างเดียว ไม่เขียนอะไรลง dp เลย · ต้องใส่ User-Agent ทุก request ไม่งั้น Cloudflare บล็อก (error 1010)
⚠️ ยิง `/api/items` หนึ่งครั้งอ่านราว 3,000 แถวของ D1 — เรียกเดือนละครั้งพอ อย่าใส่ใน loop
"""
from __future__ import annotations

import argparse
import http.cookiejar
import json
import os
import urllib.error
import urllib.request

import pandas as pd

DEFAULT_URL = "http://localhost:8787"   # 30/09/2026: dp รันในเครื่องแล้ว (เดิม https://demand-planning.vee-vs.workers.dev)
UA = "DP-Forecast/1.0 (SLC Demand Planning internal tool; pull_from_dp.py)"
HERE = os.path.dirname(os.path.abspath(__file__))


def _open(opener, url, path, payload=None):
    data = json.dumps(payload).encode('utf-8') if payload is not None else None
    req = urllib.request.Request(url.rstrip('/') + path, data=data,
                                 method='POST' if data else 'GET',
                                 headers={'content-type': 'application/json', 'User-Agent': UA,
                                          'Accept': 'application/json'})
    try:
        with opener.open(req, timeout=180) as r:
            return json.loads(r.read().decode('utf-8') or '{}')
    except urllib.error.HTTPError as e:
        body = e.read().decode('utf-8', 'replace')
        if e.code == 403 and '1010' in body:
            raise SystemExit("❌ Cloudflare บล็อกที่ชั้นขอบ (error 1010) — คำขอไม่ได้ประกาศชื่อเครื่องมือ")
        if 'daily row read limit' in body:
            raise SystemExit("❌ D1 ชนโควตาอ่านของแผนฟรีแล้ว — รอ 07:00 น. (เวลาไทย) แล้วลองใหม่\n"
                             "   ดูหัวข้อโควตา D1 ใน CLAUDE.md ของโปรเจกต์ dp")
        raise SystemExit(f"❌ {path} ตอบ {e.code}: {body[:300]}")


def fetch(url: str, pin: str, company: str) -> tuple[pd.DataFrame, list[str]]:
    jar = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
    me = _open(opener, url, '/api/login', {'pin': pin})
    print(f"เข้าสู่ระบบ dp เป็น: {me.get('team')} ({me.get('role')})")
    j = _open(opener, url, '/api/items?all=1')
    items = [i for i in (j.get('items') or []) if str(i.get('company') or 'SLC').upper() == company.upper()]
    if not items:
        have = sorted({str(i.get('company') or 'SLC') for i in (j.get('items') or [])})
        raise SystemExit(f"❌ ไม่มีสินค้าของบริษัท '{company}' ใน dp เลย · บริษัทที่มี: {have}")
    months = (j.get('monthsBy') or {}).get(company) or j.get('months') or []
    months = [str(m) for m in months]
    print(f"ได้ {len(items):,} SKU ของ {company} · เดือนที่ปิดแล้ว {len(months)} เดือน "
          f"({months[0] if months else '–'} → {months[-1] if months else '–'})")
    return pd.DataFrame(items), months


def to_master(df: pd.DataFrame, months: list[str]) -> tuple[pd.DataFrame, list[str]]:
    """แปลงให้หน้าตาเหมือนที่ load_master() คืน — คอลัมน์ชื่อเดียวกัน ชนิดเดียวกัน

    usage_json ของ dp เรียง **เก่า → ใหม่** และมีความยาวเท่ากับ settings.months ของบริษัทนั้น
    ถ้าบาง SKU สั้นกว่า (เพิ่งมีของ) จะเติม NaN ข้างหน้า ไม่ใช่ข้างหลัง — ไม่งั้นเดือนจะเลื่อน
    """
    out = pd.DataFrame({
        'whs': df.get('whs'),
        'code': df.get('code').astype(str).str.strip(),
        'inv_id': df.get('inv_id').astype(str).str.strip(),
        'name': df.get('name'),
        'cls': df.get('class'),
        'uom': df.get('uom'),
        'soh_whs': pd.to_numeric(df.get('soh_ekw'), errors='coerce').fillna(0) + pd.to_numeric(df.get('soh_tlh'), errors='coerce').fillna(0),
        'soh_branch': pd.to_numeric(df.get('soh_branch'), errors='coerce').fillna(0) + pd.to_numeric(df.get('soh_tlh_branch'), errors='coerce').fillna(0),
        'soh_phm': pd.to_numeric(df.get('soh_phm'), errors='coerce').fillna(0),
        'exp_qty': pd.to_numeric(df.get('exp_qty'), errors='coerce').fillna(0),
        'po_out': pd.to_numeric(df.get('po_out_ekw'), errors='coerce').fillna(0) + pd.to_numeric(df.get('po_out_tlh'), errors='coerce').fillna(0),
        'lt': pd.to_numeric(df.get('lt_days'), errors='coerce'),
        'moq': pd.to_numeric(df.get('moq'), errors='coerce'),
        'whs_max': pd.to_numeric(df.get('whs_max'), errors='coerce'),
        'status': df.get('sheet_status'),
        'remark': df.get('remark'),
    })
    n = len(months)

    def _pad(row):
        r = list(row) if isinstance(row, list) else []
        return r[-n:] if len(r) >= n else [None] * (n - len(r)) + r

    padded = [_pad(x) for x in df.get('u')]
    for i, m in enumerate(months):
        out[m] = pd.to_numeric([r[i] for r in padded], errors='coerce')
    out = out[out['code'].notna() & (out['code'] != '')].copy()
    return out, months


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--url', default=os.environ.get('DP_URL', DEFAULT_URL))
    ap.add_argument('--pin', default=os.environ.get('DP_PIN'))
    ap.add_argument('--company', default='Lumie')
    ap.add_argument('--out', default='')
    a = ap.parse_args()
    if not a.pin:
        raise SystemExit("❌ ต้องใส่ PIN ของทีม planner — python pull_from_dp.py --pin 111111 --company Lumie")
    df, months = fetch(a.url, a.pin, a.company)
    m, mon = to_master(df, months)
    path = a.out or os.path.join(HERE, f"master_{a.company.lower()}.pkl")
    pd.to_pickle({'df': m, 'months': mon}, path)
    nz = int((m[mon].fillna(0).sum(axis=1) > 0).sum()) if mon else 0
    print(f"\nเขียนไฟล์แล้ว: {path}")
    print(f"  {len(m):,} SKU · {nz:,} ตัวมีการใช้จริงอย่างน้อย 1 เดือน · {len(mon)} เดือน")
    if len(mon) < 6:
        print("  ⚠️ ประวัติสั้นกว่า 6 เดือน — โมเดลจะพยากรณ์ได้แย่มาก ให้ใช้กฎ min–max ไปก่อน")
    print(f"\nขั้นต่อไป:\n  set DP_SOURCE={os.path.basename(path)}\n  set DP_COMPANY={a.company}\n  python run_all.py")


if __name__ == '__main__':
    main()
