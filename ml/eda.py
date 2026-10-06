import pandas as pd, numpy as np, json
from load import load_master, load_jo, save_df, load_df, closed_months
df, mon = load_master()
CLOSED = closed_months(mon)   # Excel = 13 เดือนแรก (ตัดเดือนที่ยังไม่ปิด) · จาก dp = 13 เดือนล่าสุด
act = df[df['whs'].isin(['EKW','TLH','Both','ยาควบคุม'])].copy()
U = act[CLOSED].fillna(0).to_numpy(float)

nz  = (U > 0).sum(1)                       # จำนวนเดือนที่มีการใช้
mean= U.mean(1)
adi = np.where(nz>0, U.shape[1]/np.maximum(nz,1), np.inf)      # Average Demand Interval
nzv = [row[row>0] for row in U]
cv2 = np.array([ (v.std()/v.mean())**2 if len(v)>1 and v.mean()>0 else 0 for v in nzv ])

def syntetos(a, c):
    if a == np.inf: return 'ไม่มีการใช้เลย'
    if a < 1.32 and c < 0.49: return 'Smooth (นิ่ง)'
    if a >= 1.32 and c < 0.49: return 'Intermittent (ใช้เป็นช่วง)'
    if a < 1.32 and c >= 0.49: return 'Erratic (แกว่ง)'
    return 'Lumpy (กระโดด)'
act['nz']=nz; act['adi']=adi; act['cv2']=cv2; act['mean']=mean
act['seg'] = [syntetos(a,c) for a,c in zip(adi,cv2)]
act['value'] = act['mean'] * pd.to_numeric(act.get('Unit Value', pd.Series(np.nan, index=act.index)), errors='coerce').fillna(0)

out = {}
out['n_active'] = int(len(act))
out['n_total_rows'] = int(len(df))
out['months_closed'] = CLOSED
out['seg'] = act['seg'].value_counts().to_dict()
out['seg_share_of_volume'] = (act.groupby('seg')['mean'].sum()/act['mean'].sum()).round(3).to_dict()
# ความเข้มข้นของ demand (Pareto)
s = act['mean'].sort_values(ascending=False)
cum = s.cumsum()/s.sum()
out['pareto'] = {f'top{p}%': float(round(cum.iloc[max(0,int(len(s)*p/100)-1)],3)) for p in (1,5,10,20,50)}
out['n_zero_all'] = int((nz==0).sum())
out['months_with_data_hist'] = pd.Series(nz).value_counts().sort_index().to_dict()
# ความครบของ feature
for c,lab in [('lt','Lead time'),('moq','MOQ'),('whs_max','เพดานคลัง'),('cls','Class'),('uom','หน่วย'),('inv_id','New Inventory ID')]:
    v = act[c]
    ok = v.notna() & (v.astype(str).str.strip().ne('')) & (v.astype(str).ne('nan'))
    if c in ('lt','moq','whs_max'): ok &= pd.to_numeric(v,errors='coerce').gt(0)
    out.setdefault('feature_completeness',{})[lab] = f"{ok.sum()}/{len(act)} = {ok.mean()*100:.0f}%"
out['class_unclassed'] = f"{(act['cls'].astype(str)=='Unclassed').sum()}/{len(act)}"
print(json.dumps(out, ensure_ascii=False, indent=2))
act.drop(columns=[c for c in act.columns if act[c].dtype==object and c not in ('whs','code','inv_id','name','cls','uom','seg','status','remark')], errors='ignore').pipe(lambda d: save_df(d, 'active'))
