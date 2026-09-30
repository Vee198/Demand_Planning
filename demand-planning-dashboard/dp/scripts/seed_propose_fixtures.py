# -*- coding: utf-8 -*-
"""สร้างข้อมูลตั้งต้นของเทสต์หน้า "เสนอซื้อ (AI)" ขึ้นมาใหม่ (ฐานข้อมูล local เท่านั้น)

    python scripts/seed_propose_fixtures.py

ทำไมต้องมีไฟล์นี้ (19 ก.ย. 2569)
--------------------------------
`scripts/e2e_propose.py` พึ่งข้อมูลตั้งต้นชุดหนึ่งที่เคยถูกใส่ไว้ในฐานข้อมูล local ด้วยมือ
แล้ว **ไม่มีใครเก็บวิธีสร้างไว้เลย** พอ `e2e_phase2.mjs` ยิง import แบบ replace:true
(ซึ่งล้างตัวเลขฝั่ง Odoo ของทั้งบริษัทเป็น 0 ตามดีไซน์) ข้อมูลชุดนี้ก็หายถาวร
และเทสต์ก็ล้มโดยที่ไม่ใช่ความผิดของโค้ด — เสียเวลาไล่หาสาเหตุมาแล้วหลายรอบ

ไฟล์นี้ทำให้สร้างกลับมาได้ในคำสั่งเดียว **รันซ้ำได้ ไม่สะสมขยะ**

⚠️ เขียนลงฐานข้อมูล **local** (`.wrangler/state`) เท่านั้น — ห้ามใช้กับ --remote เด็ดขาด

สิ่งที่แต่ละตัวมีไว้พิสูจน์
--------------------------
| รหัส                | ควรได้         | เพราะ                                         |
|---------------------|----------------|-----------------------------------------------|
| IN000001290         | มั่นใจ **สูง** | Smooth · ใช้ครบ 12/12 เดือน · ตัวคูณเผื่อ 1.5× |
| FM2-79-W03005-04    | มั่นใจ ปานกลาง | Smooth แต่ใช้ 8/12 เดือน                       |
| IN000001231         | มั่นใจ ปานกลาง | Intermittent · ใช้ 7/12 เดือน                  |
| IN000009999         | **ไม่เสนอ**    | กลุ่ม Lumpy — backtest บอกว่าทายไม่ได้         |
| IN000008888         | **ไม่เสนอ**    | กลุ่ม Erratic                                  |
| IN000007777         | **ไม่เสนอ**    | ประวัติสั้น / ไม่มีการใช้                        |

**3 ตัวล่างตั้งเฉพาะคอลัมน์ `fc_*` ห้ามแตะยอดใช้หรือสต็อก** — เป็นข้อมูลที่ใช้ร่วมกับเทสต์อื่น (ดูหมายเหตุในโค้ด)
"""
import json, subprocess, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
DB = 'demand-planning'

# code: (usage 12 เดือน, คงเหลือ, PO ค้าง, lead time, fc_next, fc_mult, seg)
FIX = {
    'IN000001290':      ([40, 44, 38, 42, 45, 41, 39, 43, 46, 44, 42, 45], 30, 0, 15, 48, 1.5, 'Smooth (ใช้สม่ำเสมอ)'),
    'FM2-79-W03005-04': ([20, 0, 18, 22, 0, 19, 21, 0, 20, 23, 0, 22],     18, 0, 12, 24, 2.6, 'Smooth (ใช้สม่ำเสมอ)'),
    'IN000001231':      ([0, 12, 0, 15, 0, 11, 0, 14, 0, 13, 0, 16],       10, 2, 12, 15, 3.0, 'Intermittent (ใช้เป็นช่วง)'),
    'IN000002188':      ([8, 9, 7, 10, 8, 9, 8, 7, 9, 10, 8, 9],           12, 0, 50, 10, 2.0, 'Smooth (ใช้สม่ำเสมอ)'),
}

# WARN: 3 รหัสนี้ **ห้ามแตะ usage_json / soh** — มันถูกใช้เป็นข้อมูลตั้งต้นของเทสต์อื่นด้วย
# โดยเฉพาะ IN000009999 = "Wegovy ปากกาลดน้ำหนัก" ที่ e2e_stats_clearance.py ใช้พิสูจน์
# เคส "ของนิ่งสนิท ไม่มีการเบิกเลย 12 เดือน + ใกล้หมดอายุ" (40 ชิ้น x 8,900 = 356,000 บาท)
# เคยเผลอเขียนทับยอดใช้ของมันรอบหนึ่งแล้ว เทสต์ระบายของล้มทันที 5 ข้อ (19 ก.ย. 2569)
# -> ที่นี่จึงตั้งเฉพาะคอลัมน์ fc_* ซึ่งเป็นสิ่งเดียวที่เทสต์ propose ต้องการจากมัน
#   (ทั้งสามตัวต้องถูก "คัดออก" จากหน้าเสนอซื้อ — Lumpy / Erratic / ประวัติสั้น)
FC_ONLY = {
    'IN000009999': (95, 5.5, 'Lumpy (กระโดด)'),
    'IN000008888': (60, 4.8, 'Erratic (ผันผวนแรง)'),
    'IN000007777': (8,  2.0, 'Smooth (ใช้สม่ำเสมอ)'),
}

def run(sql):
    r = subprocess.run(['npx', 'wrangler', 'd1', 'execute', DB, '--local', '--command', sql, '--json'],
                       cwd=ROOT, capture_output=True, text=True)
    if r.returncode != 0:
        print(r.stdout[-800:]); print(r.stderr[-800:]); sys.exit(f'❌ คำสั่งล้ม: {sql[:80]}')
    return r.stdout

def q(v):
    return "NULL" if v is None else "'" + str(v).replace("'", "''") + "'"

print('สร้างข้อมูลตั้งต้นของเทสต์ "เสนอซื้อ (AI)" ในฐานข้อมูล local')
for code, (fc, mult, seg) in FC_ONLY.items():
    run(f"UPDATE items SET fc_next = {fc}, fc_mult = {mult}, fc_seg = {q(seg)}, "
        f"fc_abc = 'C', fc_month = '2026-10', fc_ts = '2026-09-19T00:00:00.000Z' "
        f"WHERE company = 'SLC' AND code = {q(code)}")
    print(f'  OK {code:22} ตั้งเฉพาะค่าพยากรณ์ ({seg}) — ไม่แตะยอดใช้/สต็อก')
for code, (u, soh, po, lt, fc, mult, seg) in FIX.items():
    nz = sum(1 for x in u[-12:] if x)
    run(f"""UPDATE items SET usage_json = {q(json.dumps(u))}, soh_ekw = {soh}, po_out_ekw = {po},
             lt_days = {lt}, fc_next = {fc}, fc_mult = {mult}, fc_seg = {q(seg)},
             fc_abc = 'A', fc_month = '2026-10', fc_ts = '2026-09-19T00:00:00.000Z'
             WHERE company = 'SLC' AND code = {q(code)}""")
    print(f'  ✓ {code:22} ใช้ {nz}/12 เดือน · คงเหลือ {soh} · LT {lt}d · พยากรณ์ {fc} · {seg}')

# เดือนอ้างอิงต้องมีครบ 12 ช่อง ไม่งั้นกราฟและ AVG จะเพี้ยน
months = json.dumps([f'2025-{m:02d}' for m in range(10, 13)] + [f'2026-{m:02d}' for m in range(1, 10)])
run(f"""INSERT INTO settings (key, value) VALUES ('monthsBy', {q(json.dumps({'SLC': json.loads(months)}))})
        ON CONFLICT(key) DO UPDATE SET value = excluded.value""")
print('  ✓ ตั้งเดือนอ้างอิง 12 เดือนให้ SLC')
print('\nเสร็จแล้ว — รันเทสต์ได้เลย:  python scripts/e2e_propose.py http://127.0.0.1:<port>')
