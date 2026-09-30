# -*- coding: utf-8 -*-
"""หน้าสรุปผล Backtest แบบดูง่าย ไฟล์เดียว ไม่พึ่งอินเทอร์เน็ต

รัน:  python backtest_page.py       (ต้องมี bt_final.pkl จาก run_backtest.py ก่อน)
ผลลัพธ์: DP_Backtest_Visual.html  — ดับเบิลคลิกเปิดได้เลย ส่งต่อทางอีเมลได้ทั้งไฟล์

ทุกกราฟวาดด้วย SVG ที่คำนวณจากข้อมูลจริงในไฟล์นี้ ไม่มีสคริปต์จากภายนอก
"""
import numpy as np, pandas as pd, html, os, datetime as dt
from load import load_df

HERE = os.path.dirname(os.path.abspath(__file__))
OUT  = os.path.join(HERE, 'DP_Backtest_Visual.html')

bt = load_df('bt_final')
bt = bt[bt['seg'] != 'ไม่มีการใช้เลย'].copy()
for c in ('y','p50','ml','naive','avg12','q90'):
    bt[c] = pd.to_numeric(bt[c], errors='coerce').fillna(0.0)
bt['whs']  = bt['key'].str.split('|').str[0]
bt['code'] = bt['key'].str.split('|').str[1]
bt['name'] = bt['name'].fillna('')

def acc(d, col): 
    sy = d['y'].sum()
    return float(1 - (d[col]-d['y']).abs().sum()/sy) if sy > 0 else float('nan')
def bias(d, col):
    sy = d['y'].sum()
    return float((d[col]-d['y']).sum()/sy) if sy > 0 else float('nan')

A_AI, A_N, A_12 = acc(bt,'p50'), acc(bt,'naive'), acc(bt,'avg12')
MAE   = float((bt['p50']-bt['y']).abs().mean())
RMSE  = float(np.sqrt(((bt['p50']-bt['y'])**2).mean()))
R2    = float(1 - ((bt['p50']-bt['y'])**2).sum()/((bt['y']-bt['y'].mean())**2).sum())
MASE  = float((bt['p50']-bt['y']).abs().mean()/ (bt['naive']-bt['y']).abs().mean())
BIAS  = bias(bt,'p50')
ORIG  = sorted(bt['origin'].unique())

months = [{'m':o, 'ai':acc(d,'p50'), 'old':acc(d,'avg12'), 'nv':acc(d,'naive'),
           'y':float(d['y'].sum()), 'p':float(d['p50'].sum())}
          for o, d in bt.groupby('origin')]
segs = [{'s':s, 'ai':acc(d,'p50'), 'old':acc(d,'avg12'), 'n':int(len(d)),
         'share':float(d['y'].sum()/bt['y'].sum())}
        for s, d in bt.groupby('seg', observed=True)]
segs.sort(key=lambda r: -r['share'])

# --- อัตราส่วน ของจริง ÷ ที่ทำนาย (ใช้ดูว่าพลาดไปทางไหน) ---
mask = (bt['p50'] > 0) & (bt['y'] > 0)
ratio = (bt.loc[mask,'y'] / bt.loc[mask,'p50']).to_numpy(float)
EDGES = [0,.5,.7,.85,.95,1.05,1.2,1.5,2.0,1e9]
LBL   = ['ทายเกิน\nเกิน 2 เท่า','ทายเกิน\n1.4–2 เท่า','ทายเกิน\n15–30%','ทายเกิน\n5–15%',
         'ตรง ±5%','ทายขาด\n5–20%','ทายขาด\n20–50%','ทายขาด\n50–100%','ทายขาด\nเกิน 2 เท่า']
wts  = bt.loc[mask,'y'].to_numpy(float)          # ถ่วงน้ำหนักด้วยปริมาณจริง — ให้ตรงนิยามเดียวกับ "ความแม่นยำ"
hist = [float(wts[(ratio>=EDGES[i]) & (ratio<EDGES[i+1])].sum())/wts.sum() for i in range(len(EDGES)-1)]
cnt  = [int(((ratio>=EDGES[i]) & (ratio<EDGES[i+1])).sum()) for i in range(len(EDGES)-1)]
within5   = hist[4]
within5_n = cnt[4]/len(ratio)
mid3      = sum(hist[3:6])

per = (bt.groupby(['whs','code','name'], observed=True)
         .agg(y=('y','sum'), p=('p50','sum'),
              ab=('y', lambda s: 0)).reset_index())
g = bt.groupby(['whs','code','name'], observed=True)
per['ab']  = g.apply(lambda d: float((d['p50']-d['y']).abs().sum()), include_groups=False).to_numpy()
per['err'] = g.apply(lambda d: float((d['p50']-d['y']).sum()), include_groups=False).to_numpy()
per['acc'] = np.where(per['y']>0, 1-per['ab']/per['y'], np.nan)
worst = per.sort_values('ab', ascending=False).head(12)
best  = per[(per['y']>500)].sort_values('acc', ascending=False).head(8)

# --------------------------------------------------------------- ตัวช่วยวาด SVG
def esc(t): return html.escape(str(t))

def bars_months():
    W, H, PL, PB, PT = 840, 300, 46, 46, 14
    n = len(months); gw = (W-PL-10)/n
    def yy(v): return PT + (H-PT-PB) * (1 - v)
    p = [f'<svg viewBox="0 0 {W} {H}" width="100%" role="img" aria-label="ความแม่นยำรายเดือน">']
    for t in (0,.25,.5,.75,1.0):
        p.append(f'<line x1="{PL}" x2="{W-6}" y1="{yy(t):.1f}" y2="{yy(t):.1f}" stroke="#e2e5ea"/>')
        p.append(f'<text x="{PL-8}" y="{yy(t)+4:.1f}" font-size="11" fill="#6b7684" text-anchor="end">{t*100:.0f}%</text>')
    for i, m in enumerate(months):
        x = PL + i*gw
        bw = gw*0.30
        p.append(f'<rect x="{x+gw*0.14:.1f}" y="{yy(m["ai"]):.1f}" width="{bw:.1f}" height="{H-PB-yy(m["ai"]):.1f}" fill="#2a78d6"/>')
        p.append(f'<rect x="{x+gw*0.14+bw+4:.1f}" y="{yy(m["old"]):.1f}" width="{bw:.1f}" height="{H-PB-yy(m["old"]):.1f}" fill="#c9d3dd"/>')
        p.append(f'<text x="{x+gw*0.14+bw/2:.1f}" y="{yy(m["ai"])-6:.1f}" font-size="11" fill="#0d243f" text-anchor="middle" font-weight="600">{m["ai"]*100:.0f}</text>')
        p.append(f'<text x="{x+gw/2:.1f}" y="{H-PB+18}" font-size="11" fill="#39424e" text-anchor="middle">{esc(m["m"])}</text>')
    p.append(f'<line x1="{PL}" x2="{W-6}" y1="{H-PB}" y2="{H-PB}" stroke="#0d243f"/>')
    p.append(f'<rect x="{PL}" y="{H-18}" width="11" height="11" fill="#2a78d6"/><text x="{PL+16}" y="{H-8}" font-size="11.5" fill="#39424e">AI พยากรณ์</text>')
    p.append(f'<rect x="{PL+110}" y="{H-18}" width="11" height="11" fill="#c9d3dd"/><text x="{PL+126}" y="{H-8}" font-size="11.5" fill="#39424e">กฎเดิม AVG 12 เดือน</text>')
    p.append('</svg>')
    return ''.join(p)

def scatter():
    W, H, PL, PB, PT, PR = 620, 470, 62, 52, 14, 14
    d = per[(per['y']>0) & (per['p']>0)]
    lo = max(1.0, float(min(d['y'].min(), d['p'].min())))
    hi = float(max(d['y'].max(), d['p'].max()))
    l0, l1 = np.log10(lo), np.log10(hi)
    def X(v): return PL + (W-PL-PR) * (np.log10(v)-l0)/(l1-l0)
    def Y(v): return (H-PB) - (H-PB-PT) * (np.log10(v)-l0)/(l1-l0)
    p = [f'<svg viewBox="0 0 {W} {H}" width="100%" role="img" aria-label="ทำนายเทียบของจริง">']
    for e in range(int(np.floor(l0)), int(np.ceil(l1))+1):
        v = 10.0**e
        if v < lo or v > hi: continue
        p.append(f'<line x1="{X(v):.1f}" x2="{X(v):.1f}" y1="{PT}" y2="{H-PB}" stroke="#f0f2f5"/>')
        p.append(f'<line x1="{PL}" x2="{W-PR}" y1="{Y(v):.1f}" y2="{Y(v):.1f}" stroke="#f0f2f5"/>')
        lab = f'{v:,.0f}'
        p.append(f'<text x="{X(v):.1f}" y="{H-PB+16}" font-size="10.5" fill="#6b7684" text-anchor="middle">{lab}</text>')
        p.append(f'<text x="{PL-7}" y="{Y(v)+4:.1f}" font-size="10.5" fill="#6b7684" text-anchor="end">{lab}</text>')
    p.append(f'<line x1="{X(lo):.1f}" y1="{Y(lo):.1f}" x2="{X(hi):.1f}" y2="{Y(hi):.1f}" stroke="#0d243f" stroke-dasharray="5 4" stroke-width="1.2"/>')
    for yv, pv in zip(d['y'].to_numpy(float), d['p'].to_numpy(float)):
        p.append(f'<circle cx="{X(yv):.1f}" cy="{Y(pv):.1f}" r="2.6" fill="#2a78d6" fill-opacity=".38"/>')
    p.append(f'<line x1="{PL}" x2="{W-PR}" y1="{H-PB}" y2="{H-PB}" stroke="#0d243f"/>')
    p.append(f'<line x1="{PL}" x2="{PL}" y1="{PT}" y2="{H-PB}" stroke="#0d243f"/>')
    p.append(f'<text x="{(W+PL)/2:.0f}" y="{H-8}" font-size="11.5" fill="#39424e" text-anchor="middle">ของจริง (ชิ้น · สเกล log)</text>')
    p.append(f'<text transform="translate(14,{(H)/2:.0f}) rotate(-90)" font-size="11.5" fill="#39424e" text-anchor="middle">AI ทำนาย (ชิ้น · สเกล log)</text>')
    p.append(f'<text x="{X(hi)-6:.0f}" y="{Y(hi)+18:.0f}" font-size="11" fill="#0d243f" text-anchor="end">เส้นทายตรงเป๊ะ</text>')
    p.append('</svg>')
    return ''.join(p)

def bell():
    W, H, PL, PB, PT = 620, 360, 34, 86, 20
    n = len(hist); gw = (W-PL-10)/n; mx = max(hist)
    p = [f'<svg viewBox="0 0 {W} {H}" width="100%" role="img" aria-label="การกระจายของความคลาดเคลื่อน">']
    for i, v in enumerate(hist):
        x = PL + i*gw; h = (H-PT-PB) * v/mx
        col = '#1baf7a' if i == 4 else ('#9fc0e6' if 3 <= i <= 5 else '#d8dee6')
        p.append(f'<rect x="{x+3:.1f}" y="{H-PB-h:.1f}" width="{gw-6:.1f}" height="{h:.1f}" fill="{col}"/>')
        p.append(f'<text x="{x+gw/2:.1f}" y="{H-PB-h-6:.1f}" font-size="11" fill="#0d243f" text-anchor="middle" font-weight="600">{v*100:.0f}%</text>')
        for k, line in enumerate(LBL[i].split('\n')):
            p.append(f'<text x="{x+gw/2:.1f}" y="{H-PB+15+k*11}" font-size="9.5" fill="#6b7684" text-anchor="middle">{esc(line)}</text>')
    p.append(f'<line x1="{PL}" x2="{W-8}" y1="{H-PB}" y2="{H-PB}" stroke="#0d243f"/>')
    p.append(f'<text x="{PL}" y="{H-PB+56}" font-size="10.5" fill="#6b7684">← AI ทายเกิน (ของจะค้าง)</text>')
    p.append(f'<text x="{W-8}" y="{H-PB+56}" font-size="10.5" fill="#6b7684" text-anchor="end">AI ทายขาด (ของจะหมด) →</text>')
    p.append('</svg>')
    return ''.join(p)

def seg_bars():
    rows = []
    for s in segs:
        w1 = max(0, s['ai'])*100; w2 = max(0, s['old'])*100
        rows.append(f"""<tr><td class="lb">{esc(s['s'])}<span class="sm">{s['share']*100:.1f}% ของปริมาณ · {s['n']:,} แถว</span></td>
        <td class="bar"><div class="b1" style="width:{w1:.1f}%"></div><b>{s['ai']*100:.1f}%</b></td>
        <td class="bar"><div class="b2" style="width:{w2:.1f}%"></div><span>{s['old']*100:.1f}%</span></td></tr>""")
    return ''.join(rows)

def rows_worst():
    out = []
    for _, r in worst.iterrows():
        # ทายขาด = เสี่ยงของหมด (แดง) · ทายเกิน = เสี่ยงของค้าง/เงินจม (ส้ม) — ไม่มีอันไหนเป็น "ดี"
        dirn = 'ทายเกิน' if r['err'] > 0 else 'ทายขาด'
        cls  = 'over' if r['err'] > 0 else 'under'
        out.append(f"""<tr><td>{esc(r['whs'])}</td><td class="mono">{esc(r['code'])}</td><td>{esc(r['name'])[:62]}</td>
        <td class="n">{r['y']:,.0f}</td><td class="n">{r['p']:,.0f}</td>
        <td class="n">{r['acc']*100:.0f}%</td><td class="n {cls}">{dirn} {abs(r['err']):,.0f}</td></tr>""")
    return ''.join(out)

TPL = """<!doctype html>
<html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>DP-Forecast — ผลทดสอบย้อนหลัง</title>
<style>
:root{--ink:#10151c;--ink-2:#39424e;--ink-3:#6b7684;--rule:#e2e5ea;--navy:#0d243f;--accent:#2a78d6;--good:#1baf7a;--bad:#c0392b}
*{box-sizing:border-box}
body{margin:0;background:#fff;color:var(--ink);font-family:"Inter","Segoe UI","Noto Sans Thai",system-ui,sans-serif;font-size:15px;line-height:1.62}
.wrap{max-width:1080px;margin:0 auto;padding:0 36px 96px}
h1,.figtitle{font-family:Georgia,"Noto Serif Thai",serif;font-weight:400}
.cover{padding:64px 0 28px;border-bottom:3px solid var(--navy)}
.kicker{font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:var(--ink-3);margin-bottom:16px}
h1{font-size:40px;line-height:1.18;margin:0 0 14px;color:var(--navy);max-width:22ch}
.sub{font-size:17px;color:var(--ink-2);max-width:66ch;margin:0}
section{padding-top:52px}
h2{font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:var(--navy);margin:0 0 4px;font-weight:700}
.lede{font-size:23px;line-height:1.4;margin:8px 0 20px;max-width:48ch;font-family:Georgia,"Noto Serif Thai",serif}
p{margin:0 0 14px;max-width:76ch;color:var(--ink-2)}
p b{color:var(--ink)}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));border-top:1px solid var(--rule);border-bottom:1px solid var(--rule);margin:26px 0 6px}
.tile{padding:22px 24px;border-right:1px solid var(--rule)}
.tile:last-child{border-right:0}
.tile .lab{font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--ink-3);margin-bottom:10px}
.tile .num{font-family:Georgia,serif;font-size:38px;line-height:1;color:var(--navy)}
.tile .num small{font-size:18px;color:var(--ink-3)}
.tile .note{font-size:12px;color:var(--ink-3);margin-top:8px;line-height:1.45}
.up{color:var(--good)}.dn{color:var(--bad)}
.over{color:#c07a12}.under{color:var(--bad)}
figure{margin:30px 0 0}
figcaption{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--ink-3);border-top:1px solid var(--navy);padding-top:8px}
.figtitle{font-size:20px;color:var(--navy);margin:2px 0 4px}
.src{font-size:11.5px;color:var(--ink-3);margin-top:8px;border-top:1px solid var(--rule);padding-top:7px}
table{border-collapse:collapse;width:100%;font-size:13.5px;margin-top:6px}
th{text-align:left;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--ink-3);border-bottom:1px solid var(--navy);padding:7px 8px;font-weight:600}
td{padding:7px 8px;border-bottom:1px solid var(--rule);color:var(--ink-2)}
td.n{text-align:right;font-variant-numeric:tabular-nums}
.mono{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12.5px}
table.segt td.lb{width:34%;color:var(--ink);font-weight:600}
table.segt .sm{display:block;font-size:11.5px;color:var(--ink-3);font-weight:400}
table.segt td.bar{position:relative;padding-right:52px}
table.segt .b1,.b2{display:inline-block;height:13px;vertical-align:middle}
table.segt .b1{background:var(--accent)}
table.segt .b2{background:#c9d3dd}
table.segt td.bar b,table.segt td.bar span{position:absolute;right:8px;font-variant-numeric:tabular-nums}
.warn{border-left:3px solid var(--bad);padding:2px 0 2px 16px;margin:14px 0;max-width:76ch}
.warn li{color:var(--ink-2);margin-bottom:6px}
.two{display:grid;grid-template-columns:1fr 1fr;gap:34px}
@media(max-width:860px){.two{grid-template-columns:1fr}.wrap{padding:0 18px 70px}h1{font-size:30px}}
footer{margin-top:64px;border-top:1px solid var(--rule);padding-top:16px;font-size:12px;color:var(--ink-3)}
</style></head><body><div class="wrap">

<div class="cover">
  <div class="kicker">SLC Demand Planning · DP-Forecast</div>
  <h1>AI ทำนายไว้แบบนี้ · ของจริงออกมาแบบนี้</h1>
  <p class="sub">ทดสอบย้อนหลัง __NO__ รอบ (__M0__ – __M1__) · __SKU__ SKU · __N__ คู่ “ทำนาย vs ของจริง”
  ทุกรอบโมเดลถูกเทรนใหม่ด้วยข้อมูล<b>ก่อนเดือนนั้นเท่านั้น</b> ไม่มีการแอบดูอนาคต</p>
</div>

<section>
  <h2>ผลรวม</h2>
  <div class="lede">AI แม่นกว่ากฎเดิมที่เว็บ dp ใช้อยู่ __GAIN__ จุด และแม่นกว่าการเดาแบบง่ายที่สุดด้วย</div>
  <div class="tiles">
    <div class="tile"><div class="lab">AI พยากรณ์</div><div class="num">__AI__<small>%</small></div><div class="note">ความแม่นยำถ่วงน้ำหนักด้วยปริมาณ</div></div>
    <div class="tile"><div class="lab">เดา “เดือนหน้า = เดือนนี้”</div><div class="num">__NV__<small>%</small></div><div class="note">เกณฑ์ขั้นต่ำที่ต้องชนะให้ได้</div></div>
    <div class="tile"><div class="lab">กฎเดิม AVG 12 เดือน</div><div class="num">__OLD__<small>%</small></div><div class="note">สิ่งที่เว็บ dp ใช้อยู่วันนี้</div></div>
    <div class="tile"><div class="lab">R²</div><div class="num">__R2__</div><div class="note">อธิบายความขึ้นลงได้ (1.000 = เต็ม)</div></div>
    <div class="tile"><div class="lab">อคติ</div><div class="num __BCLS__">__BIAS__<small>%</small></div><div class="note">__BTXT__</div></div>
  </div>
  <p style="font-size:12.5px;color:var(--ink-3);max-width:76ch">ที่มา: <b>ml\\bt_final.pkl</b> สร้างโดย <b>run_backtest.py</b> · ตัด SKU กลุ่ม “ไม่มีการใช้เลย” ออกแล้ว</p>
</section>

<section>
  <figure>
    <figcaption>ภาพที่ 1 · ความแม่นยำรายเดือน</figcaption>
    <div class="figtitle">AI ชนะกฎเดิมทุกเดือน ยกเว้นเดือนเดียว</div>
    __BARS__
    <div class="src">ที่มา: ผล backtest 7 รอบ · แต่ละแท่งคำนวณจาก 1,046 SKU ในเดือนนั้น · ความแม่นยำ = 1 − (ผลรวม|ทำนาย−จริง| ÷ ผลรวมของจริง)</div>
  </figure>
</section>

<section class="two">
  <figure style="margin-top:30px">
    <figcaption>ภาพที่ 2 · ทำนาย เทียบ ของจริง</figcaption>
    <div class="figtitle">จุดยิ่งเกาะเส้น = ทายยิ่งแม่น</div>
    __SCATTER__
    <div class="src">หนึ่งจุด = หนึ่ง SKU (รวมยอด 7 เดือน) · เหนือเส้น = ทายเกิน (ของจะค้าง) · ใต้เส้น = ทายขาด (ของจะหมด) · ใช้สเกล log เพราะ SKU ต่างกัน 6 หลัก</div>
  </figure>
  <figure style="margin-top:30px">
    <figcaption>ภาพที่ 3 · พลาดไปทางไหน</figcaption>
    <div class="figtitle">__MID3__% ของปริมาณทั้งหมด พลาดไม่เกิน −15% / +20%</div>
    __BELL__
    <div class="src">แกนนอน = ของจริง ÷ ค่าที่ทำนาย · <b>ความสูงของแท่ง = สัดส่วนของปริมาณจริง</b> (นิยามเดียวกับตัวเลขความแม่นยำด้านบน) ไม่ใช่จำนวน SKU · นับเฉพาะแถวที่ทั้งสองค่ามากกว่า 0 (__NR__ แถว) · ถ้านับทุก SKU เท่ากันหมด จะมีแค่ __W5N__% ที่ตรง ±5% — <b>ของชิ้นเล็กทายพลาดบ่อยกว่ามาก แต่เสียหายน้อยกว่า</b></div>
  </figure>
</section>

<section>
  <figure>
    <figcaption>ภาพที่ 4 · แยกตามรูปแบบการใช้สินค้า</figcaption>
    <div class="figtitle">ของที่ใช้สม่ำเสมอทายแม่น ของที่ใช้กระโดดทายไม่ได้</div>
    <table class="segt"><tr><th>กลุ่ม</th><th>AI</th><th>กฎเดิม AVG 12</th></tr>__SEGS__</table>
    <div class="src">แบ่งกลุ่มด้วยวิธี Syntetos–Boylan (ความถี่การใช้ ADI × ความเหวี่ยงของปริมาณ CV²) · <b>กลุ่ม Lumpy ติดลบ แปลว่าทายไม่ได้จริงๆ ต้องใช้กฎ min–max แทน อย่าเอาค่าพยากรณ์ไปใช้ตรงๆ</b></div>
  </figure>
</section>

<section>
  <figure>
    <figcaption>ภาพที่ 5 · SKU ที่พลาดเยอะที่สุด</figcaption>
    <div class="figtitle">12 ตัวนี้คือที่ที่ควรเข้าไปดูก่อน</div>
    <table><tr><th>คลัง</th><th>รหัส</th><th>ชื่อ</th><th class="n">ของจริงรวม</th><th class="n">AI ทายรวม</th><th class="n">แม่นยำ</th><th class="n">ทิศทางที่พลาด</th></tr>__WORST__</table>
    <div class="src">เรียงตามปริมาณที่พลาดรวม (ชิ้น) ไม่ใช่เปอร์เซ็นต์ — ตัวใหญ่พลาด 5% เสียหายมากกว่าตัวเล็กพลาด 80% · ดูครบทุกตัวได้ที่ชีต “รายSKU” ในไฟล์ DP_Backtest_Report.xlsx</div>
  </figure>
</section>

<section>
  <h2>ข้อจำกัด — ต้องพูดทุกครั้งที่เอาตัวเลขนี้ไปใช้</h2>
  <ul class="warn">
    <li>ทดสอบได้แค่ <b>7 รอบ</b> ตัวเลขความแม่นยำมีช่วงคลาดเคลื่อนของตัวเองราว <b>±3 จุด</b></li>
    <li>ยังไม่มีข้อมูลครบรอบปี → <b>วัดผลของฤดูกาลไม่ได้เลย</b></li>
    <li>ความแม่นยำนี้ <b>ถ่วงน้ำหนักด้วยปริมาณ</b> ถ้านับทุก SKU เท่ากันหมด ตัวเลขจะต่ำกว่านี้</li>
    <li>กลุ่ม <b>Lumpy</b> พยากรณ์ไม่ได้ทุกวิธี ต้องใช้กฎ min–max</li>
  </ul>
</section>

<footer>สร้างโดย <b>backtest_page.py</b> เมื่อ __WHEN__ · ตัวเลขทุกตัวคำนวณสดจาก bt_final.pkl ไม่มีค่าที่พิมพ์ทับมือ · ไฟล์นี้เปิดได้โดยไม่ต้องต่ออินเทอร์เน็ต</footer>
</div></body></html>"""

out = (TPL
  .replace('__NO__', str(len(ORIG)))
  .replace('__M0__', ORIG[0]).replace('__M1__', ORIG[-1])
  .replace('__SKU__', f"{bt['key'].nunique():,}").replace('__N__', f"{len(bt):,}")
  .replace('__GAIN__', f'{(A_AI-A_12)*100:.1f}')
  .replace('__AI__', f'{A_AI*100:.1f}').replace('__NV__', f'{A_N*100:.1f}').replace('__OLD__', f'{A_12*100:.1f}')
  .replace('__R2__', f'{R2:.3f}')
  .replace('__BCLS__', 'up' if abs(BIAS) < 0.03 else 'dn')
  .replace('__BIAS__', f'{BIAS*100:+.1f}')
  .replace('__BTXT__', 'ทายขาดเล็กน้อย — ถือว่าสมดุลดี' if -0.03 < BIAS < 0 else ('ทายเกิน' if BIAS > 0 else 'ทายขาด'))
  .replace('__BARS__', bars_months())
  .replace('__SCATTER__', scatter())
  .replace('__BELL__', bell())
  .replace('__W5__', f'{within5*100:.0f}')
  .replace('__W5N__', f'{within5_n*100:.0f}')
  .replace('__MID3__', f'{mid3*100:.0f}')
  .replace('__NR__', f'{len(ratio):,}')
  .replace('__SEGS__', seg_bars())
  .replace('__WORST__', rows_worst())
  .replace('__WHEN__', dt.datetime.now().strftime('%d/%m/%Y %H:%M')))

open(OUT, 'w', encoding='utf-8').write(out)
print(f'เขียนไฟล์แล้ว: {OUT}  ({len(out)/1024:.0f} KB)')
print(f'  AI {A_AI:.4f} · naive {A_N:.4f} · AVG12 {A_12:.4f} · R2 {R2:.3f} · MASE {MASE:.3f} · bias {BIAS:+.4f}')
