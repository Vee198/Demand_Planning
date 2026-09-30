# DP-Forecast — โมเดลพยากรณ์ความต้องการสินค้า (SLC Demand Planning)

รายงานฉบับเต็ม: เปิด `DP_Forecast_Report.html` ด้วยเบราว์เซอร์ (ไฟล์เดียว ไม่ต้องต่อเน็ต)

## รันใหม่ทั้งชุด
```
pip install pandas numpy pyarrow lightgbm openpyxl
python eda.py            # สำรวจข้อมูล + จำแนกรูปแบบการใช้
python run_backtest.py   # ทดสอบย้อนหลัง 7 รอบ + ค่าความแม่นยำ
python sim.py            # จำลองคลัง เทียบนโยบายเดิม/ใหม่
python frontier.py       # เส้น trade-off ระดับบริการ vs สต็อก
python abc_policy.py     # แยกระดับบริการตามชั้น ABC
python hybrid.py         # นโยบายลูกผสมที่แนะนำ
python ablation.py       # ตัดฟีเจอร์ดูว่าอะไรสำคัญจริง
python forecast.py       # พยากรณ์เดือนถัดไป → forecast_next_month.csv
```

## ไฟล์ที่ได้
| ไฟล์ | คืออะไร |
|---|---|
| `forecast_next_month.csv` | ค่าพยากรณ์ + ระดับ order-up-to ของทุก SKU (เอาไปใช้ได้เลย) |
| `calibration_prod.json` | ตัวคูณเผื่อ (safety) แยกตามกลุ่มรูปแบบการใช้ — ใช้แทน "30 วันตายตัว" |
| `metrics.json` | ค่าความแม่นยำทุกวิธี แยกกลุ่ม/แยกเดือน |
| `ablation.json` | ผลการตัดฟีเจอร์ |

## ข้อมูลนำเข้า
1. `5_Inventory Management EKW_HOS_*.xlsx` ชีต **Master Special** — ยอดใช้รายเดือน 13 เดือน + คุณสมบัติ SKU
2. `3_JO_Inventory_Detail_JO ปี 2026.xlsx` (โปรเจกต์ BOM_COGS) — การเบิกรายบรรทัด 196,184 แถว

⚠️ ทั้งสองไฟล์เป็น snapshot ถ้าจะรันจริงต่อเนื่อง ควรเปลี่ยนไปอ่านจาก dp/Odoo โดยตรง (ดูหัวข้อ 04 ในรายงาน)
