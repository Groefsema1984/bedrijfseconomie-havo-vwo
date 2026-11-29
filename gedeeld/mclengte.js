// ===== Meerkeuzevragen: valt het goede antwoord op door de lengte? (gedeeld) =====
// Leerlingen leren snel dat het langste antwoord vaak het goede is. Deze module zoekt meerkeuzevragen waarbij het goede
// antwoord duidelijk langer is dan alle foute (minstens 30% en 8 tekens langer) en toont ze onderaan de tab Vraagkwaliteit.
// Verbeteren: nieuwe opties in een json-bestand en dan node gedeeld/mc_verbeter.js zet <bestand> (zie dat bestand).
const mcLen = s => String(s).replace(/<[^>]+>/g,'').length;
function mcValtOp(v){ if(v.t!=='mc'||!Array.isArray(v.o)||v.o.length<3) return false;
  const L=v.o.map(mcLen), g=L[v.a], mx=Math.max(...L.filter((_,i)=>i!==v.a)); return g>=mx*1.3&&g-mx>=8 }
let _mcOp=null, mcLenOpen=false;
const mcOpvallend = () => _mcOp || (_mcOp = alleVragen().filter(v=>v.w!=='ex'&&mcValtOp(v)));
function mcLengteBlok(){
  const l=mcOpvallend(), alle=alleVragen().filter(v=>v.w!=='ex'&&v.t==='mc'&&Array.isArray(v.o)&&v.o.length>=3);
  const langst=alle.filter(v=>{ const L=v.o.map(mcLen); return L[v.a]>Math.max(...L.filter((_,i)=>i!==v.a)) }).length;
  const pct=alle.length?Math.round(langst/alle.length*100):0, kans=alle.length?Math.round(alle.reduce((a,v)=>a+1/v.o.length,0)/alle.length*100):0;
  return `<div class="kaart" style="margin-top:14px"><b>Valt het goede antwoord op door de lengte?</b>
   <p class="zacht" style="font-size:14px;margin:4px 0 8px">Bij ${pct}% van de ${alle.length} meerkeuzevragen is het goede antwoord het langste (bij toeval zou dat ongeveer ${kans}% zijn). Bij <b>${l.length}</b> vragen is het goede antwoord duidelijk langer dan alle andere.</p>
   ${l.length?`<a href="#" onclick="mcLenOpen=!mcLenOpen;tekenDocent();return false">${mcLenOpen?'Lijst verbergen':'Toon deze vragen'}</a>`:''}
   ${mcLenOpen?l.slice(0,200).map(v=>`<div class="rij" style="display:block;font-size:14px"><span class="zacht">${esc(v.id)}</span> ${esc(v.q)}<div>${v.o.map((o,i)=>`<span style="display:inline-block;margin:2px 6px 0 0;padding:2px 8px;border-radius:8px;background:var(--bg);${i===v.a?'font-weight:700;color:var(--goed)':''}">${esc(o)}</span>`).join('')}</div></div>`).join(''):''}</div>`;
}
if(typeof dKwaliteit==='function'){ const _dKwMc=dKwaliteit; dKwaliteit=function(...a){ return _dKwMc(...a)+mcLengteBlok() } }
