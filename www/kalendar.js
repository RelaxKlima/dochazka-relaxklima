'use strict';
/* Kalendář výjezdů, jen pro čtení. Plánuje se v CRM, tam se nastavují i barvy lidí.
   Montážník vidí svoje výjezdy, vedoucí svůj tým, jednatel všechny. Rozhoduje o tom databáze (doch_kalendar). */
window.RKKalendar=({$,esc,rpc,errText,den,cas,DRUHY,today,umiZapsat,umiServis,ls,me})=>{
const VOLNO={dovolena:'Dovolená',skoleni:'Školení',nepritomnost:'Nepřítomnost'};
const pad=n=>String(n).padStart(2,'0'),d0=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d,12)},str=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const posun=(s,n)=>{const d=d0(s);d.setDate(d.getDate()+n);return str(d)},pondeli=s=>posun(s,-(d0(s).getDay()+6)%7);
const konec=x=>den(Date.parse(x.do)-1);
// Poprvé se otevře měsíc, potom platí poslední volba
let pohled=ls.get('kal-pohled','mesic')==='tyden'?'tyden':'mesic',ym=today().slice(0,7),vybrany=today(),kdo='',data=new Map(),chyba='',tah=0;
const rozsah=()=>{const od=pondeli(ym+'-01');let n=28;while(posun(od,n).startsWith(ym))n+=7;return[od,n]};
// Čitelné písmo na barvě člověka
const pismo=b=>{const [r,g,m]=[1,3,5].map(i=>{const x=parseInt(b.slice(i,i+2),16)/255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4}),l=.2126*r+.7152*g+.0722*m;return 1.05/(l+.05)>=(l+.05)/.0573?'#fff':'#0c1b30'};
const barva=b=>/^#[0-9a-f]{6}$/.test(b||'')?b:'#5f6f82';
const clovek=id=>data.get(ym)?.lide.find(l=>l.id===id);
const jmenovka=(l,cele=true)=>{const b=barva(l?.barva);return `<span class="kjm" style="background:${b};color:${pismo(b)}">${esc(cele?l?.jmeno:l?.jmeno.trim().split(/\s+/).at(-1))}</span>`};
const pruhy=ids=>{const b=ids.map(i=>barva(clovek(i)?.barva));return `--c:${b[0]};--n:${Math.min(b.length,4)};--p:linear-gradient(90deg,${b.slice(0,4).flatMap((c,i,a)=>[`${c} ${i*100/a.length}%`,`${c} ${(i+1)*100/a.length}%`]).join(',')})`};

// Bez internetu se ukáže plán naposledy uložený v telefonu: tento a příští měsíc, jen pro stejného člověka, odhlášením se smaže.
const dalsi=m=>{const d=d0(m+'-01');d.setMonth(d.getMonth()+1);return str(d).slice(0,7)},drzet=()=>{const m=today().slice(0,7);return[m,dalsi(m)]};
let kdy='',ulozeno=0;
const pamet=()=>{const p=ls.get('kal',null);return p&&p.kdo===me()?.id&&p.mesice?p:null};
const uloz=(m,d)=>{if(!drzet().includes(m)||!me())return;const p=pamet();ls.set('kal',{kdo:me().id,kdy:new Date().toISOString(),mesice:{...Object.fromEntries(Object.entries(p?.mesice||{}).filter(([k])=>drzet().includes(k))),[m]:d}})};
const zPameti=()=>{const p=pamet();if(!p)return false;for(const [m,d] of Object.entries(p.mesice))if(!data.has(m))data.set(m,d);kdy=p.kdy;return true};
const stahni=async m=>{const od=pondeli(m+'-01');let n=28;while(posun(od,n).startsWith(m))n+=7;return rpc('doch_kalendar',{p_od:od,p_do:posun(od,n-1)})};
/* Připraví plán do telefonu, i když kalendář nikdo neotevřel. Nejvýš jednou za půl hodiny, chyba nevadí. */
async function priprav(){if(Date.now()-ulozeno<18e5)return;ulozeno=Date.now();try{for(const m of drzet())uloz(m,await stahni(m))}catch(e){ulozeno=0}}
async function nacti(){
 const m=ym,t=++tah,bez=()=>{zPameti();return data.has(m)&&kdy?`Bez připojení k internetu. Plán je z ${new Date(kdy).toLocaleString('cs-CZ',{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'})}, mezitím se mohl změnit.`:'Tento měsíc není v telefonu uložený, připojte se k internetu.'};
 if(!navigator.onLine)chyba=bez();
 else try{const d=await stahni(m);if(!data.has(m)&&data.size>12)data.clear();data.set(m,d);uloz(m,d);if(t===tah)chyba=''}
 catch(e){if(t===tah)chyba=/fetch|network/i.test(e?.message||'')?bez():errText(e)}
 if(t===tah)kresli();
}
const vDen=(d,x)=>({vj:d.vyjezdy.filter(v=>(!kdo||v.lide.includes(kdo))&&den(v.od)<=x&&konec(v)>=x),vo:d.volno.filter(v=>(!kdo||v.kdo===kdo)&&den(v.od)<=x&&konec(v)>=x)});
const kratce=s=>d0(s).toLocaleDateString('cs-CZ',{day:'numeric',month:'numeric'});
const volnoHtml=v=>`<p class="kvolno" style="border-color:${barva(clovek(v.kdo)?.barva)}">${jmenovka(clovek(v.kdo))} ${esc(VOLNO[v.druh]||'Nepřítomnost')}</p>`;
const cely=v=>den(v.od)===konec(v)?`${cas(v.od)} až ${cas(v.do)}`:`${kratce(den(v.od))} ${cas(v.od)} až ${kratce(den(v.do))} ${cas(v.do)}`;
const lidi=v=>`<div class="klide">${v.lide.map(i=>jmenovka(clovek(i))).join('')}</div>`;
const karta=v=>`<article class="kkarta" style="${pruhy(v.lide)}"><b>${cely(v)}</b> · ${esc(DRUHY[v.druh]||'')}<h3>${esc(v.nazev)}</h3><small>${esc([v.kod,v.zakaznik].filter(Boolean).join(' · '))}</small>
  ${lidi(v)}${v.adresa?`<a class="kadr" href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(v.adresa)}" target="_blank" rel="noopener noreferrer">${esc(v.adresa)}</a>`:''}
  ${[v.pokyn,v.pokyn_vyjezdu].filter(Boolean).map(p=>`<p class="pokyn">${esc(p)}</p>`).join('')}
  ${umiZapsat(v.id)||umiServis(v)?`<div class="actions">${umiZapsat(v.id)?`<button class="btn small" type="button" data-zapsat="${esc(v.id)}">Zapsat práci</button>`:''}${umiServis(v)?`<button class="btn ghost small" type="button" data-servis="${esc(v.job)}">Servisní list</button>`:''}</div>`:''}</article>`;
function detail(d){
 const {vj,vo}=vDen(d,vybrany);
 return `<h2>${esc(d0(vybrany).toLocaleDateString('cs-CZ',{weekday:'long',day:'numeric',month:'long'}))}${vybrany===today()?' <span class="pill ok">dnes</span>':''}</h2>`+vo.map(volnoHtml).join('')+vj.map(karta).join('')+
 (vj.length||vo.length?'':'<p class="note">Na tento den není nic naplánováno.</p>');
}
/* Týden: den po dni. Výjezd přes víc dní má podrobnosti první den a dnes, jinak jen zkráceně. */
function tyden(d){
 const po=pondeli(vybrany),t=today();
 return `<div class="ktyd">${Array.from({length:7},(_,i)=>{const x=posun(po,i),{vj,vo}=vDen(d,x),cely=v=>den(v.od)===x||!i||x===t;
  return `<section class="${x===t?'dnes':''}${i>4?' vikend':''}" aria-label="${esc(d0(x).toLocaleDateString('cs-CZ',{weekday:'long',day:'numeric',month:'long'}))}"><h3><span>${['po','út','st','čt','pá','so','ne'][i]}</span><b>${+x.slice(8)}</b></h3><div>${vo.map(volnoHtml).join('')}${vj.map(v=>cely(v)?karta(v):`<article class="kkarta mala" style="${pruhy(v.lide)}"><b>${esc(v.nazev)}</b> <small>pokračuje do ${kratce(konec(v))}</small>${lidi(v)}</article>`).join('')}${vj.length||vo.length?'':'<p class="note">Nic naplánováno</p>'}</div></section>`}).join('')}</div>`;
}
function kresli(){
 const box=$('#v-kalendar'),d=data.get(ym)||{lide:[],vyjezdy:[],volno:[]},[od,n]=rozsah(),t=today(),filtr=d.lide.filter(l=>l.filtr);
 if(kdo&&data.has(ym)&&!filtr.some(l=>l.id===kdo))kdo='';
 const polozky=[...d.volno.filter(v=>!kdo||v.kdo===kdo).map(v=>({v,volno:1,lide:[v.kdo],od:den(v.od),do:konec(v)})),...d.vyjezdy.filter(v=>!kdo||v.lide.includes(kdo)).map(v=>({v,lide:v.lide,od:den(v.od),do:konec(v)}))].sort((a,b)=>a.od.localeCompare(b.od)||b.do.localeCompare(a.do));
 const jednotka=pohled==='tyden'?'týden':'měsíc';let mrizka='';
 if(pohled==='mesic')for(let w=0;w<n;w+=7){
  const po=posun(od,w),ne=posun(po,6),rady=[],navic=Array(7).fill(0),pocet=Array(7).fill(0);let pasy='';
  for(const p of polozky){if(p.do<po||p.od>ne)continue;
   const a=p.od<po?0:(d0(p.od).getDay()+6)%7,b=p.do>ne?6:(d0(p.do).getDay()+6)%7;for(let i=a;i<=b;i++)if(!p.volno)pocet[i]++;
   let r=rady.findIndex(x=>x<a);if(r<0)r=rady.length;
   if(r>2){for(let i=a;i<=b;i++)navic[i]++;continue}rady[r]=b;
   pasy+=`<span class="kpas${p.volno?' volno':''}${p.od<po?' zleva':''}${p.do>ne?' doprava':''}" style="grid-column:${a+1}/${b+2};grid-row:${r+2};${pruhy(p.lide)}"><i></i><em>${p.volno?esc(VOLNO[p.v.druh]||''):`<b>${cas(p.v.od)}</b> ${esc(p.v.nazev)}`}</em></span>`}
  mrizka+=`<div class="ktyden">${Array.from({length:7},(_,i)=>{const x=posun(po,i);return `<button type="button" class="kden${x.startsWith(ym)?'':' jiny'}${i>4?' vikend':''}" style="grid-column:${i+1}" data-den="${x}" aria-pressed="${x===vybrany}"${x===t?' aria-current="date"':''} aria-label="${esc(d0(x).toLocaleDateString('cs-CZ',{weekday:'long',day:'numeric',month:'long'}))}, výjezdů: ${pocet[i]}"><b>${+x.slice(8)}</b>${navic[i]?`<small>+${navic[i]}</small>`:''}</button>`}).join('')}${pasy}</div>`}
 const fokus=document.activeElement?.dataset?.den;
 box.innerHTML=`<div class="kal ${pohled}"><div class="card lift"><div class="seg" role="group" aria-label="Zobrazení">${[['tyden','Týden'],['mesic','Měsíc']].map(([k,n])=>`<button type="button" data-pohled="${k}" aria-pressed="${k===pohled}">${n}</button>`).join('')}</div><div class="kovl"><button class="btn ghost" type="button" data-krok="-1" aria-label="Předchozí ${jednotka}">←</button><h2 aria-live="polite">${pohled==='tyden'?`${kratce(pondeli(vybrany))} až ${kratce(posun(pondeli(vybrany),6))}`:esc(d0(ym+'-01').toLocaleDateString('cs-CZ',{month:'long',year:'numeric'}))}</h2><button class="btn ghost" type="button" data-krok="1" aria-label="Další ${jednotka}">→</button><button class="btn ghost" type="button" data-dnes>Dnes</button></div>
  ${filtr.length>1?`<div class="kleg" role="group" aria-label="Lidé">${filtr.map(l=>`<button type="button" data-kdo="${esc(l.id)}" aria-pressed="${l.id===kdo}"${kdo&&l.id!==kdo?' class="ztlum"':''}>${jmenovka(l)}</button>`).join('')}</div>`:''}
  ${chyba?`<p class="note retmsg" role="alert">${esc(chyba)}</p>`:!data.has(ym)&&navigator.onLine?'<p class="note" role="status">Načítám…</p>':''}
  ${pohled==='tyden'?(data.has(ym)?tyden(d):'')+'</div></div>':`<div class="khl" aria-hidden="true">${['po','út','st','čt','pá','so','ne'].map(x=>`<span>${x}</span>`).join('')}</div><div class="kmes">${mrizka}</div></div>
  <div class="card kdetail" aria-live="polite">${data.has(ym)?detail(d):''}</div></div>`}`;
 if(fokus)box.querySelector(`[data-den="${fokus}"]`)?.focus({preventScroll:true});
}
const skoc=x=>{vybrany=x;ym=x.slice(0,7);kresli();nacti()};
const krok=n=>{const t=today();if(pohled==='tyden'){const po=posun(pondeli(vybrany),7*n);return skoc(pondeli(t)===po?t:po)}const d=d0(ym+'-01');d.setMonth(d.getMonth()+n);const m=str(d).slice(0,7);skoc(t.startsWith(m)?t:m+'-01')};
$('#v-kalendar').addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.krok){krok(+b.dataset.krok);$('#v-kalendar').querySelector(`[data-krok="${b.dataset.krok}"]`).focus()}
 else if('dnes' in b.dataset)skoc(today());
 else if(b.dataset.pohled){pohled=b.dataset.pohled;ls.set('kal-pohled',pohled);kresli();$('#v-kalendar').querySelector(`[data-pohled=${pohled}]`).focus()}
 else if(b.dataset.kdo){kdo=kdo===b.dataset.kdo?'':b.dataset.kdo;kresli()}
 else if(b.dataset.den){vybrany=b.dataset.den;if(!vybrany.startsWith(ym)){ym=vybrany.slice(0,7);nacti()}kresli();if(innerWidth<900)$('.kdetail').scrollIntoView({block:'nearest',behavior:'smooth'})}
});
addEventListener('online',()=>{if(me()&&!$('#v-kalendar').hidden)nacti()});
return{kresli,nacti,priprav,pamet,konec(){data.clear();ls.set('kal',null);kdy='';ulozeno=0;kdo='';chyba='';tah++;$('#v-kalendar').innerHTML=''}};
};
