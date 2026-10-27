# -*- coding: utf-8 -*-
r"""
ทดลอง (21 ต.ค. 2569): เพิ่มฟีเจอร์ "รายวัน" จาก JO เข้าโมเดลรายเดือน แล้ววัดว่า Accuracy ดีขึ้นจริงไหม

คำถามของเจ้าของ: "ถ้าเปลี่ยนการคำนวณ transaction จากรายเดือนเป็นรายวัน ส่งผลต่อโมเดลไหม ถ้าแม่นขึ้นก็เปลี่ยนและ train"
คำตอบเชิงวิธี: ไม่เปลี่ยนเป็น "โมเดลรายวัน" ทั้งก้อน (ข้อมูลรายวันส่วนใหญ่เป็น 0 → โมเดลมักทายเป็น 0 หมด, ผลรวมรายวันสะสมความคลาดเคลื่อน,
ค่า AVG/ROP/LT ใน dp ก็เป็นรายเดือนอยู่แล้ว) แต่ **ยังทายยอดรายเดือนเหมือนเดิม และเพิ่มฟีเจอร์ที่สรุปจากรายวัน** ของเดือนก่อนๆ เข้าไป:
  d_end_gap   = จำนวนวันจากการเบิกครั้งสุดท้ายถึงสิ้นเดือน (ใหม่มาก/เก่า — ของเดิมมีแค่ "ห่างกี่เดือน")
  d_first_dom = วันที่ (ของเดือน) ที่เริ่มเบิกครั้งแรก
  d_share_h2  = สัดส่วนยอดที่เบิกในครึ่งหลังของเดือน (ถ้าสูง = ยอดมาท้ายเดือน)
  d_max_share = ยอดวันที่เบิกมากสุด ÷ ยอดทั้งเดือน (1 = ก้อนเดียวจบ, ต่ำ = เบิกกระจาย)
  d_cv_day    = ความแกว่งของยอดต่อวันในวันที่มีการเบิก
  d_gap_mean  = ช่วงห่างเฉลี่ยระหว่างวันที่เบิก (วัน)
แต่ละตัวเลื่อนไป 1 เดือน (_l1) และเฉลี่ย 3 เดือน (_l3) เหมือนฟีเจอร์ jo_* เดิม → **ไม่มีข้อมูลอนาคตปน**

วิธีรัน (บนเครื่องเจ้าของ — ข้อมูลไม่ออกนอกเครื่อง · ไม่แตะ bt_final.pkl / metrics.json / forecast ใดๆ):
    cd Demand_Planning\ml
    python exp_daily_features.py
เกณฑ์ตัดสิน (พิมพ์ท้ายผล): ใช้ฟีเจอร์รายวันก็ต่อเมื่อ p50 Accuracy ดีขึ้น ≥ 1.0 จุด **และ** ชนะ baseline อย่างน้อย 5 จาก 7 รอบ
ถ้าไม่ผ่าน = ไม่คุ้มที่จะเปลี่ยน (ตัวเลขใน metrics.json เดิมยังเป็นตัวจริง)
ข้อจำกัด: JO มีเฉพาะ SLC · บริษัทอื่นไม่มีฟีเจอร์ d_* (เป็น NaN แล้ว model.py คัดทิ้งเอง) — ถ้าจะใช้กับ Claire/InterLab/Lumie ต้องให้บอทดึงรายวันจาก Odoo เพิ่มก่อน
"""
import sys, warnings
warnings.filterwarnings('ignore')
import numpy as np, pandas as pd

import model, panel
from load import load_jo

NEW_BASE = ['d_end_gap', 'd_first_dom', 'd_share_h2', 'd_max_share', 'd_cv_day', 'd_gap_mean']


def daily_feats(long, meta):
    jo = load_jo()
    inv2key = meta.reset_index().set_index('inv_id')['index'].to_dict()
    jo['key'] = jo['inv_id'].map(inv2key)
    jo = jo.dropna(subset=['key']).copy()
    jo['m'] = jo['d'].dt.to_period('M').astype(str)
    daily = jo.groupby(['key', 'm', 'd'], as_index=False)['qty'].sum()
    daily['qty'] = daily['qty'].clip(lower=0)
    daily = daily[daily['qty'] > 0]
    daily['dom'] = daily['d'].dt.day
    daily['dim'] = daily['d'].dt.days_in_month

    def agg(g):
        q = g['qty'].to_numpy(float); dom = g['dom'].to_numpy(float); tot = q.sum()
        n = len(q)
        return pd.Series({
            'd_end_gap': float(g['dim'].iloc[0] - dom.max()),
            'd_first_dom': float(dom.min()),
            'd_share_h2': float(q[dom > 15].sum() / tot) if tot > 0 else np.nan,
            'd_max_share': float(q.max() / tot) if tot > 0 else np.nan,
            'd_cv_day': float(q.std() / q.mean()) if n > 1 and q.mean() > 0 else 0.0,
            'd_gap_mean': float((dom.max() - dom.min()) / (n - 1)) if n > 1 else np.nan,
        })
    f = daily.groupby(['key', 'm']).apply(agg).reset_index()
    out = long.merge(f, on=['key', 'm'], how='left').sort_values(['key', 't']).reset_index(drop=True)
    new = []
    for c in NEW_BASE:
        out[f'{c}_l1'] = out.groupby('key')[c].shift(1)
        out[f'{c}_l3'] = out.groupby('key')[f'{c}_l1'].rolling(3, min_periods=1).mean().reset_index(level=0, drop=True)
        new += [f'{c}_l1', f'{c}_l3']
    for c in ('whs', 'cls_letter', 'prefix', 'uom'):
        out[c] = out[c].astype('category')
    return out, new


def backtest(long, feats, label):
    model.FEATS = list(feats)                      # model.py อ่าน FEATS จาก global ของมัน
    closed = sorted(long['m'].unique()); n = len(closed)
    origins = list(range(max(2, n - 7), n))
    parts = []
    for o in origins:
        tr = long[(long['t'] < o) & (long['t'] > 0)]; te = long[long['t'] == o].copy()
        r = model.fit_predict(tr, te)
        for k, v in r.items():
            if k != 'gain':
                te[k] = v
        te['naive'] = te['lag1'].fillna(0); te['origin'] = closed[o]
        parts.append(te)
    bt = pd.concat(parts, ignore_index=True)
    live = bt[(bt['ma12'].fillna(0) > 0) | (bt['y'] > 0)]
    print(f"[{label}] ทดสอบ {len(origins)} รอบ · SKU×เดือนที่ยังมีการใช้ {len(live):,}")
    return live


def acc(d, col):
    y = d['y'].to_numpy(float); f = d[col].to_numpy(float); s = y.sum()
    return 1 - np.abs(f - y).sum() / s if s > 0 else np.nan


def main():
    long, meta, closed = panel.build()
    for c in ('whs', 'cls_letter', 'prefix', 'uom'):
        long[c] = long[c].astype('category')
    base_feats = list(panel.FEATS)
    long2, new = daily_feats(long, meta)
    have = [c for c in new if long2[c].notna().any()]
    if not have:
        raise SystemExit("❌ ไม่มีฟีเจอร์รายวันเหลือเลย (JO ไม่ตรงกับ SKU ในข้อมูลตั้งต้น?) — ทดลองไม่ได้")
    print(f"ฟีเจอร์รายวันที่มีข้อมูล {len(have)}/{len(new)} ตัว")
    engines = []
    for name, mod in (('lightgbm', 'lightgbm'), ('sklearn', 'sklearn.ensemble')):
        try:
            __import__(mod); engines.append(name)
        except Exception:
            pass
    only = [a.split('=', 1)[1] for a in sys.argv if a.startswith('--engine=')]
    if only:
        engines = [e for e in engines if e in only]
    if not engines:
        print('\n⛔ ไม่มี lightgbm / scikit-learn ในเครื่อง → engine = simple (ไม่ใช้ฟีเจอร์) ผลจะเป็น 0 เสมอ'
              '\n   ติดตั้งก่อน:  pip install lightgbm scikit-learn   แล้วรันใหม่')
        return
    summary = []
    for eng in engines:
        model.ENGINE = eng
        if eng == 'sklearn' and model.HistGradientBoostingRegressor is None:   # model.py import เฉพาะ engine แรกที่เจอ
            from sklearn.ensemble import HistGradientBoostingRegressor as _H
            model.HistGradientBoostingRegressor = _H
        print(f"\n################ engine = {eng} ################")
        summary.append((eng,) + run_one(long2, base_feats, have))
    if len(summary) > 1 or True:
        print("\n=========== สรุปเทียบ engine (p50 Accuracy) ===========")
        print(f"{'engine':10}{'baseline':>10}{'+daily':>10}{'ต่าง':>8}{'ชนะรอบ':>9}")
        for eng, ba, da, g, w, t in summary:
            print(f"{eng:10}{ba:9.2f}%{da:9.2f}%{g:+8.2f}{w:>6}/{t}")
        print("(เกณฑ์ผ่านต่อ engine: ต่าง ≥ +1.0 จุด และชนะ ≥ 5/7 รอบ · baseline ของ engine จริงควรใกล้ 81% ตาม metrics.json)")


def run_one(long2, base_feats, have):
    a = backtest(long2, base_feats, 'baseline (รายเดือนเดิม)')
    b = backtest(long2, base_feats + have, '+ ฟีเจอร์รายวัน')
    rows = []
    for col in ('p50', 'ml', 'naive'):
        rows.append((col, acc(a, col), acc(b, col) if col != 'naive' else acc(b, col)))
    print("\n=== Accuracy รวม (1 − Σ|พยากรณ์−จริง| ÷ Σจริง) ===")
    print(f"{'':8}{'baseline':>12}{'+daily':>12}{'ต่าง (จุด)':>12}")
    for col, x, y in rows:
        print(f"{col:8}{x*100:11.2f}%{y*100:11.2f}%{(y-x)*100:+11.2f}")
    wins = 0; tot = 0
    print("\n=== แยกรอบ (p50) ===")
    for o in sorted(a['origin'].unique()):
        x = acc(a[a['origin'] == o], 'p50'); y = acc(b[b['origin'] == o], 'p50')
        tot += 1; wins += int(y > x)
        print(f"{o}  baseline {x*100:6.2f}%  +daily {y*100:6.2f}%  {'✓' if y > x else '✗'}")
    gain = (acc(b, 'p50') - acc(a, 'p50')) * 100
    print(f"\nสรุป: +daily ดีขึ้น {gain:+.2f} จุด · ชนะ {wins}/{tot} รอบ")
    if gain >= 1.0 and wins >= 5:
        print("✅ ผ่านเกณฑ์ → คุ้มที่จะเพิ่มฟีเจอร์ d_* เข้า panel.FEATS แล้วรัน run_all.py ใหม่ (บอกผมได้เลย จะทำให้)")
    else:
        print("⛔ ไม่ผ่านเกณฑ์ → ไม่ควรเปลี่ยน (ต่างกันอยู่ในระดับสัญญาณรบกวน) · โมเดลรายเดือนเดิมยังเป็นตัวจริง")
    if '--save' in sys.argv:
        pd.concat([a.assign(v='base'), b.assign(v='daily')]).to_csv(f'exp_daily_features_{model.ENGINE}.csv', index=False)
        print(f"บันทึก exp_daily_features_{model.ENGINE}.csv แล้ว")

    return acc(a, 'p50') * 100, acc(b, 'p50') * 100, gain, wins, tot

if __name__ == '__main__':
    main()
