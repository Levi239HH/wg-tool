// Prüft Bons, die Googles Texterkennung (Drive) gelesen hat – Fotos aus dem Chat vom 28.11.2026.
const fs = require('fs'), path = require('path');
const WG = require('../logic.js');
const erwartet = { 'aldi-2026-11-02.txt': [816, 9], 'aldi-2026-11-05.txt': [348, 2], 'aldi-2026-11-19.txt': [1001, 5],
  'aldi-2026-11-21.txt': [5566, 31], 'aldi-2026-11-23.txt': [1817, 11] };
for (const [datei, [summe, n]] of Object.entries(erwartet)) {
  const b = WG.leseBon(fs.readFileSync(path.join(__dirname, 'google-ocr', datei), 'utf8'));
  const s = b.positionen.reduce((a, p) => a + p.cent, 0);
  const ok = b.summeCent === summe && s === summe && b.positionen.length === n && b.laden === 'ALDI' && !!b.datum;
  if (!ok) process.exitCode = 1;
  console.log(ok ? '✔' : '✘', datei, b.datum, 'Summe', b.summeCent, 'Positionen', s, b.positionen.length);
}
