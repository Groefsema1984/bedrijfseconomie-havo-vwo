# Gedeelde basis van de oefensites

Deze map staat in alle vier de oefensites en is daar precies gelijk:
economie-havo-vwo, economie-4mavo, economie-3mavo en bedrijfseconomie-havo-vwo.
Wat hier staat, bouw je één keer en werkt daarna op alle sites.

## Wat erin zit

| Bestand | Wat het doet |
|---|---|
| `account.js` | Uitloggen, docentweergave (leerlingomgeving bekijken zonder account), docentaccount met alles open |
| `master.js` | Master-ontwikkelaarsinlog van de maker: één code (alleen als hash in de app) opent alles in al zijn apps. Gaat altijd mee in de bouw |
| `top5.js` | Top 5 examenonderwerpen (de eindtermen die de meeste examenpunten opleveren) |
| `casustrainer.js` | Casussen per hoofdstuk: grote opgaven met context, en daarna een echte examenopgave |
| `signalen.js` | Tab "Signalen" in het docentendashboard: wie valt stil, wie loopt vast, wat bespreek je in de les |
| `samenvatting.js` | Tab "Samenvatting" in het docentendashboard |
| `kwaliteit.js` | Zelflerende vragenbank en tab "Vraagkwaliteit" |
| `mclengte.js` | Opsporen van meerkeuzevragen waarbij het goede antwoord opvalt doordat het veel langer is |
| `update.js` | Automatisch bijwerken: leerlingen krijgen meteen de nieuwste versie |
| `gedeeld.css` | Stijlen voor de gedeelde modules |
| `bouw.py` | De bouwstap die elke `src/build.py` gebruikt |
| `sync.py` | Kopieert deze map naar de andere sites en bouwt ze opnieuw |

Niet elke site gebruikt elke module. Welke modules een site gebruikt staat in `src/build.py` van die site (lijst `modules`).
Wat per site verschilt (naam van het vak, opslagsleutels, instellingen) staat in `src/site.js` van die site.

## Werkwijze

1. Pas een bestand in `gedeeld/` aan in één site.
2. Draai `python3 gedeeld/sync.py`. Dat kopieert de map naar de andere sites (die naast deze site moeten staan) en bouwt alle vier opnieuw.
3. Commit en push in alle vier de repositories.

`python3 gedeeld/sync.py --controle` laat zien of alle sites dezelfde gedeelde versie hebben.
Bij het bouwen staat de vingerafdruk van de gedeelde map in de uitvoer (`gedeeld 1a2b3c4d`).
