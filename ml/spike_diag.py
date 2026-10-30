"""วินิจฉัย spike / ที่มาของการขาดของ จากผล walk-forward จริง (bt_final.pkl) — รันซ้ำได้ ไม่แตะโมเดลหลัก
ใช้:  python spike_diag.py      (ต้องมี bt_final.pkl, abc.pkl ในโฟลเดอร์เดียวกัน)
นิยาม spike: y > max(2*MA12+1, MA12+3*sd12) และ y>0
ผลรอบ 30 ต.ค. 2569: spike = 5.2% ของแถว/1.5% ของปริมาตร แต่ 81% ของยอดขาดเกิน q90 มาจากเดือน 'ปกติ' (ไม่ใช่ spike)"""
import pandas as pd, numpy as np
b = pd.read_pickle('bt_final.pkl'); b = b[b.seg != 'ไม่มีการใช้เลย'].copy().sort_values(['key', 'm'])
b['abc'] = b.key.map(pd.read_pickle('abc.pkl')['abc'])
ma = b.ma12.fillna(0); b['spike'] = (b.y > np.maximum(2*ma+1, ma+3*b.sd12.fillna(0))) & (b.y > 0)
sf = (b.y-b.q90).clip(lower=0)
print('spike rows %.3f | volume %.3f | shortfall(>q90) from spikes %.3f' % (b.spike.mean(), b.y[b.spike].sum()/b.y.sum(), sf[b.spike].sum()/sf.sum()))
print('P(y>q90): spike %.3f  normal %.3f  (เป้า 0.10)' % ((b.y > b.q90)[b.spike].mean(), (b.y > b.q90)[~b.spike].mean()))
print(b.groupby('seg', observed=True).apply(lambda g: pd.Series({'n': len(g), 'spike': g.spike.mean(), 'over_q90': (g.y > g.q90).mean()})).round(3))
# ทดสอบ: ตัด spike ออกจาก naive ของโมเดล -> ไม่ช่วย (เพราะ spike มักเป็น level shift)
cap = np.maximum(2*b.ma12.fillna(b.ma6)+1, b.ma12.fillna(b.ma6)+2.5*b.sd12.fillna(0))
p50w = 0.5*b.ml + 0.5*np.where(b.lag1 > cap, np.minimum(b.lag1, cap), b.naive)
acc = lambda p: 1-np.abs(b.y-p).sum()/b.y.sum()
print('accuracy p50 %.4f | winsorized %.4f' % (acc(b.p50), acc(p50w)))
# feedback รายตัว: เดือนก่อนหน้า (3 เดือนหลังสุด) เกิน q90 >=1 ครั้ง -> ใช้ q95 เดือนนี้
b['u'] = (b.y > b.q90).astype(int)
b['hits'] = b.groupby('key').u.transform(lambda s: s.shift(1).rolling(3, min_periods=2).sum())
te = b[b.hits.notna()]
def rep(S, n): print('%-28s fill %.4f  excess/vol %.3f' % (n, np.minimum(S, te.y).sum()/te.y.sum(), (S-te.y).clip(lower=0).sum()/te.y.sum()))
rep(te.q90, 'q90'); rep(te.q95, 'q95 ทุกตัว'); rep(np.where(te.hits >= 1, te.q95, te.q90), 'q90 + feedback->q95')
