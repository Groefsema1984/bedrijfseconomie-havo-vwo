import os,sys
d=os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0,os.path.join(d,'..','gedeeld'))
from bouw import bouw
# Eigen bestanden, in volgorde: eerst de basis, dan de examens, de hoofdstukken en de bibliotheek, dan de app zelf.
eigen=['site.js','data-basis.js','data-examen.js','data-hoofdstukken.js','data-bibliotheek.js','core.js','ui.js','examen.js','docent.js','extra.js','oefen.js','reken2.js','casus.js','data-verbeterd.js','opdracht.js']
modules=['account.js','signalen.js','samenvatting.js','kwaliteit.js','mclengte.js','update.js']
bouw(d, eigen, modules, dest=sys.argv[1] if len(sys.argv)>1 else None)
