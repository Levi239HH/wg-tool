// Prüft Bonlesen und Einordnung mit Emils vier ALDI-Bons (Nov. 2026).
// Start: node tests/test.js
const fs = require('fs');
const path = require('path');
const WG = require('../logic.js');

// Produktliste wie im Google Sheet (Entscheidungen vom 28.11.2026) + Stichwörter aus Code.gs
const code = fs.readFileSync(path.join(__dirname, '../apps-script/Code.gs'), 'utf8');
const block = code.slice(code.indexOf('const STICHWOERTER = {') + 21, code.indexOf('};', code.indexOf('const STICHWOERTER')) + 1);
const STICH = eval('(' + block + ')');
const ENTSCHEIDUNG = require('./produkte.json');
const produkte = Object.keys(ENTSCHEIDUNG).map(p => ({ produkt: p, entscheidung: ENTSCHEIDUNG[p], stichwoerter: STICH[p] || '' }));
const fehlend = Object.keys(STICH).filter(k => !(k in ENTSCHEIDUNG));
if (fehlend.length) { console.log('Stichwörter ohne Produkt:', fehlend); process.exitCode = 1; }

const bons = {
  '02.11.': `A L D I
Billhorner Röhrendamm 145 - 147, 20539
Hamburg
2 x 0,89 €
PAULANER SPEZI DOSE 1,78 € 2
2 x 0,25 €
PFANDWERT 0,25 0,50 € 2
SPEZI 0,33L DOSE 0,95 € 2
PFANDWERT 0,25 0,25 € 2
ELEKTRONIKFEUERZEUGE 0,75 € 2
GEWÜRZQUARK 0,65 € 1
FELDSALAT 1,19 € 1
CHIPS IM KESSEL GERÖST 1,19 € 1
2 x 0,45 €
BERLINER MEHRFRUCHTFÜL 0,90 € 1
ZU ZAHLEN 8,16 €
-K-U-N-D-E-N-B-E-L-E-G-
Datum 02.11.26 18:41 Uhr`,
  '05.11.': `ALDI
Billhorner Röhrendamm 145 - 147, 20539
2 x 0,75 €
FRANZBRÖTCHEN 1,50 € 1
2 x 0,99 €
PIZZASNACK 1,98 € 1
ZU ZAHLEN 3,48 €
Datum 05.11.26 10:40 Uhr`,
  '19.11.': `ALDI
Billhorner Röhrendamm 145 - 147, 20539
RECYCLING TOILETTENPAP 2,55 € 2
TK PFANNENGERICHTE 3,59 € 1
CRUNCHIPS 0,99 € 1
2 x 0,99 €
PIZZASNACK 1,98 € 1
2 x 0,45 €
BERLINER MEHRFRUCHTFÜL 0,90 € 1
ZU ZAHLEN 10,01 €
Datum 19.11.26 19:16 Uhr`,
  '23.11.': `ALDI
Billhorner Röhrendamm 145 - 147, 20539
FELDSALAT 1,19 € 1
CHERRYTOMATEN MIX 400G 2,59 € 1
SANDWICHTOAST VOLLKORN 1,19 € 1
VEGANER BIO TOFU NL 2,29 € 1
HIRTENKÄSE 1,59 € 1
GRATINKÄSE SORTIMENT 1,79 € 1
2 x 0,99 €
CREME FRAICHE CLASSIC 1,98 € 1
LAUCHZWIEBELN 0,49 € 1
GURKEN 0,79 € 1
2 x 0,99 €
FLAMMKUCHENTEIG 1,98 € 1
KNUSPER SCHOKLIS 2,29 € 1
ZU ZAHLEN 18,17 €
Datum 23.11.26 18:16 Uhr`
};

const erwartet = {
  '02.11.': { summe: 816, n: 9 }, '05.11.': { summe: 348, n: 2 },
  '19.11.': { summe: 1001, n: 5 }, '23.11.': { summe: 1817, n: 11 }
};

for (const [tag, text] of Object.entries(bons)) {
  const b = WG.leseBon(text);
  const e = WG.baueEintraege(b.positionen, produkte);
  const r = WG.rechne(e, 3, 0);
  const ok = b.summeCent === erwartet[tag].summe && r.summeCent === b.summeCent && e.length === erwartet[tag].n;
  if (!ok) process.exitCode = 1;
  console.log(`\n${ok ? '✔' : '✘'} ${b.laden} ${b.datum} · Bon ${WG.euro(b.summeCent)} · Positionen ${WG.euro(r.summeCent)} (${e.length})`);
  for (const x of e) {
    const status = x.gehoertZu ? '↳ folgt Artikel' : x.regel === 'teilen' ? 'TEILEN' : x.regel === 'privat' ? 'privat' : 'FRAGEN';
    console.log(`   ${x.text.padEnd(26)} ${WG.euro(x.cent).padStart(8)}  ${status.padEnd(15)} ${x.produkt || '– unbekannt –'}`);
  }
  console.log(`   gemeinsam (ohne Antworten): ${WG.euro(r.gemeinsamCent)}, offen: ${r.offen}`);
}

// Rechenprobe: Pfand folgt Artikel, Bonus anteilig, Cent-Rest an die Letzten
const probe = WG.baueEintraege([
  { text: 'HAFER DRINK', cent: 1080 }, { text: 'PAULANER SPEZI', cent: 539 }, { text: 'PFAND', cent: 48 }, { text: 'MILKA', cent: 299 }
], produkte);
probe[1].antwort = 'wg'; probe[3].antwort = 'ich';
const r = WG.rechne(probe, 3, 100);
console.log('\nProbe:', r);
if (r.geteiltCent !== 1667 || r.anteile.reduce((a, b) => a + b, 0) !== r.gemeinsamCent) process.exitCode = 1;

// Gemischte Aufteilung: meistes durch 3, ein Artikel nur durch 2, ein privater Artikel dieses Mal geteilt
const mix = WG.baueEintraege([
  { text: 'GOUDA', cent: 300 }, { text: 'FELDSALAT', cent: 100 }, { text: 'PAULANER SPEZI', cent: 400 }, { text: 'PFAND', cent: 100 }, { text: 'PIZZASNACK', cent: 200 }
], produkte);
mix[2].antwort = 'wg'; mix[2].personen = ['Levi', 'Emil'];   // Spezi + Pfand nur Levi & Emil
mix[4].diesmalGeteilt = true;                                  // Pizzasnack dieses Mal für alle
const rm = WG.rechne(mix, ['Levi', 'Emil', 'Rieke'], 0);
console.log('\nGemischt:', JSON.stringify(rm.gruppen), JSON.stringify(rm.proPerson));
const okMix = rm.gruppen.length === 2 && rm.gruppen[0].cent === 600 && rm.gruppen[1].cent === 500
  && rm.proPerson.Levi === 450 && rm.proPerson.Emil === 450 && rm.proPerson.Rieke === 200 && rm.gemeinsamCent === 1100;
console.log(okMix ? '✔' : '✘', 'gemischte Aufteilung');
if (!okMix) process.exitCode = 1;
