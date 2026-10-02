// 🏆 กระดานคะแนน AI (4 ต.ค. 2569) — ตรรกะล้วน ไม่มี DOM (เทสต์ด้วย Node ได้ · app.js เป็นคนวาดหน้าจอ)
//
// คำถามเดียวที่กระดานนี้ตอบ: "เดือนที่ปิดไปแล้ว ใครทายยอดใช้ใกล้ของจริงที่สุด — AI, สูตรเดิม หรือการเดาง่ายๆ"
//   AI     = ค่าที่โมเดลส่งเข้า dp ก่อนเดือนนั้นเริ่ม (push_to_dp.py → ตาราง fc_history) หรือค่า p50 ในผลทดสอบย้อนหลัง
//   สูตรเดิม = เฉลี่ยการใช้ 12 เดือนก่อนหน้าเดือนนั้น (ตัวเดียวกับคอลัมน์ a ของ backtest_detail.json)
//   เดาเท่าเดือนก่อน = ยอดใช้เดือนก่อนหน้า (naive — เส้นฐานที่ใครก็ทำได้โดยไม่ต้องมีโมเดล)
//
// คะแนน = ความแม่น = 1 − Σ|จริง − ทาย| ÷ Σจริง  (WAPE — สูตรเดียวกับ metrics.json / btSkuAcc / การ์ด 🎯 ห้ามเปลี่ยนเป็น MAPE)
//   รวมหลาย SKU = ถ่วงด้วยปริมาณ (ของใช้เยอะมีน้ำหนักมาก) · ติดลบได้ = ทายพลาดรวมกันมากกว่ายอดใช้จริง
// Bias = Σ(ทาย − จริง) ÷ Σจริง  → บวก = ทายสูงไป (ของจะเกิน) · ลบ = ทายต่ำไป (ของจะขาด)
// FVA (Forecast Value Added) = ความแม่น AI − ความแม่นสูตรเดิม (หน่วย "จุด")
//
// แชมป์ (champion / challenger): ดู SC_WINDOW เดือนล่าสุดที่ให้คะแนนแล้ว ตัวที่ใช้อยู่ = AI
//   ผู้ท้าชิงจะ "ขึ้นเป็นแชมป์" ได้ต้องชนะ AI อย่างน้อย SC_MARGIN (2 จุด) — กันการสลับไปมาเพราะฟลุก
//   กระดานแค่ "แนะนำ" — ไม่เปลี่ยนตัวเลขที่ใช้คำนวณ ROP/แนะนำสั่ง (ตัวนั้นคุมด้วยสวิตช์ในหน้า ตั้งค่า เหมือนเดิม)

export const SC_MODELS = ['ai', 'old', 'naive'];
export const SC_LBL = { ai: 'AI', old: 'สูตรเดิม (เฉลี่ย 12 ด.)', naive: 'เดาเท่าเดือนก่อน' };
export const SC_SHORT = { ai: 'AI', old: 'สูตรเดิม', naive: 'เดาเท่าเดือนก่อน' };
export const SC_WINDOW = 3;
export const SC_MARGIN = 0.02;
export const SC_MIN_SKU_MONTHS = 3;   // รายตัวต้องมีอย่างน้อย 3 เดือนถึงจะแนะนำ
// รายตัวเข้มกว่ารายกลุ่มโดยตั้งใจ (ของใช้น้อย คลาดไป 1–2 ชิ้นความแม่นก็แกว่ง 30–50%):
//   ต้องชนะ AI ≥ 10 จุด · ใช้จริงรวมในช่วงนั้น ≥ 6 หน่วย · และชนะรายเดือนมากกว่า AI
//   ทดสอบกับผลจริง SLC 885 SKU (3 เดือนล่าสุด): เกณฑ์ 2 จุด = แนะนำเปลี่ยน 543 ตัว (61% — สุ่มเอามากกว่าสัญญาณ) · เกณฑ์นี้ = 144 ตัว (16%)
export const SC_SKU_MARGIN = 0.10;
export const SC_SKU_MIN_Y = 6;

/** ความแม่นแบบ WAPE · ไม่มีการใช้เลย = null (วัดไม่ได้ ไม่ใช่ 0%) */
export function accOf(sumAbsErr, sumY) { return sumY > 0 ? 1 - sumAbsErr / sumY : null; }

/** เกรดอ่านง่ายสำหรับทีม — อิงความแม่นของ AI และเทียบกับสูตรเดิม (FVA) */
export function gradeOf(accAi, fva) {
  if (accAi === null || accAi === undefined) return { g: '–', why: 'ยังไม่มีการใช้จริงให้เทียบ' };
  if (fva !== null && fva !== undefined && fva < -SC_MARGIN) return { g: 'D', why: 'แพ้สูตรเดิม — ควรใช้สูตรเดิมไปก่อนในกลุ่มนี้' };
  if (accAi >= 0.75) return { g: 'A', why: 'แม่นมาก ใช้ตัวเลข AI ได้เลย' };
  if (accAi >= 0.6) return { g: 'B', why: 'ดี — ใช้ได้ แต่ควรมีของเผื่อตามระบบ' };
  if (accAi >= 0.4) return { g: 'C', why: 'พอใช้ — สินค้าใช้ไม่สม่ำเสมอ ดูของเผื่อและ min–max ประกอบ' };
  return { g: 'D', why: 'ทายพลาดมาก — อย่าใช้ตัวเลข AI ตรงๆ' };
}

const blank = () => ({ n: 0, y: 0, e: { ai: 0, old: 0, naive: 0 }, b: { ai: 0, old: 0, naive: 0 }, w: { ai: 0, old: 0, naive: 0 }, months: new Set() });
function add(g, r) {
  g.n++; g.y += r.y; g.months.add(r.month);
  let best = null, bestE = Infinity;
  for (const m of SC_MODELS) {
    const e = Math.abs(r[m] - r.y);
    g.e[m] += e; g.b[m] += r[m] - r.y;
    if (e < bestE - 1e-9) { bestE = e; best = m; }   // เสมอกัน = ตัวที่มาก่อน (AI) ได้แต้ม
  }
  if (r.y > 0 || SC_MODELS.some(m => r[m] > 0)) g.w[best]++;
}
function fin(g, current = 'ai', margin = SC_MARGIN) {
  const acc = {}, bias = {};
  for (const m of SC_MODELS) { acc[m] = accOf(g.e[m], g.y); bias[m] = g.y > 0 ? g.b[m] / g.y : null; }
  const fva = acc.ai !== null && acc.old !== null ? acc.ai - acc.old : null;
  return { n: g.n, y: g.y, months: g.months.size, err: { ...g.e }, acc, bias, fva, wins: { ...g.w }, best: bestOf(acc), champ: championOf(acc, current, margin), grade: gradeOf(acc.ai, fva) };
}
/** ตัวที่คะแนนสูงสุด (ไม่สนส่วนต่าง) */
export function bestOf(acc) {
  let best = null;
  for (const m of SC_MODELS) if (acc[m] !== null && (best === null || acc[m] > acc[best] + 1e-12)) best = m;
  return best;
}
/** แชมป์ = ตัวปัจจุบัน เว้นแต่ผู้ท้าชิงชนะขาด ≥ margin */
export function championOf(acc, current = 'ai', margin = SC_MARGIN) {
  const best = bestOf(acc);
  if (!best || best === current || acc[current] === null) return best || current;
  return acc[best] - acc[current] >= margin - 1e-12 ? best : current;
}

/** แชมป์รายตัว (เกณฑ์เข้ม — ดู SC_SKU_MARGIN) · ใช้ทั้งกระดานและการ์ด 🎯 ในหน้า SKU */
export function skuChampion(f) {
  const b = f.best;
  if (!b || b === 'ai' || f.acc.ai === null) return 'ai';
  if (f.acc[b] - f.acc.ai < SC_SKU_MARGIN - 1e-12) return 'ai';
  if (f.y < SC_SKU_MIN_Y) return 'ai';
  if (!(f.wins[b] > f.wins.ai)) return 'ai';
  return b;
}

const mean = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;
const num = v => (v === null || v === undefined || v === '' || isNaN(v)) ? null : +v;

/**
 * แถวคะแนนจาก "ของจริงที่ส่งไป" (fc_history) — เดือนที่ยังไม่ปิด (ไม่มีในรายการเดือนของบริษัท) = รอให้คะแนน
 * @param hist   [{month, code, fc, abc}]  ของบริษัทเดียว
 * @param items  [{code, whs, u, fc_abc}]  ของบริษัทเดียว (u = ยอดใช้รายเดือน เก่า→ใหม่ ตรงกับ months)
 * @param months ['2025-10', …]  เดือนที่ปิดแล้วของบริษัทนั้น
 * @returns {rows, pending:{month:n}}
 */
export function liveRows(hist, items, months) {
  const byCode = new Map();
  for (const it of items || []) if (!byCode.has(it.code)) byCode.set(it.code, it);   // ค่าพยากรณ์เป็นของ "รหัส" (dp จับคู่ด้วย company+code) → ใช้แถวแรกของรหัสนั้น
  const mi = new Map((months || []).map((m, i) => [m, i]));
  const rows = [], pending = {};
  for (const h of hist || []) {
    const it = byCode.get(h.code), fc = num(h.fc);
    if (!it || fc === null) continue;
    const i = mi.get(h.month);
    if (i === undefined) { pending[h.month] = (pending[h.month] || 0) + 1; continue; }
    const u = it.u || [];
    if (i < 1 || u[i] === undefined) continue;
    const y = Math.max(0, num(u[i]) ?? 0);
    const prev = u.slice(Math.max(0, i - 12), i).map(v => Math.max(0, num(v) ?? 0));
    rows.push({ k: `${it.whs}|${it.code}`, code: it.code, whs: it.whs, month: h.month, src: 'live', abc: h.abc || it.fc_abc || '–',
      y, ai: Math.max(0, fc), old: mean(prev) ?? 0, naive: Math.max(0, num(u[i - 1]) ?? 0) });
  }
  return { rows, pending };
}

/** แถวคะแนนจากผลทดสอบย้อนหลัง (backtest_detail*.json: {months, skus:[{w,c,y,p,n,a}]}) */
export function btRows(bt, abcByCode = {}) {
  if (!bt || !Array.isArray(bt.skus) || !Array.isArray(bt.months)) return [];
  const rows = [];
  for (const s of bt.skus) {
    bt.months.forEach((m, i) => {
      const y = num(s.y?.[i]); if (y === null) return;
      rows.push({ k: `${s.w}|${s.c}`, code: s.c, whs: s.w, month: m, src: 'bt', abc: abcByCode[s.c] || '–',
        y: Math.max(0, y), ai: Math.max(0, num(s.p?.[i]) ?? 0), old: Math.max(0, num(s.a?.[i]) ?? 0), naive: Math.max(0, num(s.n?.[i]) ?? 0) });
    });
  }
  return rows;
}

/**
 * สรุปกระดานคะแนน (แหล่งเดียว — live หรือ bt)
 * byMonth = ทุกเดือน · total/byAbc/bySku = SC_WINDOW เดือนล่าสุด (คะแนนล่าสุดสำคัญกว่าของเก่า)
 */
export function buildScore(rows, { window = SC_WINDOW, margin = SC_MARGIN } = {}) {
  const allMonths = [...new Set(rows.map(r => r.month))].sort();
  const recent = new Set(allMonths.slice(-window));
  const bm = new Map(), ba = new Map(), bs = new Map(), tot = blank();
  for (const r of rows) {
    if (!bm.has(r.month)) bm.set(r.month, blank());
    add(bm.get(r.month), r);
    if (!recent.has(r.month)) continue;
    add(tot, r);
    if (!ba.has(r.abc)) ba.set(r.abc, blank());
    add(ba.get(r.abc), r);
    if (!bs.has(r.k)) bs.set(r.k, Object.assign(blank(), { code: r.code, whs: r.whs, abc: r.abc }));
    add(bs.get(r.k), r);
  }
  const byMonth = allMonths.map(m => ({ month: m, ...fin(bm.get(m), 'ai', margin) }));
  const byAbc = [...ba.entries()].sort((a, b) => String(a[0]).localeCompare(String(b[0]))).map(([abc, g]) => ({ abc, ...fin(g, 'ai', margin) }));
  const bySku = [...bs.values()].map(g => {
    const f = fin(g, 'ai', margin);
    // รายตัว: ข้อมูลน้อย/ไม่มีการใช้ = ไม่แนะนำให้เปลี่ยน (คงใช้ AI ตามเดิม) — กันการตัดสินจากเดือนเดียว
    const enough = f.months >= Math.min(SC_MIN_SKU_MONTHS, window) && f.y > 0;
    return { k: `${g.whs}|${g.code}`, code: g.code, whs: g.whs, abc: g.abc, ...f, champ: enough ? skuChampion(f) : 'ai', enough };
  });
  return { months: allMonths, recent: allMonths.slice(-window), total: fin(tot, 'ai', margin), byMonth, byAbc, bySku };
}
