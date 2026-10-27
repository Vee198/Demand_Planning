---
name: slc-demand-forecast-ml
description: โมเดล ML พยากรณ์ความต้องการสินค้าของ SLC (DP-Forecast) — ใช้เมื่อผู้ใช้พูดถึงพยากรณ์ demand, forecast accuracy, backtest, safety stock, service level, fill rate, ROP ที่มาจากโมเดล, Croston/intermittent demand, ABC service level หรือขอปรับ/รันโมเดลใหม่ในโฟลเดอร์ Demand_Planning_Dashbaord\ml
---

# DP-Forecast — โมเดลพยากรณ์ความต้องการสินค้า SLC

## เมื่อไรใช้ skill นี้
ผู้ใช้ (Veerachai) ถามถึงการพยากรณ์ยอดใช้สินค้า ความแม่นยำของการพยากรณ์ การตั้ง safety stock / ระดับบริการ หรือขอแก้/รันโมเดลใหม่
**ไม่ใช่** skill นี้ถ้าเป็นเรื่องหน้าเว็บ dp (ใช้ `slc-demand-planning-dashboard`) หรือบอท Odoo (ใช้ `auto-approve-odoo`)

## ที่อยู่
`C:\Users\vee.vs\Desktop\Project\Demand_Planning_Dashbaord\ml` — อ่าน `CLAUDE.md` ในนั้นก่อนเสมอ
รายงานผลฉบับเต็ม (ไฟล์เดียว เปิดด้วยเบราว์เซอร์): `DP_Forecast_Report.html`

## โมเดลคืออะไร (สรุปสั้น)
- **ค่ากลาง (p50)** = LightGBM 50% + ยอดเดือนล่าสุด 50%
  LightGBM ทำนาย **อัตราส่วนต่อค่าเฉลี่ย 3 เดือน** ในสเกล log ไม่ใช่ตัวเลขดิบ (SKU ต่างกัน 6 หลัก)
- **ความไม่แน่นอน** = ตัวคูณ conformal จากการกระจายตัวของ (ของจริง ÷ ค่าพยากรณ์) ใน backtest แยกตามกลุ่ม Syntetos–Boylan
- **นโยบายที่แนะนำ**: ชั้น A ระดับบริการ 97% · B 95% · C ใช้กฎเดิม (เผื่อ 30 วัน) แต่ใช้ค่าพยากรณ์ใหม่

## ตัวเลขที่ต้องจำ (จาก backtest 7 รอบ ม.ค.–ก.ค. 2569)
| | ค่า |
|---|---|
| ความแม่นยำโมเดล (1 − WAPE) | **78.8%** |
| กฎเดิม AVG 12 เดือน | **64.1%** (โมเดลชนะ +14.7 จุด) |
| เดาแบบ "เดือนหน้า = เดือนนี้" | 77.0% — **เกณฑ์ที่ต้องชนะให้ได้ ห้ามลืมเทียบตัวนี้** |
| R² · MASE · อคติ | 0.947 · 0.92 · −1.0% |
| จำลองคลัง: ของพอใช้ | 88.8% → **96.8%** พร้อมสต็อก **−4.7%** |

## กฎที่ต้องรักษา
1. **เทียบกับ naive เสมอ** — โมเดลที่ชนะ AVG12 แต่แพ้ naive คือโมเดลที่ไม่มีค่า (เคยเจอมาแล้วรอบแรก: tweedie ได้ 76.2% แพ้ naive 77.0%)
2. **ห้ามใช้ข้อมูลอนาคต** — ทุกฟีเจอร์ต้อง shift(1) และทุก origin เทรนด้วย `t < origin` เท่านั้น
3. **rolling ต้องอยู่ในกลุ่ม** — `groupby(...).rolling(...)` ไม่ใช่ `groupby().shift().rolling()` (เคยพลาด หน้าต่างวิ่งข้าม SKU ตัวเลขเพี้ยนเงียบๆ ไม่ error)
4. **กลุ่ม Lumpy พยากรณ์ไม่ได้** ทุกวิธีติดลบ — ใช้กฎ min–max อย่าเอาค่าพยากรณ์ไปใช้ตรงๆ
5. **ตัวเลข fill rate ถ่วงน้ำหนักด้วยปริมาณ** ถ้าดูแบบไม่ถ่วง กฎเดิมยังดีกว่าเล็กน้อย — ต้องพูดให้ชัดทุกครั้ง อย่าโชว์แต่ด้านที่ชนะ
6. **ทุกกราฟต้องมีบรรทัด "ที่มา"** — กฎของเจ้าของ "ทุกอย่างต้องมีที่มาที่ไป"

## นโยบายที่เจ้าของเลือกแล้ว (17 ก.ย. 2569)
**"บริการเท่าเดิม ปลดเงินจม"** → ชั้น A ระดับบริการ 88% · B 90% · **C คงกฎเดิมเผื่อ 45 วัน (อย่าไปบีบของถูก)**
ผลจำลอง: fill 88.8% → 89.9% · ชั้น C 92.5% → 96.7% · เดือนที่ขาด 23.2% → 20.9% · **เงินจม −22%**
⚠️ ตัวเลข "ลดสต็อกครึ่งหนึ่ง" ที่เคยพูดในรอบแรกเป็นหน่วย**ชิ้น** พอวัดเป็น**บาท**จริงได้ −22% — **อ้างเป็นเปอร์เซ็นต์เสมอ**

## รายงาน Backtest (18 ก.ย. 2569)
- `python backtest_report.py` → **`DP_Backtest_Report.xlsx`** 8 ชีต · ทุกตัวเลขสรุปเป็นสูตรที่ชี้กลับชีต "ข้อมูลดิบ" (ห้ามเปลี่ยนเป็นตัวเลขตาย)
- `python backtest_page.py` → **`DP_Backtest_Visual.html`** หน้าเดียวดูง่าย ไม่พึ่ง CDN
- ถ้าเจ้าของถาม "AI แม่นแค่ไหน" ให้ชี้ไป 2 ไฟล์นี้ก่อน อย่าไล่อธิบายตัวเลขใหม่ทั้งหมด

## ⚠️ ทุก `open()` ต้องมี `encoding='utf-8'` (18 ก.ย. 2569)
Windows ภาษาไทยใช้ **cp874** เป็นค่าปริยาย → `open('sim.py')` อ่านไฟล์ที่มีคอมเมนต์ไทยไม่ออก
(`UnicodeDecodeError: 'charmap' codec can't decode byte 0x88`) · แซนด์บ็อกซ์เป็น utf-8 จึงไม่เจอ
ตรวจ: `grep -n "open(" *.py | grep -v "encoding=" | grep -v "\.open("` ต้องว่าง

## ⚠️ ลำดับใน `run_all.py` มี 5 ขั้น ห้ามข้าม
`eda → run_backtest → calib_sim → abc_policy → forecast`
`abc_policy.py` exec `sim.py` เข้ามา และ `sim.py` ต้องใช้ `calibration.json` ที่ `calib_sim.py` สร้าง

## ⚠️ เครื่องเจ้าของใช้ scikit-learn ไม่ใช่ lightgbm (18 ก.ย. 2569)
lightgbm ลงไม่ได้บนเครื่องเขา → `model.ENGINE` ตกไปเป็น `sklearn` · ตัวเลขที่เขาเห็นคือ **Accuracy 78.5%** (ไม่ใช่ 78.8% ของ lightgbm)
ทั้งคู่ยังชนะ naive 77.0% และ AVG12 64.1% — ข้อสรุปไม่เปลี่ยน **อย่าพยายามแก้ให้ตัวเลขตรงกัน**

sklearn รุ่นใหม่พังถ้าฟีเจอร์ไหนเป็น NaN ทั้งคอลัมน์ (`sliding_window_view ... window shape cannot be larger`)
ซึ่งเกิดจริงในรอบแรกของ backtest (เทรน 6 เดือน → `lag12` ว่างทั้งคอลัมน์) · แก้ด้วย `model._usable_cols()` แล้ว
**ทุกครั้งที่แตะโค้ดในโปรเจกต์นี้ ต้องทดสอบด้วย `strict_sklearn.py` จากสถานะไฟล์ว่างเปล่า**
(จำลอง 3 อย่าง: import ที่ถูกบล็อก · sklearn รุ่นใหม่ · encoding ปริยาย cp874)
ลบ `*.json`, `*.pkl` (ยกเว้น `jo.pkl`), `forecast_next_month.csv` แล้วรันทีละสคริปต์ตามลำดับ 5 ขั้น
(รัน fit เดียวแล้วบอกว่า fallback ใช้ได้ = เคยพลาดมาแล้ว ต้องรันครบ 7 origin)

## ⚠️ ห้ามใช้ parquet ในโปรเจกต์นี้อีก (18 ก.ย. 2569)
เครื่องเจ้าของมี AppLocker ที่บล็อก native DLL ของ `pyarrow` → `DLL load failed while importing _parquet`
แคชทุกไฟล์เป็น `.pkl` ผ่าน `load.save_df()` / `load.load_df()` · และ `load._plain()` ต้องแปลง **ทั้งค่าในคอลัมน์ ชื่อคอลัมน์ และ index**
เป็น `object` ไม่งั้น pickle จะยังอ้าง `ArrowStringArray` แล้วเปิดบนเครื่องเจ้าของไม่ได้ (เซฟผ่าน ไม่มี error ให้เห็น)
**ห้ามเพิ่ม library ที่มี native DLL เป็น dependency หลัก** ถ้าจำเป็นต้องมี fallback Python ล้วน

## ต่อเข้า dp แล้ว
`python forecast.py` → `python push_to_dp.py --pin XXXXXX --month YYYY-MM` → dp เก็บเป็นคอลัมน์ `fc_*`
**ยังไม่มีผลกับการคำนวณ** จนกว่าจะเปิดสวิตช์ "🤖 DP-Forecast" ที่หน้า "ตั้งค่า" ของ dp (ตั้งใจให้รันคู่กันก่อน)
**ยกเว้นหน้า "🛒 เสนอซื้อ (AI)" ของ dp ซึ่งใช้ค่าพยากรณ์เสมอ** (18 ก.ย. 2569) — หน้านั้นคัด SKU ที่โมเดลมั่นใจ
แล้วส่งเข้าคิวให้บอท Auto Approve เปิด PR **ร่าง** ใน Odoo · เกณฑ์ความมั่นใจอ้างจาก backtest ของ skill นี้ล้วน
ถ้าตัวเลข backtest เปลี่ยน ต้องไปทบทวนเกณฑ์ `confOf()` ใน `dp/public/js/app.js` ด้วย

## คำถามที่เจ้าของน่าจะถาม + คำตอบ
- **"เอาไปใส่ในเว็บ dp เลยได้ไหม"** → **ทำแล้ว** (17 ก.ย. 2569) เป็นคอลัมน์ `fc_*` ไม่ทับ AVG เดิม · `python forecast.py` → `python push_to_dp.py --pin XXXXXX --month YYYY-MM` · แผนคือรันคู่กัน 1–2 เดือนก่อนเปิดสวิตช์ถาวร
- **"ทำไมไม่ใช้ deep learning"** → ประวัติมีแค่ 13 จุดต่อ SKU · วิธีที่ถูกคือ global model เทรนรวมทุก SKU (แบบเดียวกับที่ชนะ M5)
- **"ต้องการข้อมูลอะไรเพิ่ม"** → เรียงตามผลตอบแทน: ① ประวัติเบิก**รายวัน** 3 ปีจาก Odoo `stock.move.line` ② **ตารางนัดล่วงหน้า**จาก Revones (ตัวเปลี่ยนเกมจริง) ③ ปฏิทินโปรโมชัน ④ BOM ต่อหัตถการ ⑤ วันเปิดสาขา/ติดตั้งเครื่อง · **GL ไม่ช่วย** (รวมยอดถึงแค่ผังบัญชี ไม่ถึง SKU และปิดงบช้า)
- **"ใส่ฟีเจอร์เพิ่มดีไหม"** → ablation บอกว่าตัดคุณสมบัติสินค้าทิ้งทั้งหมด ความแม่นยำขยับ −0.03 จุด — **คอขวดคือความถี่/ความยาวของประวัติ ไม่ใช่จำนวนคอลัมน์** อย่าไปเสียเวลาหาฟีเจอร์เพิ่ม


## 🌱 จำนวนสาขา / การเติบโต (18 ก.ย. 2569)
- **Lumie ไม่เคยอยู่ในโมเดล** — ไฟล์ Master เป็นของ SLC บริษัทเดียว · ใช้ `pull_from_dp.py` ดึงจาก dp มาก่อน
  แล้วตั้ง `DP_SOURCE=master_lumie.pkl` + `DP_COMPANY=Lumie` ค่อยรัน `run_all.py`
- **ทดสอบแล้วว่าใส่ยอดขายเป็นฟีเจอร์ไม่ช่วย**: 0.7878 → 0.7897 (+0.18 จุด อยู่ในช่วงคลาดเคลื่อน ±3 จุด)
  ยอดใช้ vs ยอดขาย correlation แค่ +0.40 · vs จำนวนสาขา **−0.38** · หารด้วยยอดขายแล้ว**แกว่งขึ้น** (CV 6%→9%)
  **ถ้าเจ้าของถามอีกครั้ง ให้ตอบด้วยตัวเลขชุดนี้ อย่ารื้อทำใหม่**
- การขยายสาขา = เหตุการณ์เชิงโครงสร้าง เรียนจาก 13 จุดไม่ได้ → ใช้ **ตัวคูณที่ประกาศชัด** (`growth_factor.py`)
  ที่มา: `growth_override.json` (คนตั้ง ชนะทุกอย่าง) → จำนวนสาขาจาก `branch_activity.csv` → 1.0
  โซนไม่ขยับ ±10% · จำกัด 0.5–3.0 · ต้องมี ≥ 6 เดือนที่ปิดแล้ว
- `forecast_next_month.csv` มีคอลัมน์ `forecast_raw` / `growth_factor` / `growth_why` ให้ย้อนที่มาได้เสมอ
- **เจ้าของยืนยัน 18 ก.ย. 2569**: Lumie 4 สาขาจริง · SLC ~28 สาขาจริง (รหัสสาขา 30–36 รหัสเกิดจากสาขาเดียวแตกหลายสถานที่)
  → **จำนวนรหัสสาขาที่ขยับ ≠ เปิด/ปิดสาขา** · อย่าเอาไปตีความเป็นการเติบโต และอย่าถามเจ้าของซ้ำ
- **สาขาเพิ่ม (4 → 5, 23 ก.ย. 2569) ≠ ต้องเทรนใหม่** — สาขาไม่ใช่ฟีเจอร์ · ตั้ง `growth_override.json → Lumie.factor 1.25` (5÷4) + why → `forecast.py` → `push_to_dp.py --company Lumie` · ถอยกลับเป็น null เมื่อประวัติมี 5 สาขาแล้ว 2–3 เดือน (กันนับซ้ำ) · เทรนใหม่รายเดือนหลังปิดเดือน → **บอท AURA ตัวที่ 6 ทำให้เองแล้ว** (ดูหัวข้อ 🤖)

## 🤖 รายเดือนอัตโนมัติ — `monthly_forecast.py` = บอท AURA ตัวที่ 6 "dp Forecast Monthly" (23 ก.ย. 2569)
- ผูกใน `_FinanceDailyBots\RunAllBots.ps1` (`Exe = "python"` · working dir = โฟลเดอร์ ml · ต่อท้าย "dp Stock Sync") รันทุกเช้า แต่**ทำจริงเดือนละครั้ง** (marker `logs/forecast_monthly.json`) หลังวันที่ 2
- ลำดับ **Lumie → SLC (ท้ายสุดเสมอ)**: `pull_from_dp` → `growth.py` (ล้มได้) → `run_all` (ตั้ง `DP_SOURCE`/`DP_COMPANY` เอง) → เช็ค "เดือนที่พยากรณ์" ต้องเป็นเดือนปัจจุบัน (ไม่งั้นไม่ push = dp ยังไม่มีเดือนที่เพิ่งปิด) → `push_to_dp --month` → SLC: ส่ง metrics เข้า dp + copy ไป `dp/public/data` + `export_backtest_detail.py` (**ต้อง deploy dp เอง**ถึงจะขึ้นเว็บ)
- PIN: `--pin` / `DP_PIN` / `Auto_Approve_Odoo/config.yaml → dp.pin` — ห้าม hardcode ห้ามพิมพ์ในแชต · exit 0 ผ่าน/ข้าม · 1 ล้ม (ลองใหม่พรุ่งนี้เอง) · 2 ไม่มี PIN
- ทดสอบ `python tests\test_monthly_forecast.py` (18 ข้อ ไม่แตะของจริง) · ทดสอบบนเครื่อง `python monthly_forecast.py --force --dry`
- **ถ้าเจ้าของถาม "เดือนนี้รันโมเดลหรือยัง"** → ดู `logs/forecast_monthly.json` (`month` + `ok` ต่อบริษัท) หรือบรรทัด dp Forecast Monthly ในอีเมล AURA · ยังต้องถอยตัวคูณ Lumie เป็น null ~ธ.ค. 2569 เอง

## 🎯 3 ต.ค. 2569 — ผลทดสอบย้อนหลังรายสินค้าต่อบริษัท
`run_all.py` ส่งออก `backtest_detail.json` (SLC) / `backtest_detail_<co>.json` (อื่น) ให้ dp เองทุกรอบ + เขียน `bt_final.company` · `export_backtest_detail.py` ปฏิเสธถ้าบริษัทไม่ตรง marker (ต้อง `--force`) — รายละเอียดใน CLAUDE.md


## 🐛 4 ต.ค. 2569 — cache panel ข้ามบริษัท (แก้แล้ว) · run_all --company · เดือนในไฟล์ผล
- `panel.build_cached()` เคยใช้ `panel.pkl` เก่าโดยไม่ดูแหล่ง → ผล Lumie 2 ต.ค. 2569 = ผล SLC เก่า · ตอนนี้จำ `panel.sig` (path+mtime ของข้อมูลตั้งต้น) ไม่ตรง = สร้างใหม่
- `load.closed_months()`: จาก dp = 13 เดือนล่าสุด · Excel = 13 เดือนแรก · `run_backtest` 7 รอบ = 7 เดือนล่าสุด (ไม่ fix 6..12)
- `run_all.py --company X` ใช้ `master_x.pkl` เอง (ไม่ต้องตั้ง env) · พิมพ์ข้อมูลตั้งต้น + เดือนที่พยากรณ์ + ⚠ ถ้าเก่า
- `forecast_next_month.csv` มีคอลัมน์ `month` · `push_to_dp.py` อ่านเดือนจากไฟล์ · `--month` ไม่ตรง = หยุด
- ขั้นตอน: `pull_from_dp → run_all --company → push_to_dp` · Lumie ก่อน SLC · รายละเอียดใน CLAUDE.md
## 22 ต.ค. 2569 — ทดลองฟีเจอร์รายวัน (`exp_daily_features.py`) — ยังไม่ได้ผลจริง
เจ้าของถาม: เปลี่ยนจากรายเดือนเป็นรายวันแล้วแม่นขึ้นไหม ถ้าแม่นขึ้นให้ train
- **ข้อเท็จจริงจากซอร์ส:** `panel.py` ทายยอดรายเดือน (y = ยอดเดือน) และมีฟีเจอร์จาก JO รายวัน (jo_lines/jo_n/jo_days/jo_qty + _l1/_l3) อยู่แล้ว · `metrics.json` ล่าสุด: ml 80.9% · p50 81.6% · naive 79.1% · avg12 73.8% (n=7,588, 7 รอบ) · ablation.json ตัดตัวแปรต่างไม่ถึง 0.6 จุด
- **ข้อสรุป:** ไม่เปลี่ยนเป็นโมเดลรายวันเต็มตัว (รายวัน ~0 เกือบหมด → ทายเป็น 0, ผลรวมสะสมความคลาดเคลื่อน, dp ใช้รายเดือน) · ทดลอง "ฟีเจอร์สรุปจากรายวัน" (d_end_gap, d_first_dom, d_share_h2, d_max_share, d_cv_day, d_gap_mean × lag1/rolling3) เข้าโมเดลรายเดือน
- **รัน:** `python exp_daily_features.py [--save]` (ไม่แตะ bt_final.pkl/metrics.json/forecast) · เกณฑ์ผ่าน = p50 Accuracy ≥ +1.0 จุด และชนะ baseline ≥ 5/7 รอบ · ผ่านแล้วค่อยเพิ่ม d_* เข้า `panel.FEATS` + run_all.py
- **ทดสอบสคริปต์:** ข้อมูลสังเคราะห์ (ฟีเจอร์รายวันเป็นสุ่ม) → ได้ −2.3 จุด ซึ่งเป็นผลที่ควรได้ (ฟีเจอร์ไม่มีสัญญาณ = เติมแล้วเสีย) — พิสูจน์แค่ว่าสคริปต์รันจบและเทียบถูกวิธี **ไม่ใช่ผลของข้อมูลจริง**
- JO เฉพาะ SLC · บริษัทอื่นได้ d_* = NaN (model.py คัดทิ้งเอง)
- **ผลรันรอบแรกของเจ้าของ (บนเครื่อง): ใช้ไม่ได้** — `engine = simple` (ไม่มี lightgbm/scikit-learn) ซึ่งไม่ใช้ฟีเจอร์ใดๆ → ต่าง +0.00 ทุกรอบ ไม่ได้แปลว่าฟีเจอร์รายวันไม่ช่วย (และ baseline 77.9% ≠ 81.6% ใน metrics.json เพราะคนละ engine) · สคริปต์แก้แล้ว: ถ้า engine = simple จะหยุดและบอกให้ `pip install lightgbm` ก่อน · ต้องรันซ้ำหลังลง lightgbm จึงจะตัดสินได้
## 22 ต.ค. 2569 (รอบ 3) — ผล exp_segments จริง + นโยบายตาม Class + exp_family.py
- ผลจริง (LightGBM, 6,837 แถว): Accuracy p50 ตาม Class — A 79.1 · AR 83.8 · Assembly 88.0 · B 69.3 · C 74.0 · D 48.9 · E 75.0 · M 30.9 · S −2.8 · avg12 แย่กว่า p50 มากใน A/B/Non-Auto/ยอดแกว่ง · cv6 "แกว่งสุด" ML แพ้ naive (63.6 vs 70.7) · ตัดสินใจ: p50 ครอบคลุม 88.9% แต่ขาด 59.7% ของ SKU×เดือน · q80 93.3/37.6/เกิน 20.2 · q90 95.4/25.5/30.2
- เจ้าของ: ของขาดเจ็บกว่าของเกิน (เกินให้ทีมขายปล่อย) แต่เกินมากก็ไม่ได้ · D = Consumable · M = ยา · S = ซิลิโคน/รากเทียมแยกขนาด → นำไปทำ "วิธีซื้อตาม Class" ใน dp (ดู dp/CLAUDE.md 22 ต.ค. รอบ 12)
- **`exp_family.py`** (ใหม่): Class S ทายระดับรุ่น (รวมทุกขนาด — ชื่อตัด (Size…)/ตัวเลข cc/ml/mm) เทียบรายขนาด + ตัวชี้วัดซื้อระดับรุ่น + 12 รุ่นใหญ่ · ต้องมีคอลัมน์ name ในข้อมูลตั้งต้น · ทดสอบกลไกด้วยข้อมูลสังเคราะห์เท่านั้น · ถ้าระดับรุ่นแม่น (>60%) → ต่อไปทำแผนระดับรุ่น + แบ่งตามสัดส่วนขนาด
## 26 ต.ค. 2569 — 📅 พยากรณ์เดือนที่ 2 (`horizon2.py`, `exp_h2.py`) + คำตอบเรื่อง train ใหม่
- **horizon2.py**: `h2_frame(long, FEATS)` = เลื่อนฟีเจอร์ประวัติ (ทุกตัวใน FEATS ยกเว้น lt is_auto_po whs cls_letter prefix uom moy wd) ไป 1 เดือนภายใน SKU → โมเดลทาย y(t) ด้วยข้อมูลถึง t−2 (direct ไม่ทบความคลาดเคลื่อน) · naive ใน fit_predict กลายเป็นยอด 2 เดือนก่อนเอง · `future_row(long, CLOSED)` คิดฟีเจอร์ของเดือน T+1 ใหม่ทั้งชุด (`_features` = สูตรเดียวกับ panel.build ส่วน lag/rolling — **แก้ panel ต้องแก้คู่กัน**) + moy/wd ของเดือน T+2
- **forecast.py**: หลังเดือนที่ 1 → `fit_predict(h2_frame[t>1], future_row)` × growth factor → คอลัมน์ `month2` / `forecast_month2` (try/except — ล้มแล้วเดือนที่ 1 ส่งได้ปกติ) · **push_to_dp.py** ส่ง `month2` + `fc_next2` (`_f()` กัน NaN) · ไม่มีคอลัมน์ (ไฟล์เก่า) = ไม่ส่ง
- **exp_h2.py**: backtest 7 รอบ เทียบเดือนที่ 1 vs 2 (p50/ml/naive/avg12) · ข้อมูลสังเคราะห์: เดือนที่ 1 81.0% · เดือนที่ 2 72.1% (ตัวเลขสังเคราะห์ ไม่ใช่ของจริง) · รัน `python exp_h2.py`
- **ต้อง train ใหม่ไหม (เจ้าของถาม — logic เปลี่ยน + สาขาเพิ่ม + spike เยอะ)**: logic ที่เปลี่ยนใน dp (Class policy, alertShift, ltBuffer, สลับราย SKU) อยู่**หลัง**โมเดล ไม่ต้อง train เพราะมัน · โมเดล train ใหม่ทุกเดือนอยู่แล้ว (`monthly_forecast.py` บอท AURA หลังวันที่ 2 — ประวัติใหม่รวม spike ล่าสุด) · สาขาเพิ่ม = `growth_factor.py` / `growth_override.json` ไม่ใช่ฟีเจอร์ · รอบนี้ต้องรัน `python monthly_forecast.py --force` เอง 1 ครั้ง (ใช้ LightGBM ที่เพิ่งลง + ได้ fc_next2)
- **26 ต.ค. 2569 แก้ `monthly_forecast.py` (เจ้าของรันแล้วขึ้น "❌ ไม่มี PIN")**: `AAO_CONFIG` เดิมหา `<Demand_Planning_Dashbaord>\Auto_Approve_Odoo\config.yaml` แต่เครื่องใหม่บอทอยู่ `Project\Auto_Approve_Odoo\Auto_Approve\config.yaml` → ไล่หาหลายตำแหน่ง (`_AAO_CANDS` · env `AAO_CONFIG` ทับได้) · **`DEFAULT_URL` ยังเป็น Cloudflare (เลิกใช้แล้ว)** → `http://localhost:8787` และ `--url` ปริยาย = env DP_URL → `url_from_config()` (dp.url ใน config.yaml ของบอท) → localhost · ต้องเปิด Start-Dashboard ก่อนรัน
- **26 ต.ค. 2569 `growth.py` อ่านยอดขายจาก Sale_Partner**: เจ้าของระบุแหล่ง = `Project\Sale_Partner\data\combined\daily_sales_all.parquet` (เครื่องนี้อ่าน parquet ได้ — ข้อห้าม parquet/AppLocker เป็นของเครื่องเก่า) · `SALES_DIRS` เพิ่ม `../../../Sale_Partner` (มาก่อน Daily_sale) · `daily_sales_all.parquet` เป็นแหล่งแรก (env `DP_SALES_FILE` ทับได้) · `_pick_schema` ถ้าไม่ตรง SCHEMAS เดิม จับคู่จาก `ALIASES` (group/date/branch/amount เช่น source_group·date·branch·gross_amount) แล้วพิมพ์รายชื่อคอลัมน์ถ้ายังไม่ครบ · `_from_parquet` อ่านเฉพาะ 4 คอลัมน์ · ทดสอบด้วย parquet สังเคราะห์เท่านั้น — **ยังไม่รู้ชื่อคอลัมน์จริงของไฟล์** · หมายเหตุ: จำนวน "สาขา" = จำนวนชื่อสาขาไม่ซ้ำต่อเดือน (SLC มีรหัสสาขาแตกหลายสถานที่ — ดูหัวข้อ growth ด้านบน)
