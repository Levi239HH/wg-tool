// Prüft Tauschen (direkt / an alle / ablehnen / Ablauf) und „teilweise erledigt“ im Apps Script (seit 4.10) mit nachgebautem Sheet.
// Start: node tests/putzplan.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

let fehler = 0;
function pruefe(name, ok, info) { console.log((ok ? '✔ ' : '✘ ') + name + (ok ? '' : '  ' + JSON.stringify(info))); if (!ok) fehler++; }

// ---------- Mini-Nachbau von SpreadsheetApp & Co. ----------
function neuesBlatt(name, zeilen) {
  const rows = zeilen.map(r => r.slice());
  const blatt = {
    name, rows,
    getLastRow: () => rows.length,
    getLastColumn: () => Math.max(0, ...rows.map(r => r.length)),
    getRange: (z, sp, nz, ns) => {
      nz = nz || 1; ns = ns || 1;
      const lese = () => Array.from({ length: nz }, (_, i) => Array.from({ length: ns }, (_, j) => (rows[z - 1 + i] || [])[sp - 1 + j] ?? ''));
      const r = {
        getValues: lese, getDisplayValues: () => lese().map(x => x.map(v => String(v).replace(/^'/, ''))),
        getValue: () => lese()[0][0],
        setValues: (w) => { w.forEach((zeile, i) => { rows[z - 1 + i] = rows[z - 1 + i] || []; zeile.forEach((v, j) => { rows[z - 1 + i][sp - 1 + j] = v; }); }); return r; },
        setValue: (v) => r.setValues([[v]]), setFontWeight: () => r, setBackground: () => r
      };
      return r;
    },
    getDataRange: () => blatt.getRange(1, 1, rows.length, blatt.getLastColumn()),
    appendRow: (z) => rows.push(z.slice()),
    deleteRow: (z) => rows.splice(z - 1, 1),
    setFrozenRows: () => {}
  };
  return blatt;
}
const blaetter = {
  Produkte: neuesBlatt('Produkte', [['Produkt', 'Entscheidung', 'Gruppe', 'Bisher', 'Notiz', 'Stichwörter'], ['Testkäse', 'Teilen', 'Käse', '', '', 'testkäse']]),
  Profile: neuesBlatt('Profile', [['Name', 'Auszahlungsweg', 'PayPal', 'IBAN', 'Geändert am'], ['Levi', 'PayPal', 'test@example.org', 'DE00 TEST', '']])
};
const ss = {
  getSheetByName: (n) => blaetter[n] || null,
  insertSheet: (n) => (blaetter[n] = neuesBlatt(n, [])),
  getId: () => 'test'
};
let eigenschaften = {};
let ocrAufgerufen = 0;
let pushAnfragen = [];
let uuidZaehler = 0;
let jetztStunde = '10', jetztTag = '20261208';
const g = {
  console: { error: () => {}, log: () => {} },
  SpreadsheetApp: { getActiveSpreadsheet: () => ss },
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => eigenschaften[k] ?? null, setProperty: (k, v) => { eigenschaften[k] = v; } }) },
  ContentService: { createTextOutput: (t) => ({ setMimeType: () => ({ text: t, getContent: () => t }) }), MimeType: { JSON: 'json' } },
  LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
  Utilities: { getUuid: () => 'u' + String(++uuidZaehler).padStart(7, '0') + 'xx', newBlob: () => ({ getBytes: () => [] }), base64Decode: () => [],
    formatDate: (d, tz, f) => f === 'H' ? jetztStunde : f === 'yyyyMMdd' ? jetztTag : /XXX/.test(f) ? '2026-12-09T08:00:00+01:00' : f === 'dd.MM.yyyy' ? '08.12.2026' : '08.12.2026 10:00' },
  UrlFetchApp: { fetch: (url, o) => {
    if (/onesignal/.test(url)) { pushAnfragen.push({ url, kopf: o.headers, nachricht: JSON.parse(o.payload) }); return { getResponseCode: () => 200, getContentText: () => '{}' }; }
    ocrAufgerufen++; return { getResponseCode: () => 500, getContentText: () => 'geheime Google-Details' }; } },
  ScriptApp: { getOAuthToken: () => 'x' },
  DocumentApp: {}, DriveApp: {}, Logger: { log: () => {} }
};
vm.createContext(g);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../apps-script/Code.gs'), 'utf8') + '\nglobalThis.__ex = { doPost: doPost, doGet: doGet };', g);
const CODE = 'abcd-efgh-jkmn';
eigenschaften.WG_CODE = CODE; eigenschaften.ONESIGNAL_KEY = 'test-schluessel';
const post = (b) => JSON.parse(g.__ex.doPost({ postData: { contents: JSON.stringify({ code: CODE, action: 'putzplan', ...b }) } }).text);
const zeilen = () => (blaetter.Putzplan ? blaetter.Putzplan.rows.slice(1) : []).map(r => r.map(v => String(v).replace(/^'/, '')));   // Texte stehen im Sheet mit führendem ' (alsText_)
const tausch = () => zeilen().filter(r => r[1] === 'Tausch');
const W = '30.11.2026';   // Runde 1 (Tag 9 = 08.12., gelb)

for (const n of ['Levi', 'Emil', 'Rieke']) post({ action: 'profil', profil: { name: n, push: 'tausch' } });
// ---------- Tausch ----------
let a = post({ op: 'tausch', aktion: 'anbieten', aufgabe: 'Küche', woche: W, von: 'Rieke' });
pruefe('Anbieten an alle (ohne Abwesenheit)', a.ok === true && tausch().length === 1 && tausch()[0][6] === '' && tausch()[0][7] === 'offen', a);
pruefe('Push an beide anderen', pushAnfragen.length === 1 && pushAnfragen[0].nachricht.include_aliases.external_id.join() === 'Levi,Emil' && JSON.stringify(pushAnfragen[0].nachricht).includes('bietet Küche zum Tausch an'), pushAnfragen);
a = post({ op: 'tausch', aktion: 'annehmen', aufgabe: 'Küche', woche: W, von: 'Rieke' });
pruefe('Eigenes Angebot annehmen: abgelehnt', a.ok === false && /eigenes/.test(a.fehler), a);
a = post({ op: 'tausch', aktion: 'ablehnen', aufgabe: 'Küche', woche: W, von: 'Emil' });
pruefe('Ablehnen geht nur bei direktem Angebot', a.ok === false && /direkt/.test(a.fehler), a);
a = post({ op: 'tausch', aktion: 'annehmen', aufgabe: 'Küche', woche: W, von: 'Emil' });
pruefe('Wer zuerst tippt, bekommt es (Emil)', a.ok === true && tausch()[0][7] === 'angenommen' && tausch()[0][4] === 'Emil', a);
a = post({ op: 'tausch', aktion: 'annehmen', aufgabe: 'Küche', woche: W, von: 'Levi' });
pruefe('Zweites „Tauschen“ zu spät', a.ok === false && /nicht mehr/.test(a.fehler), a);
pruefe('Push an Rieke: angenommen', pushAnfragen.length === 2 && JSON.stringify(pushAnfragen[1].nachricht).includes('hat deinen Tausch angenommen'), pushAnfragen.map(p => p.nachricht));

// direkt angeboten
pushAnfragen.length = 0;
a = post({ op: 'tausch', aktion: 'anbieten', aufgabe: 'Bad', woche: W, von: 'Levi', an: 'Emil' });
pruefe('Direkt an Emil: Notiz = Emil', a.ok === true && tausch().find(r => r[2] === 'Bad')[6] === 'Emil', a);
const direktPush = pushAnfragen.map(p => JSON.stringify(p.nachricht));
pruefe('Push nur an Emil: „bietet dir“', pushAnfragen.length === 1 && direktPush[0].includes('bietet dir Bad zum Tausch an') && direktPush[0].includes('Emil'), direktPush);
a = post({ op: 'tausch', aktion: 'annehmen', aufgabe: 'Bad', woche: W, von: 'Rieke' });
pruefe('Rieke kann ein Angebot an Emil nicht annehmen', a.ok === false && /für Emil/.test(a.fehler), a);
a = post({ op: 'tausch', aktion: 'ablehnen', aufgabe: 'Bad', woche: W, von: 'Rieke' });
pruefe('Rieke kann es auch nicht ablehnen', a.ok === false, a);
a = post({ op: 'tausch', aktion: 'ablehnen', aufgabe: 'Bad', woche: W, von: 'Emil' });
pruefe('Emil lehnt ab: Status abgelehnt, Zuständig = Emil', a.ok === true && tausch().find(r => r[2] === 'Bad')[7] === 'abgelehnt' && tausch().find(r => r[2] === 'Bad')[4] === 'Emil', a);
pruefe('Push an Levi: abgelehnt', pushAnfragen.length === 2 && JSON.stringify(pushAnfragen[1].nachricht).includes('abgelehnt'), pushAnfragen.map(p => p.nachricht));
a = post({ op: 'tausch', aktion: 'annehmen', aufgabe: 'Bad', woche: W, von: 'Emil' });
pruefe('Abgelehntes kann nicht mehr angenommen werden', a.ok === false && /nicht mehr/.test(a.fehler), a);
a = post({ op: 'tausch', aktion: 'anbieten', aufgabe: 'Bad', woche: W, von: 'Levi', an: 'Rieke' });
const badZeilen = tausch().filter(r => r[2] === 'Bad');
pruefe('Neu anbieten (an Rieke): Absage verschwindet, ein offenes Angebot', a.ok === true && badZeilen.filter(r => r[7] === 'offen' && r[6] === 'Rieke').length === 1 && badZeilen.filter(r => r[7] === 'abgelehnt').length === 0, badZeilen);
a = post({ op: 'tausch', aktion: 'zurueck', aufgabe: 'Bad', woche: W, von: 'Emil' });
pruefe('Zurücknehmen nur durch den, der angeboten hat', a.ok === false && /Nur wer/.test(a.fehler), a);
a = post({ op: 'tausch', aktion: 'zurueck', aufgabe: 'Bad', woche: W, von: 'Levi' });
pruefe('Zurücknehmen durch Levi', a.ok === true && tausch().filter(r => r[2] === 'Bad' && r[7] === 'offen').length === 0, a);
a = post({ op: 'tausch', aktion: 'anbieten', aufgabe: 'Bad', woche: W, von: 'Levi', an: 'Levi' });
pruefe('An sich selbst anbieten: abgelehnt', a.ok === false, a);
a = post({ op: 'tausch', aktion: 'anbieten', aufgabe: 'Bad', woche: W, von: 'Levi', an: 'Fremd' });
pruefe('An Unbekannte anbieten: abgelehnt', a.ok === false, a);
a = post({ op: 'tausch', aktion: 'anbieten', aufgabe: 'Bad', woche: '20.11.2026', von: 'Levi' });
pruefe('Alte Runde: Anbieten abgelehnt', a.ok === false && /laufenden Runde/.test(a.fehler), a);

// rote Phase: Angebote laufen ab
a = post({ op: 'tausch', aktion: 'anbieten', aufgabe: 'Bad', woche: W, von: 'Levi' });
jetztTag = '20261209';   // Tag 10 = rot
a = post({ op: 'tausch', aktion: 'annehmen', aufgabe: 'Bad', woche: W, von: 'Emil' });
pruefe('Rote Phase: Annehmen abgelehnt (abgelaufen)', a.ok === false && /abgelaufen/.test(a.fehler), a);
a = post({ op: 'tausch', aktion: 'anbieten', aufgabe: 'Staub & Boden', woche: W, von: 'Emil' });
pruefe('Rote Phase: Anbieten abgelehnt', a.ok === false && /rot/.test(a.fehler), a);
jetztTag = '20261208';

// ---------- teilweise erledigt ----------
a = post({ op: 'haupt', aufgabe: 'Bad', woche: W, erledigt: false, teilweise: true, notiz: '  Dusche fehlt noch  ', von: 'Levi', zustaendig: 'Levi' });
let h = zeilen().find(r => r[1] === 'Haupt' && r[2] === 'Bad');
pruefe('Teilweise: Status, Notiz, Erledigt von', a.ok === true && h[7] === 'teilweise' && h[6] === 'Dusche fehlt noch' && h[10] === 'Levi', h);
let lies = JSON.parse(g.__ex.doGet({ parameter: { action: 'putzplan', code: CODE } }).text);
pruefe('Putzplan liefert die Teilweise-Zeile', lies.ok === true && lies.putzplan.some(x => x.art === 'Haupt' && x.status === 'teilweise' && x.notiz === 'Dusche fehlt noch'), lies);
a = post({ op: 'haupt', aufgabe: 'Bad', woche: W, erledigt: false, teilweise: true, notiz: 'x'.repeat(200), von: 'Levi' });
h = zeilen().find(r => r[1] === 'Haupt' && r[2] === 'Bad');
pruefe('Notiz höchstens 80 Zeichen', a.ok === true && h[6].length === 80, h[6].length);
a = post({ op: 'haupt', aufgabe: 'Bad', woche: W, erledigt: true, von: 'Levi' });
h = zeilen().find(r => r[1] === 'Haupt' && r[2] === 'Bad');
pruefe('Ganz erledigt: Status erledigt, Notiz leer', a.ok === true && h[7] === 'erledigt' && h[6] === '' && h[10] === 'Levi', h);
a = post({ op: 'haupt', aufgabe: 'Bad', woche: W, erledigt: false, teilweise: true, notiz: 'Rest', von: 'Emil' });
a = post({ op: 'haupt', aufgabe: 'Bad', woche: W, erledigt: false, teilweise: false, von: 'Emil' });
h = zeilen().find(r => r[1] === 'Haupt' && r[2] === 'Bad');
pruefe('Zurücksetzen: Status offen, Notiz und Erledigt von leer', h[7] === 'offen' && h[6] === '' && h[10] === '', h);
a = post({ op: 'haupt', aufgabe: 'Küche', woche: W, erledigt: true, von: 'Emil' });
h = zeilen().find(r => r[1] === 'Haupt' && r[2] === 'Küche');
pruefe('Normales Abhaken wie bisher', a.ok === true && h[7] === 'erledigt', h);
a = post({ op: 'haupt', aufgabe: 'Gibts nicht', woche: W, erledigt: true, von: 'Emil' });
pruefe('Unbekannte Aufgabe abgelehnt', a.ok === false, a);

console.log(fehler ? '\n' + fehler + ' Fehler' : '\nAlles ok');
process.exitCode = fehler ? 1 : 0;
