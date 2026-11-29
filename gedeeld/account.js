// ===== Uitloggen en docentweergave (gedeeld) =====
// Uitloggen: de voortgang staat op de server; met speler-ID en herstelcode haal je hem terug.
// Docentweergave: de docent bekijkt de leerlingomgeving zonder eigen account. Er gaat niets naar de server (geen speler-ID).
// Een account dat al op het apparaat stond wordt zolang apart bewaard (KEY_EIGEN) en komt terug bij "Stop".
// Docentaccount (S.alles, zet je in de Data-tab van de server): alles staat open. Op sites met kijkKlas() kiest de docent welke klas hij bekijkt (S.dklas).
const KEY_EIGEN = KEY + '-eigen';
const lsLees = k => { try{ return localStorage.getItem(k) }catch(e){ return null } };
const lsWeg = k => { try{ localStorage.removeItem(k) }catch(e){} };
const acKlasLabel = k => typeof klasLabel==='function' ? klasLabel(k) : String(k||'');
const acKijkKlas = () => typeof kijkKlas==='function' ? kijkKlas() : (S&&S.klas);

function startDemo(klas){
  if(S&&S.naam&&!S.demo){ try{ localStorage.setItem(KEY_EIGEN, JSON.stringify(S)) }catch(e){ melding('Kan het account op dit apparaat niet apart zetten.'); return } }
  S=nieuweStaat(); S.naam='Docent'; S.klas=klas||KLASSEN[0]; S.demo=1;
  if(typeof STAMKLASSEN!=='undefined') S.stam='';
  bewaar(false); if(typeof zetThema==='function') zetThema();
  melding(SITE.klasWissel?`Docentweergave ${acKlasLabel(S.klas)}. Wisselen of stoppen doe je onder Account.`:'Docentweergave. Stoppen doe je onder Account.',4000); go('home');
}
function wisselDemo(klas){ if(!S||!S.demo) return; S.klas=klas; bewaar(false); go('account') }
function stopDemo(){
  const eigen=lsLees(KEY_EIGEN); lsWeg(KEY_EIGEN);
  if(eigen){ try{ S=Object.assign(nieuweStaat(),JSON.parse(eigen)); bewaar(false); if(typeof zetThema==='function') zetThema(); go('home'); if(serverModus()) sync(); return }catch(e){} }
  S=null; lsWeg(KEY); lsWeg(KEY+'-reserve'); go('welkom');
}

let uitlogStap=false;
// oud lokaal account, of een account dat de server niet kent: de voortgang kan niet naar de server, dus niet op de sync wachten
const geenServerAccount = () => !S||!S.id||!S.code||/^LOKAAL-/i.test(S.id)||/Onbekend speler-ID/i.test(typeof syncFout==='string'?syncFout:'');
async function uitloggen(){
  if(!uitlogStap){ uitlogStap=true; go('account'); return }
  if(serverModus()&&S&&!geenServerAccount()){ await sync(); if(syncStatus!=='ok'&&!geenServerAccount()){ melding('Je voortgang is nog niet opgeslagen op de server. Zorg voor internet en probeer het opnieuw.',5000); return } }
  uitlogStap=false; S=null; lsWeg(KEY); lsWeg(KEY+'-reserve'); lsWeg(KEY_EIGEN); go('welkom'); melding('Je bent uitgelogd.');
}

// Alles open in de docentweergave en voor een docentaccount
const allesOpen = () => !!(S&&(S.demo||S.alles||gsMaster()));   // gsMaster: master-ontwikkelaarsinlog (master.js)
const _levelOpenW=levelOpen; levelOpen=function(w,i){ return allesOpen()||_levelOpenW(w,i) };
const _toetsOpenW=toetsOpen; toetsOpen=function(w){ return allesOpen()||_toetsOpenW(w) };
function wisselDocKlas(klas){ if(!S||!S.alles) return; S.dklas=klas; bewaar(); go('account') }

function klasKnoppen(huidig, actie){
  return KLASSEN.map(k=>`<button class="knop ${k===huidig?'':'zacht'} klein" onclick="${actie}('${k}')">${esc(acKlasLabel(k))}</button>`).join(' ');
}

const _accountScherm = SCHERMEN.account;
SCHERMEN.account = function(...a){
  if(S&&S.demo) return `<div class="wrap" style="max-width:640px">${kop('Docentweergave','go(\'home\')')}
   <div class="kaart"><p style="margin-top:0">Je bekijkt de leerlingomgeving${SITE.klasWissel?` van <b>${esc(acKlasLabel(S.klas))}</b>`:''}. Alles staat open. Wat je hier oefent wordt niet opgeslagen op de server.</p>
    ${SITE.klasWissel?`<p class="zacht" style="margin-bottom:6px">Wissel van klas</p><div class="voet" style="justify-content:flex-start;gap:8px;flex-wrap:wrap;margin:0">${klasKnoppen(S.klas,'wisselDemo')}</div>`:''}
    <div class="voet" style="justify-content:flex-start;margin-top:16px"><button class="knop" onclick="stopDemo()">Stop docentweergave</button></div></div></div>`;
  let h=_accountScherm(...a); if(!S) return h;
  if(S.alles&&typeof kijkKlas==='function') h=h.replace(/(<div class="sectie">|<p class="zacht" style="font-size:13px">Versie)/, `<div class="kaart" style="border:2px solid var(--acc)"><p style="margin-top:0"><b>👩‍🏫 Docentaccount.</b> Alle levels, toetsen en casussen staan open. Je bekijkt nu <b>${esc(acKlasLabel(kijkKlas()))}</b>.</p>
    <p class="zacht" style="margin-bottom:6px">Wissel van klas</p><div class="voet" style="justify-content:flex-start;gap:8px;flex-wrap:wrap;margin:0">${klasKnoppen(kijkKlas(),'wisselDocKlas')}</div></div>$1`);
  const blok = uitlogStap
    ? `<div class="kaart" style="border:2px solid var(--fout)"><h3 style="margin-top:0">Weet je het zeker?</h3>
       ${geenServerAccount()?'<p>Dit account staat niet op de server. Na het uitloggen is de voortgang op dit apparaat weg en kun je die niet terughalen.</p>':'<p>Schrijf eerst je gegevens op. Zonder speler-ID en herstelcode kun je je voortgang niet terughalen.</p>'}
       <p style="font-size:18px">Speler-ID <b>${esc(S.id||'–')}</b> · Herstelcode <b>${esc(S.code||'–')}</b></p>
       <div class="voet" style="justify-content:flex-start;gap:8px"><button class="knop" style="background:var(--fout)" onclick="uitloggen()">Ja, uitloggen</button><button class="knop zacht" onclick="uitlogStap=false;go('account')">Annuleer</button></div></div>`
    : `<div class="kaart"><p class="zacht" style="margin-top:0">Wil iemand anders dit apparaat gebruiken? Log dan uit. Je voortgang blijft op de server bewaard.</p><button class="knop zacht" onclick="uitloggen()">Uitloggen</button></div>`;
  return h.replace(/(<p class="zacht" style="font-size:13px">Versie)/, `<div class="sectie">Uitloggen</div>${blok}$1`);
};

// docentendashboard: knop om de leerlingomgeving te bekijken (alleen na de docentcode)
const _docentSchermAc = SCHERMEN.docent;
SCHERMEN.docent = function(...a){
  let h=_docentSchermAc(...a); if(!D) return h;
  const knoppen = SITE.klasWissel ? klasKnoppen('','startDemo') : `<button class="knop zacht klein" onclick="startDemo()">Bekijk de leerlingomgeving</button>`;
  return h.replace(/<\/div>\s*$/, `<div class="kaart" style="margin-top:16px"><h3 class="zijkop" style="margin-bottom:6px">Leerlingomgeving bekijken</h3>
   <p class="zacht" style="margin:0 0 10px;font-size:15px">Laat zien wat een leerling ziet, met alles open. Een account op dit apparaat blijft bewaard en komt terug als je stopt.</p>
   <div class="voet" style="justify-content:flex-start;gap:8px;flex-wrap:wrap;margin:0">${knoppen}</div></div></div>`);
};

// in de docentweergave en voor een docentaccount: duidelijke knop bovenin
const _navAc = nav;
nav = function(...a){ _navAc(...a); const p=$('#profiel'); if(p&&S&&(S.demo||S.alles)&&p.innerHTML&&!p.querySelector('.demoWissel'))
  p.insertAdjacentHTML('afterbegin',`<button class="knop zacht klein demoWissel" style="margin-right:8px" onclick="go('account')" title="${S.demo?'Docentweergave: wisselen of stoppen':'Docentaccount'}">👩‍🏫 ${SITE.klasWissel?esc(acKlasLabel(acKijkKlas()))+' · wissel':(S.demo?'Docentweergave':'Docent')}</button>`) };

// welkomscherm: ingang voor de docent (zonder account)
const _welkomSchermAc = SCHERMEN.welkom;
SCHERMEN.welkom = function(...a){ const h=_welkomSchermAc(...a); if(h.includes("go('docent')")) return h;
  const knop='<p class="mid" style="margin-top:20px"><button class="knop zacht klein" onclick="go(\'docent\')">🔑 Docent</button></p>';
  const i=h.indexOf('<p class="zacht mid" style="font-size:14px;margin-top:24px">Tip voor de iPad');
  return i>=0 ? h.slice(0,i)+knop+h.slice(i) : h.replace(/<\/div>(\s*)$/, knop+'</div>$1') };

// ===== Master-ontwikkelaarsinlog (master.js) =====
// De maker typt zijn persoonlijke master-code in het veld Docentcode. Daarna staat op dit apparaat alles open
// (in al zijn apps op hetzelfde adres) en opent het dashboard vanzelf als de server de code kent (scripteigenschap MASTER_CODE).
let acMasterGeprobeerd=false;
const _laadDocentAc = laadDocent;
laadDocent = async function(code){
  const c = code || ($('#dCode') ? $('#dCode').value.trim() : '');
  if(!code && c && await gsMasterIn(c)){
    if(!serverModus()){ go('docent'); melding('Master-inlog staat aan: alles is open.',4000); return }
    try{ const j=await api('overzicht',{docentcode:gsMasterCode()}); try{sessionStorage.setItem(DOC_KEY,gsMasterCode())}catch(e){} toonDocent(j) }
    catch(e){ go('docent'); melding('Master-inlog staat aan: alles is open. Dashboard: '+e.message+' (zet MASTER_CODE in de scripteigenschappen van de server).',6000) }
    return;
  }
  return _laadDocentAc(code);
};
function acMasterUit(){ if(!confirm('Master-inlog op dit apparaat uitzetten? Dat geldt voor al je apps op dit apparaat.')) return; gsMasterUit(); try{ sessionStorage.removeItem(DOC_KEY) }catch(e){} D=null; go(S&&S.naam?'home':'welkom') }
const _docentSchermMa = SCHERMEN.docent;
SCHERMEN.docent = function(...a){
  // eenmalig per bezoek: met de opgeslagen master-code het dashboard vanzelf openen
  if(gsMaster()&&serverModus()&&!D&&!acMasterGeprobeerd){ acMasterGeprobeerd=true; try{ if(!sessionStorage.getItem(DOC_KEY)) sessionStorage.setItem(DOC_KEY,gsMasterCode()) }catch(e){} }
  const h=_docentSchermMa(...a); if(!gsMaster()) return h;
  const knop = S&&S.naam ? `<button class="knop zacht klein" onclick="go('home')">Naar de app</button>` : (SITE.klasWissel ? klasKnoppen('','startDemo') : `<button class="knop zacht klein" onclick="startDemo()">Bekijk de leerlingomgeving</button>`);
  return h.replace(/<\/div>\s*$/, `<div class="kaart" style="margin-top:16px;border:2px solid var(--acc)"><h3 class="zijkop" style="margin-bottom:6px">🛠 Master-inlog actief</h3>
   <p class="zacht" style="margin:0 0 10px;font-size:15px">Op dit apparaat staan alle levels, toetsen en casussen open, ook in je andere apps.</p>
   <div class="voet" style="justify-content:flex-start;gap:8px;flex-wrap:wrap;margin:0">${knop}<button class="knop zacht klein" onclick="acMasterUit()">Master-inlog uitzetten</button></div></div></div>`);
};
