"""Rolling-origin backtest — เทียบโมเดล ML กับวิธีที่ระบบใช้อยู่ตอนนี้ (AVG 12 เดือน)

กติกาที่ห้ามละเมิด: ทุก origin เทรนด้วยข้อมูล **ก่อนเดือนนั้นเท่านั้น** (t < origin)
ฟีเจอร์ทุกตัวเป็น lag/rolling ที่ shift(1) แล้ว จึงไม่มีข้อมูลอนาคตรั่วเข้าโมเดล
"""
import pandas as pd, numpy as np, json, warnings
import lightgbm as lgb
warnings.filterwarnings('ignore')
from panel import FEATS
from load import save_df, load_df

from panel import build_cached
long = build_cached()
for c in ('whs','cls_letter','prefix','uom'): long[c] = long[c].astype('category')
CLOSED = sorted(long['m'].unique())
ORIGINS = list(range(6, 13))          # 2026-01 … 2026-07 = 7 รอบ

def croston_sba(hist, alpha=0.1):
    """Croston + Syntetos-Boylan bias correction — วิธีมาตรฐานสำหรับของที่ใช้เป็นช่วงๆ"""
    nz = np.flatnonzero(hist > 0)
    if len(nz) == 0: return 0.0
    z = hist[nz[0]]; p = 1.0; last = nz[0]
    for i in nz[1:]:
        z = alpha*hist[i] + (1-alpha)*z
        p = alpha*(i-last) + (1-alpha)*p
        last = i
    return float((1 - alpha/2) * z / max(p, 1e-9))

PARAMS = dict(objective='tweedie', tweedie_variance_power=1.2, learning_rate=0.05,
              num_leaves=31, min_data_in_leaf=40, feature_fraction=0.8, bagging_fraction=0.8,
              bagging_freq=1, lambda_l2=5.0, verbose=-1, num_threads=4, seed=7)

rows = []
imp_acc = None
for o in ORIGINS:
    tr = long[(long['t'] < o) & (long['t'] > 0)]
    te = long[long['t'] == o].copy()
    m = lgb.train({**PARAMS}, lgb.Dataset(tr[FEATS], tr['y']), num_boost_round=400)
    te['lgbm'] = np.clip(m.predict(te[FEATS]), 0, None)
    imp = pd.Series(m.feature_importance('gain'), index=FEATS)
    imp_acc = imp if imp_acc is None else imp_acc + imp
    for q, name in ((0.5,'q50'), (0.9,'q90')):
        mq = lgb.train({**PARAMS, 'objective':'quantile', 'alpha':q}, lgb.Dataset(tr[FEATS], tr['y']), num_boost_round=400)
        te[name] = np.clip(mq.predict(te[FEATS]), 0, None)
    # --- baselines ---
    te['avg12'] = te['ma12'].fillna(0)            # = สิ่งที่ dp ใช้อยู่วันนี้
    te['ma3_b'] = te['ma3'].fillna(0)
    te['naive'] = te['lag1'].fillna(0)
    H = long[long['t'] < o].pivot(index='key', columns='t', values='y').fillna(0)
    te['sba'] = te['key'].map({k: croston_sba(v) for k, v in zip(H.index, H.to_numpy())}).fillna(0)
    te['origin'] = CLOSED[o]
    rows.append(te)

bt = pd.concat(rows, ignore_index=True)
bt.pipe(lambda d: save_df(d, 'backtest'))
imp_acc.sort_values(ascending=False).to_csv('feature_importance.csv')

MODELS = ['lgbm','q50','avg12','ma3_b','naive','sba']
def metrics(d, col):
    y, f = d['y'].to_numpy(float), d[col].to_numpy(float)
    e = f - y; n = len(y)
    mae = np.abs(e).mean(); rmse = np.sqrt((e**2).mean())
    sy = y.sum()
    wape = np.abs(e).sum()/sy if sy > 0 else np.nan
    naive_mae = np.abs(d['naive'].to_numpy(float) - y).mean()
    ss_res = (e**2).sum(); ss_tot = ((y - y.mean())**2).sum()
    return dict(n=int(n), MAE=mae, RMSE=rmse, R2=1-ss_res/ss_tot if ss_tot>0 else np.nan,
                WAPE=wape, Accuracy=1-wape if sy>0 else np.nan,
                MASE=mae/naive_mae if naive_mae>0 else np.nan, Bias=e.sum()/sy if sy>0 else np.nan)

res = {m: metrics(bt, m) for m in MODELS}
print("=== ทุก SKU ทุกรอบ (n=%d) ===" % len(bt))
print(pd.DataFrame(res).T.round(4).to_string())

seg = load_df('active')[['whs','code','seg']]
seg['key'] = seg['whs'].astype(str)+'|'+seg['code'].astype(str)
bt = bt.merge(seg[['key','seg']].drop_duplicates('key'), on='key', how='left')
print("\n=== แยกตามกลุ่มรูปแบบการใช้ (WAPE / Accuracy) ===")
out = {}
for s, d in bt.groupby('seg', observed=True):
    out[s] = {m: round(metrics(d, m)['Accuracy'], 3) for m in MODELS}
    out[s]['n'] = len(d)
print(pd.DataFrame(out).T.to_string())

print("\n=== เฉพาะ SKU กลุ่ม A (ยอดใช้สูงสุด 5% = 92% ของปริมาณ) ===")
top = bt.groupby('key')['y'].mean().nlargest(int(bt['key'].nunique()*0.05)).index
dt = bt[bt['key'].isin(top)]
print(pd.DataFrame({m: metrics(dt, m) for m in MODELS}).T.round(4).to_string())

print("\n=== แยกรายรอบ (Accuracy = 1 − WAPE) ===")
per = {o: {m: round(metrics(d, m)['Accuracy'],3) for m in MODELS} for o, d in bt.groupby('origin')}
print(pd.DataFrame(per).T.to_string())

print("\n=== ฟีเจอร์ที่โมเดลใช้มากสุด (gain รวมทุกรอบ) ===")
print((imp_acc/imp_acc.sum()).sort_values(ascending=False).head(15).round(4).to_string())

json.dump({'overall':{k:{kk:(None if pd.isna(vv) else float(vv)) for kk,vv in v.items()} for k,v in res.items()},
           'by_segment':out, 'by_origin':per}, open('backtest_metrics.json','w', encoding='utf-8'), ensure_ascii=False, indent=2)
