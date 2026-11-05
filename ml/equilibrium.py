# -*- coding: utf-8 -*-
"""equilibrium.py — โมเดล "จุดตัด Demand–Supply" แบบเศรษฐศาสตร์ สำหรับวางแผนจัดซื้อ (30 ต.ค./2 พ.ย. 2569)

แนวคิด (marginal analysis — ซื้อหน่วยที่ S ก็ต่อเมื่อ ประโยชน์ส่วนเพิ่ม ≥ ต้นทุนส่วนเพิ่ม)
  เส้น "อุปสงค์ต่อสต็อก" (Marginal Benefit)  MB(S) = c_u · P(Demand > S)        ← หน่วยที่ S จะได้ขายก็ต่อเมื่อ demand มากกว่า S
  เส้น "อุปทานของการถือสต็อก" (Marginal Cost) MC(S) = c_o(S) · P(Demand ≤ S)  ← ถ้า demand ไม่ถึง S หน่วยนี้เหลือค้างและถูกถือต่อ
  จุดดุลยภาพ S*:  MB(S*) = MC(S*) + λ·u   (λ = ราคาเงา/ค่าเสียโอกาสของเงินสด เมื่อมีงบจำกัด)
  ⇒ P(D > S*) = (c_o + λu) / (c_u + c_o + λu)   (newsvendor / critical ratio)
พารามิเตอร์
  a   = u · h/12                         ต้นทุนถือของ 1 หน่วย 1 เดือน (u = ต้นทุน/หน่วย · h = ต้นทุนถือต่อปี 25%)
  c_u = k_class · a                      ต้นทุนขาด 1 หน่วย (k ≈ GM% ÷ (h/12): GM 42% ≈ k 20)  A=20 B=10 C=5 (ค่าตั้งต้น แก้ได้ใน equilibrium_params.json)
  c_o = τ(S) · a                         ของเกินถูกถือจนขายหมด: τ(S)=1+min(11,(S−μ)⁺/μ) ← ของที่ขายช้าถือนานกว่า จึงแพงกว่า
การกระจายของ demand: เส้นควอนไทล์เชิงประจักษ์ของ (y+1)/(p50+1) แยกตามกลุ่ม demand (conformal เดิม) ⇒ Q(p) = (p50+1)·r_seg(p) − 1
ผลที่ได้: ระดับบริการที่ "คุ้มที่สุด" ต่อ SKU + ระดับสต็อก S* + เส้น MB/MC ให้ดูจุดตัด
"""
import json, os, sys, numpy as np, pandas as pd, warnings
warnings.filterwarnings('ignore')
HERE = os.path.dirname(os.path.abspath(__file__))
PGRID = np.round(np.arange(0.02, 0.995, 0.01), 2)          # 0.02 … 0.99 (ฐานเส้น quantile)
DEFAULT = dict(h_year=0.25, k={'A': 20.0, 'B': 10.0, 'C': 5.0}, tau_cap=12.0,
               p_min=0.50, p_max=0.99, safety_cap_days=60, abc_c_legacy_days=45,
               # 🏷️ ABC × VED (2 พ.ย. 2569) — ABC บอกว่า "ของแพงไหม" · VED บอกว่า "ขาดแล้วเจ็บแค่ไหน"
               # ของ Vital ที่ขาดแล้วทำหัตถการไม่ได้ ต้นทุนการขาด = กำไรของหัตถการ **ไม่ใช่กำไรของชิ้นนั้น**
               # จึงเป็น k สูงแม้ของจะถูก — แก้จุดบอดที่ Cartridge MPT 1.5/6 mm เป็นชั้น C ตามมูลค่า แต่ขาดแล้วเครื่องไม่เดิน
               k_ved={'A': {'V': 30.0, 'E': 20.0, 'D': 20.0},
                      'B': {'V': 25.0, 'E': 10.0, 'D': 8.0},
                      'C': {'V': 20.0, 'E': 5.0,  'D': 3.0}})

def load_params():
    p = dict(DEFAULT); f = os.path.join(HERE, 'equilibrium_params.json')
    if os.path.exists(f):
        u = json.load(open(f, encoding='utf-8')); p.update({k: v for k, v in u.items() if not k.startswith('_')})
    return p

def k_of(abc, ved, par=None):
    """ต้นทุนการขาด (เท่าของต้นทุนถือ 1 เดือน) ของ SKU หนึ่ง — ใช้ ABC×VED ถ้ารู้ VED ไม่งั้นถอยไปใช้ ABC อย่างเดียว
    VED มาจากเว็บ dp (ทีมตั้งเอง ราย SKU) ผ่าน `pull_ved.py` → ved.json"""
    par = par or load_params()
    a = str(abc or 'C').upper()[:1]
    if a not in ('A', 'B', 'C'): a = 'C'
    v = str(ved or '').upper()[:1]
    if v in ('V', 'E', 'D'):
        return float(par.get('k_ved', DEFAULT['k_ved']).get(a, {}).get(v, par['k'].get(a, par['k']['C'])))
    return float(par['k'].get(a, par['k']['C']))


def k_series(abc, ved=None, par=None):
    """เวกเตอร์ k ต่อแถว (abc, ved เป็น array/Series ความยาวเท่ากัน · ved=None = ไม่รู้ VED ทั้งชุด)"""
    par = par or load_params()
    abc = list(abc); ved = list(ved) if ved is not None else [None] * len(abc)
    return np.array([k_of(a, v, par) for a, v in zip(abc, ved)], dtype=float)


def ratio_curves(bt, origins=None):
    """r_seg(p): เส้นควอนไทล์ของ (y+1)/(p50+1) ต่อกลุ่ม demand · origins=None ใช้ทุกรอบ"""
    d = bt[bt['seg'] != 'ไม่มีการใช้เลย'].copy(); d['ratio'] = (d['y']+1)/(d['p50']+1)
    if origins is not None: d = d[d['origin'].isin(origins)]
    cur = {s: g['ratio'].quantile(PGRID).to_numpy() for s, g in d.groupby('seg', observed=True)}
    cur['_global'] = d['ratio'].quantile(PGRID).to_numpy()
    # เส้นต้องไม่ลดลง
    return {k: np.maximum.accumulate(v) for k, v in cur.items()}

def qmat(p50, seg, curves):
    """เมทริกซ์ Q[i,j] = ปริมาณ demand รายเดือนที่ระดับความน่าจะเป็น PGRID[j]"""
    R = np.vstack([curves.get(s, curves['_global']) for s in seg])
    return np.maximum(0.0, (np.asarray(p50, float)[:, None] + 1.0) * R - 1.0)

def solve(Q, p50, cu_k, lam=0.0, par=None):
    """หา S* ต่อ SKU: minimize  k·Esh(S) + τ(S)·Eexc(S) + λ·S   (หารด้วย a แล้ว — a หักล้างกันใน argmin)
    คืน (S*, p*, τ, Esh, Eexc)"""
    par = par or load_params(); n, m = Q.shape; mu = np.maximum(np.asarray(p50, float), 0.5)
    best = np.full(n, np.inf); S_b = np.zeros(n); j_b = np.zeros(n, int); tau_b = np.ones(n); sh_b = np.zeros(n); ex_b = np.zeros(n)
    jmin = int(np.searchsorted(PGRID, par['p_min'])); jmax = int(np.searchsorted(PGRID, par['p_max']))
    for j in range(jmin, jmax+1):
        S = Q[:, j]
        sh = np.maximum(Q - S[:, None], 0).mean(1); ex = np.maximum(S[:, None] - Q, 0).mean(1)
        tau = 1 + np.minimum(par['tau_cap']-1, np.maximum(S-mu, 0)/mu)
        J = cu_k*sh + tau*ex + lam*S
        better = J < best
        best = np.where(better, J, best); S_b = np.where(better, S, S_b); j_b = np.where(better, j, j_b)
        tau_b = np.where(better, tau, tau_b); sh_b = np.where(better, sh, sh_b); ex_b = np.where(better, ex, ex_b)
    return S_b, PGRID[j_b], tau_b, sh_b, ex_b

def curve_points(Q_row, p50, k, lam=0.0, npts=9, par=None):
    """จุดสำหรับวาดจุดตัด: S → MB(S)=k·P(D>S) , MC(S)=τ(S)·P(D≤S)+λ  (หน่วยเป็น 'เท่าของต้นทุนถือ 1 เดือน')"""
    par = par or load_params(); mu = max(float(p50), 0.5)
    Ss = np.linspace(0, max(Q_row[-1], 1), npts); out = []
    for S in Ss:
        pgt = float((Q_row > S).mean()); tau = 1 + min(par['tau_cap']-1, max(S-mu, 0)/mu)
        out.append([round(float(S), 1), round(k*pgt, 3), round(tau*(1-pgt)+lam, 3)])
    return out
