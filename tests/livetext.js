// Prüft den ALDI-Bon vom 21.11.2026 in drei möglichen Textformen (Live Text / Foto-Texterkennung).
const WG = require('../logic.js');
const artikel = [
  ['PREMIUM APFEL-KIRSCHPU', '1,49'], ['SAUERKIRSCHEN', '3,69'], ['FRANZ. STEINOFEN BAGUE', '1,19'], ['FEINE CORNICHONS', '0,99'],
  ['PFIFFERLINGE', '1,99'], ['BIO GEMÜSEMAIS', '0,99'], ['RÜGENWALDER VEG. SPICK', '1,59'], ['MIRACEL WHIP', '1,49'],
  ['DRAGEE MANDELN/HASELNÜ', '2,79'], ['CHOCO FRESH, 5X20,5G', '2,39'], ['SAUCE HOLLANDAISE 300M', '1,15'], ['KARTOFFELN FK KLEIN', '2,19'],
  ['BIO EIER OKT, 10 STÜCK', '3,99'], ['APFELROTKOHL/ROTKOHL', '0,89'], ['DT. MARKENBUTTER', '1,15'], ['FESTTAGSSAUCEN TETRA', '1,69'],
  ['MOZZARELLA 125G', '0,89'], ['SODASTAR ZYLINDER', '19,55'], ['M SODASTAR LEERZYLINDE', '-14,00'], ['BROKKOLI', '1,49'],
  ['BLATTCLEMENT./-MANDARI', '2,49'], ['SCHOKORÖLLCHEN', '1,79'], ['RASPELSCHOKOLADE', '0,99'], ['SCHOKOLADENTRÖPFCHEN', '0,99'],
  ['CHAMPIGNONS WEISS 400G', '1,99'], ['CHIPSFRISCH UNGARISCH', '1,99'], ['GOURMET RACLETTE VARIA', '2,29'], ['VEG. WÜRSTCHENSORTIMEN', '1,85'],
  ['KRÄUTER-/ KNOBLAUCHBUT', '0,99'], ['LANDLIEBE PIZZAKÄSE', '1,49'], ['RISPENTOMATEN KG-WARE', '1,21']
];
const kopf = ['ALDI', 'Billhorner Röhrendamm 145 - 147, 20539', 'Hamburg'];
const fuss = ['-K-U-N-D-E-N-B-E-L-E-G-', 'Terminal-ID :', 'Kartenzahlung', 'kontaktlos', 'girocard', 'EUR 55,66', 'Datum 21.11.26', '13:54 Uhr'];
const gewicht = '0,484 kg x 2,49 €/kg';
const namen = artikel.map(a => a[0]);
namen.splice(30, 0, gewicht);

const formen = {
  'eine Zeile pro Artikel': [...kopf, ...artikel.slice(0, 30).map(a => `${a[0]} ${a[1]} € 1`), gewicht, `${artikel[30][0]} ${artikel[30][1]} € 1`, 'ZU ZAHLEN 55,66 €', ...fuss],
  'Name, dann Preis': [...kopf, ...artikel.flatMap((a, i) => i === 30 ? [gewicht, a[0], a[1] + ' € 1'] : [a[0], a[1] + ' € 1']), 'ZU ZAHLEN', '55,66 €', ...fuss],
  'erst Namen, dann Preise': [...kopf, ...namen, 'ZU ZAHLEN', ...artikel.map(a => a[1] + ' € 1'), '55,66 €', ...fuss],
  'Namen, Fuß, dann Preise': [...kopf, ...namen, 'ZU ZAHLEN', '-K-U-N-D-E-N-B-E-L-E-G-', 'Terminal-ID :', ...artikel.map(a => a[1] + ' € 1'), '55,66 €', 'Datum 21.11.26']
};
for (const [name, zeilen] of Object.entries(formen)) {
  const b = WG.leseBon(zeilen.join('\n'));
  const s = b.positionen.reduce((a, p) => a + p.cent, 0);
  const ok = b.summeCent === 5566 && s === 5566 && b.positionen.length === 31 && b.laden === 'ALDI' && b.datum === '21.11.2026'
    && b.positionen.every((p, i) => p.text === WG.bereinige(artikel[i][0]));
  if (!ok) process.exitCode = 1;
  console.log(ok ? '✔' : '✘', name.padEnd(26), b.laden, b.datum, 'Summe', b.summeCent, 'Positionen', s, b.positionen.length);
  if (!ok) b.positionen.forEach((p, i) => console.log('    ', p.text, p.cent, '| erwartet', artikel[i] && artikel[i].join(' ')));
}

// Echter Live-Text von Levis iPhone (21.11.2026), mit unleserlichem Preis „1DD49 €“
const echt = WG.leseBon(require('fs').readFileSync(require('path').join(__dirname, 'livetext-echt.txt'), 'utf8'));
const okEcht = echt.summeCent === 5566 && echt.positionen.length === 31
  && echt.positionen.every((p, i) => p.cent === WG.zuCent(artikel[i][1]));
if (!okEcht) process.exitCode = 1;
console.log(okEcht ? '✔' : '✘', 'echter Live Text'.padEnd(26), echt.laden, 'Summe', echt.summeCent, 'Positionen', echt.positionen.length);
