"""เส้นโค้ง trade-off: ระดับบริการ (fill rate) ที่ต้องแลกกับสต็อกที่ต้องแบก
ให้เจ้าของเลือกจุดเอง ไม่ใช่ Claude เลือกให้ — เพราะเป็นการตัดสินใจทางธุรกิจ ไม่ใช่ทางสถิติ"""
import pandas as pd, numpy as np, json, warnings
warnings.filterwarnings('ignore')
exec(open('sim.py', encoding='utf-8').read().split('d_old = A')[0])
live2 = bt[bt['seg']!='ไม่มีการใช้เลย'].copy()
live2['ratio'] = (live2['y']+1)/(live2['p50']+1)
CAL = sorted(live2['origin'].unique())[:4]
calset = live2[live2['origin'].isin(CAL)]
d_old = A.to_numpy(float)/30; d_new = P.to_numpy(float)/30
old = run(lambda t: d_old[:,t]*(LT+30)+d_old[:,t]*30)
pts=[]
for q in [0.70,0.75,0.80,0.85,0.88,0.90,0.92,0.94,0.95,0.96,0.97,0.98,0.985,0.99]:
    tblq = calset.groupby('seg', observed=True)['ratio'].quantile(q)
    gq = calset['ratio'].quantile(q)
    mul = meta['seg'].map(tblq).fillna(gq).to_numpy()
    r = run(lambda t, mul=mul: d_new[:,t]*(LT+30) + (mul-1)*d_new[:,t]*LT)
    pts.append(dict(q=q, **r))
fr = pd.DataFrame(pts)
fr['stock_vs_old'] = fr['value_weighted_stock']/old['value_weighted_stock']-1
print("=== เส้น trade-off ของโมเดล (จุดอ้างอิง: ของเดิม fill %.3f · สต็อก %.0f) ==="%(old['fill'],old['value_weighted_stock']))
print(fr[['q','fill','fill_median_sku','pct_sku_ge_95','avg_months_on_hand','value_weighted_stock','stock_vs_old']].round(3).to_string(index=False))
json.dump({'old':old,'frontier':fr.to_dict('records')}, open('frontier.json','w', encoding='utf-8'), ensure_ascii=False, indent=2)
