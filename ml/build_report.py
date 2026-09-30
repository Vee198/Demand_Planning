# -*- coding: utf-8 -*-
"""สร้างรายงาน HTML ไฟล์เดียว (ไม่พึ่ง CDN) — สไตล์เอกสารที่ปรึกษา: ขาวเยอะ เส้นบาง สีน้อย ทุกกราฟมีที่มา"""
import json, html
D = json.load(open('report_data.json', encoding='utf-8'))
J = json.dumps(D, ensure_ascii=False)

HEAD = """<!doctype html>
<html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>SLC Demand Planning — ML Forecasting Model</title>
<style>
:root{
  --ink:#10151c; --ink-2:#39424e; --ink-3:#6b7684; --rule:#e2e5ea; --rule-2:#f0f2f5;
  --paper:#ffffff; --paper-2:#fafbfc; --navy:#0d243f; --accent:#2a78d6; --accent-2:#eb6834;
  --good:#1baf7a; --bad:#c0392b; --surface-1:#fcfcfb;
}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--paper);color:var(--ink);
  font-family:"Inter","Segoe UI","Noto Sans Thai",system-ui,-apple-system,sans-serif;
  font-size:15px;line-height:1.62;letter-spacing:.005em}
.wrap{max-width:1120px;margin:0 auto;padding:0 40px 120px}
h1,h2,h3,.disp{font-family:Georgia,"Times New Roman","Noto Serif Thai",serif;font-weight:400;letter-spacing:-.01em}
.cover{padding:88px 0 40px;border-bottom:3px solid var(--navy)}
.kicker{font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:var(--ink-3);margin-bottom:22px}
h1{font-size:44px;line-height:1.16;margin:0 0 18px;color:var(--navy);max-width:20ch}
.sub{font-size:18px;color:var(--ink-2);max-width:62ch;margin:0 0 26px}
.meta{display:flex;gap:34px;flex-wrap:wrap;font-size:12.5px;color:var(--ink-3);padding-top:10px}
.meta b{display:block;color:var(--ink);font-size:13.5px;font-weight:600;margin-top:2px}
section{padding-top:64px}
h2{font-size:15px;letter-spacing:.14em;text-transform:uppercase;color:var(--navy);margin:0 0 6px;font-family:"Inter",system-ui,sans-serif;font-weight:700}
.lede{font-size:25px;line-height:1.38;color:var(--ink);margin:10px 0 26px;max-width:46ch}
p{margin:0 0 15px;max-width:74ch;color:var(--ink-2)}
p b,li b{color:var(--ink);font-weight:600}
hr.rule{border:0;border-top:1px solid var(--rule);margin:0}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(205px,1fr));gap:0;border-top:1px solid var(--rule);border-bottom:1px solid var(--rule);margin:30px 0 8px}
.tile{padding:24px 26px 22px;border-right:1px solid var(--rule)}
.tile:last-child{border-right:0}
.tile .lab{font-size:11.5px;letter-spacing:.1em;text-transform:uppercase;color:var(--ink-3);margin-bottom:12px}
.tile .num{font-family:Georgia,serif;font-size:40px;line-height:1;color:var(--navy);letter-spacing:-.02em}
.tile .num small{font-size:19px;color:var(--ink-3);margin-left:3px}
.tile .note{font-size:12.5px;color:var(--ink-3);margin-top:9px;line-height:1.45}
.up{color:var(--good)} .dn{color:var(--bad)}
figure{margin:34px 0 0;padding:0}
figcaption{font-size:11.5px;letter-spacing:.12em;text-transform:uppercase;color:var(--ink-3);border-top:1px solid var(--navy);padding-top:9px;margin-bottom:3px}
.figtitle{font-family:Georgia,serif;font-size:21px;color:var(--navy);margin:0 0 3px;line-height:1.3}
.figsub{font-size:13px;color:var(--ink-3);margin:0 0 20px}
.src{font-size:11.5px;color:var(--ink-3);border-top:1px solid var(--rule);padding-top:9px;margin-top:16px;line-height:1.5}
.src b{color:var(--ink-2);font-weight:600}
table{border-collapse:collapse;width:100%;font-size:13.5px;font-variant-numeric:tabular-nums}
th{text-align:right;font-weight:600;font-size:11.5px;letter-spacing:.06em;text-transform:uppercase;color:var(--ink-3);padding:0 12px 9px;border-bottom:1px solid var(--navy)}
th:first-child,td:first-child{text-align:left}
td{padding:10px 12px;border-bottom:1px solid var(--rule-2);text-align:right;color:var(--ink-2)}
tr.hl td{background:#f4f8fd;color:var(--ink);font-weight:600}
.legend{display:flex;gap:22px;flex-wrap:wrap;font-size:12.5px;color:var(--ink-2);margin:0 0 14px}
.legend i{width:11px;height:11px;border-radius:2px;display:inline-block;margin-right:7px;vertical-align:-1px}
.callout{border-left:3px solid var(--navy);background:var(--paper-2);padding:18px 22px;margin:26px 0;font-size:14.5px}
.callout b{color:var(--navy)}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:44px}
@media(max-width:860px){.grid2{grid-template-columns:1fr;gap:10px}.wrap{padding:0 20px 80px}h1{font-size:31px}.lede{font-size:20px}.tile{border-right:0;border-bottom:1px solid var(--rule)}}
ol.asks{counter-reset:a;list-style:none;padding:0;margin:22px 0 0}
ol.asks li{counter-increment:a;position:relative;padding:0 0 22px 52px;border-bottom:1px solid var(--rule-2);margin-bottom:22px}
ol.asks li:before{content:counter(a);position:absolute;left:0;top:-2px;font-family:Georgia,serif;font-size:26px;color:var(--accent);line-height:1}
ol.asks h4{margin:0 0 5px;font-size:16px;color:var(--ink);font-weight:600}
ol.asks p{margin:0;font-size:14px}
.tag{display:inline-block;font-size:11px;letter-spacing:.06em;padding:2px 8px;border-radius:99px;background:#eef3f9;color:var(--navy);margin-left:8px;vertical-align:2px}
.tag.hi{background:#fdeee7;color:#a8431c}
svg{display:block;overflow:visible}
.tt{position:fixed;pointer-events:none;background:var(--navy);color:#fff;font-size:12px;padding:7px 10px;border-radius:5px;opacity:0;transition:opacity .1s;z-index:99;white-space:nowrap;line-height:1.5}
.tt b{color:#fff}
@media print{.wrap{max-width:none}section{break-inside:avoid}}
</style></head><body><div class="wrap">
"""
open('out/_head.html','w',encoding='utf-8').write(HEAD)
open('out/_data.js','w',encoding='utf-8').write("const D = " + J + ";\n")
print("head+data ok", len(J))
