"""① ปรับค่าความไม่แน่นอนให้ตรงจริง (conformal) ② จำลองผลกับสต็อกจริง

ทำไมไม่ใช้ quantile ของ LightGBM ตรงๆ: backtest บอกว่า q90 ครอบได้แค่ 82% (ควรเป็น 90%)
= เผื่อน้อยไป ถ้าเอาไปตั้ง safety stock จะขาดของบ่อยกว่าที่คิด
วิธีที่ใช้แทน: ดูอัตราส่วน (ของจริง ÷ ค่าพยากรณ์) จากรอบก่อนๆ แล้วเอาเปอร์เซ็นไทล์จริงมาคูณ
— คาลิเบรตด้วยรอบเก่า ทดสอบความครอบคลุมด้วยรอบใหม่ (ไม่แอบดูอนาคต)
"""
import pandas as pd, numpy as np, json
from load import save_df, load_df
bt = load_df('bt_final')
live = bt[bt['seg']!='ไม่มีการใช้เลย'].copy()
O = sorted(live['origin'].unique())
CAL, TEST = O[:4], O[4:]
live['ratio'] = (live['y']+1) / (live['p50']+1)

QS = [0.5,0.8,0.9,0.95,0.98]
cal = live[live['origin'].isin(CAL)]
tbl = cal.groupby('seg', observed=True)['ratio'].quantile(QS).unstack()
glob = cal['ratio'].quantile(QS)
print("=== ตัวคูณเผื่อ (ของจริง ÷ พยากรณ์) จากรอบคาลิเบรต %s ==="%CAL)
print(tbl.round(3).to_string()); print("รวมทุกกลุ่ม:", glob.round(3).to_dict())

te = live[live['origin'].isin(TEST)].copy()
print("\n=== ความครอบคลุมจริงบนรอบทดสอบ %s (เป้าหมาย = เลขในชื่อ) ==="%TEST)
cov = {}
for q in QS:
    mul = te['seg'].map(tbl[q]).fillna(glob[q])
    cov[f'conformal q{int(q*100)}'] = round(float((te['y'] <= te['p50']*mul).mean()),3)
    cov[f'LightGBM  q{int(q*100)}'] = round(float((te['y'] <= te[f'q{int(q*100)}']).mean()),3) if f'q{int(q*100)}' in te else None
print(json.dumps({k:v for k,v in cov.items() if v is not None}, indent=2))

# ---------- จำลองผลกับสต็อกจริง ----------
# เทียบ 2 นโยบาย ณ ต้นเดือนทดสอบแต่ละรอบ (horizon = 1 เดือน, ใช้ LT จริงของ SKU)
# ก) ของเดิม: order-up-to = AVG12/30 × (LT + 30) + AVG12/30 × 30 (safety 30 วันตายตัว)
# ข) โมเดล   : order-up-to = p50/30 × (LT + 30) + (ตัวคูณ q95 − 1) × p50/30 × LT
# วัด: เดือนนั้นของพอไหม (fill rate) และต้องแบกสต็อกเท่าไร (วันของ demand)
rows=[]
mul95 = te['seg'].map(tbl[0.95]).fillna(glob[0.95]).to_numpy()
lt = te['lt'].fillna(21).clip(1,120).to_numpy()
y  = te['y'].to_numpy(float); a12 = te['avg12'].fillna(0).to_numpy(float); p50 = te['p50'].to_numpy(float)
def sim(level_month):
    """level_month = ปริมาณที่นโยบายสั่งให้มีไว้ (แปลงเป็นหน่วยเดือน) → เทียบกับ demand จริงของเดือนนั้น"""
    served = np.minimum(y, level_month)
    fill = served.sum()/y.sum()
    hold  = np.mean(np.where(y>0, level_month/np.maximum(y,1e-9), np.nan))
    return fill, hold
old_level = a12/30*(lt+30) + a12/30*30
new_level = p50/30*(lt+30) + (mul95-1)*p50/30*lt
# แปลงระดับ order-up-to (หน่วยชิ้น ครอบคลุม LT+รอบสั่ง) ให้เทียบได้กับ demand 1 เดือน
old_m = old_level*30/(lt+60); new_m = new_level*30/(lt+60)
fo,ho = sim(old_m); fn,hn = sim(new_m)
print("\n=== จำลองผลกับสต็อก (รอบทดสอบ %s, %d SKU-เดือน) ==="%(TEST, len(te)))
print(f"  ของเดิม (AVG12 + safety 30 วัน) : เสิร์ฟได้ {fo*100:.1f}% ของ demand · ถือสต็อกเฉลี่ย {ho:.2f} เท่าของการใช้จริง")
print(f"  โมเดล   (p50 + เผื่อจาก q95)     : เสิร์ฟได้ {fn*100:.1f}% ของ demand · ถือสต็อกเฉลี่ย {hn:.2f} เท่าของการใช้จริง")
json.dump({'multipliers':{str(k):{str(q):float(v) for q,v in r.items()} for k,r in tbl.iterrows()},
           'global':{str(q):float(v) for q,v in glob.items()},
           'coverage_test':{k:v for k,v in cov.items() if v is not None},
           'sim':{'old_fill':float(fo),'old_hold':float(ho),'new_fill':float(fn),'new_hold':float(hn),
                  'cal_origins':CAL,'test_origins':TEST,'n':int(len(te))}},
          open('calibration.json','w', encoding='utf-8'), ensure_ascii=False, indent=2)
