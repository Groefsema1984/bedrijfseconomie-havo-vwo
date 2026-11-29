// ===== Lesgroepen en opdrachten =====
// Lesgroep: de leerling vult zelf zijn lesgroep in (bijv. 5H2), bij het aanmaken van het account of later op het Account-scherm.
// Opdracht: de docent zet in het dashboard een hoofdstuk (of een paar levels) klaar voor een klas of lesgroep, met een deadline.
// De server stuurt bij elke sync de opdrachten van de leerling mee; zonder server (of met een oude server) zie je er geen.
const OPDR_KEY = KEY + '-opdr';
let OPDR = []; try{ OPDR = JSON.parse(localStorage.getItem(OPDR_KEY)||'[]')||[] }catch(e){ OPDR=[] }
function zetOpdrachten(l){ if(!Array.isArray(l)) return; OPDR=l; try{ localStorage.setItem(OPDR_KEY,JSON.stringify(l)) }catch(e){} }
const groepNorm = g => String(g||'').toUpperCase().replace(/[^A-Z0-9-]/g,'').slice(0,12);

// levels die bij een opdracht horen, voor het niveau van leerling s
function opLevels(op, s){ const alle=lvsVoor(op.w, niveauVan(s.klas)).filter(l=>speelbaar(l)&&l.vragen.length);
  return op.lv&&op.lv.length ? alle.filter(l=>op.lv.includes(l.id)) : alle }
function opStatus(op, s){
  const lvs=opLevels(op,s), lv=s.lv||{};
  const klaar=lvs.filter(l=>(lv[l.id]||{}).best>=MEDAIL[0].min).length;
  const toets=!!((s.toets||{})[op.w]||{}).klaar;
  const af = op.eis==='toets' ? toets : (lvs.length>0&&klaar===lvs.length);
  return {klaar, totaal:lvs.length, toets, af};
}
const opDagen = op => Math.ceil((new Date(op.deadline+'T23:59:59')-Date.now())/864e5);
const opDatum = op => new Date(op.deadline+'T12:00:00').toLocaleDateString('nl-NL',{weekday:'short',day:'numeric',month:'long'});
const opTitel = op => { const W=WERELDEN.find(w=>w.id===op.w); return op.titel || (W?`${W.lab} · ${W.naam}`:op.w) };
function opEisTekst(op, st){ return op.eis==='toets' ? (st.toets?'Eindtoets gehaald':'Haal de eindtoets van dit hoofdstuk') : `${st.klaar} van ${st.totaal} levels brons of beter` }

// kaart op het startscherm van de leerling
function opdrachtenKaart(){
  if(!S||!OPDR.length) return '';
  const mijn=OPDR.filter(o=>(o.klas==='alle'||o.klas===S.klas)&&(!o.groep||o.groep===groepNorm(S.groep)))
    .map(o=>({o,st:opStatus(o,S),d:opDagen(o)})).filter(x=>!(x.st.af&&x.d<-7)).sort((a,b)=>a.st.af-b.st.af||a.d-b.d);
  if(!mijn.length) return '';
  return `<div class="sectie">📌 Opdrachten van je docent</div><div class="kaart opdrachten">${mijn.map(({o,st,d})=>{
      const pct=o.eis==='toets'?(st.toets?100:0):Math.round(st.klaar/Math.max(1,st.totaal)*100);
      const wanneer=st.af?'✅ Klaar':d<0?`<b style="color:var(--fout)">Te laat (${opDatum(o)})</b>`:d===0?'<b style="color:var(--fout)">Vandaag</b>':`Inleveren ${opDatum(o)}${d<=3?` · <b>nog ${d} dag${d===1?'':'en'}</b>`:''}`;
      return `<button class="linkrij opdracht" onclick="go('wereld','${esc(o.w)}')"><span style="flex:1;text-align:left"><b>${esc(opTitel(o))}</b><br>
        <small class="zacht">${opEisTekst(o,st)} · ${wanneer}</small><span class="balk" style="display:block;margin-top:6px"><i style="width:${pct}%"></i></span></span><span>›</span></button>` }).join('')}</div>`;
}

// ---- lesgroep op het Account-scherm ----
function lesgroepVeld(){
  return `<label class="label" for="aGroep">Lesgroep <span class="zacht">(alleen als je docent dat vraagt, bijv. 5H2)</span></label>
   <div style="display:flex;gap:8px"><input type="text" id="aGroep" value="${esc(S.groep||'')}" autocapitalize="characters" maxlength="12" style="flex:1">
   <button class="knop zacht" onclick="zetLesgroep($('#aGroep').value)">Bewaar</button></div>`;
}
function zetLesgroep(g){ S.groep=groepNorm(g); bewaar(); melding(S.groep?'Lesgroep '+S.groep+' bewaard':'Lesgroep gewist'); sync() }

// ---- docent: tabblad Opdrachten ----
let dOpForm={klas:'',groep:'',w:'',eis:'brons',deadline:'',titel:'',lv:[]};
function dOpdrachten(sp){
  const ops=(D&&D.opdrachten)||null;
  if(!serverModus()) return '<div class="kaart"><p class="zacht" style="margin:0">Opdrachten werken alleen met de server.</p></div>';
  if(!ops) return `<div class="kaart"><p style="margin:0">De server kent nog geen opdrachten. Zet de nieuwste versie van <code>server/Code.gs</code> in je Apps Script en maak een nieuwe implementatie (zie de handleiding).</p></div>`;
  const f=dOpForm;
  if(!f.klas){ // standaard: de klas of lesgroep die bovenaan is gekozen, anders de klas met de meeste leerlingen
    if(KLASSEN.includes(dKlas)) f.klas=dKlas;
    else if(dKlas.startsWith('g:')){ f.groep=dKlas.slice(2); const s=D.spelers.find(x=>x.groep===f.groep); f.klas=s?s.klas:KLASSEN[0] }
    else { const tel={}; D.spelers.forEach(s=>tel[s.klas]=(tel[s.klas]||0)+1); f.klas=Object.keys(tel).sort((a,b)=>tel[b]-tel[a])[0]||KLASSEN[0] } }
  const n=f.klas==='alle'?'hv':niveauVan(f.klas);
  const ws=WERELDEN.filter(w=>n==='hv'?!w.niv:(!w.niv||w.niv===n)).filter(w=>lvsVoor(w.id,n==='hv'?'h':n).some(speelbaar));
  if(!ws.some(w=>w.id===f.w)) { f.w=ws[0]?ws[0].id:''; f.lv=[] }
  const lvs=f.w?lvsVoor(f.w,n==='hv'?'h':n).filter(l=>speelbaar(l)&&l.vragen.length):[];
  const groepen=[...new Set(D.spelers.map(s=>s.groep).filter(Boolean))].sort();
  const form=`<div class="kaart"><b>Nieuwe opdracht</b>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;margin-top:8px">
     <div><label class="label" for="opKlas">Klas</label><select id="opKlas" onchange="dOpForm.klas=this.value;tekenDocent()">${KLASSEN.map(k=>`<option value="${k}"${k===f.klas?' selected':''}>${esc(klasLabel(k))}</option>`).join('')}<option value="alle"${f.klas==='alle'?' selected':''}>Alle klassen (H1 t/m H7)</option></select></div>
     <div><label class="label" for="opGroep">Lesgroep (leeg = hele klas)</label><input type="text" id="opGroep" list="opGroepen" value="${esc(f.groep)}" oninput="dOpForm.groep=this.value" autocapitalize="characters"><datalist id="opGroepen">${groepen.map(g=>`<option value="${esc(g)}">`).join('')}</datalist></div>
     <div><label class="label" for="opW">Hoofdstuk</label><select id="opW" onchange="dOpForm.w=this.value;dOpForm.lv=[];tekenDocent()">${ws.map(w=>`<option value="${w.id}"${w.id===f.w?' selected':''}>H${w.nr} ${esc(w.naam)}</option>`).join('')}</select></div>
     <div><label class="label" for="opEis">Wat moet af?</label><select id="opEis" onchange="dOpForm.eis=this.value;tekenDocent()"><option value="brons"${f.eis==='brons'?' selected':''}>Levels brons of beter</option><option value="toets"${f.eis==='toets'?' selected':''}>Eindtoets van het hoofdstuk</option></select></div>
     <div><label class="label" for="opDl">Deadline</label><input id="opDl" type="date" value="${esc(f.deadline)}" onchange="dOpForm.deadline=this.value"></div>
     <div><label class="label" for="opT">Titel (mag leeg)</label><input type="text" id="opT" value="${esc(f.titel)}" oninput="dOpForm.titel=this.value" placeholder="bijv. Huiswerk week 49"></div>
    </div>
    ${f.eis==='brons'&&lvs.length?`<p class="zacht" style="margin:12px 0 4px;font-size:14px">Levels (niets aangevinkt = alle ${lvs.length} levels):</p><div style="display:flex;flex-wrap:wrap;gap:6px 16px">${lvs.map(l=>`<label style="font-size:14px"><input type="checkbox" ${f.lv.includes(l.id)?'checked':''} onchange="dOpForm.lv=this.checked?dOpForm.lv.concat('${l.id}'):dOpForm.lv.filter(x=>x!=='${l.id}')"> ${esc(l.naam)}</label>`).join('')}</div>`:''}
    <div class="voet" style="justify-content:flex-start"><button class="knop" onclick="dOpBewaar()">Opdracht klaarzetten</button></div></div>`;
  const lijst=ops.length?ops.map(o=>{
      const doel=D.spelers.filter(s=>(o.klas==='alle'||s.klas===o.klas)&&(!o.groep||groepNorm(s.groep)===o.groep));
      const st=doel.map(s=>({s,st:opStatus(o,s)})).sort((a,b)=>a.st.af-b.st.af||a.s.naam.localeCompare(b.s.naam));
      const af=st.filter(x=>x.st.af).length, d=opDagen(o);
      return `<details class="kaart" style="margin-top:12px"><summary style="cursor:pointer"><b>${esc(opTitel(o))}</b> · ${esc(o.klas==='alle'?'alle klassen':klasLabel(o.klas))}${o.groep?' · '+esc(o.groep):''} · ${opDatum(o)}${d<0?' (verlopen)':''}
        <span style="float:right"><b style="color:${kleurScore(doel.length?af/doel.length*100:null)}">${af} van ${doel.length} klaar</b></span></summary>
        <p class="zacht" style="font-size:14px">${o.eis==='toets'?'Eindtoets van het hoofdstuk':(o.lv&&o.lv.length?o.lv.length+' levels brons of beter':'Alle levels brons of beter')}</p>
        ${st.map(({s,st})=>`<div class="rij"><a href="#" onclick="dSel='${esc(s.id)}';tekenDocent();return false" style="color:var(--acc);font-weight:700">${esc(s.naam)}</a><span class="zacht" style="font-size:13px;margin-left:8px">${esc(s.groep||s.klas)}</span><span style="flex:1"></span><span style="font-size:14px">${st.af?'✅':o.eis==='toets'?'❌ nog niet':st.klaar+' / '+st.totaal}</span></div>`).join('')||'<p class="zacht">Nog geen leerlingen in deze groep.</p>'}
        <div class="voet" style="justify-content:flex-start"><button class="knop zacht" onclick="dOpWis('${esc(o.id)}')">Verwijder opdracht</button></div></details>` }).join(''):'<p class="zacht">Nog geen opdrachten.</p>';
  return form+'<div class="sectie">Klaargezette opdrachten</div>'+lijst;
}
function dCodeNu(){ try{ return sessionStorage.getItem(DOC_KEY)||'' }catch(e){ return '' } }
async function dOpBewaar(){
  const f=dOpForm; if(!f.deadline){ melding('Kies een deadline'); return }
  try{ const j=await api('opdracht',{docentcode:dCodeNu(),opdracht:{klas:f.klas,groep:groepNorm(f.groep),w:f.w,eis:f.eis,deadline:f.deadline,titel:f.titel.trim(),lv:f.eis==='brons'?f.lv:[]}});
    D.opdrachten=j.opdrachten; dOpForm=Object.assign({},f,{titel:'',lv:[]}); melding('Opdracht klaargezet'); tekenDocent() }
  catch(e){ melding(e.message,4000) }
}
async function dOpWis(id){
  if(!confirm('Deze opdracht verwijderen? Leerlingen zien hem dan niet meer.')) return;
  try{ const j=await api('opdracht',{docentcode:dCodeNu(),wis:id}); D.opdrachten=j.opdrachten; tekenDocent() }catch(e){ melding(e.message,4000) }
}
