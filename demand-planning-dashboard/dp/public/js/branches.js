// ชื่อเต็มสาขา — สร้างจาก Branch_Mapping.xlsx (ชีท "เป้าของแต่ละสาขา" ก่อน · ชีท "สาขา" เป็นตัวสำรอง)
// รหัสที่ไม่อยู่ในไฟล์ (เช่น EKW) จะแสดงเป็นรหัสเดิม — อย่าเดาชื่อเอง · อัปเดตไฟล์ Excel แล้วแก้ที่นี่ให้ตรง
// แก้คำสะกดผิดในต้นฉบับ 3 ที่: CAG (Chiness→Chinese) · ITM (เว้นวรรค) · BKE (เว้นวรรคซ้ำ)
export const BRANCH_NAMES = {
  TLC: "Thonglor(CNI+WLN)",
  CLP: "Central Ladprao",
  SSR: "Siam Bonanza (Srene)",
  CEV: "Central Eastville",
  FPR: "Future Park Rangsit",
  CBN: "Central Bangna",
  PMN: "Promanade",
  S35: "Sukhumvit 35 (Emquartier)",
  CCL: "Central Chidlom",
  CTW: "Central World",
  CR9: "Central Rama 9",
  CWG: "Central Westgate",
  CHW: "Chan Changwattana",
  CPK: "Pinklao",
  CWV: "Central Westville",
  ICS: "Icon Siam",
  CR3: "Central Rama 3",
  CCW: "Central Changwattana",
  MBN: "Mega Bangna",
  BKP: "The Mall Bangkapi",
  SS2: "Siam Square Soi 2",
  PDP: "Paradise Park",
  SCS: "Seacon Square",
  "1BK": "One Bangkok",
  CR2: "Central Rama 2",
  SPG: "Siam Paragon",
  CAG: "Chinese Agent",
  ITM: "International Marketing Agent",
  BKE: "The Mall Bangkhae",
  TLH: "Hospital",
  TLP: "ทองหล่อเพลส"
};
/** รหัส 3 ตัว → ชื่อเต็ม (ไม่พบ = คืนรหัสเดิม) */
export const brFull = code => BRANCH_NAMES[String(code || '').trim().toUpperCase()] || String(code || '');
export const brHasName = code => !!BRANCH_NAMES[String(code || '').trim().toUpperCase()];
