import pandas as pd, numpy as np, json, warnings
warnings.filterwarnings('ignore')
from model import fit_predict, QS, ENGINE, ENGINE_NOTE
print(f"เครื่องยนต์ที่ใช้: {ENGINE} — {ENGINE_NOTE[ENGINE]}")
from load import save_df, load_df
from panel import build_cached
long = build_cached()
for c in ('whs','cls_letter','prefix','uom'): long[c] = long[c].astype('category')
CLOSED = sorted(long['m'].unique())
# 7 รอบทดสอบ = 7 เดือนล่าสุดที่ปิดแล้ว (เดิมตายตัว 6..12 ซึ่งพังเงียบถ้ามีไม่ถึง 13 เดือน เช่นข้อมูลจาก dp 12 เดือน)
_N = len(CLOSED)
if _N < 4:
    raise SystemExit(f"❌ มีเดือนที่ปิดแล้วแค่ {_N} เดือน ({', '.join(map(str, CLOSED))}) — ทดสอบย้อนหลังไม่ได้ ต้องมีอย่างน้อย 4 เดือน")
ORIGINS = list(range(max(2, _N - 7), _N))
print(f"ทดสอบย้อนหลัง {len(ORIGINS)} รอบ: {CLOSED[ORIGINS[0]]} → {CLOSED[ORIGINS[-1]]} (ข้อมูล {CLOSED[0]} → {CLOSED[-1]})")
parts, gain = [], None
for o in ORIGINS:
    tr = long[(long['t']<o)&(long['t']>0)]; te = long[long['t']==o].copy()
    r = fit_predict(tr, te)
    for k,v in r.items():
        if k=='gain': gain = v if gain is None else gain+v
        else: te[k]=v
    te['naive']=te['lag1'].fillna(0); te['ma3_b']=te['ma3'].fillna(0); te['avg12']=te['ma12'].fillna(0)
    te['origin']=CLOSED[o]; parts.append(te)
bt = pd.concat(parts, ignore_index=True)
seg = load_df('active')[['whs','code','seg','cls','name','uom']]
seg['key']=seg['whs'].astype(str)+'|'+seg['code'].astype(str)
bt = bt.merge(seg[['key','seg','cls','name']].drop_duplicates('key'), on='key', how='left')
bt.pipe(lambda d: save_df(d, 'bt_final')); gain.sort_values(ascending=False).to_csv('gain.csv')

def met(d, col):
    y=d['y'].to_numpy(float); f=d[col].to_numpy(float); e=f-y; sy=y.sum()
    nm=np.abs(d['naive'].to_numpy(float)-y).mean()
    ssr=(e**2).sum(); sst=((y-y.mean())**2).sum()
    return dict(n=len(y), MAE=np.abs(e).mean(), RMSE=np.sqrt((e**2).mean()),
                R2=1-ssr/sst if sst>0 else np.nan, WAPE=np.abs(e).sum()/sy if sy>0 else np.nan,
                Accuracy=1-np.abs(e).sum()/sy if sy>0 else np.nan,
                MASE=np.abs(e).mean()/nm if nm>0 else np.nan, Bias=e.sum()/sy if sy>0 else np.nan)
M=['p50','ml','naive','ma3_b','avg12']
live = bt[bt['seg']!='ไม่มีการใช้เลย']
print("=== ทุก SKU ที่ยังมีการใช้ (n=%d) ==="%len(live))
print(pd.DataFrame({m:met(live,m) for m in M}).T.round(4).to_string())
# ความน่าเชื่อถือของ quantile (calibration) — ของจริงต้องต่ำกว่า qX ประมาณ X% ของเวลา
cal = {f'q{int(q*100)}': round(float((live['y'] <= live[f'q{int(q*100)}']).mean()),3) for q in QS}
print("\n=== Calibration: สัดส่วนที่ของจริง ≤ ค่าพยากรณ์ควอนไทล์ (ควรใกล้เลขในชื่อ) ===")
print(cal)
json.dump({'overall':{m:{k:(None if pd.isna(v) else float(v)) for k,v in met(live,m).items()} for m in M},
           'calibration':cal,
           'by_segment':{s:{m:round(float(met(d,m)['Accuracy']),3) for m in M}|{'n':len(d)} for s,d in live.groupby('seg',observed=True)},
           'by_origin':{o:{m:round(float(met(d,m)['Accuracy']),3) for m in M}|{'n':len(d)} for o,d in live.groupby('origin')}},
          open('metrics.json','w', encoding='utf-8'), ensure_ascii=False, indent=2)
print("\n=== แยกกลุ่ม ==="); print(pd.DataFrame({s:{m:round(float(met(d,m)['Accuracy']),3) for m in M} for s,d in live.groupby('seg',observed=True)}).T.to_string())
print("\n=== แยกรอบ ==="); print(pd.DataFrame({o:{m:round(float(met(d,m)['Accuracy']),3) for m in M} for o,d in live.groupby('origin')}).T.to_string())
