// ===== Zelflerende vragenbank =====
// De app houdt per vraag bij hoe hij loopt bij alle leerlingen samen (server-actie 'vraagstats') en stuurt daarop bij:
//  - verdachte vragen (niet beter dan gokken, sterke leerlingen doen het slechter, of een fout antwoord dat vaker gekozen wordt
//    dan het goede) komen in levels pas als laatste aan de beurt; er komt een vervanger voor in de plaats;
//  - vragen die de docent uitzet (dashboard, tab Vraagkwaliteit) worden nergens meer gebruikt;
//  - vragen die de docent goedkeurt worden nooit automatisch weggezet;
//  - een verbeterde versie van een vraag (VERBETERD in data-verbeterd.js) vervangt de oude vraag; hij krijgt een nieuw id,
//    zodat zijn cijfers opnieuw beginnen.
// Vervangers: eerst de verbeterde versie, dan een nieuw gemaakte begripsvraag (uit de begrippenlijst van het hoofdstuk),
// dan een andere vraag over hetzelfde onderwerp die goed loopt, dan een rekensom met wisselende getallen.
// Per leerling wordt bij meerkeuzevragen ook bijgehouden welk fout antwoord gekozen is (S.vr[id].w), zodat zwakke afleiders zichtbaar worden.

const VK = { MIN_N: 6, MARGE: 0.10, MAKKELIJK: 0.97, MIN_N_MAKKELIJK: 10, VERS_MS: 3 * 3600e3 };
const VK_KEY = KEY + '-vstat';
let VSTAT = { s: {}, b: {}, t: 0 };
try { const x = JSON.parse(localStorage.getItem(VK_KEY) || 'null'); if (x && x.s) VSTAT = x } catch (e) {}

// alle vragen zoals ze in de bron staan (ook uitgezette), voor het dashboard
const VK_ALLE = {};
(function () { for (const w in LEVELS) for (const l of LEVELS[w]) for (const v of l.vragen) VK_ALLE[v.id] = Object.assign({ w, l: l.id, lniv: l.niv }, v) })();
if (typeof EXAMEN !== 'undefined') EXAMEN.vragen.forEach(v => { VK_ALLE[v.id] = Object.assign({ w: 'ex' }, v) });
const _vraagByIdVK = vraagById;
vraagById = function (id) { return _vraagByIdVK(id) || VK_ALLE[id] };

// ---------- verbeterde versies en uitgezette vragen in de levels verwerken ----------
const VB_VERBETERD = (typeof VERBETERD !== 'undefined') ? VERBETERD : {};
function vkPasToe() {
  for (const w in LEVELS) for (const l of LEVELS[w]) {
    if (!l._bron) l._bron = l.vragen.slice();
    l.vragen = l._bron.map(v => VB_VERBETERD[v.id] ? Object.assign({ was: v.id, b: v.b, e: v.e, niv: v.niv, lg: v.lg }, VB_VERBETERD[v.id]) : v)
      .filter(v => VSTAT.b[v.id] !== 'uit');
    // een level houdt altijd minstens één vraag, anders valt het weg
    if (!l.vragen.length && l._bron.length && !(l.gens || []).length) l.vragen = l._bron.slice(0, 1);
  }
  Object.entries(VB_VERBETERD).forEach(([oud, v]) => { VK_ALLE[v.id] = Object.assign({}, VK_ALLE[oud] || {}, v, { was: oud }) });
  if (typeof _vmap !== 'undefined') _vmap = null;
}
vkPasToe();

async function haalVraagStats(force) {
  if (!serverModus()) return;
  if (!force && Date.now() - (VSTAT.t || 0) < VK.VERS_MS) return;
  try {
    const j = await api('vraagstats', {});
    VSTAT = { s: j.stats || {}, b: j.beheer || {}, t: Date.now() };
    try { localStorage.setItem(VK_KEY, JSON.stringify(VSTAT)) } catch (e) {}
    vkPasToe();
  } catch (e) { /* oudere server zonder vraagstats: alles blijft zoals het was */ }
}
setTimeout(() => haalVraagStats(), 6000);

// ---------- kwaliteit van één vraag ----------
function vkKans(v) {
  if ((v.t === 'mc' || v.t === 'ex') && v.o) return 1 / v.o.length;
  if (v.t === 'wo') return 0.5;
  if (v.t === 'koppel') return 0.15;
  return 0.05;
}
// stats-rij: [aantal leerlingen, goed, fout, onderscheidend vermogen of null, {foutOptie: aantal}]
function vkCijfers(id, bron) {
  const s = (bron || VSTAT.s)[id]; if (!s) return null;
  const [n, g, f, disc, w] = s; const tot = g + f; if (!tot) return null;
  return { n, g, f, tot, p: g / tot, disc: disc == null ? null : disc, w: w || {} };
}
function vraagKwaliteit(v, bron) {
  const b = VSTAT.b[v.id];
  if (b === 'uit') return { st: 'uit', reden: 'Uitgezet door de docent' };
  if (VB_VERBETERD[v.id]) return { st: 'uit', reden: 'Vervangen door een verbeterde versie' };
  const c = vkCijfers(v.id, bron);
  if (!c) return { st: 'nieuw' };
  if (b === 'aan') return Object.assign({ st: 'goedgekeurd' }, c);
  if (v.t === 'open' && !v.gaps) return Object.assign({ st: 'ok' }, c); // zelf nakijken: cijfers zeggen weinig over de vraag
  let reden = null;
  if (c.n >= VK.MIN_N) {
    const kans = vkKans(v);
    const topFout = Object.entries(c.w).sort((a, b) => b[1] - a[1])[0];
    if (c.p < kans + VK.MARGE) reden = `Niet beter dan gokken (${Math.round(c.p * 100)}% goed, gokken geeft ${Math.round(kans * 100)}%)`;
    else if (c.disc != null && c.disc <= -0.2 && c.p < 0.6) reden = 'Sterke leerlingen maken deze vraag slechter dan zwakke: waarschijnlijk onduidelijk of dubbelzinnig';
    else if (topFout && v.o && topFout[1] > c.g) reden = `Het foute antwoord "${v.o[+topFout[0]]}" wordt vaker gekozen dan het goede`;
  }
  if (reden) return Object.assign({ st: 'verdacht', reden }, c);
  if (c.n >= VK.MIN_N_MAKKELIJK && c.p >= VK.MAKKELIJK) return Object.assign({ st: 'makkelijk', reden: 'Vrijwel iedereen heeft hem goed' }, c);
  return Object.assign({ st: 'ok' }, c);
}

// ---------- vervangers maken ----------
function vkBegripVariant(v) {
  const W = LEVELS[v.w]; const lijst = W && W.begrippen; if (!v.b || !lijst || !lijst[v.b]) return null;
  const anderen = shuffle(Object.keys(lijst).filter(k => k !== v.b && lijst[k] !== lijst[v.b])).slice(0, 3);
  if (anderen.length < 3) return null;
  const omgekeerd = /hoort bij deze omschrijving/i.test(v.q || '');
  const id = 'var.' + v.id + (omgekeerd ? '.o' : '.b');
  const q = omgekeerd ? `Welke omschrijving hoort bij het begrip "${v.b}"?` : `Welk begrip hoort bij deze omschrijving?\n"${lijst[v.b]}"`;
  const o = omgekeerd ? [lijst[v.b]].concat(anderen.map(k => lijst[k])) : [v.b].concat(anderen);
  if (VSTAT.b[id] === 'uit') return null;
  return { id, t: 'mc', q, o, a: 0, b: v.b, e: v.e, u: `${v.b}: ${lijst[v.b]}`, gen: true, variant: v.id };
}
// 'Opnieuw' na een ronde maakt foute rekensommen opnieuw met maakGen(id zonder 'gen.'); dat moet ook voor vervangvragen werken
const _maakGenVK = maakGen;
maakGen = function (naam) {
  if (!GENS[naam] && /\.[ob]$/.test(naam)) { const v = VK_ALLE[naam.slice(0, -2)]; const x = v && vkBegripVariant(v); if (x) return x }
  return _maakGenVK(naam);
};
function vkVervangers(l, weg, nodig, alGekozen) {
  const uit = []; const gebruikt = new Set(alGekozen.concat(weg).map(v => v.id));
  const bruikbaar = y => y && y.w !== 'ex' && y.t !== 'open' && !gebruikt.has(y.id) && (typeof vrNiv !== 'function' || vrNiv(y)) && ['ok', 'goedgekeurd', 'nieuw'].includes(vraagKwaliteit(y).st);
  for (const v of weg) {
    if (uit.length >= nodig) break;
    const w = (VK_ALLE[v.id] || {}).w;
    const x = vkBegripVariant(Object.assign({}, v, { w }));
    if (x && !gebruikt.has(x.id)) { uit.push(x); gebruikt.add(x.id); continue }
    // anders: een vraag over hetzelfde begrip of onderwerp (eerst in hetzelfde domein/hoofdstuk) die goed loopt
    const alle = Object.values(VK_ALLE).filter(y => y.w === w);
    const ander = alle.find(y => v.b && y.b === v.b && bruikbaar(y)) || alle.find(y => v.e && y.e === v.e && bruikbaar(y));
    if (ander) { uit.push(ander); gebruikt.add(ander.id); continue }
    if ((l.gens || []).length) { const g = maakGen(pick(l.gens)); uit.push(g) }
  }
  return uit;
}

// ---------- vragen kiezen voor een level ----------
const _vragenVoorLevelVK = vragenVoorLevel;
vragenVoorLevel = function (l) {
  if (!l || !l.vragen || !l.vragen.length) return _vragenVoorLevelVK(l);
  const goed = [], verdacht = [];
  l.vragen.forEach(v => { const k = vraagKwaliteit(v).st; (k === 'verdacht' ? verdacht : goed).push(v) });
  if (!verdacht.length) return _vragenVoorLevelVK(l);
  const nodig = Math.max(0, Math.min(VRAGEN_PER_LEVEL, l.vragen.length) - goed.length);
  const extra = nodig ? vkVervangers(l, verdacht, nodig, goed) : [];
  // te weinig vervangers: dan toch (een deel van) de verdachte vragen, achteraan in de rij
  const aanvul = shuffle(verdacht).slice(0, Math.max(0, nodig - extra.length));
  return _vragenVoorLevelVK(Object.assign({}, l, { vragen: goed.concat(extra, aanvul) }));
};

// ---------- gekozen fout antwoord onthouden ----------
const _registreerVK = registreer;
registreer = function (v, goed) {
  const r = _registreerVK(v, goed);
  try {
    if (!goed && !v.gen && (v.t === 'mc' || v.t === 'ex') && Number.isInteger(antw) && S.vr[v.id]) {
      const w = S.vr[v.id].w || (S.vr[v.id].w = {}); w[antw] = (w[antw] || 0) + 1;
    }
  } catch (e) {}
  return r;
};

// ---------- docentendashboard: tab Vraagkwaliteit ----------
let vkFilter = 'aandacht', vkWereld = 'alle', vkBezig = false;
// cijfers uit de opgehaalde leerlingen, voor als de server nog geen vraagstats heeft
function vkUitSpelers(sp) {
  const agg = {};
  sp.forEach(s => {
    const vr = s.vr || {}; let G = 0, F = 0; Object.values(vr).forEach(r => { G += r.g || 0; F += r.f || 0 });
    Object.entries(vr).forEach(([k, r]) => {
      const t = (r.g || 0) + (r.f || 0); if (!t) return;
      const a = agg[k] || (agg[k] = { n: 0, g: 0, f: 0, l: [], w: {} }); a.n++; a.g += r.g || 0; a.f += r.f || 0;
      const rg = G - (r.g || 0), rf = F - (r.f || 0); if (rg + rf) a.l.push([rg / (rg + rf), (r.g || 0) / t]);
      Object.entries(r.w || {}).forEach(([o, c]) => { a.w[o] = (a.w[o] || 0) + c });
    });
  });
  const uit = {};
  Object.entries(agg).forEach(([k, a]) => {
    let disc = null; if (a.l.length >= 4) { a.l.sort((x, y) => x[0] - y[0]); const h = Math.floor(a.l.length / 2); const m = r => r.reduce((s, x) => s + x[1], 0) / r.length; disc = Math.round((m(a.l.slice(-h)) - m(a.l.slice(0, h))) * 100) / 100 }
    uit[k] = [a.n, a.g, a.f, disc, a.w];
  });
  return uit;
}
async function vkZet(id, status) {
  if (vkBezig) return; let c = ''; try { c = sessionStorage.getItem(DOC_KEY) || '' } catch (e) {}
  if (!serverModus()) { melding('Dit werkt alleen met de server'); return }
  vkBezig = true;
  try { const j = await api('vraagbeheer', { docentcode: c, id, status }); VSTAT.b = j.beheer || {}; try { localStorage.setItem(VK_KEY, JSON.stringify(VSTAT)) } catch (e) {} vkPasToe();
    melding(status === 'uit' ? 'Vraag uitgezet' : status === 'aan' ? 'Vraag goedgekeurd' : 'Automatisch beheer staat weer aan') }
  catch (e) { melding(/Onbekende actie/.test(e.message) ? 'Zet eerst de nieuwe server-code (Code.gs) live' : e.message) }
  vkBezig = false; tekenDocent();
}
function dKwaliteit(sp) {
  if (!dKwaliteit._gehaald) { dKwaliteit._gehaald = true; haalVraagStats(true).then(() => { if (dTab === 'kwaliteit') tekenDocent() }) }
  const serverStats = VSTAT.t && Object.keys(VSTAT.s).length;
  const bron = serverStats ? VSTAT.s : vkUitSpelers(sp);
  const ids = new Set(Object.keys(bron).filter(k => !k.startsWith('gen.') && !k.startsWith('var.')).concat(Object.keys(VSTAT.b)));
  const rij = [...ids].map(id => { const v = VK_ALLE[id]; return v ? { v, k: vraagKwaliteit(v, bron) } : null }).filter(Boolean)
    .filter(x => vkWereld === 'alle' || x.v.w === vkWereld);
  const groep = { aandacht: rij.filter(x => x.k.st === 'verdacht'), uit: rij.filter(x => x.k.st === 'uit'), makkelijk: rij.filter(x => x.k.st === 'makkelijk'),
    goed: rij.filter(x => x.k.st === 'goedgekeurd'), alle: rij.filter(x => x.k.tot) };
  groep.alle.sort((a, b) => a.k.p - b.k.p); groep.aandacht.sort((a, b) => a.k.p - b.k.p);
  const varianten = Object.keys(bron).filter(k => k.startsWith('var.')).map(k => ({ k, c: vkCijfers(k, bron), orig: VK_ALLE[k.slice(4).replace(/\.[ob]$/, '')] })).filter(x => x.c && x.orig);
  const pct = x => x == null ? '–' : Math.round(x * 100) + '%';
  const knop = (id, st, t) => `<button class="knop zacht" style="min-height:36px;padding:4px 10px;font-size:13px" onclick="vkZet('${esc(id)}','${st}')">${t}</button>`;
  const kaart = x => {
    const v = x.v, k = x.k; const fout = Object.entries(k.w || {}).sort((a, b) => b[1] - a[1]).slice(0, 2).filter(() => v.o);
    const plek = v.w === 'ex' ? `Examen ${v.jaar || ''} tv${v.tv || ''} vraag ${v.nr || ''}` : ((WERELDEN.find(w => w.id === v.w) || {}).naam || '') + (v.l ? ' · ' + v.l : '');
    return `<div class="rij" style="display:block"><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
      <b style="min-width:52px;color:${kleurScore(k.p == null ? null : Math.round(k.p * 100))}">${pct(k.p)} goed</b>
      <span class="zacht" style="font-size:13px">${k.n || 0} lln · ${k.tot || 0} pogingen${k.disc != null ? ' · onderscheidend ' + (k.disc > 0 ? '+' : '') + k.disc : ''}</span>
      <span style="flex:1"></span>
      ${k.st === 'uit' && !VB_VERBETERD[v.id] ? knop(v.id, 'auto', 'Weer aanzetten') : ''}
      ${k.st !== 'uit' ? knop(v.id, 'uit', 'Uitzetten') : ''}
      ${k.st === 'verdacht' || k.st === 'makkelijk' ? knop(v.id, 'aan', 'Vraag is goed') : ''}
      ${k.st === 'goedgekeurd' ? knop(v.id, 'auto', 'Weer automatisch') : ''}</div>
      <div style="margin-top:4px">${esc(v.q || '')}</div>
      <div class="zacht" style="font-size:14px">Juist: ${esc(juistTekst(v) || '')} · ${esc(plek)} · <code>${esc(v.id)}</code></div>
      ${fout.length ? `<div class="zacht" style="font-size:14px">Vaakst gekozen fout: ${fout.map(([o, c]) => `"${esc(v.o[+o] || '?')}" (${c}×)`).join(', ')}</div>` : ''}
      ${k.reden ? `<div style="font-size:14px;margin-top:2px">⚠️ ${esc(k.reden)}</div>` : ''}</div>`;
  };
  const tabs = [['aandacht', `Verdacht (${groep.aandacht.length})`], ['uit', `Uitgezet (${groep.uit.length})`], ['makkelijk', `Te makkelijk (${groep.makkelijk.length})`], ['goed', `Goedgekeurd (${groep.goed.length})`], ['alle', 'Alle vragen']];
  const lijst = groep[vkFilter] || [];
  return `<div class="kaart"><b>Zelflerende vragenbank</b>
    <p class="zacht" style="font-size:14px;margin:6px 0 0">De app kijkt hoe elke vraag loopt bij alle leerlingen samen. Een <b>verdachte</b> vraag (niet beter dan gokken, sterke leerlingen doen het slechter, of een fout antwoord wordt vaker gekozen dan het goede) komt in levels pas als laatste aan de beurt; er komt een vervanger voor in de plaats. Vanaf ${VK.MIN_N} leerlingen per vraag. Zet een vraag <b>uit</b> en hij wordt nergens meer gebruikt. Keur hem goed en de app laat hem met rust.
    ${serverStats ? `Cijfers van alle leerlingen, bijgewerkt ${new Date(VSTAT.t).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })}.` : 'Cijfers berekend uit de opgehaalde leerlingen (de server-code is nog niet bijgewerkt, dus leerlingen merken hier nog niets van).'}</p></div>
    <div class="voet" style="justify-content:flex-start;margin:10px 0;flex-wrap:wrap">
    <select style="max-width:260px" onchange="vkWereld=this.value;tekenDocent()"><option value="alle">Alle onderdelen</option>${WERELDEN.map(w => `<option value="${w.id}" ${w.id === vkWereld ? 'selected' : ''}>${esc((w.nr ? w.nr + ' ' : '') + w.naam)}</option>`).join('')}<option value="ex" ${vkWereld === 'ex' ? 'selected' : ''}>Examenvragen</option></select>
    ${tabs.map(([k, t]) => `<button class="knop ${vkFilter === k ? '' : 'zacht'}" style="min-height:40px;padding:6px 12px" onclick="vkFilter='${k}';tekenDocent()">${t}</button>`).join('')}</div>
    <div class="kaart">${lijst.length ? lijst.slice(0, 60).map(kaart).join('') : '<p class="zacht" style="margin:0">Geen vragen in deze lijst.</p>'}${lijst.length > 60 ? `<p class="zacht">… en nog ${lijst.length - 60}.</p>` : ''}</div>
    ${varianten.length ? `<div class="sectie">Nieuw gemaakte vervangvragen</div><div class="kaart">${varianten.map(x => `<div class="rij"><b style="min-width:52px">${pct(x.c.p)} goed</b><span style="flex:1;font-size:14px">Variant van: ${esc(x.orig.q || '')}</span><span class="zacht" style="font-size:13px">${x.c.tot} pogingen · origineel ${pct((vkCijfers(x.orig.id, bron) || {}).p)}</span></div>`).join('')}</div>` : ''}`;
}
