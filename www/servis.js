'use strict';
/* Servisní list: technik ho vyplní u zákazníka, zákazník se podepíše prstem. Rozepsané i podepsané listy leží v telefonu
   (IndexedDB) a odešlou se, jakmile je připojení. Ceny sem nepatří. */
window.RKServis=api=>{
const {sb,$,esc,toast,ask,ls,uuid,rpc,shrink,errText,today,czD,fmtH}=api,{TYPY,hodin}=RKPdf;
const box=$('#v-servis'),karta=$('#sListy');
let P=null,L=[],r=null,krok='',chyba='',bezi=false,znovu=false,ulozTimer=0;
const me=()=>api.me();

/* ---------- úložiště v telefonu ---------- */
let dbP=null;
const db=()=>dbP||(dbP=new Promise((ok,no)=>{const q=indexedDB.open('rk-servis',1);q.onupgradeneeded=()=>q.result.createObjectStore('listy',{keyPath:'id'});q.onsuccess=()=>ok(q.result);q.onerror=()=>{dbP=null;no(q.error)}}));
const op=async(m,f)=>{const d=await db();return new Promise((ok,no)=>{const t=d.transaction('listy',m),q=f(t.objectStore('listy'));t.oncomplete=()=>ok(q.result);t.onerror=t.onabort=()=>no(t.error)})};
const ulozTel=x=>op('readwrite',s=>s.put(x)),smazTel=id=>op('readwrite',s=>s.delete(id));
const nactiTel=async()=>{const m=me()?.id;L=(await op('readonly',s=>s.getAll())).filter(x=>x.uid===m).sort((a,b)=>b.zmena-a.zmena)};
const klic=()=>'servis-'+me().id,podpisKlic=()=>'podpis-'+me().id;
async function uloz(){clearTimeout(ulozTimer);if(!r)return;r.zmena=Date.now();try{await ulozTel(r);const i=L.findIndex(x=>x.id===r.id);if(i<0)L.unshift(r);else L[i]=r}catch(e){toast('Telefon nemá místo, list se nedá uložit.');throw e}}
const pozdeji=()=>{clearTimeout(ulozTimer);ulozTimer=setTimeout(()=>uloz().catch(()=>{}),300)};
addEventListener('pagehide',()=>{if(r?.stav==='rozepsany')uloz().catch(()=>{})});

/* ---------- podklady ze serveru, offline poslední uložené ---------- */
async function zTelefonu(){
 if(!me())return;P=P||ls.get(klic(),null);try{await nactiTel()}catch(e){L=[]}vykresliKartu();
}
async function nacti(){
 try{P=await rpc('doch_listy');ls.set(klic(),P)}
 catch(e){if(e.code==='PGRST202'){P=null;return}P=P||ls.get(klic(),null)}
 try{await nactiTel()}catch(e){L=[]}
 for(const x of [...L])if(x.stav==='hotovo'&&Date.now()-x.zmena>60*864e5)await smazTel(x.id).catch(()=>{});
 if(P?.zakazky.length)RKPdf.priprav().catch(()=>{}); // písmo pro PDF ať je v telefonu dřív, než zmizí signál
 vykresliKartu();api.vyjezdy();if(r&&krok==='hotovo')kresli();odesli();
}
const zak=j=>P?.zakazky.find(z=>z.job===j);
const nahore=t=>[...(P?.zakazky||[])].sort((a,b)=>api.dnes().includes(b.job)-api.dnes().includes(a.job)||a.kod.localeCompare(b.kod));

/* ---------- přehled listů v zápisu ---------- */
const STAV={uzavreno:['čeká na kontrolu',''],potvrzeno:['potvrzeno','ok'],zneplatneno:['zneplatněno','ret']};
function vykresliKartu(){
 karta.hidden=!P||!P.zakazky.length&&!P.listy.length&&!L.length;if(karta.hidden)return;
 const vyb=$('#sJob')?.value||'',mist=L.filter(x=>x.stav!=='hotovo'),idv=new Set(mist.map(x=>x.id)),srv=P.listy.filter(x=>!idv.has(x.id)).slice(0,8);
 const rad=(id,n,p,pill,c,ops,vic='')=>`<div class="ent"><div><b>${esc(n)}</b><span class="pill ${c}">${esc(pill)}</span><small>${esc(p)}</small>${vic?`<small class="retmsg">${esc(vic)}</small>`:''}</div><div class="ops">${ops}</div></div>`;
 karta.innerHTML=`<h2>Servisní listy</h2>`+
  mist.map(x=>x.stav==='rozepsany'?rad(x.id,x.kod+' · '+x.nazev,'od '+czD(x.zalozeno),'rozepsaný','note',`<button type="button" data-list="${x.id}">Pokračovat</button><button type="button" class="del" data-zahodit="${x.id}">Smazat</button>`)
   :rad(x.id,x.kod+(x.cislo?'-'+x.cislo:'')+' · '+x.nazev,czD(x.datum),x.stav==='uzavreny'?'čeká na odeslání':'dokončuje se','note',`<button type="button" data-hotovo="${x.id}">Otevřít</button>`,x.chyba)).join('')+
  srv.map(x=>rad(x.id,x.kod+'-'+x.cislo+' · '+x.nazev,[czD(x.datum),x.podpis?'':'bez podpisu zákazníka',{hotovo:'PDF ve složce zakázky',odeslano:'PDF se ukládá'}[x.pdf]||'PDF zatím není ve složce'].filter(Boolean).join(' · '),...STAV[x.stav],`<button type="button" data-hotovo="${x.id}">Otevřít</button>`,x.stav==='zneplatneno'?'Důvod: '+x.duvod:'')).join('')+
  (P.zakazky.length?`<label for="sJob">Nový servisní list k zakázce</label><select id="sJob"><option value="">Vyberte zakázku…</option>${nahore().map(z=>`<option value="${z.job}">${esc(z.kod+' · '+z.nazev)}</option>`).join('')}</select><div class="actions"><button class="btn" type="button" id="sNovy">Vyplnit servisní list</button></div>`:'<p class="note">Teď nemáte žádnou zakázku, ke které by šel vyplnit nový list.</p>');
 if(vyb&&$('#sJob'))$('#sJob').value=vyb;
}
karta.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.id==='sNovy'){if(!$('#sJob').value)return toast('Vyberte zakázku.');return novy($('#sJob').value)}
 if(b.dataset.list)location.hash='servis/'+b.dataset.list;
 if(b.dataset.hotovo)location.hash='servis/'+b.dataset.hotovo+'/hotovo';
 if(b.dataset.zahodit&&await ask('Smazat rozepsaný servisní list? Tohle nejde vrátit.','Smazat',true)){await smazTel(b.dataset.zahodit);L=L.filter(x=>x.id!==b.dataset.zahodit);vykresliKartu()}
});
async function novy(job){
 const st=L.find(x=>x.job===job&&x.stav==='rozepsany');if(st){location.hash='servis/'+st.id;return}
 const z=zak(job);if(!z)return toast('K této zakázce teď servisní list vyplnit nejde.');
 const moje=api.zaznamy().filter(x=>x.job===job&&x.date===today()&&x.from),d=today();
 r={id:uuid(),uid:me().id,job,kod:z.kod,nazev:z.nazev,stav:'rozepsany',zalozeno:d,datum:d,foto:[],fotoId:uuid(),jmeno:z.kontakt||'',podpis:'',bez_podpisu:null,
  data:{zakaznik:{nazev:z.zakaznik,ico:z.ico||'',adresa:z.adresa||'',kontakt:z.kontakt||'',telefon:z.telefon||''},
   casy:(moje.length?moje:[{from:'',to:'',brk:0,km:0}]).map(x=>({den:d,od:x.from,do:x.to,pauza:x.brk||0,km:x.km||'',kdo:me().name})),
   typ:[],zarizeni:z.zarizeni.length===1?[bezPlynu(z.zarizeni[0])]:[],zarizeni_text:'',popis:'',zavady:'',material:[],chladivo:[],tesnost:null,unik:[],unik_popis:'',mesice:null,dalsi:null}};
 navigator.storage?.persist?.().catch(()=>{});
 await uloz();location.hash='servis/'+r.id;
}
const bezPlynu=z=>({id:z.id,nazev:z.nazev,cislo:z.cislo||''});

/* ---------- obrazovky ---------- */
async function otevri(id,k){
 if(r&&r.id!==id&&r.stav==='rozepsany')await uloz().catch(()=>{});
 krok=k||'';chyba='';P=P||ls.get(klic(),null);
 if(r?.id!==id){r=null;try{r=await op('readonly',s=>s.get(id))||null}catch(e){}if(r&&r.uid!==me()?.id)r=null}
 if(!r&&krok==='hotovo'){
  box.innerHTML='<div class="card lift"><p class="note">Načítám…</p></div>';
  try{const x=await rpc('doch_list',{p_id:id});r={...x,uid:me().id,nazev:P?.listy.find(y=>y.id===id)?.nazev||x.data.zakaznik?.nazev||'',stav:'hotovo',technik:x.data.technik,zmena:Date.now(),foto:[]}}
  catch(e){toast(errText(e))}
 }
 if(!r){location.hash='zapis';return}
 if(r.stav!=='rozepsany')krok='hotovo';else if(krok==='hotovo')krok='';
 RKPdf.priprav().catch(()=>{});kresli();api.hero();window.scrollTo({top:0});
}
const hero=()=>[{podpis:'Servisní list k podpisu',hotovo:'Servisní list je uzavřený'}[krok]||'Servisní list',krok==='podpis'?'Zkontrolujte prosím údaje a podepište':r?r.kod+' '+r.nazev:''];
const kresli=()=>{if(!r)return;box.innerHTML=`<div class="card lift slist">${krok==='podpis'?htmlPodpis():krok==='hotovo'?htmlHotovo():htmlVypln()}</div>`;if(krok==='hotovo')stavPdf()};
const chipy=(a,on,p)=>`<div class="chips">${a.map(([v,t])=>`<button type="button" class="chip" aria-pressed="${on(v)}" data-${p}="${v}">${esc(t)}</button>`).join('')}</div>`;
const pole=(p,t,v,a='')=>`<label>${t}<input data-p="${p}" value="${esc(v)}" ${a}></label>`;
const volba=(p,t,v,o)=>`<label>${t}<select data-p="${p}">${o.map(([k,n])=>`<option value="${esc(k)}"${String(k)===String(v??'')?' selected':''}>${esc(n)}</option>`).join('')}</select></label>`;
const pad=(d,n,k)=>`<div class="pad" data-pad="${k}"><svg viewBox="0 0 358 190" role="img" aria-label="${n}"><path class="linka" d="M24 150L334 150"/><path class="tah" d="${esc(d)}"/></svg></div>`;
const PAUZY=[0,15,30,45,60,75,90,105,120].map(m=>[m,m?m+' min':'bez pauzy']);
const TES=[['tesne','Těsné'],['unik','Únik'],['nemereno','Neměřeno']];

function htmlVypln(){
 const d=r.data,z=zak(r.job),zar=z?.zarizeni||d.zarizeni,plyny=[['','Vyberte'],...(P?.plyny||[]).map(x=>[x,x])],mam=new Set(d.zarizeni.map(x=>x.id)),tp=ls.get(podpisKlic(),''),lide=[...new Set([me().name,...(z?.lide||[])])];
 return `<datalist id="sLide">${lide.map(x=>`<option value="${esc(x)}">`).join('')}</datalist>
 <section><h2>1. Čas a cesta</h2><p class="note">Zákazník uvidí hodiny a kilometry, žádné ceny.</p>
 ${d.casy.map((c,i)=>`<div class="scas"><div class="shl"><b>${i+1}. řádek</b><span class="calc" data-hod="${i}">${fmtH(hodin(c))} h</span></div><div class="row"><label>Datum<input type="date" data-p="casy.${i}.den" value="${c.den}" max="${today()}"></label><label>Jméno technika<input data-p="casy.${i}.kdo" value="${esc(c.kdo)}" list="sLide" maxlength="80"></label></div>
  <div class="row"><label>Od<input type="time" step="300" data-p="casy.${i}.od" value="${c.od}"></label><label>Do<input type="time" step="300" data-p="casy.${i}.do" value="${c.do}"></label></div>
  <div class="row">${volba(`casy.${i}.pauza`,'Pauza',c.pauza,PAUZY)}${pole(`casy.${i}.km`,'Ujeté km',c.km,'type="number" min="0" step="1" inputmode="numeric"')}</div>${d.casy.length>1?`<button type="button" class="lnk del" data-ub="casy.${i}">Odebrat řádek</button>`:''}</div>`).join('')}
 <button type="button" class="btn ghost small" data-cas>Přidat den nebo technika</button></section>
 <section><h2>2. Typ zařízení</h2>${chipy(Object.entries(TYPY),v=>d.typ.includes(v),'typ')}</section>
 <section><h2>3. Kterých zařízení se servis týkal</h2>${zar.length?zar.map(x=>`<label class="volba"><input type="checkbox" data-zar="${x.id}"${mam.has(x.id)?' checked':''}><span><b>${esc(x.nazev)}</b><small>${esc([x.cislo&&'výrobní číslo '+x.cislo,x.plyn].filter(Boolean).join(', '))}</small></span></label>`).join(''):'<p class="note">U zakázky zatím není v CRM zapsané žádné zařízení. Napište ho slovy.</p>'}
 ${pole('zarizeni_text',zar.length?'Jiné zařízení, které v seznamu chybí':'Zařízení, typ a výrobní číslo',d.zarizeni_text,'maxlength="300"')}</section>
 <section><h2>4. Popis provedených prací</h2><label>Co se dělalo<textarea data-p="popis" rows="5" maxlength="4000">${esc(d.popis)}</textarea></label><label>Závady a doporučení<textarea data-p="zavady" rows="2" maxlength="2000">${esc(d.zavady)}</textarea></label>
 <div class="thumbs">${r.foto.map((f,i)=>`<span class="ph"><img src="${obr(f)}" alt="Fotka ${i+1}"><button type="button" class="x" data-ubfoto="${i}" aria-label="Odebrat fotku ${i+1}">×</button></span>`).join('')}</div>
 <label class="btn ghost small upl"><input type="file" accept="image/*" multiple hidden data-foto>+ Přidat fotky</label><p class="note">Fotky se uloží k zakázce, na servisním listu nejsou.</p></section>
 <section><h2>5. Dodaný materiál</h2>${d.material.map((m,i)=>`<div class="smat">${pole(`material.${i}.nazev`,'Materiál',m.nazev,'maxlength="200"')}${pole(`material.${i}.mnozstvi`,'Množství',m.mnozstvi,'maxlength="40" placeholder="1 ks"')}<button type="button" class="lnk del" data-ub="material.${i}" aria-label="Odebrat materiál ${i+1}">Odebrat</button></div>`).join('')}<button type="button" class="btn ghost small" data-mat>Přidat materiál</button></section>
 <section><h2>6. Chladivo a těsnost</h2>${d.chladivo.map((c,i)=>`<div class="scas">${d.zarizeni.length?volba(`chladivo.${i}.zarizeni`,'Do kterého zařízení',c.zarizeni,[['','Jiné zařízení'],...d.zarizeni.map(x=>[x.id,x.nazev])]):''}<div class="row">${volba(`chladivo.${i}.plyn`,'Chladivo',c.plyn,plyny)}${pole(`chladivo.${i}.g`,'Doplněno v gramech',c.g,'type="number" min="1" step="1" inputmode="numeric"')}</div><button type="button" class="lnk del" data-ub="chladivo.${i}">Odebrat chladivo</button></div>`).join('')}<button type="button" class="btn ghost small" data-plyn>${d.chladivo.length?'Přidat další chladivo':'Doplňovalo se chladivo'}</button>
 <p class="popisek">Kontrola těsnosti</p>${chipy(TES,v=>d.tesnost===v,'tes')}${d.tesnost==='unik'?(d.zarizeni.length>1?`<p class="popisek">Které zařízení uniká</p>`+d.zarizeni.map(x=>`<label class="volba"><input type="checkbox" data-unik="${x.id}"${d.unik.includes(x.id)?' checked':''}><span>${esc(x.nazev)}</span></label>`).join(''):'')+pole('unik_popis','Kde uniká a jak se opravilo',d.unik_popis,'maxlength="500"'):''}</section>
 <section><h2>7. Příští servis</h2>${chipy([[6,'6 měsíců'],[12,'12 měsíců'],[24,'24 měsíců']],v=>d.mesice===v,'mes')}<p>${d.dalsi?`Doporučený termín <b>${czD(d.dalsi)}</b>`:'<span class="note">Bez doporučeného termínu.</span>'}</p></section>
 <section><h2>8. Váš podpis</h2>${tp?`<div class="mujpodpis"><svg viewBox="0 0 358 190" role="img" aria-label="Váš uložený podpis"><path class="tah" d="${esc(tp)}"/></svg></div><button type="button" class="lnk" data-novypodpis>Podepsat znovu</button>`:`<p class="note">Podepište se prstem do rámečku. Podpis zůstane uložený v tomto telefonu i pro další listy.</p>${pad('','Pole pro váš podpis','technik')}`}</section>
 <p class="retmsg" id="sChyba" role="alert">${esc(chyba)}</p><div class="actions sloupec"><button type="button" class="btn" data-kpodpisu>Ukázat zákazníkovi k podpisu</button><button type="button" class="btn ghost" data-domu>Uložit rozepsané</button></div>`;
}
const nahledy=new WeakMap(),obr=f=>{if(!nahledy.has(f))nahledy.set(f,URL.createObjectURL(f.blob));return nahledy.get(f)};
const dny=c=>[...new Set(c.map(x=>x.den))];
function souhrn(){
 const d=r.data,u=(a,b)=>b?`<div class="udaj"><small>${a}</small><div>${esc(b)}</div></div>`:'',naz=i=>d.zarizeni.find(x=>x.id===i)?.nazev;
 return u('Datum, čas a cesta',d.casy.map(c=>`${czD(c.den)}, ${c.kdo}, ${c.od} až ${c.do}, ${fmtH(hodin(c))} h${+c.km?`, cesta ${c.km} km`:''}`).join('\n'))+u('Typ zařízení',d.typ.map(t=>TYPY[t]).join(', '))+u('Zařízení',[...d.zarizeni.map(x=>x.nazev+(x.cislo?', '+x.cislo:'')),d.zarizeni_text].filter(Boolean).join('\n'))+
  u('Popis provedených prací',d.popis)+u('Závady a doporučení',d.zavady)+u('Dodaný materiál',d.material.map(m=>[m.nazev,m.mnozstvi].filter(Boolean).join(', ')).join('\n'))+
  u('Chladivo a těsnost',[...d.chladivo.map(c=>`Doplněno ${c.plyn}, ${c.g} g${naz(c.zarizeni)?', '+naz(c.zarizeni):''}`),{tesne:'Zařízení je těsné.',nemereno:'Těsnost se neměřila.',unik:`Nalezen únik${d.unik.length?': '+d.unik.map(naz).join(', '):''}. ${d.unik_popis}`}[d.tesnost]].filter(Boolean).join('\n'))+u('Doporučený příští servis',d.dalsi&&czD(d.dalsi));
}
const pripraveno=()=>r.bez_podpisu||(delkaTahu(r.podpis)>40&&r.jmeno.trim().length>1);
function htmlPodpis(){
 const z=r.data.zakaznik;
 return `<section><h2>${esc(z.nazev)}</h2><p class="note">${esc([z.adresa,'zakázka '+r.kod].filter(Boolean).join(', '))}</p>${souhrn()}</section>
 <section><h2>Podpis zákazníka</h2>${r.bez_podpisu?volba('@bez_podpisu','Proč není podpis',r.bez_podpisu,[['neni','Zákazník není na místě'],['odmitl','Zákazník odmítl podepsat']])
  :`<label>Jméno a příjmení<input data-p="@jmeno" value="${esc(r.jmeno)}" maxlength="120" autocomplete="off"></label><div class="shl"><span class="popisek">Podepište se prstem do rámečku</span><button type="button" class="lnk" data-smazpodpis>Smazat podpis</button></div>${pad(r.podpis,'Pole pro podpis zákazníka','zakaznik')}`}
 <label class="volba"><input type="checkbox" data-bez${r.bez_podpisu?' checked':''}><span>Dokončit bez podpisu zákazníka</span></label></section>
 <p class="retmsg" id="sChyba" role="alert">${esc(chyba)}</p><div class="actions sloupec"><button type="button" class="btn" data-uzavrit${pripraveno()?'':' disabled'}>Uzavřít servisní list</button><button type="button" class="btn ghost" data-zpet>Zpět k úpravám</button></div>`;
}
function htmlHotovo(){
 const s=P?.listy.find(x=>x.id===r.id),kdy=new Date(r.uzavreno).toLocaleString('cs-CZ',{day:'numeric',month:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'}),odeslan=r.stav!=='uzavreny',pdf=s?.pdf==='hotovo'||r.pdf==='hotovo';
 const b=(ok,t,p)=>`<li class="${ok?'ok':''}"><b>${t}</b><small>${esc(p)}</small></li>`;
 const mam=api.zaznamy().some(x=>x.job===r.job&&x.from&&r.data.casy.some(c=>c.kdo===me().name&&c.den===x.date)),muj=r.data.casy.find(c=>c.kdo===me().name&&c.od&&c.do);
 return `<ul class="kroky">${r.bez_podpisu?b(0,'Bez podpisu zákazníka',r.bez_podpisu==='odmitl'?'Zákazník odmítl podepsat':'Zákazník nebyl na místě'):b(1,'Podepsáno zákazníkem',`${r.jmeno}, ${kdy}`)}${b(odeslan,odeslan?'Odesláno do CRM':'Čeká na odeslání',odeslan?`Servisní list číslo ${r.kod}-${r.cislo}`:r.chyba||'Je uložený v telefonu a odešle se sám, až bude připojení a otevřete aplikaci.')}
 ${b(pdf,pdf?'PDF je ve složce zakázky':'PDF čeká na uložení do složky',pdf?`Servisní list ${r.kod}-${r.cislo}.pdf`:s?.pdf==='chyba'?'Uložení se nepovedlo, aplikace to zkusí znovu.':'Uloží se samo.')}${s?.stav==='zneplatneno'?b(0,'Zneplatněno','Důvod: '+s.duvod):b(s?.stav==='potvrzeno',s?.stav==='potvrzeno'?'Potvrzeno v CRM':'Čeká na kontrolu v CRM','Kontroluje vedoucí nebo jednatel')}</ul>
 <div class="actions sloupec"><a class="btn" id="sPdf" target="_blank" rel="noopener" aria-disabled="true">Připravuji PDF…</a><button type="button" class="btn ghost" id="sPoslat" hidden>Poslat PDF</button>${muj&&!mam?'<button type="button" class="btn ghost" data-hodiny>Zapsat hodiny do výkazu</button>':''}<button type="button" class="btn ghost" data-domu>Zpět na výjezdy</button></div>`;
}
let pdfUrl='';
const kPdf=x=>({kod:x.kod,cislo:x.cislo,jmeno:x.jmeno,podpis:x.podpis,bez_podpisu:x.bez_podpisu,podpis_technik:x.podpis_technik,technik:x.data.technik,uzavreno:x.uzavreno,data:x.data});
async function stavPdf(){
 const x=r;try{
  const b=await RKPdf(kPdf(x)),a=$('#sPdf');if(r!==x||!a)return;
  URL.revokeObjectURL(pdfUrl);pdfUrl=URL.createObjectURL(b);a.href=pdfUrl;a.removeAttribute('aria-disabled');a.textContent='Otevřít PDF';
  const f=new File([b],`Servisni list ${x.kod}${x.cislo?'-'+x.cislo:''}.pdf`,{type:'application/pdf'}),p=$('#sPoslat');
  if(navigator.canShare?.({files:[f]})){p.hidden=false;p.onclick=()=>navigator.share({files:[f],title:f.name}).catch(()=>{})}
 }catch(e){const a=$('#sPdf');if(a)a.textContent='PDF se nepodařilo vytvořit'}
}

/* ---------- úpravy ---------- */
const nastav=(p,v)=>{if(p[0]==='@'){r[p.slice(1)]=v;return}const k=p.split('.'),o=k.slice(0,-1).reduce((a,x)=>a[x],r.data);o[k.at(-1)]=v};
const termin=()=>{const d=r.data;r.datum=d.casy.map(c=>c.den).filter(Boolean).sort().at(-1)||today();if(!d.mesice){d.dalsi=null;return}const [y,m,q]=r.datum.split('-').map(Number),c=new Date(Date.UTC(y,m-1+d.mesice+1,0));d.dalsi=new Date(Date.UTC(c.getUTCFullYear(),c.getUTCMonth(),Math.min(q,c.getUTCDate()))).toISOString().slice(0,10)};
box.addEventListener('input',e=>{const p=e.target.dataset?.p;if(!p||!r||r.stav!=='rozepsany')return;pryc();nastav(p,/pauza$/.test(p)?+e.target.value:e.target.value);
 const c=p.match(/^casy\.(\d+)/);if(c)box.querySelector(`[data-hod="${c[1]}"]`).textContent=fmtH(hodin(r.data.casy[c[1]]))+' h';
 if(krok==='podpis')tlac();pozdeji()});
const pryc=()=>{chyba='';const c=$('#sChyba');if(c)c.textContent=''};
const tlac=()=>{const b=box.querySelector('[data-uzavrit]');if(b)b.disabled=!pripraveno()};
box.addEventListener('change',async e=>{
 if(!r||r.stav!=='rozepsany')return;const t=e.target,d=r.data;pryc();
 if(t.dataset.zar){const z=zak(r.job)?.zarizeni.find(x=>x.id===t.dataset.zar);if(t.checked&&z)d.zarizeni.push(bezPlynu(z));else{d.zarizeni=d.zarizeni.filter(x=>x.id!==t.dataset.zar);d.unik=d.unik.filter(x=>x!==t.dataset.zar);d.chladivo.forEach(c=>{if(c.zarizeni===t.dataset.zar)c.zarizeni=''})}prekresli()}
 else if(t.dataset.unik)d.unik=t.checked?[...d.unik,t.dataset.unik]:d.unik.filter(x=>x!==t.dataset.unik);
 else if('bez' in t.dataset){r.bez_podpisu=t.checked?'neni':null;prekresli()}
 else if('foto' in t.dataset){const x=r;for(const f of [...t.files].slice(0,Math.max(0,20-x.foto.length)))x.foto.push({id:uuid(),blob:await shrink(f)});if(r===x)prekresli()}
 else if(/\.den$/.test(t.dataset.p||'')&&d.mesice){termin();prekresli()}
 pozdeji();
});
const prekresli=()=>{const y=scrollY;kresli();window.scrollTo(0,y)};
box.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b||!r)return;const s=b.dataset,d=r.data;
 if('domu' in s){if(r.stav==='rozepsany')await uloz().catch(()=>{});location.hash='zapis';return}
 if('hodiny' in s)return api.predvypln({job:r.job,...d.casy.find(c=>c.kdo===me().name&&c.od&&c.do),poznamka:d.popis});
 if(r.stav!=='rozepsany')return;
 if(s.typ)d.typ=d.typ.includes(s.typ)?d.typ.filter(x=>x!==s.typ):[...d.typ,s.typ];
 else if(s.tes)d.tesnost=d.tesnost===s.tes?null:s.tes;
 else if(s.mes){d.mesice=d.mesice===+s.mes?null:+s.mes;termin()}
 else if('cas' in s){const p=d.casy.at(-1),jsou=d.casy.map(c=>c.kdo),k=(zak(r.job)?.lide||[]).find(x=>!jsou.includes(x))||'';d.casy.push({...p,km:'',kdo:k})}
 else if('mat' in s)d.material.push({nazev:'',mnozstvi:''});
 else if('plyn' in s){const z=d.zarizeni[0],p=zak(r.job)?.zarizeni.find(x=>x.id===z?.id)?.plyn;d.chladivo.push({zarizeni:z?.id||'',plyn:P?.plyny.includes(p)?p:'',g:''})}
 else if(s.ub){const [k,i]=s.ub.split('.');d[k].splice(+i,1)}
 else if(s.ubfoto)r.foto.splice(+s.ubfoto,1)
 else if('novypodpis' in s)ls.set(podpisKlic(),'');
 else if('smazpodpis' in s)r.podpis='';
 else if('zpet' in s){location.hash='servis/'+r.id;return}
 else if('kpodpisu' in s){const v=zkontroluj();if(v){chyba=v;$('#sChyba').textContent=v;$('#sChyba').scrollIntoView({block:'center'});return}await uloz();location.hash='servis/'+r.id+'/podpis';return}
 else if('uzavrit' in s)return uzavri(b);
 else return;
 chyba='';pozdeji();prekresli();
});
function zkontroluj(){
 const d=r.data;d.casy.forEach(c=>c.kdo=c.kdo.trim());d.material=d.material.filter(m=>m.nazev.trim()||m.mnozstvi.trim());termin();
 for(const c of d.casy){if(!c.den||!c.od||!c.do||!(hodin(c)>0))return 'V kroku 1 doplňte datum a čas od a do.';if(c.den>today())return 'Datum nemůže být v budoucnosti.';if(!c.kdo)return 'V kroku 1 doplňte jméno technika.'}
 if(!d.typ.length)return 'V kroku 2 vyberte typ zařízení.';
 if((zak(r.job)?.zarizeni||[]).length&&!d.zarizeni.length&&!d.zarizeni_text.trim())return 'V kroku 3 vyberte aspoň jedno zařízení.';
 if(d.popis.trim().length<3)return 'V kroku 4 napište, co se dělalo.';
 if(d.material.some(m=>!m.nazev.trim()))return 'V kroku 5 doplňte název materiálu.';
 for(const c of d.chladivo)if(!c.plyn||!/^\d+$/.test(String(c.g))||+c.g<1)return 'V kroku 6 doplňte chladivo a množství v celých gramech.';
 if(d.tesnost==='unik'){if(d.zarizeni.length===1)d.unik=[d.zarizeni[0].id];if(d.zarizeni.length>1&&!d.unik.length)return 'V kroku 6 vyberte, které zařízení uniká.'}else{d.unik=[];d.unik_popis=''}
 if(!ls.get(podpisKlic(),''))return 'V kroku 8 se podepište.';
 return '';
}
async function uzavri(b){
 const v=zkontroluj()||(pripraveno()?'':'Chybí podpis nebo jméno zákazníka.');if(v){$('#sChyba').textContent=v;return}
 b.disabled=true;const d=r.data;
 r.data={...d,technik:me().name,casy:d.casy.map(c=>({...c,km:+c.km||0})),chladivo:d.chladivo.map(c=>({...c,g:+c.g,zarizeni:c.zarizeni||null}))};
 Object.assign(r,{podpis_technik:ls.get(podpisKlic(),''),uzavreno:new Date().toISOString(),stav:'uzavreny',podpis:r.bez_podpisu?'':r.podpis,jmeno:r.bez_podpisu?'':r.jmeno.trim()});
 try{await uloz()}catch(e){r.stav='rozepsany';b.disabled=false;return}
 history.replaceState(null,'','#servis/'+r.id+'/hotovo');otevri(r.id,'hotovo');vykresliKartu();odesli();
}

/* ---------- kreslení podpisu ---------- */
let tah=null;
const delkaTahu=p=>(p.match(/M[^M]+/g)||[]).reduce((s,q)=>{const b=q.slice(1).split('L').map(x=>x.trim().split(' ').map(Number));return s+b.slice(1).reduce((a,x,i)=>a+Math.hypot(x[0]-b[i][0],x[1]-b[i][1]),0)},0);
const bod=(e,el)=>{const q=el.getBoundingClientRect(),n=(v,m)=>Math.max(0,Math.min(m,Math.round(v*10)/10));return[n((e.clientX-q.left)/q.width*358,358),n((e.clientY-q.top)/q.height*190,190)]};
box.addEventListener('pointerdown',e=>{const el=e.target.closest('.pad');if(!el||tah||!r)return;e.preventDefault();try{el.setPointerCapture(e.pointerId)}catch(x){}const q=bod(e,el),cesta=el.querySelector('.tah');tah={el,id:e.pointerId,q,cesta,d:(cesta.getAttribute('d')||'')+`M${q[0]} ${q[1]}`}});
box.addEventListener('pointermove',e=>{if(!tah||e.pointerId!==tah.id)return;for(const u of e.getCoalescedEvents?.().length?e.getCoalescedEvents():[e]){const q=bod(u,tah.el);if(Math.hypot(q[0]-tah.q[0],q[1]-tah.q[1])<1.5||tah.d.length>50000)continue;tah.d+=` L${q[0]} ${q[1]}`;tah.q=q}tah.cesta.setAttribute('d',tah.d)});
const konec=e=>{if(!tah||e.pointerId!==tah.id)return;const {el,d}=tah;tah=null;el.querySelector('.tah').setAttribute('d',d);
 if(el.dataset.pad==='zakaznik'){r.podpis=d;tlac();pozdeji()}else if(delkaTahu(d)>40)ls.set(podpisKlic(),d)};
box.addEventListener('pointerup',konec);box.addEventListener('pointercancel',konec);

/* ---------- odeslání ---------- */
const sit=e=>/fetch|network|připojení/i.test(String(e?.message||e));
async function odesli(){
 if(bezi){znovu=true;return}if(!me()||!P||!navigator.onLine)return;bezi=true;
 const kdo=me().id;let zmena=false,novinka=false;
 try{
  for(const x0 of L.filter(x=>x.uid===kdo&&x.stav!=='rozepsany'&&x.stav!=='hotovo').reverse()){
   const x=r?.id===x0.id?r:x0;
   try{
    if(x.stav==='uzavreny'){const o=await rpc('doch_list_uloz',{p:{id:x.id,job:x.job,datum:x.datum,uzavreno:x.uzavreno,data:x.data,jmeno:x.jmeno,podpis:x.podpis,bez_podpisu:x.bez_podpisu,podpis_technik:x.podpis_technik}});x.cislo=o.cislo;x.stav='odeslany';x.chyba='';await ulozTel(x);zmena=true;if(r===x&&krok==='hotovo')kresli()}
    if(!x.pdf){await pdfDoSlozky(x);x.pdf='odeslano';await ulozTel(x)}
    if(x.foto?.length&&!x.fotoHotovo){await fotkyKZakazce(x);x.fotoHotovo=true}
    novinka=novinka||!!x.foto?.length;x.foto=[];x.stav='hotovo';x.chyba='';await ulozTel(x);zmena=true;
   }catch(e){x.chyba=sit(e)?'':'Zatím se nepovedlo: '+errText(e);await ulozTel(x).catch(()=>{});zmena=true;if(sit(e))break}
  }
  // PDF, které se do složky nedostalo, se zkusí znovu, nejvýš jednou za 10 minut
  const pokus=ls.get('servis-pdf',{});
  for(const s of P.listy.filter(s=>(s.pdf==='ceka'||s.pdf==='chyba')&&!L.some(x=>x.id===s.id&&x.stav!=='hotovo')&&Date.now()-(pokus[s.id]||0)>6e5).slice(0,3)){
   pokus[s.id]=Date.now();ls.set('servis-pdf',pokus);
   try{const x=L.find(y=>y.id===s.id)||await rpc('doch_list',{p_id:s.id});await pdfDoSlozky(x)}catch(e){if(sit(e))break}
  }
  await uklid().catch(()=>{});
 }finally{bezi=false}
 if(zmena&&me()?.id===kdo){try{P=await rpc('doch_listy');ls.set(klic(),P)}catch(e){}vykresliKartu();if(r&&krok==='hotovo')prekresli();if(novinka)api.obnov()}
 if(znovu){znovu=false;odesli()}
}
const uid=async()=>(await sb.auth.getSession()).data.session?.user.id;
async function pdfDoSlozky(x){
 const b=await RKPdf(kPdf(x)),path=`${await uid()}/${x.id}_${Date.now()}.pdf`,s=sb.storage.from('servisni');
 const u=await s.upload(path,b,{contentType:'application/pdf',upsert:false});if(u.error)throw u.error;
 const o=await s.createSignedUrl(path,3600);if(o.error)throw o.error;
 return rpc('doch_list_pdf',{p:{id:x.id,path,odkaz:o.data.signedUrl.split('/storage/v1')[1]}});
}
// Dočasná PDF, která už jsou ve složce zakázky nebo zestárla, z úložiště zmizí
async function uklid(){
 const u=await uid(),s=sb.storage.from('servisni'),{data}=await s.list(u,{limit:100}),ok=new Set(P.listy.filter(x=>x.pdf==='hotovo').map(x=>x.id));
 const pryc=(data||[]).filter(f=>ok.has(f.name.split('_')[0])||Date.now()-Number(f.name.split('_')[1]?.replace('.pdf',''))>864e5).map(f=>u+'/'+f.name);if(pryc.length)await s.remove(pryc);
}
async function fotkyKZakazce(x){
 const fotky=[];for(const f of x.foto){const p=`${x.uid}/${f.id}.jpg`,{error}=await sb.storage.from('photos').upload(p,f.blob,{contentType:'image/jpeg',upsert:false});if(error&&!/exist|duplicate/i.test(error.message))throw error;fotky.push(p)}
 const p={id:x.fotoId,job:x.job,datum:x.datum,druh:'Fotky a poznámka',od:'',do:'',pauza:0,km:0,poznamka:`Fotky k servisnímu listu ${x.kod}-${x.cislo}`,fotky};
 try{await rpc('doch_podani',{p})}catch(e){if(e.hint!=='ZADOST')throw e;await rpc('doch_zadost',{p:{...p,duvod:p.poznamka}})}
}

return{nacti,zTelefonu,novy,otevri,hero,umi:j=>!!zak(j),zavri:()=>{if(r?.stav==='rozepsany')uloz().catch(()=>{});r=null;krok='';box.innerHTML='';vykresliKartu()},rozepsano:()=>!!r&&r.stav==='rozepsany',konec:()=>{r=null;P=null;L=[];karta.hidden=true;box.innerHTML=''}};
};
