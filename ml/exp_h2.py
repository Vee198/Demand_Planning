# -*- coding: utf-8 -*-
r"""ทดสอบย้อนหลัง: พยากรณ์เดือนที่ 2 (fc_next2) แม่นแค่ไหนเทียบกับเดือนที่ 1 — 26 ต.ค. 2569
อ่านอย่างเดียว ไม่แตะ bt_final.pkl / metrics.json / forecast
รอบทดสอบ 7 รอบเหมือน run_backtest: ทายเดือน o โดยรู้ยอดถึง o−1 (เดือนที่ 1) หรือถึง o−2 (เดือนที่ 2)
รัน:  python exp_h2.py [--engine=lightgbm|sklearn]
"""
import sys, warnings
warnings.filterwarnings('ignore')
import numpy as np, pandas as pd
import model, panel
from exp_segments import pick_engine, acc
from horizon2 import h2_frame


def run(long, h):
    model.FEATS = list(panel.FEATS)
    d = long if h == 1 else h2_frame(long, panel.FEATS)
    closed = sorted(d['m'].unique()); n = len(closed)
    parts = []
    for o in range(max(3, n - 7), n):
        tr = d[(d['t'] <= o - h) & (d['t'] > h - 1)]; te = d[d['t'] == o].copy()
        r = model.fit_predict(tr, te)
        te['p50'] = r['p50']; te['ml'] = r['ml']
        te['naive'] = te['lag1'].fillna(0); te['avg12'] = te['ma12'].fillna(0); te['origin'] = closed[o]
        parts.append(te)
    bt = pd.concat(parts, ignore_index=True)
    return bt[(bt['ma12'].fillna(0) > 0) | (bt['y'] > 0)]


def main():
    eng = pick_engine()
    if not eng:
        raise SystemExit('⛔ ต้องมี lightgbm หรือ scikit-learn')
    long, meta, closed = panel.build()
    for c in ('whs', 'cls_letter', 'prefix', 'uom'):
        long[c] = long[c].astype('category')
    print(f'engine = {eng}')
    a, b = run(long, 1), run(long, 2)
    print("\n=== Accuracy (1 − Σ|พยากรณ์−จริง| ÷ Σจริง) — รอบเดียวกัน ===")
    print(f"{'':16}{'p50':>8}{'ml':>8}{'naive':>8}{'avg12':>8}")
    for lbl, d in (('เดือนที่ 1', a), ('เดือนที่ 2', b)):
        com = d[d['origin'].isin(b['origin'].unique())]
        print(f"{lbl:16}" + ''.join(f"{acc(com, c):8.1f}" for c in ('p50', 'ml', 'naive', 'avg12')))
    print("(naive ของเดือนที่ 2 = ยอดเมื่อ 2 เดือนก่อน · avg12 = เฉลี่ย 12 เดือนที่รู้ ณ ตอนทาย)")
    print("\n=== แยกรอบ (p50) ===")
    for o in sorted(b['origin'].unique()):
        print(f"{o}  เดือนที่ 1 {acc(a[a['origin'] == o], 'p50'):6.1f}%   เดือนที่ 2 {acc(b[b['origin'] == o], 'p50'):6.1f}%")
    print("\nอ่านผล: เดือนที่ 2 ควรต่ำกว่าเดือนที่ 1 เล็กน้อย (รู้ข้อมูลน้อยกว่า 1 เดือน) · ใช้ดูแนวโน้ม/เตรียมงบ ไม่ใช่สั่งซื้อ")


if __name__ == '__main__':
    main()
