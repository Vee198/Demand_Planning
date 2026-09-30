"""วัดสต็อกเป็น "บาท" ไม่ใช่ "ชิ้น" — เพราะการรวมจำนวนชิ้นข้าม SKU ไม่มีความหมายทางการเงิน
(gauze 1 ชิ้น ≠ Ulthera tip 1 shot) เจ้าของเลือกเป้าหมาย "บริการเท่าเดิม เงินจมลดครึ่ง" จึงต้องวัดเป็นเงิน"""
import pandas as pd, numpy as np, json, warnings
warnings.filterwarnings('ignore')
exec(open('sim.py', encoding='utf-8').read().split('d_old = A')[0])

from load import load_jo as _lj, save_df, load_df
jo = _lj().rename(columns={'inv_id':'รหัสสินค้า','Unit Value':'Unit Value'})
cost_inv = jo.groupby('รหัสสินค้า')['Unit Value'].median()
m2 = load_df('active'); m2['key']=m2['whs'].astype(str)+'|'+m2['code'].astype(str)
unit = m2.drop_duplicates('key').set_index('key')['inv_id'].map(cost_inv).reindex(Y.index)
unit = unit.fillna(cost_inv.median()).clip(lower=0).to_numpy()
abc = load_df('abc')['abc'].reindex(Y.index)

live2 = bt[bt['seg']!='ไม่มีการใช้เลย'].copy(); live2['ratio']=(live2['y']+1)/(live2['p50']+1)
cs = live2[live2['origin'].isin(sorted(live2['origin'].unique())[:4])]
def mul_q(q):
    tq=cs.groupby('seg',observed=True)['ratio'].quantile(q); gq=cs['ratio'].quantile(q)
    return meta['seg'].map(tq).fillna(gq).to_numpy()

def run_money(S_of):
    n,T=Y.shape; y=Y.to_numpy(float)
    onhand=S_of(0).copy(); pipe=np.zeros((n,T+12))
    served=np.zeros((n,T)); stock=np.zeros((n,T)); short=np.zeros((n,T))
    for t in range(T):
        onhand+=pipe[:,t]; S=S_of(t); pos=onhand+pipe[:,t+1:].sum(1)
        order=np.maximum(0,S-pos); np.add.at(pipe,(np.arange(n),np.minimum(t+LTm,T+11)),order)
        s=np.minimum(onhand,y[:,t]); served[:,t]=s; short[:,t]=y[:,t]-s; onhand-=s; stock[:,t]=onhand
    fill_sku=np.where(y.sum(1)>0, served.sum(1)/np.maximum(y.sum(1),1e-9), np.nan)
    baht = (stock.mean(1)*unit)
    return dict(fill=float(served.sum()/y.sum()), fill_median=float(np.nanmedian(fill_sku)),
                pct95=float(np.nanmean(fill_sku>=.95)), stockout=float((short>0).mean()),
                baht=float(baht.sum()), baht_A=float(baht[(abc=='A').to_numpy()].sum()),
                baht_C=float(baht[(abc=='C').to_numpy()].sum()),
                fill_A=float(served[(abc=='A').to_numpy()].sum()/y[(abc=='A').to_numpy()].sum()),
                fill_C=float(served[(abc=='C').to_numpy()].sum()/y[(abc=='C').to_numpy()].sum()))
d_old=A.to_numpy(float)/30; d_new=P.to_numpy(float)/30
floor=np.where(Y.to_numpy().max(1)>0,1,0)
old=run_money(lambda t: d_old[:,t]*(LT+30)+d_old[:,t]*30)
R={'① กฎวันนี้ (AVG12 + เผื่อ 30 วัน)':old}
# ก) ลดเงินจมล้วน: โมเดล + ระดับบริการเดียวกันทุกตัว
for q in (0.88,0.90,0.92,0.95):
    mul=mul_q(q); R[f'② โมเดล ระดับบริการ q{int(q*100)} ทุกตัว']=run_money(lambda t,mul=mul: np.maximum(d_new[:,t]*(LT+30)+(mul-1)*d_new[:,t]*LT, floor))
# ข) ลดเงินจมที่ของแพง แต่ของถูกยังเผื่อเยอะ (เพราะถูก ไม่กินเงิน แต่ขาดแล้วเจ็บ)
for qa,qb,qc in ((0.88,0.90,0.95),(0.90,0.92,0.97),(0.92,0.94,0.97),(0.90,0.93,0.98)):
    mul=np.where((abc=='A').to_numpy(),mul_q(qa),np.where((abc=='B').to_numpy(),mul_q(qb),mul_q(qc)))
    R[f'③ A q{int(qa*100)} · B q{int(qb*100)} · C q{int(qc*100)}']=run_money(lambda t,mul=mul: np.maximum(d_new[:,t]*(LT+30)+(mul-1)*d_new[:,t]*LT, floor))
df=pd.DataFrame(R).T
df['เงินจม (ลบ.)']=(df['baht']/1e6).round(2)
df['Δเงินจม']=(df['baht']/old['baht']-1).round(3)
out=df[['fill','fill_A','fill_C','fill_median','pct95','stockout','เงินจม (ลบ.)','Δเงินจม']]
out.columns=['Fill รวม','Fill ชั้น A','Fill ชั้น C','Fill มัธยฐาน/SKU','%SKU≥95','เดือนที่ขาด','เงินจม (ลบ.)','Δเงินจม']
print(out.round(3).to_string())
json.dump({k:v for k,v in R.items()}, open('money.json','w', encoding='utf-8'), ensure_ascii=False, indent=2)
