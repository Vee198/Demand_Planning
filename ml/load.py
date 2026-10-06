"""โหลดข้อมูลดิบ 2 แหล่ง → DataFrame มาตรฐาน (ใช้ร่วมกันทุกสคริปต์)

หาไฟล์ให้เองโดยไม่ต้องแก้ path — ไล่หาจากโฟลเดอร์ ml ขึ้นไป:
  ไฟล์ Master : ..\5_Inventory Management EKW_HOS_*.xlsx   (โฟลเดอร์ Demand_Planning_Dashbaord)
  ไฟล์ JO     : ..\..\BOM_COGS\3_JO_Inventory_Detail_*.xlsx
ถ้าหาไม่เจอจะบอกชัดว่าไปวางไฟล์ไว้ตรงไหน · ตั้ง environment variable DP_MASTER / DP_JO ทับได้
"""
import pandas as pd, numpy as np, warnings, os, glob
warnings.filterwarnings('ignore')
HERE = os.path.dirname(os.path.abspath(__file__))

def _find(env_key, patterns, what):
    p = os.environ.get(env_key)
    if p and os.path.exists(p):
        return p
    for pat in patterns:
        hits = sorted(glob.glob(os.path.join(HERE, pat)), key=os.path.getmtime, reverse=True)
        if hits:
            return hits[0]
    raise SystemExit(
        f"\n❌ หาไฟล์ {what} ไม่เจอ\n"
        f"   ลองหาจาก: {[os.path.normpath(os.path.join(HERE, p)) for p in patterns]}\n"
        f"   วิธีแก้: วางไฟล์ไว้ตามที่อยู่ข้างบน หรือสั่ง  set {env_key}=C:\\path\\to\\file.xlsx  ก่อนรัน\n")

# หาไฟล์ตอนใช้จริงเท่านั้น (lazy) — ไม่งั้นแค่ import load เพื่อใช้ save_df/load_df ก็ล้มทั้งที่ยังไม่ต้องใช้ Excel
MASTER_PATTERNS = ['../5_Inventory Management*.xlsx', '5_Inventory Management*.xlsx']
def master_path():
    return _find('DP_MASTER', MASTER_PATTERNS, 'Master (ยอดใช้รายเดือน)')
JO_XLSX = ['../../BOM_COGS/3_JO_Inventory_Detail*.xlsx', '../BOM_COGS/3_JO_Inventory_Detail*.xlsx', '3_JO_Inventory_Detail*.xlsx']
JO_CACHE = os.path.join(HERE, 'jo.pkl')

# ---------------------------------------------------------------------------
# แคชไฟล์กลางระหว่างสคริปต์ — ใช้ pickle ของ pandas (อยู่ใน stdlib ไม่ต้องลงอะไรเพิ่ม)
# ⚠️ ห้ามกลับไปใช้ parquet: เครื่องเจ้าของมี AppLocker ที่บล็อก native DLL ของ pyarrow
#    ("DLL load failed while importing _parquet: An Application Control policy has blocked this file")
#    เป็นปัญหาเดียวกับที่เคยเจอกับ cryptography ในโปรเจกต์ Auto_Approve_Odoo
# ---------------------------------------------------------------------------
def _plain(df):
    """แปลงคอลัมน์ข้อความให้เป็น object ธรรมดาก่อนเซฟ

    pandas 3.x เก็บ string เป็นชนิดที่ผูกกับ pyarrow → ไฟล์ pickle ที่ได้จะ "ต้องมี pyarrow ถึงจะเปิดได้"
    ซึ่งพังบนเครื่องที่ AppLocker บล็อก pyarrow · แปลงเป็น object ก่อนจึงเปิดได้ทุกเครื่อง
    (ชนิด category ถูกแปลงด้วย — สคริปต์ที่ใช้จะ .astype('category') กลับเองอยู่แล้ว)"""
    out = df.copy()
    for c in out.columns:
        d = str(out[c].dtype)
        if d == 'category' or d.startswith(('str', 'string')) or 'arrow' in d.lower():
            out[c] = out[c].astype(object)
    # ชื่อคอลัมน์และ index ก็เป็น string ชนิดผูก pyarrow เหมือนกัน — ต้องแปลงด้วย ไม่งั้นไฟล์ยังเปิดไม่ได้
    with pd.option_context('future.infer_string', False):
        out.columns = pd.Index(list(out.columns), dtype=object)
        if str(out.index.dtype).startswith(('str', 'string', 'object')) or 'arrow' in str(out.index.dtype).lower():
            out.index = pd.Index(list(out.index), dtype=object)
    return out

def save_df(df, name: str) -> str:
    """เซฟ DataFrame ลงไฟล์แคชในโฟลเดอร์ ml (ชื่อไม่ต้องใส่นามสกุล)"""
    path = os.path.join(HERE, f"{name}.pkl")
    _plain(df).to_pickle(path)
    return path

def load_df(name: str):
    """โหลดไฟล์แคช · รองรับไฟล์ .parquet เก่าถ้ายังมีและเครื่องอ่านได้"""
    pkl = os.path.join(HERE, f"{name}.pkl")
    if os.path.exists(pkl):
        return pd.read_pickle(pkl)
    pq = os.path.join(HERE, f"{name}.parquet")
    if os.path.exists(pq):
        try:
            return pd.read_parquet(pq)
        except Exception:
            pass
    raise SystemExit(
        f"\n❌ ยังไม่มีไฟล์ {name}.pkl\n"
        f"   ต้องรันตามลำดับ:  python eda.py  →  python run_backtest.py  →  python forecast.py\n"
        f"   (ดูขั้นตอนเต็มใน วิธีใช้.md)\n")


def closed_months(mon):
    """เดือนที่ปิดแล้วที่ใช้เทรน (สูงสุด 13 เดือน) — 4 ต.ค. 2569

    ไฟล์ Excel Master: หัวตาราง 14 เดือน (ก.ค.2025 → ส.ค.2026) เดือนสุดท้ายยังไม่ปิดและถูก prorate → เอา 13 เดือน**แรก**
    ไฟล์จาก dp (DP_SOURCE · pull_from_dp.py): มีแต่เดือนที่ปิดแล้ว และยาวขึ้นทุกเดือน → ต้องเอา 13 เดือน**ล่าสุด**
    ⚠️ เดิมทุกไฟล์ใช้ mon[:13] — พอประวัติจาก dp ยาวเกิน 13 เดือน โมเดลจะเรียนแต่เดือนเก่าแล้วทายเดือนที่ผ่านไปแล้ว
    """
    return list(mon[-13:]) if os.environ.get('DP_SOURCE', '').strip() else list(mon[:13])


def source_sig():
    """ลายเซ็นของข้อมูลตั้งต้นรอบนี้ (ไฟล์ไหน + แก้ล่าสุดเมื่อไร) — panel.build_cached() ใช้ตัดสินว่า panel.pkl ยังใช้ได้ไหม"""
    src = os.environ.get('DP_SOURCE', '').strip()
    if src:
        path = src if os.path.isabs(src) else os.path.join(HERE, src)
    else:
        try:
            path = master_path()
        except SystemExit:
            path = 'excel-master'
    try:
        mt = int(os.path.getmtime(path))
    except OSError:
        mt = 0
    return f"{os.path.abspath(path) if os.path.exists(path) else path}|{mt}"


def load_master():
    """ตารางตั้งต้นของโมเดล

    ปกติอ่านจากไฟล์ Excel Master ของ SLC · ถ้าตั้ง env `DP_SOURCE` ให้ชี้ไฟล์ .pkl ที่ได้จาก
    `pull_from_dp.py` จะอ่านจากไฟล์นั้นแทน — ใช้ตอนพยากรณ์ของบริษัทอื่น (เช่น Lumie)
    ที่ไม่มีในไฟล์ Excel แต่มีใน dp เพราะบอทดึงจาก Odoo ให้ทุกวัน (เพิ่ม 18 ก.ย. 2569)
    """
    src = os.environ.get('DP_SOURCE', '').strip()
    if src:
        path = src if os.path.isabs(src) else os.path.join(HERE, src)
        if not os.path.exists(path):
            raise SystemExit(f"\n❌ DP_SOURCE ชี้ไปที่ {path} แต่ไม่มีไฟล์นั้น\n"
                             f"   สร้างก่อนด้วย:  python pull_from_dp.py --pin XXXXXX --company <ชื่อบริษัท>\n")
        blob = pd.read_pickle(path)
        print(f"ใช้ข้อมูลตั้งต้นจาก {os.path.basename(path)} ({len(blob['df']):,} SKU · {len(blob['months'])} เดือน)")
        return blob['df'].copy(), list(blob['months'])
    df = pd.read_excel(master_path(), sheet_name='Master Special', header=1)
    df = df.rename(columns={'Type':'whs','SLC-MASTER-INV':'code','New Inventory ID':'inv_id','Old name':'name',
                            'Class':'cls','UoM':'uom','SOH WHS':'soh_whs','SOH Branch':'soh_branch','SOH PHM':'soh_phm',
                            'EXP. Qty':'exp_qty','PO Outstanding':'po_out','LT':'lt','MOQ':'moq',
                            'Max WHS Capacity':'whs_max','STATUS':'status','Remark':'remark'})
    # คอลัมน์เดือน: หัวตารางเป็นเลขเดือน 7..12,1..6,7,8  เรียงตามลำดับ ก.ค.2025 → ส.ค.2026
    mcols = [c for c in df.columns[6:20]]
    months = pd.period_range('2025-07', periods=14, freq='M')
    ren = {c: str(p) for c, p in zip(mcols, months)}
    df = df.rename(columns=ren)
    mon = [str(p) for p in months]
    df = df[df['code'].notna()].copy()
    for c in mon + ['soh_whs','soh_branch','soh_phm','exp_qty','po_out','lt','moq','whs_max']:
        df[c] = pd.to_numeric(df[c], errors='coerce')
    df['inv_id'] = df['inv_id'].astype(str).str.strip()
    df['code'] = df['code'].astype(str).str.strip()
    return df, mon

def load_jo():
    # แปลง xlsx (196,184 บรรทัด อ่านช้า ~1 นาที) เป็น parquet ครั้งเดียว แล้วรอบต่อไปอ่านจาก cache
    if not os.path.exists(JO_CACHE):
        src = _find('DP_JO', JO_XLSX, 'JO Inventory Detail')
        print(f"อ่านไฟล์ JO ครั้งแรก (ช้าหน่อย) จาก {os.path.basename(src)} …")
        save_df(pd.read_excel(src, sheet_name='JO_Inventory_Detail'), 'jo')
        print(f"เก็บ cache ไว้ที่ {JO_CACHE} แล้ว — รอบหน้าจะเร็ว")
    jo = pd.read_pickle(JO_CACHE)
    jo['d'] = pd.to_datetime(jo['วันที่']).dt.normalize()
    jo['qty'] = -jo['Quantity']
    jo = jo.rename(columns={'รหัสสินค้า':'inv_id','ชื่อสินค้า (Product)':'name','Total Value':'value'})
    jo['value'] = -jo['value']
    return jo[['Job Order No','d','inv_id','name','Lot','qty','หน่วย','Unit Value','value']]
