# -*- coding: utf-8 -*-
"""pull_ved.py — ดึง VED (Vital / Essential / Desirable) ราย SKU จากเว็บ dp มาเป็น ved.json ให้โมเดลใช้

ทำไมต้องมี (2 พ.ย. 2569):
  ABC (ชั้นตามมูลค่าการใช้) บอกได้แค่ว่า "ของแพงไหม" แต่ไม่บอกว่า **"ขาดแล้วเจ็บแค่ไหน"**
  Cartridge MPT 1.5 / 6 mm เป็นชั้น C ตามมูลค่า แต่ขาดแล้วเครื่องไม่เดิน = เสียทั้งหัตถการ
  VED เป็นข้อมูลที่ "คน" ต้องตัดสิน ไม่ใช่สิ่งที่คำนวณจากตัวเลขได้ → ให้ทีมตั้งในเว็บ dp
  (การ์ด "ปรับค่าเฉพาะ SKU" ช่อง 🏷️ VED · หรือปุ่ม "ตั้ง Vital ให้หัวเครื่อง" ที่หน้าตั้งค่า)
  แล้วไฟล์นี้ดึงมาให้ `equilibrium.py` ใช้ตั้งต้นทุนการขาด k ตามช่อง ABC×VED

รัน:
  python pull_ved.py --pin 111111                  → ved.json (ทุกบริษัทที่มีใน dp)
  python pull_ved.py --pin 111111 --url http://127.0.0.1:8787

⚠️ อ่านอย่างเดียว ไม่เขียนอะไรลง dp · ยิง /api/items ครั้งเดียว (อ่าน D1 ~3,000 แถว) เรียกเดือนละครั้งพอ
⚠️ ห้าม hardcode PIN — ส่งผ่าน --pin หรือ environment variable DP_PIN
"""
import argparse, json, os, sys, urllib.request, urllib.error, http.cookiejar
from datetime import datetime

DEFAULT_URL = 'http://localhost:8787'
UA = 'DP-Forecast/1.0 (SLC Demand Planning internal tool; pull_ved.py)'
VALID = ('V', 'E', 'D')


def _open(opener, url, path, payload=None):
    data = json.dumps(payload).encode('utf-8') if payload is not None else None
    req = urllib.request.Request(url.rstrip('/') + path, data=data,
                                 method='POST' if data else 'GET',
                                 headers={'content-type': 'application/json', 'User-Agent': UA,
                                          'Accept': 'application/json'})
    try:
        with opener.open(req, timeout=120) as r:
            return json.loads(r.read().decode('utf-8') or '{}')
    except urllib.error.HTTPError as e:
        body = e.read().decode('utf-8', 'replace')
        if e.code == 403 and '1010' in body:
            raise SystemExit('❌ Cloudflare บล็อกที่ชั้นขอบ (error 1010) — คำขอไม่ได้ประกาศ User-Agent')
        raise SystemExit(f'❌ {path} ตอบ {e.code}: {body[:300]}')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--url', default=os.environ.get('DP_URL', DEFAULT_URL))
    ap.add_argument('--pin', default=os.environ.get('DP_PIN'))
    ap.add_argument('--out', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ved.json'))
    a = ap.parse_args()
    if not a.pin:
        raise SystemExit('❌ ต้องใส่ PIN: python pull_ved.py --pin XXXXXX (หรือตั้ง environment variable DP_PIN)')

    cj = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
    me = _open(opener, a.url, '/api/login', {'pin': a.pin})
    print(f"เข้าสู่ระบบเป็น: {me.get('team')} ({me.get('role')})")
    j = _open(opener, a.url, '/api/items?all=1')
    items = j.get('items') if isinstance(j, dict) else j
    if not isinstance(items, list):
        raise SystemExit('❌ /api/items ตอบรูปแบบที่ไม่รู้จัก')

    out, n = {}, 0
    for it in items:
        v = str(((it.get('s') or {}).get('ved') or '')).strip().upper()[:1]
        if v not in VALID:
            continue
        code = str(it.get('code') or '').strip()
        if not code:
            continue
        co = str(it.get('company') or 'SLC')
        # รหัสเดียวอาจมีหลาย whs — VED ตั้งเป็นระดับรหัส ค่าเดียวกันอยู่แล้ว · V ชนะเสมอถ้าขัดกัน
        prev = out.setdefault(co, {}).get(code)
        out[co][code] = 'V' if 'V' in (prev or '', v) else v
        n += 1

    out['_pulled_at'] = datetime.now().strftime('%Y-%m-%d %H:%M')
    out['_source'] = a.url + ' /api/items (settings_json.ved ที่ทีมตั้งในเว็บ dp)'
    json.dump(out, open(a.out, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    for co, m in out.items():
        if co.startswith('_'):
            continue
        vv = sum(1 for x in m.values() if x == 'V')
        print(f'  {co}: {len(m):,} SKU มี VED (Vital {vv:,})')
    if not n:
        print('⚠ ยังไม่มีใครตั้ง VED ใน dp เลย — equilibrium จะถอยไปใช้ k ตามชั้น ABC อย่างเดียว')
    print(f'เขียน {a.out} แล้ว')
    return 0


if __name__ == '__main__':
    sys.exit(main())
