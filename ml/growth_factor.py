# -*- coding: utf-8 -*-
"""growth_factor.py — ตัวคูณปรับค่าพยากรณ์เมื่อ "ขนาดเครือข่าย" เปลี่ยนไปจากตอนที่โมเดลเรียนรู้

ปัญหาที่แก้ (เจ้าของทัก 18 ก.ย. 2569):
  โมเดลเรียนรู้จากประวัติการใช้ของ **ตอนที่มีสาขาเท่าไร** ถ้าวันนี้สาขาเพิ่มขึ้น ค่าพยากรณ์จะต่ำกว่าจริงอย่างเป็นระบบ
  Lumie ขยายจาก 2 → 4 สาขา (ก.ค. 2569) · SLC อยู่ที่ 30–36 สาขา นิ่งมาตลอด 20 เดือน

**ทำไมเป็นตัวคูณที่คนตรวจได้ ไม่ใช่ฟีเจอร์ในโมเดล** — ทดสอบแล้วด้วย backtest ชุดเดียวกัน 7 รอบ:
  ใส่ยอดขาย/จำนวนบิล/จำนวนสาขา (แบบ lag) เป็นฟีเจอร์ → ความแม่นยำ 0.7878 → 0.7897 = **+0.18 จุด**
  ซึ่งอยู่ในช่วงความคลาดเคลื่อนของ backtest เอง (±3 จุด) = **ไม่ได้ช่วยจริง**
  เหตุผล: ยอดใช้สินค้ารวมของ SLC นิ่งมาก (CV 6%) ส่วนยอดขายลดลง 10% — พอหารด้วยยอดขายกลับ**แกว่งขึ้น** (CV 6% → 9%)
  correlation ยอดใช้ vs ยอดขาย = +0.40 เท่านั้น · vs จำนวนสาขา = **−0.38 (ติดลบด้วยซ้ำ)**
  → การขยายสาขาเป็น "เหตุการณ์เชิงโครงสร้าง" ที่เกิดไม่กี่ครั้ง โมเดลเรียนจาก 13 จุดไม่ได้
    วิธีที่ถูกคือปรับด้วยตัวคูณที่ประกาศไว้ชัดๆ แล้วเขียนที่มากำกับ (ตรงกับกฎเจ้าของ "ทุกอย่างต้องมีที่มาที่ไป")

ที่มาของตัวคูณ (เรียงตามลำดับที่ใช้):
  ① `growth_override.json` — คนตั้งเอง ชนะทุกอย่าง (ใช้กับบริษัทที่ข้อมูลสั้น เช่น Lumie)
  ② `branch_activity.csv` (สร้างจาก growth.py) — จำนวนสาขาเฉลี่ย 3 เดือนล่าสุด ÷ ช่วงที่โมเดลเทรน
  ③ ไม่มีข้อมูล → 1.0 (ไม่ปรับอะไร)

กติกาความปลอดภัย
  - **โซนไม่ขยับ ±10%**: ตัวคูณที่ได้ระหว่าง 0.90–1.10 ปัดเป็น 1.0 — จำนวนสาขาแกว่ง ±1–2 สาขาทุกเดือนอยู่แล้ว
    ไม่ควรให้ค่าพยากรณ์ทั้งบริษัทขยับตามความแกว่งนั้น
  - **จำกัด 0.5–3.0**: กันกรณีข้อมูลเพี้ยนแล้วสั่งของผิดมหาศาล · ถ้าโดนจำกัดจะพิมพ์เตือน
  - ต้องมีเดือนที่ปิดแล้ว ≥ 6 เดือนถึงจะคิดให้อัตโนมัติ (ดู growth.MIN_MONTHS)
"""
from __future__ import annotations

import json
import os

import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
ACT = os.path.join(HERE, 'branch_activity.csv')
OVR = os.path.join(HERE, 'growth_override.json')

DEADBAND = 0.10      # ต่างจาก 1.0 ไม่ถึงเท่านี้ = ไม่ปรับ
LO, HI = 0.5, 3.0    # เพดานล่าง/บน
RECENT = 3           # "ตอนนี้" = ค่าเฉลี่ยกี่เดือนล่าสุดที่ปิดแล้ว


def _clamp(f: float) -> tuple[float, str]:
    if LO <= f <= HI:
        return f, ''
    c = min(HI, max(LO, f))
    return c, f' (จำกัดจาก {f:.2f} เพราะออกนอกช่วง {LO}–{HI} ที่ยอมรับได้)'


def factor_for(company: str, train_months: list[str] | None = None) -> dict:
    """คืน {factor, why, source} สำหรับบริษัทหนึ่ง — ไม่มีข้อมูลก็คืน 1.0 พร้อมเหตุผล ไม่ error"""
    co = str(company)
    # ① คนตั้งเอง
    if os.path.exists(OVR):
        try:
            ov = json.load(open(OVR, encoding='utf-8')) or {}
            hit = ov.get(co)
            if isinstance(hit, dict) and hit.get('factor') is not None:
                f, note = _clamp(float(hit['factor']))
                return {'factor': round(f, 3), 'source': 'override',
                        'why': f"ตั้งเองใน growth_override.json: {hit.get('why') or 'ไม่ได้ระบุเหตุผล'}{note}"}
            if isinstance(hit, (int, float)):
                f, note = _clamp(float(hit))
                return {'factor': round(f, 3), 'source': 'override',
                        'why': f'ตั้งเองใน growth_override.json{note}'}
        except Exception as e:                                        # noqa: BLE001
            print(f"อ่าน growth_override.json ไม่ได้ ({e}) — ใช้ค่าอัตโนมัติแทน")
    # ② จากจำนวนสาขา
    if os.path.exists(ACT):
        try:
            t = pd.read_csv(ACT)
            sub = t[t['company'].astype(str).str.upper() == co.upper()].sort_values('m')
            closed = sub.iloc[:-1]                    # เดือนล่าสุดมักยังไม่ปิด
            if len(closed) >= 6:
                now = closed.tail(RECENT)['branches'].mean()
                base = (closed[closed['m'].isin(train_months)] if train_months else closed.iloc[:-RECENT])
                base = base['branches'].mean() if len(base) else closed['branches'].mean()
                if base:
                    raw = float(now / base)
                    if abs(raw - 1) < DEADBAND:
                        return {'factor': 1.0, 'source': 'branches',
                                'why': f'สาขาเฉลี่ย {base:.1f} → {now:.1f} (×{raw:.2f}) '
                                       f'ต่างไม่ถึง {DEADBAND:.0%} จึงไม่ปรับ'}
                    f, note = _clamp(raw)
                    return {'factor': round(f, 3), 'source': 'branches',
                            'why': f'สาขาเฉลี่ย {base:.1f} (ช่วงที่โมเดลเรียน) → {now:.1f} '
                                   f'({RECENT} เดือนล่าสุด){note}'}
            return {'factor': 1.0, 'source': 'none',
                    'why': f'มีเดือนที่ปิดแล้วแค่ {len(closed)} เดือน — สั้นเกินกว่าจะคิดตัวคูณเอง '
                           f'ถ้ารู้ว่าโตขึ้นให้ตั้งเองที่ growth_override.json'}
        except Exception as e:                                        # noqa: BLE001
            print(f"อ่าน branch_activity.csv ไม่ได้ ({e})")
    return {'factor': 1.0, 'source': 'none',
            'why': 'ยังไม่มี branch_activity.csv (รัน python growth.py ก่อน) — ไม่ปรับค่าพยากรณ์'}


def describe(company: str, train_months: list[str] | None = None) -> dict:
    g = factor_for(company, train_months)
    tag = 'ไม่ปรับ' if g['factor'] == 1.0 else ('ปรับขึ้น' if g['factor'] > 1 else 'ปรับลง')
    print(f"ตัวคูณการเติบโตของ {company}: ×{g['factor']} ({tag}) — {g['why']}")
    return g


if __name__ == '__main__':
    import sys
    for co in (sys.argv[1:] or ['SLC', 'Lumie', 'LUMIE']):
        describe(co)
