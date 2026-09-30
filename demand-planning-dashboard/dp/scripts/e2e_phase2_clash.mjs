// ทดสอบแยก: ย้าย Type ไปชนแถวที่มีรหัสเดียวกันอยู่แล้ว → ต้องได้ 409 และต้องไม่มีข้อมูลหาย
// รันหลัง wrangler dev --local --port 8799 (ดู e2e_phase2.mjs)
const B = 'http://127.0.0.1:8799'; let cookie='';
const api = async (p,o={})=>{const r=await fetch(B+p,{headers:{'content-type':'application/json',...(cookie?{cookie}:{})},...o,body:o.body?JSON.stringify(o.body):undefined});const sc=r.headers.get('set-cookie');if(sc)cookie=sc.split(';')[0];return {status:r.status,j:await r.json().catch(()=>({}))};};
const _pins = (await import('node:fs')).readFileSync(new URL('../src/pins.js', import.meta.url), 'utf8');
await api('/api/login',{method:'POST',body:{pin:_pins.match(/pin: '(\d+)'[^}]*role: 'planner'/)[1]}});
// สร้าง 2 แถวรหัสเดียวกัน คนละ Type ด้วย import ปกติ (upsertItems)
let r = await api('/api/import',{method:'POST',body:{source:'e2e',asOf:'2026-09-17',months:['2025-01'],final:true,totals:{items:2},items:[
 {company:'SLC',whs:'EKW',code:'DUP01',name:'ของซ้ำ EKW',class:'A',usage:[1]},
 {company:'SLC',whs:'TLH',code:'DUP01',name:'ของซ้ำ TLH',class:'B',usage:[2]}]}});
console.log('import 2 แถว:', r.status, JSON.stringify(r.j).slice(0,120));
let items=(await api('/api/items?all=1')).j.items.filter(x=>x.code==='DUP01');
console.log('มีจริง', items.length, 'แถว:', items.map(x=>x.whs).join(','));
r = await api('/api/items/SLC/EKW/DUP01/fields',{method:'PUT',body:{fields:{},whs:'TLH'}});
console.log('ย้าย EKW→TLH ที่ชนกัน:', r.status, JSON.stringify(r.j));
items=(await api('/api/items?all=1')).j.items.filter(x=>x.code==='DUP01');
console.log('หลังพยายามย้าย ยังมี', items.length, 'แถว:', items.map(x=>`${x.whs}/${x.name}/${x.class}`).join(' | '));
console.log(r.status===409 && items.length===2 ? '\n✅ ปฏิเสธการย้ายที่ชนกัน และไม่มีข้อมูลหาย' : '\n❌ ผิด');
