# -*- coding: utf-8 -*-
"""ส่งค่าพยากรณ์จาก forecast_next_month.csv ขึ้นเว็บ dp

  python push_to_dp.py --pin 111111
  python push_to_dp.py --url http://127.0.0.1:8787 --pin 111111 --dry

dp เก็บค่าที่ส่งเข้าไปเป็น **คอลัมน์แยก** (fc_next / fc_mult / fc_abc / fc_seg) ไม่ทับข้อมูลเดิม
จะมีผลกับการคำนวณก็ต่อเมื่อเปิดสวิตช์ "ใช้ค่าพยากรณ์" ที่หน้า "ตั้งค่า" ของเว็บเท่านั้น

⚠️ ห้าม hardcode PIN ลงไฟล์นี้ — ส่งผ่าน --pin หรือ environment variable DP_PIN
"""
import argparse, csv, json, os, sys, urllib.request, urllib.error, http.cookiejar
from datetime import date

DEFAULT_URL = "http://localhost:8787"   # 30/09/2026: dp รันในเครื่องแล้ว (เดิม https://demand-planning.vee-vs.workers.dev)
CHUNK = 200
# ⚠️ Cloudflare หน้า workers.dev บล็อก User-Agent ปริยายของ urllib ("Python-urllib/3.x")
#    ด้วย error code 1010 ตั้งแต่ชั้นขอบ ยังไม่ทันถึงโค้ดของ dp เลย
#    ทดสอบแล้ว: Python-urllib → 403 · แต่ UA ที่มีชื่อเครื่องมือ / requests / curl → ผ่านปกติ
#    จึงต้องประกาศชื่อเครื่องมือของเราเองทุก request (ไม่ได้ปลอมเป็นเบราว์เซอร์ แค่บอกว่าใครเรียก)
UA = "DP-Forecast/1.0 (SLC Demand Planning internal tool; push_to_dp.py)"

def post(opener, url, path, payload):
    req = urllib.request.Request(url.rstrip('/') + path, method='POST',
                                 data=json.dumps(payload).encode('utf-8'),
                                 headers={'content-type': 'application/json', 'User-Agent': UA,
                                          'Accept': 'application/json'})
    try:
        with opener.open(req, timeout=60) as r:
            return json.loads(r.read().decode('utf-8') or '{}')
    except urllib.error.HTTPError as e:
        body = e.read().decode('utf-8', 'replace')
        if e.code == 403 and '1010' in body:
            raise SystemExit("❌ Cloudflare บล็อกที่ชั้นขอบ (error 1010) — แปลว่าคำขอไม่ได้ประกาศชื่อเครื่องมือ\n"
                             "   ปกติสคริปต์นี้ส่ง User-Agent ให้แล้ว ถ้ายังเจอ แปลว่าใช้ไฟล์เวอร์ชันเก่า\n"
                             "   ให้เช็คว่าในไฟล์มีบรรทัด  UA = \"DP-Forecast/1.0 ...\"  อยู่")
        raise SystemExit(f"❌ {path} ตอบ {e.code}: {body[:300]}")

def _f(v):
    try:
        x = float(v)
        return None if x != x else x          # NaN → None
    except (TypeError, ValueError):
        return None

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--url', default=os.environ.get('DP_URL', DEFAULT_URL))
    ap.add_argument('--pin', default=os.environ.get('DP_PIN'))
    ap.add_argument('--csv', default='forecast_next_month.csv')
    ap.add_argument('--company', default='')
    ap.add_argument('--month', default='')
    ap.add_argument('--dry', action='store_true', help='อ่านไฟล์แล้วสรุปให้ดู ไม่ส่งจริง')
    a = ap.parse_args()

    rows = []
    row_co = []
    csv_companies = set()
    csv_months = set()
    csv_months2 = set()
    with open(a.csv, encoding='utf-8-sig') as f:
        for r in csv.DictReader(f):
            code = (r.get('code') or '').strip()
            if not code:
                continue
            if r.get('company'):
                csv_companies.add(r['company'].strip())
            if r.get('month'):
                csv_months.add(r['month'].strip()[:7])
            fc = r.get('forecast_next_month')
            row_co.append((r.get('company') or '').strip())
            rows.append({'code': code,
                         'fc_next': float(fc) if fc not in (None, '') else None,
                         'fc_mult': float(r['safety_multiplier']) if r.get('safety_multiplier') else None,
                         'abc': r.get('abc') or None,
                         'seg': r.get('seg') or None,
                         # 26 ต.ค. 2569: เดือนที่ 2 (forecast.py · horizon2.py) — ไม่มีคอลัมน์ = None (ไฟล์เก่า)
                         'fc_next2': _f(r.get('forecast_month2')),
                         # 2 พ.ย. 2569: จุดดุลยภาพ (equilibrium_run.py เติมคอลัมน์ eq_json) — ไม่มีคอลัมน์/ว่าง = None
                         'eq': (json.loads(r['eq_json']) if (r.get('eq_json') or '').strip().startswith('{') else None)})
            if r.get('month2'):
                csv_months2.add(r['month2'].strip()[:7])
    if not rows:
        raise SystemExit(f"❌ ไม่พบข้อมูลใน {a.csv}")

    # ---- บริษัท: อ่านจากไฟล์เป็นหลัก ห้ามเดา ----
    # ⚠️ กับดักเดิม: --company มีค่าปริยายเป็น 'SLC' ถ้าลืมใส่ตอนรันของ Lumie
    #    ค่าพยากรณ์ของ Lumie จะถูกยัดทับรหัสของ SLC และ replace:true จะล้าง fc_* ของ SLC ทิ้งทั้งหมด
    #    ตอนนี้จึงอ่านคอลัมน์ company จาก CSV แล้วเทียบกับ --company ถ้าขัดกันให้หยุด
    if len(csv_companies) > 1:
        if not a.company:
            raise SystemExit(f"❌ ไฟล์นี้มีหลายบริษัทปนกัน ({', '.join(sorted(csv_companies))}) — ต้องระบุ --company")
        rows = [r for r, co in zip(rows, row_co) if co == a.company]
        if not rows:
            raise SystemExit(f"❌ ไม่มีแถวของบริษัท {a.company} ในไฟล์นี้")
    elif csv_companies:
        only = csv_companies.pop()
        if a.company and a.company != only:
            raise SystemExit(f"❌ สั่งส่งเป็นบริษัท '{a.company}' แต่ข้อมูลในไฟล์เป็นของ '{only}' ทั้งหมด\n"
                             f"   ถ้าตั้งใจจริงให้แก้คอลัมน์ company ในไฟล์ก่อน — ระบบไม่ยอมเดาให้\n"
                             f"   (ถ้าส่งผิดบริษัท replace:true จะล้างค่าพยากรณ์ของบริษัทนั้นทิ้งทั้งหมด)")
        a.company = only
    elif not a.company:
        raise SystemExit("❌ ไฟล์นี้ไม่มีคอลัมน์ company — ต้องระบุ --company เอง")

    # ---- เดือน: ไฟล์ชื่อ forecast_next_month = ค่าของ "เดือนถัดไป" เสมอ ----
    # ⚠️ เดิมค่าปริยายเป็น '' ทำให้ dp เก็บ fc_month เป็นค่าว่าง แล้วหน้า "เสนอซื้อ (AI)" ตัดทุกแถวทิ้งจนว่างทั้งหน้า
    # 4 ต.ค. 2569: forecast.py เขียนคอลัมน์ month (= เดือนล่าสุดที่ปิด + 1) แล้ว → ใช้ค่านั้นเป็นหลัก
    #   เคสจริง 2 ต.ค. 2569: ไฟล์เป็นค่าพยากรณ์เดือน ส.ค. (ข้อมูล Excel เก่า) แต่ถูกส่งเป็น --month 2026-10 → กระดานคะแนนจะเทียบผิดเดือน
    if len(csv_months) == 1:
        fm = csv_months.pop()
        if a.month and a.month[:7] != fm:
            raise SystemExit(f"❌ สั่งส่งเป็นเดือน {a.month} แต่ไฟล์นี้เป็นค่าพยากรณ์ของเดือน {fm}\n"
                             f"   (คอลัมน์ month ที่ forecast.py เขียน = เดือนล่าสุดที่ปิดในข้อมูล + 1)\n"
                             f"   ถ้าข้อมูลเก่า ให้รัน pull_from_dp.py แล้ว run_all.py ใหม่ก่อน · ไม่ต้องใส่ --month ระบบอ่านจากไฟล์เอง")
        a.month = fm
        cur = date.today().strftime('%Y-%m')
        if fm < cur:
            print(f"⚠ ค่าพยากรณ์ในไฟล์เป็นของเดือน {fm} ซึ่งผ่านไปแล้ว (เดือนนี้ {cur}) — ข้อมูลตั้งต้นยังไม่มีเดือนที่เพิ่งปิด")
            if not a.dry:
                try:
                    ok = input("   ยังจะส่งต่อไหม? พิมพ์ y แล้ว Enter เพื่อส่ง: ").strip().lower() == 'y'
                except EOFError:          # รันจากบอท/ไม่มีคนตอบ = ไม่ส่ง
                    ok = False
                if not ok:
                    raise SystemExit("ยกเลิก — รัน pull_from_dp.py แล้ว run_all.py ใหม่ก่อน")
    if not a.month:
        t = date.today()
        a.month = f"{t.year + (t.month == 12):04d}-{(t.month % 12) + 1:02d}"

    month2 = csv_months2.pop() if len(csv_months2) == 1 else ''
    n2 = sum(1 for r in rows if r.get('fc_next2') is not None)
    print(f"อ่าน {len(rows):,} SKU จาก {a.csv} · บริษัท {a.company} · เดือนพยากรณ์ {a.month}" + (f" · เดือนที่ 2 {month2} ({n2:,} SKU)" if month2 else ""))
    if a.dry:
        print(json.dumps(rows[:3], ensure_ascii=False, indent=2)); return
    if not a.pin:
        raise SystemExit("❌ ต้องใส่ PIN: python push_to_dp.py --pin XXXXXX  (หรือตั้ง environment variable DP_PIN)")

    cj = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
    me = post(opener, a.url, '/api/login', {'pin': a.pin})
    if me.get('role') != 'planner':
        raise SystemExit(f"❌ PIN นี้เป็นสิทธิ์ '{me.get('role')}' ซึ่งแก้ข้อมูลไม่ได้ — ต้องใช้ PIN ของทีม planner")
    print(f"เข้าสู่ระบบเป็น: {me.get('team')} ({me.get('role')})")

    sent = 0
    for i in range(0, len(rows), CHUNK):
        part = rows[i:i+CHUNK]
        last = i + CHUNK >= len(rows)
        r = post(opener, a.url, '/api/import/forecast', {
            'company': a.company, 'month': a.month, 'month2': month2, 'rows': part,
            'replace': i == 0, 'final': last,
            'totals': {'rows': len(rows)}, 'note': 'DP-Forecast · push_to_dp.py'})
        sent += r.get('rowsUpdated', 0)
        print(f"  ส่ง {min(i+CHUNK, len(rows)):>5}/{len(rows)}  (อัปเดตจริง {r.get('rowsUpdated',0)} แถว)")
    print(f"\n✅ เสร็จ — อัปเดต {sent:,} แถวใน dp")
    print("   ค่านี้ยัง**ไม่มีผลกับการคำนวณ** จนกว่าจะเปิดสวิตช์ที่หน้า 'ตั้งค่า' ของเว็บ dp")

if __name__ == '__main__':
    main()
