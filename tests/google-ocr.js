// Prüft Bons, die Googles Texterkennung (Drive) gelesen hat – Fotos aus dem Chat vom 28.11.2026.
const fs = require('fs'), path = require('path');
const WG = require('../logic.js');
const erwartet = { 'aldi-2026-11-02.txt': [816, 9], 'aldi-2026-11-05.txt': [348, 2], 'aldi-2026-11-19.txt': [1001, 5],
  'aldi-2026-11-21.txt': [5566, 31], 'aldi-2026-11-23.txt': [1817, 11],
  // Penny 28.11.2026: „PFAND 0,25 EURO“ ist ein Name, „2 Stk x“ + Einzelpreis gehört zum Artikel darüber
  'penny-2026-11-28-spalten.txt': [3693, 19, 'Penny'], 'penny-2026-11-28-einzelpreis-spaeter.txt': [3693, 19, 'Penny'],
  'penny-2026-11-28-zeilen.txt': [3693, 19, 'Penny'],
  // Penny 03.12.2026: erste Artikelzeile in gemischter Schreibweise („Quarkkissenvanil“), Preis in eigener Zeile –
  // wurde als Kopfzeile übersprungen, 2,60 € fehlten (behoben in 4.9.1)
  'penny-2026-12-03-erste-zeile.txt': [878, 3, 'Penny'],
  // budni 03.12.2026: „Posten: 1“ ist kein Artikel; „Sagro.Desinfektion“ vor „SUMME“ ist kein Kopf (behoben in 4.9.2)
  'budni-2026-12-03-posten.txt': [399, 1, 'budni'], 'budni-2026-12-03-spalten.txt': [399, 1, 'budni'],
  // EDEKA 11.12.2026 (echter Text von Levis Rohtext-Knopf, 4.11.1): Logo „E EDEKA“ ganz in Großbuchstaben
  // wurde nicht als Kopf erkannt; Name + Einzelpreis stehen oft in einer Zeile („Bio E.ve.Hafe 0,99 € x“),
  // die Menge danach allein, der echte Preis erst zwei Zeilen weiter („2,97 B“) – das verschob alle Beträge
  // und ließ „SUMME“ schließlich die NETTO-Zahl aus der MwSt-Tabelle (11,87) statt der echten Summe (19,95)
  // bekommen. Behoben: Name-mit-angehängtem-Mengenpreis wird erkannt (Einzelpreis nie als Artikelpreis
  // genommen) + Kopf-Erkennung über die Bonsumme.
  'edeka-2026-12-11-echt.txt': [1995, 7, 'Edeka'] };
for (const [datei, [summe, n, laden = 'ALDI']] of Object.entries(erwartet)) {
  const b = WG.leseBon(fs.readFileSync(path.join(__dirname, 'google-ocr', datei), 'utf8'));
  const s = b.positionen.reduce((a, p) => a + p.cent, 0);
  const ok = b.summeCent === summe && s === summe && b.positionen.length === n && b.laden === laden && !!b.datum;
  if (!ok) process.exitCode = 1;
  console.log(ok ? '✔' : '✘', datei, b.datum, 'Summe', b.summeCent, 'Positionen', s, b.positionen.length);
  if (datei.startsWith('penny-2026-11-28')) {
    const t = b.positionen.map(p => p.text);
    const pfandOk = t[t.indexOf('SPEZI') + 1].startsWith('PFAND') && t[t.indexOf('PAULANER SPEZI') + 1].startsWith('PFAND')
      && b.positionen.find(p => p.text === 'PAULANER SPEZI').cent === 95 && b.positionen.find(p => /domino/i.test(p.text)).cent === 199;
    if (!pfandOk) process.exitCode = 1;
    console.log(pfandOk ? '✔' : '✘', '  Pfand unter dem Artikel, Preise Paulaner/Dominosteine');
  }
}
