// ===== Samenvattingen (alleen voor de docent) =====
// Tab 'Samenvatting' in het docentendashboard. Per hoofdstuk een kant-en-klare samenvatting uit de lesstof van deze site
// (uitleg, begrippen met de laag kern/methode/verdieping, oefenvragen en examenvragen), en een samensteller: kies
// hoofdstukken, paragrafen en uitlegblokken, pas de tekst eventueel aan en druk af of bewaar als pdf.
// Leerlingen zien dit niet: het zit achter de docentcode.
// Instellingen per site (de rest van dit bestand is in alle oefensites gelijk):
const SM_CFG = {
  vak: 'Bedrijfseconomie',
  groep: 'wereld',          // 'hfd' = hoofdstukken uit l.hfd (Economie Integraal + thema's), 'wereld' = één hoofdstuk per wereld
  exPerHfd: false,       // true = examenvragen per hoofdstuk zoeken in EXAMEN via de eindtermen (mavo)
  sleutel: 'beco-sm',
  opt: {opg:1},          // de oefenopgaven op examenniveau (Examentraining) standaard mee  // eigen opslagsleutel per site (alle sites delen dezelfde github.io-origin)
  bron: 'de hoofdstukken en oefenopgaven op deze oefensite, de syllabus (eindtermen) en de centrale examens bedrijfseconomie'
};

const SM_KEY = SM_CFG.sleutel;
const SM_OPT = {doel:1, uitleg:1, begrip:1, oef:1, opg:0, ex:1, exN:2, antw:1, kern:0, et:1};
let SM=null, SM_CACHE={};
function smStaat(){
  if(SM) return SM; let s=null; try{ s=JSON.parse(localStorage.getItem(SM_KEY)||'null') }catch(e){}
  SM=Object.assign({n:'', h:'', sel:{}, uit:{}, titel:''}, s||{}); SM.opt=Object.assign({}, SM_OPT, SM_CFG.opt||{}, (s&&s.opt)||{});
  if(!SM.n && typeof NIVEAUS!=='undefined') SM.n=Object.keys(NIVEAUS)[0];
  return SM }
function smBewaar(){ try{ localStorage.setItem(SM_KEY, JSON.stringify(SM)) }catch(e){} }
const smHeeftLagen = () => typeof laagVan==='function' && typeof BEGRIP_LAAG!=='undefined';
function smLaag(b, n){ if(!smHeeftLagen()) return undefined; try{ return laagVan(b, n) }catch(e){ return null } }
const smNivNaam = n => (typeof NIVEAUS!=='undefined'&&NIVEAUS[n]) ? NIVEAUS[n] : '';

// alle begrippen met hun omschrijving (uit de begrippenlijsten per wereld)
function smBegrippen(){ if(SM_CACHE.B) return SM_CACHE.B; const B={};
  WERELDEN.forEach(w=>{ const b=(LEVELS[w.id]||{}).begrippen||{}; Object.keys(b).forEach(k=>{ if(!B[k]) B[k]=b[k] }) });
  if(typeof NIEUW_BEGRIPPEN!=='undefined') Object.keys(NIEUW_BEGRIPPEN).forEach(k=>{ const d=NIEUW_BEGRIPPEN[k]; if(!B[k]&&typeof d==='string') B[k]=d });
  return SM_CACHE.B=B }

const smExLabel = v => { const tv=v.tv===1?'I':v.tv===2?'II':v.tv===3?'III':(v.tv||'');
  const niv=v.niv?smNivNaam(v.niv)+' ':''; return `Examen ${niv}${v.jaar||''}${tv?'-'+tv:''}, vraag ${v.nr||'?'}${v.pnt?` (${v.pnt}p)`:''}` };
const smOptie = x => /^\d{3,}$/.test(String(x)) ? String(x).split('').join(' → ') : String(x);   // volgordevragen: 12435 → 1 → 2 → 4 …
const smExAntw = v => v.model || (v.o&&v.o[v.a]!=null ? 'ABCDEFGH'[v.a]+'. '+smOptie(v.o[v.a]) : '') || '';

// één paragraaf (level) omzetten naar de onderdelen van een samenvatting
function smParagraaf(l, n){
  const B=smBegrippen(); const vr=l.vragen.filter(v=>!n||!v.niv||v.niv===n);
  const auto=(l.uitleg||[]).length>0 && l.uitleg.every(u=>B[u.t]&&B[u.t]===u.x);   // uitleg die alleen uit begrippen bestaat
  const uitleg=auto?[]:(l.uitleg||[]).filter(u=>u&&(u.x||u.t));
  const namen=[]; const voeg=b=>{ if(b&&!namen.includes(b)) namen.push(b) };
  (l.bg||[]).forEach(voeg); if(auto) l.uitleg.forEach(u=>voeg(u.t)); vr.forEach(v=>voeg(v.b));
  const kp={}; vr.forEach(v=>{ if(v.t==='koppel'&&v.p&&/omschrijving|betekenis/i.test(v.q||'')) v.p.forEach(p=>{ kp[p[0]]=p[1]; voeg(p[0]) }) });
  const begrippen=namen.map(b=>({b, d:B[b]||kp[b]||'', lg:smLaag(b,n)})).filter(x=>x.d&&x.lg!==null);
  const oef=vr.filter(v=>v.t==='mc'&&!v.b&&!v.ex&&Array.isArray(v.o)&&v.o[v.a]!=null&&!/^Welk begrip/i.test(v.q)).slice(0,3)
    .map(v=>({q:v.q, a:v.o[v.a], o:v.o, u:v.u||''}));
  const opg=vr.filter(v=>v.t==='open'&&!v.ex&&v.model).map(v=>({titel:v.titel||'', q:v.q, a:v.model, pnt:v.pnt}));
  const ex=vr.filter(v=>v.ex).map(v=>({lab:smExLabel(v), titel:v.titel||'', ctx:v.ctx||'', q:v.q, a:smExAntw(v), o:Array.isArray(v.o)&&v.o.length?v.o:null, img:!!(v.img&&v.img.length)&&/\bbron|figuur|tabel|grafiek|afbeelding|informatie/i.test((v.q||'')+(v.ctx||'')), jaar:v.jaar||0}))
    .sort((a,b)=>(a.img-b.img)||(b.jaar-a.jaar));
  const et=[...new Set(vr.map(v=>v.e).filter(e=>typeof EINDTERMEN!=='undefined'&&EINDTERMEN[e]))];
  return {id:l.id, titel:l.naam, doel:(l.doel&&l.doel!==l.naam)?l.doel:(l.kort||''), uitleg, begrippen, oef, opg, ex, et}
}

// hoofdstukken voor een niveau: [{key, titel, pars:[...], ex:[...]}]
function smHoofdstukken(n){
  const ck='H|'+(n||''); if(SM_CACHE[ck]) return SM_CACHE[ck];
  const out=[], bij=(key,titel,sort)=>{ let h=out.find(x=>x.key===key); if(!h){ h={key,titel,sort,pars:[],ex:[]}; out.push(h) } return h };
  WERELDEN.forEach((w,wi)=>{ (LEVELS[w.id]||[]).forEach(l=>{
    if(!Array.isArray(l.vragen)) return; if(n&&l.niv&&l.niv!==n) return; if(/\.r$/.test(l.id)) return;
    let h;
    if(SM_CFG.groep==='hfd'){ if(!l.hfd) return; const nr=parseInt((l.hfd.match(/^Hoofdstuk\s+(\d+)/)||[])[1]);
      h=bij(l.hfd, l.hfd, isNaN(nr)?1000+wi:nr) }
    else h=bij(w.id, `${w.lab||('Hoofdstuk '+(w.nr||wi+1))} · ${w.naam}`, wi);
    const p=smParagraaf(l, n); if(p.uitleg.length||p.begrippen.length||p.ex.length||p.opg.length) h.pars.push(p) }) });
  if(SM_CFG.exPerHfd && typeof EXAMEN!=='undefined') out.forEach(h=>{
    const et=new Set(h.pars.flatMap(p=>p.et));
    h.ex=EXAMEN.vragen.filter(v=>et.has(v.e)&&(!n||!v.niv||v.niv===n))
      .map(v=>({lab:smExLabel(v), titel:v.titel||'', ctx:v.ctx||'', q:v.q, a:smExAntw(v), o:Array.isArray(v.o)&&v.o.length?v.o:null, img:!!(v.img&&v.img.length)&&/\bbron|figuur|tabel|grafiek|afbeelding|informatie/i.test((v.q||'')+(v.ctx||'')), jaar:v.jaar||0, et:v.e}))
      .filter(v=>v.a).sort((a,b)=>(a.img-b.img)||(b.jaar-a.jaar)) });
  const r=out.filter(h=>h.pars.length).sort((a,b)=>a.sort-b.sort); SM_CACHE[ck]=r; return r }

// ---- scherm in het dashboard ----
function dSamenvatting(){ smStaat(); return `<div id="smWrap">${smScherm()}</div>` }
function smTeken(){ const o=document.getElementById('smWrap'); if(o) o.innerHTML=smScherm() }
function smScherm(){
  const s=smStaat(), H=smHoofdstukken(s.n); if(!H.length) return '<div class="kaart"><p class="zacht" style="margin:0">Er is nog geen lesstof om samen te vatten.</p></div>';
  if(!H.find(h=>h.key===s.h)) s.h=H[0].key; const h=H.find(x=>x.key===s.h);
  const nSel=smGekozen().length, nH=new Set(smGekozen().map(x=>x.h.key)).size;
  const vink=(k,t,uitleg)=>`<label class="label" style="margin:4px 0;font-weight:600" title="${esc(uitleg||'')}"><input type="checkbox" ${s.opt[k]?'checked':''} onchange="smOpt('${k}',this.checked?1:0)"> ${t}</label>`;
  const telling=p=>[p.uitleg.length&&`${p.uitleg.length} uitleg`, p.begrippen.length&&`${p.begrippen.length} begrippen`, p.oef.length&&`${p.oef.length} oefenvragen`, p.opg.length&&`${p.opg.length} opgaven`, p.ex.length&&`${p.ex.length} examenvragen`].filter(Boolean).join(' · ');
  return `<div class="kaart">
    <h3 style="margin:0 0 4px">📄 Samenvattingen</h3>
    <p class="zacht" style="margin:0 0 12px;font-size:14px">Alleen voor docenten. Maak per hoofdstuk een samenvatting uit de lesstof van deze site: de uitleg, de begrippen${smHeeftLagen()?' (met 🎯 voor examenstof)':''}, oefenvragen en echte examenvragen. Kies wat erin komt, bekijk het resultaat, pas de tekst eventueel aan en druk af of bewaar als pdf.</p>
    <div class="voet" style="justify-content:flex-start;margin:0;gap:8px;align-items:center;flex-wrap:wrap">
      ${typeof NIVEAUS!=='undefined'?`<select style="max-width:120px" onchange="smZet('n',this.value)">${Object.keys(NIVEAUS).map(k=>`<option value="${k}" ${k===s.n?'selected':''}>${esc(NIVEAUS[k])}</option>`).join('')}</select>`:''}
      <select style="max-width:420px" onchange="smZet('h',this.value)">${H.map(x=>`<option value="${esc(x.key)}" ${x.key===s.h?'selected':''}>${esc(x.titel)}${H.some(y=>y.key!==x.key)&&smAantalGekozen(x)?` (${smAantalGekozen(x)} gekozen)`:''}</option>`).join('')}</select>
      <button class="knop" style="min-height:44px;padding:8px 14px" onclick="smKantEnKlaar()">📄 Kant-en-klare samenvatting van dit hoofdstuk</button>
    </div></div>
   <div class="kaart">
    <div class="voet" style="justify-content:flex-start;margin:0 0 8px;gap:8px;align-items:center">
      <b style="flex:1;min-width:200px">${esc(h.titel)}${s.n&&typeof NIVEAUS!=='undefined'?` · ${esc(smNivNaam(s.n))}`:''}</b>
      <button class="knop zacht klein" onclick="smAlles(1)">Hele hoofdstuk kiezen</button><button class="knop zacht klein" onclick="smAlles(0)">Niets kiezen</button></div>
    ${h.pars.map(p=>`<div style="border-top:1px solid var(--lijn);padding:8px 0">
      <label class="label" style="margin:0;font-weight:700"><input type="checkbox" ${s.sel[p.id]?'checked':''} onchange="smKies('${p.id}',this.checked)"> ${esc(p.titel)}</label>
      <div class="zacht" style="font-size:13px;margin-left:26px">${esc(p.doel||'')}${p.doel?' · ':''}${telling(p)}</div>
      ${p.uitleg.length>1?`<details style="margin-left:26px;font-size:14px"><summary class="zacht" style="cursor:pointer">Uitlegblokken kiezen</summary>
        ${p.uitleg.map((u,i)=>`<label class="label" style="margin:2px 0;font-weight:400"><input type="checkbox" ${s.uit[p.id+'|'+i]?'':'checked'} onchange="smUit('${p.id}',${i},this.checked)"> ${esc(u.t||('Blok '+(i+1)))}</label>`).join('')}</details>`:''}
    </div>`).join('')}
    ${h.ex.length?`<p class="zacht" style="font-size:13px;margin:8px 0 0">Bij dit hoofdstuk horen ${h.ex.length} examenvragen (gekozen via de eindtermen).</p>`:''}
   </div>
   <div class="kaart">
    <b>Wat komt erin?</b>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:0 16px;margin-top:6px">
      ${vink('doel','Leervraag per paragraaf')}${vink('et','Eindterm(en) uit de syllabus')}${vink('uitleg','Uitleg')}${vink('begrip','Begrippenlijst')}
      ${smHeeftLagen()?vink('kern','Alleen kernbegrippen (examenstof)','Zonder begrippen die alleen voor de schooltoets of verdieping zijn'):''}
      ${vink('oef','Test jezelf: meerkeuzevragen')}${vink('opg','Oefenopgaven op examenniveau')}${vink('ex','Echte examenvragen')}${vink('antw','Antwoorden achteraan')}
    </div>
    <label class="label">Examenvragen per ${SM_CFG.exPerHfd?'hoofdstuk':'paragraaf'}</label>
    <select style="max-width:120px" onchange="smOpt('exN',+this.value)">${[1,2,3,5,99].map(x=>`<option value="${x}" ${s.opt.exN===x?'selected':''}>${x===99?'alle':x}</option>`).join('')}</select>
    <label class="label">Titel boven de samenvatting</label>
    <input type="text" value="${esc(s.titel||'')}" placeholder="bijv. Samenvatting toets periode 2" oninput="SM.titel=this.value;smBewaar()">
    <div class="voet" style="justify-content:flex-start;gap:8px;align-items:center;margin-top:14px">
      <span style="font-weight:700">Mijn samenvatting: ${nSel?`${nSel} paragraaf${nSel===1?'':'en'} uit ${nH} hoofdstuk${nH===1?'':'ken'}`:'nog niets gekozen'}</span>
      <span style="flex:1"></span>
      ${nSel?`<button class="knop zacht" style="min-height:44px;padding:8px 14px" onclick="smWis()">Selectie wissen</button>`:''}
      <button class="knop" style="min-height:44px;padding:8px 14px" ${nSel?'':'disabled'} onclick="smToon(smGekozen(),SM.titel)">👁 Bekijk en druk af</button></div>
   </div>
   <div id="smVoorbeeld"></div>`;
}
function smZet(k,v){ SM[k]=v; smBewaar(); smTeken() }
function smOpt(k,v){ SM.opt[k]=v; smBewaar(); smTeken() }
function smKies(id,aan){ if(aan) SM.sel[id]=1; else delete SM.sel[id]; smBewaar(); smTeken() }
function smUit(id,i,aan){ const k=id+'|'+i; if(aan) delete SM.uit[k]; else SM.uit[k]=1; smBewaar() }
function smAlles(aan){ const h=smHoofdstukken(SM.n).find(x=>x.key===SM.h); if(!h) return; h.pars.forEach(p=>{ if(aan) SM.sel[p.id]=1; else delete SM.sel[p.id] }); smBewaar(); smTeken() }
function smWis(){ SM.sel={}; smBewaar(); smTeken() }
const smAantalGekozen = h => h.pars.filter(p=>SM.sel[p.id]).length;
// gekozen paragrafen in de volgorde van de hoofdstukken: [{h, p}]
function smGekozen(){ const s=smStaat(); return smHoofdstukken(s.n).flatMap(h=>h.pars.filter(p=>s.sel[p.id]).map(p=>({h,p}))) }
function smKantEnKlaar(){ const h=smHoofdstukken(SM.n).find(x=>x.key===SM.h); if(!h) return;
  smToon(h.pars.map(p=>({h,p})), `Samenvatting ${h.titel}`, true) }

// ---- het document ----
const smTxt = s => esc(String(s||'')).replace(/\n/g,'<br>');
function smDocument(lijst, titel, alles){
  const s=smStaat(), o=s.opt, antw=[]; let nr=0;
  const groepen=[]; lijst.forEach(({h,p})=>{ let g=groepen.find(x=>x.h===h); if(!g){ g={h,pars:[]}; groepen.push(g) } g.pars.push(p) });
  const exBlok=(e)=>{ nr++; if(o.antw&&e.a) antw.push({nr, a:e.a, lab:e.lab});
    return `<div class="sm-vraag"><div class="sm-lab">${nr}. ${esc(e.lab)}${e.titel?` · ${esc(e.titel)}`:''}${e.img?' · <i>bij deze vraag hoort een bron uit het examen</i>':''}</div>
      ${e.ctx?`<div class="sm-ctx">${smTxt(e.ctx.length>900?e.ctx.slice(0,900).replace(/\s+\S*$/,'')+' …':e.ctx)}</div>`:''}<div>${smTxt(e.q)}</div>${e.o?`<ol type="A" class="sm-opties">${e.o.map(x=>`<li>${esc(smOptie(x))}</li>`).join('')}</ol>`:''}${o.antw?'':`<div class="sm-antw"><b>Antwoord:</b> ${smTxt(e.a)}</div>`}</div>` };
  const par=p=>{
    const uitleg=o.uitleg?p.uitleg.filter((u,i)=>alles||!s.uit[p.id+'|'+i]):[];
    const bg=o.begrip?p.begrippen.filter(b=>!o.kern||b.lg==='k'):[];
    const et=o.et&&typeof EINDTERMEN!=='undefined'?p.et.map(e=>EINDTERMEN[e].t):[];
    let html=`<section class="sm-par"><h3>${esc(p.titel)}</h3>`;
    if(o.doel&&p.doel) html+=`<p class="sm-doel">${esc(p.doel)}</p>`;
    if(et.length) html+=`<p class="sm-et">Eindterm: ${et.map(esc).join(' · ')}</p>`;
    uitleg.forEach(u=>{ html+=`${u.t?`<h4>${esc(u.t)}</h4>`:''}<p>${smTxt(u.x)}</p>` });
    if(bg.length) html+=`<h4>Begrippen</h4><table class="sm-bg">${bg.map(b=>`<tr><td><b>${esc(b.b)}</b>${b.lg==='k'?' <span class="sm-kern" title="examenstof">🎯</span>':b.lg==='v'?' <span class="sm-kern" title="verdieping">🔭</span>':''}</td><td>${esc(b.d)}</td></tr>`).join('')}</table>`;
    if(o.oef&&p.oef.length){ html+=`<h4>Test jezelf</h4>`+p.oef.map(v=>{ nr++; const opties=shuffleVast(v.o,v.q), goed='ABCDEFGH'[opties.indexOf(v.a)]+'. '+v.a;
      if(o.antw) antw.push({nr, a:goed+(v.u?' — '+v.u:'')});
      return `<div class="sm-vraag"><div>${nr}. ${smTxt(v.q)}</div><ol type="A" class="sm-opties">${opties.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>${o.antw?'':`<div class="sm-antw"><b>Antwoord:</b> ${esc(goed)}</div>`}</div>` }).join('') }
    if(o.opg&&p.opg.length){ html+=`<h4>Oefenopgaven</h4>`+p.opg.slice(0,o.exN).map(v=>{ nr++; if(o.antw) antw.push({nr, a:v.a});
      return `<div class="sm-vraag"><div class="sm-lab">${nr}. ${esc(v.titel||'Opgave')}${v.pnt?` (${v.pnt}p)`:''}</div><div>${smTxt(v.q)}</div>${o.antw?'':`<div class="sm-antw"><b>Antwoord:</b> ${smTxt(v.a)}</div>`}</div>` }).join('') }
    if(o.ex&&p.ex.length) html+=`<h4>Examenvragen</h4>`+p.ex.slice(0,o.exN).map(exBlok).join('');
    return html+'</section>' };
  let body=groepen.map((g,i)=>`<section class="sm-hfd${i?' sm-nieuw':''}"><h2>${esc(g.h.titel)}</h2>${g.pars.map(par).join('')}
     ${o.ex&&g.h.ex&&g.h.ex.length?`<section class="sm-par"><h3>Examenvragen bij dit hoofdstuk</h3>${g.h.ex.slice(0,o.exN).map(exBlok).join('')}</section>`:''}</section>`).join('');
  if(antw.length) body+=`<section class="sm-nieuw sm-antwoorden"><h2>Antwoorden</h2>${antw.map(a=>`<p><b>${a.nr}.</b> ${smTxt(a.a)}</p>`).join('')}</section>`;
  const niv=typeof NIVEAUS!=='undefined'&&s.n?' '+smNivNaam(s.n):'';
  const datum=new Date().toLocaleDateString('nl-NL',{day:'numeric',month:'long',year:'numeric'});
  return `<header class="sm-kop"><h1>${esc(titel||'Samenvatting')}</h1><p>${esc(SM_CFG.vak+niv)} · ${datum}${o.kern?' · alleen kernbegrippen':''}</p></header>${body}
    <footer class="sm-voet">${smHeeftLagen()&&o.begrip?'🎯 = kernbegrip (examenstof). ':''}Samengesteld uit ${esc(SM_CFG.bron)}.</footer>`;
}
// vaste volgorde van antwoordopties (niet altijd A goed), gelijk bij elke keer afdrukken
function shuffleVast(arr, zaad){ let h=0; for(const c of String(zaad)) h=(h*31+c.charCodeAt(0))>>>0;
  const a=arr.slice(); for(let i=a.length-1;i>0;i--){ h=(h*1103515245+12345)>>>0; const j=h%(i+1); [a[i],a[j]]=[a[j],a[i]] } return a }

const SM_CSS = `.sm-blad{background:#fff;color:#1a1a1a;font:15px/1.5 Georgia,'Times New Roman',serif;max-width:800px;margin:0 auto;padding:28px 34px;border-radius:8px}
.sm-blad h1{font:800 26px/1.2 system-ui,sans-serif;margin:0 0 4px}.sm-kop p{margin:0 0 18px;color:#555;font:14px system-ui,sans-serif}
.sm-kop{border-bottom:3px solid #1a1a1a;margin-bottom:18px}
.sm-blad h2{font:800 21px/1.25 system-ui,sans-serif;margin:22px 0 8px;padding-bottom:4px;border-bottom:1px solid #bbb}
.sm-blad h3{font:700 17px/1.3 system-ui,sans-serif;margin:18px 0 4px}.sm-blad h4{font:700 14px/1.3 system-ui,sans-serif;margin:12px 0 2px;text-transform:none;color:#333}
.sm-blad p{margin:0 0 8px}.sm-doel{font-style:italic;color:#444}.sm-et{font:12px system-ui,sans-serif;color:#666}
.sm-bg{border-collapse:collapse;width:100%;font-size:14px;margin:4px 0 8px}.sm-bg td{border:1px solid #ccc;padding:4px 8px;vertical-align:top}.sm-bg td:first-child{width:32%}
.sm-vraag{border:1px solid #ccc;border-radius:6px;padding:8px 12px;margin:6px 0;font-size:14px;break-inside:avoid}
.sm-lab{font:700 13px system-ui,sans-serif;color:#333;margin-bottom:4px}.sm-ctx{color:#444;font-size:13px;margin-bottom:6px;padding-left:8px;border-left:3px solid #ddd}
.sm-opties{margin:4px 0 0;padding-left:24px}.sm-antw{margin-top:6px;color:#225}.sm-antwoorden p{font-size:13px}
.sm-voet{margin-top:24px;padding-top:8px;border-top:1px solid #bbb;font:12px system-ui,sans-serif;color:#666}
.sm-bg tr,.sm-par h3,.sm-par h4{break-inside:avoid;break-after:avoid}
@media print{.sm-blad{padding:0;max-width:none;border-radius:0}.sm-nieuw{break-before:page}@page{size:A4;margin:16mm 15mm}}`;

function smToon(lijst, titel, alles){
  const o=document.getElementById('smVoorbeeld'); if(!o) return;
  if(!lijst.length){ melding('Kies eerst een of meer paragrafen'); return }
  o.innerHTML=`<style>${SM_CSS}</style><div class="kaart" style="position:sticky;top:0;z-index:5;display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <b style="flex:1;min-width:200px">Voorbeeld · je kunt de tekst hieronder aanpassen voordat je afdrukt</b>
      <button class="knop" style="min-height:44px;padding:8px 14px" onclick="smAfdrukken()">🖨 Afdrukken of pdf</button>
      <button class="knop zacht" style="min-height:44px;padding:8px 14px" onclick="smDownload()">⬇ Download (html)</button>
      <button class="knop zacht" style="min-height:44px;padding:8px 14px" onclick="document.getElementById('smVoorbeeld').innerHTML=''">Sluiten</button></div>
    <div class="sm-blad" id="smBlad" contenteditable="true" spellcheck="false">${smDocument(lijst, titel, alles)}</div>`;
  o.scrollIntoView({behavior:'smooth', block:'start'});
}
function smHtml(){ const b=document.getElementById('smBlad'); const t=(b.querySelector('h1')||{}).textContent||'Samenvatting';
  return `<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(t)}</title><style>body{margin:0;background:#fff}${SM_CSS}</style></head><body><div class="sm-blad">${b.innerHTML}</div></body></html>` }
function smAfdrukken(){ if(!document.getElementById('smBlad')) return;
  let f=document.getElementById('smFrame'); if(f) f.remove();
  f=document.createElement('iframe'); f.id='smFrame'; f.setAttribute('aria-hidden','true'); f.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(f); const d=f.contentWindow.document; d.open(); d.write(smHtml()); d.close();
  setTimeout(()=>{ try{ f.contentWindow.focus(); f.contentWindow.print() }catch(e){ melding('Afdrukken lukt niet in deze browser: gebruik Download') } }, 300) }
function smDownload(){ if(!document.getElementById('smBlad')) return; const t=((document.querySelector('#smBlad h1')||{}).textContent||'samenvatting');
  const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([smHtml()],{type:'text/html'}));
  a.download=t.replace(/[^\w\-]+/g,'-').replace(/^-+|-+$/g,'').toLowerCase().slice(0,60)+'.html'; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove() },500) }
