'use strict';
/* Servisní list v PDF. Vzniká přímo v telefonu, takže funguje i bez signálu. Písmo je vložené celé, text jde označit a hledat. */
window.RKPdf=(()=>{
const N=[.094,.204,.365],M=[.302,.392,.51],L=[.55,.627,.722],S=[.933,.953,.969];
const TYPY={revize:'Revize',klimatizace:'Klimatizace',cerpadlo:'Tepelné čerpadlo',rekuperace:'Rekuperace',vzt:'VZT',elektro:'Elektro'};
const czD=d=>d?d.split('-').reverse().map(Number).join('. '):'';
const cislo=n=>(Math.round(n*100)/100).toLocaleString('cs-CZ');
const hodin=c=>{const m=t=>{const [h,i]=(t||'').split(':').map(Number);return h*60+i},a=m(c.od),b=m(c.do);return Number.isFinite(a+b)?Math.max(0,(b<=a?b+1440:b)-a-(+c.pauza||0))/60:0};
const enc=new TextEncoder(),spoj=a=>{const o=new Uint8Array(a.reduce((s,x)=>s+x.length,0));let i=0;for(const x of a){o.set(x,i);i+=x.length}return o};
async function zabal(b){if(!window.CompressionStream)return[b,''];const r=new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('deflate')));return[new Uint8Array(await r.arrayBuffer()),'/Filter/FlateDecode']}

let zdroje=null;
const nacti=()=>zdroje||(zdroje=Promise.all(['fonts/TitilliumWeb-Regular.ttf','fonts/TitilliumWeb-SemiBold.ttf','icons/logo-tisk.jpg'].map(u=>fetch(u).then(r=>{if(!r.ok)throw new Error('Písmo pro PDF se nenačetlo.');return r.arrayBuffer()}))).catch(e=>{zdroje=null;throw e}));
function pismo(buf){
 const d=new DataView(buf),t={};for(let i=0;i<d.getUint16(4);i++){const o=12+i*16;t[String.fromCharCode(...new Uint8Array(buf,o,4))]=d.getUint32(o+8)}
 const em=d.getUint16(t.head+18),nh=d.getUint16(t.hhea+34),k=1000/em,mapa=new Map(),gid=new Map();
 let sub=0;for(let i=0;i<d.getUint16(t.cmap+2);i++){const o=t.cmap+4+i*8,p=t.cmap+d.getUint32(o+4);if(d.getUint16(p)===4)sub=p}
 const n=d.getUint16(sub+6)/2;for(let i=0;i<n;i++){const e=d.getUint16(sub+14+i*2),s=d.getUint16(sub+16+n*2+i*2),dl=d.getInt16(sub+16+n*4+i*2),ro=sub+16+n*6+i*2,r=d.getUint16(ro);
  for(let c=s;c<=e&&c<65535;c++){const g=r?d.getUint16(ro+r+(c-s)*2):c+dl;if(g)mapa.set(c,(r?g+dl:g)&65535)}}
 const sirka=g=>d.getUint16(t.hmtx+Math.min(g,nh-1)*4)*k;
 const glyfy=s=>[...String(s)].map(z=>{const c=z.codePointAt(0),g=mapa.get(c)||mapa.get(63)||0;gid.set(g,mapa.has(c)?c:63);return g});
 const pole=o=>[0,2,4,6].map(i=>Math.round(d.getInt16(o+i)*k));
 return{data:new Uint8Array(buf),glyfy,sirka,gid,box:pole(t.head+36),nahoru:Math.round(d.getInt16(t.hhea+4)*k),dolu:Math.round(d.getInt16(t.hhea+6)*k),mer:(s,v)=>glyfy(s).reduce((a,g)=>a+sirka(g),0)*v/1000};
}

return Object.assign(async function(l){
 const [r,b,logo]=await nacti(),F=[pismo(r),pismo(b)],d=l.data,str=[];let c,y;
 const W=595.28,H=841.89,X=42,SI=W-2*X,DNO=H-48;
 const f=n=>n.toFixed(2),barva=(x,o)=>x.map(f).join(' ')+' '+o;
 const nova=()=>{c=[];str.push(c);y=40};
 const text=(s,x,yy,{v=10,b:tl=0,k=N,do:vp=0,stred=0}={})=>{const p=F[tl],g=p.glyfy(s);if(vp)x=x+vp-p.mer(s,v);else if(stred)x-=p.mer(s,v)/2;c.push(`BT ${barva(k,'rg')} /F${tl} ${v} Tf ${f(x)} ${f(H-yy)} Td <${g.map(i=>i.toString(16).padStart(4,'0')).join('')}> Tj ET`)};
 const lom=(s,w,v=10,tl=0)=>String(s??'').split(/\r?\n/).flatMap(o=>{const out=[];let r='';for(let slovo of o.split(/\s+/)){while(F[tl].mer(slovo,v)>w){let i=slovo.length;while(i>1&&F[tl].mer(slovo.slice(0,i),v)>w)i--;if(r){out.push(r);r=''}out.push(slovo.slice(0,i));slovo=slovo.slice(i)}const z=r?r+' '+slovo:slovo;if(F[tl].mer(z,v)>w){out.push(r);r=slovo}else r=z}out.push(r);return out});
 const cara=(x1,y1,x2,y2,k=L,w=.6)=>c.push(`${barva(k,'RG')} ${w} w ${f(x1)} ${f(H-y1)} m ${f(x2)} ${f(H-y2)} l S`);
 const ram=(x,yy,w,h,k=L)=>c.push(`${barva(k,'RG')} .6 w ${f(x)} ${f(H-yy-h)} ${f(w)} ${f(h)} re S`);
 const plocha=(x,yy,w,h,k)=>c.push(`${barva(k,'rg')} ${f(x)} ${f(H-yy-h)} ${f(w)} ${f(h)} re f`);
 const misto=h=>{if(y+h>DNO)nova()};
 const nadpis=t=>{misto(36);text(t,X,y+11,{v:12,b:1});y+=18};
 const odst=(t,s)=>{if(!String(s||'').trim())return;nadpis(t);for(const r of lom(s,SI)){misto(14);text(r,X,y+10);y+=14}y+=10};
 // tabulka: sirky v podílech, buňky se lámou; hlavička se na další straně zopakuje
 const tab=(hl,sir,radky,vpravo=[])=>{
  const w=sir.map(s=>s*SI),x=w.map((_,i)=>X+w.slice(0,i).reduce((a,q)=>a+q,0));let od;
  const hlava=()=>{plocha(X,y,SI,19,S);hl.forEach((t,i)=>text(t,x[i]+7,y+13,{v:9.5,b:1,do:vpravo.includes(i)?w[i]-14:0}));y+=19;cara(X,y,X+SI,y)};
  misto(45);od=y;hlava();
  radky.forEach((r,n)=>{const b=r.map((t,i)=>lom(t,w[i]-14)),h=Math.max(...b.map(q=>q.length))*13+8;if(y+h>DNO){ram(X,od,SI,y-od);nova();od=y;hlava()}else if(n)cara(X,y,X+SI,y,[.85,.88,.91]);b.forEach((q,i)=>q.forEach((t,m)=>text(t,x[i]+7,y+14+m*13,{do:vpravo.includes(i)?w[i]-14:0})));y+=h});
  ram(X,od,SI,y-od);y+=14};
 const cary=(p,x,yy,w)=>{const k=w/358;c.push(`${barva(N,'RG')} 1.3 w 1 J 1 j`);for(const s of p.match(/M[^M]+/g)||[]){const b=s.slice(1).split('L').map(q=>q.trim().split(/\s+/).map(Number));if(b.some(q=>q.length!==2||q.some(Number.isNaN)))continue;c.push(b.map((q,i)=>`${f(x+q[0]*k)} ${f(H-yy-q[1]*k)} ${i?'l':'m'}`).join(' ')+' S')}c.push('0 J 0 j')};

 nova();
 c.push(`q 100.8 0 0 46.8 ${X} ${f(H-y-46.8)} cm /Logo Do Q`);
 text('Servisní list',X,y+22,{v:25,do:SI});text(`Zakázka číslo ${l.kod}${l.cislo?', list '+l.cislo:''}`,X,y+40,{v:12,b:1,do:SI});y+=62;
 const z=d.zakaznik||{},pul=(SI-14)/2,firma=['Relax Klima s.r.o.','Těšice 16, 696 19 Mikulčice','IČO: 14317087, DIČ: CZ14317087','+420 603 541 114, +420 774 808 850','info@relaxklima.cz'];
 const zak=[z.nazev,z.adresa,z.ico&&'IČO: '+z.ico,[z.kontakt,z.telefon].filter(Boolean).join(', ')&&'Kontakt: '+[z.kontakt,z.telefon].filter(Boolean).join(', ')].filter(Boolean).flatMap((t,i)=>lom(t,pul-20,10,i?0:1).map(q=>[q,i?0:1])),vb=Math.max(firma.length,zak.length)*13.5+30;
 for(const [x,n,radky] of [[X,'Dodavatel',firma.map((t,i)=>[t,i?0:1])],[X+pul+14,'Zákazník',zak]]){ram(x,y,pul,vb);text(n,x+10,y+16,{v:11,b:1,k:M});radky.forEach(([t,tl],i)=>text(t,x+10,y+31+i*13.5,{b:tl}))}
 y+=vb+14;
 tab(['Datum','Odpracovaný čas','Cestovné','Jméno technika'],[.15,.38,.14,.33],(d.casy||[]).map(q=>[czD(q.den),`${q.od} až ${q.do}${+q.pauza?`, pauza ${q.pauza} min`:''}, ${cislo(hodin(q))} h`,+q.km?q.km+' km':'',q.kdo]));
 nadpis('Typ zařízení');{let x=X;for(const [k,n] of Object.entries(TYPY)){const on=d.typ?.includes(k),w=F[0].mer(n,10)+30;if(on)plocha(x,y+1,10,10,N);ram(x,y+1,10,10,N);if(on)c.push(`1 1 1 RG 1.4 w ${f(x+2)} ${f(H-y-6.3)} m ${f(x+4.3)} ${f(H-y-8.8)} l ${f(x+8.2)} ${f(H-y-3.4)} l S`);text(n,x+14,y+10);x+=w}y+=26}
 const plyn=i=>(d.chladivo||[]).filter(q=>(q.zarizeni||null)===i).map(q=>`${q.plyn}, ${cislo(+q.g)} g`).join('\n'),tes=i=>({tesne:'těsné',nemereno:'neměřeno'})[d.tesnost]||(d.tesnost==='unik'?(d.unik?.includes(i)?'nalezen únik':'těsné'):'');
 if(d.zarizeni?.length)tab(['Zařízení','Výrobní číslo','Doplněné chladivo','Těsnost'],[.4,.21,.21,.18],d.zarizeni.map(q=>[q.nazev,q.cislo||'',plyn(q.id)||'ne',tes(q.id)]));
 odst('Zařízení',d.zarizeni_text);
 odst('Popis provedených prací',d.popis);
 if(plyn(null))odst('Doplněné chladivo',plyn(null));
 if(!d.zarizeni?.length&&d.tesnost)odst('Kontrola těsnosti',({tesne:'Těsné',unik:'Nalezen únik',nemereno:'Neměřeno'})[d.tesnost]);
 if(d.tesnost==='unik')odst('Místo úniku a oprava',d.unik_popis);
 odst('Závady a doporučení',[d.zavady,d.dalsi&&`Doporučený příští servis ${czD(d.dalsi)}.`].filter(Boolean).join('\n'));
 if(d.material?.length)tab(['Dodaný materiál','Množství'],[.78,.22],d.material.map(q=>[q.nazev,q.mnozstvi||'']),[1]);
 misto(140);y=Math.max(y,DNO-138);
 const kdy=new Date(l.uzavreno),cas=kdy.toLocaleString('cs-CZ',{day:'numeric',month:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZone:'Europe/Prague'}),sp=(SI-40)/2;
 if(l.podpis_technik)cary(l.podpis_technik,X,y,175);
 if(l.podpis)cary(l.podpis,X+sp+40,y,175);else text(l.bez_podpisu==='odmitl'?'Zákazník odmítl podepsat':'Zákazník nebyl na místě',X+sp+40,y+78,{k:M});
 y+=94;for(const [x,n,t] of [[X,'Podpis dodavatel',l.technik],[X+sp+40,'Podpis zákazník',l.podpis?l.jmeno:'bez podpisu']]){cara(x,y,x+sp,y,N);text(n,x,y+13,{b:1});text([t,cas].filter(Boolean).join(', '),x,y+27)}
 str.forEach((s,i)=>{c=s;text(`Servisní list ${l.kod}${l.cislo?'-'+l.cislo:''}`,X,H-20,{v:8,k:M});text(`Strana ${i+1} z ${str.length}`,X,H-20,{v:8,k:M,do:SI})});

 const casti=[enc.encode('%PDF-1.7\n%\xE2\xE3\n')],poz=[];let delka=casti[0].length;
 const pis=(n,t,data)=>{poz[n]=delka;const p=[enc.encode(`${n} 0 obj\n${t}`)];if(data)p.push(enc.encode('\nstream\n'),data,enc.encode('\nendstream'));p.push(enc.encode('\nendobj\n'));for(const q of p){casti.push(q);delka+=q.length}};
 const utf=s=>'<FEFF'+[...s].map(q=>q.charCodeAt(0).toString(16).padStart(4,'0')).join('')+'>',prvni=16,kids=str.map((_,i)=>prvni+i*2);
 pis(1,'<</Type/Catalog/Pages 2 0 R/Lang(cs)>>');pis(2,`<</Type/Pages/Count ${str.length}/Kids[${kids.map(k=>k+' 0 R').join(' ')}]>>`);
 pis(3,`<</Title${utf(`Servisní list ${l.kod}${l.cislo?'-'+l.cislo:''}`)}/Author${utf('Relax Klima s.r.o.')}>>`);
 pis(4,`<</Type/XObject/Subtype/Image/Width 724/Height 336/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${logo.byteLength}>>`,new Uint8Array(logo));
 for(let i=0;i<2;i++){const p=F[i],o=5+i*5,jm=['TitilliumWeb-Regular','TitilliumWeb-SemiBold'][i],g=[...p.gid].sort((a,q)=>a[0]-q[0]),[fd,ff]=await zabal(p.data),h4=n=>n.toString(16).padStart(4,'0');
  pis(o,`<</Type/Font/Subtype/Type0/BaseFont/${jm}/Encoding/Identity-H/DescendantFonts[${o+1} 0 R]/ToUnicode ${o+4} 0 R>>`);
  pis(o+1,`<</Type/Font/Subtype/CIDFontType2/BaseFont/${jm}/CIDSystemInfo<</Registry(Adobe)/Ordering(Identity)/Supplement 0>>/CIDToGIDMap/Identity/FontDescriptor ${o+2} 0 R/W[${g.map(([q])=>`${q}[${Math.round(p.sirka(q))}]`).join('')}]>>`);
  pis(o+2,`<</Type/FontDescriptor/FontName/${jm}/Flags 32/FontBBox[${p.box.join(' ')}]/ItalicAngle 0/Ascent ${p.nahoru}/Descent ${p.dolu}/CapHeight 700/StemV ${i?120:80}/FontFile2 ${o+3} 0 R>>`);
  pis(o+3,`<</Length ${fd.length}/Length1 ${p.data.length}${ff}>>`,fd);
  const bl=[];for(let q=0;q<g.length;q+=100)bl.push(`${Math.min(100,g.length-q)} beginbfchar\n${g.slice(q,q+100).map(([a,u])=>`<${h4(a)}><${h4(u)}>`).join('\n')}\nendbfchar`);
  const cm=enc.encode(`/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CMapName /U def /CMapType 2 def 1 begincodespacerange <0000><FFFF> endcodespacerange\n${bl.join('\n')}\nendcmap end end`);pis(o+4,`<</Length ${cm.length}>>`,cm)}
 pis(15,'<</Font<</F0 5 0 R/F1 10 0 R>>/XObject<</Logo 4 0 R>>>>');
 for(let i=0;i<str.length;i++){const [s,ff]=await zabal(enc.encode(str[i].join('\n')));pis(prvni+i*2,`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources 15 0 R/Contents ${prvni+i*2+1} 0 R>>`);pis(prvni+i*2+1,`<</Length ${s.length}${ff}>>`,s)}
 const xr=delka;casti.push(enc.encode(`xref\n0 ${poz.length}\n0000000000 65535 f \n${poz.slice(1).map(p=>String(p).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<</Size ${poz.length}/Root 1 0 R/Info 3 0 R>>\nstartxref\n${xr}\n%%EOF`));
 return new Blob([spoj(casti)],{type:'application/pdf'});
},{TYPY,hodin,cislo,czD,priprav:nacti});
})();
