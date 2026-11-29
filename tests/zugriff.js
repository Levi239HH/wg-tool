// Prüft den WG-Code im Apps Script (seit 4.6) mit nachgebautem Google Sheet – ohne echte Daten.
// Start: node tests/zugriff.js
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
let jetztStunde = '10', jetztTag = '20261208';
const g = {
  console: { error: () => {}, log: () => {} },
  SpreadsheetApp: { getActiveSpreadsheet: () => ss },
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => eigenschaften[k] ?? null, setProperty: (k, v) => { eigenschaften[k] = v; } }) },
  ContentService: { createTextOutput: (t) => ({ setMimeType: () => ({ text: t, getContent: () => t }) }), MimeType: { JSON: 'json' } },
  LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
  Utilities: { getUuid: () => 'abcdef1234', newBlob: () => ({ getBytes: () => [] }), base64Decode: () => [],
    formatDate: (d, tz, f) => f === 'H' ? jetztStunde : f === 'yyyyMMdd' ? jetztTag : /XXX/.test(f) ? '2026-12-09T08:00:00+01:00' : f === 'dd.MM.yyyy' ? '08.12.2026' : '08.12.2026 10:00' },
  UrlFetchApp: { fetch: (url, o) => {
    if (/onesignal/.test(url)) { pushAnfragen.push({ url, kopf: o.headers, nachricht: JSON.parse(o.payload) }); return { getResponseCode: () => 200, getContentText: () => '{}' }; }
    ocrAufgerufen++; return { getResponseCode: () => 500, getContentText: () => 'geheime Google-Details' }; } },
  ScriptApp: { getOAuthToken: () => 'x' },
  DocumentApp: {}, DriveApp: {}, Logger: { log: () => {} }
};
vm.createContext(g);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../apps-script/Code.gs'), 'utf8'), g);
const get = (p) => JSON.parse(g.doGet({ parameter: p }).text);
const post = (b) => JSON.parse(g.doPost({ postData: { contents: JSON.stringify(b) } }).text);

// ---------- Tests ----------
let a = get({ action: 'konto', code: 'irgendwas' });
pruefe('Ohne gespeicherten WG-Code: alles gesperrt (auch mit irgendeinem Code)', a.ok === false && a.zugriff === false, a);
a = get({ action: 'konto', code: '' });
pruefe('… und ohne Code', a.zugriff === false && !('profile' in a), a);

eigenschaften.WG_CODE = 'abcd-efgh-jkmn';
a = get({});
pruefe('Ohne Code: Begrüßung abgelehnt', a.zugriff === false && !a.info, a);
a = get({ action: 'konto' });
pruefe('Ohne Code: Konto/IBAN abgelehnt', a.zugriff === false && !JSON.stringify(a).includes('DE00'), a);
a = get({ action: 'konto', code: 'abcd-efgh-jkmx' });
pruefe('Falscher Code: abgelehnt', a.zugriff === false, a);
a = post({ action: 'produkt', op: 'loeschen', alt: 'Testkäse', von: 'Fremd' });
pruefe('POST ohne Code: Löschen abgelehnt, Produkt noch da', a.zugriff === false && blaetter.Produkte.rows.length === 2, a);
a = post({ action: 'ocr', bild: 'x', code: 'falsch' });
pruefe('Texterkennung mit falschem Code: abgelehnt, Google nicht aufgerufen', a.zugriff === false && ocrAufgerufen === 0, a);
a = JSON.parse(g.doPost({ postData: { contents: 'kein json' } }).text);
pruefe('Kaputte Anfrage: abgelehnt', a.zugriff === false, a);

a = get({ action: 'produkte', code: 'abcd-efgh-jkmn' });
pruefe('Mit Code: Produkte kommen', a.ok === true && a.produkte.length === 1, a);
a = get({ action: 'produkte', code: ' ABCD EFGH JKMN ' });
pruefe('Code mit Großbuchstaben/Leerzeichen wird erkannt', a.ok === true, a);
a = get({ action: 'konto', code: 'abcd-efgh-jkmn' });
pruefe('Mit Code: Konto mit Profilen', a.ok === true && a.profile.Levi && a.profile.Levi.paypal === 'test@example.org', a);
a = post({ action: 'ocr', bild: 'x', code: 'abcd-efgh-jkmn' });
pruefe('Fehler zeigt keine Google-Details', a.ok === false && !JSON.stringify(a).includes('geheime') && /Texterkennung/.test(a.fehler), a);
a = post({ action: 'profil', profil: { name: 'Hacker' }, code: 'abcd-efgh-jkmn' });
pruefe('Eigene Meldungen bleiben lesbar', a.fehler === 'Unbekannte Person', a);
a = post({ action: 'gibtsnicht', code: 'abcd-efgh-jkmn' });
pruefe('Unbekannte Aktion wie bisher (für den Hinweis „neues Apps Script“)', a.fehler === 'Unbekannte Aktion', a);
a = post({ action: 'produkt', op: 'loeschen', alt: 'Testkäse', von: 'Emil', code: 'abcd-efgh-jkmn' });
const archiv = blaetter['Produkte gelöscht'];
pruefe('Gelöschtes Produkt landet in „Produkte gelöscht“', a.ok === true && blaetter.Produkte.rows.length === 1 && archiv && archiv.rows[1][0] === 'Emil' && archiv.rows[1][2] === 'Testkäse', a);

// ---------- 4.8: Startseite mit einer Anfrage ----------
a = get({ action: 'start', code: 'abcd-efgh-jkmn', ich: 'Levi' });
pruefe('start: ein Paket mit allen Teilen', a.ok && ['konto', 'produkte', 'bons', 'einkauf', 'haushalt', 'putzplan'].every(k => a.paket[k] && a.paket[k].ok), a);
pruefe('start: ohne Code abgelehnt', get({ action: 'start' }).zugriff === false, {});

// ---------- 4.8: Benachrichtigungen ----------
const C = 'abcd-efgh-jkmn';
a = post({ action: 'profil', profil: { name: 'Levi', push: 'putz,hinweis,ruhe,unsinn' }, code: C });
pruefe('Profil: nur bekannte Benachrichtigungs-Arten werden gespeichert', a.ok && a.profile.Levi.push === 'putz,hinweis,ruhe', a.profile);
post({ action: 'profil', profil: { name: 'Emil', push: 'hinweis,termin' }, code: C });
a = post({ action: 'pushtest', von: 'Levi', code: C });
pruefe('Test ohne Schlüssel: klare Meldung', a.ok === false && /ONESIGNAL_KEY/.test(a.fehler), a);
eigenschaften.ONESIGNAL_KEY = 'geheim';
a = post({ action: 'pushtest', von: 'Levi', code: C });
const t = pushAnfragen[pushAnfragen.length - 1];
pruefe('Test mit Schlüssel: geht an Levi per external_id, Schlüssel im Kopf', a.ok && t && t.nachricht.include_aliases.external_id.join() === 'Levi'
  && t.nachricht.target_channel === 'push' && t.kopf.Authorization === 'Key geheim' && t.nachricht.app_id, t);
pushAnfragen = [];
post({ action: 'haushalt', op: 'neu', von: 'Emil', eintrag: { art: 'Hinweis', titel: 'Spülmaschine bitte abends' }, code: C });
pruefe('Neuer Hinweis von Emil: nur an Levi (Rieke hat nichts eingeschaltet, Emil nicht an sich selbst)',
  pushAnfragen.length === 1 && pushAnfragen[0].nachricht.include_aliases.external_id.join() === 'Levi' && /Emil/.test(pushAnfragen[0].nachricht.contents.de), pushAnfragen);
pushAnfragen = [];
post({ action: 'haushalt', op: 'neu', von: 'Levi', eintrag: { art: 'Termin', titel: 'Handwerker', von: '10.12.2026', uhrzeit: '10:00', zuhause: true }, code: C });
pruefe('Neuer Termin mit „zu Hause“: an Emil (hat „termin“), nicht an Levi', pushAnfragen.length === 1 && pushAnfragen[0].nachricht.include_aliases.external_id.join() === 'Emil', pushAnfragen);
pushAnfragen = []; jetztStunde = '23';
post({ action: 'haushalt', op: 'neu', von: 'Emil', eintrag: { art: 'Hinweis', titel: 'Nachts' }, code: C });
pruefe('Ruhezeit: nachts kommt es bei Levi erst um 8 Uhr', pushAnfragen.length === 1 && pushAnfragen[0].nachricht.send_after === '2026-12-09T08:00:00+01:00', pushAnfragen);
pushAnfragen = []; jetztStunde = '8';
g.morgenBenachrichtigung();
const morgen = pushAnfragen.find(x => x.nachricht.include_aliases.external_id.join() === 'Levi');
pruefe('Morgens (Tag 9 der Runde): Levi bekommt „Du bist dran: Bad – bald fällig“', morgen && /Du bist dran: Bad – bald fällig/.test(morgen.nachricht.contents.de), pushAnfragen.map(x => x.nachricht.contents.de));
pruefe('Morgens: Emil hat „putz“ aus und bekommt nichts', !pushAnfragen.some(x => x.nachricht.include_aliases.external_id.join() === 'Emil'), pushAnfragen);
pushAnfragen = [];
a = post({ action: 'feedback', feedback: { von: 'Levi', text: 'x' }, code: C });
pruefe('Andere Aktionen schicken nichts', a.ok && pushAnfragen.length === 0, pushAnfragen);
delete eigenschaften.ONESIGNAL_KEY;

eigenschaften = {};
g.ScriptApp.getProjectTriggers = () => [];
let trigger = 0;
const tb = { onWeekDay: () => tb, everyDays: () => tb, atHour: () => tb, inTimezone: () => tb, create: () => { trigger++; } };
g.ScriptApp.newTrigger = () => ({ timeBased: () => tb });
g.ScriptApp.WeekDay = { SUNDAY: 'SUNDAY' };
g.wochenBackup = () => {};
vm.runInContext('wochenBackup = () => {}', g);
g.sicherheitEinrichten();
const neu = eigenschaften.WG_CODE;
pruefe('sicherheitEinrichten legt Code (xxxx-xxxx-xxxx), Backup- und Morgen-Zeitplan an', /^[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}$/.test(neu) && trigger === 2, { neu, trigger });
g.sicherheitEinrichten();
pruefe('… ein zweites Mal ändert den Code nicht', eigenschaften.WG_CODE === neu, eigenschaften);

// Kopie der Putzplan-Logik im Apps Script muss zu logic.js passen
const kopie = require('child_process').spawnSync('node', [path.join(__dirname, '../werkzeuge/logik-kopieren.js'), '--pruefen'], { encoding: 'utf8' });
console.log(kopie.stdout.trim()); if (kopie.status) fehler++;
process.exitCode = fehler ? 1 : 0;
