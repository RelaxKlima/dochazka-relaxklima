// UKÁZKOVÁ VERZE: místo Supabase se data ukládají jen v tomto prohlížeči (localStorage).
(function(){
const SEED={"members": [{"id": "7f6ff0b7-16c1-5055-8ae5-a62229b6eab8", "email": "jana@ukazka.cz", "name": "Jana Malá", "role": "jednatel", "active": true, "demo": false, "created_at": "2026-12-12T11:14:36.67072+00:00"}, {"id": "2e0c41eb-5b25-5936-b5ad-8462f651e146", "email": "petr@ukazka.cz", "name": "Petr Dvořák", "role": "vedouci", "active": true, "demo": false, "created_at": "2026-12-12T11:14:36.67072+00:00"}, {"id": "b3574fe8-7459-5f2a-9f5d-aced169acff5", "email": "jakub@ukazka.cz", "name": "Jakub Novák", "role": "monter", "active": true, "demo": false, "created_at": "2026-12-12T11:14:36.67072+00:00"}], "jobs": [{"id": "0b6f7c38-c354-5651-99e9-ff9df9965d2a", "code": "RK-2612001", "name": "Montáž 2× split, rodinný dům", "client": "Rodina Horákova", "addr": "Kuřim", "ext": "", "src": "ukázka", "active": true, "demo": false, "created_at": "2026-12-01T00:00:00+00:00"}, {"id": "43f58606-54d2-5d75-a33d-ab8d0466dcc6", "code": "RK-2612002", "name": "Servis VRV systému, kanceláře", "client": "Alfa Office s.r.o.", "addr": "Brno, Holandská", "ext": "", "src": "ukázka", "active": true, "demo": false, "created_at": "2026-12-01T00:00:00+00:00"}, {"id": "3fb5d757-8ea8-5bf9-b62f-19e48e12da3f", "code": "RK-2612003", "name": "Montáž multisplit 4 jednotky", "client": "Bytové družstvo Lipová", "addr": "Brno, Lipová", "ext": "", "src": "ukázka", "active": true, "demo": false, "created_at": "2026-12-01T00:00:00+00:00"}, {"id": "fb1771a0-df6d-575a-a34c-482556f3a688", "code": "RK-2612004", "name": "Revize a čištění klimatizací", "client": "Restaurace U Mlýna", "addr": "Tišnov", "ext": "", "src": "ukázka", "active": true, "demo": false, "created_at": "2026-12-01T00:00:00+00:00"}, {"id": "48231b9a-8807-548a-b43c-cae1412d7d4f", "code": "RK-2612005", "name": "Tepelné čerpadlo vzduch-voda", "client": "Rodina Benešova", "addr": "Blansko", "ext": "", "src": "ukázka", "active": true, "demo": false, "created_at": "2026-12-01T00:00:00+00:00"}, {"id": "b26a005c-5032-506f-b52b-3cdb0f0a44f3", "code": "ADM-2026", "name": "Administrativa 2026", "client": "Relax Klima", "addr": "", "ext": "", "src": "interní", "active": true, "demo": false, "created_at": "2026-12-12T00:00:00+00:00"}, {"id": "72859ccc-04f1-5b62-bb3d-e1889b62e0d4", "code": "SKOL-2026", "name": "Školení 2026", "client": "Relax Klima", "addr": "", "ext": "", "src": "interní", "active": true, "demo": false, "created_at": "2026-12-12T00:00:01+00:00"}], "entries": [{"id": "23f15df4-3f84-4422-be40-ccf6b3c61458", "member_id": "7f6ff0b7-16c1-5055-8ae5-a62229b6eab8", "date": "2026-12-02", "job_id": "0b6f7c38-c354-5651-99e9-ff9df9965d2a", "kind": "Kancelář", "time_from": "09:00", "time_to": "10:30", "break_min": 0, "hours": 1.5, "km": 0, "note": "Fakturace zálohy", "photos": [], "status": "approved", "ret_msg": "", "approved_by": "7f6ff0b7-16c1-5055-8ae5-a62229b6eab8", "approved_at": "2026-12-12T11:14:36.67072+00:00", "created_at": "2026-12-12T11:14:36.67072+00:00", "updated_at": "2026-12-12T11:14:36.67072+00:00"}, {"id": "1e276479-b371-4fce-896a-38473bc41405", "member_id": "7f6ff0b7-16c1-5055-8ae5-a62229b6eab8", "date": "2026-12-03", "job_id": "3fb5d757-8ea8-5bf9-b62f-19e48e12da3f", "kind": "Kancelář", "time_from": "08:00", "time_to": "09:30", "break_min": 0, "hours": 1.5, "km": 0, "note": "Kontrola harmonogramu s družstvem", "photos": [], "status": "approved", "ret_msg": "", "approved_by": "7f6ff0b7-16c1-5055-8ae5-a62229b6eab8", "approved_at": "2026-12-12T11:14:36.67072+00:00", "created_at": "2026-12-12T11:14:36.67072+00:00", "updated_at": "2026-12-12T11:14:36.67072+00:00"}, {"id": "ce5d7a09-c66b-40fe-8149-a48b629be474", "member_id": "7f6ff0b7-16c1-5055-8ae5-a62229b6eab8", "date": "2026-12-04", "job_id": "43f58606-54d2-5d75-a33d-ab8d0466dcc6", "kind": "Kancelář", "time_from": "10:00", "time_to": "11:00", "break_min": 0, "hours": 1.0, "km": 0, "note": "Smlouva o servisu", "photos": [], "status": "approved", "ret_msg": "", "approved_by": "7f6ff0b7-16c1-5055-8ae5-a62229b6eab8", "approved_at": "2026-12-12T11:14:36.67072+00:00", "created_at": "2026-12-12T11:14:36.67072+00:00", "updated_at": "2026-12-12T11:14:36.67072+00:00"}, {"id": "561956f6-7eeb-47f0-a09c-eb430d34486a", "member_id": "2e0c41eb-5b25-5936-b5ad-8462f651e146", "date": "2026-12-01", "job_id": "0b6f7c38-c354-5651-99e9-ff9df9965d2a", "kind": "Montáž", "time_from": "07:00", "time_to": "15:30", "break_min": 30, "hours": 8.0, "km": 0, "note": "Montáž vnitřních jednotek, vrtání prostupů", "photos": [], "status": "approved", "ret_msg": "", "approved_by": "7f6ff0b7-16c1-5055-8ae5-a62229b6eab8", "approved_at": "2026-12-12T11:14:36.67072+00:00", "created_at": "2026-12-12T11:14:36.67072+00:00", "updated_at": "2026-12-12T11:14:36.67072+00:00"}, {"id": "e8b6ddbe-5018-49ca-96d2-d77b477e95c6", "member_id": "2e0c41eb-5b25-5936-b5ad-8462f651e146", "date": "2026-12-02", "job_id": "3fb5d757-8ea8-5bf9-b62f-19e48e12da3f", "kind": "Montáž", "time_from": "07:00", "time_to": "12:00", "break_min": 0, "hours": 5.0, "km": 0, "note": "Příprava tras, lišty", "photos": [], "status": "approved", "ret_msg": "", "approved_by": "7f6ff0b7-16c1-5055-8ae5-a62229b6eab8", "approved_at": "2026-12-12T11:14:36.67072+00:00", "created_at": "2026-12-12T11:14:36.67072+00:00", "updated_at": "2026-12-12T11:14:36.67072+00:00"}, {"id": "5496ad6a-dcd9-4f02-9dba-fc1a584b0f0e", "member_id": "2e0c41eb-5b25-5936-b5ad-8462f651e146", "date": "2026-12-02", "job_id": "43f58606-54d2-5d75-a33d-ab8d0466dcc6", "kind": "Servis", "time_from": "12:30", "time_to": "15:30", "break_min": 0, "hours": 3.0, "km": 24, "note": "Kontrola chladiva, výměna filtrů", "photos": [], "status": "approved", "ret_msg": "", "approved_by": "7f6ff0b7-16c1-5055-8ae5-a62229b6eab8", "approved_at": "2026-12-12T11:14:36.67072+00:00", "created_at": "2026-12-12T11:14:36.67072+00:00", "updated_at": "2026-12-12T11:14:36.67072+00:00"}, {"id": "d002879b-1dae-4b3a-b30e-d28cc858b211", "member_id": "2e0c41eb-5b25-5936-b5ad-8462f651e146", "date": "2026-12-03", "job_id": "3fb5d757-8ea8-5bf9-b62f-19e48e12da3f", "kind": "Montáž", "time_from": "07:00", "time_to": "16:00", "break_min": 30, "hours": 8.5, "km": 35, "note": "Montáž 2 vnitřních jednotek", "photos": [], "status": "approved", "ret_msg": "", "approved_by": "7f6ff0b7-16c1-5055-8ae5-a62229b6eab8", "approved_at": "2026-12-12T11:14:36.67072+00:00", "created_at": "2026-12-12T11:14:36.67072+00:00", "updated_at": "2026-12-12T11:14:36.67072+00:00"}, {"id": "2992e1c1-86f2-46c3-b91d-64146472c77c", "member_id": "2e0c41eb-5b25-5936-b5ad-8462f651e146", "date": "2026-12-04", "job_id": "fb1771a0-df6d-575a-a34c-482556f3a688", "kind": "Revize", "time_from": "08:00", "time_to": "12:00", "break_min": 0, "hours": 4.0, "km": 35, "note": "Revize 3 jednotek, protokol", "photos": [], "status": "approved", "ret_msg": "", "approved_by": "7f6ff0b7-16c1-5055-8ae5-a62229b6eab8", "approved_at": "2026-12-12T11:14:36.67072+00:00", "created_at": "2026-12-12T11:14:36.67072+00:00", "updated_at": "2026-12-12T11:14:36.67072+00:00"}, {"id": "7500f246-9a0b-4d94-b446-f73ac6ee823d", "member_id": "2e0c41eb-5b25-5936-b5ad-8462f651e146", "date": "2026-12-04", "job_id": "48231b9a-8807-548a-b43c-cae1412d7d4f", "kind": "Doprava", "time_from": "12:00", "time_to": "13:00", "break_min": 0, "hours": 1.0, "km": 0, "note": "Obhlídka místa pro TČ", "photos": [], "status": "approved", "ret_msg": "", "approved_by": "7f6ff0b7-16c1-5055-8ae5-a62229b6eab8", "approved_at": "2026-12-12T11:14:36.67072+00:00", "created_at": "2026-12-12T11:14:36.67072+00:00", "updated_at": "2026-12-12T11:14:36.67072+00:00"}, {"id": "86a2f124-485c-4da8-b94b-5a478d4ce242", "member_id": "b3574fe8-7459-5f2a-9f5d-aced169acff5", "date": "2026-12-01", "job_id": "0b6f7c38-c354-5651-99e9-ff9df9965d2a", "kind": "Montáž", "time_from": "07:00", "time_to": "15:30", "break_min": 30, "hours": 8.0, "km": 0, "note": "Montáž venkovní jednotky na konzoli", "photos": [], "status": "approved", "ret_msg": "", "approved_by": "7f6ff0b7-16c1-5055-8ae5-a62229b6eab8", "approved_at": "2026-12-12T11:14:36.67072+00:00", "created_at": "2026-12-12T11:14:36.67072+00:00", "updated_at": "2026-12-12T11:14:36.67072+00:00"}, {"id": "37c6aa5a-5499-41c0-a8bd-24a21ee340b5", "member_id": "b3574fe8-7459-5f2a-9f5d-aced169acff5", "date": "2026-12-02", "job_id": "3fb5d757-8ea8-5bf9-b62f-19e48e12da3f", "kind": "Montáž", "time_from": "07:00", "time_to": "15:00", "break_min": 30, "hours": 7.5, "km": 0, "note": "Tažení potrubí a kabeláže", "photos": [], "status": "approved", "ret_msg": "", "approved_by": "7f6ff0b7-16c1-5055-8ae5-a62229b6eab8", "approved_at": "2026-12-12T11:14:36.67072+00:00", "created_at": "2026-12-12T11:14:36.67072+00:00", "updated_at": "2026-12-12T11:14:36.67072+00:00"}, {"id": "2bec90e2-645b-4a28-a6cc-fea999a2d87a", "member_id": "b3574fe8-7459-5f2a-9f5d-aced169acff5", "date": "2026-12-03", "job_id": "3fb5d757-8ea8-5bf9-b62f-19e48e12da3f", "kind": "Montáž", "time_from": "07:00", "time_to": "15:30", "break_min": 30, "hours": 8.0, "km": 24, "note": "Montáž 2 vnitřních jednotek, vakuování", "photos": [], "status": "pending", "ret_msg": "", "approved_by": null, "approved_at": null, "created_at": "2026-12-12T11:14:36.67072+00:00", "updated_at": "2026-12-12T11:14:36.67072+00:00"}, {"id": "15076127-d4d7-4534-9ab6-ebdc700dfb32", "member_id": "b3574fe8-7459-5f2a-9f5d-aced169acff5", "date": "2026-12-04", "job_id": "fb1771a0-df6d-575a-a34c-482556f3a688", "kind": "Servis", "time_from": "07:30", "time_to": "11:30", "break_min": 0, "hours": 4.0, "km": 0, "note": "Čištění výparníků, dezinfekce", "photos": [], "status": "pending", "ret_msg": "", "approved_by": null, "approved_at": null, "created_at": "2026-12-12T11:14:36.67072+00:00", "updated_at": "2026-12-12T11:14:36.67072+00:00"}, {"id": "8da60fb1-3479-422c-bd91-5a480c04ab56", "member_id": "b3574fe8-7459-5f2a-9f5d-aced169acff5", "date": "2026-12-04", "job_id": "43f58606-54d2-5d75-a33d-ab8d0466dcc6", "kind": "Servis", "time_from": "12:00", "time_to": "15:00", "break_min": 0, "hours": 3.0, "km": 35, "note": "Oprava odvodu kondenzátu", "photos": [], "status": "returned", "ret_msg": "Doplň prosím, co přesně se na odvodu kondenzátu opravovalo.", "approved_by": "7f6ff0b7-16c1-5055-8ae5-a62229b6eab8", "approved_at": "2026-12-12T11:14:36.67072+00:00", "created_at": "2026-12-12T11:14:36.67072+00:00", "updated_at": "2026-12-12T11:14:36.67072+00:00"}, {"id": "7c304e28-5b0f-46f8-b3c2-73888971ba56", "member_id": "7f6ff0b7-16c1-5055-8ae5-a62229b6eab8", "date": "2026-12-01", "job_id": "48231b9a-8807-548a-b43c-cae1412d7d4f", "kind": "Kancelář", "time_from": "08:00", "time_to": "10:00", "break_min": 0, "hours": 2.0, "km": 0, "note": "Nabídka a objednávka TČ", "photos": [], "status": "approved", "ret_msg": "", "approved_by": "7f6ff0b7-16c1-5055-8ae5-a62229b6eab8", "approved_at": null, "created_at": "2026-12-12T11:14:36.67072+00:00", "updated_at": "2026-12-12T12:51:47.092958+00:00"}], "month_locks": []};
const KEY='rkDemoDb2',PKEY='rkDemoPhotos',UKEY='rkDemoUser';
const uuid=()=>crypto.randomUUID();
let db=JSON.parse(localStorage.getItem(KEY)||'null')||JSON.parse(JSON.stringify(SEED));
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(db))}catch(e){}};
const photosStore=()=>JSON.parse(localStorage.getItem(PKEY)||'{}');
const USERS=[['jana@ukazka.cz','Jana Malá – jednatel'],['petr@ukazka.cz','Petr Dvořák – vedoucí'],['jakub@ukazka.cz','Jakub Novák – montér']];
const email=()=>localStorage.getItem(UKEY)||'jakub@ukazka.cz';
const me=()=>db.members.find(m=>m.email===email()&&m.active)||null;
const role=()=>me()?.role;
const lead=()=>['jednatel','vedouci'].includes(role());
const locked=d=>db.month_locks.some(l=>l.ym===String(d).slice(0,7)&&l.locked);
function guard(r,old){
  if(!r.time_from||!r.time_to){
    if(!String(r.note||'').trim()&&!(r.photos||[]).length)throw new Error('Záznam bez času musí mít poznámku nebo fotku');
    r.time_from=r.time_to=null;r.hours=0;r.break_min=0;r.km=0;r.kind='Fotky a poznámka';r.status='note';r.ret_msg='';r.approved_by=null;r.approved_at=null;r.updated_at=new Date().toISOString();
    if(!lead())r.member_id=old?old.member_id:me().id;
    return r}
  const [a,b]=[r.time_from,r.time_to].map(t=>{const [h,m]=String(t).split(':');return h*60+ +m});
  let d=b-a;if(d<=0)d+=1440;d-=(r.break_min||0);
  if(d<=0)throw new Error('Odpracovaný čas musí být kladný');
  r.hours=Math.round(d/60*100)/100;r.updated_at=new Date().toISOString();
  const m=me();
  if(!lead()){r.member_id=old?old.member_id:m.id;r.status='pending';r.ret_msg='';r.approved_by=null;r.approved_at=null}
  else if(r.status!=='pending'&&(!old||old.status!==r.status)){r.approved_by=m.id;r.approved_at=new Date().toISOString();if(r.status==='approved')r.ret_msg=''}
  return r}
function canWrite(t,row,old){
  const m=me();if(!m)return false;
  if(t==='members')return role()==='jednatel';
  if(t==='jobs')return lead();
  if(t==='month_locks')return role()==='jednatel';
  if(t==='entries'){
    if(role()!=='jednatel'&&(locked(row.date)||(old&&locked(old.date))))return false;
    if(lead())return true;
    if(old&&(old.member_id!==m.id||old.status==='approved'))return false;
    return true}
  return false}
function visible(t,r){const m=me();if(!m)return false;
  if(t==='members')return lead()||r.id===m.id;
  if(t==='entries')return lead()||r.member_id===m.id;
  return true}
function B(t){this.t=t;this.f=[];this.op='select'}
B.prototype.select=function(){return this};
B.prototype.eq=function(c,v){this.f.push([c,v]);return this};
B.prototype.order=function(){return this};B.prototype.range=function(){return this};B.prototype.limit=function(){return this};
B.prototype.maybeSingle=function(){this.one=1;return this};B.prototype.single=function(){this.one=1;return this};
B.prototype.insert=function(r){this.op='insert';this.p=r;return this};B.prototype.upsert=function(r){this.op='upsert';this.p=r;return this};
B.prototype.update=function(r){this.op='update';this.p=r;return this};B.prototype.delete=function(){this.op='delete';return this};
B.prototype.then=function(ok,no){
  const res=(()=>{try{
    const T=db[this.t];const key=this.t==='month_locks'?'ym':'id';
    const match=r=>this.f.every(([c,v])=>r[c]===v);
    const deny={data:null,error:{message:'Na tuto akci nemáte oprávnění (nebo je měsíc uzamčený).'}};
    let data=[];
    if(this.op==='select')data=T.filter(r=>match(r)&&visible(this.t,r));
    else if(this.op==='insert'||this.op==='upsert'){
      for(const p of [].concat(this.p)){let r={...p};if(!r[key])r[key]=uuid();
        const i=T.findIndex(x=>x[key]===r[key]);const old=i>=0?T[i]:null;
        if(old&&this.op==='insert')return {data:null,error:{message:'Záznam už existuje'}};
        r=old?{...old,...r}:{created_at:new Date().toISOString(),active:true,photos:[],...r};
        if(!canWrite(this.t,r,old))return deny;
        if(this.t==='entries')r=guard(r,old);
        if(this.t==='members'&&r.email)r.email=String(r.email).toLowerCase();
        if(old)T[i]=r;else T.push(r);data.push(r)}}
    else if(this.op==='update'){for(let i=0;i<T.length;i++)if(match(T[i])){const old=T[i];let n={...old,...this.p};
        if(!canWrite(this.t,n,old))return deny;if(this.t==='entries')n=guard(n,old);T[i]=n;data.push(n)}}
    else if(this.op==='delete'){for(let i=T.length-1;i>=0;i--)if(match(T[i])){if(!canWrite(this.t,T[i],T[i]))return deny;T.splice(i,1)}}
    save();data=JSON.parse(JSON.stringify(data));
    return this.one?{data:data[0]||null,error:null}:{data,error:null};
  }catch(e){return {data:null,error:{message:e.message}}}})();
  return Promise.resolve(res).then(ok,no)};
// Ukázka napojení na CRM: výjezdy se počítají ode dneška, žádosti a postup zůstávají v prohlížeči.
const den=n=>{const d=new Date();d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const cas=(n,h)=>new Date(den(n)+'T'+h).toISOString();
function prehled(){
  const m=me(),J=db.jobs.filter(j=>/^RK/.test(j.code)),P=db.postup=db.postup||{};
  const v=(i,n,od,do_,druh,extra)=>{const j=J[i];return{id:'00000000-0000-4000-8000-00000000000'+(i+1),job:j.id,kod:j.code,nazev:j.name,druh,od:cas(n,od),do:cas(n,do_),zruseno:false,zmeneno:false,lhuta:den(n+7),
    vykaz:db.entries.some(e=>e.member_id===m.id&&e.job_id===j.id&&e.date===den(n)),...(n>=0?{zakaznik:j.client,adresa:j.addr,pokyn:'',pokyn_vyjezdu:'',tym:[]}:{}),...extra}};
  const vyjezdy=role()==='monter'?[v(1,-2,'08:00','12:00','servis'),v(0,0,'08:00','16:00','montaz',{pokyn:'Venkovní jednotku dát na konzoli vlevo od okna.',tym:['Petr Dvořák']}),v(2,1,'07:30','15:00','montaz',{zmeneno:true}),v(3,2,'09:00','11:00','servis',{zruseno:true})]:[];
  const zar=['Ložnice','Obývák','Venkovní jednotka'].map((nazev,i)=>({id:'00000000-0000-4000-8000-00000000010'+i,nazev}));
  return{spusteno:true,zarizeni:{[J[0].id]:zar},vazby:db.vazby||{},vyjezdy,prideleno:role()==='vedouci'?J.map(j=>({job:j.id,pokyn:''})):[],postup:Object.fromEntries(J.map(j=>[j.id,P[j.id]||{procento:40,verze:1}])),
    zadosti:(db.zadosti||[]).filter(z=>z.member===m.id)}}
const radek=(id,p,m)=>({id,member_id:m,date:p.datum,job_id:p.job,kind:p.druh,time_from:p.od||null,time_to:p.do||null,break_min:p.pauza,km:p.km,note:p.poznamka,photos:p.fotky});
const ulozVazby=(id,z)=>{if(z)(db.vazby=db.vazby||{})[id]={...z.fotky,...(z.poznamka?{'':z.poznamka}:{})}};
const listy=()=>db.listy=db.listy||[];
const RPC={
  doch_listy:()=>{const c=prehled(),J=db.jobs.filter(j=>/^RK/.test(j.code)),smi=role()==='monter'?c.vyjezdy.filter(v=>!v.zruseno).map(v=>v.job):J.map(j=>j.id);
    return{zakazky:J.filter(j=>smi.includes(j.id)).map(j=>({job:j.id,kod:j.code,nazev:j.name,druh:'servis',zakaznik:j.client||j.name,ico:'',adresa:j.addr||'',kontakt:'Eva Vzorová',telefon:'601 222 333',lide:['Petr Dvořák'],zarizeni:(c.zarizeni[j.id]||[]).map((z,i)=>({id:z.id,nazev:z.nazev,cislo:'VZOR-'+(1001+i),plyn:'R32'}))})),
      plyny:['R134a','R290','R32','R407C','R410A'],listy:listy().filter(x=>x.member===me().id).map(x=>{const j=db.jobs.find(y=>y.id===x.job)||{};return{id:x.id,job:x.job,kod:j.code,nazev:j.name,cislo:x.cislo,datum:x.datum,stav:'uzavreno',duvod:'',podpis:!x.bez_podpisu,pdf:x.pdf||'ceka'}})}},
  doch_list:({p_id})=>{const x=listy().find(y=>y.id===p_id);return{...x,kod:db.jobs.find(j=>j.id===x.job)?.code}},
  doch_list_uloz:({p})=>{let x=listy().find(y=>y.id===p.id);if(!x){x={...p,member:me().id,cislo:listy().filter(y=>y.job===p.job).length+1};listy().unshift(x)}return{cislo:x.cislo}},
  doch_list_pdf:({p})=>{listy().find(y=>y.id===p.id).pdf='hotovo';return'hotovo'},
  doch_zarizeni:({p_entry,p})=>ulozVazby(p_entry,p),
  doch_prehled:()=>prehled(),
  doch_kalendar:({p_od,p_do})=>{const m=me(),B=['#1f77d0','#e07b00','#2e9e4f','#c2307f','#7a4fd0','#d63a2f'],L=db.members.filter(x=>x.active).map((x,i)=>({id:x.id,jmeno:x.name,barva:B[i%6],filtr:lead()||x.id===m.id})),J=db.jobs.filter(j=>/^RK/.test(j.code));
    const M=db.members.find(x=>x.role==='monter').id,P=db.members.find(x=>x.role==='vedouci').id,V=db.members.find(x=>x.role==='jednatel').id;
    const v=(i,n,k,od,do_,druh,lide,x)=>{const j=J[i%J.length];return{id:'00000000-0000-4000-8000-00000000000'+(i+1),job:j.id,kod:j.code,nazev:j.name,druh,od:cas(n,od),do:cas(k,do_),lide,zakaznik:j.client,adresa:j.addr,pokyn:'',pokyn_vyjezdu:'',...x}};
    return{spusteno:true,lide:L,vyjezdy:[v(1,-2,-2,'08:00','12:00','servis',[M]),v(0,0,0,'08:00','16:00','montaz',[M,P],{pokyn:'Venkovní jednotku dát na konzoli vlevo od okna.'}),v(2,1,1,'07:30','15:00','montaz',[M]),v(4,4,6,'08:00','16:00','montaz',[P,V]),v(5,8,8,'09:00','11:00','servis',[V])]
      .filter(x=>x.od.slice(0,10)<=p_do&&x.do.slice(0,10)>=p_od&&(lead()||x.lide.includes(m.id))),volno:[]}},
  doch_zakazky:()=>null,
  doch_slozky:()=>[],
  doch_podani:({p})=>{
    const stary=db.entries.find(e=>e.id===p.id);if(stary)return{opakovane:true,zaznam:stary};
    if(role()!=='jednatel'&&(locked(p.datum)||p.datum<den(-7)))throw Object.assign(new Error('Lhůta 7 dní skončila.'),{hint:'ZADOST'});
    let z=null;if(p.od||p.poznamka||p.fotky.length){z=guard({created_at:new Date().toISOString(),...radek(p.id,p,me().id),status:lead()?'approved':'pending'},null);db.entries.push(z);ulozVazby(p.id,p.zarizeni)}
    if(p.postup!=null)db.postup[p.job]={procento:p.postup,verze:Date.now()};
    return{opakovane:false,zaznam:z,postup:p.postup!=null?'platny':null}},
  doch_zadost:({p})=>{(db.zadosti=db.zadosti||[]).unshift({id:p.id,member:me().id,job:p.job,popis:p.popis||'',datum:p.datum,stav:'ceka',odpoved:'',duvod:p.duvod});return p.id},
  doch_oprava:({p_entry,p_data})=>{const i=db.entries.findIndex(e=>e.id===p_entry);if(!p_data){db.entries.splice(i,1);return null}
    return db.entries[i]=guard({...db.entries[i],...radek(p_entry,p_data,db.entries[i].member_id),status:'approved'},db.entries[i])}};
const listeners=[];
window.supabase={createClient(){return{
  from:t=>new B(t),
  rpc:async(f,p)=>{try{const data=RPC[f](p);save();return{data:JSON.parse(JSON.stringify(data??null)),error:null}}catch(e){return{data:null,error:e}}},
  auth:{
    getSession:async()=>({data:{session:localStorage.getItem('rkDemoOut')?null:{user:{email:email(),user_metadata:{pw_set:true}}}}}),
    onAuthStateChange(cb){listeners.push(cb);return{data:{subscription:{unsubscribe(){}}}}},
    signOut:async()=>{localStorage.setItem('rkDemoOut','1');listeners.forEach(f=>f('SIGNED_OUT',null));return{error:null}},
    signInWithOtp:async({email:e})=>{localStorage.setItem(UKEY,String(e).toLowerCase());localStorage.removeItem('rkDemoOut');setTimeout(()=>location.reload(),300);return{error:null}},
    verifyOtp:async()=>({error:null}),
    signInWithPassword:async({email:e})=>{localStorage.setItem(UKEY,String(e).toLowerCase());localStorage.removeItem('rkDemoOut');setTimeout(()=>location.reload(),200);return{error:null}},
    updateUser:async()=>({error:null})},
  storage:{from:kam=>({
    list:async()=>({data:[],error:null}),createSignedUrl:async p=>({data:{signedUrl:'https://ukazka.local/storage/v1/'+p},error:null}),
    upload:async(path,blob)=>{if(kam!=='photos')return{error:null};const url=await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(blob)});
      const s=photosStore();s[path]=url;try{localStorage.setItem(PKEY,JSON.stringify(s))}catch(e){return{error:{message:'V ukázce je místo jen na pár fotek.'}}}return{error:null}},
    createSignedUrls:async l=>{const s=photosStore();return{data:l.map(p=>({path:p,signedUrl:s[p]||'icons/icon-192.png'})),error:null}},
    remove:async l=>{const s=photosStore();l.forEach(p=>delete s[p]);localStorage.setItem(PKEY,JSON.stringify(s));return{error:null}}})}
}}};
// lišta ukázky
document.addEventListener('DOMContentLoaded',()=>{
  const bar=document.createElement('div');bar.id='demoBar';
  bar.innerHTML='<b>UKÁZKA</b> <span>Data se ukládají jen v tomto prohlížeči.</span> <label>Přihlášen jako <select id="demoUser">'+USERS.map(([e,n])=>`<option value="${e}"${e===email()?' selected':''}>${n}</option>`).join('')+'</select></label> <button type="button" id="demoReset">Obnovit ukázková data</button>';
  document.body.prepend(bar);
  const st=document.createElement('style');st.textContent='#demoBar{background:#00a6e2;color:#fff;padding:8px 12px;font:600 14px "Titillium Web",sans-serif;display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;position:relative;z-index:50}#demoBar span{font-weight:400;opacity:.9}#demoBar select,#demoBar button{font:inherit;font-weight:600;border:0;border-radius:6px;padding:4px 8px;color:#18345d;background:#fff;cursor:pointer}';
  document.head.appendChild(st);
  bar.querySelector('#demoUser').onchange=e=>{localStorage.setItem(UKEY,e.target.value);localStorage.removeItem('rkDemoOut');location.reload()};
  bar.querySelector('#demoReset').onclick=()=>{localStorage.removeItem(KEY);localStorage.removeItem(PKEY);location.reload()};
});
})();
