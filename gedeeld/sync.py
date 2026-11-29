# ===== Gedeelde map naar alle oefensites kopiëren =====
# De map gedeeld/ is in alle vier de repositories precies gelijk. Je past hem in één site aan en draait dan:
#   python3 gedeeld/sync.py            kopieert deze map naar de andere sites (naast deze map) en bouwt alle sites opnieuw
#   python3 gedeeld/sync.py --controle  laat alleen zien of de sites dezelfde gedeelde versie hebben
# De sites moeten naast elkaar staan, bijvoorbeeld /home/user/economie-havo-vwo, /home/user/economie-4mavo, ...
import os, sys, shutil, subprocess, filecmp

SITES = ['economie-havo-vwo', 'economie-4mavo', 'economie-3mavo', 'bedrijfseconomie-havo-vwo']
HIER = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HIER)
OUDER = os.path.dirname(ROOT)


def bestanden(m):
    return sorted(f for f in os.listdir(m) if os.path.isfile(os.path.join(m, f)) and not f.startswith('.') and not f.endswith('.pyc'))


def verschil(a, b):
    fa, fb = bestanden(a), bestanden(b)
    if fa != fb: return sorted(set(fa) ^ set(fb))
    return [f for f in fa if not filecmp.cmp(os.path.join(a, f), os.path.join(b, f), shallow=False)]


def main():
    controle = '--controle' in sys.argv
    fout = 0
    for s in SITES:
        doel = os.path.join(OUDER, s)
        if os.path.abspath(doel) == ROOT:
            continue
        if not os.path.isdir(doel):
            print('%-28s niet gevonden naast deze site, overgeslagen' % s); continue
        g = os.path.join(doel, 'gedeeld')
        v = verschil(HIER, g) if os.path.isdir(g) else ['(map ontbreekt)']
        if controle:
            print('%-28s %s' % (s, 'gelijk' if not v else 'wijkt af: ' + ', '.join(v))); fout += bool(v); continue
        if v:
            if os.path.isdir(g): shutil.rmtree(g)
            shutil.copytree(HIER, g, ignore=shutil.ignore_patterns('__pycache__', '*.pyc', '.*'))
            print('%-28s bijgewerkt (%s)' % (s, ', '.join(v)))
        else:
            print('%-28s was al gelijk' % s)
    if controle:
        sys.exit(1 if fout else 0)
    for s in SITES:
        b = os.path.join(OUDER, s, 'src', 'build.py')
        if os.path.exists(b):
            subprocess.run([sys.executable, b], check=True)


if __name__ == '__main__':
    main()
