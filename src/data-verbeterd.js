// ===== Verbeterde versies van vragen =====
// Sleutel = id van de oude vraag. De nieuwe versie vervangt de oude overal en krijgt een eigen id (oud id + '~2'),
// zodat de cijfers van de nieuwe versie opnieuw beginnen. Velden zoals in de gewone vragen (t, q, o, a, u, p ...).
// Voorbeeld:
// 'D.h3.1.m02': { id:'D.h3.1.m02~2', t:'mc', q:'…', o:['goed','fout','fout','fout'], a:0, u:'uitleg' },
const VERBETERD = {
  // 29-11-2026 doorgevoerd na de analyse (Claude Doc "Vraagkwaliteit: analyse en voorstellen")
  'hv3.3_2.k01': { id:'hv3.3_2.k01~2', t:'koppel', q:'Koppel elk begrip aan de juiste omschrijving.',
    p:[['Overlijdensrisicoverzekering','Keert alleen uit als de verzekerde overlijdt tijdens de looptijd.'],['Koopsom','Eenmalige inleg in één keer bij een verzekering.'],['Lijfrenteverzekering','Verzekering die vanaf een bepaald moment periodieke uitkeringen geeft.']],
    u:'Een overlijdensrisicoverzekering keert niets uit als je de einddatum haalt. Een lijfrente geeft juist uitkeringen zolang je leeft (of een vaste periode).' },
  'hv3.3_4.k01': { id:'hv3.3_4.k01~2', t:'koppel', q:'Koppel elk begrip aan de juiste omschrijving.',
    p:[['Rood staan','Tijdelijk een negatief saldo op je betaalrekening.'],['Doorlopend krediet','Krediet waarbij je tot een limiet geld kunt opnemen en weer terugstorten.'],['Persoonlijke lening','Lening met een vast bedrag, vaste looptijd, vaste rente en vaste maandtermijn.']],
    u:'Doorlopend krediet en persoonlijke lening zijn allebei vormen van consumptief krediet.' },
};
