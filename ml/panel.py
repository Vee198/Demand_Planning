"""สร้าง panel รายเดือน (SKU × เดือน) + ฟีเจอร์ — ใช้ร่วมกันทั้ง backtest และ forecast จริง"""
import pandas as pd, numpy as np, re
from load import load_master, load_jo, save_df, load_df, closed_months, source_sig

MAXLAG = 12

def build():
    df, mon = load_master()
    CLOSED = closed_months(mon)           # Excel = 13 เดือนแรก (ตัดเดือนที่ยังไม่ปิด) · จาก dp = 13 เดือนล่าสุด (ดู load.closed_months)
    act = df[df['whs'].isin(['EKW','TLH','Both','ยาควบคุม'])].copy()
    act = act.drop_duplicates(subset=['code','whs'])
    key = act['whs'].astype(str) + '|' + act['code'].astype(str)
    U = act[CLOSED].fillna(0).clip(lower=0)
    U.index = key
    long = U.stack().rename('y').reset_index()
    long.columns = ['key','m','y']
    long['t'] = long['m'].map({m:i for i,m in enumerate(CLOSED)})

    # --- ฟีเจอร์คงที่ต่อ SKU ---
    meta = act.copy(); meta.index = key
    meta['prefix'] = meta['inv_id'].astype(str).str.slice(0,3)
    meta['cls_letter'] = meta['cls'].astype(str).str.extract(r'^([A-Za-z]+)')[0].fillna('?')
    meta['is_auto_po'] = meta['cls'].astype(str).str.upper().str.startswith('AR').astype(int)
    meta['lt'] = pd.to_numeric(meta['lt'], errors='coerce')

    # --- ฟีเจอร์จาก JO (ความถี่การเบิกรายวัน — ข้อมูลที่ Master ไม่มี) ---
    # ไฟล์ JO เป็นของ SLC เท่านั้น · ถ้าพยากรณ์ของบริษัทอื่น (DP_SOURCE ชี้ไฟล์จาก dp) จะไม่มีไฟล์นี้
    # ให้ข้ามไป ไม่ใช่ error — ฟีเจอร์ jo_* จะเป็น NaN ทั้งคอลัมน์ ซึ่ง model.py คัดทิ้งให้เองอยู่แล้ว
    try:
        jo = load_jo()
    except SystemExit as e:
        print(f"ไม่มีข้อมูล JO สำหรับรอบนี้ — ข้ามฟีเจอร์ jo_* ({str(e).strip().splitlines()[0] if str(e).strip() else 'หาไฟล์ไม่เจอ'})")
        jo = None
    if jo is None:
        for c in ('jo_lines', 'jo_n', 'jo_days', 'jo_qty'):
            long[c] = np.nan
    else:
        jo['m'] = jo['d'].dt.to_period('M').astype(str)
        inv2key = meta.reset_index().set_index('inv_id')['index'].to_dict()
        jo['key'] = jo['inv_id'].map(inv2key)
        j = jo.dropna(subset=['key']).groupby(['key','m']).agg(
            jo_lines=('qty','size'), jo_n=('Job Order No','nunique'),
            jo_days=('d','nunique'), jo_qty=('qty','sum')).reset_index()
        long = long.merge(j, on=['key','m'], how='left')

    # --- lag / rolling ---
    long = long.sort_values(['key','t']).reset_index(drop=True)
    g = long.groupby('key')['y']
    for L in (1,2,3,6,12):
        long[f'lag{L}'] = g.shift(L)
    # ⚠️ ต้อง rolling **ภายในกลุ่ม** เท่านั้น — เคยเขียน g.shift(1).rolling(...) แล้วหน้าต่างวิ่งข้าม SKU
    # ทำให้ ma3 ของ SKU หนึ่งไปเอาเดือนท้ายๆ ของ SKU ก่อนหน้ามาเฉลี่ยด้วย (ตัวเลขเพี้ยนเงียบๆ ไม่ error)
    long['ylag'] = g.shift(1)
    R = lambda w, fn, mp=1: long.groupby('key')['ylag'].rolling(w, min_periods=mp).agg(fn).reset_index(level=0, drop=True)
    for W in (3,6,12):
        long[f'ma{W}'] = R(W, 'mean')
        long[f'sd{W}'] = R(W, 'std', 2)
    long['nz6']  = long.groupby('key')['ylag'].rolling(6,  min_periods=1).apply(lambda v:(v>0).mean()).reset_index(level=0, drop=True)
    long['nz12'] = long.groupby('key')['ylag'].rolling(12, min_periods=1).apply(lambda v:(v>0).mean()).reset_index(level=0, drop=True)
    long['max6'] = R(6, 'max')
    long['trend36'] = long['ma3'] / long['ma6'].replace(0, np.nan)
    long['trend612'] = long['ma6'] / long['ma12'].replace(0, np.nan)
    long['cv6'] = long['sd6'] / long['ma6'].replace(0, np.nan)
    # เดือนนับจากครั้งสุดท้ายที่มีการใช้
    def gap(v):
        out, last = [], np.nan
        for i, x in enumerate(v):
            out.append(np.nan if np.isnan(last) else i-last)
            if x > 0: last = i
        return out
    long['gap'] = long.groupby('key')['y'].transform(lambda s: pd.Series(gap(s.values), index=s.index)).shift(0)
    for c in ('jo_lines','jo_n','jo_days','jo_qty'):
        long[f'{c}_l1'] = long.groupby('key')[c].shift(1)
        long[f'{c}_l3'] = long.groupby('key')[f'{c}_l1'].rolling(3, min_periods=1).mean().reset_index(level=0, drop=True)
    long['moy'] = long['m'].str.slice(5,7).astype(int)
    long['wd']  = long['m'].map(lambda s: int(np.busday_count(f'{s}-01', (pd.Period(s,'M').end_time+pd.Timedelta(days=1)).strftime('%Y-%m-%d'))))
    F = ['lt','is_auto_po']
    for c in F: long[c] = long['key'].map(meta[c])
    for c in ('whs','cls_letter','prefix','uom'):
        long[c] = long['key'].map(meta[c].astype(str)).astype('category')
    return long, meta, CLOSED

FEATS = ['lag1','lag2','lag3','lag6','lag12','ma3','ma6','ma12','sd3','sd6','sd12','nz6','nz12','max6',
         'trend36','trend612','cv6','gap','moy','wd','lt','is_auto_po',
         'jo_lines_l1','jo_n_l1','jo_days_l1','jo_qty_l1','jo_lines_l3','jo_n_l3','jo_days_l3','jo_qty_l3',
         'whs','cls_letter','prefix','uom']

def build_cached():
    """สร้าง panel ครั้งเดียวแล้วเก็บแคชไว้ — สคริปต์อื่นเรียกตัวนี้ จะได้ไม่ต้องคำนวณซ้ำทุกไฟล์"""
    # ⚠️ 4 ต.ค. 2569: เดิมถ้ามี panel.pkl อยู่แล้วจะใช้เลยโดยไม่ดูว่ามาจากข้อมูลชุดไหน
    #    → run_all ของ Lumie (DP_SOURCE=master_lumie.pkl) ได้ผลทดสอบย้อนหลังของ SLC ชุดเก่า (ก.ค. 2026) มาแปะป้าย Lumie
    #      และ SLC ก็ไม่เคยเห็นเดือนใหม่ที่ดึงจาก dp · ตอนนี้จำลายเซ็นของข้อมูลไว้ใน panel.sig ต่างกัน = สร้างใหม่
    import os, json
    here = os.path.dirname(os.path.abspath(__file__))
    pk, sp = os.path.join(here, 'panel.pkl'), os.path.join(here, 'panel.sig')
    sig = source_sig()
    try:
        old = json.load(open(sp, encoding='utf-8')).get('sig') if os.path.exists(sp) else None
    except Exception:
        old = None
    if os.path.exists(pk) and old == sig:
        return load_df('panel')
    print(f"สร้าง panel ใหม่จากข้อมูลตั้งต้น ({'ไฟล์เปลี่ยน' if old else 'ยังไม่มีลายเซ็น'}): {sig.split('|')[0]}")
    long, meta, CLOSED = build()
    save_df(long, 'panel')
    json.dump({'sig': sig, 'months': [str(m) for m in CLOSED]}, open(sp, 'w', encoding='utf-8'), ensure_ascii=False)
    return long
