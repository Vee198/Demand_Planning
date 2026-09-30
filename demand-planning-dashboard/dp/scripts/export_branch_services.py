# -*- coding: utf-8 -*-
"""export_branch_services.py — บริการที่แต่ละสาขาทำ (JO Master) → วัสดุที่ "ควร" ใช้ตาม BOM → ส่งเข้าเว็บ dp

  python scripts/export_branch_services.py --pin <PIN ทีม planner>
  python scripts/export_branch_services.py --pin <PIN> --dry            (คิดอย่างเดียว ไม่ส่ง · เขียน data/branch_services_preview.json)

เจ้าของ (30 ก.ย. 2569): "แต่ละสาขามี Service อะไรบ้าง จาก Jo Master และเทียบว่าของที่สาขานั้นเบิก สัมพันธ์กับ Service ที่ให้บริการไหม"

ที่มา (ไฟล์ในเครื่อง — ไม่ออกนอกเครื่อง):
  JO  : ..\\..\\..\\Rental\\data\\Jo_Master_data.parquet   (1 แถวต่อ jobUUID × บัญชี → เอาแถวละ jobUUID ครั้งเดียว · Status = Active)
  BOM : ..\\..\\..\\BOM_COGS\\public\\margin_data.json      (services[].bom_detail — รหัสวัสดุ = default_code ของ Odoo = items.inv_id)

สูตร (ต่อสาขา ต่อเดือน ต่อวัสดุ):
  ควรใช้ = Σ บริการ [ ครั้งที่ให้บริการ (ServedSession) × วัสดุต่อ 1 ครั้ง ]
    · วัสดุต่อ 1 ครั้ง = ต้นทุนต่อครั้งใน BOM ÷ ต้นทุนต่อหน่วยวัสดุ (BOM_COGS คิดไว้ต่อหน่วยบริการแล้ว
      เช่น Botox Nabota "1 unit": Dressing Set 0.17 บาท/unit = 1/100 ชุด เพราะ 1 เคส ≈ 100 units) → qsrc = "cost"
    · ไม่มีต้นทุนต่อหน่วยวัสดุ → ใช้ช่อง qty (per_session = ต่อจำนวน Job Order) → qsrc = "qty" (ประมาณ ติดป้ายบนหน้าเว็บ)
    · pick_one (ใช้ตัวใดตัวหนึ่งในหลายรหัส) = 1 ต่อครั้ง รวมเป็นกลุ่มเดียว key = "alt:รหัส1|รหัส2…"
  สาขา = รหัส 3 ตัวหลังขีดของ JO (004-CLP → CLP) = ตัวหน้าขีดของ location Odoo (CLP-CNI)
  เดือน = 12 เดือนที่ปิดแล้วล่าสุด (ไม่รวมเดือนปัจจุบัน) = ชุดเดียวกับที่บอทใช้คิด "การใช้ต่อเดือน"

ต้องมี: Python 3 + pandas + pyarrow (ชุดเดียวกับที่โฟลเดอร์ ml / Rental ใช้อยู่)
⚠️ ห้าม hardcode PIN — ส่งผ่าน --pin หรือ env DP_PIN
"""
from __future__ import annotations

import argparse, http.cookiejar, json, os, sys, urllib.request
from collections import defaultdict
from datetime import date
from pathlib import Path

HERE = Path(__file__).resolve()
DP = HERE.parents[1]                       # ...\demand-planning-dashboard\dp
PROJECT = HERE.parents[5] if len(HERE.parents) > 5 else DP   # ...\Project
DEF_JO = PROJECT / "Rental" / "data" / "Jo_Master_data.parquet"
DEF_BOM = PROJECT / "BOM_COGS" / "public" / "margin_data.json"
DEFAULT_URL = "http://localhost:8787"


def closed_months(n: int, today: date | None = None) -> list[str]:
    t = today or date.today()
    y, m = t.year, t.month
    out = []
    for _ in range(n):
        m -= 1
        if m == 0:
            y, m = y - 1, 12
        out.append(f"{y:04d}-{m:02d}")
    return out[::-1]


def branch_code(b: str) -> str:
    s = str(b or "").strip()
    return (s.split("-", 1)[1] if "-" in s else s).upper()


def build(jo_path: Path, bom_path: Path, months: list[str], min_sessions: float = 0) -> dict:
    import pandas as pd
    cols = ["Branch", "Joborderno", "Date", "ServiceID", "ServiceName", "ServedSession", "Status", "jobUUID"]
    df = pd.read_parquet(jo_path, columns=cols)
    df = df[df["Status"].astype(str).str.lower() == "active"].drop_duplicates("jobUUID")
    df["ym"] = pd.to_datetime(df["Date"]).dt.strftime("%Y-%m")
    df = df[df["ym"].isin(months)]
    df["br"] = df["Branch"].map(branch_code)
    df["ServedSession"] = pd.to_numeric(df["ServedSession"], errors="coerce").fillna(0)
    mi = {m: i for i, m in enumerate(months)}

    bom = json.load(open(bom_path, encoding="utf-8"))
    svc_bom = {s["service_id"]: (s.get("bom_detail") or []) for s in bom.get("services", []) if s.get("bom_detail")}
    mat = bom.get("materials") or {}

    g = df.groupby(["br", "Branch", "ServiceID", "ServiceName", "ym"]).agg(s=("ServedSession", "sum"), v=("Joborderno", "nunique")).reset_index()
    out: dict[str, dict] = {}
    cover = defaultdict(lambda: [0.0, 0.0])   # br → [ครั้งที่มี BOM, ครั้งทั้งหมด]
    for (br, full), gb in g.groupby(["br", "Branch"]):
        o = out.setdefault(br, {"name": full, "services": {}, "expect": {}})
        for (sid, sname), gs in gb.groupby(["ServiceID", "ServiceName"]):
            S = [0.0] * len(months); V = [0] * len(months)
            for _, r in gs.iterrows():
                i = mi[r["ym"]]; S[i] += float(r["s"]); V[i] += int(r["v"])
            sv = o["services"].setdefault(sid, {"id": sid, "name": sname, "s": [0.0] * len(months), "v": [0] * len(months), "bom": sid in svc_bom})
            sv["s"] = [a + b for a, b in zip(sv["s"], S)]; sv["v"] = [a + b for a, b in zip(sv["v"], V)]
            tot = sum(S); cover[br][1] += tot
            if sid not in svc_bom:
                continue
            cover[br][0] += tot
            for b in svc_bom[sid]:
                codes = [str(x) for x in (b.get("codes") or []) if x]
                if not codes:
                    continue
                # จำนวนต่อ 1 ครั้งที่ให้บริการ: ใช้ "ต้นทุนต่อครั้ง ÷ ต้นทุนต่อหน่วยวัสดุ" ของ BOM_COGS เป็นหลัก
                # (BOM_COGS คิด cost ต่อหน่วยบริการไว้แล้ว เช่น Botox 1 unit → Dressing Set 0.17 บาท = 1/100 ชุด · ช่อง qty ของบางเมนูเป็นต่อเคส)
                # ไม่มีต้นทุนต่อหน่วยวัสดุ → ถอยไปใช้ qty (per_session = ต่อจำนวน Job Order แทนต่อหน่วย)
                uc = float((mat.get(codes[0]) or {}).get("unit_cost") or 0)
                cost = float(b.get("cost") or 0)
                if uc > 0 and cost > 0:
                    q, base, qsrc = cost / uc, S, "cost"
                else:
                    q, base, qsrc = float(b.get("qty") or 1), (V if b.get("per_session") else S), "qty"
                alt = b.get("type") == "pick_one" and len(codes) > 1
                key = ("alt:" + "|".join(sorted(codes))) if alt else codes[0]
                e = o["expect"].get(key)
                if not e:
                    lab = (mat.get(codes[0]) or {}).get("name") or b.get("desc") or codes[0]
                    e = o["expect"][key] = {"label": b.get("desc") or lab, "codes": codes, "alt": alt, "uom": (mat.get(codes[0]) or {}).get("uom"),
                                            "q": [0.0] * len(months), "val": 0.0, "qsrc": qsrc, "via": {}}
                elif e["qsrc"] != qsrc:
                    e["qsrc"] = "mix"
                add = [x * q for x in base]
                e["q"] = [a + b2 for a, b2 in zip(e["q"], add)]
                e["val"] += sum(S) * cost
                e["via"][sname] = e["via"].get(sname, 0) + sum(add)
    # จัดรูป: services เรียงตามครั้ง · via เหลือ 5 อันดับ · ปัดเลข
    for br, o in out.items():
        sv = sorted(o["services"].values(), key=lambda x: -sum(x["s"]))
        sv = [x for x in sv if sum(x["s"]) > min_sessions]
        o["services"] = [{**x, "s": [round(y, 2) for y in x["s"]]} for x in sv]
        for e in o["expect"].values():
            e["q"] = [round(y, 3) for y in e["q"]]; e["val"] = round(e["val"], 2)
            e["via"] = [[k, round(v, 2)] for k, v in sorted(e["via"].items(), key=lambda kv: -kv[1])[:5]]
        c = cover[br]
        o["bom_cover"] = round(c[0] / c[1], 4) if c[1] else None
    return out


class Dp:
    def __init__(self, url: str, pin: str):
        self.url = url.rstrip("/")
        self.op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
        self.call("/api/login", {"pin": pin})

    def call(self, path: str, body: dict):
        req = urllib.request.Request(self.url + path, data=json.dumps(body).encode("utf-8"),
                                     headers={"content-type": "application/json", "user-agent": "SLC-DP-branch-services/1.0"}, method="POST")
        with self.op.open(req, timeout=120) as r:
            return json.loads(r.read().decode("utf-8") or "{}")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--pin", default=os.environ.get("DP_PIN", ""))
    ap.add_argument("--url", default=os.environ.get("DP_URL", DEFAULT_URL))
    ap.add_argument("--company", default="SLC", help="บริษัทใน dp (JO Master ชุดนี้เป็นของ SLC)")
    ap.add_argument("--jo", default=str(DEF_JO))
    ap.add_argument("--bom", default=str(DEF_BOM))
    ap.add_argument("--months", type=int, default=12)
    ap.add_argument("--dry", action="store_true")
    a = ap.parse_args()
    jo, bomp = Path(a.jo), Path(a.bom)
    for p, what in ((jo, "JO Master (--jo)"), (bomp, "BOM margin_data.json (--bom)")):
        if not p.exists():
            print(f"[ERROR] ไม่พบไฟล์ {what}: {p}"); return 1
    months = closed_months(a.months)
    print(f"อ่าน JO: {jo}\nอ่าน BOM: {bomp}\nเดือน: {months[0]} – {months[-1]}")
    data = build(jo, bomp, months)
    tot_s = sum(sum(x["s"]) for o in data.values() for x in o["services"])
    print(f"ได้ {len(data)} สาขา · {sum(len(o['services']) for o in data.values()):,} บริการ×สาขา · รวม {tot_s:,.0f} ครั้ง")
    for br, o in sorted(data.items(), key=lambda kv: -sum(sum(x['s']) for x in kv[1]['services']))[:8]:
        print(f"  {br:5s} {o['name']:10s} บริการ {len(o['services']):4d} · วัสดุที่ควรใช้ {len(o['expect']):4d} รายการ · BOM ครอบคลุม {((o['bom_cover'] or 0) * 100):.0f}% ของครั้ง")
    if a.dry:
        outp = DP / "data" / "branch_services_preview.json"; outp.parent.mkdir(parents=True, exist_ok=True)
        json.dump({"months": months, "branches": data}, open(outp, "w", encoding="utf-8"), ensure_ascii=False)
        print(f"--dry: ไม่ได้ส่ง · เขียนตัวอย่างไว้ที่ {outp}"); return 0
    if not a.pin:
        print("[ERROR] ต้องใส่ --pin (PIN ทีม planner) หรือ env DP_PIN"); return 1
    try:
        dp = Dp(a.url, a.pin)
    except Exception as e:  # noqa: BLE001
        print(f"[ERROR] ต่อเว็บ dp ไม่ได้ ({a.url}) — เปิด Start-Dashboard.bat ก่อน · {e}"); return 1
    items = list(data.items()); step = 5
    for i in range(0, len(items), step):
        part = dict(items[i:i + step])
        dp.call("/api/import/branch-services", {"company": a.company, "months": months, "branches": part, "replace": i == 0,
                                                 "final": i + step >= len(items), "totals": {"branches": len(items)},
                                                 "note": f"JO {jo.name} + BOM {bomp.name}"})
        print(f"  ส่งแล้ว {min(i + step, len(items))}/{len(items)} สาขา")
    print("เสร็จ — เปิดหน้า 🏬 เบิกรายสาขา แล้วกดชื่อสาขา จะเห็นการ์ด 🩺 บริการ × ของที่เบิก")
    return 0


if __name__ == "__main__":
    sys.exit(main())
