# -*- coding: utf-8 -*-
"""รันทั้งชุดด้วยคำสั่งเดียว:  python run_all.py --company SLC   (หรือ --company Lumie)

4 ต.ค. 2569: เลือกข้อมูลตั้งต้นเอง (master_<บริษัท>.pkl จาก pull_from_dp.py) ไม่ต้องตั้ง $env:DP_SOURCE/DP_COMPANY แล้ว (ตั้งไว้ก็ยังใช้ได้)

ลำดับ: สำรวจข้อมูล → ทดสอบย้อนหลัง → ปรับค่าเผื่อ (conformal) → จัดชั้น ABC → พยากรณ์เดือนถัดไป
จบแล้วได้ forecast_next_month.csv พร้อมส่งขึ้น dp ด้วย  python push_to_dp.py --pin XXXXXX --month YYYY-MM

ถ้าขั้นไหนล้ม จะบอกว่าล้มที่ไหนและทำอะไรต่อ — ไม่ต้องไล่รันทีละไฟล์เอง
"""
import subprocess, sys, os, time

HERE = os.path.dirname(os.path.abspath(__file__))
STEPS = [
    ("eda.py",         "สำรวจข้อมูล + จำแนกรูปแบบการใช้"),
    ("run_backtest.py","ทดสอบย้อนหลัง 7 รอบ (ใช้เวลาสักครู่)"),
    # calib_sim.py สร้าง calibration.json ซึ่ง sim.py (ที่ abc_policy.py exec เข้ามา) ต้องใช้
    # **ห้ามเอาออกหรือสลับที่** — ถ้าข้ามขั้นนี้ ขั้นถัดไปจะล้มด้วย FileNotFoundError: calibration.json
    ("calib_sim.py",   "ปรับค่าเผื่อให้ตรงกับความคลาดเคลื่อนจริง (conformal)"),
    ("abc_policy.py",  "จัดชั้น ABC ตามมูลค่าการใช้"),
    ("forecast.py",    "พยากรณ์เดือนถัดไป"),
]

COMPANY = (os.environ.get("DP_COMPANY") or "SLC").strip() or "SLC"   # ตั้งโดยคนรัน หรือบอท monthly_forecast.py (Lumie) · หรือ --company

def pick_source():
    """4 ต.ค. 2569: เลือกข้อมูลตั้งต้นให้เอง — กันเคส "ลืมตั้ง DP_SOURCE" ที่เจอจริง 2 ต.ค. 2569
    (SLC รันโดยไม่ตั้ง → อ่านไฟล์ Excel Master เก่า (ถึง ก.ค. 2026) แล้วได้ค่าพยากรณ์เดือน ส.ค. ไปส่งเป็นเดือน ต.ค.)
    ลำดับ: env DP_SOURCE (ตั้งเอง/บอท) → master_<บริษัท>.pkl จาก pull_from_dp.py → (SLC เท่านั้น) ไฟล์ Excel Master + คำเตือน"""
    import pickle
    src = os.environ.get("DP_SOURCE", "").strip()
    if not src:
        cand = os.path.join(HERE, f"master_{COMPANY.lower()}.pkl")
        if os.path.exists(cand):
            src = os.path.basename(cand)
            os.environ["DP_SOURCE"] = src
        elif COMPANY.upper() != "SLC":
            sys.exit(f"❌ ไม่มีไฟล์ master_{COMPANY.lower()}.pkl — รันก่อน:  python pull_from_dp.py --pin XXXXXX --company {COMPANY}")
    os.environ["DP_COMPANY"] = COMPANY
    print('=' * 66)
    if not src:
        print(f"⚠ ข้อมูลตั้งต้น: ไฟล์ Excel Master (ไม่ได้ดึงจาก dp) — ตัวเลขจะหยุดอยู่ที่วันที่ของไฟล์ Excel")
        print(f"   ถ้าต้องการข้อมูลล่าสุด: python pull_from_dp.py --pin XXXXXX --company {COMPANY}  แล้วรัน run_all.py ใหม่")
        return None
    path = src if os.path.isabs(src) else os.path.join(HERE, src)
    if not os.path.exists(path):
        sys.exit(f"❌ DP_SOURCE ชี้ไปที่ {path} แต่ไม่มีไฟล์นั้น — รัน pull_from_dp.py ก่อน")
    try:
        blob = pickle.load(open(path, "rb"))
        mon = [str(m) for m in blob.get("months", [])]
        n = len(blob["df"])
    except Exception as e:
        mon, n = [], 0
        print(f"⚠ อ่านไฟล์ {src} ไม่ได้ ({e}) — ปล่อยให้ขั้นถัดไปฟ้องเอง")
    age = (time.time() - os.path.getmtime(path)) / 86400
    print(f"ข้อมูลตั้งต้น: {os.path.basename(path)} · บริษัท {COMPANY} · {n:,} SKU · {len(mon)} เดือน"
          + (f" ({mon[0]} → {mon[-1]})" if mon else "") + f" · ดึงเมื่อ {age:.1f} วันก่อน")
    if age > 3:
        print(f"⚠ ไฟล์นี้เก่ากว่า 3 วัน — ถ้าเพิ่งปิดเดือน ให้รัน pull_from_dp.py --company {COMPANY} ใหม่ก่อน")
    return mon

def forecast_month_check():
    """อ่านเดือนที่พยากรณ์จากไฟล์ผล แล้วเตือนถ้าเก่ากว่าเดือนปัจจุบัน (= ข้อมูลยังไม่มีเดือนที่เพิ่งปิด → ห้าม push)"""
    import csv, datetime
    p = os.path.join(HERE, "forecast_next_month.csv")
    try:
        with open(p, encoding="utf-8-sig") as f:
            row = next(csv.DictReader(f), None) or {}
        m = (row.get("month") or "").strip()
    except Exception:
        m = ""
    if not m:
        return ""
    cur = datetime.date.today().strftime("%Y-%m")
    print(f"   เดือนที่พยากรณ์: {m}" + ("" if m >= cur else f"  ⚠ เก่ากว่าเดือนนี้ ({cur}) — ข้อมูลยังไม่มีเดือนที่เพิ่งปิด อย่า push · ดึงข้อมูลใหม่ก่อน"))
    return m

def export_detail():
    """3 ต.ค. 2569: ส่งออกผลทดสอบย้อนหลังรายสินค้าให้ dp เองทุกครั้ง (การ์ด "🎯 ความแม่นของ AI" ในหน้า SKU)
    SLC → dp/public/data/backtest_detail.json · บริษัทอื่น → backtest_detail_<company>.json · ล้มได้ ไม่ทำให้ run_all ล้ม"""
    print(f"\n{'='*66}\n[+] ส่งออกผลทดสอบย้อนหลังรายสินค้าให้ dp ({COMPANY})\n{'='*66}")
    r = subprocess.run([sys.executable, os.path.join(HERE, "export_backtest_detail.py"), "--company", COMPANY], cwd=HERE)
    if r.returncode != 0:
        print("⚠ ส่งออกไม่สำเร็จ (ค่าพยากรณ์ยังใช้ได้ตามปกติ) — รันเองทีหลังได้: python export_backtest_detail.py --company " + COMPANY)

def main():
    global COMPANY
    import argparse
    ap = argparse.ArgumentParser(description="รันโมเดลทั้งชุด")
    ap.add_argument("--company", default="", help="SLC (ค่าเริ่มต้น) / Lumie — ใช้ master_<บริษัท>.pkl ที่ได้จาก pull_from_dp.py ให้เอง")
    a = ap.parse_args()
    if a.company:
        prev = os.environ.get("DP_COMPANY", "").strip()
        if prev and prev.lower() != a.company.lower():
            print(f"⚠ --company {a.company} ไม่ตรงกับ env DP_COMPANY={prev} (ค้างจากรอบก่อนในหน้าต่างนี้) — ใช้ --company")
            if os.environ.get("DP_SOURCE", "").strip().lower() == f"master_{prev.lower()}.pkl":
                del os.environ["DP_SOURCE"]   # ไฟล์ของบริษัทเดิมที่ค้างอยู่ ห้ามเอามาใช้กับบริษัทใหม่
        COMPANY = a.company.strip()
    t0 = time.time()
    pick_source()
    for i, (script, what) in enumerate(STEPS, 1):
        print(f"\n{'='*66}\n[{i}/{len(STEPS)}] {what}\n         python {script}\n{'='*66}")
        r = subprocess.run([sys.executable, os.path.join(HERE, script)], cwd=HERE)
        if r.returncode != 0:
            print(f"\n❌ ล้มที่ขั้น {i} ({script})")
            print("   ดูข้อความ error ด้านบน · ถ้าเป็นเรื่องหาไฟล์ไม่เจอ ให้ดูหัวข้อ 'ถ้าเจอปัญหา' ใน วิธีใช้.md")
            sys.exit(r.returncode)
        if script == "run_backtest.py":
            # 3 ต.ค. 2569: จำว่า bt_final.pkl รอบนี้เป็นของบริษัทไหน — export_backtest_detail.py อ่านไฟล์นี้กันการติดป้ายผิดบริษัท
            with open(os.path.join(HERE, "bt_final.company"), "w", encoding="utf-8") as f:
                f.write(COMPANY)
    export_detail()
    out = os.path.join(HERE, "forecast_next_month.csv")
    print(f"\n{'='*66}")
    print(f"✅ เสร็จทั้งหมดใน {time.time()-t0:.0f} วินาที · บริษัท {COMPANY}")
    print(f"   ได้ไฟล์: {out}")
    forecast_month_check()
    print(f"   ขั้นต่อไป: python push_to_dp.py --pin XXXXXX --company {COMPANY}   (เดือนอ่านจากไฟล์ให้เอง)")
    print('='*66)

if __name__ == "__main__":
    main()
