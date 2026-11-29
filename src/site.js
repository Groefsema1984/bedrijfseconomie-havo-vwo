// ===== Instellingen van deze site =====
// Alles wat in de gedeelde modules (map gedeeld/) per site verschilt, staat hier. De rest van gedeeld/ is in alle vier de oefensites gelijk.
//  id          korte naam, ook gebruikt voor opslagsleutels (alle sites delen dezelfde github.io-origin, dus elke site een eigen sleutel)
//  vak         naam van het vak zoals leerlingen en docent die zien
//  examens     hoe de examens van deze site in teksten heten
//  klasWissel  in de docentweergave van klas kunnen wisselen (zinvol als de inhoud per klas verschilt, zoals havo/vwo)
const SITE = { id:'beco', vak:'Bedrijfseconomie havo/vwo', examens:'de centrale examens bedrijfseconomie', klasWissel:true };

// Samenvattingstool (gedeeld/samenvatting.js)
const SM_CFG = {
  vak: 'Bedrijfseconomie',
  groep: 'wereld',          // 'hfd' = hoofdstukken uit l.hfd (Economie Integraal + thema's), 'wereld' = één hoofdstuk per wereld
  exPerHfd: false,       // true = examenvragen per hoofdstuk zoeken in EXAMEN via de eindtermen (mavo)
  sleutel: 'beco-sm',    // eigen opslagsleutel per site (alle sites delen dezelfde github.io-origin)
  opt: {opg:1},          // de oefenopgaven op examenniveau (Examentraining) standaard mee
  bron: 'de hoofdstukken en oefenopgaven op deze oefensite, de syllabus (eindtermen) en de centrale examens bedrijfseconomie'
};
