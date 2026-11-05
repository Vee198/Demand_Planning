# -*- coding: utf-8 -*-
"""equilibrium_run.py — คำนวณ "จุดดุลยภาพ Demand–Supply" ต่อ SKU จาก forecast_next_month.csv แล้วเขียนคอลัมน์ eq_json กลับเข้า CSV
(push_to_dp.py จะส่งต่อให้ dp แสดงการ์ด ⚖️ จุดดุลยภาพ ในลิ้นชัก SKU — **เป็นคำแนะนำ ไม่ทับกฎสั่งซื้อเดิม**)

  python equilibrium_run.py                 # อ่าน forecast_next_month.csv → เขียนทับไฟล์เดิม (เพิ่มคอลัมน์ eq_json) + equilibrium_summary.json
  python equilibrium_run.py --backtest      # ทดสอบย้อนหลัง เทียบนโยบาย ABC เดิม ที่ "เงินจมเท่ากัน" (ใช้ข้อมูล 4 รอบแรกตั้งเส้น · 3 รอบหลังทดสอบ)
ลำดับในขั้นตอนมาตรฐาน: run_all.py → equilibrium_run.py → push_to_dp.py
พารามิเตอร์แก้ได้ที่ equilibrium_params.json (h_year, k.A/B/C) — ค่าตั้งต้น h=25%/ปี · k = A20 B10 C5"""
import json, os, sys, numpy as np, pandas as pd, warnings
warnings.filterwarnings('ignore')
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import equilibrium as E

def load_ved(company=None):
    """VED ราย SKU ที่ทีมตั้งไว้ในเว็บ dp (ดึงด้วย `python pull_ved.py --pin …` → ved.json)
    รูปแบบไฟล์: {"SLC": {"<code>": "V"|"E"|"D", ...}, "Lumie": {...}} · ไม่มีไฟล์ = คืน {} (ถอยไปใช้ ABC อย่างเดียว)"""
    f = os.path.join(HERE, 'ved.json')
    if not os.path.exists(f):
        print('⚠ ไม่มี ved.json — ใช้ k ตามชั้น ABC อย่างเดียว (รัน pull_ved.py เพื่อดึง VED จาก dp)')
        return {}
    d = json.load(open(f, encoding='utf-8'))
    d = {k: v for k, v in d.items() if not k.startswith('_')}
    if company:
        return dict(d.get(company) or {})
    out = {}
    for co, m in d.items():
        out.update(m or {})
    return out


def unit_costs():
    """ต้นทุน/หน่วย = มัธยฐาน Unit Value จากไฟล์ JO ต่อ inv_id (เหมือน money.py) · ไม่มี JO ก็คืนว่าง"""
    try:
        jo = pd.read_pickle(os.path.join(HERE, 'jo.pkl')); return jo.groupby('รหัสสินค้า')['Unit Value'].median()
    except Exception as e:
        print('⚠ อ่านต้นทุนจาก jo.pkl ไม่ได้ — จะไม่แสดงเงินจม:', e); return pd.Series(dtype=float)

def produce(csv='forecast_next_month.csv'):
    par = E.load_params()
    bt = pd.read_pickle(os.path.join(HERE, 'bt_final.pkl'))
    cur = E.ratio_curves(bt)                                  # ทุกรอบ (ใช้จริง) — บริษัทอื่น (Lumie) ยืมเส้นรวมจาก SLC
    df = pd.read_csv(csv, encoding='utf-8-sig')
    cost = unit_costs(); u = df['inv_id'].map(cost)
    p50 = df['forecast_next_month'].fillna(0).clip(lower=0).to_numpy(float)
    seg = df['seg'].fillna('').to_numpy(); abc = df['abc'].fillna('C').to_numpy()
    lt = df['lt'].fillna(21).clip(1, 120).to_numpy(float)
    ved_map = load_ved()
    ved = df['code'].astype(str).map(ved_map)
    k = E.k_series(abc, ved, par)
    _nv = int(ved.notna().sum())
    print(f'VED ที่ใช้: {_nv:,} / {len(df):,} SKU' + (f" (Vital {int((ved == 'V').sum()):,})" if _nv else ' — ไม่มี ved.json'))
    Q = E.qmat(p50, seg, cur)
    S, p, tau, sh, ex = E.solve(Q, p50, k, 0.0, par)
    d = p50/30; m = (S+1)/(p50+1)
    safety = np.minimum((m-1)*d*lt, d*par['safety_cap_days'])
    up = np.maximum(d*(lt+30)+safety, (p50 > 0).astype(float)).round(0)
    cur_up = df['order_up_to'].fillna(0).to_numpy(float)
    out = []
    for i in range(len(df)):
        if p50[i] <= 0 or not np.isfinite(S[i]): out.append(''); continue
        f = (up[i]/S[i]) if S[i] > 0 else 1.0                  # แปลงแกนปริมาณเดือน → แกน order-up-to
        pts = E.curve_points(Q[i], p50[i], k[i], 0.0, 9, par)
        pts = [[round(a*f, 1), b, c] for a, b, c in pts]
        ui = None if not np.isfinite(u.iloc[i]) else float(u.iloc[i])
        out.append(json.dumps(dict(p=round(float(p[i]), 2), m=round(float(m[i]), 3), up=float(up[i]), cur=float(cur_up[i]), tau=round(float(tau[i]), 2),
                                   k=float(k[i]), esh=round(float(sh[i]), 2), eex=round(float(ex[i]), 2), u=None if ui is None else round(ui, 2),
                                   cash=None if ui is None else round(ui*float(up[i])), cash_cur=None if ui is None else round(ui*float(cur_up[i])),
                                   curve=pts, h=par['h_year']), ensure_ascii=False, separators=(',', ':')))
    df['eq_json'] = out
    df.to_csv(csv, index=False, encoding='utf-8-sig')
    v = df[df['eq_json'] != ''].copy(); v['up'] = up[v.index]; v['cur'] = cur_up[v.index]; v['u'] = u.loc[v.index]
    s = dict(rows=int(len(v)), more_than_current=int((v.up > v.cur*1.1).sum()), less_than_current=int((v.up < v.cur*0.9).sum()),
             cash_eq=float((v.up*v.u).sum()), cash_current=float((v.cur*v.u).sum()), params=par)
    json.dump(s, open(os.path.join(HERE, 'equilibrium_summary.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    print(json.dumps(s, ensure_ascii=False, indent=2))

def backtest():
    par = E.load_params()
    b = pd.read_pickle(os.path.join(HERE, 'bt_final.pkl')); b = b[b.seg != 'ไม่มีการใช้เลย'].copy()
    b['abc'] = b.key.map(pd.read_pickle(os.path.join(HERE, 'abc.pkl'))['abc']).fillna('C')
    a = pd.read_pickle(os.path.join(HERE, 'active.pkl')); a['key'] = a.whs.astype(str)+'|'+a.code.astype(str)
    cost = unit_costs(); b['u'] = b.key.map(a.drop_duplicates('key').set_index('key')['inv_id'].map(cost)).fillna(cost.median()).clip(lower=0.01)
    o = sorted(b.origin.unique()); cur = E.ratio_curves(b, o[:4]); te = b[b.origin.isin(o[4:])].reset_index(drop=True)
    _vm = load_ved()
    _code = te.key.astype(str).str.split('|').str[-1]
    Q = E.qmat(te.p50, te.seg, cur); k = E.k_series(te.abc, _code.map(_vm), par)
    y = te.y.to_numpy(float); u = te.u.to_numpy(float)
    qp = lambda p: Q[:, int(np.searchsorted(E.PGRID, p))]
    def ev(S): return dict(fill_units=np.minimum(S, y).sum()/y.sum(), fill_baht=(np.minimum(S, y)*u).sum()/(y*u).sum(),
                           excess_Mbaht=((S-y).clip(0)*u).sum()/1e6, short_Mbaht=((y-S).clip(0)*u).sum()/1e6)
    R = {'ABC เดิม (A q88 · B/C q90)': ev(np.where(te.abc == 'A', qp(.88), qp(.90))), 'q90 ทุกตัว': ev(qp(.90))}
    R['Equilibrium (k ตามค่าตั้งต้น)'] = ev(E.solve(Q, te.p50, k, 0, par)[0])
    base = R['ABC เดิม (A q88 · B/C q90)']['excess_Mbaht']; lo, hi = .1, 10
    for _ in range(30):
        mm = (lo*hi)**.5
        if ev(E.solve(Q, te.p50, k*mm, 0, par)[0])['excess_Mbaht'] > base: hi = mm
        else: lo = mm
    R[f'Equilibrium ปรับ k×{(lo*hi)**.5:.2f} ให้ของเกินเท่า ABC'] = ev(E.solve(Q, te.p50, k*(lo*hi)**.5, 0, par)[0])
    print(pd.DataFrame(R).T.round(4).to_string())
    json.dump({a_: {b_: float(c_) for b_, c_ in v_.items()} for a_, v_ in R.items()}, open(os.path.join(HERE, 'equilibrium_backtest.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)

if __name__ == '__main__':
    if '--backtest' in sys.argv: backtest()
    else: produce(sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('-') else 'forecast_next_month.csv')
