'use strict';
{
const KINDS=['Montáž','Servis','Revize','Údržba','Doprava','Kancelář','Jiné'];
const ROLES={jednatel:'Jednatel',vedouci:'Vedoucí pracovník',monter:'Montér / technik'};
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const dstr=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>dstr(new Date());
const pdate=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const fmtH=h=>(Math.round(h*100)/100).toLocaleString('cs-CZ',{maximumFractionDigits:2});
const fmtD=s=>pdate(s).toLocaleDateString('cs-CZ',{weekday:'short',day:'numeric',month:'numeric'});
const czD=s=>pdate(s).toLocaleDateString('cs-CZ');
const MONTHS=['leden','únor','březen','duben','květen','červen','červenec','srpen','září','říjen','listopad','prosinec'];
const ymName=ym=>{const [y,m]=ym.split('-');return MONTHS[+m-1]+' '+y};
const ls={get(k,d){try{const v=localStorage.getItem('rk-'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('rk-'+k,JSON.stringify(v))}catch(e){}}};
const uuid=()=>crypto.randomUUID?crypto.randomUUID():'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16));

const CFG=window.RK_CONFIG||{};
if(!CFG.supabaseUrl||/VAS-PROJEKT/.test(CFG.supabaseUrl)){document.body.innerHTML='<p style="padding:24px;font-family:sans-serif">Aplikace ještě není nastavená: doplňte údaje Supabase do souboru config.js.</p>';throw new Error('config')}
const sb=window.supabase.createClient(CFG.supabaseUrl,CFG.supabaseAnonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});

/* ---------- state ---------- */
let me=null,role='monter',email='';
let members={},jobs={},locks={},entries=new Map(),loaded=false,loading=false,nacistZnovu=false;
let slozky=[];       // moje zakázky, jejichž složku si smím prohlédnout
let povolene=null;   // zakázky, které smím vybrat k zápisu; null = všechny
let photos=[],uploading=0,curHours=0,kind=ls.get('kind','Montáž'),editing=null,editingMember=null,view='zapis';
const urls=new Map();
let fotoZar={},posledniZar='',crm=null,podani=uuid(),vyjezd=null,postup=null; // údaje z CRM; null = CRM ještě neběží a aplikace funguje postaru
const lead=()=>role!=='monter';
const boss=()=>role==='jednatel';

const toast=t=>{const e=$('#toast');e.textContent=t;e.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>e.hidden=true,2800)};
const ask=(t,ok='OK',danger=false)=>new Promise(r=>{const d=$('#dlg');$('#dlgText').textContent=t;const b=$('#dlgOk');b.textContent=ok;b.className='btn'+(danger?' danger':'');d.showModal();const done=v=>{d.close();b.onclick=$('#dlgNo').onclick=null;r(v)};b.onclick=()=>done(true);$('#dlgNo').onclick=()=>done(false)});
const askRet=(t='Vrátit k opravě',l='Co je potřeba opravit',ok='Vrátit')=>new Promise(r=>{const d=$('#dlgRet');$('#retTitle').textContent=t;$('#retLabel').textContent=l;$('#retOk').textContent=ok;$('#retOk').className='btn'+(ok==='Vrátit'?' danger':'');$('#retText').value='';d.showModal();const done=v=>{d.close();$('#retOk').onclick=$('#retNo').onclick=null;r(v)};$('#retOk').onclick=()=>{const t=$('#retText').value.trim();if(!t){$('#retText').focus();return}done(t)};$('#retNo').onclick=()=>done(null)});
const banner=t=>{const b=$('#banner');b.textContent=t||'';b.hidden=!t};
const errText=e=>{const m=String(e?.message||e||'');if(/row-level security|permission/i.test(m))return 'Na tuto změnu nemáte oprávnění (nebo je měsíc uzamčený).';if(/Failed to fetch|NetworkError|network/i.test(m))return 'Nejste připojení k internetu.';return m||'Něco se nepovedlo.'};

/* ---------- mapping between database rows and app objects ---------- */
const fromRow=r=>({id:r.id,uid:r.member_id,date:r.date,job:r.job_id,kind:r.kind,from:(r.time_from||'').slice(0,5),to:(r.time_to||'').slice(0,5),brk:r.break_min||0,hours:+r.hours||0,km:r.km||0,note:r.note||'',photos:r.photos||[],status:r.status,retMsg:r.ret_msg||'',apBy:r.approved_by,apAt:r.approved_at});
const toRow=e=>({id:e.id,member_id:e.uid,date:e.date,job_id:e.job,kind:e.kind,time_from:e.from||null,time_to:e.to||null,break_min:e.brk,km:e.km,note:e.note,photos:e.photos,status:e.status});

/* ---------- loading ---------- */
async function pageAll(q){const out=[];for(let i=0;;i+=1000){const {data,error}=await q().range(i,i+999);if(error)throw error;out.push(...data);if(data.length<1000)return out}}
/* Kdo má přístup k zakázce, se zaškrtává v CRM na její kartě. */
async function loadPovolene(){
 const {data,error}=await sb.rpc('doch_zakazky');
 if(error){if(error.code==='PGRST202')return null;throw error}
 return data?new Set(data):null;
}
/* Složka zakázky ze SharePointu, jen pro čtení. Je to doplněk: když se nenačte, docházka jede dál. */
async function loadSlozky(){try{const {data,error}=await sb.rpc('doch_slozky');return !error&&Array.isArray(data)?data:[]}catch{return[]}}
const renderSlozka=()=>{$('#fSlozka').hidden=!slozky.includes($('#fJob').value)};
let cesta=[],sTah=0;
const velikost=b=>b>=1e6?(b/1e6).toLocaleString('cs-CZ',{maximumFractionDigits:1})+' MB':Math.max(1,Math.round(b/1e3))+' kB';
async function otevriSlozku(){
 const tah=++sTah,job=cesta[0].job,tady=cesta.at(-1),stav=$('#sStav');
 $('#sCesta').innerHTML=cesta.map((c,i)=>i===cesta.length-1?`<b>${esc(c.nazev)}</b>`:`<button type="button" data-krok="${i}">${esc(c.nazev)}</button> / `).join('');
 $('#sList').innerHTML='';stav.hidden=false;stav.textContent='Načítám…';
 let d,chyba='';
 try{const r=await sb.functions.invoke('slozka',{body:{zakazka:job,...(tady.id?{slozka:tady.id}:{})}});d=r.data;
  if(r.error)chyba=(await r.error.context?.json?.().catch(()=>null))?.chyba||(navigator.onLine?'Složku se nepodařilo načíst, zkuste to za chvíli.':'Nejste připojení k internetu.')}
 catch(e){chyba=errText(e)}
 if(tah!==sTah)return;
 if(chyba||!Array.isArray(d?.polozky)){stav.textContent=chyba||'Složku se nepodařilo načíst, zkuste to za chvíli.';return}
 stav.hidden=!!d.polozky.length&&!d.neuplne;stav.textContent=d.polozky.length?'Složka je velká, ukazuje se jen část.':'Složka je prázdná.';
 const web=u=>/^(https:|data:image\/)/.test(u||'')?esc(u):'';
 $('#sList').innerHTML=d.polozky.map(p=>{
  if(p.slozka)return `<button type="button" class="sp" data-sid="${esc(p.id)}" data-nazev="${esc(p.nazev)}"><span class="si" aria-hidden="true">📁</span><b>${esc(p.nazev)}</b></button>`;
  const foto=p.foto&&web(p.nahled),u=foto&&web(p.velky)||web(p.odkaz);
  return `<a class="sp" ${u?`href="${u}" target="_blank" rel="noopener noreferrer"`:''}><span class="si" aria-hidden="true">${foto?`<img src="${foto}" alt="" loading="lazy">`:'📄'}</span><span><b>${esc(p.nazev)}</b><small>${velikost(p.velikost)}</small></span></a>`}).join('');
}
/* Servisní list je v servis.js, tady jen to, co potřebuje z docházky. */
const servis=window.RKServis({sb,$,esc,toast,ask,ls,uuid,rpc:(f,p)=>rpc(f,p),shrink:f=>shrink(f),errText,today,czD,fmtH,me:()=>me,zaznamy:()=>[...entries.values()].filter(e=>e.uid===me?.id),dnes:()=>crm?kDatu(today()).map(v=>v.job):[],hero:()=>renderHero(),obnov:()=>loadAll(),vyjezdy:()=>{if(me)renderVyjezdy()},
 predvypln:async z=>{
  if(!editing&&(F.note.value||F.from.value||photos.length)&&!await ask('V zápisu máte rozepsaný jiný záznam. Přepsat ho hodinami ze servisního listu?','Přepsat'))return;
  resetForm();setMode('time');F.date.value=z.den;kind='Servis';renderKinds();location.hash='zapis';render();
  F.job.value=z.job;if(crm)renderJobCrm();setSel(F.from,z.od);setSel(F.to,z.do);setSel(F.brk,String(z.pauza||0));F.km.value=z.km||'';F.note.value=z.poznamka.slice(0,1000);calc();if(crm)uloz();
  $('#f').scrollIntoView();toast('Zkontrolujte hodiny a uložte záznam.')}});
async function loadAll(){
 if(loading){nacistZnovu=true;return}
 if(!navigator.onLine){banner('Data se nepodařilo načíst: Nejste připojení k internetu.');render();return servis.zTelefonu()}
 loading=true;
 try{
  const [p,sl,c,m,j,l,e]=await Promise.all([
   loadPovolene(),
   loadSlozky(),
   loadCrm(),
   pageAll(()=>sb.from('members').select('*').order('name')),
   pageAll(()=>sb.from('jobs').select('*').order('created_at')),
   pageAll(()=>sb.from('month_locks').select('*')),
   pageAll(()=>sb.from('entries').select('*').order('date'))]);
  members=Object.fromEntries(m.map(x=>[x.id,x]));jobs=Object.fromEntries(j.map(x=>[x.id,x]));locks=Object.fromEntries(l.map(x=>[x.ym,x]));
  entries=new Map(e.map(r=>[r.id,fromRow(r)]));povolene=p;slozky=sl;crm=c;loaded=true;banner('');
 }catch(err){banner('Data se nepodařilo načíst: '+errText(err))}
 loading=false;render();servis.nacti();if(crm)kalendar.priprav();if(view==='kalendar')kalendar.nacti();if(nacistZnovu){nacistZnovu=false;return loadAll()}
}

/* ---------- CRM: vlastní výjezdy, přidělení, postup, žádosti ---------- */
async function loadCrm(){
 const {data,error}=await sb.rpc('doch_prehled');
 if(error){if(error.code==='PGRST202')return null;throw error}
 return data.spusteno?data:null;
}
async function rpc(f,p){const {data,error}=await sb.rpc(f,p);if(error)throw error;return data}
const isRK=j=>/^\s*RK/i.test(j?.code||'');
const den=iso=>new Date(iso).toLocaleDateString('sv-SE',{timeZone:'Europe/Prague'});
const cas=iso=>new Date(iso).toLocaleTimeString('cs-CZ',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Prague'});
const DRUHY={zamereni:'Zaměření',montaz:'Montáž',servis:'Servis',oprava:'Oprava',jine:'Jiné'};
/* Kalendář je v kalendar.js. Práci jde zapsat z výjezdu, který už začal a ještě nemá výkaz. */
const kalendar=window.RKKalendar({ls,me:()=>me,$,esc,rpc:(f,p)=>rpc(f,p),errText,den,cas,DRUHY,today,umiZapsat:id=>!!crm?.vyjezdy.some(v=>v.id===id&&!v.zruseno&&!v.vykaz&&den(v.od)<=today()),umiServis:v=>den(v.od)<=today()&&!!crm?.vyjezdy.some(x=>x.id===v.id)&&servis.umi(v.job)});
const kDatu=d=>crm.vyjezdy.filter(v=>!v.zruseno&&den(v.od)<=d&&den(v.do)>=d);

/* ---------- data helpers ---------- */
const all=()=>[...entries.values()];
const visiblePeople=()=>role==='monter'?[me.id]:Object.values(members).filter(m=>m.active||all().some(e=>e.uid===m.id)).map(m=>m.id);
const locked=date=>!!locks[date.slice(0,7)]?.locked;
const byDate=(a,b)=>a.date.localeCompare(b.date)||(a.from||'').localeCompare(b.from||'');
const inMonth=(uid,ym)=>all().filter(e=>e.uid===uid&&e.date.startsWith(ym));
function myRecent(){const from=dstr(new Date(Date.now()-13*864e5));return all().filter(e=>e.uid===me.id&&e.date>=from).sort((a,b)=>-byDate(a,b))}
const sum=a=>a.reduce((s,e)=>s+(+e.hours||0),0);
const jobLabel=id=>{const j=jobs[id];if(!j)return'(neznámá zakázka)';return (j.code?j.code+' · ':'')+j.name};
const personName=u=>members[u]?.name||members[u]?.email||'Zaměstnanec';
const isNote=e=>!e.from;
const timed=a=>a.filter(e=>!isNote(e));
const status=e=>isNote(e)?'note':e.status==='approved'?'approved':e.status==='returned'?'returned':'pending';
const pill=e=>isNote(e)?'<span class="pill note">📷 bez času</span>':locked(e.date)?'<span class="pill lock">uzamčeno</span>':{approved:'<span class="pill ok">schváleno</span>',returned:'<span class="pill ret">vráceno</span>',pending:'<span class="pill">čeká</span>'}[status(e)];
const canModify=e=>crm?boss()||(e.uid===me.id&&!locked(e.date)&&(lead()||status(e)!=='approved')):!locked(e.date)&&(lead()||(e.uid===me.id&&status(e)!=='approved'));

/* ---------- writes ---------- */
async function saveEntry(e){
 const {data,error}=await sb.from('entries').upsert(toRow(e)).select().single();
 if(error)throw error;const v=fromRow(data);entries.set(v.id,v);return v;
}
async function patchEntry(e,fields){
 const {data,error}=await sb.from('entries').update(fields).eq('id',e.id).select().single();
 if(error)throw error;if(!data)throw new Error('row-level security');entries.set(data.id,fromRow(data));
}
async function dropEntry(e){
 const {error}=await sb.from('entries').delete().eq('id',e.id);if(error)throw error;
 entries.delete(e.id);
 if(!crm&&e.photos?.length)sb.storage.from('photos').remove(e.photos).catch(()=>{});
}

/* ---------- photos ---------- */
const pics=e=>Array.isArray(e.photos)?e.photos.filter(x=>typeof x=='string'):[];
let urlQueue=new Set(),urlTimer=null;
function photoUrl(p){if(urls.has(p))return urls.get(p);urlQueue.add(p);clearTimeout(urlTimer);urlTimer=setTimeout(fetchUrls,50);return ''}
async function fetchUrls(){
 const list=[...urlQueue];urlQueue.clear();if(!list.length)return;
 const {data}=await sb.storage.from('photos').createSignedUrls(list,3600*12);
 (data||[]).forEach(d=>{if(d.signedUrl)urls.set(d.path,d.signedUrl)});render();renderPhotos();
}
const imgTag=(p,i,cls='')=>{const u=photoUrl(p);return u?`<img src="${esc(u)}" alt="Fotka ${i+1}" loading="lazy">`:`<span class="note" style="font-size:12px;display:grid;place-items:center;height:100%">…</span>`};
const thumbs=e=>{const p=pics(e);return p.length?`<div class="thumbs">${p.map((x,i)=>{const u=photoUrl(x);return `<a ${u?`href="${esc(u)}" target="_blank" rel="noopener"`:''}>${imgTag(x,i)}</a>`}).join('')}</div>`:''};
// Zařízení zakázky: výběr je nepovinný, bez něj patří fotka i poznámka k celé zakázce
const zarizeni=()=>crm?.zarizeni?.[F.job.value]||[];
const zarOpt=v=>'<option value="">Celá zakázka</option>'+zarizeni().map(z=>`<option value="${esc(z.id)}"${z.id===v?' selected':''}>${esc(z.nazev||'Bez popisu')}</option>`).join('');
function renderZarizeni(){const l=zarizeni(),n=$('#fNoteZar'),v=n.value;$('#noteZarBox').hidden=!l.length;n.innerHTML=zarOpt(v);renderPhotos()}
const vazby=()=>zarizeni().length?{poznamka:$('#fNoteZar').value||null,fotky:Object.fromEntries(photos.filter(p=>zarizeni().some(z=>z.id===fotoZar[p])).map(p=>[p,fotoZar[p]]))}:undefined;
function renderPhotos(){$('#fPhotos').innerHTML=photos.map((p,i)=>`<span class="fz"><span class="ph">${imgTag(p,i)}<button type="button" class="x" data-rm="${i}" aria-label="Odebrat fotku">×</button></span>${zarizeni().length?`<select data-fz="${esc(p)}" aria-label="Zařízení na fotce ${i+1}">${zarOpt(fotoZar[p])}</select>`:''}</span>`).join('')+(uploading?`<span class="ph" style="display:grid;place-items:center;font-size:13px">nahrávám…</span>`:'')}
$('#fPhotos').addEventListener('change',e=>{const p=e.target.dataset.fz;if(p){fotoZar[p]=posledniZar=e.target.value;uloz()}});
$('#fPhotos').addEventListener('click',e=>{const b=e.target.closest('[data-rm]');if(b){photos.splice(+b.dataset.rm,1);renderPhotos();uloz()}});
async function shrink(file){
 try{const bmp=await createImageBitmap(file,{imageOrientation:'from-image'});const k=Math.min(1,1600/Math.max(bmp.width,bmp.height));
  const c=document.createElement('canvas');c.width=Math.round(bmp.width*k);c.height=Math.round(bmp.height*k);c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);
  return await new Promise(r=>c.toBlob(b=>r(b||file),'image/jpeg',.82))}catch(e){return file}
}
$('#fFiles').addEventListener('change',async e=>{
 const files=[...e.target.files];e.target.value='';if(!files.length)return;
 const owner=editing?.uid||me.id;
 uploading+=files.length;renderPhotos();$('#fSave').disabled=true;$('#fUpNote').textContent='';
 for(const f of files){
  try{const b=await shrink(f);const path=`${owner}/${uuid()}.jpg`;const {error}=await sb.storage.from('photos').upload(path,b,{contentType:'image/jpeg',upsert:false});if(error)throw error;photos.push(path);fotoZar[path]=posledniZar;uloz()}
  catch(err){$('#fUpNote').textContent='Fotku se nepodařilo nahrát: '+errText(err)}
  uploading--;renderPhotos();
 }
 $('#fSave').disabled=false;
});

/* ---------- entry form ---------- */
const F={date:$('#fDate'),job:$('#fJob'),from:$('#fFrom'),to:$('#fTo'),brk:$('#fBreak'),hours:$('#fHours'),km:$('#fKm'),note:$('#fNote')};
F.date.value=today();
function renderKinds(){$('#fKinds').innerHTML=KINDS.map(k=>`<button type="button" class="chip" aria-pressed="${k===kind}" data-k="${esc(k)}">${esc(k)}</button>`).join('')}
$('#fKinds').addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(!b)return;kind=b.dataset.k;ls.set('kind',kind);renderKinds()});
const mins=t=>{if(!t)return null;const [h,m]=t.split(':').map(Number);return h*60+m};
const SLOTS=Array.from({length:96},(_,i)=>pad(Math.floor(i/4))+':'+pad(i%4*15));
F.from.innerHTML=F.to.innerHTML='<option value="">–:–</option>'+SLOTS.map(t=>`<option>${t}</option>`).join('');
F.brk.innerHTML=[0,15,30,45,60,75,90,105,120].map(m=>`<option value="${m}">${m?(m>=60?Math.floor(m/60)+' h'+(m%60?' '+m%60+' min':''):m+' min'):'bez pauzy'}</option>`).join('');
const setSel=(el,v)=>{if(v&&![...el.options].some(o=>o.value===v))el.add(new Option(v,v));el.value=v||''};
function span(e){const a=mins(e.from),b=mins(e.to);if(a==null||b==null)return null;return [a,b<=a?b+1440:b]}
function calc(){const s=span({from:F.from.value,to:F.to.value});curHours=s?Math.max(0,s[1]-s[0]-(+F.brk.value||0))/60:0;F.hours.textContent=fmtH(curHours)+' h'}
['from','to','brk'].forEach(k=>F[k].addEventListener('change',calc));
F.date.addEventListener('change',()=>{render();uloz()});
document.querySelectorAll('[data-now]').forEach(b=>b.addEventListener('click',()=>{const d=new Date(),i=Math.round((d.getHours()*60+d.getMinutes())/15)%96;$('#'+b.dataset.now).value=SLOTS[i];calc();uloz()}));
function renderJobSelect(oprava){
 if(crm)return renderJobCrm();
 const vyb=oprava||F.job.value,cur=vyb||ls.get('job','');
 const act=Object.entries(jobs).filter(([id,j])=>id===vyb||(povolene?j.active!==false&&povolene.has(id):j.active!==false||id===cur)).sort((a,b)=>(a[1].code||a[1].name).localeCompare(b[1].code||b[1].name,'cs'));
 F.job.innerHTML='<option value="">Vyberte zakázku…</option>'+act.map(([id])=>`<option value="${esc(id)}">${esc(jobLabel(id))}</option>`).join('');
 if(cur&&jobs[cur])F.job.value=cur;
 renderSlozka();
}
F.job.addEventListener('change',renderSlozka);
$('#sOpen').addEventListener('click',()=>{const j=F.job.value;cesta=[{job:j,nazev:jobs[j]?.code||'Složka zakázky'}];$('#dlgSlozka').showModal();otevriSlozku()});
$('#dlgSlozka').addEventListener('click',e=>{
 const k=e.target.closest('[data-krok]'),p=e.target.closest('[data-sid]');
 if(k){cesta=cesta.slice(0,+k.dataset.krok+1);otevriSlozku()}
 else if(p){cesta.push({id:p.dataset.sid,nazev:p.dataset.nazev});otevriSlozku()}
 else if(e.target.closest('#sZavrit'))$('#dlgSlozka').close()});
$('#dlgSlozka').addEventListener('close',()=>{sTah++;$('#sList').innerHTML=''});
const JINA='__jina';
function renderJobCrm(){
 const d=F.date.value||today(),cur=F.job.value,opt=id=>`<option value="${esc(id)}">${esc(jobLabel(id))}</option>`,byName=(a,b)=>jobLabel(a).localeCompare(jobLabel(b),'cs');
 const naDen=[...new Set(kDatu(d).map(v=>v.job))],pr=crm.prideleno.map(x=>x.job).filter(x=>!naDen.includes(x)).sort(byName);
 const jobIds=Object.keys(jobs).filter(id=>jobs[id].active!==false),inter=jobIds.filter(id=>!isRK(jobs[id])).sort(byName);
 const mam=new Set([...naDen,...pr,...inter]),dalsi=boss()?jobIds.filter(id=>!mam.has(id)).sort(byName):[];dalsi.forEach(id=>mam.add(id));
 if(editing&&!mam.has(editing.job))dalsi.push(editing.job);
 const g=(t,l)=>l.length?`<optgroup label="${t}">${l.map(opt).join('')}</optgroup>`:'';
 F.job.innerHTML='<option value="">Vyberte zakázku…</option>'+g('Výjezdy v tento den',naDen)+g('Přidělené',pr)+g('Interní',inter)+g('Ostatní',dalsi)+(boss()||editing?'':`<option value="${JINA}">Jiná zakázka (pošle se žádost)</option>`);
 F.job.value=[...F.job.options].some(o=>o.value===cur)&&cur?cur:naDen.length===1&&!editing?naDen[0]:'';
 $('#jinaBox').hidden=F.job.value!==JINA;
 const j=F.job.value,v=kDatu(d).find(x=>x.job===j),p=[...new Set([v?.pokyn||crm.prideleno.find(x=>x.job===j)?.pokyn,v?.pokyn_vyjezdu].filter(Boolean))].join('\n');
 $('#fPokyn').hidden=!p;$('#fPokyn').textContent=p;
 renderPostup();renderZarizeni();renderSlozka();
}
// Posuvník ukazuje platné procento. Odešle se, jen když s ním člověk pohne.
function renderPostup(){
 const j=F.job.value,p=crm?.postup[j];$('#postupBox').hidden=!p||!!editing;
 if(!p||editing){postup=null;return}
 if(postup?.job!==j||!postup.zmena)postup={job:j,hodnota:p.procento,verze:p.verze,zmena:false};
 $('#fPostup').value=postup.hodnota;$('#postupTxt').textContent=postup.hodnota+' %';$('#postupInfo').textContent=postup.zmena?`Uloží se se záznamem místo ${p.procento} %.`:'Když se postup nezměnil, nechte posuvník být.';
}
$('#fPostup').addEventListener('input',()=>{if(!postup)return;postup.hodnota=+$('#fPostup').value;postup.zmena=true;renderPostup()});
F.job.addEventListener('change',()=>{if(crm){vyjezd=null;renderJobCrm()}});
// Rozepsaný zápis zůstane v telefonu, dokud se neodešle
const klic=()=>'rozepsane-'+me.id;
function uloz(){if(!crm||!me||editing)return;ls.set(klic(),{podani,vyjezd,mode,kind,date:F.date.value,job:F.job.value,jina:$('#fJina').value,from:F.from.value,to:F.to.value,brk:F.brk.value,km:F.km.value,note:F.note.value,photos,postup,fotoZar,noteZar:$('#fNoteZar').value})}
const zahod=()=>{if(me)ls.set(klic(),null)};
function obnov(){
 const r=ls.get(klic(),null);if(!crm||!r||!(r.note||r.from||r.to||r.km||r.photos?.length||r.postup?.zmena))return;
 podani=r.podani;vyjezd=r.vyjezd;kind=r.kind;F.date.value=r.date;renderKinds();setMode(r.mode);
 $('#fJina').value=r.jina||'';renderJobCrm();if([...F.job.options].some(o=>o.value===r.job))F.job.value=r.job;
 setSel(F.from,r.from);setSel(F.to,r.to);setSel(F.brk,r.brk);F.km.value=r.km;F.note.value=r.note;photos=r.photos||[];fotoZar=r.fotoZar||{};postup=r.postup;calc();renderJobCrm();$('#fNoteZar').value=r.noteZar||'';toast('Vrátili jsme rozepsaný záznam.');
}
$('#f').addEventListener('input',uloz);$('#f').addEventListener('change',uloz);
let mode='time';
function setMode(m){mode=m;document.querySelectorAll('#fMode [data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===m)));
 $('#timeBox').hidden=m==='note';$('#fModeNote').hidden=m!=='note';F.from.required=F.to.required=m==='time';
 F.note.placeholder=m==='note'?'Co je na fotkách, stav na místě, poznámka k zakázce…':'Co se dělalo, materiál, problémy…';
 if(!editing)$('#fSave').textContent=m==='note'?'Uložit fotky a poznámku':'Uložit záznam'}
$('#fMode').addEventListener('click',e=>{const b=e.target.closest('[data-mode]');if(b){setMode(b.dataset.mode);uloz()}});
function resetForm(){const novy=!editing;editing=null;$('#fTitle').textContent='Nový záznam';$('#fCancel').hidden=true;$('#fSave').textContent='Uložit záznam';$('#fRet').hidden=true;
 F.from.value=F.to.value=F.km.value=F.note.value='';F.brk.value='0';photos=[];renderPhotos();$('#fUpNote').textContent='';podani=uuid();vyjezd=postup=null;$('#fJina').value='';fotoZar={};posledniZar='';$('#fNoteZar').value='';if(crm&&novy)zahod();setMode(mode);calc();render()}
$('#fCancel').onclick=()=>{resetForm();if(crm)obnov()};
const naServer=en=>({job:en.job,datum:en.date,druh:en.kind,od:en.from,do:en.to,pauza:en.brk,km:en.km,poznamka:en.note,fotky:en.photos,zarizeni:vazby()});
const stejne=(a,b)=>['date','job','from','to','brk','km','note'].every(k=>a[k]===b[k])&&JSON.stringify(a.photos)===JSON.stringify(b.photos);
async function zadost(p,proc){
 const d=await askRet('Poslat žádost jednateli',(proc?proc+' ':'')+'Napište, proč je změna potřeba.','Poslat žádost');if(!d)return false;
 await rpc('doch_zadost',{p:{...p,duvod:d}});toast('Žádost odeslaná jednateli');return true;
}
async function ulozCrm(en){
 const p=naServer(en),post=postup?.zmena?{postup:postup.hodnota,verze:postup.verze}:{};
 if(editing){
  if(boss()&&(editing.uid!==me.id||locked(editing.date)||locked(en.date))){
   const d=await askRet('Oprava výkazu','Důvod opravy (zůstane v historii)','Uložit opravu');if(!d)return false;
   const x=fromRow(await rpc('doch_oprava',{p_entry:editing.id,p_data:editing.uid===me.id?p:{...p,zarizeni:undefined},p_reason:d}));entries.set(x.id,x);toast('Výkaz opraven');return true;
  }
  const z={...p,id:podani,zaznam:editing.id};
  if(!canModify(editing))return zadost(z);
  try{const {id,member_id,...pole}=toRow(en);await patchEntry(editing,pole);if(p.zarizeni)await rpc('doch_zarizeni',{p_entry:editing.id,p:p.zarizeni});toast('Záznam upraven');return true}
  catch(e){if(e.hint!=='ZADOST')throw e;return zadost(z,e.message)}
 }
 const z={...p,id:podani,vyjezd,...post};
 if(en.job===JINA){const t=$('#fJina').value.trim();if(t.length<2){toast('Napište, o kterou zakázku jde.');return false}return zadost({...z,job:null,popis:t})}
 for(let ano=false;;){
  try{
   const o=await rpc('doch_podani',{p:{...z,potvrzeno:ano}}),x=o.zaznam&&fromRow(o.zaznam);if(x)entries.set(x.id,x);
   if(o.opakovane&&x&&!stejne(x,en)){editing=x;$('#fTitle').textContent='Úprava záznamu';$('#fCancel').hidden=false;$('#fSave').textContent='Uložit změny';zahod();render();toast('První pokus se už uložil. Změny uložte ještě jednou.');return false}
   toast(o.postup==='historie'?'Uloženo. Novější procento zůstává v platnosti.':o.postup==='konflikt'?'Uloženo. Rozdílné procento rozhodne vedení.':en.from?'Uloženo: '+fmtH(en.hours)+' h':'Uloženo k zakázce');return true;
  }catch(e){
   if(e.hint==='POSTUP'&&!ano){const n=JSON.parse(e.details);if(!await ask(`Kolega mezitím zapsal ${n.procento} %. Opravdu uložit vašich ${post.postup} %?`,'Uložit moje'))return false;ano=true;continue}
   if(e.hint==='ZADOST')return zadost(z,e.message);throw e;
  }
 }
}
async function posli(en){
 const btn=$('#fSave');btn.disabled=true;let ok=false;
 try{ok=await ulozCrm(en);if(ok){resetForm();obnov()}}catch(err){toast('Uložení se nepovedlo, zápis zůstal rozepsaný. '+errText(err))}
 btn.disabled=false;if(ok)loadAll();
}
$('#f').addEventListener('submit',async e=>{
 e.preventDefault();
 if(!navigator.onLine)return toast('Jste offline, záznam zatím nejde uložit.');
 if(!F.job.value)return toast('Vyberte zakázku.');
 if(uploading)return toast('Počkejte, až se nahrají fotky.');
 if(!crm&&locked(F.date.value)&&!boss())return toast('Měsíc je uzamčený, zápis už nejde.');
 const owner=editing?.uid||me.id;
 if(mode==='note'){
  const note=F.note.value.trim().slice(0,1000);
  if(!note&&!photos.length&&!postup?.zmena)return toast('Napište poznámku nebo přidejte fotku.');
  const en={id:editing?.id||(crm?podani:uuid()),uid:owner,date:F.date.value,job:F.job.value,kind:'Fotky a poznámka',from:'',to:'',brk:0,hours:0,km:0,note,photos:photos.slice(0,30),status:'note'};
  if(crm)return posli(en);
  const btn=$('#fSave');btn.disabled=true;
  try{await saveEntry(en);ls.set('job',en.job);toast(editing?'Záznam upraven':'Uloženo k zakázce');resetForm()}
  catch(err){toast('Uložení se nepovedlo: '+errText(err))}
  btn.disabled=false;return;
 }
 calc();const hours=Math.round(curHours*100)/100;if(!F.from.value||!F.to.value||!(hours>0))return toast('Vyberte čas od a do.');
 const en={id:editing?.id||(crm?podani:uuid()),uid:owner,date:F.date.value,job:F.job.value,kind,from:F.from.value,to:F.to.value,brk:+F.brk.value||0,hours,km:+F.km.value||0,note:F.note.value.trim().slice(0,1000),photos:photos.slice(0,30),status:lead()?'approved':'pending'};
 const s=span(en);
 const clash=all().filter(x=>x.uid===owner&&x.id!==en.id&&x.date===en.date).find(x=>{const t=span(x);return t&&s&&t[0]<s[1]&&s[0]<t[1]});
 if(clash&&!await ask(`Čas se překrývá se záznamem ${clash.from}–${clash.to} (${jobLabel(clash.job)}). Uložit přesto?`,'Uložit přesto'))return;
 if(crm)return posli(en);
 const btn=$('#fSave');btn.disabled=true;
 try{await saveEntry(en);ls.set('job',en.job);toast(editing?'Záznam upraven':'Uloženo: '+fmtH(hours)+' h');resetForm()}
 catch(err){toast('Uložení se nepovedlo: '+errText(err))}
 btn.disabled=false;
});
function startEdit(en){
 if(crm&&!editing)uloz();
 editing=en;podani=uuid();postup=null;location.hash='zapis';$('#fTitle').textContent='Úprava záznamu'+(en.uid!==me.id?' – '+personName(en.uid):'');$('#fCancel').hidden=false;$('#fSave').textContent='Uložit změny';
 const r=$('#fRet');r.hidden=status(en)!=='returned';r.textContent='Vráceno k opravě: '+(en.retMsg||'');
 F.date.value=en.date;renderJobSelect(en.job);setSel(F.job,en.job);setMode(isNote(en)?'note':'time');if(!isNote(en)){kind=en.kind||kind;renderKinds()}setSel(F.from,en.from);setSel(F.to,en.to);setSel(F.brk,String(en.brk||0));F.km.value=en.km||'';F.note.value=en.note||'';photos=pics(en).slice();fotoZar={...(crm?.vazby?.[en.id]||{})};renderPhotos();calc();if(crm){renderJobCrm();$('#fNoteZar').value=fotoZar['']||''}
 window.scrollTo({top:0,behavior:'smooth'});
}
async function delEntry(en){
 if(crm&&(!canModify(en)||(boss()&&(en.uid!==me.id||locked(en.date))))){
  try{
   if(!boss()){await zadost({...naServer(en),zarizeni:undefined,id:uuid(),zaznam:en.id,smazat:true});return loadAll()}
   const d=await askRet('Smazat výkaz','Důvod smazání (zůstane v historii)','Smazat');if(!d)return;
   await rpc('doch_oprava',{p_entry:en.id,p_data:null,p_reason:d});entries.delete(en.id);toast('Smazáno');render();
  }catch(e){toast('Nepovedlo se: '+errText(e))}
  return;
 }
 if(await ask('Smazat záznam '+(isNote(en)?'(fotky a poznámka)':fmtH(en.hours)+' h')+' ze dne '+fmtD(en.date)+'?','Smazat',true)){try{await dropEntry(en);toast('Smazáno');render()}catch(e){toast('Smazání se nepovedlo: '+errText(e))}}}
async function approve(list){
 let n=0;for(const e of list){try{await patchEntry(e,{status:'approved'});n++}catch(err){toast('Část záznamů se nepodařilo schválit: '+errText(err));break}}
 if(n)toast('Schváleno: '+n);render();
}
async function giveBack(e){const t=await askRet();if(!t)return;try{await patchEntry(e,{status:'returned',ret_msg:t.slice(0,500)});toast('Vráceno k opravě');render()}catch(err){toast('Vrácení se nepovedlo: '+errText(err))}}

function entryHtml(e,opt={}){
 const t=e.from&&e.to?`${esc(e.from)}–${esc(e.to)}${e.brk?` (pauza ${e.brk} min)`:''}`:'';
 const ops=[];
 if(opt.approve&&!locked(e.date)){if(status(e)!=='approved')ops.push(`<button type="button" class="ok" data-ap="${esc(e.id)}">Schválit</button>`);if(status(e)!=='returned')ops.push(`<button type="button" class="del" data-ret="${esc(e.id)}">Vrátit k opravě</button>`)}
 if(canModify(e))ops.push(`<button type="button" data-edit="${esc(e.id)}">Upravit</button><button type="button" class="del" data-del="${esc(e.id)}">Smazat</button>`);
 else if(crm&&e.uid===me.id)ops.push(`<button type="button" data-edit="${esc(e.id)}">Požádat o opravu</button><button type="button" class="del" data-del="${esc(e.id)}">Požádat o smazání</button>`);
 return `<div class="ent"><div><b>${opt.date?esc(fmtD(e.date))+' · ':''}${esc(jobLabel(e.job))}</b>${pill(e)}<small>${opt.who?esc(personName(e.uid))+' · ':''}${isNote(e)?'Fotky a poznámka'+(pics(e).length?' · '+pics(e).length+' fot.':''):esc(e.kind||'')}${t?' · '+t:''}${e.km?' · '+esc(e.km)+' km':''}</small>${e.note?`<small>${esc(e.note)}</small>`:''}${status(e)==='returned'&&e.retMsg?`<small class="retmsg">K opravě: ${esc(e.retMsg)}</small>`:''}</div><div class="h">${isNote(e)?'📷':fmtH(e.hours)+' h'}</div>${thumbs(e)}${ops.length?`<div class="ops">${ops.join('')}</div>`:''}</div>`;
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-edit],[data-del],[data-ap],[data-ret]');if(!b)return;
 const en=entries.get(b.dataset.edit||b.dataset.del||b.dataset.ap||b.dataset.ret);if(!en)return;
 if(b.dataset.edit)startEdit(en);else if(b.dataset.del)delEntry(en);else if(b.dataset.ap)approve([en]);else giveBack(en);
});

function renderVyjezdy(){
 $('#vyjezdy').hidden=!crm;$('#f').classList.toggle('lift',!crm);$('#zadosti').hidden=!crm?.zadosti.length;if(!crm)return;
 const t=today(),ted=Date.now(),cely=v=>`${den(v.od)===t?'Dnes':esc(fmtD(den(v.od)))} ${cas(v.od)} až ${den(v.do)!==den(v.od)?esc(fmtD(den(v.do)))+' ':''}${cas(v.do)}`;
 const plan=crm.vyjezdy.filter(v=>den(v.do)>=t&&(v.zruseno||!(v.vykaz&&Date.parse(v.do)<ted))),dluh=crm.vyjezdy.filter(v=>!v.zruseno&&!v.vykaz&&den(v.do)<t);
 const zapis=v=>`<div class="ops"><button type="button" data-zapsat="${esc(v.id)}">Zapsat práci</button>${servis.umi(v.job)?`<button type="button" data-servis="${esc(v.job)}">Vyplnit servisní list</button>`:''}</div>`;
 $('#vList').innerHTML=(dluh.length?`<h3>Chybí výkaz</h3>`+dluh.map(v=>`<div class="ent"><div><b>${esc(v.kod)} · ${esc(v.nazev)}</b><small>${cely(v)}</small><small class="retmsg">${v.lhuta>=t?'Doplňte do '+esc(fmtD(v.lhuta)):'Lhůta skončila, zápis půjde jako žádost'}</small></div>${zapis(v)}</div>`).join(''):'')+
  (plan.length?(dluh.length?'<h3>Dnešní a další</h3>':'')+plan.map(v=>`<div class="ent${v.zruseno?' zrus':''}"><div><b>${cely(v)}</b>${v.zruseno?'<span class="pill ret">zrušeno</span>':v.zmeneno?'<span class="pill note">změněno</span>':''}<small>${esc(DRUHY[v.druh]||'')} · ${esc(v.kod)} · ${esc(v.nazev)}</small>${v.adresa||v.zakaznik?`<small>${esc([v.zakaznik,v.adresa].filter(Boolean).join(' · '))}</small>`:''}${v.tym?.length?`<small>S vámi: ${esc(v.tym.join(', '))}</small>`:''}${[v.pokyn,v.pokyn_vyjezdu].filter(Boolean).map(p=>`<p class="pokyn">${esc(p)}</p>`).join('')}</div>${!v.zruseno&&den(v.od)<=t?zapis(v):''}</div>`).join(''):dluh.length?'':'<p class="note">Nemáte naplánovaný žádný výjezd.</p>');
 $('#zList').innerHTML=crm.zadosti.map(z=>`<div class="ent"><div><b>${esc(fmtD(z.datum))} · ${esc(z.job&&jobs[z.job]?jobLabel(z.job):z.popis||'Zakázka')}</b><span class="pill${z.stav==='schvaleno'?' ok':z.stav==='zamitnuto'?' ret':''}">${{ceka:'čeká na jednatele',schvaleno:'schváleno',zamitnuto:'zamítnuto'}[z.stav]}</span><small>${esc(z.duvod)}</small>${z.odpoved?`<small>Odpověď: ${esc(z.odpoved)}</small>`:''}</div></div>`).join('');
}
const vyjezdKlik=e=>{
 const sl=e.target.closest('[data-servis]');if(sl)return servis.novy(sl.dataset.servis);
 const v=crm?.vyjezdy.find(x=>x.id===e.target.closest('[data-zapsat]')?.dataset.zapsat);if(!v)return;
 if(editing){resetForm();obnov()}const t=today();
 F.date.value=den(v.do)<t?den(v.od):t;vyjezd=v.id;render();F.job.value=v.job;renderJobCrm();
 const k={montaz:'Montáž',servis:'Servis',oprava:'Servis'}[v.druh];if(k){kind=k;renderKinds()}
 if(view!=='zapis'){location.hash='zapis';route();F.job.value=v.job;renderJobCrm()}
 uloz();$('#f').scrollIntoView({behavior:'smooth'});
};
$('#vList').addEventListener('click',vyjezdKlik);$('#v-kalendar').addEventListener('click',vyjezdKlik);

function renderZapis(){
 renderJobSelect();renderVyjezdy();
 const zam=locked(F.date.value)&&!boss(),lk=zam&&!crm;
 $('#fLock').hidden=!zam;$('#fLock').textContent='Měsíc '+ymName(F.date.value.slice(0,7))+' je uzamčený. '+(crm?'Zápis se pošle jednateli jako žádost.':'Zápis a úpravy už nejdou, obraťte se na jednatele.');
 $('#fSave').disabled=lk||!!uploading;
 const list=myRecent(),byDay={};list.forEach(e=>(byDay[e.date]=byDay[e.date]||[]).push(e));
 const ret=list.filter(e=>status(e)==='returned').length;
 const noJobs=!crm&&!Object.values(jobs).some(j=>j.active!==false);
 $('#mine').innerHTML=(ret?`<div class="banner" style="margin-top:10px">Máte ${ret} ${ret==1?'záznam vrácený':'záznamy vrácené'} k opravě. Opravte ho přes „Upravit“.</div>`:'')+(noJobs&&loaded?`<div class="empty">Zatím tu nejsou žádné aktivní zakázky. ${lead()?'<a href="crm/">Založte první zakázku v CRM</a>.':'Požádejte vedoucího o jejich založení.'}</div>`:'')+
  (list.length?Object.keys(byDay).map(d=>`<div class="day"><h3>${esc(fmtD(d))}<span>${timed(byDay[d]).length?fmtH(sum(byDay[d]))+' h':''}</span></h3>${byDay[d].map(e=>entryHtml(e)).join('')}</div>`).join(''):(noJobs||!loaded?'':`<div class="empty">Za posledních 14 dní nemáte žádný záznam.</div>`));
}

/* ---------- approvals ---------- */
function pendingList(){const r=$('#aShowRet').checked;return all().filter(e=>e.uid!==me.id||boss()).filter(e=>status(e)==='pending'||(r&&status(e)==='returned')).filter(e=>!locked(e.date)).sort(byDate)}
function renderSchvaleni(){
 const list=pendingList(),by={};list.forEach(e=>(by[e.uid]=by[e.uid]||[]).push(e));
 const pend=list.filter(e=>status(e)==='pending');
 $('#aInfo').textContent=pend.length?`${pend.length} ${pend.length==1?'záznam čeká':pend.length<5?'záznamy čekají':'záznamů čeká'} na schválení (${fmtH(sum(pend))} h).`:'Vše je schválené.';
 $('#aAll').disabled=!pend.length;$('#aAll').textContent=pend.length?`Schválit vše (${pend.length})`:'Schválit vše';
 $('#aList').innerHTML=Object.keys(by).length?Object.keys(by).sort((a,b)=>personName(a).localeCompare(personName(b),'cs')).map(u=>`<div class="card grp"><h3><span>${esc(personName(u))}</span><span class="calc">${fmtH(sum(by[u]))} h</span></h3>${by[u].map(e=>entryHtml(e,{date:1,approve:1})).join('')}</div>`).join(''):'<div class="empty" style="margin-top:20px">Nic nečeká na schválení.</div>';
}
$('#aShowRet').addEventListener('change',render);
$('#aRefresh').addEventListener('click',loadAll);
$('#aAll').addEventListener('click',async()=>{const l=pendingList().filter(e=>status(e)==='pending');if(l.length&&await ask(`Schválit ${l.length} záznamů (${fmtH(sum(l))} h)?`,'Schválit'))approve(l)});

/* ---------- reports ---------- */
function period(){
 const v=$('#rPeriod').value,d=new Date(),y=d.getFullYear(),m=d.getMonth();
 const r=(a,b,l)=>({from:dstr(a),to:dstr(b),label:l});let p;
 if(v==='m0')p=r(new Date(y,m,1),new Date(y,m+1,0),ymName(dstr(d).slice(0,7)));
 else if(v==='m1')p=r(new Date(y,m-1,1),new Date(y,m,0),ymName(dstr(new Date(y,m-1,1)).slice(0,7)));
 else if(v==='w0'){const k=(d.getDay()+6)%7;p=r(new Date(y,m,d.getDate()-k),new Date(y,m,d.getDate()-k+6),'tento týden')}
 else if(v==='y0')p=r(new Date(y,0,1),new Date(y,11,31),'rok '+y);
 else if(v==='all')p={from:'0000-01-01',to:'9999-12-31',label:'celé období'};
 else{let a=$('#rFrom').value||dstr(new Date(y,m,1)),b=$('#rTo').value||dstr(d);if(a>b)[a,b]=[b,a];p={from:a,to:b,label:czD(a)+' – '+czD(b)}}
 p.ym=p.from.slice(0,7)===p.to.slice(0,7)?p.from.slice(0,7):null;p.full=v==='m0'||v==='m1';return p;
}
function reportRows(){
 const pr=period(),p=role==='monter'?me.id:$('#rPerson').value,j=$('#rJob').value,st=$('#rStatus').value;
 return all().filter(e=>e.date>=pr.from&&e.date<=pr.to&&(!p||e.uid===p)&&(!j||e.job===j)&&(st==='note'?isNote(e):!isNote(e)&&(!st||status(e)===st))).sort(byDate);
}
function bars(el,groups,label,attr){
 const arr=Object.entries(groups).sort((a,b)=>b[1]-a[1]);const max=Math.max(1,...arr.map(a=>a[1]));
 el.innerHTML=arr.length?arr.map(([k,v])=>`<div class="br${attr?' pick':''}"${attr?` ${attr}="${esc(k)}" role="button" tabindex="0" title="Filtrovat"`:''}><span>${esc(label(k))}</span><b>${fmtH(v)} h</b><i><u style="width:${(v/max*100).toFixed(1)}%"></u></i></div>`).join(''):'<p class="note">Žádná data.</p>';
}
function renderPrehled(){
 const pr=period();
 document.querySelectorAll('.cust').forEach(c=>c.hidden=$('#rPeriod').value!=='custom');
 $('#rPersonBox').hidden=role==='monter';$('#rExport').hidden=role==='monter';$('#byPersonH').textContent=role==='monter'?'Hodiny podle stavu':'Hodiny podle zaměstnanců';
 const ps=$('#rPerson'),js=$('#rJob'),pv=role==='monter'?'':ps.value,jv=js.value;
 ps.innerHTML='<option value="">Všichni</option>'+visiblePeople().sort((a,b)=>personName(a).localeCompare(personName(b),'cs')).map(u=>`<option value="${esc(u)}">${esc(personName(u))}</option>`).join('');ps.value=pv;
 js.innerHTML='<option value="">Všechny zakázky</option>'+Object.keys(jobs).sort((a,b)=>jobLabel(a).localeCompare(jobLabel(b),'cs')).map(id=>`<option value="${esc(id)}">${esc(jobLabel(id))}</option>`).join('');js.value=jv;
 const rows=reportRows();const g=f=>rows.reduce((o,e)=>(o[f(e)]=(o[f(e)]||0)+(+e.hours||0),o),{});
 const km=rows.reduce((s,e)=>s+(+e.km||0),0),pend=rows.filter(e=>status(e)==='pending'||status(e)==='returned');
 $('#kpis').innerHTML=[['acc',fmtH(sum(rows))+' h','odpracováno · '+pr.label],['',fmtH(sum(rows)-sum(pend))+' h','schváleno'],['',pend.length,'neschválených záznamů'],['',new Set(rows.map(e=>e.job)).size,'zakázek'],['',km.toLocaleString('cs-CZ'),'ujetých km']].map(([c,b,s])=>`<div class="kpi ${c}"><b>${esc(b)}</b><span>${esc(s)}</span></div>`).join('');
 bars($('#byJob'),g(e=>e.job),jobLabel,jv?'':'data-fj');
 if(role==='monter')bars($('#byPerson'),g(e=>status(e)),k=>({approved:'Schválené',pending:'Čekají na schválení',returned:'Vrácené k opravě'})[k]);
 else bars($('#byPerson'),g(e=>e.uid),personName,pv?'':'data-fp');
 bars($('#byKind'),g(e=>e.kind||'Jiné'),k=>k);
 $('#rReset').hidden=!(pv||jv||$('#rStatus').value);
 $('#rInfo').textContent='Zobrazeno: '+pr.label+(pv?' · '+personName(pv):'')+(jv?' · '+jobLabel(jv):'')+(!pv&&!jv&&rows.length&&lead()?' · kliknutím na zakázku nebo zaměstnance v grafu je vyfiltrujete':'');
 const mon=role==='monter',ed=lead();
 $('#rTable').innerHTML=rows.length?`<thead><tr><th>Datum</th>${mon?'':'<th>Zaměstnanec</th>'}<th>Zakázka</th><th>Typ</th><th>Čas</th><th class="n">Hodiny</th><th class="n">km</th><th>Poznámka</th><th>Fotky</th><th>Stav</th>${ed?'<th></th>':''}</tr></thead><tbody>`+rows.map(e=>`<tr><td>${esc(czD(e.date))}</td>${mon?'':`<td>${esc(personName(e.uid))}</td>`}<td>${esc(jobLabel(e.job))}</td><td>${esc(e.kind||'')}</td><td>${e.from&&e.to?esc(e.from+'–'+e.to):''}</td><td class="n">${fmtH(e.hours)}</td><td class="n">${e.km?esc(e.km):''}</td><td>${esc(e.note||'')}${e.retMsg&&status(e)==='returned'?`<br><span class="retmsg">K opravě: ${esc(e.retMsg)}</span>`:''}</td><td>${pics(e).map((p,i)=>{const u=photoUrl(p);return u?`<a href="${esc(u)}" target="_blank" rel="noopener">${i+1}</a>`:i+1}).join(' ')}</td><td>${pill(e)}</td>${ed?`<td>${canModify(e)?`<button class="btn ghost small" type="button" data-edit="${esc(e.id)}">Upravit</button>`:''}</td>`:''}</tr>`).join('')+'</tbody>'+
  `<tfoot><tr><td colspan="${mon?4:5}"><b>Celkem</b></td><td class="n"><b>${fmtH(sum(rows))}</b></td><td class="n">${km||''}</td><td colspan="${ed?4:3}"></td></tr></tfoot>`
  :`<tbody><tr><td class="note">${loaded?'Pro zvolený filtr nejsou žádné záznamy.':'Načítám…'}</td></tr></tbody>`;
 const lb=$('#lockBox');lb.hidden=!(pr.ym&&pr.full&&lead());
 if(!lb.hidden){const L=locks[pr.ym],lk=!!L?.locked;
  $('#lockText').textContent=lk?`Měsíc ${ymName(pr.ym)} je uzamčený${L.locked_by?' ('+personName(L.locked_by)+', '+new Date(L.locked_at).toLocaleDateString('cs-CZ')+')':''}. Záznamy nejdou měnit.`:boss()?`Po kontrole a schválení můžete měsíc ${ymName(pr.ym)} uzamknout. Pak už nikdo nezmění jeho záznamy.`:`Měsíc ${ymName(pr.ym)} je otevřený. Uzamyká ho jednatel.`;
  const b=$('#lockBtn');b.hidden=!boss();b.textContent=lk?'Odemknout měsíc':'Uzamknout měsíc';}
}
$('#rPeriod').addEventListener('change',()=>{if($('#rPeriod').value==='custom'&&!$('#rFrom').value){const d=new Date();$('#rFrom').value=dstr(new Date(d.getFullYear(),d.getMonth(),1));$('#rTo').value=today()}render()});
['#rFrom','#rTo','#rPerson','#rJob','#rStatus'].forEach(s=>$(s).addEventListener('change',render));
$('#rReset').addEventListener('click',()=>{$('#rPerson').value='';$('#rJob').value='';$('#rStatus').value='';render()});
const pickBar=e=>{const b=e.target.closest('[data-fj],[data-fp]');if(!b)return;if(b.dataset.fj)$('#rJob').value=b.dataset.fj;else $('#rPerson').value=b.dataset.fp;render();$('#v-prehled').scrollIntoView({behavior:'smooth'})};
['#byJob','#byPerson'].forEach(s=>{$(s).addEventListener('click',pickBar);$(s).addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pickBar(e)}})});
$('#lockBtn').addEventListener('click',async()=>{
 const pr=period();if(!pr.ym||!boss())return;const lk=locks[pr.ym]?.locked;
 if(!lk){const p=timed(all()).filter(e=>e.date.startsWith(pr.ym)&&status(e)!=='approved');
  if(!await ask(p.length?`V měsíci ${ymName(pr.ym)} je ještě ${p.length} neschválených záznamů. Přesto uzamknout?`:`Uzamknout ${ymName(pr.ym)}? Záznamy pak nikdo nezmění, dokud měsíc neodemknete.`,'Uzamknout'))return}
 const {data,error}=await sb.from('month_locks').upsert({ym:pr.ym,locked:!lk,locked_by:me.id,locked_at:new Date().toISOString()}).select().single();
 if(error)return toast('Změna se nepovedla: '+errText(error));
 locks[pr.ym]=data;toast(lk?'Měsíc odemčen':'Měsíc uzamčen');render();
});

let xlsxP=null;
const loadXlsx=()=>xlsxP||(xlsxP=new Promise((ok,no)=>{const t=document.createElement('script');t.src='vendor/xlsx.full.min.js';t.onload=()=>ok(window.XLSX);t.onerror=()=>{xlsxP=null;no()};document.head.appendChild(t)}));
async function exportRows(rows,base){
 if(!rows.length)return toast('Není co exportovat.');
 const ST={approved:'schváleno',pending:'čeká na schválení',returned:'vráceno k opravě'};
 const head=['Datum','Zaměstnanec','Číslo zakázky','Zakázka','Zákazník','RAYNET ID','Typ práce','Od','Do','Pauza (min)','Hodiny','Km','Poznámka','Stav','Počet fotek'];
 const data=rows.map(e=>{const j=jobs[e.job]||{};const [y,m,d]=e.date.split('-').map(Number);return [{t:'n',v:(Date.UTC(y,m-1,d)-Date.UTC(1899,11,30))/864e5,z:'d.m.yyyy'},personName(e.uid),j.code||'',j.name||'',j.client||'',j.ext||'',e.kind||'',e.from||'',e.to||'',e.brk||0,+e.hours||0,+e.km||0,e.note||'',ST[status(e)],pics(e).length]});
 try{
  const X=await loadXlsx();
  const ws=X.utils.aoa_to_sheet([head,...data,[],['Celkem','','','','','','','','','',sum(rows),rows.reduce((a,e)=>a+(+e.km||0),0)]]);
  ws['!cols']=[12,20,14,30,20,12,12,7,7,10,8,7,40,16,10].map(w=>({wch:w}));
  const wb=X.utils.book_new();X.utils.book_append_sheet(wb,ws,'Výkaz');
  const blob=new Blob([X.write(wb,{type:'array',bookType:'xlsx'})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  const name=base.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\w.-]+/g,'-')+'.xlsx';
  const file=new File([blob],name,{type:blob.type});
  if(navigator.canShare&&navigator.canShare({files:[file]})&&/Android|iPhone|iPad/i.test(navigator.userAgent)){try{await navigator.share({files:[file],title:name});return}catch(e){if(e.name==='AbortError')return}}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000);
 }catch(e){toast('Export se nepovedl.')}
}
$('#rExport').addEventListener('click',()=>{const pr=period(),j=$('#rJob').value,p=role==='monter'?me.id:$('#rPerson').value;exportRows(reportRows(),'vykaz-'+(pr.ym||(pr.from.startsWith('0000')?'vse':pr.from+'_'+pr.to))+(j&&jobs[j]?.code?'-'+jobs[j].code:'')+(p?'-'+personName(p):''))});

/* ---------- jobs ---------- */
async function saveJob(id,row){
 const {data,error}=await sb.from('jobs').update(row).eq('id',id).select().single();if(error)throw error;jobs[data.id]=data;
}
$('#jSearch').addEventListener('input',render);$('#jShowOff').addEventListener('change',render);
$('#jobs').addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b)return;const id=b.dataset.id,j=jobs[id];if(!j)return;
 if(b.dataset.a==='show'){$('#rPeriod').value='all';$('#rPerson').value='';$('#rStatus').value='';location.hash='prehled';renderPrehled();$('#rJob').value=id;render();window.scrollTo({top:0});return}
 if(b.dataset.a==='xls')exportRows(timed(all()).filter(e=>e.job===id).sort(byDate),'zakazka-'+(j.code||j.name));
 if(b.dataset.a==='toggle'){try{await saveJob(id,{active:j.active===false});render()}catch(err){toast('Změna se nepovedla: '+errText(err))}}
});
function renderZakazky(){
 const s=$('#jSearch').value.trim().toLowerCase(),off=$('#jShowOff').checked,ym=today().slice(0,7),hrs={};
 all().filter(e=>e.date.startsWith(ym)).forEach(e=>hrs[e.job]=(hrs[e.job]||0)+(+e.hours||0));
 const list=Object.entries(jobs).filter(([id,j])=>(off||j.active!==false)&&(!s||[j.code,j.name,j.client,j.addr,j.ext].join(' ').toLowerCase().includes(s))).sort((a,b)=>(b[1].created_at||'').localeCompare(a[1].created_at||'')||(a[1].code||'').localeCompare(b[1].code||''));
 const btn=(a,id,t)=>`<button class="btn ghost small" type="button" data-a="${a}" data-id="${esc(id)}">${t}</button>`;
 $('#jobs').innerHTML=list.length?list.map(([id,j])=>`<div class="job ${j.active===false?'off':''}"><div>${j.code?`<span class="code">${esc(j.code)}</span> · `:''}<b>${esc(j.name)}</b><small class="note" style="display:block">${esc([j.client,j.addr,j.ext?'RAYNET '+j.ext:''].filter(Boolean).join(' · '))}${j.active===false?' · uzavřená':''}</small></div><div class="calc">${fmtH(hrs[id]||0)} h<small class="note" style="display:block;font-weight:400">tento měsíc</small></div><div class="ops">${btn('show',id,'Zobrazit záznamy')}${btn('xls',id,'Export do Excelu')}${crm&&isRK(j)?'':btn('toggle',id,j.active===false?'Znovu otevřít':'Uzavřít')}</div></div>`).join(''):`<div class="empty">${Object.keys(jobs).length?'Nic nenalezeno.':'Zatím žádné zakázky. Založte první v CRM.'}</div>`;
}

/* ---------- people ---------- */
const M={email:$('#mEmail'),name:$('#mName'),role:$('#mRole')};
function resetMember(){editingMember=null;$('#mTitle').textContent='Přidat člověka';$('#mCancel').hidden=true;M.email.value=M.name.value='';M.role.value='monter';M.email.disabled=false}
$('#mCancel').onclick=resetMember;
$('#mForm').addEventListener('submit',async e=>{
 e.preventDefault();const row={email:M.email.value.trim().toLowerCase(),name:M.name.value.trim().slice(0,80),role:M.role.value};
 if(editingMember===me.id&&row.role!=='jednatel'&&!await ask('Opravdu si chcete vzít roli jednatele? Pak už nebudete moci spravovat lidi.','Změnit',true))return;
 const q=editingMember?sb.from('members').update({name:row.name,role:row.role}).eq('id',editingMember):sb.from('members').insert(row);
 const {data,error}=await q.select().single();
 if(error)return toast(/duplicate|unique/i.test(error.message)?'Tento e-mail už v seznamu je.':'Uložení se nepovedlo: '+errText(error));
 members[data.id]=data;toast(editingMember?'Uloženo':'Přidáno: '+data.name);resetMember();render();
});
$('#pList').addEventListener('click',async e=>{
 const b=e.target.closest('[data-m]');if(!b)return;const m=members[b.dataset.id];if(!m)return;
 if(b.dataset.m==='edit'){editingMember=m.id;$('#mTitle').textContent='Upravit člověka';$('#mCancel').hidden=false;M.email.value=m.email||'';M.email.disabled=true;M.name.value=m.name;M.role.value=m.role;$('#mForm').scrollIntoView({behavior:'smooth'})}
 if(b.dataset.m==='toggle'){if(m.id===me.id)return toast('Sami sebe deaktivovat nemůžete.');const {data,error}=await sb.from('members').update({active:!m.active}).eq('id',m.id).select().single();if(error)return toast(errText(error));members[m.id]=data;render()}
});
$('#demoDel').addEventListener('click',async()=>{
 const ps=Object.values(members).filter(m=>m.demo),js=Object.values(jobs).filter(j=>j.demo);
 if(!await ask(`Smazat ${ps.length} ukázkové lidi, jejich záznamy a ${js.length} ukázkových zakázek?`,'Smazat',true))return;
 try{
  for(const m of ps){const r=await sb.from('members').delete().eq('id',m.id);if(r.error)throw r.error}
  for(const j of js){const r1=await sb.from('entries').delete().eq('job_id',j.id);if(r1.error)throw r1.error;const r=await sb.from('jobs').delete().eq('id',j.id);if(r.error)throw r.error}
  toast('Ukázková data smazána');await loadAll();
 }catch(e){toast('Mazání se nepovedlo celé: '+errText(e))}
});
function renderLide(){
 const ym=today().slice(0,7);
 const ids=Object.keys(members).sort((a,b)=>personName(a).localeCompare(personName(b),'cs'));
 $('#mForm').hidden=!boss();if(crm){$('#roleVed').textContent='svůj tým';$('#roleZak').textContent='interní'}
 $('#pList').innerHTML=ids.map(u=>{const m=members[u],p=all().filter(e=>e.uid===u&&status(e)==='pending');
  return `<div class="person" style="${m.active?'':'opacity:.55'}"><div><b>${esc(personName(u))}</b>${u===me.id?' <span class="pill">vy</span>':''}${m.demo?' <span class="pill">ukázka</span>':''}${m.active?'':' <span class="pill">neaktivní</span>'}<small class="note" style="display:block">${esc(ROLES[m.role]||'')}${m.email?' · '+esc(m.email):''}</small>${p.length?`<small class="note" style="display:block">${p.length} neschválených záznamů</small>`:''}</div><div class="calc">${fmtH(sum(inMonth(u,ym)))} h<small class="note" style="display:block;font-weight:400">tento měsíc</small></div>${boss()&&!m.demo?`<div class="ops" style="grid-column:1/-1;display:flex;gap:8px"><button class="btn ghost small" type="button" data-m="edit" data-id="${esc(u)}">Upravit</button>${u!==me.id?`<button class="btn ghost small" type="button" data-m="toggle" data-id="${esc(u)}">${m.active?'Deaktivovat':'Aktivovat'}</button>`:''}</div>`:''}</div>`}).join('')||'<div class="empty">Zatím nikdo.</div>';
 $('#demoClean').hidden=!(boss()&&Object.values(members).some(m=>m.demo));
}

/* ---------- render & routing ---------- */
const KAL=()=>crm||(!loaded&&kalendar.pamet())?[['kalendar','Kalendář']]:[];
const VIEWS=()=>lead()?[['zapis','Zápis'],...KAL(),['schvaleni','Ke schválení'],['prehled','Přehledy'],['zakazky','Zakázky'],['lide','Lidé']]:[['zapis','Zápis'],...KAL(),['prehled','Moje hodiny']];
function renderNav(){
 const pend=lead()?pendingList().filter(e=>status(e)==='pending').length:0;
 $('#nav').innerHTML=VIEWS().map(([v,t])=>`<a href="#${v}" data-v="${v}"${v===view?' aria-current="page"':''}>${t}${v==='schvaleni'&&pend?`<span class="cnt">${pend}</span>`:''}</a>`).join('');
}
function renderHero(){
 const t=today(),mine=myRecent(),d=new Date(),k=(d.getDay()+6)%7,mon=dstr(new Date(d.getFullYear(),d.getMonth(),d.getDate()-k));
 const H={
  zapis:[me.name?'Dobrý den, '+me.name.split(' ')[0]:'Zápis odpracovaného času',new Date().toLocaleDateString('cs-CZ',{weekday:'long',day:'numeric',month:'long'})+' · '+ROLES[role]],
  schvaleni:['Schvalování záznamů','Zkontrolujte záznamy a schvalte je, nebo je vraťte k opravě s komentářem.'],
  prehled:[lead()?'Přehled hodin':'Moje hodiny','Výkaz s filtrem podle období, zakázky'+(lead()?', zaměstnance':'')+' a stavu schválení'],
  zakazky:['Zakázky','Na co se zapisuje čas. Uzavřené zakázky se v zápisu nenabízí.'],
  lide:['Lidé','Kdo aplikaci používá a jakou má roli'],
  kalendar:['Kalendář',{jednatel:'Výjezdy všech lidí',vedouci:'Výjezdy vašeho týmu'}[role]||'Vaše výjezdy'],
  servis:servis.hero()}[view];
 $('#title').textContent=H[0];$('#sub').textContent=loaded||view==='servis'?H[1]:'Načítám data…';
 $('#figs').innerHTML=view==='zapis'?[[sum(mine.filter(e=>e.date===t)),'dnes'],[sum(mine.filter(e=>e.date>=mon)),'tento týden'],[sum(inMonth(me.id,t.slice(0,7))),ymName(t.slice(0,7))]].map(([v,l])=>`<div class="fig"><b>${fmtH(v)} h</b><span>${esc(l)}</span></div>`).join(''):'';
}
function render(){
 if(!me)return;
 renderNav();renderHero();
 ({zapis:renderZapis,schvaleni:renderSchvaleni,prehled:renderPrehled,zakazky:renderZakazky,lide:renderLide,kalendar:kalendar.kresli,servis(){}})[view]();
}
function route(){
 const h=location.hash.slice(1),ok=VIEWS().map(v=>v[0]),s=h.match(/^servis\/([0-9a-f-]{36})(?:\/(podpis|hotovo))?$/);if(view==='servis'&&!s)servis.zavri();view=s?'servis':ok.includes(h)?h:'zapis';
 for(const v of ['zapis','kalendar','schvaleni','prehled','zakazky','lide','servis'])$('#v-'+v).hidden=v!==view;
 render();if(view==='kalendar')kalendar.nacti();if(s)servis.otevri(s[1],s[2]);
}
addEventListener('hashchange',()=>{if(me)route()});

/* ---------- login ---------- */
const show=id=>{for(const s of ['login','setpw','noaccess','app'])$('#'+s).hidden=s!==id};
const lStep=n=>{for(const i of [1,2,3])$('#lStep'+i).hidden=i!==n;$('#lErr').textContent='';$('#lPass').required=n===1};
function showLogin(){show('login');lStep(1);$('#lEmail').value=ls.get('email','');$('#lPass').value=''}
const wantPw=()=>new URLSearchParams(location.search).has('heslo');
$('#lForm').addEventListener('submit',async e=>{
 e.preventDefault();if(!$('#lStep2').hidden)return $('#lLink').click();if($('#lStep1').hidden)return;
 const em=$('#lEmail').value.trim().toLowerCase(),pw=$('#lPass').value;if(!em||!pw)return;
 $('#lSend').disabled=true;$('#lErr').textContent='';
 const {error}=await sb.auth.signInWithPassword({email:em,password:pw});
 $('#lSend').disabled=false;
 if(error){$('#lErr').textContent=/invalid/i.test(error.message)?'Nesprávný e-mail nebo heslo. Přihlašujete se poprvé? Klikněte níže na „První přihlášení nebo zapomenuté heslo“.':/rate|seconds/i.test(error.message)?'Příliš mnoho pokusů, zkuste to za chvíli znovu.':'Přihlášení se nepodařilo: '+error.message;return}
 ls.set('email',em);
});
$('#lForgot').addEventListener('click',e=>{e.preventDefault();lStep(2);$('#lEmail').focus()});
$('#lLink').addEventListener('click',async()=>{
 const em=$('#lEmail').value.trim().toLowerCase();if(!/^\S+@\S+\.\S+$/.test(em))return $('#lErr').textContent='Zadejte platný e-mail.';
 $('#lLink').disabled=true;$('#lErr').textContent='';
 const {error}=await sb.auth.signInWithOtp({email:em,options:{shouldCreateUser:true,emailRedirectTo:location.origin+location.pathname+'?heslo=1'}});
 $('#lLink').disabled=false;
 if(error){$('#lErr').textContent=/rate|seconds/i.test(error.message)?'Odkaz jsme posílali před chvílí. Zkuste to znovu za minutu.':'Odkaz se nepodařilo poslat: '+error.message;return}
 ls.set('email',em);lStep(3);$('#lSent').textContent=`Na ${em} jsme poslali e-mail s odkazem. Otevřete ho na tomto zařízení a nastavte si heslo. Pokud e-mail nevidíte, podívejte se i do spamu.`;
});
$('#lBack').addEventListener('click',()=>lStep(1));$('#lBack2').addEventListener('click',()=>lStep(1));
function askPassword(){return new Promise(done=>{
 show('setpw');$('#pWho').textContent=`Účet: ${email}. Heslo budete zadávat při každém dalším přihlášení.`;$('#pUser').value=email;$('#pPass').value=$('#pPass2').value='';$('#pErr').textContent='';$('#pPass').focus();
 $('#pForm').onsubmit=async e=>{e.preventDefault();
  const p1=$('#pPass').value,p2=$('#pPass2').value;
  if(p1.length<8)return $('#pErr').textContent='Heslo musí mít aspoň 8 znaků.';
  if(p1!==p2)return $('#pErr').textContent='Hesla se neshodují.';
  $('#pSave').disabled=true;const {error}=await sb.auth.updateUser({password:p1,data:{pw_set:true}});$('#pSave').disabled=false;
  if(error)return $('#pErr').textContent=/same|different/i.test(error.message)?'Nové heslo musí být jiné než to původní.':/weak|short|least/i.test(error.message)?'Heslo je příliš slabé, zvolte delší.':'Heslo se nepodařilo uložit: '+error.message;
  history.replaceState(null,'',location.pathname+location.hash);done()}})}
const logout=async()=>{await sb.auth.signOut();servis.konec();kalendar.konec();me=null;entries=new Map();showLogin()};
$('#logoutBtn').addEventListener('click',async()=>{if(await ask('Odhlásit se z aplikace?','Odhlásit'))logout()});
$('#naOut').addEventListener('click',logout);
$('#naRetry').addEventListener('click',()=>start());

// Bez signálu se obnova přihlášení i dotazy natahují na desítky vteřin, proto se na ně čeká jen chvíli
const nejvys=(p,ms,v)=>Promise.race([p,new Promise(r=>setTimeout(()=>r(v),ms))]);
async function start(){
 const {data:{session},pozde}=await nejvys(sb.auth.getSession(),navigator.onLine?8000:700,{data:{session:null},pozde:true});
 // Bez signálu se přihlášení neobnoví. Kdo se na tomto telefonu neodhlásil, smí dál vyplňovat, odesílat jde až po připojení.
 const nesit=e=>!navigator.onLine||/fetch|network/i.test(e?.message||''),zustal=Object.keys(localStorage).some(k=>/^sb-.+-auth-token$/.test(k)),znam=ls.get('me',null);
 if(!session&&!(zustal&&znam&&(pozde||!navigator.onLine))){showLogin();return}
 email=(session?session.user.email||'':znam.email).toLowerCase();
 const {data,error}=session?await nejvys(sb.from('members').select('*').eq('email',email).eq('active',true).maybeSingle(),znam?.email===email?8000:60000,{error:{message:'network'}}):{error:{message:'network'}};
 if(error&&nesit(error)&&znam?.email===email){me=znam}
 else if(error||!data){$('#naEmail').textContent=email;show('noaccess');return}
 else{me=data;ls.set('me',me)}
 if(session&&navigator.onLine&&(wantPw()||!session.user.user_metadata?.pw_set))await askPassword();
 role=me.role;$('#whoName').textContent=me.name||email;
 show('app');renderKinds();calc();await servis.zTelefonu();route();await loadAll();obnov();route();
}
let started=false;
sb.auth.onAuthStateChange((ev,session)=>{if(ev==='SIGNED_IN'&&(!me||started===false)){started=true;start()}if(ev==='SIGNED_OUT'){me=null;showLogin()}});
start().then(()=>{started=true});

/* ---------- refresh, offline, install ---------- */
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&me&&navigator.onLine)loadAll()});
setInterval(()=>{if(document.visibilityState==='visible'&&me&&navigator.onLine)loadAll()},120000);
const net=()=>{$('#offline').hidden=navigator.onLine};addEventListener('online',()=>{net();if(me)loadAll()});addEventListener('offline',net);net();
let installEvt=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvt=e;$('#installBtn').hidden=false});
$('#installBtn').addEventListener('click',async()=>{if(!installEvt)return;installEvt.prompt();await installEvt.userChoice;installEvt=null;$('#installBtn').hidden=true});
if('serviceWorker' in navigator){
 navigator.serviceWorker.register('sw.js').catch(()=>{});
 let reloaded=false;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(reloaded)return;reloaded=true;if(!servis.rozepsano()&&!editing&&!F.note.value&&!F.from.value&&!photos.length)location.reload()});
}
}
