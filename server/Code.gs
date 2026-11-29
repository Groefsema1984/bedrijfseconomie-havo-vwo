/**
 * Bedrijfseconomie havo/vwo oefenapp – server (Google Apps Script)
 * Bewaart de voortgang van iedere leerling centraal in deze Google Sheet.
 * Installatie: zie HANDLEIDING-DOCENT.md, stap "Server installeren".
 */
const CFG = {
  // Docentcode: zet hem bij voorkeur NIET hier, maar in Projectinstellingen > Scripteigenschappen als eigenschap
  // DOCENT_CODE. Deze repo is openbaar. De waarde hieronder geldt alleen als die eigenschap ontbreekt.
  DOCENT_CODE: 'VERANDER-MIJ',
  KLASSEN: ['H4', 'H5', 'V4', 'V5', 'V6'], // toegestane klassen (gelijk aan KLASSEN in de app; H.. = havo, V.. = vwo)
  MAX_MISLUKT: 10             // na zoveel foute herstelpogingen wordt herstellen geblokkeerd
};

const SP_KOP = ['Speler-ID', 'Naam', 'Klas', 'Herstelcode', 'Aangemaakt', 'Laatst gezien', 'Oefentijd totaal (min)',
  'Oefentijd deze week (min)', 'XP', 'Levels brons+', 'Hoofdstuktoetsen klaar', 'A Basisvaardigheden', 'B Van persoon naar rechtspersoon',
  'C Interne organisatie en personeelsbeleid', 'D Investeren en financieren', 'E Marketing', 'F Financieel beleid', 'G Verslaggeving',
  'Mislukte herstelpogingen'];
const DOMEIN_IDS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
const KOL_MISLUKT = SP_KOP.length; // laatste kolom

// ---------- Installatie ----------
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sp = blad_('Spelers', SP_KOP);
  blad_('Data', ['Speler-ID', 'Bijgewerkt', 'Staat (deel 1)', 'Staat (deel 2)', 'Staat (deel 3)', 'Staat (deel 4)']);
  blad_('Logboek', ['Tijd', 'Speler-ID', 'Naam', 'Klas', 'Actie', 'XP', 'Oefentijd (min)']);
  [sp, ss.getSheetByName('Data'), ss.getSheetByName('Logboek')].forEach(function (b) {
    const p = b.protect().setDescription('Alleen docent en script');
    p.removeEditors(p.getEditors()); if (p.canDomainEdit()) p.setDomainEdit(false);
  });
  const s1 = ss.getSheetByName('Sheet1') || ss.getSheetByName('Blad1');
  if (s1 && ss.getSheets().length > 1) ss.deleteSheet(s1);
}
function blad_(naam, kop) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let b = ss.getSheetByName(naam);
  if (!b) b = ss.insertSheet(naam);
  b.getRange(1, 1, 1, kop.length).setValues([kop]).setFontWeight('bold');
  b.setFrozenRows(1);
  return b;
}

// ---------- Web-app ----------
function doGet() { return uit_({ ok: true, app: 'bedrijfseconomie-havo-vwo' }); }
// Wachttijd na een foute code: pas na het vrijgeven van het slot, zodat andere leerlingen niet meewachten.
let WACHT_ = 0;
function docentCode_() { return PropertiesService.getScriptProperties().getProperty('DOCENT_CODE') || CFG.DOCENT_CODE; }
function eisDocent_(d) {
  if (isMaster_(d.docentcode)) return;
  const code = docentCode_();
  if (!code || code === 'VERANDER-MIJ') {
    throw new Error('Stel eerst een eigen docentcode in (Scripteigenschap DOCENT_CODE, zie de handleiding)');
  }
  if (String(d.docentcode) !== String(code)) { WACHT_ = 1500; throw new Error('Onjuiste docentcode'); }
}
/** Master-ontwikkelaarscode van de maker (scripteigenschap MASTER_CODE, in al zijn apps dezelfde). Niet ingesteld = uit. */
function isMaster_(c) {
  const m = String(PropertiesService.getScriptProperties().getProperty('MASTER_CODE') || '').trim().toLowerCase();
  return m.length >= 12 && String(c || '').trim().toLowerCase() === m;
}
function doPost(e) {
  const lock = LockService.getScriptLock(); WACHT_ = 0;
  try {
    lock.waitLock(20000);
    const d = JSON.parse(e.postData.contents);
    switch (d.actie) {
      case 'nieuw': return uit_(nieuw_(d));
      case 'herstel': return uit_(herstel_(d));
      case 'sync': return uit_(sync_(d));
      case 'overzicht': return uit_(overzicht_(d));
      case 'vraagstats': return uit_(vraagstats_());
      case 'vraagbeheer': return uit_(vraagbeheer_(d));
      case 'opdracht': return uit_(opdracht_(d));
      default: return uit_({ ok: false, fout: 'Onbekende actie' });
    }
  } catch (err) {
    return uit_({ ok: false, fout: String(err.message || err) });
  } finally { try { lock.releaseLock(); } catch (x) {} if (WACHT_) Utilities.sleep(WACHT_); }
}
function uit_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

// ---------- Acties ----------
function nieuw_(d) {
  const naam = String(d.naam || '').trim().replace(/\s+/g, ' ').slice(0, 60);
  const klas = String(d.klas || '');
  if (naam.length < 3) throw new Error('Vul je naam in');
  if (CFG.KLASSEN.indexOf(klas) < 0) throw new Error('Onbekende klas');
  const sp = sheet_('Spelers'); const ids = kolom_(sp, 1); const codes = kolom_(sp, 4).map(String);
  let id; do { id = klas.toUpperCase() + '-' + rndTekst_(4); } while (ids.indexOf(id) >= 0);
  let code; do { code = String(Math.floor(100000 + Math.random() * 900000)); } while (codes.indexOf(code) >= 0);
  const nu = new Date();
  sp.appendRow([id, naam, klas, "'" + code, nu, nu, 0, 0, 0, 0, 0].concat(DOMEIN_IDS.map(function () { return ''; }), [0]));
  log_(id, naam, klas, 'nieuw', 0, 0);
  return { ok: true, id: id, code: code };
}

function herstel_(d) {
  const r = zoek_(d.id); if (!r) throw new Error('Dit speler-ID bestaat niet. Controleer je invoer.');
  controleerCode_(r, d.code);
  const staat = leesStaat_(r.id) || {};
  staat.id = r.id; staat.code = String(d.code);
  log_(r.id, r.naam, r.klas, 'herstel', staat.xp || 0, Math.round((staat.tijd || 0) / 60));
  return { ok: true, staat: staat, opdrachten: opdrachtenVoor_(r.klas, staat.groep) };
}

function sync_(d) {
  const r = zoek_(d.id); if (!r) throw new Error('Onbekend speler-ID');
  controleerCode_(r, d.code);
  const binnen = d.staat || {};
  const oud = leesStaat_(r.id);
  const nieuw = oud ? mergeStaat_(oud, binnen) : binnen;
  nieuw.id = r.id; nieuw.naam = r.naam; nieuw.klas = r.klas; // naam en klas bepaalt de server
  nieuw.groep = groep_(nieuw.groep);                          // lesgroep kiest de leerling zelf (bijv. 5H2)
  delete nieuw.code;                                          // code niet in de data opslaan
  schrijfStaat_(r.id, nieuw);
  // samenvatting in Spelers
  const sam = samenvat_(nieuw);
  const sp = sheet_('Spelers');
  const rij = [new Date(), Math.round(sam.tijd / 60), Math.round(sam.tijdWeek / 60), sam.xp, sam.brons, sam.toetsen]
    .concat(DOMEIN_IDS.map(function (k) { return sam.dom[k]; })).map(function (x) { return x === null ? '' : x; });
  sp.getRange(r.rij, 6, 1, rij.length).setValues([rij]);
  const terug = JSON.parse(JSON.stringify(nieuw)); terug.code = String(d.code);
  return { ok: true, staat: terug, opdrachten: opdrachtenVoor_(r.klas, nieuw.groep) };
}

function overzicht_(d) {
  eisDocent_(d);
  const sp = sheet_('Spelers'); const rijen = sp.getLastRow() > 1 ? sp.getRange(2, 1, sp.getLastRow() - 1, 4).getValues() : [];
  const data = {}; const db = sheet_('Data');
  if (db.getLastRow() > 1) db.getRange(2, 1, db.getLastRow() - 1, 6).getValues().forEach(function (x) {
    try { data[x[0]] = JSON.parse(String(x[2]) + String(x[3]) + String(x[4]) + String(x[5])); } catch (e) {}
  });
  const spelers = rijen.filter(function (x) { return x[0]; }).map(function (x) {
    const s = data[x[0]] || {}; s.id = x[0]; s.naam = x[1]; s.klas = x[2];
    const sam = samenvat_(s); sam.code = String(x[3]).replace(/^'/, ''); return sam;
  });
  return { ok: true, spelers: spelers, opdrachten: alleOpdrachten_() };
}

// ---------- Vraagkwaliteit: de zelflerende vragenbank ----------
// 'vraagstats' telt per vraag alle leerlingen samen: [aantal leerlingen, goed, fout, onderscheidend vermogen, {fout antwoord: aantal}].
// Onderscheidend vermogen = score van de sterkste helft min score van de zwakste helft (op basis van al hun andere antwoorden).
// Geen namen, dus geen docentcode nodig. Wordt 15 minuten bewaard in de cache.
// 'vraagbeheer' (docentcode) zet een vraag uit ('uit'), keurt hem goed ('aan') of geeft hem terug aan de app (iets anders).
function vraagstats_() {
  const cache = CacheService.getScriptCache();
  let stats = null; try { stats = JSON.parse(cache.get('VRAAGSTATS') || 'null'); } catch (e) {}
  if (!stats) { stats = berekenVraagstats_(); try { cache.put('VRAAGSTATS', JSON.stringify(stats), 900); } catch (e) {} }
  return { ok: true, stats: stats, beheer: leesBeheer_() };
}
function berekenVraagstats_() {
  const db = sheet_('Data'); if (db.getLastRow() < 2) return {};
  const agg = {};
  db.getRange(2, 1, db.getLastRow() - 1, 6).getValues().forEach(function (x) {
    let s; try { s = JSON.parse(String(x[2]) + String(x[3]) + String(x[4]) + String(x[5])); } catch (e) { return; }
    if (!s || !s.vr || s.alles || s.klas === 'Docent' || /docent/i.test(s.naam || '')) return;
    const vr = s.vr; let G = 0, F = 0;
    Object.keys(vr).forEach(function (k) { G += vr[k].g || 0; F += vr[k].f || 0; });
    Object.keys(vr).forEach(function (k) {
      const r = vr[k], t = (r.g || 0) + (r.f || 0); if (!t) return;
      const a = agg[k] || (agg[k] = { n: 0, g: 0, f: 0, l: [], w: {} }); a.n++; a.g += r.g || 0; a.f += r.f || 0;
      const rg = G - (r.g || 0), rf = F - (r.f || 0); if (rg + rf) a.l.push([rg / (rg + rf), (r.g || 0) / t]);
      Object.keys(r.w || {}).forEach(function (o) { a.w[o] = (a.w[o] || 0) + r.w[o]; });
    });
  });
  const uit = {};
  Object.keys(agg).forEach(function (k) {
    const a = agg[k]; let disc = null;
    if (a.l.length >= 4) {
      a.l.sort(function (x, y) { return x[0] - y[0]; }); const h = Math.floor(a.l.length / 2);
      const gem = function (r) { return r.reduce(function (s, x) { return s + x[1]; }, 0) / r.length; };
      disc = Math.round((gem(a.l.slice(-h)) - gem(a.l.slice(0, h))) * 100) / 100;
    }
    uit[k] = Object.keys(a.w).length ? [a.n, a.g, a.f, disc, a.w] : [a.n, a.g, a.f, disc];
  });
  return uit;
}
function leesBeheer_() {
  const p = PropertiesService.getScriptProperties().getProperties(); const o = {};
  Object.keys(p).forEach(function (k) { if (k.indexOf('VB:') === 0) o[k.slice(3)] = p[k]; });
  return o;
}
function vraagbeheer_(d) {
  eisDocent_(d);
  const id = String(d.id || '').slice(0, 120); if (!id) throw new Error('Geen vraag gekozen');
  const props = PropertiesService.getScriptProperties();
  if (d.status === 'uit' || d.status === 'aan') props.setProperty('VB:' + id, d.status); else props.deleteProperty('VB:' + id);
  return { ok: true, beheer: leesBeheer_() };
}

// ---------- Opslag ----------
function sheet_(n) { return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(n); }
function kolom_(b, k) { return b.getLastRow() > 1 ? b.getRange(2, k, b.getLastRow() - 1, 1).getValues().map(function (r) { return r[0]; }) : []; }
function zoek_(id) {
  id = String(id || '').toUpperCase(); if (!id) return null;
  const sp = sheet_('Spelers'); const ids = kolom_(sp, 1); const i = ids.map(function (x) { return String(x).toUpperCase(); }).indexOf(id); if (i < 0) return null;
  const rij = i + 2; const v = sp.getRange(rij, 1, 1, KOL_MISLUKT).getValues()[0];
  return { rij: rij, id: String(v[0]), naam: v[1], klas: v[2], code: String(v[3]).replace(/^'/, ''), mislukt: Number(v[KOL_MISLUKT - 1]) || 0 };
}
function controleerCode_(r, code) {
  const sp = sheet_('Spelers');
  if (r.mislukt >= CFG.MAX_MISLUKT) throw new Error('Te veel foute pogingen. Vraag je docent om je account vrij te geven.');
  if (String(code) !== r.code) {
    sp.getRange(r.rij, KOL_MISLUKT).setValue(r.mislukt + 1); WACHT_ = 1000;
    throw new Error('De herstelcode klopt niet.');
  }
  if (r.mislukt) sp.getRange(r.rij, KOL_MISLUKT).setValue(0);
}
function leesStaat_(id) {
  const db = sheet_('Data'); const ids = kolom_(db, 1); const i = ids.map(function (x) { return String(x).toUpperCase(); }).indexOf(id); if (i < 0) return null;
  const v = db.getRange(i + 2, 3, 1, 4).getValues()[0];
  try { return JSON.parse(v.join('')); } catch (e) { return null; }
}
function schrijfStaat_(id, staat) {
  const db = sheet_('Data'); const ids = kolom_(db, 1); let i = ids.indexOf(id);
  const json = JSON.stringify(staat); const N = 45000; const delen = [];
  for (let k = 0; k < 4; k++) delen.push(json.slice(k * N, (k + 1) * N));
  if (json.length > 4 * N) throw new Error('Voortgang te groot om op te slaan');
  const rij = [id, new Date()].concat(delen);
  if (i < 0) db.appendRow(rij); else db.getRange(i + 2, 1, 1, 6).setValues([rij]);
}
function log_(id, naam, klas, actie, xp, min) { sheet_('Logboek').appendRow([new Date(), id, naam, klas, actie, xp, min]); }
function rndTekst_(n) { const t = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < n; i++) s += t[Math.floor(Math.random() * t.length)]; return s; }

// ---------- Samenvoegen (zelfde regels als in de app: voortgang kan alleen groeien) ----------
const UNION = { kaarten: 1, badges: 1, gekocht: 1 };
function merge_(a, b) {
  if (a === undefined || a === null) return b; if (b === undefined || b === null) return a;
  if (typeof a === 'number' && typeof b === 'number') return Math.max(a, b);
  if (Array.isArray(a) && Array.isArray(b)) return b;
  if (typeof a === 'object' && typeof b === 'object') {
    const o = {}; const ks = Object.keys(a).concat(Object.keys(b));
    ks.forEach(function (k) {
      if (k in o) return;
      if (UNION[k] && Array.isArray(a[k]) && Array.isArray(b[k])) { const u = a[k].slice(); b[k].forEach(function (x) { if (u.indexOf(x) < 0) u.push(x); }); o[k] = u; }
      else if (k === 'et') o[k] = mergeEt_(a[k], b[k]);
      else o[k] = merge_(a[k], b[k]);
    });
    return o;
  }
  return b;
}
function mergeEt_(a, b) {
  a = a || {}; b = b || {}; const o = {};
  Object.keys(a).concat(Object.keys(b)).forEach(function (k) { const x = a[k] || { n: 0, r: [] }, y = b[k] || { n: 0, r: [] }; o[k] = (y.n >= x.n) ? y : x; });
  return o;
}
function mergeStaat_(p, q) {
  const xy = (p.upd || 0) <= (q.upd || 0) ? [p, q] : [q, p];
  const m = merge_(xy[0], xy[1]); m.upd = Math.max(xy[0].upd || 0, xy[1].upd || 0); return m;
}

// ---------- Samenvatting voor docent ----------
function weekId_(d) {
  d = d || new Date(); const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dn = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - dn); const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return t.getUTCFullYear() + '-W' + ('0' + Math.ceil(((t - y) / 864e5 + 1) / 7)).slice(-2);
}
// onderwerpcodes beginnen met de domeinletter ('D.elas'), examenvragen met 'EX.' ('EX.D')
function etDomein_(k) { const d = k.indexOf('EX.') === 0 ? k.slice(3, 4) : k.split('.')[0]; return DOMEIN_IDS.indexOf(d) >= 0 ? d : null; }
function samenvat_(s) {
  const per = {}; DOMEIN_IDS.forEach(function (d) { per[d] = []; });
  const et = s.et || {};
  Object.keys(et).forEach(function (k) {
    const r = et[k].r || []; if (r.length < 3) return; let a = 0, w = 0;
    r.forEach(function (x, i) { a += x * (i + 1); w += i + 1; });
    const d = etDomein_(k); if (d) per[d].push(Math.round(a / w * 100));
  });
  const dom = {}; DOMEIN_IDS.forEach(function (d) { const l = per[d]; dom[d] = l.length ? Math.round(l.reduce(function (x, y) { return x + y; }, 0) / l.length) : null; });
  const fout = {}; Object.keys(s.vr || {}).forEach(function (k) { if (s.vr[k].f) fout[k] = s.vr[k].f; });
  const lv = s.lv || {}; const toets = s.toets || {};
  return { id: s.id, naam: s.naam, klas: s.klas, groep: s.groep || '', laatst: s.upd || 0, tijd: s.tijd || 0, tijdWeek: (s.week || {})[weekId_()] || 0,
    xp: s.xp || 0, lv: lv, toets: toets, dom: dom, fout: fout, et: et,
    vr: s.vr || {}, week: s.week || {}, dag: s.dag || {}, nk: (s.kaarten || []).length, badges: s.badges || [],
    sprint: s.sprint || null, pt: s.pt || {}, exr: s.exr || {}, herhaal: (s.herhaal || []).length, aangemaakt: s.aangemaakt || 0, munten: (s.mVerd || 0) - (s.mUit || 0),
    brons: Object.keys(lv).filter(function (k) { return lv[k].best >= 6; }).length,
    toetsen: Object.keys(toets).filter(function (k) { return toets[k].klaar; }).length };
}

// ---------- Opdrachten (huiswerk met deadline) ----------
// Een opdracht staat als Scripteigenschap 'OP:<id>' met JSON: {id, titel, klas, groep, w, lv, eis, deadline, gemaakt}.
// klas = 'H5' enz. of 'alle'; groep = '' (hele klas) of een lesgroep zoals '5H2'; w = wereld-id (hoofdstuk);
// lv = lijst level-ids ([] = alle levels van het hoofdstuk); eis = 'brons' (alle levels brons of beter) of 'toets' (eindtoets gehaald).
function groep_(g) { return String(g || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12); }
function alleOpdrachten_() {
  const p = PropertiesService.getScriptProperties().getProperties(); const o = [];
  Object.keys(p).forEach(function (k) { if (k.indexOf('OP:') === 0) { try { o.push(JSON.parse(p[k])); } catch (e) {} } });
  return o.sort(function (a, b) { return String(a.deadline).localeCompare(String(b.deadline)); });
}
function opdrachtenVoor_(klas, groep) {
  groep = groep_(groep);
  return alleOpdrachten_().filter(function (o) {
    return (o.klas === 'alle' || o.klas === klas) && (!o.groep || o.groep === groep);
  });
}
function opdracht_(d) {
  eisDocent_(d);
  const props = PropertiesService.getScriptProperties();
  if (d.wis) { props.deleteProperty('OP:' + String(d.wis).slice(0, 40)); return { ok: true, opdrachten: alleOpdrachten_() }; }
  const o = d.opdracht || {};
  const klas = o.klas === 'alle' || CFG.KLASSEN.indexOf(o.klas) >= 0 ? o.klas : null; if (!klas) throw new Error('Kies een klas');
  if (!/^[a-z]{1,2}\d{1,2}$/.test(String(o.w || ''))) throw new Error('Kies een hoofdstuk');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(o.deadline || ''))) throw new Error('Kies een deadline');
  const id = /^[A-Za-z0-9]{4,40}$/.test(String(o.id || '')) ? String(o.id) : rndTekst_(8);
  const op = { id: id, titel: String(o.titel || '').slice(0, 80), klas: klas, groep: groep_(o.groep), w: String(o.w),
    lv: (Array.isArray(o.lv) ? o.lv : []).slice(0, 40).map(function (x) { return String(x).slice(0, 40); }),
    eis: o.eis === 'toets' ? 'toets' : 'brons', deadline: String(o.deadline), gemaakt: o.gemaakt || Date.now() };
  props.setProperty('OP:' + id, JSON.stringify(op));
  return { ok: true, opdrachten: alleOpdrachten_() };
}

// ---------- Onderhoud: logboek archiveren ----------
// Verplaatst regels ouder dan 90 dagen uit 'Logboek' naar een apart archiefbestand op je Drive, zodat deze Sheet snel blijft.
// Eenmalig draaien: installeerOnderhoud() (maakt een maandelijkse trigger). Handmatig kan ook: archiveerLogboek().
function archiveerLogboek() {
  const lb = sheet_('Logboek'); const n = lb.getLastRow() - 1; if (n < 1) return 0;
  const grens = new Date(Date.now() - 90 * 864e5);
  const rijen = lb.getRange(2, 1, n, 7).getValues();
  let k = 0; while (k < rijen.length && rijen[k][0] instanceof Date && rijen[k][0] < grens) k++;
  if (!k) return 0;
  const props = PropertiesService.getScriptProperties(); let id = props.getProperty('ARCHIEF_ID'); let ar;
  try { ar = id ? SpreadsheetApp.openById(id) : null; } catch (e) { ar = null; }
  if (!ar) { ar = SpreadsheetApp.create('Bedrijfseconomie app - logboekarchief'); props.setProperty('ARCHIEF_ID', ar.getId());
    ar.getSheets()[0].getRange(1, 1, 1, 7).setValues([['Tijd', 'Speler-ID', 'Naam', 'Klas', 'Actie', 'XP', 'Oefentijd (min)']]).setFontWeight('bold'); }
  const b = ar.getSheets()[0]; b.getRange(b.getLastRow() + 1, 1, k, 7).setValues(rijen.slice(0, k));
  lb.deleteRows(2, k);
  return k;
}
function installeerOnderhoud() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'archiveerLogboek') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('archiveerLogboek').timeBased().onMonthDay(1).atHour(3).create();
}
