"""จำลองคลังจริงแบบเดือนต่อเดือน (periodic review, order-up-to) เทียบ 2 นโยบาย

กติกา: เดินทีละเดือนจริง · ต้นเดือนสั่งของให้ inventory position ถึงระดับ S ของนโยบายนั้น
ของมาถึงหลัง lead time (ปัดขึ้นเป็นเดือน อย่างน้อย 1) · ระหว่างเดือนตัดด้วย demand จริงจาก backtest
วัด: fill rate (เสิร์ฟได้กี่ % ของ demand) · เดือนที่ของขาด · สต็อกเฉลี่ยคิดเป็นกี่เดือนของการใช้
ทั้ง 2 นโยบายเริ่มที่จุดเดียวกันและเจอ demand ชุดเดียวกัน — ต่างกันแค่สูตรคำนวณ S
"""
import pandas as pd, numpy as np, json
from load import save_df, load_df
bt = load_df('bt_final')
cal = json.load(open('calibration.json', encoding='utf-8'))
live = bt[bt['seg'] != 'ไม่มีการใช้เลย'].copy()
O = sorted(live['origin'].unique())
mul95 = {k: v['0.95'] for k, v in cal['multipliers'].items()}
g95 = cal['global']['0.95']

piv = lambda c: live.pivot_table(index='key', columns='origin', values=c, aggfunc='first').reindex(columns=O)
Y, P, A = piv('y').fillna(0), piv('p50').fillna(0), piv('avg12').fillna(0)
meta = live.drop_duplicates('key').set_index('key')[['lt','seg','cls','name']].reindex(Y.index)
LT = meta['lt'].fillna(21).clip(1, 120).to_numpy()
LTm = np.maximum(1, np.ceil(LT/30)).astype(int)
MUL = meta['seg'].map(mul95).fillna(g95).to_numpy()
REVIEW = 1.0   # รอบสั่ง 1 เดือน

keep = (Y.sum(1) > 0).to_numpy()
Y, P, A, LT, LTm, MUL = Y[keep], P[keep], A[keep], LT[keep], LTm[keep], MUL[keep]
meta = meta[keep]

def run(S_of):
    n, T = Y.shape
    y = Y.to_numpy(float)
    onhand = S_of(0).copy()                  # เริ่มเท่ากับระดับของนโยบายตัวเอง (จุดตั้งต้นยุติธรรม)
    pipe = np.zeros((n, T + 12))
    served = np.zeros((n, T)); stock = np.zeros((n, T)); short = np.zeros((n, T))
    for t in range(T):
        onhand += pipe[:, t]                 # ของที่สั่งไว้มาถึง
        S = S_of(t)
        pos = onhand + pipe[:, t+1:].sum(1)
        order = np.maximum(0, S - pos)
        np.add.at(pipe, (np.arange(n), np.minimum(t + LTm, T + 11)), order)
        s = np.minimum(onhand, y[:, t])
        served[:, t] = s; short[:, t] = y[:, t] - s
        onhand = onhand - s
        stock[:, t] = onhand
    fill = served.sum() / y.sum()
    fill_sku = np.where(y.sum(1) > 0, served.sum(1)/np.maximum(y.sum(1), 1e-9), np.nan)
    months_cover = np.where(y.mean(1) > 0, stock.mean(1)/np.maximum(y.mean(1), 1e-9), np.nan)
    return dict(fill=float(fill),
                fill_median_sku=float(np.nanmedian(fill_sku)),
                pct_sku_ge_95=float(np.nanmean(fill_sku >= 0.95)),
                stockout_months=float((short > 0).mean()),
                avg_months_on_hand=float(np.nanmedian(months_cover)),
                value_weighted_stock=float(np.nansum(stock.mean(1))))

d_old = A.to_numpy(float)/30
d_new = P.to_numpy(float)/30
old = run(lambda t: d_old[:, t]*(LT + 30*REVIEW) + d_old[:, t]*30)                    # safety 30 วันตายตัว (ของเดิม)
new = run(lambda t: d_new[:, t]*(LT + 30*REVIEW) + (MUL-1)*d_new[:, t]*LT)            # เผื่อจากความคลาดเคลื่อนจริงของโมเดล
print("=== จำลองคลัง %d SKU × %d เดือน (%s → %s) ===" % (len(Y), len(O), O[0], O[-1]))
df = pd.DataFrame({'ของเดิม (AVG12 + 30 วัน)': old, 'โมเดล (p50 + เผื่อ q95)': new}).T
df.columns = ['Fill rate รวม','Fill rate มัธยฐานราย SKU','% SKU ที่ ≥95%','สัดส่วนเดือนที่ของขาด','สต็อกเฉลี่ย (เดือนของการใช้)','สต็อกรวม (ชิ้น)']
print(df.round(3).to_string())
json.dump({'old':old,'new':new,'n_sku':int(len(Y)),'months':O}, open('sim.json','w', encoding='utf-8'), ensure_ascii=False, indent=2)
