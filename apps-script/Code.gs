/**
 * WG Tool – Apps Script für das Google Sheet „WG Tool“ · Stand 4.10 (Tauschen direkt oder an alle, teilweise erledigt; davor 4.9: Special-Einkaufslisten, wiederkehrende Special-Aufgaben, Bad-Checkliste)
 *
 * Einrichten (einmalig, im Google Sheet):
 * 1. Erweiterungen → Apps Script → diesen Code komplett einfügen → Speichern.
 * 2. Oben die Funktion „setup“ auswählen → Ausführen → Zugriff erlauben.
 *    Legt die Blätter „Bons“ und „Positionen“ an und füllt die Spalte „Stichwörter“.
 * 3. Bereitstellen → Neue Bereitstellung → Typ „Web-App“
 *    Ausführen als: Ich · Zugriff: Jeder → Bereitstellen.
 * 4. Die Web-App-URL (endet auf /exec) beim ersten Start der App einfügen.
 * 5. Seit 4.6: Einmal die Funktion „sicherheitEinrichten“ ausführen. Sie legt den WG-Code an (steht danach im
 *    Ausführungsprotokoll und in den Script-Eigenschaften unter WG_CODE) und das wöchentliche Backup.
 *    Ohne gültigen WG-Code beantwortet das Script keine Anfrage. Der Code steht nie hier im Code.
 * 6. Seit 4.8: In den Script-Eigenschaften ONESIGNAL_KEY = App API Key von OneSignal eintragen (nie in den Code),
 *    dann „sicherheitEinrichten“ noch einmal ausführen (legt die Morgen-Benachrichtigung um 8 Uhr an) und mit
 *    „testBenachrichtigung“ prüfen.
 */

const BLATT_PRODUKTE = 'Produkte';
const BLATT_PRODUKTE_GELOESCHT = 'Produkte gelöscht';
const BACKUP_ORDNER = 'WG Tool Backups';
const BACKUP_ANZAHL = 52;  // so viele wöchentliche Backups bleiben (ein Jahr), ältere wandern in den Papierkorb
const BLATT_BONS = 'Bons';
const BLATT_POSITIONEN = 'Positionen';

const KOPF_BONS = ['Bon-ID', 'Datum', 'Laden', 'Bonsumme', 'Bonus', 'Gemeinsam', 'Pro Person',
  'Bezahlt von', 'Geteilt mit', 'Eingetragen von', 'Erstellt am', 'Splitwise'];
const KOPF_POSITIONEN = ['Bon-ID', 'Artikel', 'Preis', 'Entscheidung', 'Grund'];
const BLATT_BUCHUNGEN = 'Buchungen';
const PERSONEN = ['Levi', 'Emil', 'Rieke'];
// Saldo-Änderung pro Person: positiv = bekommt Geld, negativ = schuldet Geld.
const KOPF_BUCHUNGEN = ['ID', 'Datum', 'Art', 'Beschreibung', 'Bezahlt von', 'Betrag', 'Levi', 'Emil', 'Rieke',
  'Eingetragen von', 'Erstellt am', 'Bon-ID', 'Storniert'];
const BLATT_PROFILE = 'Profile';
// Notfallkontakt und Geburtstag seit 4.5, zweiter Notfallkontakt seit 4.5.1 (neue Spalten hinten, alte Zeilen bleiben gültig)
const KOPF_PROFILE = ['Name', 'Auszahlungsweg', 'PayPal', 'IBAN', 'Geändert am', 'Notfall Name', 'Notfall Wer', 'Notfall Telefon', 'Geburtstag',
  'Notfall 2 Name', 'Notfall 2 Wer', 'Notfall 2 Telefon', 'Benachrichtigungen'];
const BLATT_FEEDBACK = 'Feedback';
const KOPF_FEEDBACK = ['Datum', 'Von', 'Art', 'Nachricht', 'App-Version', 'Gerät', 'Status'];
// Einkaufsliste: Liste = „gemeinsam“ oder der Name einer Person (private Liste, sehen die anderen nicht automatisch).
// Status: fehlt / erledigt / gelöscht. Erledigtes verschwindet nach 7 Tagen aus der App (bleibt im Sheet).
const BLATT_EINKAUF = 'Einkauf';
const KOPF_EINKAUF = ['ID', 'Name', 'Liste', 'Status', 'Eingetragen von', 'Erstellt am', 'Erledigt von', 'Erledigt am', 'Bon-ID', 'Kommentar', 'Bringt mit'];
// Special-Einkaufslisten (seit 4.9), z. B. IKEA oder Baumarkt: Art „geteilt“ (alle sehen sie) oder „privat“ (nur wer sie angelegt hat).
// Einträge stehen im Blatt „Einkauf“ mit Liste = „L:<ID>“. Nach dem Einkauf wird die Liste gelöscht (Status „gelöscht“, bleibt im Sheet).
const BLATT_LISTEN = 'Einkaufslisten';
const KOPF_LISTEN = ['ID', 'Name', 'Art', 'Eingetragen von', 'Erstellt am', 'Status', 'Gelöscht von', 'Gelöscht am'];
// Putzplan (seit 4.5): Haupt = Küche/Bad/Staub & Boden pro 10-Tage-Runde (Spalte „Woche“ = erster Tag der Runde; Zeile entsteht beim Abhaken),
// Zusatz = Special-Aufgaben, Erinnerung = „Erinnern“-Knopf, Tausch = Aufgabe zum Tausch angeboten (Zuständig = wer angenommen hat)
// Seit 4.9: Regelmäßig = wiederkehrende Special-Aufgabe (Rhythmus steht in der App, logic.js), eine Zeile pro Durchgang;
// Check = Punkt der Checkliste unter einer Hauptaufgabe (z. B. Duschabfluss unter Bad), Notiz = der Punkt.
const BLATT_PUTZPLAN = 'Putzplan';
const KOPF_PUTZPLAN = ['ID', 'Art', 'Aufgabe', 'Woche', 'Zuständig', 'Ampel', 'Notiz', 'Status', 'Eingetragen von', 'Erstellt am', 'Erledigt von', 'Erledigt am', 'Geändert von', 'Geändert am'];
// Haushalt: ein Datenbestand für Kalender und Hinweise. Art: Termin / Abwesenheit / Hinweis / Info (Wichtige Infos, seit 4.3).
// Von/Bis als TT.MM.JJJJ (Hinweise ohne Datum). Zuhause = „ja“, wenn jemand zu Hause sein muss.
// Antworten: „Levi:ja;Emil:nein“. Status: offen / erledigt / gelöscht. Alle dürfen alles ändern.
const BLATT_HAUSHALT = 'Haushalt';
const KOPF_HAUSHALT = ['ID', 'Art', 'Titel', 'Von', 'Bis', 'Uhrzeit', 'Personen', 'Zuhause', 'Antworten', 'Notiz',
  'Eingetragen von', 'Erstellt am', 'Status', 'Geändert von', 'Geändert am'];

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
  blattMitKopf_(ss, BLATT_PROFILE, KOPF_PROFILE);
  blattMitKopf_(ss, BLATT_EINKAUF, KOPF_EINKAUF);
  blattMitKopf_(ss, BLATT_LISTEN, KOPF_LISTEN);
  blattMitKopf_(ss, BLATT_HAUSHALT, KOPF_HAUSHALT);
  blattMitKopf_(ss, BLATT_PUTZPLAN, KOPF_PUTZPLAN);
  blattMitKopf_(ss, BLATT_BUCHUNGEN, KOPF_BUCHUNGEN);  // Startstand wird in der App eingetragen (keine Beträge im Code)

  const p = ss.getSheetByName(BLATT_PRODUKTE);
  if (!p) throw meldung_('Blatt „' + BLATT_PRODUKTE + '“ fehlt. Bitte das Produkt-Blatt so benennen.');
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
  if (!zugriffErlaubt_(e && e.parameter && e.parameter.code)) return keinZugriff_();
  try {
    if (aktion === 'produkte') return json_({ ok: true, produkte: leseProdukte_() });
    if (aktion === 'bons') return json_({ ok: true, bons: leseBons_(Number(e.parameter.limit) || 30) });
    if (aktion === 'bon') return json_({ ok: true, bon: leseBonDetails_(e.parameter.id) });
    if (aktion === 'haushalt') return json_({ ok: true, haushalt: leseHaushalt_() });
    if (aktion === 'einkauf') return json_({ ok: true, einkauf: leseEinkauf_(e.parameter.ich), listen: leseListen_(e.parameter.ich) });
    if (aktion === 'putzplan') return json_({ ok: true, putzplan: lesePutzplan_() });
    if (aktion === 'konto') return json_(Object.assign({ ok: true, profile: leseProfile_() }, leseKonto_(Number(e.parameter.limit) || 100)));
    if (aktion === 'start') return json_({ ok: true, paket: startPaket_(e.parameter.ich) });
    return json_({ ok: true, info: 'WG Tool läuft' });
  } catch (err) {
    return fehlerAntwort_(err);
  }
}

function doPost(e) {
  let body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return keinZugriff_();
  }
  if (!zugriffErlaubt_(body && body.code)) return keinZugriff_();
  try {
    if (body.action === 'ocr') return json_({ ok: true, text: texterkennung_(body.bild, body.typ) });
  } catch (err) {
    return fehlerAntwort_(err);
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  let antwort;
  try {
    antwort = fuehreAus_(body);
  } catch (err) {
    return fehlerAntwort_(err);
  } finally {
    lock.releaseLock();
  }
  // 4.8: Benachrichtigungen nach der Änderung – ein Fehler dabei ändert nichts am Ergebnis
  if (antwort.ok) { try { benachrichtigeNach_(body); } catch (err) { console.error('Push: ' + err); } }
  return json_(antwort);
}

function fuehreAus_(body) {
  {
    if (body.action === 'saveBon') return { ok: true, id: speichereBon_(body.bon, body.positionen) };
    if (body.action === 'buchung') return { ok: true, id: neueBuchung_(body.buchung) };
    if (body.action === 'storno') { storniere_(body.id, body.von); return { ok: true }; }
    if (body.action === 'profil') { speichereProfil_(body.profil); return { ok: true, profile: leseProfile_() }; }
    if (body.action === 'addProdukt') { neuesProdukt_(body.produkt); return { ok: true }; }
    if (body.action === 'produkt') { aendereProdukt_(body); return { ok: true, produkte: leseProdukte_() }; }
    if (body.action === 'feedback') { speichereFeedback_(body.feedback); return { ok: true }; }
    if (body.action === 'haushalt') { const id = aendereHaushalt_(body); return { ok: true, id, haushalt: leseHaushalt_() }; }
    if (body.action === 'einkauf') { const id = aendereEinkauf_(body); return { ok: true, id, einkauf: leseEinkauf_(body.von), listen: leseListen_(body.von) }; }
    if (body.action === 'putzplan') { const id = aenderePutzplan_(body); return { ok: true, id, putzplan: lesePutzplan_() }; }
    if (body.action === 'pushtest') {
      const r = sendePush_([body.von], 'Test: Benachrichtigungen funktionieren ✓', 'test');
      if (r.fehler) throw meldung_(r.fehler);
      return { ok: true, gesendet: r.gesendet };
    }
    return { ok: false, fehler: 'Unbekannte Aktion' };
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
  if (antwort.getResponseCode() >= 300) {
    console.error('Texterkennung: ' + antwort.getResponseCode() + ' ' + antwort.getContentText().slice(0, 500));
    throw meldung_('Texterkennung hat nicht geklappt – bitte nochmal versuchen oder von Hand eintragen.');
  }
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
  if (bon.salden) {
    neueBuchung_({ datum: bon.datum, art: 'Bon', beschreibung: (bon.laden || 'Einkauf') + ' (gemeinsam ' + bon.gemeinsam + ')',
      bezahltVon: bon.bezahltVon, betrag: bon.gemeinsamEuro || 0, salden: bon.salden, eingetragenVon: bon.eingetragenVon, bonId: id });
  }
  return id;
}

/** Eine Buchung: Bon, Ausgabe, Ausgleich oder Startstand. salden = Änderung pro Person in Euro. */
function neueBuchung_(x) {
  const summe = PERSONEN.reduce((a, p) => a + Math.round((Number(x.salden && x.salden[p]) || 0) * 100), 0);
  if (summe !== 0) throw meldung_('Buchung geht nicht auf (Summe ' + (summe / 100) + ' €)');
  const id = Utilities.getUuid().slice(0, 8);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  blattMitKopf_(ss, BLATT_BUCHUNGEN, KOPF_BUCHUNGEN).appendRow([
    id, alsText_(x.datum || Utilities.formatDate(new Date(), 'Europe/Berlin', 'dd.MM.yyyy')), x.art || '', alsText_(x.beschreibung || ''),
    x.bezahltVon || '', Number(x.betrag) || 0,
    ...PERSONEN.map(p => Math.round((Number(x.salden[p]) || 0) * 100) / 100),
    x.eingetragenVon || '', alsText_(jetzt_()), x.bonId || '', ''
  ]);
  return id;
}

/** Kontostand (Summe aller nicht stornierten Buchungen) und die letzten Buchungen. */
function leseKonto_(limit) {
  const b = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(BLATT_BUCHUNGEN);
  const salden = { Levi: 0, Emil: 0, Rieke: 0 };
  if (!b || b.getLastRow() < 2) return { salden, buchungen: [] };
  const werte = b.getRange(2, 1, b.getLastRow() - 1, KOPF_BUCHUNGEN.length).getValues();
  const text = b.getRange(2, 1, b.getLastRow() - 1, KOPF_BUCHUNGEN.length).getDisplayValues();
  const cent = { Levi: 0, Emil: 0, Rieke: 0 };
  const liste = werte.map((r, i) => {
    const o = { id: String(r[0]), datum: text[i][1], art: String(r[2]), beschreibung: text[i][3], bezahltVon: String(r[4]),
      betrag: Number(r[5]) || 0, eingetragenVon: String(r[9]), erstellt: text[i][10], bonId: String(r[11]), storniert: String(r[12] || '') };
    o.salden = {};
    PERSONEN.forEach((p, j) => { o.salden[p] = Number(r[6 + j]) || 0; });
    if (!o.storniert) PERSONEN.forEach(p => { cent[p] += Math.round(o.salden[p] * 100); });
    return o;
  });
  PERSONEN.forEach(p => { salden[p] = cent[p] / 100; });
  return { salden, buchungen: liste.slice(-limit).reverse() };
}

/** Profile der Mitbewohner:innen: Auszahlungsweg (für „Ausgleich“), Notfallkontakt und Geburtstag (seit 4.5). */
function profilBlatt_() {
  const b = blattMitKopf_(SpreadsheetApp.getActiveSpreadsheet(), BLATT_PROFILE, KOPF_PROFILE);
  const kopf = b.getRange(1, 1, 1, KOPF_PROFILE.length).getValues()[0];
  KOPF_PROFILE.forEach((k, i) => { if (!kopf[i]) b.getRange(1, i + 1).setValue(k).setFontWeight('bold').setBackground('#f3f3f3'); });
  return b;
}

function leseProfile_() {
  const b = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(BLATT_PROFILE);
  const profile = {};
  if (!b || b.getLastRow() < 2) return profile;
  b.getRange(2, 1, b.getLastRow() - 1, KOPF_PROFILE.length).getDisplayValues().forEach(r => {
    if (r[0]) profile[r[0]] = { weg: r[1], paypal: r[2], iban: r[3], notfallName: r[5], notfallWer: r[6], notfallTel: r[7], geburtstag: r[8],
      notfall2Name: r[9], notfall2Wer: r[10], notfall2Tel: r[11], push: r[12] || '' };
  });
  return profile;
}

// Nur Felder, die die App mitschickt, werden überschrieben – so löscht eine ältere App-Version nichts.
function speichereProfil_(x) {
  if (PERSONEN.indexOf(x.name) < 0) throw meldung_('Unbekannte Person');
  const b = profilBlatt_();
  const namen = b.getLastRow() > 1 ? b.getRange(2, 1, b.getLastRow() - 1, 1).getValues().map(r => String(r[0])) : [];
  const i = namen.indexOf(x.name);
  const zeile = i >= 0 ? b.getRange(i + 2, 1, 1, KOPF_PROFILE.length).getDisplayValues()[0].map(alsText_) : KOPF_PROFILE.map(() => '');
  const setze = (feld, spalte, wert) => { if (x[feld] !== undefined) zeile[spalte] = wert; };
  zeile[0] = x.name;
  setze('weg', 1, x.weg || '');
  setze('paypal', 2, alsText_(String(x.paypal || '').slice(0, 200)));
  setze('iban', 3, alsText_(String(x.iban || '').replace(/\s+/g, ' ').slice(0, 40)));
  setze('notfallName', 5, alsText_(String(x.notfallName || '').trim().slice(0, 80)));
  setze('notfallWer', 6, alsText_(String(x.notfallWer || '').trim().slice(0, 40)));
  setze('notfallTel', 7, alsText_(String(x.notfallTel || '').trim().slice(0, 40)));
  const gb = String(x.geburtstag || '').trim();
  if (gb && !/^\d{2}\.\d{2}\.\d{4}$/.test(gb)) throw meldung_('Geburtstag bitte als TT.MM.JJJJ');
  setze('geburtstag', 8, alsText_(gb));
  setze('notfall2Name', 9, alsText_(String(x.notfall2Name || '').trim().slice(0, 80)));
  setze('notfall2Wer', 10, alsText_(String(x.notfall2Wer || '').trim().slice(0, 40)));
  setze('notfall2Tel', 11, alsText_(String(x.notfall2Tel || '').trim().slice(0, 40)));
  setze('push', 12, alsText_(String(x.push || '').split(',').map(t => t.trim()).filter(t => PUSH_ARTEN.indexOf(t) >= 0).join(',') || 'aus'));
  zeile[4] = alsText_(jetzt_());
  if (i >= 0) b.getRange(i + 2, 1, 1, zeile.length).setValues([zeile]);
  else b.appendRow(zeile);
}

function storniere_(id, von) {
  const b = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(BLATT_BUCHUNGEN);
  const ids = b.getRange(2, 1, b.getLastRow() - 1, 1).getValues().map(r => String(r[0]));
  const i = ids.indexOf(String(id));
  if (i < 0) throw meldung_('Buchung nicht gefunden');
  const zelle = b.getRange(i + 2, KOPF_BUCHUNGEN.indexOf('Storniert') + 1);
  if (zelle.getValue()) throw meldung_('Schon storniert');
  zelle.setValue(alsText_('storniert von ' + (von || '?') + ' am ' + jetzt_()));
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

/** Produktliste in der App bearbeiten (seit 4.3). Produkte werden über ihren Namen gefunden.
 *  op: neu | aendern (alt = bisheriger Name) | stichwort (Bon-Wort an ein Produkt hängen) | loeschen */
function aendereProdukt_(x) {
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const p = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(BLATT_PRODUKTE);
    const kopf = p.getRange(1, 1, 1, p.getLastColumn()).getValues()[0].map(String);
    const spalte = (k) => { const i = kopf.indexOf(k); if (i < 0) throw meldung_('Spalte „' + k + '“ fehlt im Blatt Produkte'); return i + 1; };
    const namen = p.getLastRow() > 1 ? p.getRange(2, spalte('Produkt'), p.getLastRow() - 1, 1).getValues().map(r => String(r[0]).trim()) : [];
    const zeileVon = (name) => { const i = namen.indexOf(String(name || '').trim()); if (i < 0) throw meldung_('Produkt „' + name + '“ nicht gefunden'); return i + 2; };
    const text = (v, n) => alsText_(String(v || '').trim().slice(0, n || 200));
    const notiz = 'geändert von ' + (x.von || '?') + ' am ' + Utilities.formatDate(new Date(), 'Europe/Berlin', 'dd.MM.yyyy');
    if (x.op === 'neu') {
      const name = String(x.produkt && x.produkt.produkt || '').trim();
      if (!name) throw meldung_('Name fehlt');
      if (namen.indexOf(name) >= 0) throw meldung_('„' + name + '“ gibt es schon');
      const q = x.produkt;
      p.appendRow(kopf.map(k => ({ 'Produkt': text(name, 120), 'Entscheidung': q.entscheidung || 'Kommt drauf an', 'Gruppe': text(q.gruppe || 'Neu', 60),
        'Bisher': 'aus der App', 'Notiz': 'von ' + (x.von || '?') + ' am ' + Utilities.formatDate(new Date(), 'Europe/Berlin', 'dd.MM.yyyy'),
        'Stichwörter': text(q.stichwoerter) }[k] || '')));
      return;
    }
    const z = zeileVon(x.alt || (x.produkt && x.produkt.produkt));
    if (x.op === 'loeschen') {
      // Seit 4.6: Die Zeile wandert ins Blatt „Produkte gelöscht“ (mit wer/wann) – so geht nichts verloren.
      const zeile = p.getRange(z, 1, 1, kopf.length).getValues()[0];
      const archiv = blattMitKopf_(SpreadsheetApp.getActiveSpreadsheet(), BLATT_PRODUKTE_GELOESCHT, ['Gelöscht von', 'Gelöscht am'].concat(kopf));
      archiv.appendRow([x.von || '?', alsText_(jetzt_())].concat(zeile));
      p.deleteRow(z);
      return;
    }
    if (x.op === 'stichwort') {
      const c = spalte('Stichwörter');
      const alt = String(p.getRange(z, c).getValue() || '').split(',').map(w => w.trim()).filter(Boolean);
      const neu = String(x.stichwort || '').trim().toLowerCase();
      if (neu && alt.indexOf(neu) < 0) alt.push(neu);
      p.getRange(z, c).setValue(alsText_(alt.join(', ')));
      return;
    }
    if (x.op === 'aendern') {
      const q = x.produkt || {};
      const name = String(q.produkt || '').trim();
      if (!name) throw meldung_('Name fehlt');
      if (name !== String(x.alt).trim() && namen.indexOf(name) >= 0) throw meldung_('„' + name + '“ gibt es schon');
      p.getRange(z, spalte('Produkt')).setValue(text(name, 120));
      p.getRange(z, spalte('Entscheidung')).setValue(q.entscheidung || 'Kommt drauf an');
      if (kopf.indexOf('Gruppe') >= 0) p.getRange(z, spalte('Gruppe')).setValue(text(q.gruppe, 60));
      if (kopf.indexOf('Stichwörter') >= 0) p.getRange(z, spalte('Stichwörter')).setValue(text(q.stichwoerter));
      if (kopf.indexOf('Notiz') >= 0) p.getRange(z, spalte('Notiz')).setValue(notiz);
      return;
    }
    throw meldung_('Unbekannte Änderung');
  } finally { lock.releaseLock(); }
}

/** Einkaufsliste für eine Person: gemeinsame Einträge + ihre private Liste. Gelöschtes und alte Erledigte fallen weg. */
function leseEinkauf_(ich) {
  const b = einkaufBlatt_();
  if (b.getLastRow() < 2) return [];
  const werte = b.getRange(2, 1, b.getLastRow() - 1, KOPF_EINKAUF.length).getDisplayValues();
  const grenze = Date.now() - 7 * 24 * 3600 * 1000;
  const listen = leseListen_(ich).map(l => 'L:' + l.id);
  return werte.map(r => ({ id: r[0], name: r[1], liste: r[2], status: r[3], von: r[4], erstellt: r[5], erledigtVon: r[6], erledigtAm: r[7], bonId: r[8], kommentar: r[9], bringt: r[10] }))
    .filter(x => x.id && x.status !== 'gelöscht' && (x.liste === 'gemeinsam' || (ich && x.liste === ich) || listen.indexOf(x.liste) >= 0))
    .filter(x => x.status !== 'erledigt' || zeitAus_(x.erledigtAm) > grenze);
}

/** Special-Einkaufslisten (seit 4.9), die diese Person sieht: alle geteilten + eigene private, nicht gelöscht. */
function listenBlatt_() {
  return blattMitKopf_(SpreadsheetApp.getActiveSpreadsheet(), BLATT_LISTEN, KOPF_LISTEN);
}
function leseListen_(ich) {
  const b = listenBlatt_();
  if (b.getLastRow() < 2) return [];
  return b.getRange(2, 1, b.getLastRow() - 1, KOPF_LISTEN.length).getDisplayValues()
    .map(r => ({ id: r[0], name: r[1], art: r[2] === 'privat' ? 'privat' : 'geteilt', von: r[3], erstellt: r[4], status: r[5] }))
    .filter(l => l.id && l.status !== 'gelöscht' && (l.art === 'geteilt' || (ich && l.von === ich)));
}

/** Änderungen an der Einkaufsliste: neu, status, loeschen, abhaken (nach einem Bon), liste-neu / liste-loeschen / liste-zurueck (seit 4.9). */
/** Blatt „Einkauf“ – ergänzt fehlende Spalten (z. B. „Kommentar“ seit 4.3) in der Kopfzeile. */
function einkaufBlatt_() {
  const b = blattMitKopf_(SpreadsheetApp.getActiveSpreadsheet(), BLATT_EINKAUF, KOPF_EINKAUF);
  const kopf = b.getRange(1, 1, 1, KOPF_EINKAUF.length).getValues()[0];
  KOPF_EINKAUF.forEach((k, i) => { if (!kopf[i]) b.getRange(1, i + 1).setValue(k).setFontWeight('bold').setBackground('#f3f3f3'); });
  return b;
}

function aendereEinkauf_(x) {
  const b = einkaufBlatt_();
  const spalte = (k) => KOPF_EINKAUF.indexOf(k) + 1;
  const zeilen = b.getLastRow() < 2 ? [] : b.getRange(2, 1, b.getLastRow() - 1, KOPF_EINKAUF.length).getValues();
  const zeileVon = (id) => { const i = zeilen.findIndex(r => String(r[0]) === String(id)); if (i < 0) throw meldung_('Eintrag nicht gefunden'); return i + 2; };
  // Special-Einkaufslisten (seit 4.9): alle dürfen anlegen; geteilte darf jede:r löschen, private nur, wer sie angelegt hat
  if (x.op === 'liste-neu' || x.op === 'liste-loeschen' || x.op === 'liste-zurueck') {
    const von = String(x.von || '');
    if (PERSONEN.indexOf(von) < 0) throw meldung_('Bitte in den Einstellungen auswählen, wer du bist.');
    const lb = listenBlatt_();
    if (x.op === 'liste-neu') {
      const name = String(x.name || '').trim().slice(0, 40);
      if (!name) throw meldung_('Name der Liste fehlt');
      const id = Utilities.getUuid().slice(0, 8);
      lb.appendRow([id, alsText_(name), x.art === 'privat' ? 'privat' : 'geteilt', von, alsText_(jetzt_()), 'offen', '', '']);
      return id;
    }
    const lz = lb.getLastRow() < 2 ? [] : lb.getRange(2, 1, lb.getLastRow() - 1, KOPF_LISTEN.length).getDisplayValues();
    const i = lz.findIndex(r => r[0] === String(x.id));
    if (i < 0) throw meldung_('Liste nicht gefunden');
    if (lz[i][2] === 'privat' && lz[i][3] !== von) throw meldung_('Das ist eine private Liste von ' + lz[i][3]);
    const loeschen = x.op === 'liste-loeschen';
    lb.getRange(i + 2, KOPF_LISTEN.indexOf('Status') + 1, 1, 3).setValues([[loeschen ? 'gelöscht' : 'offen', loeschen ? von : '', loeschen ? alsText_(jetzt_()) : '']]);
    return String(x.id);
  }
  if (x.op === 'neu') {
    const name = String(x.name || '').trim().slice(0, 80);
    let liste = x.liste === 'gemeinsam' ? 'gemeinsam' : String(x.von || '');
    if (/^L:/.test(String(x.liste || ''))) {
      if (!leseListen_(x.von).some(l => 'L:' + l.id === String(x.liste))) throw meldung_('Die Liste gibt es nicht mehr');
      liste = String(x.liste);
    }
    if (!name || !liste) throw meldung_('Name fehlt');
    const da = zeilen.find(r => String(r[2]) === liste && String(r[3]) === 'fehlt' && String(r[1]).toLowerCase() === name.toLowerCase());
    if (da) return String(da[0]);
    const id = Utilities.getUuid().slice(0, 8);
    b.appendRow([id, alsText_(name), liste, 'fehlt', x.von || '', alsText_(jetzt_()), '', '', '', alsText_(String(x.kommentar || '').slice(0, 120))]);
    return id;
  }
  if (x.op === 'kommentar') {
    b.getRange(zeileVon(x.id), spalte('Kommentar')).setValue(alsText_(String(x.kommentar || '').trim().slice(0, 120)));
    return String(x.id);
  }
  // „Ich bring's mit“ (seit 4.5): nur für sich selbst eintragen oder wieder austragen
  if (x.op === 'bringt') {
    const person = x.person ? String(x.von || '') : '';
    if (x.person && PERSONEN.indexOf(person) < 0) throw meldung_('Unbekannte Person');
    b.getRange(zeileVon(x.id), spalte('Bringt mit')).setValue(person);
    return String(x.id);
  }
  if (x.op === 'status' || x.op === 'loeschen') {
    const z = zeileVon(x.id);
    const status = x.op === 'loeschen' ? 'gelöscht' : (x.status === 'erledigt' ? 'erledigt' : 'fehlt');
    b.getRange(z, spalte('Status')).setValue(status);
    if (x.op === 'status') b.getRange(z, spalte('Erledigt von'), 1, 2).setValues(status === 'erledigt' ? [[x.von || '', alsText_(jetzt_())]] : [['', '']]);
    return String(x.id);
  }
  if (x.op === 'abhaken') {
    (x.ids || []).forEach(id => {
      const z = zeileVon(id);
      if (String(b.getRange(z, spalte('Status')).getValue()) !== 'fehlt') return;
      b.getRange(z, spalte('Status')).setValue('erledigt');
      b.getRange(z, spalte('Erledigt von'), 1, 3).setValues([[x.von || '', alsText_(jetzt_()), x.bonId || '']]);
    });
    return '';
  }
  throw meldung_('Unbekannte Einkauf-Aktion');
}

/** Haushalt: offene Hinweise und alle Termine/Abwesenheiten, die heute oder später enden (Vergangenes verschwindet von allein). */
function leseHaushalt_() {
  const b = blattMitKopf_(SpreadsheetApp.getActiveSpreadsheet(), BLATT_HAUSHALT, KOPF_HAUSHALT);
  if (b.getLastRow() < 2) return [];
  const werte = b.getRange(2, 1, b.getLastRow() - 1, KOPF_HAUSHALT.length).getDisplayValues();
  const heute = new Date(); heute.setHours(0, 0, 0, 0);
  return werte.map(r => ({ id: r[0], art: r[1], titel: r[2], von: r[3], bis: r[4], uhrzeit: r[5], personen: r[6], zuhause: r[7] === 'ja',
      antworten: r[8], notiz: r[9], eingetragenVon: r[10], erstellt: r[11], status: r[12], geaendertVon: r[13], geaendertAm: r[14] }))
    .filter(x => x.id && x.status !== 'gelöscht')
    .filter(x => x.art === 'Info' ? true : x.art === 'Hinweis' ? x.status !== 'erledigt' : zeitAus_(x.bis || x.von) >= heute.getTime());
}

/** Änderungen im Haushalt: neu, aendern, antwort (Wer ist zu Hause?), erledigt, loeschen. */
function aendereHaushalt_(x) {
  const b = blattMitKopf_(SpreadsheetApp.getActiveSpreadsheet(), BLATT_HAUSHALT, KOPF_HAUSHALT);
  const sp = (k) => KOPF_HAUSHALT.indexOf(k) + 1;
  const ids = b.getLastRow() < 2 ? [] : b.getRange(2, 1, b.getLastRow() - 1, 1).getValues().map(r => String(r[0]));
  const zeile = (id) => { const i = ids.indexOf(String(id)); if (i < 0) throw meldung_('Eintrag nicht gefunden'); return i + 2; };
  const geaendert = (z) => b.getRange(z, sp('Geändert von'), 1, 2).setValues([[x.von || '', alsText_(jetzt_())]]);
  const e = x.eintrag || {};
  const art = ['Termin', 'Abwesenheit', 'Hinweis', 'Info'].indexOf(e.art) >= 0 ? e.art : 'Hinweis';
  const ohneDatum = art === 'Hinweis' || art === 'Info';
  const felder = () => [art, alsText_(String(e.titel || '').slice(0, 120)), alsText_(ohneDatum ? '' : e.von || ''),
    alsText_(ohneDatum ? '' : e.bis || ''), alsText_(e.uhrzeit || ''), (e.personen || []).join(', '), e.zuhause ? 'ja' : '',
    alsText_(e.antworten || ''), alsText_(String(e.notiz || '').slice(0, art === 'Info' ? 2000 : 500))];
  if (x.op === 'neu') {
    if (!String(e.titel || '').trim()) throw meldung_('Titel fehlt');
    const id = Utilities.getUuid().slice(0, 8);
    b.appendRow([id, ...felder(), x.von || '', alsText_(jetzt_()), 'offen', '', '']);
    return id;
  }
  const z = zeile(x.id);
  if (x.op === 'aendern') {
    if (!String(e.titel || '').trim()) throw meldung_('Titel fehlt');
    b.getRange(z, sp('Art'), 1, 9).setValues([felder()]);
  } else if (x.op === 'antwort') {
    const alt = String(b.getRange(z, sp('Antworten')).getValue() || '');
    const m = {};
    alt.split(';').forEach(t => { const [p, a] = t.split(':'); if (p && a) m[p.trim()] = a.trim(); });
    if (x.antwort) m[x.person] = x.antwort; else delete m[x.person];
    b.getRange(z, sp('Antworten')).setValue(alsText_(Object.keys(m).map(p => p + ':' + m[p]).join(';')));
  } else if (x.op === 'erledigt' || x.op === 'loeschen') {
    b.getRange(z, sp('Status')).setValue(x.op === 'erledigt' ? 'erledigt' : 'gelöscht');
  } else if (x.op === 'wiederherstellen') {
    b.getRange(z, sp('Status')).setValue('offen');
  } else throw meldung_('Unbekannte Haushalt-Aktion');
  geaendert(z);
  return String(x.id);
}

/** Putzplan lesen (seit 4.5): Hauptaufgaben komplett (für „Saubere Wochen in Folge“),
 *  Zusatzaufgaben bis 14 Tage nach dem Erledigen, Erinnerungen der letzten 3 Tage. */
function putzBlatt_() {
  const b = blattMitKopf_(SpreadsheetApp.getActiveSpreadsheet(), BLATT_PUTZPLAN, KOPF_PUTZPLAN);
  const kopf = b.getRange(1, 1, 1, KOPF_PUTZPLAN.length).getValues()[0];
  KOPF_PUTZPLAN.forEach((k, i) => { if (!kopf[i]) b.getRange(1, i + 1).setValue(k).setFontWeight('bold').setBackground('#f3f3f3'); });
  return b;
}

function lesePutzplan_() {
  const b = putzBlatt_();
  if (b.getLastRow() < 2) return [];
  const werte = b.getRange(2, 1, b.getLastRow() - 1, KOPF_PUTZPLAN.length).getDisplayValues();
  const tag = 24 * 3600 * 1000;
  const alle = werte.map(r => ({ id: r[0], art: r[1], aufgabe: r[2], woche: r[3], zustaendig: r[4], ampel: r[5], notiz: r[6], status: r[7],
      eingetragenVon: r[8], erstellt: r[9], erledigtVon: r[10], erledigtAm: r[11], geaendertVon: r[12], geaendertAm: r[13] }))
    .filter(x => x.id && x.status !== 'gelöscht');
  // Seit 4.9: für „zuletzt: Name am Datum“ bleibt pro Aufgabe die zuletzt erledigte Zeile da (Zusatz älter als 14 Tage mit alt: 'ja')
  const zuletzt = {};
  alle.filter(x => (x.art === 'Zusatz' || x.art === 'Regelmäßig') && x.status === 'erledigt').forEach(x => {
    const k = x.art + '|' + x.aufgabe;
    if (!zuletzt[k] || zeitAus_(x.erledigtAm) >= zeitAus_(zuletzt[k].erledigtAm)) zuletzt[k] = x;
  });
  return alle
    .filter(x => x.art !== 'Zusatz' || x.status !== 'erledigt' || zeitAus_(x.erledigtAm) > Date.now() - 14 * tag || zuletzt['Zusatz|' + x.aufgabe] === x)
    .map(x => x.art === 'Zusatz' && x.status === 'erledigt' && zeitAus_(x.erledigtAm) <= Date.now() - 14 * tag ? Object.assign({}, x, { alt: 'ja' }) : x)
    .filter(x => x.art !== 'Regelmäßig' || x.status !== 'erledigt' || zuletzt['Regelmäßig|' + x.aufgabe] === x)
    .filter(x => x.art !== 'Check' || zeitAus_(x.woche) > Date.now() - 40 * tag)
    .filter(x => x.art !== 'Erinnerung' || zeitAus_(x.erstellt) > Date.now() - 3 * tag)
    .filter(x => x.art !== 'Tausch' || x.status === 'angenommen' || zeitAus_(x.erstellt) > Date.now() - 12 * tag);
}

/** Änderungen am Putzplan: haupt (abhaken), zusatz-neu, zusatz (zustaendig / ampel / status), erinnern, tausch (anbieten [an] / annehmen / ablehnen / zurueck; seit 4.10), haupt mit teilweise (seit 4.10),
 *  seit 4.9: regel (wiederkehrende Special-Aufgabe: mach / nichtmehr / erledigt / zurueck), check (Checkliste unter einer Hauptaufgabe). */
function aenderePutzplan_(x) {
  const b = putzBlatt_();
  const sp = (k) => KOPF_PUTZPLAN.indexOf(k) + 1;
  const zeilen = b.getLastRow() < 2 ? [] : b.getRange(2, 1, b.getLastRow() - 1, KOPF_PUTZPLAN.length).getDisplayValues();
  const von = String(x.von || '');
  if (PERSONEN.indexOf(von) < 0) throw meldung_('Bitte in den Einstellungen auswählen, wer du bist.');
  const geaendert = (z) => b.getRange(z, sp('Geändert von'), 1, 2).setValues([[von, alsText_(jetzt_())]]);
  const erledigt = (z, ja) => {
    b.getRange(z, sp('Status')).setValue(ja ? 'erledigt' : 'offen');
    b.getRange(z, sp('Erledigt von'), 1, 2).setValues(ja ? [[von, alsText_(jetzt_())]] : [['', '']]);
  };
  const neu = (art, aufgabe, woche, zustaendig, notiz) => {
    const id = Utilities.getUuid().slice(0, 8);
    b.appendRow([id, art, alsText_(aufgabe), alsText_(woche || ''), zustaendig || '', art === 'Zusatz' ? 'grün' : '', alsText_(notiz || ''),
      'offen', von, alsText_(jetzt_()), '', '', '', '']);
    return { id, z: b.getLastRow() };
  };
  if (x.op === 'haupt') {
    const aufgabe = String(x.aufgabe || ''), woche = String(x.woche || '');
    if (['Küche', 'Bad', 'Staub & Boden'].indexOf(aufgabe) < 0 || !/^\d{2}\.\d{2}\.\d{4}$/.test(woche)) throw meldung_('Unbekannte Aufgabe');
    const i = zeilen.findIndex(r => r[1] === 'Haupt' && r[2] === aufgabe && r[3] === woche);
    let z = i + 2, id = i >= 0 ? zeilen[i][0] : '';
    if (i < 0) { const n = neu('Haupt', aufgabe, woche, x.zustaendig || '', ''); z = n.z; id = n.id; }
    if (x.teilweise && !x.erledigt) {
      // Teilweise erledigt (seit 4.10): Status „teilweise“, Notiz = was noch fehlt, Erledigt von/am = wer es markiert hat
      b.getRange(z, sp('Status')).setValue('teilweise');
      b.getRange(z, sp('Erledigt von'), 1, 2).setValues([[von, alsText_(jetzt_())]]);
      b.getRange(z, sp('Notiz')).setValue(alsText_(String(x.notiz || '').trim().slice(0, 80)));
    } else {
      erledigt(z, !!x.erledigt);
      b.getRange(z, sp('Notiz')).setValue('');
    }
    geaendert(z);
    return id;
  }
  if (x.op === 'zusatz-neu') {
    const aufgabe = String(x.aufgabe || '').trim().slice(0, 120);
    if (!aufgabe) throw meldung_('Aufgabe fehlt');
    return neu('Zusatz', aufgabe, '', '', String(x.notiz || '').slice(0, 300)).id;
  }
  if (x.op === 'erinnern') {
    const an = String(x.an || ''), aufgabe = String(x.aufgabe || '').slice(0, 120), heute = jetzt_().slice(0, 10);
    if (PERSONEN.indexOf(an) < 0 || an === von) throw meldung_('Unbekannte Person');
    if (zeilen.some(r => r[1] === 'Erinnerung' && r[8] === von && r[4] === an && r[2] === aufgabe && String(r[9]).slice(0, 10) === heute))
      throw meldung_('Du hast heute schon an diese Aufgabe erinnert');
    return neu('Erinnerung', aufgabe, x.woche || '', an, String(x.bezug || '').slice(0, 20)).id;
  }
  if (x.op === 'tausch') {
    const aufgabe = String(x.aufgabe || ''), woche = String(x.woche || ''), an = String(x.an || '');
    // Seit 4.10: jede:r kann die eigene Aufgabe anbieten – an alle (an leer) oder direkt an eine Person (Notiz = Name).
    // Das Angebot läuft mit Beginn der roten Phase (ab Tag 10 der Runde) ab. Direkt angebotene können abgelehnt werden (Status „abgelehnt“).
    const heuteKey_ = Utilities.formatDate(new Date(), 'Europe/Berlin', 'yyyyMMdd');
    const abgelaufen = woche !== keyZuDatum(rundenStart(heuteKey_)) || putzAmpel(rundenStart(heuteKey_), heuteKey_).farbe === 'rot';
    const offen = zeilen.findIndex(r => r[1] === 'Tausch' && r[2] === aufgabe && r[3] === woche && r[7] === 'offen');
    if (x.aktion === 'anbieten') {
      if (['Küche', 'Bad', 'Staub & Boden'].indexOf(aufgabe) < 0 || !/^\d{2}\.\d{2}\.\d{4}$/.test(woche)) throw meldung_('Unbekannte Aufgabe');
      if (an && (PERSONEN.indexOf(an) < 0 || an === von)) throw meldung_('Unbekannte Person');
      if (abgelaufen) throw meldung_('Tauschen geht nur in der laufenden Runde, bevor sie rot wird');
      // alte Absagen zu dieser Aufgabe wegräumen
      zeilen.forEach((r, k) => { if (r[1] === 'Tausch' && r[2] === aufgabe && r[3] === woche && r[7] === 'abgelehnt') b.getRange(k + 2, sp('Status')).setValue('gelöscht'); });
      if (offen >= 0) {
        b.getRange(offen + 2, sp('Notiz')).setValue(alsText_(an));
        geaendert(offen + 2);
        return zeilen[offen][0];
      }
      return neu('Tausch', aufgabe, woche, '', an).id;
    }
    if (offen < 0) throw meldung_('Das Tauschangebot gibt es nicht mehr');
    const z = offen + 2;
    if (x.aktion === 'annehmen') {
      if (zeilen[offen][8] === von) throw meldung_('Das ist dein eigenes Angebot');
      if (zeilen[offen][6] && zeilen[offen][6] !== von) throw meldung_('Das Angebot ist für ' + zeilen[offen][6]);
      if (abgelaufen) throw meldung_('Das Tauschangebot ist abgelaufen');
      b.getRange(z, sp('Zuständig')).setValue(von);
      b.getRange(z, sp('Status')).setValue('angenommen');
    } else if (x.aktion === 'ablehnen') {
      if (!zeilen[offen][6] || zeilen[offen][6] !== von) throw meldung_('Ablehnen geht nur bei einem Angebot direkt an dich');
      b.getRange(z, sp('Zuständig')).setValue(von);
      b.getRange(z, sp('Status')).setValue('abgelehnt');
    } else if (x.aktion === 'zurueck') {
      if (zeilen[offen][8] !== von) throw meldung_('Nur wer angeboten hat, kann zurücknehmen');
      b.getRange(z, sp('Status')).setValue('gelöscht');
    } else throw meldung_('Unbekannte Änderung');
    geaendert(z);
    return zeilen[offen][0];
  }
  // Wiederkehrende Special-Aufgabe (seit 4.9): offene Zeile = jemand macht es gerade; „erledigt“ schließt den Durchgang ab
  if (x.op === 'regel') {
    const aufgabe = String(x.aufgabe || '').trim().slice(0, 120);
    if (!aufgabe) throw meldung_('Aufgabe fehlt');
    if (x.aktion === 'zurueck') {
      const j = zeilen.findIndex(r => r[0] === String(x.id) && r[1] === 'Regelmäßig' && r[7] === 'erledigt');
      if (j < 0) throw meldung_('Aufgabe nicht gefunden');
      b.getRange(j + 2, sp('Status')).setValue('gelöscht');
      geaendert(j + 2);
      return String(x.id);
    }
    const o = zeilen.findIndex(r => r[1] === 'Regelmäßig' && r[2] === aufgabe && r[7] === 'offen');
    let z = o + 2, id = o >= 0 ? zeilen[o][0] : '';
    if (x.aktion === 'nichtmehr') {
      if (o >= 0) { b.getRange(z, sp('Zuständig')).setValue(''); geaendert(z); }
      return id;
    }
    if (x.aktion !== 'mach' && x.aktion !== 'erledigt') throw meldung_('Unbekannte Änderung');
    if (o < 0) { const n = neu('Regelmäßig', aufgabe, '', x.aktion === 'mach' ? von : '', ''); z = n.z; id = n.id; }
    else if (x.aktion === 'mach') b.getRange(z, sp('Zuständig')).setValue(von);
    if (x.aktion === 'erledigt') erledigt(z, true);
    geaendert(z);
    return id;
  }
  // Checkliste unter einer Hauptaufgabe (seit 4.9), z. B. „Duschabfluss“ unter Bad – pro Runde abhaken
  if (x.op === 'check') {
    const aufgabe = String(x.aufgabe || ''), woche = String(x.woche || ''), punkt = String(x.punkt || '').trim().slice(0, 60);
    if (['Küche', 'Bad', 'Staub & Boden'].indexOf(aufgabe) < 0 || !/^\d{2}\.\d{2}\.\d{4}$/.test(woche) || !punkt) throw meldung_('Unbekannte Aufgabe');
    const i = zeilen.findIndex(r => r[1] === 'Check' && r[2] === aufgabe && r[3] === woche && r[6] === punkt);
    let z = i + 2, id = i >= 0 ? zeilen[i][0] : '';
    if (i < 0) { const n = neu('Check', aufgabe, woche, '', punkt); z = n.z; id = n.id; }
    erledigt(z, !!x.erledigt);
    geaendert(z);
    return id;
  }
  if (x.op === 'zusatz') {
    const i = zeilen.findIndex(r => r[0] === String(x.id) && r[1] === 'Zusatz');
    if (i < 0) throw meldung_('Aufgabe nicht gefunden');
    const z = i + 2;
    if (x.feld === 'zustaendig') b.getRange(z, sp('Zuständig')).setValue(x.wert ? von : '');
    else if (x.feld === 'ampel') b.getRange(z, sp('Ampel')).setValue(['grün', 'gelb', 'rot'].indexOf(x.wert) >= 0 ? x.wert : 'grün');
    else if (x.feld === 'status') {
      if (x.wert === 'gelöscht') b.getRange(z, sp('Status')).setValue('gelöscht');
      else erledigt(z, x.wert === 'erledigt');
    } else throw meldung_('Unbekannte Änderung');
    geaendert(z);
    return String(x.id);
  }
  throw meldung_('Unbekannte Putzplan-Aktion');
}

/** Ein gespeicherter Bon mit allen Positionen (für „Bon-Details“ in der App). */
function leseBonDetails_(id) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const bons = ss.getSheetByName(BLATT_BONS);
  if (!bons || bons.getLastRow() < 2) throw meldung_('Bon nicht gefunden');
  const zeilen = bons.getRange(2, 1, bons.getLastRow() - 1, KOPF_BONS.length).getDisplayValues();
  const z = zeilen.find(r => String(r[0]) === String(id));
  if (!z) throw meldung_('Bon nicht gefunden');
  const bon = {};
  KOPF_BONS.forEach((k, j) => { bon[k] = z[j]; });
  const pos = ss.getSheetByName(BLATT_POSITIONEN);
  const pz = pos && pos.getLastRow() > 1 ? pos.getRange(2, 1, pos.getLastRow() - 1, KOPF_POSITIONEN.length).getDisplayValues() : [];
  bon.positionen = pz.filter(r => String(r[0]) === String(id)).map(r => ({ artikel: r[1], preis: r[2], entscheidung: r[3], grund: r[4] }));
  return bon;
}

/** „TT.MM.JJJJ HH:MM“ → Millisekunden (0, wenn leer). */
function zeitAus_(text) {
  const m = String(text || '').match(/(\d{1,2})\.(\d{1,2})\.(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
  return m ? new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), Number(m[4] || 0), Number(m[5] || 0)).getTime() : 0;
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

// ---------- Sicherheit (seit 4.6) ----------

/** Eigene Fehlermeldung, die die App anzeigen darf. Alles andere bekommt nur einen kurzen Text. */
function meldung_(text) {
  const e = new Error(text);
  e.name = 'Meldung';
  return e;
}

function fehlerAntwort_(err) {
  if (err && err.name === 'Meldung') return json_({ ok: false, fehler: err.message });
  console.error(err && err.stack || String(err));
  return json_({ ok: false, fehler: 'Im Sheet hat etwas nicht geklappt – bitte gleich nochmal versuchen.' });
}

function keinZugriff_() {
  return json_({ ok: false, zugriff: false, fehler: 'Kein Zugriff' });
}

/** Gleicht den mitgeschickten Code mit WG_CODE aus den Script-Eigenschaften ab. Ohne gespeicherten Code: kein Zugriff. */
function zugriffErlaubt_(code) {
  const soll = normCode_(PropertiesService.getScriptProperties().getProperty('WG_CODE'));
  const ist = normCode_(code);
  if (!soll || !ist || soll.length !== ist.length) return false;
  let unterschied = 0;
  for (let i = 0; i < soll.length; i++) unterschied |= soll.charCodeAt(i) ^ ist.charCodeAt(i);
  return unterschied === 0;
}

function normCode_(c) {
  return String(c || '').toLowerCase().replace(/[\s-]/g, '');
}

/**
 * EINMAL im Editor ausführen: legt den WG-Code an (falls noch keiner da ist) und das wöchentliche Backup.
 * Den Code findest du danach unten im Ausführungsprotokoll und unter Projekteinstellungen → Script-Eigenschaften (WG_CODE).
 * Neuen Code (z. B. bei Auszug): WG_CODE dort ändern oder löschen und diese Funktion nochmal ausführen.
 */
function sicherheitEinrichten() {
  const props = PropertiesService.getScriptProperties();
  let code = props.getProperty('WG_CODE');
  if (!code) {
    const zeichen = 'abcdefghjkmnpqrstuvwxyz23456789';   // ohne i, l, o, 0, 1 – leicht abzutippen
    const teile = [];
    for (let t = 0; t < 3; t++) {
      let teil = '';
      for (let i = 0; i < 4; i++) teil += zeichen.charAt(Math.floor(Math.random() * zeichen.length));
      teile.push(teil);
    }
    code = teile.join('-');
    props.setProperty('WG_CODE', code);
  }
  const trigger = ScriptApp.getProjectTriggers().map(t => t.getHandlerFunction());
  if (trigger.indexOf('wochenBackup') < 0) ScriptApp.newTrigger('wochenBackup').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(4).create();
  // 4.8: jeden Morgen gegen 8 Uhr: Putzaufgabe gelb/rot, Geburtstage
  if (trigger.indexOf('morgenBenachrichtigung') < 0) ScriptApp.newTrigger('morgenBenachrichtigung').timeBased().everyDays(1).atHour(8).inTimezone('Europe/Berlin').create();
  wochenBackup();
  Logger.log('Fertig. Euer WG-Code: ' + code + ' · Backup jeden Sonntag gegen 4 Uhr in den Drive-Ordner „' + BACKUP_ORDNER + '“ (die letzten ' + BACKUP_ANZAHL + ' bleiben) · '
    + (PropertiesService.getScriptProperties().getProperty('ONESIGNAL_KEY') ? 'Benachrichtigungen: Schlüssel ist eingetragen, morgens um 8 Uhr läuft die Morgen-Benachrichtigung.' : 'Benachrichtigungen: ONESIGNAL_KEY fehlt noch in den Script-Eigenschaften.'));
}

/** Wöchentliches Backup: das ganze Sheet als Excel-Datei in den Drive-Ordner „WG Tool Backups“, die letzten 8 bleiben. */
function wochenBackup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ordner = DriveApp.getFoldersByName(BACKUP_ORDNER).hasNext() ? DriveApp.getFoldersByName(BACKUP_ORDNER).next() : DriveApp.createFolder(BACKUP_ORDNER);
  const antwort = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + ss.getId() + '/export?format=xlsx', {
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true
  });
  if (antwort.getResponseCode() >= 300) throw new Error('Backup fehlgeschlagen: ' + antwort.getResponseCode());
  const name = 'WG Tool Backup ' + Utilities.formatDate(new Date(), 'Europe/Berlin', 'yyyy-MM-dd HH-mm') + '.xlsx';
  ordner.createFile(antwort.getBlob().setName(name));
  const dateien = [];
  const it = ordner.getFiles();
  while (it.hasNext()) { const f = it.next(); if (/^WG Tool Backup /.test(f.getName())) dateien.push(f); }
  dateien.sort((a, b) => b.getDateCreated() - a.getDateCreated());
  dateien.slice(BACKUP_ANZAHL).forEach(f => f.setTrashed(true));
}


// ---------- Startseite mit einer Anfrage (seit 4.8) ----------
/** Alles, was die Startseite braucht, in einer Antwort. Jeder Teil hat sein eigenes ok – ein Fehler betrifft nur seinen Teil. */
function startPaket_(ich) {
  const teil = (f) => { try { return Object.assign({ ok: true }, f()); } catch (err) { return JSON.parse(fehlerAntwort_(err).getContent()); } };
  return {
    konto: teil(() => Object.assign({ profile: leseProfile_() }, leseKonto_(100000))),
    produkte: teil(() => ({ produkte: leseProdukte_() })),
    bons: teil(() => ({ bons: leseBons_(20) })),
    einkauf: teil(() => ({ einkauf: leseEinkauf_(ich), listen: leseListen_(ich) })),
    haushalt: teil(() => ({ haushalt: leseHaushalt_() })),
    putzplan: teil(() => ({ putzplan: lesePutzplan_() }))
  };
}

// ---------- Benachrichtigungen über OneSignal (seit 4.8) ----------
// Die App ID ist öffentlich. Der App API Key steht NUR in den Script-Eigenschaften (ONESIGNAL_KEY).
const ONESIGNAL_APP_ID = '6a125a56-f11e-4f67-abfb-5b2c84dbea71';
const APP_URL = 'https://levi239hh.github.io/wg-tool/';
// Was jede:r einzeln an- und ausschalten kann (Spalte „Benachrichtigungen“ im Blatt Profile). „ruhe“ = 22–8 Uhr nichts, kommt um 8 Uhr.
const PUSH_ARTEN = ['putz', 'erinnern', 'tausch', 'special', 'hinweis', 'termin', 'geburtstag', 'ruhe'];

/** Wer möchte diese Art von Benachrichtigung? (nur Personen, die Benachrichtigungen eingeschaltet haben) */
function pushEmpfaenger_(personen, art) {
  const profile = leseProfile_();
  return personen.filter(p => PERSONEN.indexOf(p) >= 0
    && (art === 'test' || String((profile[p] || {}).push || '').split(',').indexOf(art) >= 0));
}

/** Schickt eine Benachrichtigung an die Personen (über ihren Namen als external_id). Gibt { gesendet, fehler } zurück. */
function sendePush_(personen, text, art) {
  const key = PropertiesService.getScriptProperties().getProperty('ONESIGNAL_KEY');
  if (!key) return { gesendet: 0, fehler: 'ONESIGNAL_KEY fehlt in den Script-Eigenschaften' };
  const an = pushEmpfaenger_(personen, art);
  if (!an.length) return { gesendet: 0, fehler: '' };
  const profile = leseProfile_();
  const stunde = Number(Utilities.formatDate(new Date(), 'Europe/Berlin', 'H'));
  const nachts = stunde >= 22 || stunde < 8;
  const ruhig = an.filter(p => nachts && art !== 'test' && String((profile[p] || {}).push || '').split(',').indexOf('ruhe') >= 0);
  const sofort = an.filter(p => ruhig.indexOf(p) < 0);
  let gesendet = 0, fehler = '';
  const schicke = (liste, sendAfter) => {
    if (!liste.length) return;
    const nachricht = { app_id: ONESIGNAL_APP_ID, target_channel: 'push', include_aliases: { external_id: liste },
      headings: { en: "Die Stressi's", de: "Die Stressi's" }, contents: { en: text, de: text }, web_url: APP_URL };
    if (sendAfter) nachricht.send_after = sendAfter;
    const r = UrlFetchApp.fetch('https://api.onesignal.com/notifications?c=push', {
      method: 'post', contentType: 'application/json', payload: JSON.stringify(nachricht),
      headers: { Authorization: 'Key ' + key }, muteHttpExceptions: true
    });
    if (r.getResponseCode() >= 300) { console.error('OneSignal ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 500)); fehler = 'OneSignal hat die Benachrichtigung nicht angenommen (' + r.getResponseCode() + ')'; }
    else gesendet += liste.length;
  };
  schicke(sofort, '');
  if (ruhig.length) {
    const morgen = new Date(Date.now() + (stunde >= 22 ? 24 * 3600 * 1000 : 0));
    schicke(ruhig, Utilities.formatDate(morgen, 'Europe/Berlin', "yyyy-MM-dd'T'08:00:00XXX"));
  }
  return { gesendet, fehler };
}

/** Nach einer Änderung aus der App: passende Benachrichtigung an die anderen. Nie Beträge oder private Infos. */
function benachrichtigeNach_(x) {
  const von = String(x.von || (x.eintrag && x.eintrag.eingetragenVon) || '');
  const andere = PERSONEN.filter(p => p !== von);
  const kurz = (t) => { t = String(t || '').trim(); return t.length > 60 ? t.slice(0, 57) + '…' : t; };
  if (x.action === 'haushalt' && x.op === 'neu' && x.eintrag) {
    const e = x.eintrag;
    if (e.art === 'Hinweis') sendePush_(andere, 'Neuer Hinweis von ' + von + ': ' + kurz(e.titel), 'hinweis');
    if (e.art === 'Termin' && e.zuhause) sendePush_(andere, 'Neuer Termin: ' + kurz(e.titel) + ' am ' + String(e.von || '').slice(0, 5)
      + (e.uhrzeit ? ', ' + e.uhrzeit : '') + ' – wer ist zu Hause?', 'termin');
  }
  if (x.action === 'putzplan') {
    if (x.op === 'erinnern' && PERSONEN.indexOf(x.an) >= 0) sendePush_([x.an], von + ' erinnert dich: ' + kurz(x.aufgabe), 'erinnern');
    if (x.op === 'tausch' && x.aktion === 'anbieten') {
      if (PERSONEN.indexOf(x.an) >= 0 && x.an !== von) sendePush_([x.an], von + ' bietet dir ' + kurz(x.aufgabe) + ' zum Tausch an.', 'tausch');
      else sendePush_(andere, von + ' bietet ' + kurz(x.aufgabe) + ' zum Tausch an.', 'tausch');
    }
    if (x.op === 'tausch' && (x.aktion === 'annehmen' || x.aktion === 'ablehnen')) {
      const t = lesePutzplan_().find(r => r.art === 'Tausch' && r.aufgabe === String(x.aufgabe) && r.woche === String(x.woche)
        && r.status === (x.aktion === 'annehmen' ? 'angenommen' : 'abgelehnt') && r.zustaendig === von);
      if (t && PERSONEN.indexOf(t.eingetragenVon) >= 0) sendePush_([t.eingetragenVon], von + (x.aktion === 'annehmen' ? ' hat deinen Tausch angenommen: ' : ' hat den Tausch abgelehnt: ') + kurz(x.aufgabe), 'tausch');
    }
    if (x.op === 'zusatz' && x.feld === 'ampel' && x.wert === 'rot') {
      const z = lesePutzplan_().find(r => r.id === String(x.id));
      if (z) sendePush_(andere, 'Dringend: ' + kurz(z.aufgabe), 'special');
    }
  }
}

/** Läuft jeden Morgen um 8 Uhr (Zeitplan aus „sicherheitEinrichten“): eigene Putzaufgabe gelb/rot, Geburtstage. */
function morgenBenachrichtigung() {
  const heute = Utilities.formatDate(new Date(), 'Europe/Berlin', 'yyyyMMdd');
  const haushalt = leseHaushalt_(), putz = lesePutzplan_(), profile = leseProfile_();
  const zeilen = {}; PERSONEN.forEach(p => { zeilen[p] = { putz: [], geburtstag: [] }; });
  for (const h of putzHaupt(putz, haushalt, heute)) {
    if (h.erledigt || (h.ampel.farbe !== 'gelb' && h.ampel.farbe !== 'rot')) continue;
    for (const p of h.fuer) zeilen[p].putz.push('Du bist dran: ' + h.aufgabe + (h.ampel.farbe === 'rot' ? ' – überfällig.' : ' – bald fällig (bis ' + keyZuDatum(h.ende).slice(0, 5) + ').'));
  }
  for (const g of geburtstage(profile, heute, heute))
    PERSONEN.forEach(p => zeilen[p].geburtstag.push(p === g.name ? 'Alles Gute zum Geburtstag!' : 'Heute hat ' + g.name + ' Geburtstag.'));
  for (const p of PERSONEN) {
    if (zeilen[p].putz.length) sendePush_([p], zeilen[p].putz.join(' '), 'putz');
    if (zeilen[p].geburtstag.length) sendePush_([p], zeilen[p].geburtstag.join(' '), 'geburtstag');
  }
}

/** Zum Ausprobieren im Editor: schickt Levi eine Test-Benachrichtigung. */
function testBenachrichtigung() {
  const r = sendePush_(['Levi'], 'Test: Benachrichtigungen funktionieren ✓', 'test');
  Logger.log(r.fehler || ('Gesendet an ' + r.gesendet + ' Person(en). Kommt nichts an: in der App unter Mein Konto „Benachrichtigungen einschalten“ tippen.'));
}

// ==== Kopie aus logic.js (Putzplan, Geburtstage) – nicht hier ändern; tests/zugriff.js prüft, dass sie gleich bleibt ====
// LOGIK-ANFANG
function tagKey(text) {
  const t = String(text || '').trim();
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return m[1] + m[2] + m[3];
  m = t.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  return m ? m[3] + m[2].padStart(2, '0') + m[1].padStart(2, '0') : '';
}
function keyZuDatum(k) { return k ? k.slice(6, 8) + '.' + k.slice(4, 6) + '.' + k.slice(0, 4) : ''; }
function personenAus(text) { return String(text || '').split(',').map(x => x.trim()).filter(Boolean); }
function abwesend(eintraege, person, tag) {
  return (eintraege || []).some(e => e.art === 'Abwesenheit' && e.status !== 'gelöscht' && personenAus(e.personen).includes(person)
    && tagKey(e.von) <= tag && (tagKey(e.bis) || tagKey(e.von)) >= tag);
}
function tagPlus(k, n) {
  const d = new Date(Number(k.slice(0, 4)), Number(k.slice(4, 6)) - 1, Number(k.slice(6, 8)) + n);
  return String(d.getFullYear()) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
}
function geburtstage(profile, vonTag, bisTag) {
  const liste = [];
  PERSONEN.forEach(p => {
    const k = tagKey(profile && profile[p] && profile[p].geburtstag);
    if (!k) return;
    for (let j = Number(vonTag.slice(0, 4)); j <= Number(bisTag.slice(0, 4)); j++) {
      let mmtt = k.slice(4);
      if (mmtt === '0229' && !(j % 4 === 0 && (j % 100 !== 0 || j % 400 === 0))) mmtt = '0228';
      const t = j + mmtt;
      if (t >= vonTag && t <= bisTag) liste.push({ name: p, tag: t, geboren: k, alter: j - Number(k.slice(0, 4)) });
    }
  });
  return liste.sort((a, b) => a.tag.localeCompare(b.tag) || PERSONEN.indexOf(a.name) - PERSONEN.indexOf(b.name));
}
const PUTZ_AUFGABEN = ['Küche', 'Bad', 'Staub & Boden'];
const PUTZ_START = '20261130';
const PUTZ_TAGE = 10;
const PUTZ_START_ZUORDNUNG = { 'Küche': 'Rieke', 'Bad': 'Levi', 'Staub & Boden': 'Emil' };
function tageZwischen(a, b) {
  const d = (k) => Date.UTC(Number(k.slice(0, 4)), Number(k.slice(4, 6)) - 1, Number(k.slice(6, 8)));
  return Math.round((d(b) - d(a)) / 864e5);
}
function rundenStart(k) {
  if (k < PUTZ_START) return PUTZ_START;
  return tagPlus(PUTZ_START, Math.floor(tageZwischen(PUTZ_START, k) / PUTZ_TAGE) * PUTZ_TAGE);
}
function putzZuordnung(start) {
  const w = Math.floor(tageZwischen(PUTZ_START, start) / PUTZ_TAGE);
  const r = {};
  PUTZ_AUFGABEN.forEach((a, i) => { r[a] = PUTZ_START_ZUORDNUNG[PUTZ_AUFGABEN[(((i - w) % 3) + 3) % 3]]; });
  return r;
}
function putzAmpel(start, heute) {
  const tag = tageZwischen(start, heute) + 1;
  return { tag, farbe: tag <= 7 ? 'grün' : tag <= 9 ? 'gelb' : 'rot' };
}
function hauptEintrag(putz, start, aufgabe) {
  const runde = keyZuDatum(start);
  return (putz || []).find(x => x.art === 'Haupt' && x.aufgabe === aufgabe && x.woche === runde);
}
function putzZuordnungMitTausch(putz, start) {
  const zu = putzZuordnung(start);
  const runde = keyZuDatum(start);
  for (const t of (putz || []).filter(x => x.art === 'Tausch' && x.woche === runde && x.status === 'angenommen' && x.zustaendig)) {
    const a = PUTZ_AUFGABEN.find(y => zu[y] === t.eingetragenVon && y === t.aufgabe) || PUTZ_AUFGABEN.find(y => zu[y] === t.eingetragenVon);
    const b = PUTZ_AUFGABEN.find(y => zu[y] === t.zustaendig);
    if (a && b && a !== b) { zu[a] = t.zustaendig; zu[b] = t.eingetragenVon; }
  }
  return zu;
}
function putzHaupt(putz, haushalt, heute) {
  const aktuell = rundenStart(heute);
  const liste = [];
  for (let m = PUTZ_START; m <= aktuell; m = tagPlus(m, PUTZ_TAGE)) {
    const zu = putzZuordnungMitTausch(putz, m);
    const plan = putzZuordnung(m);
    const runde = keyZuDatum(m);
    for (const a of PUTZ_AUFGABEN) {
      const e = hauptEintrag(putz, m, a);
      const erledigt = !!(e && e.status === 'erledigt');
      if (m !== aktuell && erledigt) continue;
      const person = zu[a];
      let tageWeg = 0;
      for (let i = 0; i < PUTZ_TAGE; i++) if (abwesend(haushalt, person, tagPlus(m, i))) tageWeg++;
      const weg = tageWeg >= 7;
      const getauscht = plan[a] !== person;
      const ampel = heute < m ? { tag: 0, farbe: 'grün' } : putzAmpel(m, heute);
      // Tausch (seit 4.10): jede:r kann die eigene offene Aufgabe anbieten (an alle oder direkt an eine Person), bis die rote Phase beginnt.
      // Direkt angeboten = Notiz des Angebots ist der Name. Abgelehnt = Status „abgelehnt“, Zuständig = wer abgelehnt hat.
      const tauschOffen = m === aktuell && ampel.farbe !== 'rot';
      const angebot = tauschOffen ? (putz || []).find(x => x.art === 'Tausch' && x.woche === runde && x.status === 'offen' && x.eingetragenVon === person && x.aufgabe === a) : null;
      const absage = tauschOffen ? (putz || []).find(x => x.art === 'Tausch' && x.woche === runde && x.status === 'abgelehnt' && x.eingetragenVon === person && x.aufgabe === a) : null;
      const teilweise = !!(e && e.status === 'teilweise');
      liste.push({ aufgabe: a, montag: m, start: m, woche: runde, ende: tagPlus(m, PUTZ_TAGE - 1), person, tageWeg, weg,
        fuer: weg ? PERSONEN.filter(p => p !== person) : [person],
        tauschbar: tauschOffen && !erledigt && !getauscht && !weg, angebot: angebot || null, absage: absage || null,
        getauschtMit: getauscht ? plan[a] : '',
        erledigt, teilweise, teilNotiz: teilweise ? (e.notiz || '') : '', teilVon: teilweise ? e.erledigtVon : '',
        erledigtVon: e ? e.erledigtVon : '', erledigtAm: e ? e.erledigtAm : '', aktuell: m === aktuell,
        ampel });
    }
  }
  return liste;
}
// LOGIK-ENDE
