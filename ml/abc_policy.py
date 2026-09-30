"""นโยบายที่แยกระดับบริการตามความสำคัญ (ABC ตามมูลค่าการใช้) — คำตอบที่ใช้จริงในงาน planning
ของแพง/ใช้เยอะ ขาดแล้วเจ็บ → เผื่อสูง · ของถูก/ใช้น้อย → เผื่อพอประมาณ แต่ห้ามเป็นศูนย์"""
import pandas as pd, numpy as np, json, warnings
warnings.filterwarnings('ignore')
exec(open('sim.py', encoding='utf-8').read().split('d_old = A')[0])
from load import load_jo as _lj, save_df, load_df
jo = _lj().rename(columns={'inv_id':'รหัสสินค้า','Unit Value':'Unit Value'})
cost = jo.groupby('รหัสสินค้า')['Unit Value'].median()
inv = live.drop_duplicates('key').set_index('key')['inv_id'] if 'inv_id' in live.columns else None
m2 = load_df('active')
m2['key'] = m2['whs'].astype(str)+'|'+m2['code'].astype(str)
unit = m2.drop_duplicates('key').set_index('key')['inv_id'].map(cost)
val = (Y.mean(1) * unit.reindex(Y.index).fillna(cost.median())).fillna(0)
r = val.sort_values(ascending=False); cum = r.cumsum()/r.sum()
abc = pd.Series(np.where(cum<=0.80,'A', np.where(cum<=0.95,'B','C')), index=r.index).reindex(Y.index)
print("ABC:", abc.value_counts().to_dict(), "| มูลค่าการใช้ต่อเดือนรวม ≈ %.1f ลบ." % (val.sum()/1e6))

live2 = bt[bt['seg']!='ไม่มีการใช้เลย'].copy(); live2['ratio']=(live2['y']+1)/(live2['p50']+1)
CAL = sorted(live2['origin'].unique())[:4]; cs = live2[live2['origin'].isin(CAL)]
def mul_for(qmap):
    out=np.zeros(len(Y))
    for g,q in qmap.items():
        tq = cs.groupby('seg',observed=True)['ratio'].quantile(q); gq=cs['ratio'].quantile(q)
        m = meta['seg'].map(tq).fillna(gq).to_numpy()
        out = np.where((abc==g).to_numpy(), m, out)
    return out
d_old=A.to_numpy(float)/30; d_new=P.to_numpy(float)/30
old = run(lambda t: d_old[:,t]*(LT+30)+d_old[:,t]*30)
res={'ของเดิม: AVG12 + safety 30 วัน (ทุกตัวเท่ากัน)': old}
for name,qmap in [('A98/B95/C90',{'A':0.98,'B':0.95,'C':0.90}),
                  ('A98/B95/C95',{'A':0.98,'B':0.95,'C':0.95}),
                  ('A97/B95/C92',{'A':0.97,'B':0.95,'C':0.92}),
                  ('A98/B97/C95',{'A':0.98,'B':0.97,'C':0.95}),
                  ('A99/B98/C95',{'A':0.99,'B':0.98,'C':0.95})]:
    mul = mul_for(qmap)
    res['โมเดล + ABC '+name] = run(lambda t, mul=mul: np.maximum(d_new[:,t]*(LT+30)+(mul-1)*d_new[:,t]*LT,
                                                                 np.where(Y.to_numpy().max(1)>0,1,0)))
df=pd.DataFrame(res).T[['fill','fill_median_sku','pct_sku_ge_95','stockout_months','avg_months_on_hand','value_weighted_stock']]
df.columns=['Fill รวม','Fill มัธยฐาน/SKU','%SKU≥95','เดือนที่ขาด','สต็อก(เดือน)','สต็อกรวม(ชิ้น)']
df['Δสต็อก']=(df['สต็อกรวม(ชิ้น)']/old['value_weighted_stock']-1).round(3)
print(df.round(3).to_string())
json.dump({'abc':abc.value_counts().to_dict(),'rows':{k:v for k,v in res.items()}}, open('abc_policy.json','w', encoding='utf-8'), ensure_ascii=False, indent=2)
abc.rename('abc').to_frame().pipe(lambda d: save_df(d, 'abc'))
