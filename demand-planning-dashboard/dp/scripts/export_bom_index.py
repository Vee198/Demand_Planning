# -*- coding: utf-8 -*-
"""ย่อ BOM ของ BOM_COGS ให้เหลือเฉพาะ "เมนูบริการ → วัสดุที่ใช้กี่หน่วย" สำหรับหน้าโปรพิเศษของ dp

    python scripts/export_bom_index.py
    python scripts/export_bom_index.py --src "C:\\Users\\vee.vs\\Desktop\\Project\\BOM_COGS\\public\\margin_data.json"

ทำไมต้องมีไฟล์นี้ (19 ก.ย. 2569)
--------------------------------
เจ้าของขอ: *"ตรงผูกวัสดุ ให้ auto ผูก SKU ที่ใช้เลย ดูจาก BOM นั่นแหละ"*
BOM ตัวจริงอยู่ที่ `BOM_COGS/public/margin_data.json` ซึ่ง **17 MB** — ยัดเข้าเว็บ dp ตรงๆ ไม่ไหว
ไฟล์นี้จึงดึงเฉพาะ 2 อย่างที่หน้าโปรต้องใช้: **ชื่อเมนู** กับ **รหัสวัสดุ + จำนวนต่อ 1 ครั้ง**
เหลือ ~345 KB (gzip 20 KB) · เป็นไฟล์นิ่งใน `public/data/` **ไม่แตะ D1**

⚠️ ข้อจำกัดที่ต้องรู้ก่อนใช้ (เช็คกับข้อมูลจริงแล้ว 19 ก.ย. 2569)
------------------------------------------------------------------
BOM ชุดนี้เป็น **เมนูของ SLC (Revones)** — เมนูฝั่ง Lumie หลายตัว **ไม่มีอยู่ในนั้นเลย**
ค้นแล้วไม่เจอ: `Ultraformer` · `Unnie` · `LUMIÉJAROL` · `Lip Fit` (0 รายการทั้งสี่)
ส่วนที่เจอ: `Botox` 72 เมนู · `Filler` 58 · `White` 73 · `Glow` 26 · `Blink` 14 · `V-Fat` 12 · `Wegovy` 12

→ **เจอเยอะไม่ได้แปลว่าเดาถูก** Botox 72 เมนูคือ 72 ตัวเลือกที่ต่างกันจริงๆ
   หน้าเว็บจึง **เสนอคู่ที่ใกล้เคียง แล้วให้คนกดยืนยัน** ไม่ผูกให้เองเงียบๆ
   (กฎนี้เขียนไว้ใน CLAUDE.md ตั้งแต่ 19 ก.ย. รอบแรกแล้ว — ห้ามข้าม)
"""
import argparse, json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
DEFAULT_SRC = ROOT.parent.parent.parent / 'BOM_COGS' / 'public' / 'margin_data.json'
DEFAULT_OUT = ROOT / 'public' / 'data' / 'bom_index.json'

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--src', default=str(DEFAULT_SRC))
    ap.add_argument('--out', default=str(DEFAULT_OUT))
    a = ap.parse_args()

    src = pathlib.Path(a.src)
    if not src.exists():
        sys.exit(f'❌ ไม่พบ {src}\n   ระบุที่อยู่เองด้วย --src "…\\BOM_COGS\\public\\margin_data.json"')

    d = json.loads(src.read_text(encoding='utf-8'))
    out = []
    for s in d.get('services', []):
        mats = {}
        for b in (s.get('bom_detail') or []):
            try:
                q = float(b.get('qty') or 0)
            except (TypeError, ValueError):
                q = 0.0
            for c in (b.get('codes') or []):
                c = (c or '').strip()
                if c:
                    mats[c] = round(mats.get(c, 0.0) + q, 3)
        if mats:
            out.append({'n': s.get('service_name') or '', 'g': s.get('group') or '', 'm': mats})

    out.sort(key=lambda x: x['n'])
    payload = {
        '_meta': {'src': 'BOM_COGS/public/margin_data.json', 'services': len(out),
                  'note': 'n=ชื่อเมนู g=กลุ่ม m={รหัสวัสดุ: จำนวนต่อ 1 ครั้ง} · เป็นเมนูฝั่ง SLC เมนู Lumie หลายตัวไม่มีในนี้'},
        'services': out,
    }
    dest = pathlib.Path(a.out)
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(json.dumps(payload, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f'✅ เขียน {dest}')
    print(f'   {len(out):,} เมนูที่มี BOM · {dest.stat().st_size/1024:,.0f} KB')
    print('   อย่าลืม npx wrangler deploy')

if __name__ == '__main__':
    main()
