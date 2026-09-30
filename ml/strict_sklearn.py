"""จำลองเครื่องเจ้าของ (Windows ไทย) แล้วรันสคริปต์ที่ระบุ — ใช้ทดสอบก่อนส่งของทุกครั้ง

จำลอง 3 อย่างที่แซนด์บ็อกซ์ไม่มี และเคยทำให้ของที่ "เทสต์ผ่านแล้ว" พังบนเครื่องจริง:
  ① import ที่ถูก AppLocker บล็อก (ใส่ชื่อ package คั่นด้วยจุลภาคเป็น argument แรก)
  ② scikit-learn รุ่นใหม่ที่คำนวณขอบ bin ด้วย sliding_window_view
     → พังถ้าคอลัมน์มีค่าที่ต่างกันน้อยกว่า 2 ตัว (เช่น lag12 ที่ยังว่างทั้งคอลัมน์ในรอบแรกของ backtest)
  ③ **encoding ปริยายของ Windows ไทยคือ cp874 ไม่ใช่ utf-8**
     → `open('x.py')` ที่ไม่ระบุ encoding จะอ่านไฟล์ที่มีภาษาไทยไม่ออก:
        UnicodeDecodeError: 'charmap' codec can't decode byte 0x88

วิธีใช้:
  python strict_sklearn.py lightgbm run_backtest.py          # เครื่องเจ้าของทั้งดุ้น
  python strict_sklearn.py lightgbm,sklearn forecast.py      # กรณีลงไม่ได้ทั้งคู่ → engine 'simple'
  python strict_sklearn.py "" abc_policy.py                  # ทดสอบเฉพาะเรื่อง encoding

⚠️ run_all.py เรียกลูกด้วย subprocess ลูกจึงไม่ได้รับการจำลองนี้ — ต้องทดสอบทีละสคริปต์
"""
import sys, builtins, os
import numpy as np
from numpy.lib.stride_tricks import sliding_window_view

BLOCK = set(sys.argv[1].split(',')) if len(sys.argv) > 1 and sys.argv[1] else set()
_imp = builtins.__import__
def guard(name, *a, **k):
    if name.split('.')[0] in BLOCK:
        raise ImportError(f"DLL load failed while importing {name}: blocked (simulated)")
    return _imp(name, *a, **k)
builtins.__import__ = guard
for m in list(sys.modules):
    if m.split('.')[0] in BLOCK: del sys.modules[m]

# ③ encoding ปริยาย = cp874 (Windows ไทย) เมื่อโค้ดไม่ได้ระบุเอง
_open = builtins.open
def open_cp874(file, mode='r', buffering=-1, encoding=None, *a, **k):
    if encoding is None and 'b' not in mode:
        encoding = 'cp874'
    return _open(file, mode, buffering, encoding, *a, **k)
builtins.open = open_cp874

import sklearn.ensemble._hist_gradient_boosting.binning as B
X_DTYPE = B.X_DTYPE; ALMOST_INF = B.ALMOST_INF
def strict(col_data, max_bins):
    missing = np.isnan(col_data)
    if missing.any(): col_data = col_data[~missing]
    col_data = np.sort(col_data)
    distinct_values = np.unique(col_data).astype(X_DTYPE)
    if len(distinct_values) <= max_bins:
        midpoints = sliding_window_view(distinct_values, 2).mean(axis=1).astype(X_DTYPE)   # <-- รุ่นใหม่
    else:
        pct = np.linspace(0, 100, num=max_bins + 1)[1:-1]
        midpoints = np.percentile(col_data, pct, method="midpoint").astype(X_DTYPE)
    np.clip(midpoints, a_min=None, a_max=ALMOST_INF, out=midpoints)
    return midpoints
B._find_binning_thresholds = strict
print("[harness] จำลองเครื่องเจ้าของ: sklearn รุ่นใหม่ + encoding ปริยาย cp874 + บล็อก:", sorted(BLOCK) or "—")

script = sys.argv[2]
sys.path.insert(0, os.path.dirname(os.path.abspath(script)))
sys.argv = sys.argv[2:]
exec(compile(_open(script, encoding='utf-8').read(), script, 'exec'), {'__name__': '__main__', '__file__': script})
