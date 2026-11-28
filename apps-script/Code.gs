/**
 * WG Tool – Apps Script für das Google Sheet „WG Einkaufsliste“
 *
 * Einrichten (einmalig, im Google Sheet):
 * 1. Erweiterungen → Apps Script → diesen Code komplett einfügen → Speichern.
 * 2. Oben die Funktion „setup“ auswählen → Ausführen → Zugriff erlauben.
 *    Legt die Blätter „Bons“ und „Positionen“ an und füllt die Spalte „Stichwörter“.
 * 3. Bereitstellen → Neue Bereitstellung → Typ „Web-App“
 *    Ausführen als: Ich · Zugriff: Jeder → Bereitstellen.
 * 4. Die Web-App-URL (endet auf /exec) beim ersten Start der App einfügen.
 */

const BLATT_PRODUKTE = 'Produkte';
const BLATT_BONS = 'Bons';
const BLATT_POSITIONEN = 'Positionen';

const KOPF_BONS = ['Bon-ID', 'Datum', 'Laden', 'Bonsumme', 'Bonus', 'Gemeinsam', 'Pro Person',
  'Bezahlt von', 'Geteilt mit', 'Eingetragen von', 'Erstellt am', 'Splitwise'];
const KOPF_POSITIONEN = ['Bon-ID', 'Artikel', 'Preis', 'Entscheidung', 'Grund'];
const BLATT_FEEDBACK = 'Feedback';
const KOPF_FEEDBACK = ['Datum', 'Von', 'Art', 'Nachricht', 'App-Version', 'Gerät', 'Status'];

// Stichwörter, mit denen die App Bonzeilen den Produkten zuordnet.
// Ein Stichwort passt, wenn ein Wort auf dem Bon damit anfängt (Groß-/Kleinschreibung egal, ä = ae).
const STICHWOERTER = {
  'Gouda (Scheiben, jung, gerieben)': 'gouda',
  'Butterkäse': 'butterkäse',
  'Milram Käse XXL': 'milram',
  'Bio-Käsescheiben': 'käsescheiben, käse scheiben',
  'Grana Padano / Parmesan': 'grana, parmesan, parmigiano',
  'Mozzarella (gerieben, Kugel)': 'mozzarella',
  'Rahmkäse': 'rahmkäse',
  'Hirtenkäse': 'hirtenkäse, feta',
  'Gratinkäse': 'gratinkäse, gratin',
  'Sandwichbrot / Toast (Körner, Vollkorn, Dinkel)': 'sandwich, toast, körner balance, körnerbalance, dinkelsandwich',
  'Landbrötchen / Mehrkorn-Landbrötchen': 'landbrötchen, mehrkorn',
  'Bio-Kernbrötchen': 'kernbrötchen',
  'Dinkel-Kürbisbrot': 'kürbisbrot, dinkel kürbis',
  'Butterlaugenecken': 'butterlaugen, laugenecke',
  'Andere Brötchen (Rosen, Chia, Vollkorn, Kürbiskern)': 'brötchen, rosenbrötchen, chia, kürbiskern',
  'Franzbrötchen': 'franzbrötchen',
  'Croissant Nuss-Nougat': 'croissant',
  'Berliner': 'berliner',
  'Veganer Aufschnitt (Hauchschnitt Curry, Schinken Spicker, Salami)': 'hauchschnitt, spicker, salami, aufschnitt, schinken',
  'Müsli (Kölln)': 'müsli, kölln',
  'Granola Bits / Müsliriegel': 'granola, müsliriegel',
  'Knusper Schoklis': 'schokli, knusper',
  'Gewürzquark': 'gewürzquark, kräuterquark, quark',
  'Tofu': 'tofu',
  'Veganer Bacon': 'bacon',
  'Haferdrink': 'haferdrink, hafer drink, hafer',
  'Apfelsaft': 'apfelsaft, direktsaft',
  'Filterkaffee': 'kaffee, filterkaffee',
  'Tee': 'tee, kräutertee',
  'Spezi inkl. Pfand': 'spezi, paulaner',
  'Trinkmahlzeit Vanille': 'trinkmahlzeit',
  'Nudeln (Farfalle, Penne, Orecchiette …)': 'farfalle, penne, orecchiette, cellentani, spaghetti, fusilli, nudeln, mezze, pasta',
  'Pesto': 'pesto',
  'Tomatenprodukte (passiert, gehackt, Pizzatomaten)': 'passiert, gehackt, stückig, pizzatomate, tomaten mit',
  'Brühe': 'brühe, gemüsebrühe',
  'Ketchup': 'ketchup',
  'Sriracha-Mayo': 'sriracha, mayo',
  'Olivenöl': 'olivenöl, öl',
  'Gewürze (z. B. Kümmel)': 'kümmel, gewürz, pfeffer, salz, paprikapulver',
  'Süß-Sauer-Sauce': 'süß sauer, süßsauer',
  'Reis (Express, Kochbeutel)': 'reis, basmati',
  'Zwiebeln': 'zwiebel',
  'Knoblauch': 'knoblauch',
  'Möhren': 'möhre, karotte',
  'Porree': 'porree, lauch',
  'Champignons': 'champignon',
  'Äpfel': 'äpfel, tafelapfel, tafeläpfel',
  'Apfelmark': 'apfelmark',
  'Paprika': 'paprika, spitzpaprika',
  'Rispentomaten': 'rispentomate, tomate',
  'Cherrytomaten': 'cherrytomate, cherry, cocktailtomate',
  'Kartoffeln': 'kartoffel',
  'Zucchini': 'zucchini',
  'Trauben': 'traube',
  'Kiwi': 'kiwi',
  'Feldsalat': 'feldsalat, salat',
  'Gurken': 'gurke',
  'Lauchzwiebeln': 'lauchzwiebel, frühlingszwiebel',
  'Datteln': 'dattel',
  'Schwarze Johannisbeere': 'johannisbeer',
  'Margarine / Butter (Rama, Alsan, Deli Reform, Meggle)': 'rama, alsan, deli reform, meggle, margarine, butter',
  'Crème fraîche': 'creme fraiche, cremefraiche',
  'Rama Cremefine': 'cremefine, rama cremefine',
  'Grießpudding': 'grießpudding, griesspudding, pudding',
  'Quarkkissen Vanille': 'quarkkissen',
  'Erdbeer-Marmelade / Fruchtaufstrich': 'marmelade, fruchtaufstrich, konfitüre, zentis',
  'Nutella': 'nutella',
  'Milka Haselnusscreme': 'milka, haselnusscreme',
  'Spülmaschinen-Tabs': 'tabs, geschirrspül',
  'Reiniger (Frosch, Küchenreiniger)': 'reiniger, frosch, küchenreiniger',
  'Spülmaschinensalz': 'spülmaschinensalz, regeneriersalz',
  'Topfschwämme': 'schwamm, schwämme, topfschw',
  'Toilettenpapier': 'toilettenpap, klopapier',
  'Müllbeutel': 'müllbeutel, müllsack',
  'Taschentücher': 'taschentüch',
  'Feuerzeuge': 'feuerzeug, elektronikfeuerzeug',
  'Waschgel / Körperpflege': 'waschgel, duschgel, shampoo, zahnpasta, deo',
  'Frische Pasta (Tortelloni, Ravioli, Gnocchi, Spätzle)': 'tortelloni, tortellini, ravioli, gnocchi, spätzle, tagliatelle',
  'TK-Gerichte (Frosta, Iglo, Pfannengerichte)': 'tk, frosta, iglo, pfannengericht',
  'Köttbullar vegan': 'köttbullar',
  'Fertiggerichte (Knorr, Maggi Terrine)': 'knorr, maggi, terrine, hüttenschmaus',
  'Pizza (Dr. Oetker, Wagner Piccolinis)': 'pizza, piccolinis, ristorante',
  'Pizzasnack': 'pizzasnack',
  'Flammkuchenteig': 'flammkuchen',
  'Konserven (Kidney-Bohnen, Mais)': 'kidney, bohnen, mais, gemüsemais',
  'Süßigkeiten (Haribo, Happy Hippo, Waffeln, Kekse)': 'haribo, happy hippo, wafer, waffel, keks, schoko, bonbon, gummi',
  'Nüsse (Cashew-Mix)': 'cashew, nuss, nüsse',
  "Sweet 'n' Salty": 'sweet',
  'Chips (Kesselchips, Crunchips)': 'chips, crunchips'
};

/** Einmalig ausführen: legt Blätter an und füllt fehlende Stichwörter. */
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  blattMitKopf_(ss, BLATT_BONS, KOPF_BONS);
  blattMitKopf_(ss, BLATT_POSITIONEN, KOPF_POSITIONEN);
  blattMitKopf_(ss, BLATT_FEEDBACK, KOPF_FEEDBACK);

  const p = ss.getSheetByName(BLATT_PRODUKTE);
  if (!p) throw new Error('Blatt „' + BLATT_PRODUKTE + '“ fehlt. Bitte das Produkt-Blatt so benennen.');
  const kopf = p.getRange(1, 1, 1, p.getLastColumn()).getValues()[0];
  let spalte = kopf.indexOf('Stichwörter') + 1;
  if (!spalte) {
    spalte = kopf.length + 1;
    p.getRange(1, spalte).setValue('Stichwörter');
  }
  const n = p.getLastRow() - 1;
  if (n < 1) return;
  const namen = p.getRange(2, 1, n, 1).getValues();
  const vorhanden = p.getRange(2, spalte, n, 1).getValues();
  const KORREKTUREN = { 'äpfel, apfel': 'äpfel, tafelapfel, tafeläpfel' };  // alte, zu allgemeine Stichwörter
  const neu = namen.map((r, i) => {
    const alt = String(vorhanden[i][0] || '');
    return [KORREKTUREN[alt] || alt || STICHWOERTER[String(r[0]).trim()] || ''];
  });
  p.getRange(2, spalte, n, 1).setValues(neu);
}

function doGet(e) {
  const aktion = (e && e.parameter && e.parameter.action) || '';
  try {
    if (aktion === 'produkte') return json_({ ok: true, produkte: leseProdukte_() });
    if (aktion === 'bons') return json_({ ok: true, bons: leseBons_(Number(e.parameter.limit) || 30) });
    return json_({ ok: true, info: 'WG Tool läuft' });
  } catch (err) {
    return json_({ ok: false, fehler: String(err) });
  }
}

function doPost(e) {
  let body;
  try {
    body = JSON.parse(e.postData.contents);
    if (body.action === 'ocr') return json_({ ok: true, text: texterkennung_(body.bild, body.typ) });
  } catch (err) {
    return json_({ ok: false, fehler: String(err) });
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (body.action === 'saveBon') return json_({ ok: true, id: speichereBon_(body.bon, body.positionen) });
    if (body.action === 'addProdukt') { neuesProdukt_(body.produkt); return json_({ ok: true }); }
    if (body.action === 'feedback') { speichereFeedback_(body.feedback); return json_({ ok: true }); }
    return json_({ ok: false, fehler: 'Unbekannte Aktion' });
  } catch (err) {
    return json_({ ok: false, fehler: String(err) });
  } finally {
    lock.releaseLock();
  }
}

/**
 * Liest ein Bonfoto mit Googles Texterkennung: Das Bild wird kurz als Google-Dokument in Drive angelegt
 * (Google erkennt dabei den Text), der Text gelesen und die Datei sofort in den Papierkorb gelegt.
 */
function texterkennung_(base64, typ) {
  const grenze = 'wgtool' + Date.now();
  const meta = { name: 'WG-Tool Bon (temporär)', mimeType: 'application/vnd.google-apps.document' };
  const kopf = '--' + grenze + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(meta) +
    '\r\n--' + grenze + '\r\nContent-Type: ' + (typ || 'image/jpeg') + '\r\n\r\n';
  const fuss = '\r\n--' + grenze + '--';
  const daten = Utilities.newBlob(kopf).getBytes()
    .concat(Utilities.base64Decode(base64))
    .concat(Utilities.newBlob(fuss).getBytes());
  const antwort = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&ocrLanguage=de&fields=id', {
    method: 'post', contentType: 'multipart/related; boundary=' + grenze, payload: daten,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true
  });
  if (antwort.getResponseCode() >= 300) throw new Error('Texterkennung fehlgeschlagen: ' + antwort.getContentText().slice(0, 200));
  const id = JSON.parse(antwort.getContentText()).id;
  try {
    return DocumentApp.openById(id).getBody().getText();
  } finally {
    try { DriveApp.getFileById(id).setTrashed(true); } catch (e) { /* egal */ }
  }
}

/** Zum Testen im Editor: prüft, ob alle Berechtigungen da sind. */
function berechtigungenPruefen() {
  DriveApp.getRootFolder();
  UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/about?fields=user', { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } });
  Logger.log('Alles bereit für die Texterkennung.');
}

function leseProdukte_() {
  const p = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(BLATT_PRODUKTE);
  const werte = p.getDataRange().getValues();
  const kopf = werte.shift().map(String);
  const i = (name) => kopf.indexOf(name);
  return werte
    .filter(r => String(r[i('Produkt')]).trim())
    .map(r => ({
      produkt: String(r[i('Produkt')]).trim(),
      entscheidung: String(r[i('Entscheidung')] || '').trim(),
      gruppe: i('Gruppe') >= 0 ? String(r[i('Gruppe')] || '') : '',
      stichwoerter: i('Stichwörter') >= 0 ? String(r[i('Stichwörter')] || '') : ''
    }));
}

function leseBons_(limit) {
  const b = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(BLATT_BONS);
  if (!b || b.getLastRow() < 2) return [];
  const werte = b.getRange(2, 1, b.getLastRow() - 1, KOPF_BONS.length).getDisplayValues();
  return werte.slice(-limit).reverse().map(r => {
    const o = {};
    KOPF_BONS.forEach((k, j) => { o[k] = r[j]; });
    return o;
  });
}

function speichereBon_(bon, positionen) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const id = Utilities.getUuid().slice(0, 8);
  blattMitKopf_(ss, BLATT_BONS, KOPF_BONS).appendRow([
    id, alsText_(bon.datum), bon.laden, alsText_(bon.bonsumme), alsText_(bon.bonus), alsText_(bon.gemeinsam), alsText_(bon.proPerson),
    bon.bezahltVon, bon.geteiltMit, bon.eingetragenVon, alsText_(jetzt_()), 'offen'
  ]);
  const pos = blattMitKopf_(ss, BLATT_POSITIONEN, KOPF_POSITIONEN);
  const zeilen = (positionen || []).map(x => [id, alsText_(x.artikel), alsText_(x.preis), x.entscheidung, x.grund]);
  if (zeilen.length) pos.getRange(pos.getLastRow() + 1, 1, zeilen.length, KOPF_POSITIONEN.length).setValues(zeilen);
  return id;
}

function speichereFeedback_(f) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  blattMitKopf_(ss, BLATT_FEEDBACK, KOPF_FEEDBACK).appendRow([
    alsText_(jetzt_()), f.von || '', f.art || '', alsText_(String(f.text || '').slice(0, 5000)), alsText_(f.version), f.geraet || '', 'neu'
  ]);
}

function neuesProdukt_(x) {
  const p = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(BLATT_PRODUKTE);
  const kopf = p.getRange(1, 1, 1, p.getLastColumn()).getValues()[0].map(String);
  const zeile = kopf.map(k => ({
    'Produkt': x.produkt, 'Entscheidung': x.entscheidung, 'Gruppe': 'Neu',
    'Bisher': 'aus der App', 'Notiz': x.notiz || '', 'Stichwörter': x.stichwoerter || ''
  }[k] || ''));
  p.appendRow(zeile);
}

function blattMitKopf_(ss, name, kopf) {
  let s = ss.getSheetByName(name);
  if (!s) {
    s = ss.insertSheet(name);
    s.getRange(1, 1, 1, kopf.length).setValues([kopf]).setFontWeight('bold').setBackground('#f3f3f3');
    s.setFrozenRows(1);
  }
  return s;
}

/** Text so speichern, dass Google ihn nicht in ein Datum oder eine Zahl umwandelt (z. B. „1.6“ oder „05.11.2026“). */
function alsText_(v) {
  return v === null || v === undefined || v === '' ? '' : "'" + String(v);
}

/** Zeitstempel in deutscher Zeit, unabhängig von der Zeitzone des Sheets. */
function jetzt_() {
  return Utilities.formatDate(new Date(), 'Europe/Berlin', 'dd.MM.yyyy HH:mm');
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
