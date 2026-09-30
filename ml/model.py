# -*- coding: utf-8 -*-
"""โมเดลจริง: DP-Forecast v1

  - ค่ากลาง (p50) = ensemble: โมเดล 50% + ยอดเดือนล่าสุด 50%
  - โมเดลทำนาย "อัตราส่วนต่อค่าเฉลี่ย 3 เดือน" ในสเกล log ไม่ใช่ตัวเลขดิบ (SKU ต่างกัน 6 หลัก)

ทนต่อเครื่องที่ลง library ไม่ได้ — ไล่ลงมา 3 ชั้น:
  1) lightgbm            ดีที่สุด (ผล backtest 78.8%)
  2) scikit-learn        อัลกอริทึมตระกูลเดียวกัน ผลใกล้เคียง (~74–79% แล้วแต่เดือน)
  3) ไม่มีทั้งคู่ → 'simple'  ใช้ (เฉลี่ย 3 เดือน + เดือนล่าสุด) ÷ 2 ล้วนๆ ด้วย numpy
     ยังได้ ~77% ซึ่ง **ดีกว่าค่าเฉลี่ย 12 เดือนที่ dp ใช้อยู่ (64.1%) อยู่ดี**

เครื่องเจ้าของมี AppLocker ที่บล็อก native DLL ของบาง package (เคยบล็อก cryptography และ pyarrow มาแล้ว)
จึงต้องรันได้เสมอแม้ import ไม่ผ่าน — `model.ENGINE` บอกว่ากำลังใช้ชั้นไหน และ forecast.py พิมพ์ให้เห็นทุกครั้ง
"""
import numpy as np, pandas as pd, warnings
warnings.filterwarnings('ignore')
from panel import FEATS

CAT = ['whs', 'cls_letter', 'prefix', 'uom']
QS = (0.5, 0.8, 0.9, 0.95)
ROUNDS = 400

lgb = None
HistGradientBoostingRegressor = None
try:
    import lightgbm as lgb          # noqa: F401
    ENGINE = 'lightgbm'
except Exception:
    try:
        from sklearn.ensemble import HistGradientBoostingRegressor  # noqa: F401
        ENGINE = 'sklearn'
    except Exception:
        ENGINE = 'simple'

ENGINE_NOTE = {
    'lightgbm': 'LightGBM (เต็มรูปแบบ)',
    'sklearn': 'scikit-learn HistGradientBoosting (lightgbm ใช้ไม่ได้บนเครื่องนี้ — ผลใกล้เคียงกัน)',
    'simple': 'สูตรง่าย: (เฉลี่ย 3 เดือน + เดือนล่าสุด) ÷ 2 — ลง lightgbm/scikit-learn ไม่ได้ '
              'แต่ยังแม่นกว่าค่าเฉลี่ย 12 เดือนที่ dp ใช้อยู่มาก',
}

BASE = dict(learning_rate=0.05, num_leaves=31, min_data_in_leaf=40, feature_fraction=0.8,
            bagging_fraction=0.8, bagging_freq=1, lambda_l2=5.0, verbose=-1, num_threads=4, seed=7)


def _scale(d):
    return (d['ma3'].fillna(d['lag1']).fillna(0) + 1).to_numpy(float)


def _prep(df):
    """sklearn ไม่รับ category ตรงๆ → แปลงเป็นรหัสตัวเลข แล้วบอกว่าคอลัมน์ไหนเป็น category

    หมายเหตุ: คอลัมน์กลุ่ม CAT ถูกทำเป็น category ตั้งแต่ตอนสร้าง panel (ทั้ง tr และ te เป็นสไลซ์ของก้อนเดียวกัน)
    รหัสของ tr กับ te จึงตรงกันเสมอ — **ห้ามแยกกันแปลงจาก DataFrame คนละก้อน** ไม่งั้นรหัสจะเพี้ยนเงียบๆ
    """
    X = df[FEATS].copy()
    for c in CAT:
        X[c] = X[c].astype('category').cat.codes.astype(float)
    return X


def _usable_cols(Xtr):
    """คอลัมน์ที่เอาไปเทรนกับ scikit-learn ได้จริง = มีค่าที่ไม่ใช่ NaN อย่างน้อย **2 ค่าที่ต่างกัน**

    ทำไมต้องมี (18 ก.ย. 2569 — เจอบนเครื่องเจ้าของ):
      รอบแรกของ backtest เทรนด้วยข้อมูลแค่ 6 เดือน → `lag12 / ma12 / sd12 / nz12 / trend612` **เป็น NaN ทั้งคอลัมน์**
      LightGBM ไม่เป็นไร แต่ scikit-learn รุ่นใหม่คำนวณขอบ bin ด้วย
      `sliding_window_view(distinct_values, 2)` ซึ่งพังทันทีถ้าค่าที่ต่างกันมีน้อยกว่า 2 ตัว:
         ValueError: window shape cannot be larger than input array shape
      (sklearn รุ่นเก่าใช้ `distinct_values[:-1] + distinct_values[1:]` เลยไม่พัง — แซนด์บ็อกซ์จึงไม่เจอ
       **ห้ามสรุปว่า fallback ใช้ได้จากการเทสต์ในแซนด์บ็อกซ์อย่างเดียวอีก**)
    คอลัมน์ที่ถูกตัดคือคอลัมน์ที่ "ไม่มีข้อมูล" หรือ "ค่าเท่ากันหมด" ซึ่งไม่มีสารสนเทศอยู่แล้ว ตัดทิ้งไม่กระทบผล
    """
    keep = []
    for c in Xtr.columns:
        v = Xtr[c].to_numpy(dtype=float, copy=False)
        v = v[~np.isnan(v)]
        if v.size >= 2 and np.unique(v).size >= 2:
            keep.append(c)
    return keep


def _fit(Xtr, ytr, Xte, quantile=None, cols=None):
    if ENGINE == 'lightgbm':
        p = {**BASE, 'objective': 'quantile', 'alpha': quantile} if quantile else {**BASE, 'objective': 'regression_l1'}
        m = lgb.train(p, lgb.Dataset(Xtr[FEATS], ytr), ROUNDS)
        return m.predict(Xte[FEATS]), m
    Ptr, Pte = _prep(Xtr), _prep(Xte)
    if cols is None:
        cols = _usable_cols(Ptr)
    if len(cols) < 2:
        # ไม่เหลือฟีเจอร์ให้เรียนเลย (ข้อมูลสั้นมาก) → คืน 0 ในสเกลอัตราส่วน = ใช้ค่าเฉลี่ย 3 เดือนตรงๆ
        return np.zeros(len(Xte), dtype=float), None
    kw = dict(max_iter=ROUNDS, learning_rate=0.05, max_leaf_nodes=31, min_samples_leaf=40,
              l2_regularization=5.0, random_state=7,
              categorical_features=[cols.index(c) for c in CAT if c in cols])
    m = HistGradientBoostingRegressor(loss='quantile', quantile=quantile, **kw) if quantile \
        else HistGradientBoostingRegressor(loss='absolute_error', **kw)
    m.fit(Ptr[cols], ytr)
    return m.predict(Pte[cols]), m


def fit_predict(tr, te):
    """คืน dict ของ p50 (ensemble) + quantile ต่างๆ · tr ต้องเป็นข้อมูลก่อน te เท่านั้น (ห้ามมีอนาคตปน)"""
    naive = te['lag1'].fillna(0).to_numpy(float)
    ma3 = te['ma3'].fillna(te['lag1']).fillna(0).to_numpy(float)
    if ENGINE == 'simple':
        # ไม่มี library ให้เทรน — ใช้ค่าเฉลี่ย 3 เดือนผสมเดือนล่าสุด (คือสิ่งที่โมเดลเรียนรู้ได้เป็นหลักอยู่แล้ว)
        p = 0.5 * ma3 + 0.5 * naive
        out = {'ml': ma3, 'p50': p, 'gain': pd.Series(0.0, index=FEATS)}
        # ควอนไทล์แบบหยาบจากอัตราส่วนคงที่ — ตัวคูณจริงที่ใช้งานมาจาก conformal ใน forecast.py อยู่แล้ว
        for q, k in zip(QS, (1.0, 1.4, 1.8, 2.3)):
            out[f'q{int(q*100)}'] = p * k
        return out

    s_tr, s_te = _scale(tr), _scale(te)
    ytr = np.log1p(tr['y'].to_numpy(float)) - np.log1p(s_tr)
    out = {}
    # คัดคอลัมน์ครั้งเดียวต่อรอบ แล้วใช้ชุดเดียวกันทั้งค่ากลางและทุกควอนไทล์ (ไม่งั้นแต่ละตัวเรียนคนละฟีเจอร์)
    cols = None if ENGINE != 'sklearn' else _usable_cols(_prep(tr))
    if cols is not None and len(cols) < len(FEATS):
        dropped = [c for c in FEATS if c not in cols]
        print(f"   (ข้ามฟีเจอร์ที่ยังไม่มีข้อมูลในรอบนี้ {len(dropped)} ตัว: {', '.join(dropped)})")
    pred, m = _fit(tr, ytr, te, cols=cols)
    ml = np.clip(np.expm1(pred + np.log1p(s_te)), 0, None)
    out['ml'] = ml
    out['p50'] = 0.5 * ml + 0.5 * naive
    for q in QS:
        pq, _ = _fit(tr, ytr, te, quantile=q, cols=cols)
        out[f'q{int(q*100)}'] = np.clip(np.expm1(pq + np.log1p(s_te)), 0, None)
    out['gain'] = pd.Series(m.feature_importance('gain'), index=FEATS) if (ENGINE == 'lightgbm' and m is not None) \
        else pd.Series(0.0, index=FEATS)
    return out
