// ============================================================
//  Category illustrations — auto-picked from product name when no photo exists
//  (SVG line-art in SLC palette; pure function, no I/O)
// ============================================================
const C = { teal: '#2eaeca', dark: '#155f70', light: '#e3f5f9', pink: '#f5a3c7', violet: '#b48cf0', ink: '#4b5f66', white: '#fff', amber: '#f2b31c' };

const RULES = [
  ['vial', /\b(inj|injection|vial|ampoule|amp\b|ฉีด|botox|dysport|filler|juvederm|restylane|belotero|volume:\s*\d+\s*ml.*(inj|vial)|toxin|xeomin|nabota)/i],
  ['ivbag', /\b(nss|saline|ringer|d-5|d5|dextrose|iv set|infusion|1000 ml|500 ml)\b/i],
  ['syringe', /\b(syringe|ไซริงค์|luer)\b/i],
  ['needle', /\b(needle|cannula|เข็ม|needles|blade|scalpel|punch)\b/i],
  ['pill', /\b(tab|tablet|cap\b|capsule|caps\b|softgel|เม็ด|แคปซูล|mg\)|sachet|bottle|supplement|vitamin|omeprazole|amoxicillin|cillin|zole|mycin|pack of \d+)\b/i],
  ['gloves', /\b(glove|ถุงมือ)\b/i],
  ['mask', /\b(mask|n95|หน้ากาก|cap\s*surg|surgical cap|bouffant)\b/i],
  ['gauze', /\b(gauze|cotton|swab|ก๊อซ|สำลี|pad|tape|bandage|dressing|strip|plaster|micropore|tegaderm|opsite)\b/i],
  ['suture', /\b(suture|vicryl|prolene|nylon|monocryl|pds|silk|ไหม|thread|cog|mono\b)\b/i],
  ['tube', /\b(gel|cream|ointment|lotion|paste|ครีม|เจล|scrub|lidocaine cream|ld cream|emla)\b/i],
  ['dropper', /\b(serum|essence|exo|exosome|ampoule serum|toner|เซรั่ม)\b/i],
  ['jar', /\b(mask sheet|sheet mask|มาส์ก|jar|balm|wax|powder)\b/i],
  ['liquid', /\b(solution|alcohol|chlorhexidine|betadine|povidone|peroxide|mouthwash|spray|น้ำยา|cleanser|wash|liquid|ml\))\b/i],
  ['implant', /\b(implant|motiva|mentor|silicone block|silicone|misti|prosthesis|splint|nasal|chin|cheek)\b/i],
  ['device', /\b(tip|handpiece|hand piece|applicator|cartridge|electrode|probe|sleeve|catheter|tube\b|drain|kit|set\b|machine|device|pen\b|razor)\b/i],
  ['garment', /\b(garment|corset|bra|binder|gown|drape|sock|stocking|g-string|underwear|cap\b|เสื้อ|ชุด)\b/i],
];
export function categoryOf(name = '', cls = '') {
  const n = String(name); for (const [k, re] of RULES) if (re.test(n)) return k;
  // fallbacks by pack size
  const ml = n.match(/(\d+(?:\.\d+)?)\s*ml\b/i); if (ml) return +ml[1] <= 30 ? 'vial' : 'liquid';
  if (/\d\s*(g|gram)\)/i.test(n)) return 'tube';
  if (/\d\s*(l|kg)\)/i.test(n)) return 'liquid';
  if (/\b(roll|filter|liner|bag|zip|wrap|sheet|paper|towel|tissue)\b/i.test(n)) return 'gauze';
  if (/^C2$/.test(cls)) return 'dropper';
  return 'box';
}
export const CATEGORY_LABEL = { vial: 'ยาฉีด / ขวด vial', ivbag: 'ถุงน้ำเกลือ / IV', syringe: 'ไซริงค์', needle: 'เข็ม / cannula', pill: 'ยาเม็ด / แคปซูล', gloves: 'ถุงมือ', mask: 'หน้ากาก', gauze: 'ก๊อซ / สำลี / เทป', suture: 'ไหมเย็บ / เส้นด้าย', tube: 'เจล / ครีม (หลอด)', dropper: 'เซรั่ม / ขวดหยด', jar: 'กระปุก / มาส์ก', liquid: 'น้ำยา / ขวด', implant: 'ซิลิโคน / implant', device: 'อุปกรณ์ / หัวเครื่อง', garment: 'ชุด / garment', box: 'กล่องสินค้า' };

const wrap = inner => `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" class="cat-icon"><defs><linearGradient id="g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.light}"/><stop offset="1" stop-color="#fff"/></linearGradient></defs><circle cx="60" cy="60" r="54" fill="url(#g1)"/>${inner}</svg>`;
const S = `stroke="${C.dark}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"`;
export const ICONS = {
  vial: wrap(`<rect x="44" y="22" width="32" height="10" rx="3" fill="${C.teal}"/><rect x="47" y="32" width="26" height="8" fill="${C.light}" ${S}/><rect x="40" y="40" width="40" height="58" rx="8" fill="#fff" ${S}/><rect x="44" y="62" width="32" height="30" rx="5" fill="${C.teal}" opacity=".55"/><rect x="47" y="50" width="26" height="9" rx="2" fill="${C.pink}"/>`),
  ivbag: wrap(`<path d="M42 30h36l6 14v46a10 10 0 0 1-10 10H46a10 10 0 0 1-10-10V44z" fill="#fff" ${S}/><path d="M40 60h40v30a8 8 0 0 1-8 8H48a8 8 0 0 1-8-8z" fill="${C.teal}" opacity=".5"/><rect x="52" y="18" width="16" height="12" rx="3" fill="${C.teal}"/><path d="M60 100v12" ${S}/><rect x="50" y="46" width="20" height="6" rx="2" fill="${C.pink}"/>`),
  syringe: wrap(`<path d="M30 92l12-12" ${S}/><path d="M38 78l32-32 12 12-32 32z" fill="#fff" ${S}/><path d="M54 62l14 14" ${S}/><path d="M46 70l6 6M62 54l6 6" ${S}/><path d="M70 46l10-10 12 12-10 10" fill="${C.teal}" ${S}/><path d="M86 26l10 10" ${S}/><path d="M42 74l16-16" stroke="${C.pink}" stroke-width="5" stroke-linecap="round"/>`),
  needle: wrap(`<path d="M28 92l40-40" ${S}/><path d="M64 44l8 8 26-26-8-8z" fill="${C.teal}" ${S}/><path d="M92 20l8 8" ${S}/><circle cx="34" cy="86" r="4" fill="${C.pink}"/><path d="M60 56l6 6" stroke="${C.pink}" stroke-width="3"/>`),
  pill: wrap(`<rect x="34" y="34" width="52" height="64" rx="10" fill="#fff" ${S}/><rect x="40" y="22" width="40" height="14" rx="4" fill="${C.teal}"/><rect x="40" y="56" width="40" height="24" rx="4" fill="${C.light}" ${S}/><ellipse cx="50" cy="90" rx="9" ry="5" fill="${C.pink}" transform="rotate(-25 50 90)"/><ellipse cx="70" cy="88" rx="9" ry="5" fill="${C.violet}" transform="rotate(20 70 88)"/>`),
  gloves: wrap(`<path d="M46 98V56a6 6 0 0 1 12 0V30a6 6 0 0 1 12 0v30V26a6 6 0 0 1 12 0v40V40a6 6 0 0 1 12 0v36c0 16-10 26-24 26H60c-8 0-14-6-14-14z" fill="${C.teal}" opacity=".85" ${S}/><path d="M46 62l-8-10a5 5 0 0 1 8-6l8 10" fill="${C.teal}" ${S}/>`),
  mask: wrap(`<path d="M26 44c20-8 48-8 68 0v18c0 18-16 30-34 30S26 80 26 62z" fill="#fff" ${S}/><path d="M32 56h56M34 66h52M38 76h44" ${S} stroke="${C.teal}"/><path d="M26 48c-8 0-12 6-12 12s4 12 12 12M94 48c8 0 12 6 12 12s-4 12-12 12" fill="none" ${S}/>`),
  gauze: wrap(`<rect x="28" y="30" width="64" height="60" rx="6" fill="#fff" ${S}/><path d="M28 42h64M28 54h64M28 66h64M28 78h64M40 30v60M52 30v60M64 30v60M76 30v60" stroke="${C.teal}" stroke-width="1.5" opacity=".7"/><rect x="60" y="20" width="36" height="22" rx="4" fill="${C.pink}" ${S}/>`),
  suture: wrap(`<path d="M30 40c20-24 40 24 60 0" fill="none" ${S} stroke="${C.violet}" stroke-width="3"/><path d="M30 70c20-24 40 24 60 0" fill="none" ${S} stroke="${C.violet}" stroke-width="3"/><path d="M70 92c10-4 18-14 22-26" fill="none" ${S}/><path d="M88 66a10 10 0 0 1 10 10" fill="none" ${S}/><circle cx="34" cy="96" r="12" fill="${C.light}" ${S}/><path d="M28 96h12" ${S}/>`),
  tube: wrap(`<path d="M42 44h36l6 44a8 8 0 0 1-8 8H44a8 8 0 0 1-8-8z" fill="#fff" ${S}/><rect x="48" y="22" width="24" height="22" rx="4" fill="${C.teal}"/><rect x="46" y="58" width="28" height="22" rx="4" fill="${C.pink}" opacity=".8"/>`),
  dropper: wrap(`<rect x="40" y="46" width="40" height="52" rx="10" fill="#fff" ${S}/><rect x="52" y="26" width="16" height="22" rx="4" fill="${C.teal}"/><rect x="48" y="18" width="24" height="10" rx="5" fill="${C.dark}"/><path d="M60 48v34" ${S} stroke="${C.teal}"/><path d="M60 82l-4-8h8z" fill="${C.teal}"/><rect x="46" y="62" width="28" height="18" rx="4" fill="${C.violet}" opacity=".45"/>`),
  jar: wrap(`<rect x="30" y="46" width="60" height="46" rx="10" fill="#fff" ${S}/><rect x="28" y="34" width="64" height="14" rx="5" fill="${C.teal}"/><rect x="36" y="60" width="48" height="20" rx="4" fill="${C.pink}" opacity=".7"/>`),
  liquid: wrap(`<path d="M46 26h28v14l8 10v40a8 8 0 0 1-8 8H46a8 8 0 0 1-8-8V50l8-10z" fill="#fff" ${S}/><rect x="46" y="18" width="28" height="10" rx="3" fill="${C.dark}"/><path d="M40 62h40v26a6 6 0 0 1-6 6H46a6 6 0 0 1-6-6z" fill="${C.teal}" opacity=".55"/><rect x="46" y="52" width="28" height="12" rx="2" fill="${C.pink}"/>`),
  implant: wrap(`<ellipse cx="60" cy="62" rx="36" ry="26" fill="${C.light}" ${S}/><ellipse cx="60" cy="58" rx="26" ry="16" fill="#fff" opacity=".9"/><ellipse cx="52" cy="52" rx="8" ry="4" fill="${C.teal}" opacity=".5"/>`),
  device: wrap(`<rect x="34" y="52" width="44" height="26" rx="8" fill="#fff" ${S}/><path d="M78 60h14l6 5-6 5H78z" fill="${C.teal}" ${S}/><path d="M34 65H20" ${S}/><circle cx="46" cy="65" r="4" fill="${C.pink}"/><circle cx="58" cy="65" r="4" fill="${C.violet}"/><path d="M24 94c10-4 20-2 30 4" fill="none" ${S} stroke="${C.teal}"/>`),
  garment: wrap(`<path d="M44 26l16 8 16-8 18 12-8 14-8-4v50H42V48l-8 4-8-14z" fill="#fff" ${S}/><path d="M42 60h36" stroke="${C.pink}" stroke-width="3"/><path d="M60 34c-6 0-10 6-10 12h20c0-6-4-12-10-12z" fill="${C.teal}" opacity=".5"/>`),
  box: wrap(`<path d="M28 44l32-14 32 14v36L60 94 28 80z" fill="#fff" ${S}/><path d="M28 44l32 14 32-14M60 58v36" ${S}/><path d="M44 37l32 14" ${S} stroke="${C.teal}"/><rect x="66" y="66" width="14" height="10" fill="${C.pink}" transform="skewY(-24)"/>`),
};
export function iconFor(name, cls) { return ICONS[categoryOf(name, cls)] || ICONS.box; }
