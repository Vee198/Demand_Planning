# -*- coding: utf-8 -*-
r"""
ทดลอง: ซิลิโคน/รากเทียม (Class S/S1) ทายระดับ "รุ่น" (รวมทุกขนาด) ได้แม่นกว่าทายทีละขนาดไหม (22 ต.ค. 2569)
อ่านอย่างเดียว ไม่แตะ bt_final.pkl / metrics.json / forecast

เหตุผล: Class S แตกเป็นหลายขนาด แต่ละขนาดเบิก 0–4 ชิ้น/เดือน → ทายรายขนาดได้ Accuracy ติดลบ (exp_segments)
  ถ้าระดับรุ่นทายได้ = วางแผนซื้อทั้งรุ่น แล้วแบ่งตามสัดส่วนขนาดที่ใช้จริง (size curve)
วิธี: backtest walk-forward 7 รอบชุดเดียวกับ exp_segments → รวมยอดจริง/ค่าพยากรณ์ตาม "รุ่น" (ชื่อสินค้าตัด (Size…)/ตัวเลขขนาดออก)
รัน:  python exp_family.py [--engine=lightgbm|sklearn] [--save]
"""
import re, sys, warnings
warnings.filterwarnings('ignore')
import numpy as np, pandas as pd

import panel
from exp_segments import pick_engine, backtest, acc

SIZE = re.compile(r'\(.*?\)|\b\d+(\.\d+)?\s*(cc|ml|mm|cm|g)\b|\bsize\b.*$', re.I)


def family(name):
    s = SIZE.sub(' ', str(name or ''))
    s = re.sub(r'\s+[-–]\s*$', '', s)
    return re.sub(r'\s+', ' ', s).strip() or str(name)


def wape_acc(y, f):
    y = np.asarray(y, float); f = np.asarray(f, float); s = y.sum()
    return (1 - np.abs(f - y).sum() / s) * 100 if s > 0 else np.nan


def main():
    eng = pick_engine()
    if not eng:
        raise SystemExit('⛔ ต้องมี lightgbm หรือ scikit-learn ก่อน')
    long, meta, closed = panel.build()
    for c in ('whs', 'cls_letter', 'prefix', 'uom'):
        long[c] = long[c].astype('category')
    print(f'engine = {eng}')
    d = backtest(long)
    d = d[d['cls_letter'].astype(str).str.upper() == 'S'].copy()
    if d.empty:
        raise SystemExit('ไม่มี SKU Class S ในข้อมูลตั้งต้น')
    if 'name' not in meta.columns:
        raise SystemExit('ข้อมูลตั้งต้นไม่มีชื่อสินค้า (คอลัมน์ name) → จัดกลุ่มรุ่นไม่ได้')
    d['fam'] = d['key'].map(meta['name']).map(family)
    d['ma3f'] = d['ma3'].fillna(d['lag1']).fillna(0)
    print(f"Class S: {d['key'].nunique()} SKU → {d['fam'].nunique()} รุ่น · {len(d):,} แถว (SKU×เดือน) · {d['origin'].nunique()} รอบ")

    print("\n=== Accuracy (1 − Σ|พยากรณ์−จริง| ÷ Σจริง) ===")
    print(f"{'ระดับ':22}{'naive':>8}{'ma3':>8}{'avg12':>8}{'p50':>8}")
    print(f"{'รายขนาด (SKU)':22}" + ''.join(f"{acc(d, c):8.1f}" for c in ('naive', 'ma3f', 'avg12', 'p50')))
    g = d.groupby(['fam', 'origin'], observed=True)[['y', 'naive', 'ma3f', 'avg12', 'p50']].sum().reset_index()
    print(f"{'รวมเป็นรุ่น':22}" + ''.join(f"{wape_acc(g['y'], g[c]):8.1f}" for c in ('naive', 'ma3f', 'avg12', 'p50')))
    t = d.groupby('origin')[['y', 'naive', 'ma3f', 'avg12', 'p50']].sum()
    print(f"{'รวมทั้ง Class S':22}" + ''.join(f"{wape_acc(t['y'], t[c]):8.1f}" for c in ('naive', 'ma3f', 'avg12', 'p50')))

    print("\n=== ตัวชี้วัดการตัดสินใจระดับรุ่น: ซื้อ = ค่าพยากรณ์ของรุ่น ===")
    print(f"{'วิธี':8}{'ครอบคลุม%':>11}{'ของเกิน%':>10}")
    for c in ('naive', 'ma3f', 'avg12', 'p50', 'q80', 'q90'):
        if c not in d.columns:
            continue
        gg = d.groupby(['fam', 'origin'], observed=True)[['y', c]].sum()
        y, f = gg['y'].to_numpy(float), gg[c].to_numpy(float)
        print(f"{c:8}{(1 - np.clip(y - f, 0, None).sum() / y.sum()) * 100:11.1f}{np.clip(f - y, 0, None).sum() / y.sum() * 100:10.1f}")

    print("\n=== รุ่นที่ใช้มากสุด 12 อันดับ (ยอดจริงรวม 7 รอบ · Accuracy ระดับรุ่นของ p50) ===")
    top = g.groupby('fam')['y'].sum().sort_values(ascending=False).head(12)
    for fam_, tot in top.items():
        x = g[g['fam'] == fam_]; n = d[d['fam'] == fam_]['key'].nunique()
        print(f"{fam_[:46]:46} {n:3} ขนาด  ใช้ {tot:6.0f}  acc p50 {wape_acc(x['y'], x['p50']):6.1f}%  naive {wape_acc(x['y'], x['naive']):6.1f}%")
    print("\nอ่านผล: ถ้า 'รวมเป็นรุ่น' แม่นกว่า 'รายขนาด' มาก (เช่น > 60%) = ควรวางแผนระดับรุ่น + แบ่งตามสัดส่วนขนาด")
    if '--save' in sys.argv:
        g.to_csv('exp_family.csv', index=False); print('บันทึก exp_family.csv แล้ว')


if __name__ == '__main__':
    main()
