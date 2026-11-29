# ===== Gedeelde bouwstap voor alle oefensites =====
# Elke site heeft een eigen src/build.py met de lijst van eigen bestanden. Die roept bouw() aan.
# bouw() plakt de eigen bestanden en daarna de gedeelde modules (map gedeeld/) achter elkaar in index.html,
# zet een bouwnummer in de pagina en schrijft version.json (voor automatisch bijwerken, gedeeld/update.js).
import os, sys, json, hashlib

GEDEELD = os.path.dirname(os.path.abspath(__file__))

# Volgorde van de gedeelde modules. Ze komen altijd na de eigen bestanden van de site,
# omdat ze schermen en functies van de site uitbreiden.
MODULES = ['account.js', 'top5.js', 'casustrainer.js', 'signalen.js', 'samenvatting.js', 'kwaliteit.js', 'mclengte.js', 'update.js']


def bouw(src, eigen, modules, voor='', dest=None):
    """src = map met de eigen bestanden, eigen = lijst eigen js-bestanden (in volgorde),
    modules = welke gedeelde modules deze site gebruikt, voor = extra js helemaal vooraan."""
    r = lambda p: open(p, encoding='utf-8').read()
    onbekend = [m for m in modules if m not in MODULES]
    if onbekend: sys.exit('Onbekende gedeelde module(s): %s' % ', '.join(onbekend))
    delen = [voor] if voor else []
    delen += [r(os.path.join(src, f)) for f in eigen if os.path.exists(os.path.join(src, f))]
    # master.js (master-ontwikkelaarsinlog, in al S. Groefsema's apps gelijk) gaat altijd mee, vóór de andere modules
    delen += [r(os.path.join(GEDEELD, 'master.js'))]
    delen += [r(os.path.join(GEDEELD, m)) for m in MODULES if m in modules]
    css = r(os.path.join(src, 'app.css')) + '\n' + r(os.path.join(GEDEELD, 'gedeeld.css'))
    out = r(os.path.join(src, 'shell.html')).replace('/*CSS*/', css).replace('/*JS*/', '\n'.join(delen))
    url = os.environ.get('ENDPOINT', '')
    if url: out = out.replace('const DATA_ENDPOINT_URL = "";', 'const DATA_ENDPOINT_URL = "%s";' % url)
    if 'const DATA_ENDPOINT_URL = "";' in out:
        print('LET OP: geen serveradres (DATA_ENDPOINT_URL) in src/core.js; de site werkt dan zonder server.')
    bouwnr = hashlib.sha1(out.encode('utf-8')).hexdigest()[:10]
    out = out.replace("const BOUW = '/*BOUW*/';", "const BOUW = '%s';" % bouwnr)
    root = os.path.join(src, '..')
    dest = dest or os.path.join(root, 'index.html')
    open(dest, 'w', encoding='utf-8').write(out)
    if dest == os.path.join(root, 'index.html'):
        open(os.path.join(root, 'version.json'), 'w').write(json.dumps({'bouw': bouwnr}) + '\n')
    print(os.path.normpath(dest), len(out), 'bouw', bouwnr, '| gedeeld', versie())
    return out


def versie():
    """Korte vingerafdruk van alle gedeelde bestanden: zo zie je of twee sites dezelfde gedeelde versie hebben."""
    h = hashlib.sha1()
    for f in sorted(os.listdir(GEDEELD)):
        p = os.path.join(GEDEELD, f)
        if os.path.isfile(p) and not f.startswith('.') and not f.endswith('.pyc'):
            h.update(f.encode()); h.update(open(p, 'rb').read())
    return h.hexdigest()[:8]
