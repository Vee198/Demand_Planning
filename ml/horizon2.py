# -*- coding: utf-8 -*-
"""พยากรณ์ล่วงหน้า 2 เดือน (เดือนถัดจากเดือนที่ dp ใช้อยู่) — 26 ต.ค. 2569

เจ้าของ: "อยากให้เพิ่ม Feature Forecast ล่วงหน้า 1 เดือน เช่นตอนนี้ ต.ค. ก็ Forecast ล่วงหน้าไปเลย"
→ เลือก "ทายเดือนถัดไปด้วย": ตอนนี้ข้อมูลปิดถึง ก.ย. · เดือนที่ 1 = ต.ค. (ตัวเดิม fc_next) · เดือนที่ 2 = พ.ย. (fc_next2)

วิธี = **direct** (ไม่ใช่เอาค่าที่ทายเดือนที่ 1 ไปป้อนต่อ ซึ่งความคลาดเคลื่อนจะทบกัน):
  เทรนชุดใหม่ที่ "ฟีเจอร์ทุกตัวที่มาจากประวัติ" ถูกเลื่อนไปอีก 1 เดือน → ตอนทาย y(t) โมเดลเห็นข้อมูลถึง t−2 เท่านั้น
  = สถานการณ์จริงของการทายเดือนที่ 2 (รู้ยอดถึง ก.ย. ทาย พ.ย.)
  moy / wd (เดือนในปี / วันทำงาน) เป็นของเดือนเป้าหมาย · คุณสมบัติสินค้า (lt, class, คลัง ฯลฯ) คงเดิม
  naive ของ fit_predict (te['lag1']) จึงกลายเป็น "ยอดเมื่อ 2 เดือนก่อน" เอง — ถูกต้องสำหรับ horizon 2

ใช้ใน forecast.py (คอลัมน์ month2 / forecast_month2) และ exp_h2.py (ทดสอบย้อนหลังความแม่นเดือนที่ 2)
"""
import numpy as np, pandas as pd

STATIC = {'lt', 'is_auto_po', 'whs', 'cls_letter', 'prefix', 'uom', 'moy', 'wd'}
JO = ('jo_lines', 'jo_n', 'jo_days', 'jo_qty')


def dyn_cols(feats):
    """ฟีเจอร์ที่มาจากประวัติการใช้ (ต้องเลื่อน) = ทุกตัวใน FEATS ที่ไม่ใช่คุณสมบัติคงที่/ปฏิทิน"""
    return [c for c in feats if c not in STATIC]


def h2_frame(long, feats):
    """ชุดเทรน horizon 2: ฟีเจอร์ประวัติของแถว t = ค่าของแถว t−1 (ภายใน SKU เดียวกัน)"""
    d = long.sort_values(['key', 't']).reset_index(drop=True).copy()
    g = d.groupby('key')
    for c in dyn_cols(feats):
        if c in d.columns:
            d[c] = g[c].shift(1)
    return d


def _features(d):
    """สูตรเดียวกับ panel.build() ส่วน lag / rolling (ต้องแก้คู่กันถ้า panel เปลี่ยน)"""
    d = d.sort_values(['key', 't']).reset_index(drop=True)
    g = d.groupby('key')['y']
    for L in (1, 2, 3, 6, 12):
        d[f'lag{L}'] = g.shift(L)
    d['ylag'] = g.shift(1)
    R = lambda w, fn, mp=1: d.groupby('key')['ylag'].rolling(w, min_periods=mp).agg(fn).reset_index(level=0, drop=True)
    for W in (3, 6, 12):
        d[f'ma{W}'] = R(W, 'mean')
        d[f'sd{W}'] = R(W, 'std', 2)
    d['nz6'] = d.groupby('key')['ylag'].rolling(6, min_periods=1).apply(lambda v: (v > 0).mean()).reset_index(level=0, drop=True)
    d['nz12'] = d.groupby('key')['ylag'].rolling(12, min_periods=1).apply(lambda v: (v > 0).mean()).reset_index(level=0, drop=True)
    d['max6'] = R(6, 'max')
    d['trend36'] = d['ma3'] / d['ma6'].replace(0, np.nan)
    d['trend612'] = d['ma6'] / d['ma12'].replace(0, np.nan)
    d['cv6'] = d['sd6'] / d['ma6'].replace(0, np.nan)

    def gap(v):
        out, last = [], np.nan
        for i, x in enumerate(v):
            out.append(np.nan if np.isnan(last) else i - last)
            if x > 0:
                last = i
        return out
    d['gap'] = d.groupby('key')['y'].transform(lambda s: pd.Series(gap(np.nan_to_num(s.values, nan=0.0)), index=s.index))
    for c in JO:
        if c in d.columns:
            d[f'{c}_l1'] = d.groupby('key')[c].shift(1)
            d[f'{c}_l3'] = d.groupby('key')[f'{c}_l1'].rolling(3, min_periods=1).mean().reset_index(level=0, drop=True)
    return d


def future_row(long, closed):
    """ฟีเจอร์ของ "เดือนถัดจากเดือนล่าสุดที่ปิด" (T+1) คิดใหม่ทั้งชุดจากประวัติจริงถึงเดือน T
    = แถวที่ใช้ทายเดือนที่ 2 ด้วยชุดเทรน h2_frame · moy/wd ตั้งเป็นเดือน T+2 (เดือนเป้าหมาย)"""
    T = long['t'].max()
    base = long[['key', 't', 'm', 'y'] + [c for c in JO if c in long.columns]].copy()
    last = long[long['t'] == T].copy()
    fut = last[['key']].copy()
    fut['t'] = T + 1
    fut['m'] = str(pd.Period(closed[-1], 'M') + 1)
    fut['y'] = np.nan
    for c in JO:
        if c in base.columns:
            fut[c] = np.nan
    ext = _features(pd.concat([base, fut], ignore_index=True))
    x = ext[ext['t'] == T + 1].set_index('key')
    out = last.set_index('key').copy()
    for c in x.columns:
        if c in ('t', 'm', 'y'):
            continue
        if c in out.columns or c.startswith(('lag', 'ma', 'sd', 'nz', 'max', 'trend', 'cv', 'gap', 'jo_')):
            out[c] = x[c]
    m2 = pd.Period(closed[-1], 'M') + 2
    out['m'] = str(m2)
    out['moy'] = m2.month
    out['wd'] = int(np.busday_count(f'{m2}-01', (m2.end_time + pd.Timedelta(days=1)).strftime('%Y-%m-%d')))
    out['t'] = T + 2
    out = out.reset_index()
    for c in ('whs', 'cls_letter', 'prefix', 'uom'):
        if c in long.columns and str(long[c].dtype) == 'category':
            out[c] = pd.Categorical(out[c].astype(str), categories=long[c].cat.categories)
    return out, m2
