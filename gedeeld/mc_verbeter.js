// ===== Meerkeuzevragen: nieuwe antwoordopties doorvoeren als verbeterde versie =====
// Gebruik (vanuit de map van een site, na python3 src/build.py):
//   node gedeeld/mc_verbeter.js lijst                 toont de vragen waarbij het goede antwoord opvalt door de lengte (JSON)
//   node gedeeld/mc_verbeter.js zet <opties.json>      zet nieuwe opties in src/data-verbeterd.js
// opties.json = { "vraag-id": ["optie 0", "optie 1", ...] } in dezelfde volgorde als nu, dus het goede antwoord blijft op dezelfde plek.
// Elke aangepaste vraag krijgt een nieuw id (oud id + '~2'), zodat de cijfers in Vraagkwaliteit opnieuw beginnen.
const fs = require('fs'), vm = require('vm'), path = require('path');
const html = fs.readFileSync('index.html', 'utf8');
const js = html.split('<script>').slice(1).map(s => s.split('</script>')[0]).join('\n').replace(/\nstart\(\);\s*$/, '\n');
const el = () => ({ addEventListener(){}, insertAdjacentHTML(){}, querySelector(){ return null }, style:{}, classList:{ add(){}, remove(){}, toggle(){} } });
const ls = {};
const ctx = { console, URL, localStorage:{ getItem:k=>ls[k]??null, setItem:(k,v)=>ls[k]=String(v), removeItem:k=>delete ls[k] },
  document:{ addEventListener(){}, querySelector(){ return null }, querySelectorAll(){ return [] }, getElementById(){ return null }, createElement:el, body:el(), documentElement:el(), visibilityState:'visible' },
  location:{ protocol:'file:', href:'file:///x', search:'' }, setInterval(){}, setTimeout(){}, clearTimeout(){}, fetch:async()=>({ ok:false }), navigator:{} };
ctx.window = ctx; ctx.addEventListener = () => {}; vm.createContext(ctx); vm.runInContext(js, ctx);
const len = s => String(s).replace(/<[^>]+>/g, '').length;
// bronvragen (zoals ze in de data staan, zonder eerdere verbetering)
const bron = {}; vm.runInContext(`for(const w in LEVELS) for(const l of LEVELS[w]) for(const v of (l._bron||l.vragen)) this.__b=(this.__b||[]).concat([v])`, ctx);
(ctx.__b || []).forEach(v => { bron[v.id] = v });
const VB = vm.runInContext('typeof VERBETERD!=="undefined"?VERBETERD:{}', ctx);

const [cmd, arg] = process.argv.slice(2);
if (cmd === 'lijst') {
  const uit = vm.runInContext('alleVragen()', ctx).filter(v => v.t === 'mc' && Array.isArray(v.o) && v.o.length >= 3 && v.w !== 'ex').filter(v => {
    const L = v.o.map(len), g = L[v.a], mx = Math.max(...L.filter((_, i) => i !== v.a)); return g >= mx * 1.3 && g - mx >= 8 })
    .map(v => ({ id: v.was || v.id, q: v.q, o: v.o, a: v.a }));
  console.log(JSON.stringify(uit, null, 1));
} else if (cmd === 'zet' && arg) {
  const fix = JSON.parse(fs.readFileSync(arg, 'utf8')); const regels = []; let n = 0;
  for (const [id, o] of Object.entries(fix)) {
    const oud = VB[id] ? Object.assign({}, bron[id] || {}, VB[id]) : bron[id];
    if (!oud) { console.error('overgeslagen (niet gevonden):', id); continue }
    if (!Array.isArray(o) || o.length !== oud.o.length) { console.error('overgeslagen (aantal opties klopt niet):', id); continue }
    if (VB[id]) { console.error('overgeslagen (heeft al een verbeterde versie, pas die met de hand aan):', id); continue }
    const nieuw = {}; for (const [k, v] of Object.entries(oud)) if (!['w', 'l', 'lniv', 'was', '_mix'].includes(k)) nieuw[k] = v;
    nieuw.id = id + '~2'; nieuw.o = o;
    regels.push(`  ${JSON.stringify(id)}: ${JSON.stringify(nieuw)},`); n++;
  }
  const p = path.join('src', 'data-verbeterd.js');
  fs.appendFileSync(p, `\n// ${new Date().toISOString().slice(0, 10)}: antwoordopties even lang gemaakt (het goede antwoord viel op doordat het veel langer was)\nObject.assign(VERBETERD, {\n${regels.join('\n')}\n});\n`);
  console.log(n + ' vragen bijgewerkt in ' + p);
} else console.log('Gebruik: node gedeeld/mc_verbeter.js lijst | zet <opties.json>');
