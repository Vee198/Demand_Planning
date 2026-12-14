// ============================================================
//  Demand Planning calculation engine (shared: Worker + Browser)
//  Pure functions — no I/O. Same code runs server-side and client-side
//  so numbers on screen == numbers in API.
// ============================================================

export const DEFAULT_SETTINGS = {
  avgMethod: 'mean',        // mean | weighted | trimmed | median | max3
  avgWindow: 12,            // months used for average (last N closed months)
  avgDaily: true,           // 14 ธ.ค. 2569: เจ้าของ "ค่าเฉลี่ย 12 เดือนนานไป เอาค่าเฉลี่ยรายวันย้อนหลัง 60 วันแทน" — AVG = ยอดใช้รายวันทั้งบริษัท N วันล่าสุด ÷ N × 30 (it.davg จาก server · ไม่มีข้อมูลรายวันครบ N วัน = ถอยไปใช้ avgWindow เดือน)
  avgDailyDays: 60,         //   N = 30 / 60 / 90 วัน
  fromFirstUse: true,       // 20 ต.ค. 2569: เฉลี่ย/วิเคราะห์การใช้ "ตั้งแต่เดือนที่ SKU เริ่มมีการใช้" — ไม่นับเดือนว่างก่อนเริ่มขาย (Lumie/SKU ใหม่ เฉลี่ย 12 เดือนแล้วต่ำเกินจริง → ขึ้น OVER ทั้งที่ของไม่พอ) · ขั้นต่ำ 3 เดือน กัน SKU ที่เพิ่งมีการใช้เดือนเดียวพุ่ง
  newSkuByDay: true,        // 6 พ.ย. 2569: SKU ใหม่ (ขายครั้งแรกไม่เกิน newSkuDays วัน) เฉลี่ยจาก "ยอดตั้งแต่วันขายครั้งแรก ÷ วันจริง × 30" แทนยอดรายเดือน (เดือนแรกขายไม่เต็มเดือน)
  newSkuDays: 92,           //   ≈ 3 เดือน · เจ้าของเลือก "เฉพาะ SKU ใหม่ <3 เดือน" · ข้อมูลวันแรกมาจากยอดรายวันที่บอทส่ง (it.new_fu/new_days/new_tot)
  excludeZeroMonths: false, // ignore months with 0 usage when averaging (for intermittent items)
  safetyMethod: 'days',     // days | stat
  safetyDays: 30,           // safety stock expressed as days of demand (when safetyMethod = days)
  serviceLevel: 0.95,       // used when safetyMethod = stat
  reviewDays: 30,           // review period / ordering cycle (days) → order-up-to level
  // ⏱️ รอบสั่งซื้อสองความเร็ว (2 พ.ย. 2569) — ความไม่แน่นอนที่ต้องเผื่อ ∝ √(LT + รอบสั่ง)
  //   สั่งถี่ขึ้นเฉพาะของสำคัญ = ลดเงินจมโดย **ไม่ลด safety stock** (ระดับบริการไม่ตก) — วัดจากข้อมูลจริง 2 พ.ย. 2569:
  //   A+Vital 30→14 วัน · B 30→21 · C คง 30 → เงินจม 75.4 → 60.1 ลบ. (−20%) บนฐาน 766 SKU ที่มีต้นทุน
  //   ค่าพวกนี้ **ไม่ได้เข้าสูตร evaluate() เอง** — หน้า "ตั้งค่า" ใช้มันเขียน `reviewDays` ราย SKU ลง sku_settings
  reviewTiers: { A: 14, B: 21, C: 30 },
  // 🏷️ VED (Vital / Essential / Desirable) — ความสำคัญเชิงบริการ ไม่ใช่มูลค่า
  //   ABC บอกว่า "ของแพงไหม" แต่ไม่บอกว่า "ขาดแล้วเจ็บแค่ไหน" — MPT 1.5/6 mm เป็นชั้น C ตามมูลค่า แต่ขาดแล้วเครื่องไม่เดิน
  //   ใช้ 2 ที่: (1) จัดกลุ่มรอบสั่ง (V → กลุ่มเดียวกับ A) (2) ml/equilibrium อ่านไปตั้งต้นทุนการขาด k ตามช่อง ABC×VED
  //   **ไม่เข้าสูตร evaluate()** — เป็นข้อมูลกำกับที่ทีมตั้งเอง (ราย SKU ที่การ์ด "ปรับค่าเฉพาะ SKU")
  ved: null,                // null | 'V' | 'E' | 'D'
  maxMonths: 6,             // above this coverage = overstock (blue)
  noteAuthors: ['Vee', 'Hongta', 'Reen', 'Adinan'],   // 📝 รายชื่อผู้ใส่หมายเหตุทีม (2 ต.ค. 2569) — แก้ได้ที่หน้า ตั้งค่า
  includeBranch: false,     // 13 พ.ย. 2569: เจ้าของสั่ง — นับเฉพาะ "คลังหลัก" เป็นของพร้อมใช้ (เดิม true = นับสาขา/คลินิกด้วย) · ตั้งรายสาขา/SKU ได้ที่ลิ้นชัก
  mainZeroRed: true,
  icMarkup: 3,                 // 24 พ.ย. 2569: 🔁 ซื้อขายระหว่างบริษัท — ราคา = ต้นทุนของผู้ขาย + Markup %
  icVatRate: 7,                //   อัตรา VAT
  icVat: { SLC: true, Claire: true, AAS: true, InterLab: true, Lumie: false, LumieLab: true },   //   บริษัทไหนจด VAT (Lumie = Lumie House ไม่จด · LumieLab = Lumie Lab จด — เจ้าของยืนยัน 24 พ.ย.)
  icCostInclVat: true,         //   ผู้ขายที่ไม่จด VAT: ต้นทุนใน Odoo รวม VAT ที่จ่ายผู้ขายต้นทางแล้ว (false = บวก VAT ก่อน markup)
  excludeRhoSho: true,         // 17 พ.ย. 2569: location ลงท้าย RHO/SHO (EKW-CNI/SHO …) ไม่นับเป็นคลังหลัก — it.exc_main (dp ใส่จาก sku_lots)
  countReservedMain: true,     // 16 พ.ย. 2569: ของที่ถูกจองในคลังหลัก (EKW*) นับเป็นของในคลังหลัก = Available + res_main (= On hand ของ EKW)        // 13 พ.ย. 2569: คลังหลักเป็น 0 (และมีการใช้) = วิกฤต (แดง) ทันที ไม่ว่าสาขามีของ/มี PO ค้างหรือไม่ — "ทุกอย่างต้องมีติดคลังไว้"
  headCap: true,            // 🔧 หัว · เครื่อง (6 ต.ค. 2569): แนะนำสั่งของที่ซื้อเป็นหัว ปัดเป็นหัวเต็ม + ไม่เกิน เครื่อง Running × หัว/เครื่อง
  // จับคู่เครื่อง↔หัว — แก้ที่หน้า 🔧 หัว · เครื่อง · shots = Shot ต่อหัวที่เจ้าของกำหนด (7 ต.ค. 2569) มาก่อนตัวเลขในชื่อสินค้า
  //   (เจ้าของยืนยัน 8 ต.ค.: MPT 20,080 = ตรงกับชื่อใน Odoo (เคยพิมพ์ผิดเป็น 20,800) · Volnewmer 3,040 (ชื่อ F Tip 4,040 / I Tip 6,040 ขัดกัน) · Ulthera 2,400)
  //   fix = จำนวนเครื่องที่เจ้าของกำหนดเอง (14 ต.ค. 2569: Odoo นับเครื่อง MPT ไม่ตรง — SLC 21 เครื่อง · Lumie 5 เครื่อง) · ว่าง = ใช้จำนวนที่พบใน Odoo Assets
  headRules: [
    { co: 'SLC', machine: 'MPT', profile: 'MEDICAL', head: 'Cartridge MPT', shots: 20080, per: 2, spare: 0, fix: 21 },
    { co: 'Lumie', machine: 'MPT', profile: 'MEDICAL', head: 'Cartridge MPT', shots: 20080, per: 2, spare: 0, fix: 5 },
    { co: 'SLC', machine: 'Ulthera', profile: 'MEDICAL', head: 'Ulthera Tip', shots: 2400, per: 2, spare: 0 },
    { co: 'SLC', machine: 'Volnewmer', profile: 'MEDICAL', head: 'Volnewmer', shots: 3040, per: 2, spare: 0 },
  ],   // (headRulesV ไม่อยู่ในค่าตั้งต้นโดยเจตนา — app.js ใช้ดูว่ากฎที่บันทึกไว้เป็นรุ่นก่อนมี shots หรือยัง)
  hoardMonths: 2,           // ⚖️ สาขาตุน·คลังขาด (5 ต.ค. 2569): สาขาถือของเกินกี่เดือนของการใช้ = "ตุน" (0 = ปิด)
  includePO: false,         // colour is based on on-hand only (conservative). PO shown separately.
  subtractExpiring: false,  // subtract near-expired qty from available stock
  spikeRatio: 1.5,          // last month > ratio × avg  => spike ; < 1/ratio => drop
  minQty: null,             // planner min (optional) – overrides ROP when higher
  maxQty: null,             // planner max (optional) – caps order-up-to level
  ltDays: null,             // override lead time (days); null = use sheet LT
  poolSubs: true,           // when a SKU has substitutes, colour/status use the pooled group (Σ demand vs Σ stock)
  // --- DP-Forecast (โมเดล ML · 17 ก.ย. 2569) — ปิดไว้ก่อนโดยตั้งใจ ให้รันคู่กับ AVG เดิมจนกว่าเจ้าของจะมั่นใจ ---
  useForecast: false,       // ใช้ item.fc_next (ค่าพยากรณ์เดือนหน้า) แทนค่าเฉลี่ยย้อนหลัง
  useForecastSafety: false, // ใช้ item.fc_mult (ตัวคูณ conformal) คิด safety stock แทน safetyDays ตายตัว
  forecastSafetyCap: 60,    // เพดาน safety เป็นวัน — กันเคสของที่ประวัติขาดๆ หายๆ แล้วตัวคูณพุ่งถึง 6 เท่า
  // --- 🧭 วิธีซื้อตาม Class (22 ต.ค. 2569 · เจ้าของ: "ของขาดเจ็บกว่าของเกิน แต่เกินมากไปก็หัวขาด") ---
  //   ที่มา: ml/exp_segments.py (backtest 7 รอบ 6,837 แถว) — AVG12 แย่กว่า AI ชัด (A 59.9 vs 79.1%) · D/M/S ทายไม่ได้ (p50 49 / 31 / −3%)
  //   fc     = A AR Assembly B C E → ใช้ค่าพยากรณ์ AI แทนค่าเฉลี่ย · safety = ค่ากลางเดิม (ไม่ลดเผื่อ) · ไม่มีค่าพยากรณ์ หรือพยากรณ์ 0 แต่มีประวัติ = ใช้ค่าเฉลี่ยเดิม
  //   minmax = D (Consumable) → Min = เดือนที่ใช้หนักรองลงมา (ตัดเดือนพุ่งครั้งเดียว · ไม่ต่ำกว่าเฉลี่ย) + เฉลี่ยส่วน LT ที่เกิน 1 เดือน · Max = Min + เฉลี่ย 1 รอบสั่ง
  //   drug   = M (ยา) → Min/Max เหมือน D แต่ Max ห้ามเกินที่ใช้หมดภายใน shelfCapRatio ของอายุยาตอนรับเข้า (จาก lot จริง)
  //   S/S1 (ซิลิโคน/รากเทียม แยกขนาด) → ขนาดที่มีการใช้ ≥ policyMinMonths เดือนใน 12 = minmax · ขนาดที่นานๆ ใช้ = case (ไม่สำรอง สั่งตามเคส)
  //   legacy = Class อื่น/ไม่มี Class → สูตรเดิมทุกอย่าง (ตามสวิตช์ useForecast เดิม)
  // 🔺 ความเข้มของการเตือน (24 ต.ค. 2569 · เจ้าของ: "สาขาเพิ่มขึ้นเรื่อยๆ ต้องโฟกัสและมองโลกในแง่ร้ายสูงขึ้น · เฝ้าดูก็เลื่อนเป็นระวังไปเลย")
  //   0 = เกณฑ์เดิม · 0.5 = เข้มขึ้นครึ่งขั้น · 1 = เข้มขึ้น 1 ขั้น (ระวังเดิม → วิกฤต · เฝ้าดูเดิม → ระวัง) · 2 = 2 ขั้น
  //   เลื่อนเส้นแบ่งสีไปตามบันได [LT, LT+safety, LT+safety+รอบสั่ง, +รอบสั่ง, +รอบสั่ง] (Min/Max: [½Min, Min, กลาง Min–Max, Max, Max+½ช่วง])
  //   ไม่เปลี่ยน ROP/Max/จำนวนเติม — แค่เตือนเร็วขึ้น (Min/Max: เริ่มแนะนำสั่งตั้งแต่ต่ำกว่าเส้น "ระวัง" ใหม่)
  alertShift: 1,
  // 🔻 เส้นสัดส่วนวิกฤต (3 พ.ย. 2569 · เจ้าของ: "เอาพวกที่สัดส่วน Ratio ต่ำกว่า 0.85 เข้าขั้นวิกฤตด้วย")
  //   สัดส่วน = คงเหลือ ÷ **เกณฑ์ระวัง** (ตัวเลขเดียวกับที่โชว์ในการ์ดสถานะ เช่น 34 ÷ 51 = 0.67)
  //   ของที่เขียว/เฝ้าดูมีสัดส่วน ≥ 1 เสมอ (ตามนิยามของแถบสี) → กฎนี้จึงกระทบเฉพาะของที่เป็น "ระวัง" อยู่แล้ว
  //   = ซอยแถบ "ระวัง" ออกเป็น 2 ส่วน ท่อนล่าง (ใกล้วิกฤตจริง) เลื่อนขึ้นเป็นวิกฤต
  //   Min/Max เทียบเป็น **จำนวนชิ้น** กับเส้นระวัง (orangeQ) — ซึ่งเมื่อ alertShift > 0 จะอยู่ระหว่าง Min กับ Max
  //   ไม่ใช่ Min ตรง ๆ (ตรวจแล้ว: Min 30 · Max 60 · alertShift 1 → เส้นระวัง 45) **ห้ามเขียนข้อความว่า "÷ Min"**
  //   0 = ปิดกฎนี้ · ใช้คู่กับ alertShift ได้ (alertShift ขยับเส้น · critRatio ซอยแถบ)
  critRatio: 0.85,
  // ⏱️ เผื่อ Lead time (24 ต.ค. 2569 · เจ้าของเลือก "เพิ่ม Lead time 30%" — คิดเหมือนของมาช้ากว่าที่ตั้ง)
  //   LT ที่ใช้วางแผน = ceil(LT จริง × (1 + ltBuffer/100)) เช่น 12 → 16 วัน · มีผลกับสี + ROP + orderUpTo + Min/Max
  //   r.lt = LT วางแผน (ตัวที่อยู่ในสูตร) · r.ltBase = LT จริง (ใช้คำนวณวันของเข้า/วันที่ต้องการใน PR/สถิติผู้ขาย)
  //   ใช้คู่กับ alertShift ได้ (ตั้งแยกกัน — เปิดทั้งคู่ = เข้มซ้อน)
  ltBuffer: 30,
  // 9 พ.ย. 2569: การ์ด "เหลือใช้" ในลิ้นชัก = คงเหลือ ÷ (ยอดใช้เดือนสูงสุดใน 3 เดือนล่าสุด ÷30 × (1+covBuffer%)) — เฉพาะการแสดงผล ไม่กระทบสี/ROP
  covBuffer: 20,
  // 13 พ.ย. 2569: กฎ B (Backtest) — SKU กลุ่ม A (20% บนของมูลค่าใช้ 12 เดือนต่อบริษัท · item.abcA ที่ app.js ใส่ให้) คำนวณ ROP/Order-up-to จากอัตราใช้ = Max 3 เดือน ÷30 ×(1+covBuffer%) แทน AVG
  peakRuleA: true,
  // 🏆 สลับราย SKU (26 ต.ค. 2569 · เจ้าของ: "ตัวไหนสูตรปกติแม่นกว่าก็ใช้ปกติ ตัวไหน AI แม่นกว่าก็ใช้ AI")
  //   item.champ = {m:'old'|'naive', src, acc} จาก app.js (score.js skuChampion — เกณฑ์เข้ม: ชนะ AI ≥ 10 จุด ใน 3 เดือนล่าสุด
  //   + ใช้จริง ≥ 6 หน่วย + ชนะรายเดือนมากกว่า) · ใช้เฉพาะ SKU ที่กำลังจะใช้ค่าพยากรณ์ (policy fc หรือสวิตช์ useForecast)
  //   old = ค่าเฉลี่ยย้อนหลังเดิม · naive = ยอดเดือนล่าสุดที่ปิด · ไม่มี champ / champ = ai → AI ตามเดิม
  skuChampion: true,
  classPolicy: true,        // ปิด = กลับไปสูตรเดิมทั้งระบบ (หน้า ตั้งค่า) · ต่อ SKU ตั้ง buyPolicy = auto|fc|minmax|drug|case|legacy ได้
  buyPolicy: 'auto',
  policyMinMonths: 4,
  shelfCapRatio: 0.7,
};

export const Z_TABLE = { 0.8: 0.84, 0.85: 1.04, 0.9: 1.28, 0.95: 1.65, 0.975: 1.96, 0.98: 2.05, 0.99: 2.33 };

export const LEVELS = {
  red:    { key: 'red',    label: 'วิกฤต',     color: '#e0475b', order: 0 },
  orange: { key: 'orange', label: 'ระวัง',     color: '#f07b4f', order: 1 },
  yellow: { key: 'yellow', label: 'เฝ้าดู',    color: '#f2b31c', order: 2 },
  green:  { key: 'green',  label: 'ไว้ใจได้',  color: '#12a36b', order: 3 },
  blue:   { key: 'blue',   label: 'สต็อกเกิน', color: '#7b5fd8', order: 4 },
  grey:   { key: 'grey',   label: 'ไม่เคลื่อนไหว', color: '#8fa4aa', order: 5 },
};

export const STATUS_LABEL = {
  PLAN: 'PLAN — ต้องสั่ง',
  WAIT_PO: 'รอส่ง — PO อยู่ระหว่างทาง',
  PO_LATE: 'PO_LATE — PO ค้าง ของไม่เข้าตามกำหนด',
  OK: 'OK',
  OVER: 'OVER — สต็อกเกิน',
  DEAD: 'DEAD — มีของแต่ไม่ใช้',
  NONE: '—',
};

const num = v => (v === null || v === undefined || v === '' || isNaN(+v)) ? 0 : +v;
const round = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d;

export function mergeSettings(global, sku) {
  const g = { ...DEFAULT_SETTINGS, ...(global || {}) };
  const s = sku || {};
  for (const k of Object.keys(s)) {
    if (s[k] === null || s[k] === undefined || s[k] === '') continue;
    g[k] = s[k];
  }
  return g;
}

// 20 ต.ค. 2569: ตัดเดือนว่างก่อนเริ่มมีการใช้ออกจากหน้าต่างเฉลี่ย (เจ้าของยืนยัน) · เก็บอย่างน้อย 3 เดือนล่าสุดเสมอ
export function usageWindow(series, cfg) {
  const win = series.slice(-Math.max(1, cfg.avgWindow | 0));
  if (cfg.fromFirstUse === false) return win;
  const i = win.findIndex(v => v > 0);
  if (i <= 0) return win;                      // ไม่มีการใช้เลย หรือเริ่มใช้ตั้งแต่ต้นหน้าต่างอยู่แล้ว
  const keep = Math.min(win.length, Math.max(win.length - i, Math.max(1, (cfg.minUseMonths | 0) || 1)));   // 6 พ.ย. 2569: เดิมบังคับเก็บ ≥3 เดือน → SKU ที่เพิ่งขาย 1 เดือน (Nabota Botox Lumie: ต.ค. 7,750 + ว่าง 2 เดือน) ถูกหาร 3 = 2,583 ต่ำกว่าจริงมาก · ตอนนี้เก็บตั้งแต่เดือนแรกที่มีใช้จริง (ปรับขั้นต่ำได้ด้วย cfg.minUseMonths)
  return win.slice(-keep);
}
// ---------- averaging ----------
export function computeAverage(series, cfg) {
  // series: array of monthly qty oldest -> newest (already limited to closed months)
  let win = usageWindow(series, cfg);
  let vals = cfg.excludeZeroMonths ? win.filter(v => v > 0) : win.slice();
  if (!vals.length) return 0;
  switch (cfg.avgMethod) {
    case 'weighted': { // linear weights, newest heaviest
      let sw = 0, s = 0;
      vals.forEach((v, i) => { const w = i + 1; sw += w; s += v * w; });
      return s / sw;
    }
    case 'trimmed': { // drop single highest & lowest when >= 4 points
      if (vals.length >= 4) {
        const sorted = vals.slice().sort((a, b) => a - b).slice(1, -1);
        return sorted.reduce((a, b) => a + b, 0) / sorted.length;
      }
      return vals.reduce((a, b) => a + b, 0) / vals.length;
    }
    case 'median': {
      const s = vals.slice().sort((a, b) => a - b); const m = s.length >> 1;
      return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
    }
    case 'max3': { // average of 3 highest months (aggressive / safety-first)
      const s = vals.slice().sort((a, b) => b - a).slice(0, 3);
      return s.reduce((a, b) => a + b, 0) / s.length;
    }
    default:
      return vals.reduce((a, b) => a + b, 0) / vals.length;
  }
}

// ---------- demand pattern analytics ----------
export function analyzeSeries(series, cfg) {
  const win = usageWindow(series, cfg);
  const n = win.length;
  const mean = n ? win.reduce((a, b) => a + b, 0) / n : 0;
  const variance = n > 1 ? win.reduce((a, v) => a + (v - mean) ** 2, 0) / (n - 1) : 0;
  const std = Math.sqrt(variance);
  const cv = mean > 0 ? std / mean : 0;
  // linear regression slope (units / month)
  let slope = 0;
  if (n >= 3) {
    const xm = (n - 1) / 2;
    let sxy = 0, sxx = 0;
    win.forEach((v, i) => { sxy += (i - xm) * (v - mean); sxx += (i - xm) ** 2; });
    slope = sxx ? sxy / sxx : 0;
  }
  // trend % = average of last 3 months vs average of first 3 months in the window (intuitive for planners)
  const k = Math.min(3, Math.max(1, Math.floor(n / 2)));
  const first = win.slice(0, k).reduce((a, b) => a + b, 0) / k;
  const lastK = win.slice(-k).reduce((a, b) => a + b, 0) / k;
  let trendPct = first > 0 ? (lastK - first) / first * 100 : (lastK > 0 ? 300 : 0);
  trendPct = Math.max(-100, Math.min(300, trendPct));
  const zeroMonths = win.filter(v => v <= 0).length;
  const nonZero = n - zeroMonths;
  const adi = nonZero ? n / nonZero : Infinity;           // average demand interval
  const last = n ? win[n - 1] : 0;
  const prev = n > 1 ? win[n - 2] : 0;
  const lastRatio = mean > 0 ? last / mean : 0;
  let pattern = 'none';
  if (mean > 0) {
    const cv2 = cv * cv;
    if (adi < 1.32 && cv2 < 0.49) pattern = 'smooth';
    else if (adi >= 1.32 && cv2 < 0.49) pattern = 'intermittent';
    else if (adi < 1.32 && cv2 >= 0.49) pattern = 'erratic';
    else pattern = 'lumpy';
  }
  let trend = 'flat';
  if (mean > 0 && n >= 3) {
    if (trendPct > 20) trend = 'up'; else if (trendPct < -20) trend = 'down';
  }
  let spike = 'none';
  if (mean > 0 && n >= 3) {
    if (lastRatio >= cfg.spikeRatio) spike = 'spike';
    else if (last <= 0 && prev > 0) spike = 'stop';
    else if (lastRatio <= 1 / cfg.spikeRatio) spike = 'drop';
  }
  const max = n ? Math.max(...win) : 0, min = n ? Math.min(...win) : 0;
  return { n, mean: round(mean, 2), std: round(std, 2), cv: round(cv, 2), slope: round(slope, 2), trendPct: round(trendPct, 0),
           zeroMonths, adi: adi === Infinity ? null : round(adi, 2), pattern, trend, spike, last, prev, lastRatio: round(lastRatio, 2), max, min };
}

export const PATTERN_LABEL = {
  smooth: 'สม่ำเสมอ (Smooth)', intermittent: 'ใช้เป็นช่วงๆ (Intermittent)', erratic: 'แกว่งแรง (Erratic)', lumpy: 'กระโดด (Lumpy)', none: 'ไม่มีการใช้',
};

// ---------- main evaluation ----------
/**
 * item: row from items table
 * series: monthly usage oldest -> newest (closed months only)
 * cfg: merged settings
 * asOf: Date
 */
// 🧭 วิธีซื้อตาม Class (22 ต.ค. 2569) — คืน {key, why} · ใช้ใน evaluate() และหน้า drawer
export const POLICY_LABEL = {
  fc: 'พยากรณ์ AI + เผื่อ', minmax: 'Min/Max', drug: 'Min/Max (เพดานอายุยา)', case: 'สั่งตามเคส', legacy: 'สูตรเดิม (ค่าเฉลี่ย)',
};
export function classLetters(cls) {
  const m = String(cls || '').trim().match(/^[A-Za-z]+/);
  return m ? m[0].toUpperCase() : '';
}
export function buyPolicyOf(item, series, cfg) {
  const forced = String(cfg.buyPolicy || 'auto');
  if (forced !== 'auto' && POLICY_LABEL[forced]) return { key: forced, why: 'ทีมตั้งวิธีซื้อของ SKU นี้เอง' };
  if (cfg.classPolicy === false) return { key: 'legacy', why: 'ปิด "วิธีซื้อตาม Class" ที่หน้าตั้งค่า' };
  const L = classLetters(item.class);
  if (['A', 'AR', 'ASSEMBLY', 'B', 'C', 'E'].includes(L)) return { key: 'fc', why: `Class ${L} ทายได้ (backtest: AI แม่นกว่าค่าเฉลี่ย 12 เดือน)` };
  if (L === 'D') return { key: 'minmax', why: 'Class D (Consumable) ใช้เป็นช่วงๆ ทายรายเดือนไม่ได้ → ถือขั้นต่ำ = เดือนที่ใช้หนักรองลงมา' };
  if (L === 'M') return { key: 'drug', why: 'Class M (ยา) ทายไม่ได้ + มีวันหมดอายุ → Min/Max และเพดานไม่เกินที่ใช้ทันก่อนหมดอายุ' };
  if (L === 'S') {
    const win = (series || []).slice(-12), used = win.filter(v => v > 0).length, need = Math.max(1, cfg.policyMinMonths | 0);
    return used >= need
      ? { key: 'minmax', why: `ซิลิโคน/รากเทียม ขนาดนี้ใช้ ${used}/12 เดือน (≥ ${need}) → สำรองแบบ Min/Max` }
      : { key: 'case', why: `ซิลิโคน/รากเทียม ขนาดนี้ใช้แค่ ${used}/12 เดือน (< ${need}) → ไม่สำรอง สั่งเมื่อมีเคส` };
  }
  return { key: 'legacy', why: L ? `Class ${L} ยังไม่มีนโยบาย → สูตรเดิม` : 'ไม่มี Class → สูตรเดิม' };
}

export function evaluate(item, series, cfg, asOf = new Date()) {
  // SKU ใหม่: ใช้ยอดรายวัน (server ใส่ new_days/new_tot ให้เฉพาะ SKU ที่ขายครั้งแรกภายใน newSkuDays) — ไม่นับวันก่อนวันขายแรก แต่นับวันที่ขายแล้วไม่มียอด
  const nd = num(item.new_days), nt = num(item.new_tot);
  const newMode = cfg.newSkuByDay !== false && nd > 0 && nd <= (num(cfg.newSkuDays) || 92) && nt > 0;
  // 📆 14 ธ.ค. 2569: ค่าเฉลี่ยจากยอดใช้รายวัน N วันล่าสุด (ค่าเริ่ม 60) แทน AVG รายเดือน — ต้องมีข้อมูลรายวันของบริษัทครอบคลุมครบ N วัน (davg.cov)
  const dN = [30, 60, 90].includes(+cfg.avgDailyDays) ? +cfg.avgDailyDays : 60, dv = item.davg;
  const dailyMode = !newMode && cfg.avgDaily !== false && !!dv && num(dv.cov) >= dN && dv['s' + dN] !== undefined;
  const avgHist = newMode ? nt / nd * 30 : dailyMode ? num(dv['s' + dN]) / dN * 30 : computeAverage(series, cfg);
  const pol = buyPolicyOf(item, series, cfg);
  const mm = pol.key === 'minmax' || pol.key === 'drug' || pol.key === 'case';
  // ค่าพยากรณ์จากโมเดล ML ใช้แทนค่าเฉลี่ยย้อนหลังได้ (สวิตช์เดิมที่หน้าตั้งค่า หรือ Class ที่นโยบาย = fc) — SKU นั้นต้องมีค่าจริง
  const fc = (item.fc_next === null || item.fc_next === undefined || isNaN(+item.fc_next)) ? null : +item.fc_next;
  // fc ≤ 0 แต่มีประวัติการใช้ = ไม่เชื่อค่า 0 ของโมเดล (ของขาดเจ็บกว่าของเกิน — เจ้าของ 22 ต.ค.) → ใช้ค่าเฉลี่ยเดิม
  // safety ยังเป็นค่ากลางเดิม (เผื่อ X วัน) — ไม่บังคับใช้ตัวคูณโมเดลที่เผื่อน้อยกว่า (เปิดเองได้ที่สวิตช์ useForecastSafety)
  const wantFc = !mm && (pol.key === 'fc' || !!cfg.useForecast) && fc !== null && !(pol.key === 'fc' && fc <= 0 && avgHist > 0);
  // 🏆 สลับราย SKU: สูตรเดิม/เดาเท่าเดือนก่อนชนะ AI ขาดในคะแนนย้อนหลังของ SKU นี้ → ใช้ตัวที่ชนะ
  const ch = wantFc && cfg.skuChampion !== false && item.champ && (item.champ.m === 'old' || item.champ.m === 'naive') ? item.champ : null;
  const useFc = wantFc && !ch;
  const lastM = series.length ? Math.max(0, num(series[series.length - 1])) : 0;
  const avg = useFc ? fc : (ch && ch.m === 'naive' ? lastM : avgHist);
  const daily = avg / 30;
  const stats = analyzeSeries(series, cfg);
  const ltBase = cfg.ltDays !== null && cfg.ltDays !== undefined ? num(cfg.ltDays) : num(item.lt_days);
  const ltBufPct = Math.max(0, Math.min(200, num(cfg.ltBuffer)));
  const lt = ltBase > 0 && ltBufPct > 0 ? Math.ceil(ltBase * (1 + ltBufPct / 100)) : ltBase;   // ⏱️ LT วางแผน

  // stock by location — main = warehouse (EKW) + hospital (TLH) ; branch = Branch + TLH-Branch + PHM
  // (each import layout zeroes the columns that don't apply to the row, so summing is safe for both layouts)
  const resMain = cfg.countReservedMain !== false ? Math.max(0, num(item.res_main)) : 0;
  const excMain = cfg.excludeRhoSho !== false ? Math.max(0, num(item.exc_main)) : 0;
  const sohMain = Math.max(0, num(item.soh_ekw) - excMain) + num(item.soh_tlh) + resMain;
  const sohBranch = num(item.soh_branch) + num(item.soh_tlh_branch) + num(item.soh_phm);
  const sohAll = sohMain + sohBranch;
  const expQty = num(item.exp_qty);
  const po = num(item.po_out_ekw) + num(item.po_out_tlh);

  let available = cfg.includeBranch ? sohAll : sohMain;
  if (cfg.subtractExpiring) available = Math.max(0, available - expQty);
  const position = available + po;   // inventory position

  const covDays = daily > 0 ? available / daily : (available > 0 ? Infinity : 0);
  const covDaysPO = daily > 0 ? position / daily : (position > 0 ? Infinity : 0);

  // safety stock
  let safety = 0, safetyDaysEff = 0;
  if (cfg.safetyMethod === 'stat') {
    const z = Z_TABLE[cfg.serviceLevel] ?? 1.65;
    const sigmaDaily = stats.std / Math.sqrt(30);
    safety = z * sigmaDaily * Math.sqrt(Math.max(lt, 1));
    safetyDaysEff = daily > 0 ? safety / daily : 0;
  } else if (cfg.useForecastSafety && item.fc_mult && +item.fc_mult > 1 && daily > 0) {
    // เผื่อจากการกระจายตัวของความคลาดเคลื่อนจริงของโมเดล (conformal) แทนการตั้งเป็นจำนวนวันเท่ากันทุกตัว
    safety = Math.min((+item.fc_mult - 1) * daily * Math.max(lt, 1), daily * num(cfg.forecastSafetyCap || 60));
    safetyDaysEff = safety / daily;
  } else {
    safetyDaysEff = num(cfg.safetyDays);
    safety = daily * safetyDaysEff;
  }
  // 🅱️ กฎ B (13 พ.ย. 2569) — กลุ่ม A เท่านั้น · สูตรปกติ (ไม่ใช่ Min/Max) · safety แบบวัน: ROP = p×(LT+S) · Order-up-to = p×(LT+รอบสั่ง+S) โดย p = Max 3 เดือน/30 ×(1+covBuffer%)
  //   Backtest SLC มี.ค.–ต.ค. 2569: กลุ่ม A ขายไม่ได้น้อยลง (SKU ที่เคยขาด 65→42) · บรรทัด PO −32% · เงินจมกลุ่ม A +฿38M · สีวิกฤต/ระวังยังคิดจากค่าเฉลี่ยเหมือนเดิม
  const peakM0 = series.slice(-3).reduce((m0, v) => Math.max(m0, num(v)), 0);
  const peakD0 = Math.max(peakM0 / 30, daily) * (1 + Math.max(0, Math.min(200, cfg.covBuffer === undefined ? 20 : num(cfg.covBuffer))) / 100);
  const peakRule = !!(item.abcA && cfg.peakRuleA !== false && !mm && peakD0 > 0 && safetyDaysEff === num(cfg.safetyDays));
  let rop = peakRule ? peakD0 * (lt + safetyDaysEff) : daily * lt + safety;                          // reorder point (units)
  if (cfg.minQty !== null && cfg.minQty !== undefined && num(cfg.minQty) > rop) rop = num(cfg.minQty);
  let orderUpTo = peakRule ? peakD0 * (lt + num(cfg.reviewDays) + safetyDaysEff) : daily * (lt + num(cfg.reviewDays)) + safety;   // target level
  if (cfg.maxQty !== null && cfg.maxQty !== undefined && num(cfg.maxQty) > 0) orderUpTo = Math.min(orderUpTo, num(cfg.maxQty));
  // 🧭 Min/Max (D · M · S ที่ใช้บ่อย) / สั่งตามเคส (S ที่นานๆ ใช้) — แทนสูตร LT×เฉลี่ย+safety (22 ต.ค. 2569)
  let mmInfo = null;
  if (mm) {
    const win = usageWindow(series, cfg), srt = win.slice().sort((a, b) => b - a);
    const maxM = srt.length ? srt[0] : 0, max2 = srt.length > 1 ? srt[1] : maxM;   // เดือนหนักรองลงมา = ตัดเดือนพุ่งครั้งเดียวทิ้ง
    let mn = 0, mx = 0, shelfCap = null;
    if (pol.key !== 'case' && avg > 0) {
      mn = Math.max(max2, avg) + avg * Math.max(0, lt / 30 - 1);   // เดือนหนักรองลงมา (ไม่ต่ำกว่าเฉลี่ย) + ส่วนของ LT ที่เกิน 1 เดือน
      mx = mn + avg * Math.max(num(cfg.reviewDays), 30) / 30;  // + อีก 1 รอบสั่ง
      if (pol.key === 'drug' && num(item.shelf_days) > 0) {
        shelfCap = Math.floor(avg * num(item.shelf_days) / 30 * num(cfg.shelfCapRatio || 0.7));
        if (shelfCap < mx) { mx = Math.max(shelfCap, 1); mn = Math.min(mn, mx); }
      }
      mn = Math.ceil(mn); mx = Math.max(Math.ceil(mx), mn);
    }
    if (cfg.minQty !== null && cfg.minQty !== undefined && num(cfg.minQty) > mn) { mn = num(cfg.minQty); mx = Math.max(mx, mn); }
    if (cfg.maxQty !== null && cfg.maxQty !== undefined && num(cfg.maxQty) > 0) mx = Math.max(Math.min(mx, num(cfg.maxQty)), mn);
    rop = mn; orderUpTo = mx;
    safety = Math.max(0, mn - daily * lt); safetyDaysEff = daily > 0 ? safety / daily : 0;
    mmInfo = { min: mn, max: mx, maxMonth: maxM, max2, shelfCap, shelfDays: num(item.shelf_days) || null };
  }
  const ropDays = daily > 0 ? rop / daily : 0;

  // thresholds in days (user rule: red < LT ; orange < LT + safety ; yellow < LT + safety + review ; green)
  // Min/Max: แดง = ต่ำกว่าครึ่งของ Min · ส้ม = ต่ำกว่า Min · (ไม่มีเหลือง — ระหว่าง Min–Max = ปกติ) · สั่งตามเคส = ไม่ขึ้นสีเตือน
  // 🔺 alertShift: เลื่อนเส้นแบ่งขึ้นตามบันได (ค่าระหว่างขั้น = ประมาณเชิงเส้น)
  const shift = Math.max(0, Math.min(3, num(cfg.alertShift)));
  const step = (arr, x) => { const i = Math.min(Math.floor(x), arr.length - 2), f = x - i; return arr[i] + (arr[i + 1] - arr[i]) * f; };
  const rv = Math.max(num(cfg.reviewDays), 1);
  const dayLad = [lt, lt + safetyDaysEff, lt + safetyDaysEff + rv, lt + safetyDaysEff + 2 * rv, lt + safetyDaysEff + 3 * rv, lt + safetyDaysEff + 4 * rv];
  const qLad = [rop * 0.5, rop, (rop + orderUpTo) / 2, orderUpTo, orderUpTo + (orderUpTo - rop) / 2, orderUpTo + (orderUpTo - rop)];
  const redQ = mm ? step(qLad, shift) : 0, orangeQ = mm ? step(qLad, 1 + shift) : 0;
  const redDays = mm ? (daily > 0 ? redQ / daily : 0) : step(dayLad, shift);
  const orangeDays = mm ? (daily > 0 ? orangeQ / daily : 0) : step(dayLad, 1 + shift);
  const yellowDays = mm ? orangeDays : step(dayLad, 2 + shift);
  const basisDays = cfg.includePO ? covDaysPO : covDays;

  // 🔻 เส้นสัดส่วนวิกฤต — เหลือน้อยกว่า critRatio เท่าของ "เกณฑ์ระวัง" = วิกฤตเลย (ดู DEFAULT_SETTINGS.critRatio)
  const cr = Math.max(0, Math.min(1, num(cfg.critRatio)));
  function levelOf(days) {
    if (avg <= 0) return 'grey';
    if (mm) {   // เทียบเป็นจำนวนชิ้นกับ Min/Max ตรงๆ (ไม่ใช่วัน) · เกิน = เกิน Max และเกิน maxMonths เดือน
      const q = days * daily;
      if (rop > 0 && q < redQ) return 'red';
      if (cr > 0 && rop > 0 && orangeQ > 0 && q < orangeQ * cr) return 'red';   // ★ สัดส่วนต่อเส้นระวัง (ชิ้น)
      if (rop > 0 && q < orangeQ) return 'orange';
      if (q > Math.max(orderUpTo, 1) && days > num(cfg.maxMonths) * 30) return 'blue';
      return 'green';
    }
    if (days < redDays) return 'red';
    if (cr > 0 && orangeDays > 0 && days < orangeDays * cr) return 'red';       // ★ สัดส่วนต่อเกณฑ์ระวัง
    if (days < orangeDays) return 'orange';
    if (days < yellowDays) return 'yellow';
    if (days > num(cfg.maxMonths) * 30) return 'blue';
    return 'green';
  }
  let level = levelOf(basisDays);
  if (cfg.mainZeroRed !== false && avg > 0 && sohMain <= 0) level = 'red';   // ⛔ คลังหลักไม่มีของ = วิกฤตเลย (13 พ.ย. 2569) — levelPO ไม่แตะ ให้ WAIT_PO ยังทำงานเมื่อ PO จะมาทัน
  const levelPO = levelOf(covDaysPO);
  // ตัวเลขที่ใช้ตัดสินเส้นสัดส่วน — ส่งออกไปให้หน้าจออธิบายได้ว่า "แดงเพราะอะไร" (กฎข้อ 1: หน้าจอห้ามคิดเอง)
  //   critUnit = 'qty' สำหรับ Min/Max (เทียบชิ้นกับ Min) · 'days' สำหรับสูตรปกติ (เทียบวันกับเกณฑ์ระวัง)
  //   critByRatio = แดงเพราะกฎสัดส่วน (ไม่ใช่เพราะต่ำกว่าเกณฑ์วิกฤตเดิมอยู่แล้ว) → ข้อความต้องบอกคนละแบบ
  const critUnit = mm ? 'qty' : 'days';
  const critBase = mm ? orangeQ : orangeDays;
  const critNow = mm ? basisDays * daily : basisDays;
  const critRatioVal = critBase > 0 ? critNow / critBase : null;
  const hardRed = mm ? (rop > 0 && critNow < redQ) : (basisDays < redDays);
  const critByRatio = level === 'red' && !hardRed && cr > 0 && critRatioVal !== null && critRatioVal < cr;

  // suggested quantities
  let suggestQty = 0, minToGreen = 0, capped = false;
  if (avg > 0) {
    // Min/Max: สั่งเฉพาะตอนของ (รวม PO) ต่ำกว่า Min → เติมถึง Max · สั่งตามเคส = ไม่แนะนำสั่ง
    suggestQty = mm ? (position < Math.max(rop, orangeQ) ? Math.max(0, orderUpTo - position) : 0) : Math.max(0, Math.max(orderUpTo, shift > 1 ? daily * orangeDays : 0) - position);   // เข้มเกิน 1 ขั้น: เส้นระวังเลย orderUpTo → เติมให้พ้นเส้นระวัง (ไม่งั้นขึ้น PLAN แต่จำนวน 0)
    minToGreen = mm ? Math.max(0, Math.max(rop, orangeQ) - position) : Math.max(0, daily * orangeDays - position);
    if (suggestQty > 0) {
      const moq = num(item.moq), mult = num(item.mult);
      if (moq > 0 && suggestQty < moq) suggestQty = moq;
      if (mult > 0) suggestQty = Math.ceil(suggestQty / mult) * mult;
      const cap = num(item.whs_max) || num(item.capacity);
      if (cap > 0 && position + suggestQty > cap) { suggestQty = Math.max(0, cap - position); capped = true; }
      suggestQty = Math.ceil(suggestQty);
    }
  }

  // ⚖️ สาขาตุน · คลังขาด (5 ต.ค. 2569 — เจ้าของ: "สาขาเอาของไปตุน ของในคลังไม่มี เลยต้องสั่งของเข้ามาติดคลัง เสียตัง")
  // เงื่อนไข: ของในคลังหลัก (sohMain) ใช้ได้ไม่ถึง LT = ถ้าสาขาขอเติม คลังจ่ายไม่ได้จนกว่าของใหม่จะมา
  //          และ ของที่สาขา (sohBranch) ใช้ได้เกิน hoardMonths เดือน (คิดด้วยการใช้ของทั้ง SKU — ไม่ใช่รายสาขา)
  // **ไม่เปลี่ยนสี/status/แนะนำสั่ง** (เจ้าของเลือก "ป้ายแยก + แนะนำโอน") — เป็นป้ายบอกว่าควรดึงของคืน/โอนก่อนซื้อ
  //   excess = ของที่สาขาเกินกว่า hoardMonths เดือน · move = ควรดึงเข้าคลังเท่าไรให้คลังพอถึง LT + safety (ไม่เกิน excess)
  //   poDup = PO ค้างที่ซ้อนกับของเกินที่สาขา · buyDup = จำนวนแนะนำสั่งที่ซ้อนกับของเกินที่สาขา (เกิดตอน includeBranch = false)
  let hoard = null;
  const hoardKeep = num(cfg.hoardMonths) * 30;
  if (avg > 0 && hoardKeep > 0 && sohBranch > 0) {
    const mainDays = sohMain / daily, branchDays = sohBranch / daily;
    const excess = sohBranch - daily * hoardKeep;
    if (mainDays < Math.max(lt, 1) && branchDays > hoardKeep && excess >= 1) {
      const cost = num(item.cost);
      const move = Math.ceil(Math.min(excess, Math.max(0, daily * orangeDays - sohMain)));
      const poDup = Math.min(po, excess), buyDup = Math.min(suggestQty, excess);
      hoard = { mainDays: round(mainDays, 0), branchDays: round(branchDays, 0), keepDays: hoardKeep,
                excess: Math.floor(excess), excessValue: round(Math.floor(excess) * cost, 0), move, moveValue: round(move * cost, 0),
                poDup: round(poDup, 0), poDupValue: round(poDup * cost, 0), buyDup: round(buyDup, 0), buyDupValue: round(buyDup * cost, 0) };
    }
  }

  // auto status
  let status = 'OK';
  if (avg <= 0) status = available > 0 ? 'DEAD' : 'NONE';
  else if (level === 'red' || level === 'orange') status = (po > 0 && (levelPO === 'green' || levelPO === 'yellow' || levelPO === 'blue')) ? 'WAIT_PO' : 'PLAN';
  else if (level === 'yellow') status = po > 0 ? 'WAIT_PO' : (suggestQty > 0 ? 'PLAN' : 'OK');
  else if (level === 'blue') status = 'OVER';

  // 📅 เหลือใช้แบบเผื่อช่วงใช้หนัก (9 พ.ย. 2569) — Max รายเดือนใน 3 เดือนล่าสุด ÷30 + buffer
  // 19 พ.ย. 2569: แก้ — เดิมใช้ Max รายเดือนอย่างเดียว · SKU ใหม่ (AVG คิดจากยอดรายวันจริง เช่น 782/วัน) มีเดือนปิดยอดน้อย (เดือนแรกเริ่มขายกลางเดือน)
  //   → Max 3 เดือน (7,750/ด. = 258/วัน) ต่ำกว่า AVG มาก ทำให้ "เผื่อช่วงใช้หนัก" กลับนานกว่า "ตามค่าเฉลี่ย" (26 vs 10 วัน) = ผิดหลัก
  //   ใหม่: อัตราฐาน = ค่าที่สูงกว่าระหว่าง Max 3 เดือน ÷30 กับ AVG ÷30 แล้ว + buffer → เผื่อช่วงใช้หนัก ≤ ตามค่าเฉลี่ยเสมอ
  const peakM = series.slice(-3).reduce((m, v) => Math.max(m, num(v)), 0);
  const covBufPct = Math.max(0, Math.min(200, cfg.covBuffer === undefined ? 20 : num(cfg.covBuffer)));
  const peakBase = Math.max(peakM / 30, daily), peakSrc = daily > peakM / 30 ? 'avg' : 'max3';
  const peakDaily = peakBase * (1 + covBufPct / 100);
  const covPeakDays = peakDaily > 0 ? available / peakDaily : null;
  const covPeak = covPeakDays === null ? null : { days: round(covPeakDays, 0), peakM, base: peakBase, src: peakSrc, buf: covBufPct, daily: peakDaily, runOut: new Date(asOf.getTime() + covPeakDays * 86400000) };
  const runOut = daily > 0 && isFinite(covDays) ? new Date(asOf.getTime() + covDays * 86400000) : null;
  const daysToROP = daily > 0 ? (available - rop) / daily : null;
  const orderBy = daysToROP !== null ? new Date(asOf.getTime() + Math.max(0, daysToROP) * 86400000) : null;

  // deviation vs sheet & planner
  const sheetStatus = String(item.sheet_status || '').toUpperCase().replace('*', '').trim();
  const sheetNorm = sheetStatus.startsWith('PLAN') ? 'PLAN' : sheetStatus.startsWith('รอส่ง') ? 'WAIT_PO' : sheetStatus === 'OK' ? 'OK' : sheetStatus || null;
  const mismatch = sheetNorm && avg > 0 && (
    (status === 'PLAN' && sheetNorm === 'OK') || (status === 'OK' && sheetNorm === 'PLAN'));

  const value = num(item.cost) * available;
  const suggestValue = num(item.cost) * suggestQty;

  return {
    avg: round(avg, 1), daily: round(daily, 3), lt, newMode: newMode ? { days: nd, total: round(nt, 1), first: item.new_fu || null } : null,
    dailyAvg: dailyMode ? { days: dN, total: round(num(dv['s' + dN]), 1), asof: dv.asof || null, monthAvg: round(computeAverage(series, cfg), 1) } : null,
    avgSrc: useFc ? 'forecast' : ch ? 'champ-' + ch.m : 'history', champ: ch, avgHist: round(avgHist, 1), fc,
    peakRule, policy: pol.key, policyWhy: pol.why, mm: mmInfo, alertShift: shift, ltBase, ltBuffer: ltBufPct,   // เก็บทั้ง 2 ค่าไว้เสมอ เพื่อให้เทียบกันได้ในหน้าจอ
    safetySrc: (cfg.safetyMethod === 'stat') ? 'stat' : (cfg.useForecastSafety && item.fc_mult && +item.fc_mult > 1 && daily > 0 ? 'forecast' : 'days'),
    sohMain, resMain, excMain, sohBranch, sohAll, expQty, po, available, position,
    covPeak, covDays: isFinite(covDays) ? round(covDays, 0) : null, covMonths: isFinite(covDays) ? round(covDays / 30, 1) : null,
    covDaysPO: isFinite(covDaysPO) ? round(covDaysPO, 0) : null, covMonthsPO: isFinite(covDaysPO) ? round(covDaysPO / 30, 1) : null,
    safety: round(safety, 1), safetyDays: round(safetyDaysEff, 0), rop: round(rop, 1), ropDays: round(ropDays, 0),
    orderUpTo: round(orderUpTo, 1), redDays, orangeDays: round(orangeDays, 0), yellowDays: round(yellowDays, 0),
    level, levelPO, status, sheetNorm, mismatch: !!mismatch,
    critRatio: cr, critUnit, critBase: round(critBase, 1), critNow: round(critNow, 1),
    ratio: critRatioVal === null ? null : round(critRatioVal, 2), critByRatio,
    suggestQty, minToGreen: Math.ceil(minToGreen), capped,
    runOut: runOut ? runOut.toISOString().slice(0, 10) : null,
    orderBy: orderBy ? orderBy.toISOString().slice(0, 10) : null,
    daysToROP: daysToROP !== null && isFinite(daysToROP) ? round(daysToROP, 0) : null,
    value: round(value, 0), suggestValue: round(suggestValue, 0),
    hoard,
    stats,
  };
}

// seasonal index per calendar month across a list of series rows {months:[ym], values:[]}
export function seasonalIndex(rows) {
  const sum = Array(12).fill(0), cnt = Array(12).fill(0);
  for (const r of rows) {
    const mean = r.values.reduce((a, b) => a + b, 0) / (r.values.length || 1);
    if (mean <= 0) continue;
    r.months.forEach((ym, i) => { const m = +ym.slice(5, 7) - 1; sum[m] += r.values[i] / mean; cnt[m]++; });
  }
  return sum.map((s, i) => cnt[i] ? round(s / cnt[i], 2) : null);
}

// ABC by value share (A: top 80%, B: next 15%, C: rest)
export function abcClassify(list, valueKey) {
  const sorted = list.filter(x => x[valueKey] > 0).sort((a, b) => b[valueKey] - a[valueKey]);
  const total = sorted.reduce((a, x) => a + x[valueKey], 0);
  let cum = 0; const out = new Map();
  for (const x of sorted) { cum += x[valueKey]; const p = cum / total; out.set(x, p <= 0.8 ? 'A' : p <= 0.95 ? 'B' : 'C'); }
  return out;
}
export function xyzOf(cv) { return cv < 0.5 ? 'X' : cv < 1 ? 'Y' : 'Z'; }

// 🔁 24 พ.ย. 2569 — ราคาขายระหว่างบริษัทในเครือ (สูตรเดียวกับบอท odoo/ic_order.py ic_unit_price)
//   ฐาน = ต้นทุน · ผู้ขายไม่จด VAT และต้นทุนยังไม่รวม VAT → × (1+VAT%) · ราคาขาย (ไม่รวม VAT) = ฐาน × (1+markup%) ปัด 2 ตำแหน่ง
//   VAT = ราคาขาย × VAT% เฉพาะผู้ขายจด VAT · ต้นทุนของผู้ซื้อ = ราคาขาย (ขอคืน VAT ได้/ไม่มี VAT) หรือ ราคาขาย + VAT (ผู้ซื้อไม่จด VAT)
export function icPrice(cost, { markup = 3, sellerVat = true, buyerVat = true, vatRate = 7, costInclVat = true } = {}) {
  const c = Math.max(0, +cost || 0);
  const base = (sellerVat || costInclVat) ? c : c * (1 + vatRate / 100);
  const unit = Math.round((base * (1 + (+markup || 0) / 100) + 1e-9) * 100) / 100;
  const vat = sellerVat ? Math.round(unit * vatRate / 100 * 10000) / 10000 : 0;
  return { cost: c, base, unit, vat, unitIncl: unit + vat, buyerCost: (buyerVat || !sellerVat) ? unit : unit + vat };
}
