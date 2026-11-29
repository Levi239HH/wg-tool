// Kopiert die Putzplan- und Geburtstags-Logik aus logic.js ins Apps Script (zwischen LOGIK-ANFANG und LOGIK-ENDE).
// Start: node werkzeuge/logik-kopieren.js   ·   Prüfen ohne Schreiben: node werkzeuge/logik-kopieren.js --pruefen
const fs = require('fs');
const path = require('path');
const NAMEN = ['tagKey', 'keyZuDatum', 'personenAus', 'abwesend', 'tagPlus', 'geburtstage', 'PUTZ_AUFGABEN', 'PUTZ_START', 'PUTZ_TAGE',
  'PUTZ_START_ZUORDNUNG', 'tageZwischen', 'rundenStart', 'putzZuordnung', 'putzAmpel', 'hauptEintrag', 'putzZuordnungMitTausch', 'putzHaupt'];
function block() {
  const zeilen = fs.readFileSync(path.join(__dirname, '../logic.js'), 'utf8').split('\n');
  const teile = NAMEN.map(n => {
    const i = zeilen.findIndex(z => z.startsWith('  function ' + n + '(') || z.startsWith('  const ' + n + ' ='));
    if (i < 0) throw new Error(n + ' nicht in logic.js gefunden');
    let j = i;
    const einzeilig = /\}\s*$/.test(zeilen[i]) && !/\{\s*$/.test(zeilen[i]);
    if (zeilen[i].startsWith('  function ') && !einzeilig) { while (zeilen[j] !== '  }') j++; }
    return zeilen.slice(i, j + 1).map(z => z.replace(/^  /, '')).join('\n');
  });
  return teile.join('\n');
}
function einsetzen(code) {
  const a = code.indexOf('// LOGIK-ANFANG\n'), b = code.indexOf('// LOGIK-ENDE');
  return code.slice(0, a) + '// LOGIK-ANFANG\n' + block() + '\n' + code.slice(b);
}
const datei = path.join(__dirname, '../apps-script/Code.gs');
const alt = fs.readFileSync(datei, 'utf8');
const neu = einsetzen(alt);
if (process.argv.includes('--pruefen')) {
  if (alt !== neu) { console.log('✘ Code.gs: Kopie aus logic.js ist veraltet – node werkzeuge/logik-kopieren.js ausführen'); process.exitCode = 1; }
  else console.log('✔ Code.gs: Putzplan-Logik gleich wie in logic.js');
} else { fs.writeFileSync(datei, neu); console.log('kopiert'); }
