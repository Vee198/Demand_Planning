# -*- coding: utf-8 -*-
"""รันทั้งชุดด้วยคำสั่งเดียว:  python run_all.py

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

def main():
    t0 = time.time()
    for i, (script, what) in enumerate(STEPS, 1):
        print(f"\n{'='*66}\n[{i}/{len(STEPS)}] {what}\n         python {script}\n{'='*66}")
        r = subprocess.run([sys.executable, os.path.join(HERE, script)], cwd=HERE)
        if r.returncode != 0:
            print(f"\n❌ ล้มที่ขั้น {i} ({script})")
            print("   ดูข้อความ error ด้านบน · ถ้าเป็นเรื่องหาไฟล์ไม่เจอ ให้ดูหัวข้อ 'ถ้าเจอปัญหา' ใน วิธีใช้.md")
            sys.exit(r.returncode)
    out = os.path.join(HERE, "forecast_next_month.csv")
    print(f"\n{'='*66}")
    print(f"✅ เสร็จทั้งหมดใน {time.time()-t0:.0f} วินาที")
    print(f"   ได้ไฟล์: {out}")
    print(f"   ขั้นต่อไป: python push_to_dp.py --pin XXXXXX --month YYYY-MM")
    print('='*66)

if __name__ == "__main__":
    main()
