"""นโยบายลูกผสม: ใช้โมเดลกับของที่เป็นเงิน (A/B) · ของถูกจำนวนมาก (C) ใช้กฎง่ายๆ แบบเดิมที่เผื่อเยอะ
เหตุผล: ของถูกที่ใช้น้อย การถือเพิ่มอีก 2-3 ชิ้นแทบไม่มีต้นทุน แต่ขาดแล้วหมอ/พยาบาลเดือดร้อนทันที
ส่วนของแพง = ที่เงินจมจริง ต้องให้โมเดลคุมให้แม่น"""
import pandas as pd, numpy as np, json, warnings
from load import save_df, load_df
warnings.filterwarnings('ignore')
exec(open('sim.py', encoding='utf-8').read().split('d_old = A')[0])
abc = load_df('abc')['abc'].reindex(Y.index)
live2 = bt[bt['seg']!='ไม่มีการใช้เลย'].copy(); live2['ratio']=(live2['y']+1)/(live2['p50']+1)
CAL = sorted(live2['origin'].unique())[:4]; cs = live2[live2['origin'].isin(CAL)]
def mul_q(q):
    tq = cs.groupby('seg',observed=True)['ratio'].quantile(q); gq=cs['ratio'].quantile(q)
    return meta['seg'].map(tq).fillna(gq).to_numpy()
d_old=A.to_numpy(float)/30; d_new=P.to_numpy(float)/30
floor = np.where(Y.to_numpy().max(1)>0, 1, 0)
old = run(lambda t: d_old[:,t]*(LT+30)+d_old[:,t]*30)
isC = (abc=='C').to_numpy()
res={'① ของเดิม: AVG12 + safety 30 วัน':old}
for name,(qa,qb) in [('A97/B95',(0.97,0.95)),('A98/B96',(0.98,0.96)),('A98/B97',(0.98,0.97))]:
    ma, mb = mul_q(qa), mul_q(qb)
    mul = np.where((abc=='A').to_numpy(), ma, mb)
    def S(t, mul=mul):
        s_model = d_new[:,t]*(LT+30) + (mul-1)*d_new[:,t]*LT
        s_old   = d_new[:,t]*(LT+30) + d_new[:,t]*30          # กฎเดิมแต่ใช้ค่าพยากรณ์ที่แม่นกว่า
        return np.maximum(np.where(isC, s_old, s_model), floor)
    res[f'② โมเดลกับ A/B ({name}) · C ใช้กฎเดิม+พยากรณ์ใหม่']=run(S)
# และแบบใช้โมเดลกับทุกตัวแต่ C เผื่อสูง
for q in (0.95,0.97):
    mul = np.where((abc=='A').to_numpy(), mul_q(0.97), np.where((abc=='B').to_numpy(), mul_q(0.95), mul_q(q)))
    res[f'③ โมเดลทุกตัว A97/B95/C{int(q*100)} + พื้น 1 ชิ้น']=run(lambda t,mul=mul: np.maximum(d_new[:,t]*(LT+30)+(mul-1)*d_new[:,t]*LT, floor))
df=pd.DataFrame(res).T[['fill','fill_median_sku','pct_sku_ge_95','stockout_months','avg_months_on_hand','value_weighted_stock']]
df.columns=['Fill รวม','Fill มัธยฐาน/SKU','%SKU≥95','เดือนที่ขาด','สต็อก(เดือน)','สต็อกรวม']
df['Δสต็อก']=(df['สต็อกรวม']/old['value_weighted_stock']-1).round(3)
print(df.round(3).to_string())
json.dump({k:v for k,v in res.items()}, open('hybrid.json','w', encoding='utf-8'), ensure_ascii=False, indent=2)
