# -*- coding: utf-8 -*-
r"""
วิเคราะห์ผล backtest ตามกลุ่ม + วัดผลแบบ "ตัดสินใจซื้อ" (22 ต.ค. 2569) — อ่านอย่างเดียว ไม่แตะ bt_final.pkl / metrics.json / forecast

  ข้อ 2  แยกความแม่นตามกลุ่ม: Class (A/B/C…) · Auto-PO vs Non-Auto · ระดับความแกว่งของยอด (cv6)
         → บอกว่ากลุ่มไหน "ML ชนะสูตรง่ายจริง" กลุ่มไหน "ทายไม่ได้ ควรใช้ buffer/ROP แทน"
  ข้อ 3  วัดที่การตัดสินใจ: สมมติซื้อให้พอ = ค่าพยากรณ์ของเดือนนั้น → เทียบกับยอดจริง
         · ขาด (service level)   = 1 − Σ ยอดที่ขาด ÷ Σ ยอดจริง      · เดือน×SKU ที่ขาด (%)
         · เกิน (ของส่วนเกิน)    = Σ ยอดที่เกิน ÷ Σ ยอดจริง
         เทียบ: naive (เดือนก่อน) · avg12 (แบบที่ dp ใช้) · ml · p50 · q80 · q90 · q95
         → ดูว่าใช้ q80/q90 แทน p50 แล้วขาดน้อยลงเท่าไรโดยเกินเพิ่มเท่าไร (จุดคุ้มค่า)

รัน:  cd Demand_Planning\ml  →  python exp_segments.py [--engine=lightgbm|sklearn] [--save]
ต้องมี lightgbm หรือ scikit-learn (ถ้าไม่มี engine = simple จะไม่มี q80/q90 จริง → หยุดและบอก)
"""
import sys, warnings
warnings.filterwarnings('ignore')
import numpy as np, pandas as pd

import model, panel


def pick_engine():
    want = [a.split('=', 1)[1] for a in sys.argv if a.startswith('--engine=')]
    order = want or ['lightgbm', 'sklearn']
    for e in order:
        try:
            __import__('lightgbm' if e == 'lightgbm' else 'sklearn.ensemble')
        except Exception:
            continue
        model.ENGINE = e
        if e == 'sklearn' and model.HistGradientBoostingRegressor is None:
            from sklearn.ensemble import HistGradientBoostingRegressor as _H
            model.HistGradientBoostingRegressor = _H
        return e
    return None


def backtest(long):
    model.FEATS = list(panel.FEATS)
    closed = sorted(long['m'].unique()); n = len(closed)
    parts = []
    for o in range(max(2, n - 7), n):
        tr = long[(long['t'] < o) & (long['t'] > 0)]; te = long[long['t'] == o].copy()
        r = model.fit_predict(tr, te)
        for k, v in r.items():
            if k != 'gain':
                te[k] = v
        te['naive'] = te['lag1'].fillna(0); te['avg12'] = te['ma12'].fillna(0); te['origin'] = closed[o]
        parts.append(te)
    bt = pd.concat(parts, ignore_index=True)
    return bt[(bt['ma12'].fillna(0) > 0) | (bt['y'] > 0)].copy()


def acc(d, col):
    y = d['y'].to_numpy(float); f = d[col].to_numpy(float); s = y.sum()
    return (1 - np.abs(f - y).sum() / s) * 100 if s > 0 else np.nan


def decision(d, col):
    y = d['y'].to_numpy(float); f = d[col].to_numpy(float); s = y.sum()
    if s <= 0:
        return np.nan, np.nan, np.nan
    short = np.clip(y - f, 0, None); over = np.clip(f - y, 0, None)
    return (1 - short.sum() / s) * 100, ((short > 0) & (y > 0)).sum() / max((y > 0).sum(), 1) * 100, over.sum() / s * 100


def seg_table(d, key, title, min_rows=60):
    print(f"\n=== {title} ===")
    print(f"{'กลุ่ม':12}{'แถว':>7}{'naive':>8}{'avg12':>8}{'ml':>8}{'p50':>8}{'p50−naive':>11}  อ่านผล")
    rows = []
    for k, g in d.groupby(key, observed=True):
        if len(g) < min_rows:
            continue
        a = {c: acc(g, c) for c in ('naive', 'avg12', 'ml', 'p50')}
        gap = a['p50'] - a['naive']
        verdict = 'ML ชนะชัด' if gap >= 2 else ('ใกล้เคียง' if gap > -1 else 'สูตรง่ายดีกว่า')
        if a['p50'] < 60:
            verdict += ' · ทายยาก → ใช้ buffer/ROP'
        print(f"{str(k):12}{len(g):7,}{a['naive']:8.1f}{a['avg12']:8.1f}{a['ml']:8.1f}{a['p50']:8.1f}{gap:+11.1f}  {verdict}")
        rows.append({'seg': title, 'key': str(k), 'rows': len(g), **a, 'gap': gap})
    return rows


def main():
    eng = pick_engine()
    if not eng:
        raise SystemExit('⛔ ต้องมี lightgbm หรือ scikit-learn ก่อน:  pip install lightgbm scikit-learn')
    long, meta, closed = panel.build()
    for c in ('whs', 'cls_letter', 'prefix', 'uom'):
        long[c] = long[c].astype('category')
    print(f'engine = {model.ENGINE}')
    d = backtest(long)
    print(f"ทดสอบ SKU×เดือน ที่ยังมีการใช้ {len(d):,} แถว · {d['origin'].nunique()} รอบ")
    out = []
    out += seg_table(d, 'cls_letter', 'ตาม Class (ตัวอักษรแรกของ cls)')
    d['auto'] = np.where(d['is_auto_po'] == 1, 'Auto-PO', 'Non-Auto')
    out += seg_table(d, 'auto', 'Auto-PO vs Non-Auto')
    if 'cv6' in d.columns and d['cv6'].notna().sum() > 200:
        try:
            d['volat'] = pd.qcut(d['cv6'], 4, labels=['นิ่งสุด', 'นิ่ง', 'แกว่ง', 'แกว่งสุด'], duplicates='drop')
            out += seg_table(d, 'volat', 'ตามความแกว่งของยอด 6 เดือน (cv6)')
        except Exception as e:
            print('(ข้าม cv6:', e, ')')
    if 'whs' in d.columns:
        out += seg_table(d, 'whs', 'ตามคลัง (whs)')

    print("\n=== ตัวชี้วัดการตัดสินใจ: ซื้อ = ค่าพยากรณ์ของเดือนนั้น ===")
    print(f"{'วิธี':8}{'ครอบคลุม%':>11}{'เดือนที่ขาด%':>14}{'ของเกิน%':>10}   (ครอบคลุม = 1−ยอดขาด÷ยอดจริง · เกิน = ยอดเกิน÷ยอดจริง)")
    dec = []
    for col in ('naive', 'avg12', 'ml', 'p50', 'q80', 'q90', 'q95'):
        if col not in d.columns:
            continue
        cv, miss, ov = decision(d, col)
        print(f"{col:8}{cv:11.1f}{miss:14.1f}{ov:10.1f}")
        dec.append({'method': col, 'coverage': cv, 'miss_pct': miss, 'over_pct': ov})
    print("\nวิธีอ่าน: ถ้า q90 ครอบคลุมเพิ่มจาก p50 เช่น +10 จุด แต่ของเกินเพิ่มแค่ +8 จุด = คุ้ม · ถ้าเกินเพิ่มมากกว่าครอบคลุมที่ได้ = ไม่คุ้ม")
    print("ใช้เลือกระดับ buffer ต่อกลุ่ม (กลุ่มที่ ML ชนะชัด ใช้ p50+buffer น้อย · กลุ่มทายยากเพิ่ม buffer หรือใช้ q80/q90)")

    print("\n=== q90 vs p50 แยกตาม Class (ขาด/เกิน) ===")
    print(f"{'Class':8}{'p50 ครอบคลุม':>14}{'p50 เกิน':>10}{'q90 ครอบคลุม':>14}{'q90 เกิน':>10}")
    for k, g in d.groupby('cls_letter', observed=True):
        if len(g) < 60 or 'q90' not in g.columns:
            continue
        a1, _, o1 = decision(g, 'p50'); a2, _, o2 = decision(g, 'q90')
        print(f"{str(k):8}{a1:14.1f}{o1:10.1f}{a2:14.1f}{o2:10.1f}")
    if '--save' in sys.argv:
        pd.DataFrame(out).to_csv('exp_segments_by_group.csv', index=False)
        pd.DataFrame(dec).to_csv('exp_segments_decision.csv', index=False)
        print('บันทึก exp_segments_by_group.csv / exp_segments_decision.csv แล้ว')


if __name__ == '__main__':
    main()
