# -*- coding: utf-8 -*-
"""ส่งออกผลทดสอบย้อนหลัง "รายสินค้า × รายเดือน" ให้เว็บ dp เอาไปโชว์

    python export_backtest_detail.py
    python export_backtest_detail.py --out "..\\demand-planning-dashboard\\dp\\public\\data\\backtest_detail.json"

ทำไมต้องมีไฟล์นี้ (19 ก.ย. 2569)
--------------------------------
`metrics.json` เก็บแค่ "ความแม่นเฉลี่ยรายเดือน" เป็นเปอร์เซ็นต์ — ดูแล้วไม่เห็นภาพว่าเกิดอะไรขึ้นจริง
เจ้าของถามตรงๆ ว่า *"มีที่บอก Actual vs AI ไหม เช่น Actual เดือน 7 คือ 70 ai ได้ 68 ค่าเฉลี่ยเดิม 60"*
→ ตัวเลขดิบพวกนั้นอยู่ใน `bt_final.pkl` อยู่แล้ว (ผลของ run_backtest.py) แค่ไม่เคยถูกส่งออกมา

ไฟล์ที่ได้เอาไปวางที่ `dp/public/data/backtest_detail.json` แล้ว deploy — หน้าเว็บอ่านตรงจากไฟล์นิ่ง
**ไม่แตะฐานข้อมูล D1 เลย** (1,239 SKU × 7 เดือน = 8,673 แถว ถ้ายัดลง D1 จะชนโควตาอ่านทันที)

คอลัมน์ที่ใช้จาก bt_final.pkl
-----------------------------
| ในไฟล์ | คืออะไร                                   |
|--------|-------------------------------------------|
| `y`    | **ของจริงที่ใช้ไปเดือนนั้น** (actual)      |
| `p50`  | ค่าที่โมเดลทาย — ตัวที่ dp ใช้จริง          |
| `naive`| เดาว่าเดือนหน้า = เดือนนี้ (เส้นฐาน)        |
| `avg12`| เฉลี่ย 12 เดือน (สูตรเดิมของ dp)           |
| `ma3_b`| เฉลี่ย 3 เดือน                             |

⚠️ ชื่อสินค้าไม่ได้ใส่มาในไฟล์นี้โดยตั้งใจ — หน้าเว็บมีรายชื่อ SKU อยู่แล้ว (`S.items`)
   จับคู่ด้วยรหัสเอาเองได้ ทำให้ไฟล์เล็กลงมากและชื่อไม่มีวันไม่ตรงกับหน้าอื่น
"""
import argparse, json, math, os, pathlib, sys

HERE = pathlib.Path(__file__).resolve().parent
DEFAULT_OUT = HERE.parent / 'demand-planning-dashboard' / 'dp' / 'public' / 'data' / 'backtest_detail.json'

def r(v, nd=1):
    """ปัดทศนิยมและตัด -0.0 ออก · ค่าที่ไม่ใช่ตัวเลขคืน None"""
    try:
        f = float(v)
    except (TypeError, ValueError):
        return None
    if math.isnan(f) or math.isinf(f):
        return None
    x = round(f, nd)
    return int(x) if x == int(x) else x

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--pkl', default=str(HERE / 'bt_final.pkl'))
    ap.add_argument('--out', default='', help='ไม่ใส่ = SLC → backtest_detail.json · บริษัทอื่น → backtest_detail_<company>.json ในโฟลเดอร์ dp/public/data')
    ap.add_argument('--company', default='', help='บริษัทของผลรอบนี้ · ไม่ใส่ = อ่านจาก bt_final.company (run_all.py เขียนให้) → DP_COMPANY → SLC')
    ap.add_argument('--force', action='store_true', help='ยอมส่งออกแม้บริษัทที่ระบุไม่ตรงกับ bt_final.company')
    a = ap.parse_args()

    # 3 ต.ค. 2569: กันเอาผลของ Lumie ไปติดป้าย SLC (bt_final.pkl เป็นไฟล์กลาง รอบหลังเขียนทับรอบก่อน)
    mark_p = HERE / 'bt_final.company'
    mark = mark_p.read_text(encoding='utf-8').strip() if mark_p.exists() else ''
    company = (a.company or mark or os.environ.get('DP_COMPANY', '') or 'SLC').strip()
    if mark and mark.lower() != company.lower() and not a.force:
        sys.exit(f"❌ bt_final.pkl ตอนนี้เป็นผลของ {mark} แต่สั่งส่งออกเป็น {company}\n"
                 f"   รัน run_all.py ของ {company} ก่อน (ตั้ง DP_SOURCE/DP_COMPANY) หรือใส่ --force ถ้าแน่ใจ")
    a.company = company
    if not a.out:
        a.out = str(DEFAULT_OUT if company.upper() == 'SLC' else DEFAULT_OUT.with_name(f'backtest_detail_{company.lower()}.json'))

    try:
        import pandas as pd
    except ImportError:
        sys.exit('❌ ต้องมี pandas: pip install pandas')

    pkl = pathlib.Path(a.pkl)
    if not pkl.exists():
        sys.exit(f'❌ ไม่พบ {pkl} — รัน python run_backtest.py (หรือ run_all.py) ก่อน')

    d = pd.read_pickle(pkl)
    need = ['key', 'origin', 'y', 'p50', 'naive', 'avg12', 'ma3_b']
    miss = [c for c in need if c not in d.columns]
    if miss:
        sys.exit(f'❌ ไฟล์นี้ไม่มีคอลัมน์ {miss} — อาจเป็น bt_final.pkl คนละรุ่น')

    months = sorted(x for x in d['origin'].dropna().unique())
    midx = {m: i for i, m in enumerate(months)}
    n = len(months)

    rows = {}
    for rec in d[need].itertuples(index=False):
        key, origin = rec[0], rec[1]
        if origin not in midx or not isinstance(key, str):
            continue
        whs, _, code = key.partition('|')
        if not code:
            whs, code = '', key
        e = rows.get(key)
        if e is None:
            e = rows[key] = {'w': whs, 'c': code,
                             'y': [None] * n, 'p': [None] * n, 'n': [None] * n, 'a': [None] * n, 'm3': [None] * n}
        i = midx[origin]
        e['y'][i] = r(rec[2], 0)      # ของจริงเป็นจำนวนชิ้น ไม่ต้องมีทศนิยม
        e['p'][i] = r(rec[3])
        e['n'][i] = r(rec[4], 0)
        e['a'][i] = r(rec[5])
        e['m3'][i] = r(rec[6])

    out = {
        '_meta': {
            'src': 'ml/bt_final.pkl', 'company': a.company, 'months': n, 'skus': len(rows),
            'note': 'ผลทดสอบย้อนหลังรายสินค้า×รายเดือน · y=ของจริง p=โมเดล(p50) n=เดาว่าเท่าเดือนก่อน a=เฉลี่ย12เดือน m3=เฉลี่ย3เดือน',
        },
        'months': months,
        'skus': sorted(rows.values(), key=lambda e: e['c']),
    }
    dest = pathlib.Path(a.out)
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    kb = dest.stat().st_size / 1024
    print(f'✅ เขียน {dest}')
    print(f'   {len(rows):,} SKU × {n} เดือน ({months[0]} – {months[-1]}) · {kb:,.0f} KB')
    print('   เว็บ dp อ่านไฟล์นี้ตรงๆ — กด F5 ที่หน้าเว็บก็เห็นผลรอบใหม่ (ไม่ต้อง deploy · 3 ต.ค. 2569)')

if __name__ == '__main__':
    main()
