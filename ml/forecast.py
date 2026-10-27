"""รันจริง: พยากรณ์เดือนถัดไปของทุก SKU + ระดับที่ควรมีของ (order-up-to) + จำนวนที่ควรสั่งวันนี้"""
import pandas as pd, numpy as np, json, warnings, os
warnings.filterwarnings('ignore')
from panel import build, FEATS
from model import fit_predict, ENGINE, ENGINE_NOTE
print(f"เครื่องยนต์ที่ใช้: {ENGINE} — {ENGINE_NOTE[ENGINE]}")
from load import save_df, load_df

long, meta, CLOSED = build()
for c in ('whs','cls_letter','prefix','uom'): long[c]=long[c].astype('category')
T = long['t'].max()
# เทรนด้วยทุกเดือนที่ปิดแล้ว → ทำนายเดือนถัดไป (แถวอนาคต 1 แถวต่อ SKU)
tr = long[(long['t']>0)]
nxt = long[long['t']==T].copy()                       # ใช้แถวล่าสุดเป็นโครง แล้วเลื่อน lag ไป 1 เดือน
sh = {'lag1':'y','lag2':'lag1','lag3':'lag2','lag6':'lag3'}
nxt2 = nxt.copy()
for a,b in sh.items(): nxt2[a] = nxt[b]
nm = (pd.Period(CLOSED[-1],'M')+1)
nxt2['m']=str(nm); nxt2['moy']=nm.month
nxt2['wd']=int(np.busday_count(f'{nm}-01',(nm.end_time+pd.Timedelta(days=1)).strftime('%Y-%m-%d')))
r = fit_predict(tr, nxt2)

# ตัวคูณเผื่อ: คำนวณจากอัตราส่วน (ของจริง ÷ ค่าพยากรณ์) ของ backtest ทุกรอบ แยกตามกลุ่มรูปแบบการใช้
_bt = load_df('bt_final'); _bt = _bt[_bt['seg']!='ไม่มีการใช้เลย'].copy()
_bt['ratio'] = (_bt['y']+1)/(_bt['p50']+1)
_QG = [0.88,0.90,0.95,0.97,0.98]
_tbl = _bt.groupby('seg', observed=True)['ratio'].quantile(_QG).unstack()
_glob = _bt['ratio'].quantile(_QG)
# คีย์เป็น '0.88' / '0.90' เสมอ (str(0.9) ให้ '0.9' ทำให้ lookup พลาด — เคยพังมาแล้ว)
cal = {'multipliers': {str(k): {f'{q:.2f}': float(v) for q,v in r.items()} for k,r in _tbl.iterrows()},
       'global': {f'{q:.2f}': float(v) for q,v in _glob.items()}}
json.dump(cal, open('calibration_prod.json','w', encoding='utf-8'), ensure_ascii=False, indent=2)
abc = load_df('abc')['abc']
seg = load_df('active'); seg['key']=seg['whs'].astype(str)+'|'+seg['code'].astype(str)
segmap = seg.drop_duplicates('key').set_index('key')

out = pd.DataFrame({'key':nxt2['key'].values, 'forecast_next_month':np.round(r['p50'],1)})
# ── ตัวคูณการเติบโต/จำนวนสาขา (18 ก.ย. 2569) ─────────────────────────────────────────────────
# โมเดลเรียนจากประวัติ "ตอนที่มีสาขาเท่าไร" ถ้าวันนี้เครือข่ายใหญ่ขึ้น ค่าพยากรณ์จะต่ำกว่าจริงอย่างเป็นระบบ
# ปรับด้วยตัวคูณที่ประกาศไว้ชัดๆ แทนการยัดเป็นฟีเจอร์ (ทดสอบแล้วไม่ช่วย — ดูเหตุผลเต็มใน growth_factor.py)
# เก็บค่าก่อนปรับไว้ในคอลัมน์ forecast_raw เสมอ เพื่อให้ย้อนดูได้ว่าตัวเลขมาจากไหน
from growth_factor import describe as _growth
COMPANY = os.environ.get('DP_COMPANY', 'SLC')          # ตั้ง  set DP_COMPANY=Lumie  ถ้าพยากรณ์ของอีกบริษัท
_g = _growth(COMPANY, train_months=CLOSED)
out['forecast_raw'] = out['forecast_next_month']
if _g['factor'] != 1.0:
    out['forecast_next_month'] = (out['forecast_next_month'] * _g['factor']).round(1)
out['whs']=out['key'].str.split('|').str[0]; out['code']=out['key'].str.split('|').str[1]
for c in ('inv_id','name','cls','uom','lt','seg'): out[c]=out['key'].map(segmap[c])
out['abc']=out['key'].map(abc).fillna('C')
out['avg12_now']=nxt2['ma12'].values                       # สิ่งที่ dp ใช้อยู่วันนี้
# ระดับบริการต่อชั้น ABC — เจ้าของเลือกเป้าหมาย "บริการเท่าเดิม ปลดเงินจม" (17 ก.ย. 2569)
# ผลจำลอง: fill รวม 88.8% → 89.9% · เงินจมลดลง 22% · ของถูก (ชั้น C) บริการดีขึ้นจาก 92.5% → 96.7%
Q = {'A':'0.88','B':'0.90','C':None}
gq = cal['global']; mm = cal['multipliers']
def mul(row):
    q = Q.get(row['abc'])
    if q is None: return np.nan
    return mm.get(row['seg'], {}).get(q, gq[q])
out['safety_multiplier']=out.apply(mul,axis=1).round(3)
lt = out['lt'].fillna(21).clip(1,120)
d = out['forecast_next_month']/30
# เพดานกันค่าสุดโต่ง: ของที่ประวัติขาดๆ หายๆ (Intermittent) แต่ยอดสูงมาก ตัวคูณจะพุ่งถึง 6 เท่า
# ถ้าปล่อยไว้จะสั่งของ 3-4 เดือนรวดเดียว → จำกัด safety ไม่เกิน 60 วันของการใช้ที่พยากรณ์ไว้
_safety = np.minimum((out['safety_multiplier'].fillna(1)-1)*d*lt, d*60)
out['safety_days'] = np.where(out['abc'].eq('C'), 45.0, (_safety/d.replace(0,np.nan)).round(0))
# ชั้น C = ของถูกจำนวนมาก การถือเพิ่มแทบไม่กินเงิน แต่ขาดแล้วหน้างานเดือดร้อน → เผื่อ 45 วันแบบกฎเดิม
out['order_up_to'] = np.where(out['abc'].eq('C'),
                              d*(lt+30) + d*45,
                              d*(lt+30) + _safety)
out['order_up_to']=np.maximum(out['order_up_to'],(out['forecast_next_month']>0).astype(int)).round(0)
out['vs_avg12_pct']=((out['forecast_next_month']/out['avg12_now'].replace(0,np.nan)-1)*100).round(0)
out['growth_factor'] = _g['factor']
out['growth_why'] = _g['why']
out['company'] = COMPANY
out['month'] = str(nm)          # 4 ต.ค. 2569: เดือนที่พยากรณ์จริง (= เดือนล่าสุดที่ปิด + 1) — push_to_dp.py ใช้เป็นค่า --month เอง กันส่งผิดเดือน
# ── เดือนที่ 2 (26 ต.ค. 2569) — horizon2.py: เทรนชุดที่ฟีเจอร์เลื่อนไป 1 เดือน (direct) แล้วทายเดือนล่าสุดที่ปิด + 2 ──
#    ใช้ดูล่วงหน้า/เตรียมงบ · dp เก็บเป็น fc_next2 / fc_month2 แยก (ไม่เข้าสูตร ROP/สั่งซื้อ) · ล้มได้ไม่กระทบเดือนที่ 1
try:
    from horizon2 import h2_frame, future_row
    _l2 = h2_frame(long, FEATS)
    _x2, nm2 = future_row(long, CLOSED)
    _r2 = fit_predict(_l2[_l2['t'] > 1], _x2)
    _f2 = dict(zip(_x2['key'], np.round(np.asarray(_r2['p50']) * _g['factor'], 1)))
    out['month2'] = str(nm2)
    out['forecast_month2'] = out['key'].map(_f2)
    print(f"พยากรณ์เดือนที่ 2: {nm2} | SKU: {out['forecast_month2'].notna().sum()}")
except Exception as _e:                      # noqa: BLE001
    print(f"⚠ พยากรณ์เดือนที่ 2 ไม่สำเร็จ (เดือนที่ 1 ส่งได้ตามปกติ): {_e}")
    out['month2'] = ''
    out['forecast_month2'] = np.nan
out = out[['company','month','whs','code','inv_id','name','cls','abc','seg','uom','lt','avg12_now','forecast_raw','growth_factor',
           'forecast_next_month','vs_avg12_pct','safety_multiplier','safety_days','order_up_to','growth_why','month2','forecast_month2']].sort_values('forecast_next_month',ascending=False)
out.to_csv('forecast_next_month.csv', index=False)
print("เดือนที่พยากรณ์:", nm, "| SKU:", len(out))
print(out.head(12).to_string(index=False, max_colwidth=26))
big = out[out['vs_avg12_pct'].abs()>50].dropna(subset=['vs_avg12_pct'])
print(f"\nSKU ที่โมเดลมองต่างจาก AVG12 เกิน 50%: {len(big)} ตัว (ตัวที่ควรเข้าไปดูก่อน)")
