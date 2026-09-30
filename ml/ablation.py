"""ตัดฟีเจอร์ออกทีละกลุ่ม แล้วดูว่าความแม่นตกเท่าไร → ตอบว่า 'ข้อมูลอะไรคุ้มที่จะไปหาเพิ่ม'"""
import pandas as pd, numpy as np, lightgbm as lgb, warnings, json
from load import save_df, load_df
warnings.filterwarnings('ignore'); from panel import FEATS
from panel import build_cached
long = build_cached()
for c in ('whs','cls_letter','prefix','uom'): long[c]=long[c].astype('category')
CLOSED=sorted(long['m'].unique()); ORIGINS=list(range(6,13))
BASE=dict(learning_rate=0.05,num_leaves=31,min_data_in_leaf=40,feature_fraction=0.8,bagging_fraction=0.8,
          bagging_freq=1,lambda_l2=5.0,verbose=-1,num_threads=4,seed=7,objective='regression_l1')
seg = load_df('active'); seg['key']=seg['whs'].astype(str)+'|'+seg['code'].astype(str)
dead = set(seg.loc[seg['seg']=='ไม่มีการใช้เลย','key'])

def acc(feats):
    Y=[];F=[]
    for o in ORIGINS:
        tr=long[(long['t']<o)&(long['t']>0)]; te=long[long['t']==o]
        te=te[~te['key'].isin(dead)]
        s_tr=(tr['ma3'].fillna(tr['lag1']).fillna(0)+1).to_numpy(); s_te=(te['ma3'].fillna(te['lag1']).fillna(0)+1).to_numpy()
        m=lgb.train(BASE, lgb.Dataset(tr[feats], np.log1p(tr['y'])-np.log1p(s_tr)), 400)
        p=np.clip(np.expm1(m.predict(te[feats])+np.log1p(s_te)),0,None)
        p=0.5*p+0.5*te['lag1'].fillna(0).to_numpy()
        Y.append(te['y'].to_numpy(float)); F.append(p)
    y=np.concatenate(Y); f=np.concatenate(F)
    return 1-np.abs(f-y).sum()/y.sum()

GROUPS = {
 'ครบทุกฟีเจอร์': [],
 'ตัด JO (ความถี่การเบิกรายวัน)': [c for c in FEATS if c.startswith('jo_')],
 'ตัดคุณสมบัติสินค้า (Class/หน่วย/กลุ่มรหัส/คลัง/LT)': ['whs','cls_letter','prefix','uom','lt','is_auto_po'],
 'ตัดปฏิทิน (เดือน/วันทำการ)': ['moy','wd'],
 'ตัดความผันผวน (SD/CV/ความถี่ที่ใช้)': ['sd3','sd6','sd12','cv6','nz6','nz12','gap'],
 'เหลือแค่ lag ล้วน (ไม่มีอะไรเสริม)': [c for c in FEATS if c not in ('lag1','lag2','lag3','lag6','lag12','ma3','ma6','ma12')],
}
base=None; out={}
for name,drop in GROUPS.items():
    f=[c for c in FEATS if c not in drop]
    a=acc(f); out[name]=round(float(a),4)
    if base is None: base=a
    print(f"{name:52s} Accuracy={a:.4f}  Δ={(a-base)*100:+.2f} จุด")
json.dump(out, open('ablation.json','w', encoding='utf-8'), ensure_ascii=False, indent=2)
