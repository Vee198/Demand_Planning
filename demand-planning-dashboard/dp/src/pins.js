// ============================================================
//  PIN / Team access control
//  แก้ไข PIN หรือเพิ่มทีมได้ที่ไฟล์นี้ แล้ว deploy ใหม่ (npx wrangler deploy)
//
//  role:
//    planner = แก้ตัวเลข / เปลี่ยน status / ตั้งค่า / import ข้อมูล / ดู log
//    viewer  = ดูอย่างเดียว — **แต่ยังส่งแบบสอบถามและรายงาน "ของขาด" ได้**
//              (หน้า "เสียงจากหน้างาน" ตั้งใจให้ทุกทีมใช้ได้ ดู src/index.js)
//
//  ⚠️ แยก PIN รายทีมเมื่อ 19 ก.ย. 2569 ก่อนแชร์ dashboard ให้ทีมอื่น
//     เหตุผล: เดิมมี PIN กลาง 2 ตัว ถ้าแจกให้ทุกทีม `activity_log` จะขึ้นชื่อ "Other Team" หมด
//     ตามไม่ได้ว่าใครเข้ามาดู/แก้อะไร · ตอนนี้ทุกการกระทำจะมีชื่อทีมกำกับเสมอ
//     **แจก PIN ให้ตรงทีม** และถ้าใครลาออก/ย้ายทีม ให้เปลี่ยนเฉพาะ PIN ของทีมนั้นแล้ว deploy ใหม่
// ============================================================
export const TEAMS = [
  // --- แก้ไขได้ (planner) ---
  { pin: '620921', team: 'Veerachai (Admin)',          role: 'planner', color: '#155f70' },
  { pin: '724850', team: 'Demand Planning Management', role: 'planner', color: '#2eaeca' },
  // --- บอท Auto_Approve_Odoo (21 ก.ย. 2569) ---
  // ใช้เฉพาะโปรแกรม Auto_Approve_Odoo ส่ง Master/lot ขึ้น dp อัตโนมัติ (config.yaml → dp.pin) ห้ามแจกคน
  // แยกจาก PIN คน เพื่อให้ activity_log รู้ว่าอันไหนบอทส่ง และเปลี่ยน PIN คนได้โดยบอทไม่พัง
  // (เคยพังแล้ว: แยก PIN รายทีม 19/09 แต่ config.yaml ยังใช้ PIN เก่า → "dp ปฏิเสธ PIN")
  { pin: '187175', team: 'Sync Bot (Auto Approve)',    role: 'planner', color: '#4a5560' },
  // --- ดูอย่างเดียว (viewer) — ส่งเสียงจากหน้างานได้ ---
  { pin: '447695', team: 'CFO - Khun Louis',           role: 'viewer',  color: '#7b5fd8' },
  { pin: '441220', team: 'Operation Team',             role: 'viewer',  color: '#f07b4f' },
  { pin: '179643', team: 'Accounting Team',            role: 'viewer',  color: '#12a36b' },
  { pin: '865188', team: 'Purchasing Team',            role: 'viewer',  color: '#f2b31c' },
  { pin: '641006', team: 'Other Team',                 role: 'viewer',  color: '#898781' },
  // --- PIN สำหรับ "หน้างาน" โดยเฉพาะ (19 ก.ย. 2569) ---
  // เจ้าของขอช่องทางให้คนหน้างานกรอกได้โดยไม่ต้องมีบัญชี Gmail / ไม่ต้องสมัครอะไร
  // เลือกวิธีนี้แทนการเปิดหน้าเว็บสาธารณะ เพราะไม่ต้องเจาะระบบล็อกอินให้มีรูโหว่ใหม่
  // ตัวนี้ตั้งใจให้ "แปะไว้ที่บอร์ดในคลัง/สาขา" ได้เลย — ทุกคนใช้ร่วมกัน ไม่ผูกกับตัวบุคคล
  // สิทธิ์ viewer = ดูได้ + ส่งเสียงจากหน้างานได้ แต่แก้ตัวเลข/นำเข้าข้อมูลไม่ได้
  // ถ้าหลุดออกนอกองค์กร ให้เปลี่ยนเฉพาะบรรทัดนี้แล้ว deploy ใหม่ ทีมอื่นไม่กระทบ
  { pin: '785988', team: 'หน้างาน (สาขา / คลัง)',        role: 'viewer',  color: '#e0475b' },
];

export function findTeamByPin(pin) {
  const p = String(pin || '').trim();
  return TEAMS.find(t => t.pin === p) || null;
}

// อายุ session (ชั่วโมง) — หมดอายุแล้วต้องใส่ PIN ใหม่
export const SESSION_HOURS = 12;
