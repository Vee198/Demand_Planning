# -*- coding: utf-8 -*-
"""growth.py — จำนวนสาขาและยอดขายรายเดือนต่อบริษัท (SLC / LUMIE) จากโปรเจกต์ Daily_sale

ทำไมต้องมี (18 ก.ย. 2569): เจ้าของทักว่า Lumie ขยายจาก 2 เป็น 4 สาขา แต่ข้อมูลที่โมเดลเรียนรู้
เป็นข้อมูลตอนมีสาขาน้อยกว่า → ค่าพยากรณ์จะต่ำกว่าความจริงอย่างเป็นระบบ
ไฟล์นี้สร้าง "ดัชนีกิจกรรมของเครือข่าย" ไว้ใช้ 2 อย่าง
  ① เป็นตัวคูณปรับค่าพยากรณ์เวลาจำนวนสาขาเปลี่ยนไปจากช่วงที่โมเดลเรียนรู้ (ดู forecast.py)
  ② ไว้เฝ้าดูว่าเครือข่ายโตหรือหดเทียบกับช่วงที่เทรน — เตือนก่อนที่ค่าพยากรณ์จะเพี้ยนเงียบๆ

รัน:  python growth.py            → เขียน branch_activity.csv + พิมพ์สรุปให้อ่าน

⚠️ **ห้ามใช้ parquet** — เครื่องเจ้าของมี AppLocker ที่บล็อก pyarrow (ดู CLAUDE.md)
   ไล่หาแหล่งข้อมูลตามลำดับนี้ ตัวไหนอ่านได้ก่อนใช้ตัวนั้น:
     1) Daily_sale/data/combined/daily_sales_all.csv   (ครบที่สุด · อ่านทีละก้อนเพราะไฟล์ใหญ่ ~250 MB)
     2) Daily_sale/data/combined/daily_sales_*.csv     (สแนปช็อตรวมรายรอบ)
     3) Daily_sale/data/raw_sales_*.csv                (ไฟล์ดิบรายสัปดาห์ — SLC เท่านั้น)
     4) Daily_sale/data/combined/sales_master.parquet  (ลองท้ายสุด ถ้าเครื่องนั้นอ่าน parquet ได้)
"""
from __future__ import annotations

import glob
import os

import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'branch_activity.csv')
MIN_MONTHS = 6      # เดือนที่ปิดแล้วขั้นต่ำ ก่อนจะยอมคิดตัวคูณให้อัตโนมัติ

# โฟลเดอร์ Daily_sale — เดาจากโครงสร้างโปรเจกต์ของเจ้าของ · ทับได้ด้วย env DP_SALES
# 26 ต.ค. 2569: เครื่องใหม่ (Desktop\SLC\vee_Backup\Project) ข้อมูลยอดขายอยู่ที่ Project\Sale_Partner\data\combined\daily_sales_all.parquet
#   (เจ้าของระบุเอง) · เครื่องนี้อ่าน parquet ได้ (Rawsale_Query.py ใช้อยู่) — ข้อห้าม parquet ด้านบนเป็นของเครื่องเก่าที่มี AppLocker
SALES_DIRS = ['../../../Sale_Partner', '../../Sale_Partner', '../../Daily_sale', '../../../Daily_sale', '../Daily_sale']

# ชื่อคอลัมน์ต่างกันตามชนิดไฟล์ — map ให้เป็นชุดเดียว (group, date, branch, amount)
SCHEMAS = [
    {'group': 'source_group', 'date': 'std_date',    'branch': 'std_branch', 'amount': 'std_amount'},   # combined
    {'group': 'source_group', 'date': 'receiptdate', 'branch': 'branchname', 'amount': 'totalamount'},  # raw รายสัปดาห์
    {'group': 'std_group',    'date': 'std_date',    'branch': 'std_branch', 'amount': 'std_amount'},   # parquet
]
# ถ้าไม่ตรงชุดไหนเลย ลองจับคู่ทีละช่องจากชื่อที่พบบ่อย (26 ต.ค. 2569 — daily_sales_all.parquet ของ Sale_Partner)
ALIASES = {'group': ['source_group', 'std_group', 'company', 'source'],
           'date': ['std_date', 'date', 'receiptdate', 'receipt_date', 'sale_date'],
           'branch': ['std_branch', 'branchname', 'branch_name', 'branch', 'branch_code', 'branchcode'],
           'amount': ['std_amount', 'gross_amount', 'totalamount', 'total_amount', 'amount', 'net_amount']}


def sales_dir() -> str:
    f = os.environ.get('DP_SALES_FILE', '').strip()
    if f and os.path.isfile(f):
        return os.path.dirname(f)
    p = os.environ.get('DP_SALES', '').strip()
    if p and os.path.isdir(p):
        return p
    for d in SALES_DIRS:
        full = os.path.normpath(os.path.join(HERE, d))
        if os.path.isdir(os.path.join(full, 'data')):
            return full
    raise SystemExit(
        "\n❌ หาโฟลเดอร์ Daily_sale ไม่เจอ\n"
        f"   ลองหาจาก: {[os.path.normpath(os.path.join(HERE, d)) for d in SALES_DIRS]}\n"
        "   วิธีแก้: สั่ง  $env:DP_SALES_FILE='C:\\...\\daily_sales_all.parquet'  (หรือ DP_SALES=<โฟลเดอร์ที่มี data>) ก่อนรัน\n")


def _pick_schema(cols) -> dict | None:
    cs = set(cols)
    for sc in SCHEMAS:
        if set(sc.values()) <= cs:
            return sc
    low = {str(c).lower(): c for c in cols}
    sc = {k: next((low[a] for a in v if a in low), None) for k, v in ALIASES.items()}
    if all(sc.values()):
        return sc
    print(f"    (คอลัมน์ในไฟล์: {', '.join(map(str, list(cols)[:40]))} — ไม่พบ {[k for k, v in sc.items() if not v]})")
    return None


def _tidy(df: pd.DataFrame, sc: dict) -> pd.DataFrame:
    out = df[[sc['group'], sc['date'], sc['branch'], sc['amount']]].copy()
    out.columns = ['company', 'date', 'branch', 'amount']
    out['company'] = out['company'].astype(str).str.upper().str.strip()
    out['m'] = pd.to_datetime(out['date'], errors='coerce').dt.to_period('M').astype(str)
    out['amount'] = pd.to_numeric(out['amount'], errors='coerce').fillna(0.0)
    return out[out['m'].notna() & (out['m'] != 'NaT')]


def _from_csv(path: str, chunk: int = 300_000) -> pd.DataFrame | None:
    head = pd.read_csv(path, nrows=5)
    sc = _pick_schema(head.columns)
    if not sc:
        return None
    cols = list(sc.values())
    parts = []
    for ch in pd.read_csv(path, usecols=cols, chunksize=chunk, low_memory=False):
        parts.append(_tidy(ch, sc))
    return pd.concat(parts, ignore_index=True) if parts else None


def _from_parquet(path: str) -> pd.DataFrame | None:
    try:                                       # อ่านเฉพาะคอลัมน์ที่ใช้ (ไฟล์ใหญ่)
        import pyarrow.parquet as pq
        cols = pq.ParquetFile(path).schema.names
    except Exception:                          # noqa: BLE001
        cols = list(pd.read_parquet(path).columns)
    sc = _pick_schema(cols)
    if not sc:
        return None
    raw = pd.read_parquet(path, columns=list(dict.fromkeys(sc.values())))
    return _tidy(raw, sc)


def load_monthly() -> tuple[pd.DataFrame, dict]:
    """อ่าน **ทุกแหล่งที่อ่านได้** แล้วเลือกให้ดีที่สุด *แยกรายบริษัท*

    ทำไมต้องเลือกรายบริษัท (18 ก.ย. 2569): บนเครื่องเจ้าของ ไฟล์ csv รายสัปดาห์มีแต่ SLC
    ส่วนข้อมูล LUMIE อยู่ใน sales_master.parquet เท่านั้น — ถ้าเลือกแหล่งเดียวทั้งก้อน LUMIE จะหายไปเงียบๆ
    บริษัทไม่ทับกันข้ามแหล่ง จึงเลือกแยกได้อย่างปลอดภัย ไม่มีการนับซ้ำ
    """
    d = sales_dir()
    cands: list[tuple[str, str]] = []
    p_all = os.path.join(d, 'data', 'combined', 'daily_sales_all.csv')
    if os.path.exists(p_all):
        cands.append(('daily_sales_all.csv', p_all))
    for p in sorted(glob.glob(os.path.join(d, 'data', 'combined', 'daily_sales_2*.csv')), reverse=True)[:1]:
        cands.append(('daily_sales_<รอบล่าสุด>.csv', p))
    cands.append(('raw_sales_*.csv (รายสัปดาห์)', os.path.join(d, 'data', 'raw_sales_*.csv')))
    p_dpq = os.environ.get('DP_SALES_FILE', '').strip() or os.path.join(d, 'data', 'combined', 'daily_sales_all.parquet')
    if os.path.exists(p_dpq):
        cands.insert(0, (os.path.basename(p_dpq), p_dpq))
    p_pq = os.path.join(d, 'data', 'combined', 'sales_master.parquet')
    if os.path.exists(p_pq):
        cands.append(('sales_master.parquet', p_pq))

    per_source: dict[str, pd.DataFrame] = {}
    for label, path in cands:
        try:
            if '*' in path:
                files = sorted(glob.glob(path))
                parts = [x for x in (_from_csv(f) for f in files) if x is not None and len(x)]
                df = pd.concat(parts, ignore_index=True) if parts else None
            elif path.endswith('.parquet'):
                df = _from_parquet(path)
            else:
                df = _from_csv(path)
        except Exception as e:                                        # noqa: BLE001
            print(f"  · {label}: อ่านไม่ได้ ({str(e)[:90]})")
            continue
        if df is None or df.empty:
            print(f"  · {label}: ไม่มีคอลัมน์ที่ต้องใช้ ข้ามไป")
            continue
        m = monthly(df)
        per_source[label] = m
        got = ' · '.join(f"{c} {len(g)} เดือน (ถึง {g['m'].max()})" for c, g in m.groupby('company'))
        print(f"  · {label}: {got}")
    if not per_source:
        raise SystemExit(
            f"\n❌ อ่านข้อมูลยอดขายใน {d} ไม่ได้เลยสักไฟล์\n"
            "   ต้องมีอย่างน้อย 1 ใน: data\\combined\\daily_sales_all.csv · data\\raw_sales_*.csv · "
            "data\\combined\\sales_master.parquet\n")

    best: dict[str, tuple[str, pd.DataFrame]] = {}
    for label, m in per_source.items():
        for co, g in m.groupby('company'):
            cur = best.get(co)
            # เลือกแหล่งที่มีเดือนมากที่สุด · เท่ากันเอาแหล่งที่ข้อมูลใหม่กว่า
            if cur is None or (len(g), g['m'].max()) > (len(cur[1]), cur[1]['m'].max()):
                best[co] = (label, g)
    used = {co: lab for co, (lab, _) in best.items()}
    return pd.concat([g for _, g in best.values()], ignore_index=True).sort_values(['company', 'm']), used


def monthly(df: pd.DataFrame) -> pd.DataFrame:
    t = (df.groupby(['company', 'm'])
           .agg(branches=('branch', 'nunique'), revenue=('amount', 'sum'), bills=('amount', 'size'))
           .reset_index().sort_values(['company', 'm']))
    return t


def summarize(t: pd.DataFrame, train_months: list[str] | None = None, recent: int = 3) -> dict:
    """เทียบ "ตอนนี้" กับ "ช่วงที่โมเดลเรียนรู้" ต่อบริษัท

    train_months = เดือนที่โมเดลใช้เทรน (ถ้าไม่ส่งมา ใช้ทุกเดือนยกเว้น `recent` เดือนล่าสุด)
    เดือนล่าสุดในข้อมูลมักยังไม่ปิด (ดึงมาถึงกลางเดือน) จึงตัดทิ้งเสมอ ไม่เอามาคิดตัวคูณ
    """
    out = {}
    for co, sub in t.groupby('company'):
        sub = sub.sort_values('m')
        # ต้องมีเดือนที่ปิดแล้วอย่างน้อย 6 เดือนถึงจะคิดตัวคูณอัตโนมัติได้
        # ไม่งั้นจะได้ตัวเลขไร้สาระ เช่น LUMIE ที่เดือนแรกเปิดได้ครึ่งเดือน ยอดขาย 0.02 ลบ.
        # → ตัวคูณยอดขายพุ่งเป็น ×146 ซึ่งเอาไปใช้ไม่ได้เลย **ต้องให้คนตั้งเอง**
        if len(sub) - 1 < MIN_MONTHS:
            out[co] = {'months': int(len(sub)),
                       'note': f'มีเดือนที่ปิดแล้วแค่ {max(0, len(sub)-1)} เดือน (ต้องการ {MIN_MONTHS}) '
                               '— คิดตัวคูณอัตโนมัติไม่ได้ ให้ตั้งเองใน growth_override.json'}
            continue
        closed = sub.iloc[:-1]                      # ตัดเดือนล่าสุดที่ยังไม่ปิด
        now = closed.tail(recent)
        base = closed[closed['m'].isin(train_months)] if train_months else closed.iloc[:-recent]
        if base.empty:
            base = closed.iloc[:max(1, len(closed) - recent)]
        f_br = float(now['branches'].mean() / base['branches'].mean()) if base['branches'].mean() else None
        f_rev = float(now['revenue'].mean() / base['revenue'].mean()) if base['revenue'].mean() else None
        out[co] = {
            'months': int(len(sub)),
            'months_used': f"{closed['m'].iloc[0]} → {closed['m'].iloc[-1]}",
            'branches_base': round(float(base['branches'].mean()), 1),
            'branches_now': round(float(now['branches'].mean()), 1),
            'factor_branches': None if f_br is None else round(f_br, 3),
            'revenue_base_mb': round(float(base['revenue'].mean()) / 1e6, 1),
            'revenue_now_mb': round(float(now['revenue'].mean()) / 1e6, 1),
            'factor_revenue': None if f_rev is None else round(f_rev, 3),
        }
    return out


def main():
    print("แหล่งข้อมูลยอดขายที่อ่านได้:")
    t, used = load_monthly()
    t.to_csv(OUT, index=False, encoding='utf-8-sig')
    print(f"\nเขียนไฟล์แล้ว: {OUT}  ({len(t)} แถว)")
    print("ใช้แหล่งไหนกับบริษัทไหน: " + " · ".join(f"{c} ← {l}" for c, l in used.items()) + "\n")
    for co, sub in t.groupby('company'):
        s = sub.copy()
        s['ยอดขาย(ลบ.)'] = (s['revenue'] / 1e6).round(1)
        print(f"===== {co} =====")
        print(s[['m', 'branches', 'ยอดขาย(ลบ.)', 'bills']].tail(14).to_string(index=False))
        print()
    print("=== เทียบ 3 เดือนล่าสุด กับช่วงก่อนหน้า (เดือนล่าสุดที่ยังไม่ปิดถูกตัดทิ้งแล้ว) ===")
    for co, v in summarize(t).items():
        if v.get('note'):
            print(f"  {co}: {v['note']} (มี {v['months']} เดือน)")
            continue
        print(f"  {co}: สาขา {v['branches_base']} → {v['branches_now']} (×{v['factor_branches']}) · "
              f"ยอดขาย {v['revenue_base_mb']} → {v['revenue_now_mb']} ลบ. (×{v['factor_revenue']})")
    print("\nเอาไปใช้ต่อ: forecast.py จะอ่านไฟล์นี้เอง · ปรับตัวคูณด้วยมือได้ที่ growth_override.json")


if __name__ == '__main__':
    main()
