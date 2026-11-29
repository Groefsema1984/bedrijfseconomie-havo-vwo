// ===== Signalen per klas (docentendashboard, gedeeld) =====
// Tab "Signalen": per klas in één oogopslag wie aandacht nodig heeft en wat je in de les bespreekt.
// Alles komt uit de gegevens die het dashboard al ophaalt (actie 'overzicht'); er is geen nieuwe servercode nodig.
//  🔴 stil         al een week of langer niet geoefend (of nog nooit)
//  🟠 minder       oefende eerder flink, maar de laatste 7 dagen veel minder (minder dan een derde van zijn gewone week)
//  🟠 proeftoets   laatste cijfer van een proeftoets onder de 5,5
//  🟠 vast         drie of meer onderwerpen met een score onder de 40, of een herhaalronde die blijft groeien
//  🟢 goed bezig   meeste oefentijd van de klas deze week
const SG = { stilDagen: 7, minderDeel: 1/3, minderMin: 30*60, zwakScore: 40, zwakN: 3, herhaalN: 25 };
let sgOpen = {};   // welke klassen zijn uitgeklapt

const sgNaamPt = key => { const s=String(key); if(s.includes('|')) return s.split('|')[1]||s;
  const w=(typeof WERELDEN!=='undefined'?WERELDEN:[]).find(x=>x.id===s); return w?(w.naam||w.t||s):s };
const sgMin = sec => Math.round((sec||0)/60);
// oefentijd in de laatste n dagen, vanaf 'van' dagen geleden
function sgTijd(s, van, n){ let t=0; for(let i=van;i<van+n;i++){ const d=new Date(Date.now()-i*864e5);
  const id=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); t+=(s.dag||{})[id]||0 } return t }

function sgVoor(s){
  const uit=[]; const d=dagenSinds(s.laatst);
  if(d==null||d>=SG.stilDagen) uit.push({k:'rood', ic:'🔴', t:d==null?'nog nooit geoefend':`${d} dagen niet geoefend`, w:1000+(d==null?999:d)});
  else {
    const nu=sgTijd(s,0,7), eerder=sgTijd(s,7,21)/3;
    if(eerder>=SG.minderMin&&nu<eerder*SG.minderDeel) uit.push({k:'oranje', ic:'🟠', t:`oefent minder: ${sgMin(nu)} min deze week, normaal ${sgMin(eerder)} min`, w:300});
  }
  const pt=Object.entries(s.pt||{}).map(([key,r])=>{ const n=r.l!=null?r.l:r.b; const tot=r.tot||(typeof SITE!=='undefined'&&SITE.ptAantal?PROEF_N:0); return {key,c:n==null?null:tot?Math.round(n/tot*100)/10:n} })   // mavo: aantal goed van tot (SITE.ptAantal), havo/vwo: cijfer.filter(x=>x.c!=null&&x.c<5.5);
  if(pt.length) uit.push({k:'oranje', ic:'🟠', t:'proeftoets onvoldoende: '+pt.slice(0,3).map(x=>`${sgNaamPt(x.key)} (${String(x.c).replace('.',',')})`).join(', ')+(pt.length>3?' en meer':''), w:200+pt.length});
  const zwak=Object.entries(s.et||{}).map(([c,et])=>({c,v:etPct(et)})).filter(x=>x.v!=null&&x.v<SG.zwakScore).sort((a,b)=>a.v-b.v);
  if(zwak.length>=SG.zwakN) uit.push({k:'oranje', ic:'🟠', t:`loopt vast op ${zwak.length} onderwerpen, zoals `+zwak.slice(0,2).map(x=>esc((EINDTERMEN[x.c]||{}).t||x.c)).join(' en '), w:150+zwak.length, html:1});
  const hh=typeof s.herhaal==='number'?s.herhaal:(s.herhaal||[]).length;
  if(hh>=SG.herhaalN) uit.push({k:'oranje', ic:'🟠', t:`${hh} vragen in de herhaalronde`, w:100});
  return uit;
}

function sgBespreek(l){
  const minN=Math.max(2,Math.ceil(l.length*0.25));
  return Object.keys(EINDTERMEN).map(c=>{ const sc=l.map(s=>etPct((s.et||{})[c])).filter(v=>v!=null);
      return {c,n:sc.length,v:sc.length?Math.round(sc.reduce((a,b)=>a+b,0)/sc.length):null,laag:sc.filter(v=>v<50).length} })
    .filter(x=>x.n>=minN).sort((a,b)=>a.v-b.v).slice(0,3);
}

function dSignalen(sp){
  const klassen=[...new Set(sp.map(s=>s.klas))].sort();
  const lnk=s=>`<a href="#" onclick="dSel='${esc(s.id)}';tekenDocent();return false" style="color:var(--acc);font-weight:700">${esc(s.naam)}</a>`;
  const kleur={rood:'var(--fout)',oranje:'var(--goud)'};
  const uitleg=`<div class="kaart" style="margin-bottom:14px"><p style="margin:0">Per klas wie aandacht nodig heeft. 🔴 = al ${SG.stilDagen} dagen of langer niet geoefend. 🟠 = oefent veel minder dan normaal, proeftoets onvoldoende, loopt vast op meerdere onderwerpen of heeft een grote herhaalronde. 🟢 = goed bezig deze week. Klik op een naam voor de details.</p></div>`;
  return uitleg+klassen.map(k=>{
    const l=sp.filter(s=>s.klas===k);
    const rijen=l.map(s=>({s,sg:sgVoor(s)})).filter(x=>x.sg.length).sort((a,b)=>Math.max(...b.sg.map(x=>x.w))-Math.max(...a.sg.map(x=>x.w))||a.s.naam.localeCompare(b.s.naam,'nl'));
    const rood=rijen.filter(x=>x.sg.some(y=>y.k==='rood')).length, oranje=rijen.length-rood;
    const top=l.filter(s=>(s.tijdWeek||0)>=10*60).sort((a,b)=>(b.tijdWeek||0)-(a.tijdWeek||0)).slice(0,3);
    const bespreek=sgBespreek(l);
    const open=sgOpen[k]||rijen.length<=8, zicht=open?rijen:rijen.slice(0,8);
    return `<div class="sectie">${esc(k)} · ${l.length} leerlingen · ${rood?`<span style="color:var(--fout)">🔴 ${rood}</span> · `:''}${oranje?`<span style="color:var(--goud)">🟠 ${oranje}</span> · `:''}${l.length-rijen.length} zonder signaal</div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:14px">
     <div class="kaart" style="min-width:0"><b>Aandacht nodig</b>
      ${zicht.length?zicht.map(x=>`<div class="rij" style="display:block">${lnk(x.s)}${x.sg.map(y=>`<div style="font-size:14px;margin-top:2px;color:${kleur[y.k]}">${y.ic} <span style="color:var(--ink,inherit)">${y.html?y.t:esc(y.t)}</span></div>`).join('')}</div>`).join('')
        :'<p class="zacht" style="margin:6px 0 0">Geen signalen in deze klas. 👍</p>'}
      ${rijen.length>8?`<p style="margin:8px 0 0"><a href="#" onclick="sgOpen['${esc(k)}']=${open?0:1};tekenDocent();return false">${open?'Minder tonen':`Alle ${rijen.length} tonen`}</a></p>`:''}</div>
     <div class="kaart"><b>Bespreek in de les</b> <span class="zacht" style="font-size:13px">(zwakste onderwerpen van de klas)</span>
      ${bespreek.length?bespreek.map(x=>`<div class="rij" style="display:block"><span style="font-size:15px">${esc(EINDTERMEN[x.c].t)}</span><div class="zacht" style="font-size:13px">gemiddeld <b style="color:${kleurScore(x.v)}">${x.v}</b> · ${x.laag} van ${x.n} lln onder de 50</div></div>`).join('')
        :'<p class="zacht" style="margin:6px 0 0">Nog te weinig gegevens.</p>'}
      ${top.length?`<div style="margin-top:12px"><b>🟢 Goed bezig deze week</b></div>${top.map(s=>`<div class="rij">${lnk(s)}<span style="flex:1"></span><span class="zacht" style="font-size:13px">${sgMin(s.tijdWeek)} min</span></div>`).join('')}`:''}</div>
    </div>`;
  }).join('')||'<div class="kaart"><p class="zacht" style="margin:0">Nog geen leerlingen.</p></div>';
}
if(typeof DOC_TABS!=='undefined') DOC_TABS.push({id:'signalen', t:'🚦 Signalen', f:dSignalen, na:'overzicht'});
