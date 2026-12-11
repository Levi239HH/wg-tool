/* WG Tool – Oberfläche */
(function () {
  'use strict';
  const WG = window.WG;
  const $ = (id) => document.getElementById(id);
  const SPEICHER = 'wgtool-einstellungen';
  const PRODUKTE_CACHE = 'wgtool-produkte';
  const ENTWUERFE = 'wgtool-entwuerfe';
  const PROTOKOLL_GESEHEN = 'wgtool-protokoll-gesehen';

  const zustand = {
    einstellungen: lade(SPEICHER) || { url: '', ich: '' },
    produkte: lade(PRODUKTE_CACHE) || [],
    verlauf: [],
    konto: null,
    bon: null
  };

  function lade(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function sichere(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* egal */ } }
  function el(tag, attrs, ...kinder) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === 'class') e.className = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k in e && typeof v !== 'string') e[k] = v;
      else e.setAttribute(k, v);
    }
    for (const k of kinder.flat()) if (k != null) e.append(k.nodeType ? k : document.createTextNode(String(k)));
    return e;
  }
  // 4.7: Icons statt Emojis – ein Set, gleiche Strichstärke (Farbe = Schriftfarbe)
  const ICONS = {
    kuchen: 'M3 20h18v-7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2z M3 15c2 1.4 4 1.4 6 0s4-1.4 6 0 4 1.4 6 0 M12 11V7 M12 4v.01',
    flagge: 'M5 21V4 M5 4h11l-2 4 2 4H5',
    geld: 'M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z M12 9.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5z',
    ort: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z M12 8a2 2 0 1 0 0 4a2 2 0 1 0 0-4z',
    tausch: 'M4 9h14l-3-3 M20 15H6l3 3',
    glocke: 'M6 17v-6a6 6 0 0 1 12 0v6l2 2H4z M10 21h4',
    flamme: 'M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .2 2 1.2 3 2.5 3 0-3-1-5.5 0-8z',
    wagen: 'M3 4h2l2.4 11h10.2l2-8H6.2 M9 20h.01 M17 20h.01',
    funkeln: 'M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8z M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z',
    bon: 'M6 3h12v18l-3-2-3 2-3-2-3 2z M9 8h6 M9 12h6 M9 16h3',
    plus: 'M12 5v14 M5 12h14',
    kamera: 'M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z M12 10a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7z',
    zahnrad: 'M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6z M12 2v3 M12 19v3 M4.2 4.2l2.1 2.1 M17.7 17.7l2.1 2.1 M2 12h3 M19 12h3 M4.2 19.8l2.1-2.1 M17.7 6.3l2.1-2.1',
    herz: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
    schloss: 'M6 11h12v10H6z M8.5 11V8a3.5 3.5 0 0 1 7 0v3',
    leute: 'M9 11a3 3 0 1 0 0-6a3 3 0 1 0 0 6z M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6 M16 5.5a3 3 0 0 1 0 5.5 M18 14.5c1.8.8 3 2.6 3 4.5'
  };
  function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('class', 'ic'); svg.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', ICONS[name]); svg.append(p);
    return svg;
  }
  function ampelPunkt(farbe) { return el('span', { class: 'ampel-punkt ' + farbe, 'aria-hidden': 'true' }); }
  function status(id, text, art) { const s = $(id); s.textContent = text || ''; s.className = 'status' + (art ? ' ' + art : ''); }

  // ---------- Verbindung zum Google Sheet ----------
  // Seit 4.6 schickt die App bei jeder Anfrage den WG-Code mit. Das Apps Script lehnt alles ohne gültigen Code ab.
  // 4.8: Die Startseite holt alles mit EINER Anfrage („start“). Die Teile liegen dann hier bereit
  // und werden von den normalen Lade-Funktionen einmal verbraucht. Altes Apps Script: kein Paket → wie bisher einzeln.
  let vorab = {};
  async function holeStartPaket() {
    vorab = {};
    try {
      const ich = zustand.einstellungen.ich || '';
      const j = await hole('start&ich=' + encodeURIComponent(ich));
      const p = j.paket;
      if (!p) return;
      vorab = { 'konto&limit=100000': p.konto, 'produkte': p.produkte, 'bons&limit=20': p.bons,
        ['einkauf&ich=' + encodeURIComponent(ich)]: p.einkauf, 'haushalt': p.haushalt, 'putzplan': p.putzplan };
    } catch (e) { vorab = {}; }
  }
  async function hole(aktion) {
    if (vorab[aktion]) { const j = vorab[aktion]; delete vorab[aktion]; return pruefeAntwort(j); }
    const e = zustand.einstellungen;
    const url = e.url + (e.url.includes('?') ? '&' : '?') + 'action=' + aktion + '&code=' + encodeURIComponent(e.code || '');
    const r = await fetch(url, { redirect: 'follow' });
    return pruefeAntwort(await r.json());
  }
  async function sende(daten) {
    const r = await fetch(zustand.einstellungen.url, { method: 'POST', body: JSON.stringify(Object.assign({}, daten, { code: zustand.einstellungen.code || '' })), redirect: 'follow' });
    return pruefeAntwort(await r.json());
  }
  let codeHinweisGezeigt = false;
  let einladungGeladen = false;
  function pruefeAntwort(j) {
    if (j.ok) return j;
    if (j.zugriff === false) {
      // Falscher oder fehlender WG-Code → einmal die Einstellungen mit Hinweis öffnen
      if (!codeHinweisGezeigt && aktuelleAnsicht !== 'einrichtung') {
        codeHinweisGezeigt = true;
        setTimeout(() => { zeigeEinrichtung(); $('verbindung').open = true; status('verbindung-status', 'Bitte den WG-Code eingeben (bekommst du von Levi).', 'fehler'); $('code-feld').focus(); }, 0);
      }
      throw new Error('WG-Code fehlt oder stimmt nicht');
    }
    throw new Error(j.fehler || 'Fehler vom Sheet');
  }

  // Einladungslink: https://…/wg-tool/#einladung=<Script-Link und Code>. Der Teil hinter # wird nie an GitHub geschickt.
  function leseEinladung(text) {
    const m = String(text || '').match(/#einladung=([A-Za-z0-9_-]+)/);
    if (!m) return null;
    try {
      const b64 = m[1].replace(/-/g, '+').replace(/_/g, '/');
      const d = JSON.parse(decodeURIComponent(escape(atob(b64))));
      if (d && typeof d.u === 'string' && typeof d.c === 'string') return { url: d.u, code: d.c };
    } catch (e) { /* kaputter Link */ }
    return null;
  }
  function baueEinladung() {
    const e = zustand.einstellungen;
    const b64 = btoa(unescape(encodeURIComponent(JSON.stringify({ u: e.url, c: e.code })))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return location.origin + location.pathname.replace(/index\.html$/, '') + '#einladung=' + b64;
  }
  async function ladeProdukte() {
    const j = await hole('produkte');
    zustand.produkte = j.produkte;
    sichere(PRODUKTE_CACHE, j.produkte);
  }

  // Meldung, wenn eine neue Funktion das neue Apps Script braucht (Levi muss es einspielen)
  function altesScript(text) {
    return /Unbekannte (Einkauf-|Haushalt-)?Aktion/.test(String(text)) ? 'Dafür braucht das Sheet das neue Apps Script – bitte Levi Bescheid geben.' : text;
  }

  // ---------- Ansichten ----------
  // Vier Bereiche unten (Start · Finanzen · Einkauf · Haushalt), Unterseiten mit „Zurück“
  const BEREICHE = ['start', 'konto', 'einkauf', 'haushalt'];
  const ELTERN = { produkte: 'einkauf', produkt: 'produkte', 'bon-details': 'bons', monate: 'konto', eintrag: 'haushalt', protokoll: 'konto', verlauf: 'konto', bons: 'konto', ausgleich: 'konto', ausgabe: 'konto',
    logbuch: 'einrichtung', feedback: 'einrichtung', bon: 'start', einrichtung: 'start', hilfe: 'einrichtung' };
  const TITEL = { start: "Die Stressi's", konto: 'Finanzen', einkauf: 'Einkauf', haushalt: 'Haushalt', einrichtung: 'Einstellungen',
    protokoll: 'Protokoll', verlauf: 'Verlauf', bons: 'Bons', ausgleich: 'Kontostand ausgleichen', ausgabe: 'Ausgabe ohne Bon',
    logbuch: 'Was ist neu?', hilfe: 'Hilfe', feedback: 'Idee oder Problem melden', bon: 'Bon scannen', eintrag: 'Neuer Eintrag', monate: 'Monatsübersicht', 'bon-details': 'Bon', produkte: 'Produktliste', produkt: 'Produkt' };
  const INFO = {
    start: 'Dein Überblick: was gerade für dich ansteht, die Einkaufsliste, dein Kontostand, die Termine dieser Woche und was die anderen Neues eingetragen haben.',
    konto: 'Hier siehst du, wer wem wie viel schuldet. Bons und Ausgaben werden automatisch aufgeteilt. „So wird ausgeglichen“ zeigt beide Möglichkeiten zum Vergleich – pro Person oder vereinfacht. Mit „Kontostand ausgleichen“ zahlst du zurück und wählst dort jedes Mal selbst: pro Person oder vereinfacht.',
    einkauf: 'Die gemeinsame Einkaufsliste: Trag ein, was fehlt, oder tipp auf „Schnell hinzufügen“. Beim Speichern eines Bons wird Gekauftes automatisch abgehakt. Unter „Nur für mich“ führst du deine private Liste, die die anderen nicht sehen. Mit „+ Neue Liste“ legst du eine eigene Liste an, z. B. für IKEA oder den Baumarkt – geteilt oder nur für dich. Nach dem Einkauf tippst du „Einkauf erledigt – Liste löschen“.',
    haushalt: 'Ganz oben der Putzplan: Küche, Bad und Staub & Boden wechseln alle 10 Tage; Kreis antippen = erledigt. Darunter Special-Aufgaben, die jede:r eintragen und übernehmen kann – Regelmäßiges wie Kühlschrank auswischen taucht nach seinem Rhythmus von allein wieder auf, Altglas und Pfandflaschen trägst du mit einem Tipp ein. Dann Hinweis, Termin oder Abwesenheit eintragen – Hinweise stehen direkt darunter, bis jemand „Erledigt“ tippt. Danach der Kalender als Liste oder Monat und ganz unten die Wichtigen Infos (WLAN, Notfallkontakte, Nummern aus dem Hausflur). Alle dürfen alles ändern.',
    eintrag: 'Termin (z. B. Handwerker – mit „Es muss jemand zu Hause sein“ fragt die App, wer übernimmt) oder Abwesenheit (wer wann weg ist).',
    protokoll: 'Jede Änderung am Kontostand mit Stand vorher und nachher, auch Stornos.',
    monate: 'Was die WG pro Monat gemeinsam ausgegeben hat, wer wie viel bezahlt hat und wie hoch der Anteil jeder Person war. „Bezahlt“ minus „Anteil“ ergibt, was jemand in dem Monat zu viel oder zu wenig gezahlt hat.',
    verlauf: 'Alle Buchungen: Bons, Ausgaben, Ausgleiche. Falsche Einträge kannst du stornieren.',
    ausgleich: 'Oben wählst du „Pro Person“ (jede:r zahlt direkt an die, der sie etwas schuldet) oder „Vereinfacht“ (möglichst wenige Zahlungen). Darunter die passenden Vorschläge. Zahl zurück oder trag eine Zahlung ein; danach stimmt der Kontostand sofort für alle.',
    bon: 'Foto vom Bon machen, gelbe Zeilen beantworten, speichern – der Bon wird automatisch im Kontostand verbucht. Zwischendurch aufhören geht: „Zurück“ sichert ihn als Entwurf. „Bon verwerfen“ ganz unten löscht ihn.',
    produkte: 'Die Produktliste ist das Gedächtnis der App: Hier steht, was die WG teilt und an welchen Wörtern die App ein Produkt auf dem Bon erkennt. Änderungen landen sofort im Google Sheet und gelten für alle. Unter „Neu“ stehen Produkte, die noch jemand einsortieren sollte.',
    produkt: '„Teilen“ = wird immer geteilt, „Privat“ = immer privat, „Kommt drauf an“ = die App fragt beim Bon nach. Die Wörter auf dem Bon dürfen auch abgekürzt sein, z. B. „hauchschn“.',
    bons: 'Oben angefangene Bons zum Weitermachen oder Löschen, darunter die gespeicherten Bons – antippen zeigt die geteilten Produkte.'
  };
  let aktuelleAnsicht = 'start';
  function zeige(name) {
    aktuelleAnsicht = name;
    for (const s of document.querySelectorAll('.ansicht')) s.hidden = s.id !== 'ansicht-' + name;
    $('zurueck').hidden = BEREICHE.includes(name) || (name === 'einrichtung' && !eingerichtet());
    $('seiten-titel').textContent = TITEL[name] || '';
    const start = name === 'start';
    $('unter-titel').hidden = !start;
    if (start) $('unter-titel').textContent = new Date().toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'long' })
      + (zustand.einstellungen.ich ? ' · Hallo ' + zustand.einstellungen.ich : '');
    $('einstellungen-knopf').hidden = !start;
    $('info-knopf').hidden = !INFO[name];
    zeigeInfo(false);
    let bereich = name;
    while (!BEREICHE.includes(bereich) && ELTERN[bereich]) bereich = ELTERN[bereich];
    $('navigation').hidden = !eingerichtet() || name === 'bon';
    for (const k of $('navigation').querySelectorAll('button')) {
      const an = k.dataset.tab === bereich;
      k.classList.toggle('an', an);
      if (an) k.setAttribute('aria-current', 'page'); else k.removeAttribute('aria-current');
    }
    window.scrollTo(0, 0);
  }
  // Hilfe-Bereich passend zur Seite (für „Mehr dazu in der Hilfe“)
  const HILFE_BEREICH = { start: 'Start', einrichtung: 'Start', konto: 'Finanzen', protokoll: 'Finanzen', verlauf: 'Finanzen', bons: 'Finanzen',
    ausgleich: 'Finanzen', ausgabe: 'Finanzen', monate: 'Finanzen', bon: 'Finanzen', 'bon-details': 'Finanzen',
    einkauf: 'Einkauf', produkte: 'Einkauf', produkt: 'Einkauf', haushalt: 'Haushalt', eintrag: 'Haushalt' };
  function zeigeInfo(an) {
    $('info-box').hidden = !an;
    $('info-hilfe').hidden = !HILFE_BEREICH[aktuelleAnsicht] || !window.WG_HILFE;
    $('info-knopf').classList.toggle('an', an);
    $('info-knopf').setAttribute('aria-expanded', String(an));
    if (an) $('info-text').textContent = INFO[aktuelleAnsicht] || '';
  }
  $('info-knopf').addEventListener('click', () => zeigeInfo($('info-box').hidden));
  $('info-zu').addEventListener('click', () => zeigeInfo(false));
  $('info-hilfe').addEventListener('click', () => oeffneHilfe(HILFE_BEREICH[aktuelleAnsicht]));

  // ---------- Hilfe (4.5) ----------
  let hilfeBereich = '';
  const hilfeNorm = (t) => String(t || '').toLowerCase().replace(/[’']/g, '').replace(/ß/g, 'ss');
  function oeffneHilfe(bereich) {
    if (aktuelleAnsicht !== 'hilfe' && aktuelleAnsicht !== 'feedback') ELTERN.hilfe = aktuelleAnsicht || 'einrichtung';
    hilfeBereich = bereich || '';
    $('hilfe-suche').value = '';
    zeige('hilfe');
    zeichneHilfe();
  }
  function zeichneHilfe() {
    const themen = window.WG_HILFE || [];
    const q = hilfeNorm($('hilfe-suche').value).trim();
    const woerter = q.split(/\s+/).filter(Boolean);
    const passt = (t) => { const alles = hilfeNorm([t.bereich, t.titel, t.wo, t.such, ...t.text].join(' ')); return woerter.every(w => alles.includes(w)); };
    const liste = q ? themen.filter(passt) : themen;
    const bereiche = [...new Set(liste.map(t => t.bereich))].sort((a, b) => (b === hilfeBereich) - (a === hilfeBereich));
    $('hilfe-liste').replaceChildren(...(liste.length ? bereiche.map(b => el('div', { class: 'karte', 'data-hilfe-bereich': b },
      el('h2', {}, b),
      ...liste.filter(t => t.bereich === b).map(t => el('details', { class: 'hilfe-thema', open: !!q || (b === hilfeBereich && liste.filter(x => x.bereich === b).length <= 2) },
        el('summary', {}, t.titel),
        el('div', { class: 'hilfe-text' }, t.wo ? el('p', { class: 'hilfe-wo' }, icon('ort'), t.wo) : null, ...t.text.map(x => el('p', {}, x)))))))
      : [el('p', { class: 'hinweis' }, 'Nichts gefunden zu „' + $('hilfe-suche').value.trim() + '“. Frag unten einfach nach.')]));
  }
  $('hilfe-suche').addEventListener('input', zeichneHilfe);
  $('hilfe-oeffnen').addEventListener('click', () => oeffneHilfe(''));
  function oeffneBereich(tab) {
    if (tab === 'start') zeigeStart();
    else if (tab === 'konto') zeigeFinanzen();
    else if (tab === 'einkauf') { zeige('einkauf'); zeichneEinkauf(); ladeEinkauf(); }
    else if (tab === 'haushalt') { zeige('haushalt'); zeichneHaushalt(); ladeHaushalt(); ladePutz(); }
    else zeige(tab);
  }
  for (const k of document.querySelectorAll('[data-tab]')) k.addEventListener('click', () => oeffneBereich(k.dataset.tab));
  function zeigeFinanzen() { zeige('konto'); if (zustand.konto) zeichneKonto(); ladeKonto(); }
  function eingerichtet() { return !!(zustand.einstellungen.url && zustand.einstellungen.ich); }

  function chips(container, werte, ausgewaehlt, mehrfach, beiAenderung) {
    container.replaceChildren(...werte.map(w => el('button', {
      type: 'button', class: 'chip' + (ausgewaehlt.includes(w) ? ' an' : ''),
      onclick: () => {
        let neu;
        if (mehrfach) neu = ausgewaehlt.includes(w) ? ausgewaehlt.filter(x => x !== w) : [...ausgewaehlt, w];
        else neu = [w];
        beiAenderung(neu);
      }
    }, w)));
  }

  // ---------- Einrichtung ----------
  let ichAuswahl = [];
  const WEGE = ['PayPal', 'Überweisung', 'Bar'];
  let profilWeg = [];
  function eigenesProfil(name) {
    const p = (zustand.konto && zustand.konto.profile && zustand.konto.profile[name]) || {};
    return Object.assign({ weg: '', paypal: '', iban: '', notfallName: '', notfallWer: '', notfallTel: '', notfall2Name: '', notfall2Wer: '', notfall2Tel: '', geburtstag: '' }, p);
  }
  function zeichneProfilWeg() {
    chips($('profil-weg'), WEGE, profilWeg, false, (n) => { profilWeg = n; zeichneProfilWeg(); });
    $('profil-iban-feld').hidden = profilWeg[0] !== 'Überweisung' && !$('profil-iban').value;
  }
  function zeigeEinrichtung() {
    ichAuswahl = zustand.einstellungen.ich ? [zustand.einstellungen.ich] : [];
    $('url-feld').value = zustand.einstellungen.url || '';
    $('code-feld').value = zustand.einstellungen.code || '';
    $('einladung-teilen').hidden = !(eingerichtet() && zustand.einstellungen.code);
    status('einladung-status', '');
    const fuelleProfil = () => {
      const p = eigenesProfil(ichAuswahl[0]);
      profilWeg = p.weg ? [p.weg] : [];
      $('profil-paypal').value = p.paypal; $('profil-iban').value = p.iban;
      $('notfall-name').value = p.notfallName || ''; $('notfall-wer').value = p.notfallWer || ''; $('notfall-tel').value = p.notfallTel || '';
      $('notfall2-name').value = p.notfall2Name || ''; $('notfall2-wer').value = p.notfall2Wer || ''; $('notfall2-tel').value = p.notfall2Tel || '';
      $('notfall2-bereich').open = !!(p.notfall2Name || p.notfall2Tel);
      $('profil-geburtstag').value = WG.keyZuIso(WG.tagKey(p.geburtstag));
      zeichneProfilWeg();
    };
    const neuZeichnen = () => chips($('ich-auswahl'), WG.PERSONEN, ichAuswahl, false, (n) => { ichAuswahl = n; neuZeichnen(); fuelleProfil(); });
    neuZeichnen();
    fuelleProfil();
    $('profil-karte').hidden = !eingerichtet();   // beim allerersten Einrichten erst verbinden
    $('verbindung').open = !eingerichtet();
    $('ich-karte').open = !eingerichtet();
    const p0 = eigenesProfil(zustand.einstellungen.ich);
    $('ich-kurz').textContent = zustand.einstellungen.ich ? zustand.einstellungen.ich + (p0.weg ? ' · ' + p0.weg : '')
      + (zustand.konto && !p0.notfallTel ? ' · Notfallkontakt fehlt' : '') : '';
    status('verbindung-status', '');
    $('wg-daten-karte').hidden = $('wg-daten-titel').hidden = !eingerichtet();
    zeichnePush();
    status('push-status', '');
    $('update-ergebnis').textContent = '';
    status('einrichtung-status', '');
    zeige('einrichtung');
  }
  // „Speichern“ in der Karte „Mein Konto“ und „Verbinden und speichern“ unter Verbindung machen dasselbe
  const statusOrig = status;
  $('verbindung-speichern').addEventListener('click', () => $('einrichtung-speichern').click());
  $('einrichtung-speichern').addEventListener('click', async () => {
    const status = (id, text, art) => { statusOrig(id, text, art); statusOrig('verbindung-status', $('verbindung').open ? text : '', art); };
    let url = $('url-feld').value.trim();
    let code = $('code-feld').value.trim();
    const einladung = leseEinladung(url);
    if (einladung) { url = einladung.url; code = einladung.code; $('url-feld').value = url; $('code-feld').value = code; }
    if (!ichAuswahl.length) return status('einrichtung-status', 'Bitte auswählen, wer du bist.', 'fehler');
    if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(url)) return status('einrichtung-status', 'Bitte den Einladungslink von Levi einfügen (oder einen Link, der mit https://script.google.com/ anfängt).', 'fehler');
    if (!code) return status('einrichtung-status', 'Bitte den WG-Code eingeben (steckt auch im Einladungslink).', 'fehler');
    status('einrichtung-status', 'Verbinde mit dem WG Tool …');
    const vorher = zustand.einstellungen;
    zustand.einstellungen = { url, ich: ichAuswahl[0], code };
    codeHinweisGezeigt = false;
    try {
      await ladeProdukte();
      sichere(SPEICHER, zustand.einstellungen);
      let profilText = '';
      if (!$('profil-karte').hidden) {
        const gb = $('profil-geburtstag').value;
        const neu = { name: zustand.einstellungen.ich, weg: profilWeg[0] || '', paypal: $('profil-paypal').value.trim(), iban: $('profil-iban').value.trim(),
          notfallName: $('notfall-name').value.trim(), notfallWer: $('notfall-wer').value.trim(), notfallTel: $('notfall-tel').value.trim(),
          notfall2Name: $('notfall2-name').value.trim(), notfall2Wer: $('notfall2-wer').value.trim(), notfall2Tel: $('notfall2-tel').value.trim(),
          geburtstag: gb ? WG.keyZuDatum(WG.tagKey(gb)) : '' };
        const alt = eigenesProfil(neu.name);
        if (Object.keys(neu).some(k => k !== 'name' && neu[k] !== (alt[k] || ''))) {
          try {
            const j = await sende({ action: 'profil', profil: neu });
            const zurueck = j.profile && j.profile[neu.name];
            if (zurueck && ((!('notfallTel' in zurueck) && (neu.notfallName || neu.notfallTel || neu.geburtstag)) || (!('notfall2Tel' in zurueck) && (neu.notfall2Name || neu.notfall2Tel))))
              throw new Error('Notfallkontakte und Geburtstag brauchen das neue Apps Script (4.5.1) – bitte Levi Bescheid geben');
            if (zustand.konto && j.profile) { zustand.konto.profile = j.profile; zeichneHaushalt(); }
            profilText = ' · Profil gespeichert';
          } catch (e) { status('einrichtung-status', 'Verbunden, aber Profil nicht gespeichert: ' + e.message, 'fehler'); return; }
        }
      }
      status('einrichtung-status', 'Gespeichert' + profilText + '.', 'gut');
      setTimeout(zeigeStart, 700);
    } catch (e) {
      zustand.einstellungen = vorher;
      status('einrichtung-status', 'Keine Verbindung: ' + e.message, 'fehler');
    }
  });

  // Einladungslink teilen (Teilen-Menü auf dem iPhone, sonst in die Zwischenablage)
  $('einladung-teilen').addEventListener('click', async () => {
    const link = baueEinladung();
    const text = 'Hier ist der Einladungslink für unsere WG-App „Die Stressi\'s“. Öffne ihn in Safari – oder kopier ihn und füg ihn in der App unter Einstellungen → Verbindung zum Sheet ein. Bitte nicht weiterleiten.';
    try {
      if (navigator.share) { await navigator.share({ text, url: link }); status('einladung-status', 'Geteilt ✓', 'gut'); return; }
      await navigator.clipboard.writeText(link);
      status('einladung-status', 'Link kopiert ✓', 'gut');
    } catch (e) {
      if (e && e.name === 'AbortError') return;
      status('einladung-status', 'Kopieren ging nicht: ' + link, 'fehler');
    }
  });

  // Mit Einladungslink geöffnet? Link und Code übernehmen, Adresszeile wieder aufräumen.
  (function einladungAusAdresse() {
    const d = leseEinladung(location.hash);
    if (!d) return;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* egal */ }
    zustand.einstellungen = Object.assign({}, zustand.einstellungen, { url: d.url, code: d.code });
    sichere(SPEICHER, zustand.einstellungen);
    einladungGeladen = true;
  })();

  // ---------- Benachrichtigungen (4.8, über OneSignal) ----------
  const PUSH_ARTEN = [
    { k: 'putz', gruppe: 'Putzplan', t: 'Deine Aufgabe wird gelb oder rot (morgens um 8)' },
    { k: 'erinnern', gruppe: 'Putzplan', t: 'Jemand erinnert dich an eine Aufgabe' },
    { k: 'tausch', gruppe: 'Putzplan', t: 'Jemand bietet eine Aufgabe zum Tausch an' },
    { k: 'special', gruppe: 'Putzplan', t: 'Eine Special-Aufgabe wird dringend' },
    { k: 'hinweis', gruppe: 'Haushalt', t: 'Neuer Hinweis für alle' },
    { k: 'termin', gruppe: 'Haushalt', t: 'Neuer Termin, bei dem jemand zu Hause sein muss' },
    { k: 'geburtstag', gruppe: 'Haushalt', t: 'Heute hat jemand Geburtstag (morgens um 8)' },
    { k: 'ruhe', gruppe: 'Ruhezeit', t: '22–8 Uhr nichts – was nachts käme, kommt um 8 Uhr' }
  ];
  const PUSH_HINWEIS_ZU = 'wgtool-push-hinweis-zu';
  const istIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const istHomeApp = () => navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
  function pushZustand() {
    if (!('Notification' in window) || !('serviceWorker' in navigator)) return istIos() && !istHomeApp() ? 'homescreen' : 'geht-nicht';
    if (istIos() && !istHomeApp()) return 'homescreen';
    if (!window.WG_ONESIGNAL) return 'laedt';
    return Notification.permission === 'granted' ? 'an' : Notification.permission === 'denied' ? 'abgelehnt' : 'frage';
  }
  function meinePushArten() {
    const p = eigenesProfil(zustand.einstellungen.ich);
    return String(p.push || '').split(',').filter(Boolean);
  }
  async function speicherePushArten(liste) {
    const ich = zustand.einstellungen.ich;
    status('push-status', 'Speichere …');
    try {
      const j = await sende({ action: 'profil', profil: { name: ich, push: liste.join(',') || 'aus' } });
      const zurueck = j.profile && j.profile[ich];
      if (zurueck && !('push' in zurueck)) throw new Error('Dafür braucht das Sheet das neue Apps Script (4.8) – bitte Levi Bescheid geben');
      if (zustand.konto && j.profile) zustand.konto.profile = j.profile;
      status('push-status', 'Gespeichert ✓', 'gut');
    } catch (e) { status('push-status', 'Nicht gespeichert: ' + altesScript(e.message), 'fehler'); }
    zeichnePush();
  }
  function pushAnmelden() {
    const os = window.WG_ONESIGNAL, ich = zustand.einstellungen.ich;
    if (os && ich && Notification.permission === 'granted') { try { os.login(ich); } catch (e) { /* egal */ } }
  }
  async function pushEinschalten() {
    const os = window.WG_ONESIGNAL;
    if (!os) return;
    try { await os.Notifications.requestPermission(); } catch (e) { /* abgelehnt oder abgebrochen */ }
    if (Notification.permission === 'granted') {
      pushAnmelden();
      if (!meinePushArten().length || meinePushArten()[0] === 'aus') await speicherePushArten(PUSH_ARTEN.map(a => a.k));
    }
    zeichnePush(); zeichneFuerDich();
  }
  function anleitung(schritte) { return el('ol', { class: 'anleitung' }, ...schritte.map(t => el('li', {}, t))); }
  function zeichnePush() {
    const karte = $('push-karte');
    karte.hidden = !eingerichtet();
    if (karte.hidden) return;
    const z = pushZustand();
    const arten = meinePushArten().filter(k => k !== 'aus');
    $('push-kurz').textContent = z === 'an' ? (arten.length ? 'an' : 'alles aus') : z === 'abgelehnt' ? 'abgelehnt' : 'aus';
    const teile = [];
    if (z === 'homescreen') {
      teile.push(el('p', { class: 'hinweis' }, 'Benachrichtigungen gehen auf dem iPhone nur, wenn die App auf dem Home-Bildschirm liegt (ab iOS 16.4).'),
        anleitung(['Die App in Safari öffnen', 'Unten auf „Teilen“ (Viereck mit Pfeil) tippen', '„Zum Home-Bildschirm“ wählen', 'Die App vom Home-Bildschirm aus öffnen und hier „Benachrichtigungen einschalten“ tippen']));
    } else if (z === 'geht-nicht') {
      teile.push(el('p', { class: 'hinweis' }, 'Dieser Browser kann leider keine Benachrichtigungen empfangen.'));
    } else if (z === 'laedt') {
      teile.push(el('p', { class: 'hinweis' }, 'Wird geladen … Ohne Internet gehen Benachrichtigungen nicht.'));
    } else if (z === 'frage') {
      teile.push(el('p', { class: 'hinweis' }, 'Bleib auf dem Laufenden: neue Hinweise, Termine, Geburtstage und dein Putzplan – direkt aufs Handy. Nie mit Beträgen oder privaten Infos. Was du bekommst, wählst du danach selbst.'),
        el('button', { type: 'button', class: 'zweit', onclick: pushEinschalten }, icon('glocke'), 'Benachrichtigungen einschalten'));
    } else if (z === 'abgelehnt') {
      teile.push(el('p', { class: 'hinweis' }, 'Benachrichtigungen sind auf diesem Handy ausgeschaltet. Das iPhone fragt nicht noch einmal – du kannst sie so einschalten:'),
        anleitung(['iPhone-Einstellungen öffnen', '„Mitteilungen“ antippen', '„Stressi\'s“ antippen', '„Mitteilungen erlauben“ einschalten', 'Die App neu öffnen']));
    } else {
      const an = new Set(arten);
      let gruppe = '';
      for (const a of PUSH_ARTEN) {
        if (a.gruppe !== gruppe) { gruppe = a.gruppe; teile.push(el('p', { class: 'mini-titel' }, gruppe)); }
        const box = el('input', { type: 'checkbox', checked: an.has(a.k), onchange: (ev) => {
          if (ev.target.checked) an.add(a.k); else an.delete(a.k);
          speicherePushArten(PUSH_ARTEN.map(x => x.k).filter(k => an.has(k)));
        } });
        teile.push(el('label', { class: 'schalter' }, box, el('span', {}, a.t)));
      }
      teile.push(el('details', { class: 'push-aussehen' }, el('summary', {}, 'Wie sollen Benachrichtigungen aussehen?'),
        el('p', { class: 'hinweis' }, 'Das stellst du am iPhone ein: Einstellungen → Mitteilungen → Stressi\'s. Drei Möglichkeiten:'),
        el('ul', { class: 'anleitung' },
          el('li', {}, el('strong', {}, 'Nur Zahl am App-Symbol: '), '„Kennzeichen“ an, „Sperrbildschirm“, „Mitteilungszentrale“ und „Banner“ aus.'),
          el('li', {}, el('strong', {}, 'Leise auf dem Sperrbildschirm: '), '„Sperrbildschirm“ und „Mitteilungszentrale“ an, „Töne“ aus.'),
          el('li', {}, el('strong', {}, 'Mit Ton: '), 'alles an, auch „Töne“.'))),
        el('button', { type: 'button', class: 'zweit hell', onclick: async (ev) => {
          const knopf = ev.currentTarget; knopf.disabled = true;
          status('push-status', 'Schicke Test …');
          try { pushAnmelden(); await sende({ action: 'pushtest', von: zustand.einstellungen.ich }); status('push-status', 'Gesendet ✓ – kommt gleich an.', 'gut'); }
          catch (e) { status('push-status', 'Test ging nicht: ' + altesScript(e.message), 'fehler'); }
          finally { knopf.disabled = false; }
        } }, 'Test-Benachrichtigung schicken'));
    }
    $('push-bereich').replaceChildren(...teile);
  }
  document.addEventListener('wg-push-bereit', () => { pushAnmelden(); if (!$('ansicht-einrichtung').hidden) zeichnePush(); zeichneFuerDich(); });
  // Einmaliger Hinweis unter „Für dich“
  function pushHinweisFuerDich() {
    if (lade(PUSH_HINWEIS_ZU) || !eingerichtet()) return null;
    const z = pushZustand();
    if (z !== 'frage' && z !== 'homescreen') return null;
    return el('div', { class: 'fuer-dich-zeile push-hinweis' },
      el('button', { type: 'button', class: 'neu-text', onclick: () => { zeigeEinrichtung(); $('push-karte').open = true; setTimeout(() => $('push-karte').scrollIntoView({ behavior: 'smooth' }), 100); } },
        icon('glocke'), 'Nichts mehr verpassen: Benachrichtigungen für Haushalt, Termine und Putzplan einschalten ›'),
      el('button', { type: 'button', class: 'neu-zu', 'aria-label': 'Hinweis schließen', onclick: () => { sichere(PUSH_HINWEIS_ZU, true); zeichneFuerDich(); } }, '×'));
  }

  // ---------- Start ----------
  async function zeigeStart() {
    zeige('start');
    zeichneEntwuerfe();
    zeigeNeuHinweis();
    zeichneEinkauf();
    zeichneHaushalt();
    await holeStartPaket();
    ladeKonto();
    ladeProdukte().catch(() => {});
    ladeBons();
    zeichneEinkauf();
    ladeEinkauf();
    zeichneHaushalt();
    ladeHaushalt();
    ladePutz();
  }
  async function ladeBons() {
    status('verlauf-status', 'Lade …');
    try {
      const j = await hole('bons&limit=20');
      zustand.verlauf = j.bons;
      zeichneVerlauf();
      status('verlauf-status', j.bons.length ? '' : 'Noch keine Bons eingetragen.');
    } catch (e) {
      status('verlauf-status', 'Verlauf nicht erreichbar (' + e.message + ').', 'fehler');
    }
  }
  function zeichneVerlauf() {
    $('verlauf').replaceChildren(...zustand.verlauf.map(b => el('li', { class: 'bon-zeile' },
      el('button', { type: 'button', class: 'bon-oeffnen', onclick: () => oeffneBonDetails(b) },
        el('div', {}, el('strong', {}, (b['Laden'] || 'Bon') + ' · ' + (b['Datum'] || '')), ' – ', b['Gemeinsam'] || '', el('span', { class: 'pfeil' }, ' ›')),
        el('div', { class: 'klein' }, 'bezahlt von ' + b['Bezahlt von'] + ' · geteilt mit ' + b['Geteilt mit'] + ' · ' + b['Pro Person']))
    )));
  }
  async function oeffneBonDetails(b) {
    zeige('bon-details');
    $('seiten-titel').textContent = (b['Laden'] || 'Bon') + ' · ' + (b['Datum'] || '');
    $('bon-details').replaceChildren(el('p', { class: 'status' }, 'Lade …'));
    try {
      const j = await hole('bon&id=' + encodeURIComponent(b['Bon-ID']));
      if (!j.bon) throw new Error('Bon-Details brauchen das neue Apps Script');
      const d = j.bon;
      // Nur Geteiltes zeigen – private Sachen gehen die anderen nichts an
      const geteilt = (d.positionen || []).filter(p => /^geteilt/i.test(p.entscheidung));
      const pfand = geteilt.filter(p => /pfand/i.test(p.artikel)).reduce((s, p) => s + (WG.zuCent(p.preis) || 0), 0);
      $('bon-details').replaceChildren(
        el('div', { class: 'karte' },
          el('div', { class: 'zeilen-liste bon-kopf' },
            ...[['Bonsumme', d['Bonsumme']], ['Gemeinsam', d['Gemeinsam']], ['Pro Person', d['Pro Person']], ['Bezahlt von', d['Bezahlt von']],
              ['Geteilt mit', d['Geteilt mit']], ['Eingetragen von', d['Eingetragen von'] + (d['Erstellt am'] ? ' · ' + d['Erstellt am'] : '')]]
              .filter(z => z[1]).map(z => el('div', { class: 'bon-kopf-zeile' }, el('span', {}, z[0]), el('strong', {}, z[1]))))),
        el('p', { class: 'mini-titel' }, 'Geteilte Produkte'),
        el('div', { class: 'karte liste-karte' },
          geteilt.length ? el('ul', { class: 'zeilen-liste bon-positionen' }, ...geteilt.map(p => el('li', {},
            el('span', {}, p.artikel, el('span', { class: 'klein' }, ' · ' + p.entscheidung.replace(/^geteilt\s*/, '').replace(/[()]/g, ''))),
            el('strong', {}, p.preis))))
            : el('p', { class: 'hinweis' }, 'Auf diesem Bon war nichts geteilt.'),
          pfand ? el('p', { class: 'hinweis' }, 'Darin ' + WG.euro(pfand) + ' Pfand – wird wie das Produkt geteilt. Wer das Leergut wegbringt, behält das Geld.') : null),
        el('p', { class: 'hinweis' }, 'Falsch verbucht? Unter Finanzen → Verlauf kannst du den Bon stornieren und neu einscannen.'));
    } catch (e) {
      $('bon-details').replaceChildren(el('p', { class: 'status fehler' }, 'Nicht erreichbar: ' + e.message));
    }
  }

  // ---------- Entwürfe (nur auf diesem Handy) ----------
  function ladeEntwuerfe() { return lade(ENTWUERFE) || {}; }
  function sichereEntwurf() {
    const b = zustand.bon;
    if (!b || b.gespeichert) return;
    const alle = ladeEntwuerfe();
    if (!b.eintraege.length && !b.laden && !b.datum) { delete alle[b.id]; }
    else { b.geaendert = Date.now(); alle[b.id] = b; }
    sichere(ENTWUERFE, alle);
  }
  function loescheEntwurf(id) {
    const alle = ladeEntwuerfe();
    delete alle[id];
    sichere(ENTWUERFE, alle);
  }
  // Angefangene Bons: unter „Für dich“, oben auf der Bon-Seite und unter Finanzen → Bons
  function entwurfZeile(d) {
    const r = WG.rechne(d.eintraege, d.geteilt, d.bonusCent);
    const zeit = new Date(d.geaendert).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    return el('li', { class: 'entwurf' },
      el('button', { type: 'button', class: 'entwurf-oeffnen', onclick: () => oeffneEntwurf(d.id) },
        el('strong', {}, (d.laden || 'Bon') + (d.datum ? ' · ' + d.datum : '') + ' – weitermachen ›'),
        el('div', { class: 'klein' }, d.eintraege.length + ' Positionen · ' + (r.offen ? r.offen + ' offen · ' : '') + 'zuletzt ' + zeit)),
      el('button', { type: 'button', class: 'pos-weg', 'aria-label': 'Entwurf „' + (d.laden || 'Bon') + '“ löschen',
        onclick: () => { if (confirm('Angefangenen Bon „' + (d.laden || 'Bon') + '“ löschen?')) { loescheEntwurf(d.id); zeichneEntwuerfe(); } } }, '×'));
  }
  function zeichneEntwuerfe() {
    const liste = Object.values(ladeEntwuerfe()).sort((a, b) => b.geaendert - a.geaendert);
    $('entwuerfe').replaceChildren(...liste.map(entwurfZeile));
    const andere = liste.filter(d => !zustand.bon || d.id !== zustand.bon.id);
    $('bon-entwuerfe').replaceChildren(...andere.map(entwurfZeile));
    $('bon-entwuerfe-karte').hidden = !andere.length;
    $('bons-entwuerfe').replaceChildren(...liste.map(entwurfZeile));
    $('bons-entwuerfe-bereich').hidden = !liste.length;
    zeichneFuerDich();
  }
  function oeffneEntwurf(id) {
    if (zustand.bon && zustand.bon.id !== id && !$('ansicht-bon').hidden) sichereEntwurf();   // aktuellen Bon nicht verlieren
    const d = ladeEntwuerfe()[id];
    if (!d) return zeichneEntwuerfe();
    zustand.bon = d;
    $('text-eingabe').value = '';
    $('ocr-fortschritt').hidden = true;
    status('speicher-status', '');
    zeichneKopf();
    if (d.eintraege.length || d.laden) zeigeBonInhalt(); else $('bon-inhalt').hidden = true;
    zeige('bon');
    zeichneEntwuerfe();
    $('bon-verwerfen').hidden = false;
    zeigeNachSpeichern(false);
  }

  // ---------- Bon ----------
  function neuerBon() {
    zustand.bon = { id: 'b' + Date.now().toString(36), zahler: [zustand.einstellungen.ich], geteilt: anwesendHeute(), laden: '', datum: '', summeCent: null, bonusCent: 0, eintraege: [], gespeichert: false };
    $('bon-inhalt').hidden = true;
    $('foto-eingabe').value = '';
    $('text-eingabe').value = '';
    $('ocr-fortschritt').hidden = true;
    status('speicher-status', '');
    zeichneKopf();
    zeige('bon');
    zeichneEntwuerfe();
    $('bon-verwerfen').hidden = false;
    zeigeNachSpeichern(false);
  }
  function zeichneKopf() {
    const b = zustand.bon;
    chips($('zahler-auswahl'), WG.PERSONEN, b.zahler, false, (n) => { b.zahler = n; zeichneKopf(); zeichneErgebnis(); });
    chips($('geteilt-auswahl'), WG.PERSONEN, b.geteilt, true, (n) => { b.geteilt = WG.PERSONEN.filter(p => n.includes(p)); zeichneKopf(); zeichneErgebnis(); });
    const weg = WG.PERSONEN.filter(p => WG.abwesend(zustand.haushalt, p, heuteKey()));
    $('weg-hinweis').hidden = !weg.length;
    $('weg-hinweis').textContent = weg.join(' und ') + (weg.length === 1 ? ' ist' : ' sind') + ' laut Kalender gerade weg und deshalb nicht vorausgewählt.';
  }

  // OCR
  let worker = null;
  async function texterkennung(datei, nr, von) {
    const balken = $('ocr-fortschritt');
    balken.hidden = false;
    const setze = (p, t) => { balken.firstElementChild.style.width = Math.round(p * 100) + '%'; balken.lastElementChild.textContent = t; };
    setze(0, 'Bild ' + nr + '/' + von + ' wird vorbereitet …');
    if (!window.Tesseract) throw new Error('Texterkennung nicht geladen – Internet prüfen');
    if (!worker) {
      setze(0.05, 'Texterkennung wird geladen (nur beim ersten Mal länger) …');
      worker = await Tesseract.createWorker('deu', 1, {
        logger: (m) => { if (m.status === 'recognizing text') setze(m.progress, 'Lese Bild ' + nr + '/' + von + ' … ' + Math.round(m.progress * 100) + ' %'); }
      });
      await worker.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' });
    }
    const bild = await bereiteVor(datei);
    const { data } = await worker.recognize(bild);
    setze(1, 'Fertig');
    return data.text;
  }
  function bereiteVor(datei) {
    return new Promise((ok, fehler) => {
      const img = new Image();
      img.onload = () => {
        const max = 1800;
        const f = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * f); c.height = Math.round(img.naturalHeight * f);
        const g = c.getContext('2d');
        g.drawImage(img, 0, 0, c.width, c.height);
        const d = g.getImageData(0, 0, c.width, c.height);
        const p = d.data;
        let min = 255, mx = 0;
        const grau = new Uint8ClampedArray(p.length / 4);
        for (let i = 0, j = 0; i < p.length; i += 4, j++) {
          const v = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
          grau[j] = v; if (v < min) min = v; if (v > mx) mx = v;
        }
        const spanne = Math.max(1, mx - min);
        for (let i = 0, j = 0; i < p.length; i += 4, j++) {
          const v = (grau[j] - min) * 255 / spanne;
          p[i] = p[i + 1] = p[i + 2] = v;
        }
        g.putImageData(d, 0, 0);
        URL.revokeObjectURL(img.src);
        ok(c);
      };
      img.onerror = () => fehler(new Error('Bild konnte nicht geöffnet werden'));
      img.src = URL.createObjectURL(datei);
    });
  }

  function uebernimm(text) {
    const b = zustand.bon;
    const gelesen = WG.leseBon(text);
    if (!b.laden) b.laden = gelesen.laden;
    if (!b.datum) b.datum = gelesen.datum;
    if (gelesen.summeCent != null) b.summeCent = gelesen.summeCent;
    b.eintraege.push(...WG.baueEintraege(gelesen.positionen, zustand.produkte));
    return gelesen.positionen.length;
  }
  function meldung(text) {
    const balken = $('ocr-fortschritt');
    balken.hidden = false;
    balken.firstElementChild.style.width = '100%';
    balken.lastElementChild.textContent = text;
  }
  $('einfuegen-knopf').addEventListener('click', async () => {
    try { $('text-eingabe').value = await navigator.clipboard.readText(); }
    catch (e) { $('text-eingabe').focus(); }
  });
  $('text-uebernehmen').addEventListener('click', () => {
    const text = $('text-eingabe').value;
    if (!text.trim()) return $('text-eingabe').focus();
    const n = uebernimm(text);
    $('text-eingabe').value = '';
    meldung(n ? n + ' Positionen übernommen – bitte kurz prüfen' : 'Keine Positionen erkannt – Text prüfen');
    zeigeBonInhalt();
  });

  /** Foto verkleinern und als JPEG (Base64) für Googles Texterkennung vorbereiten. */
  function alsJpeg(datei, max) {
    return new Promise((ok, fehler) => {
      const img = new Image();
      img.onload = () => {
        const f = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * f); c.height = Math.round(img.naturalHeight * f);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(img.src);
        ok(c.toDataURL('image/jpeg', 0.85).split(',')[1]);
      };
      img.onerror = () => fehler(new Error('Bild konnte nicht geöffnet werden'));
      img.src = URL.createObjectURL(datei);
    });
  }
  async function googleTexterkennung(datei, nr, von) {
    meldung('Bild ' + nr + '/' + von + ' wird gelesen …');
    const balken = $('ocr-fortschritt').firstElementChild;
    balken.style.width = '30%';
    const bild = await alsJpeg(datei, 2200);
    balken.style.width = '60%';
    const j = await sende({ action: 'ocr', bild, typ: 'image/jpeg' });
    balken.style.width = '100%';
    if (typeof j.text !== 'string') throw new Error('keine Antwort');
    return j.text;
  }

  $('foto-eingabe').addEventListener('change', async (ev) => {
    const dateien = [...ev.target.files];
    if (!dateien.length) return;
    const b = zustand.bon;
    const vorher = b.eintraege.length;
    let ersatz = false, grund = '';
    try {
      for (let i = 0; i < dateien.length; i++) {
        let text;
        if (!ersatz) {
          try { text = await googleTexterkennung(dateien[i], i + 1, dateien.length); }
          catch (e) { ersatz = true; grund = e.message; console.warn('Google-Texterkennung nicht verfügbar:', e.message); }
        }
        if (ersatz) text = await texterkennung(dateien[i], i + 1, dateien.length);
        b.rohtext = (b.rohtext || []).concat('--- Bild ' + (i + 1) + ' (' + (ersatz ? 'Ersatz-Erkennung' : 'Google') + ') ---\n' + text);
        uebernimm(text);
      }
      const n = b.eintraege.length - vorher;
      meldung(n + ' Positionen gelesen – bitte kurz prüfen');
      if (ersatz) status('ocr-grund', 'Google-Texterkennung nicht erreichbar, deshalb ungenaue Ersatz-Erkennung. Grund: ' + grund, 'fehler');
      else status('ocr-grund', '');
      $('rohtext-knopf').hidden = !b.rohtext || !b.rohtext.length;
      zeigeBonInhalt();
    } catch (e) {
      meldung('Fehler: ' + e.message);
    }
    ev.target.value = '';
  });
  $('rohtext-knopf').addEventListener('click', async () => {
    const text = (zustand.bon.rohtext || []).join('\n\n');
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      meldung('Rohtext kopiert – zum Melden einfügen');
    } catch (e) {
      window.prompt('Rohtext zum Kopieren markieren:', text);
    }
  });
  $('manuell-knopf').addEventListener('click', () => {
    if (!zustand.bon.eintraege.length) zustand.bon.eintraege.push(...WG.baueEintraege([{ text: '', cent: 0 }], zustand.produkte));
    zeigeBonInhalt();
  });
  $('zeile-dazu').addEventListener('click', () => {
    zustand.bon.eintraege.push(...WG.baueEintraege([{ text: '', cent: 0 }], zustand.produkte));
    zeichnePositionen(); zeichneErgebnis();
    const felder = $('positionen').querySelectorAll('input[type=text]:not(.preis)');
    if (felder.length) felder[felder.length - 1].focus();
  });

  function zeigeBonInhalt() {
    const b = zustand.bon;
    $('bon-inhalt').hidden = false;
    $('laden-feld').value = b.laden || '';
    $('datum-feld').value = b.datum || '';
    $('summe-feld').value = b.summeCent != null ? (b.summeCent / 100).toFixed(2).replace('.', ',') : '';
    $('bonus-feld').value = b.bonusCent ? (b.bonusCent / 100).toFixed(2).replace('.', ',') : '';
    $('rohtext-knopf').hidden = !b.rohtext || !b.rohtext.length;
    zeichnePositionen(); zeichneErgebnis();
  }
  $('laden-feld').addEventListener('input', (e) => { zustand.bon.laden = e.target.value.trim(); zeichneErgebnis(); });
  $('datum-feld').addEventListener('input', (e) => { zustand.bon.datum = e.target.value.trim(); zeichneErgebnis(); });
  $('summe-feld').addEventListener('input', (e) => { const c = WG.zuCent(e.target.value); zustand.bon.summeCent = isNaN(c) ? null : c; zeichneErgebnis(); });
  $('bonus-feld').addEventListener('input', (e) => { const c = WG.zuCent(e.target.value); zustand.bon.bonusCent = isNaN(c) ? 0 : Math.abs(c); zeichneErgebnis(); });

  let nurOffene = false;
  $('nur-offene').addEventListener('click', () => { nurOffene = !nurOffene; zeichnePositionen(); });
  function zeichnePositionen() {
    const b = zustand.bon;
    const liste = b.eintraege.map(e => {
      const geteilt = WG.istGeteilt(e, b.eintraege);
      const klasse = e.gehoertZu ? 'unter ' : '';
      const farbe = geteilt === true ? 'teilen' : geteilt === false ? 'privat' : 'fragen';
      const name = el('input', { type: 'text', value: e.text, placeholder: 'Artikel', 'aria-label': 'Artikel',
        onchange: (ev) => {
          e.text = ev.target.value.trim();
          if (!e.gehoertZu) WG.aktualisiereZuordnung(e, zustand.produkte);
          zeichnePositionen(); zeichneErgebnis();
        } });
      const preis = el('input', { type: 'text', class: 'preis', inputmode: 'decimal', value: (e.cent / 100).toFixed(2).replace('.', ','), 'aria-label': 'Preis',
        onchange: (ev) => { const c = WG.zuCent(ev.target.value); e.cent = isNaN(c) ? 0 : c; e.hinweis = ''; zeichnePositionen(); zeichneErgebnis(); } });
      const weg = el('button', { type: 'button', class: 'pos-weg', 'aria-label': 'Zeile löschen',
        onclick: () => {
          const index = b.eintraege.indexOf(e);
          const kinder = b.eintraege.filter(x => x.gehoertZu === e.id).map(x => ({ id: x.id, art: x.art }));
          (b.geloescht = b.geloescht || []).push({ eintrag: e, index, kinder });
          b.eintraege = b.eintraege.filter(x => x !== e);
          b.eintraege.filter(x => x.gehoertZu === e.id).forEach(x => {
            x.gehoertZu = null; x.art = 'artikel'; WG.aktualisiereZuordnung(x, zustand.produkte);
          });
          zeichnePositionen(); zeichneErgebnis();
        } }, '×');

      const info = el('div', { class: 'pos-info' });
      if (e.hinweis) info.append(el('span', { class: 'pruefen' }, '⚠︎ ' + e.hinweis));
      else if (Math.abs(e.cent) >= 5000 || (b.summeCent && Math.abs(e.cent) > b.summeCent)) {
        info.append(el('span', { class: 'pruefen' }, '⚠︎ Preis prüfen'));
      }
      if (e.gehoertZu) {
        info.append(e.art === 'pfand' ? 'Pfand – folgt dem Artikel darüber' : 'Rabatt – folgt dem Artikel darüber');
      } else if (e.regel === 'teilen') {
        info.append(el('span', {}, (e.diesmalPrivat ? 'Sonst geteilt' : '✓ Wird geteilt') + (e.produkt ? ' · ' + e.produkt : '')),
          el('label', { class: 'haken' }, el('input', { type: 'checkbox', checked: e.diesmalPrivat,
            onchange: (ev) => { e.diesmalPrivat = ev.target.checked; zeichnePositionen(); zeichneErgebnis(); } }), 'Dieses Mal privat'));
      } else if (e.regel === 'privat') {
        info.append(el('span', {}, (e.diesmalGeteilt ? 'Sonst privat' : 'Privat') + (e.produkt ? ' · ' + e.produkt : '')),
          el('label', { class: 'haken' }, el('input', { type: 'checkbox', checked: e.diesmalGeteilt,
            onchange: (ev) => { e.diesmalGeteilt = ev.target.checked; zeichnePositionen(); zeichneErgebnis(); } }), 'Dieses Mal geteilt'));
      } else {
        info.append(el('span', { class: e.antwort ? '' : 'frage' }, e.produkt ? 'Für dich allein oder für die WG? · ' + e.produkt : 'Neues Produkt: für dich allein oder für die WG?'));
      }
      const li = el('li', { class: 'pos ' + klasse + farbe + (info.querySelector('.pruefen') ? ' warnung' : '') }, el('div', { class: 'pos-kopf' }, name, preis, weg), info);
      if (!e.gehoertZu && e.regel === 'fragen') {
        const antw = (wert, text) => el('button', { type: 'button', class: 'chip' + (e.antwort === wert ? ' an' : ''),
          onclick: () => { e.antwort = e.antwort === wert ? null : wert; zeichnePositionen(); zeichneErgebnis(); } }, text);
        li.append(el('div', { class: 'antworten' }, antw('ich', 'Für mich'), antw('wg', 'Für die WG')));
        if (!e.produkt) {
          li.append(produktWahl(e));
          li.append(el('label', { class: 'haken' }, el('input', { type: 'checkbox', checked: e.merken,
            onchange: (ev) => { e.merken = ev.target.checked; } }), 'Als neues Produkt merken'));
        }
      }
      if (e.lernen && e.produkt === e.lernen.produkt) {
        li.append(el('p', { class: 'gelernt' }, 'Merkt sich „' + e.lernen.stichwort + '“ für ' + WG.kurzname(e.lernen.produkt) + ' ',
          el('button', { type: 'button', class: 'text-knopf', onclick: () => {
            e.lernen = null; WG.aktualisiereZuordnung(e, zustand.produkte); zeichnePositionen(); zeichneErgebnis();
          } }, 'rückgängig')));
      }
      if (!e.gehoertZu && geteilt === true && b.geteilt.length) li.append(aufteilung(e));
      return li;
    });
    $('positionen').replaceChildren(...liste);
    // Lange Bons: Erledigtes (grün/grau) zuklappen
    const offen = b.eintraege.filter(e => !e.gehoertZu && WG.istGeteilt(e, b.eintraege) === null).length;
    $('nur-offene').hidden = b.eintraege.length < 8;
    $('nur-offene').textContent = nurOffene ? 'Alle ' + b.eintraege.length + ' Zeilen zeigen' : 'Nur Offene zeigen (' + offen + ')';
    $('nur-offene').setAttribute('aria-pressed', String(nurOffene));
    $('positionen').classList.toggle('nur-offene', nurOffene && b.eintraege.length >= 8);
    zeichneGeloeschte();
  }

  // Unbekannte Bonzeile einem bekannten Produkt zuordnen – die App merkt sich das Bonwort beim Speichern
  function produktWahl(e) {
    const treffer = el('div', { class: 'chips wahl-treffer' });
    const zeigeTreffer = (q) => treffer.replaceChildren(...(q.trim() ? WG.sucheProdukte(zustand.produkte, q, 5) : []).map(p =>
      el('button', { type: 'button', class: 'chip', onclick: () => {
        e.produkt = p.produkt; e.regel = WG.regel(p.entscheidung); if (e.regel !== 'fragen') e.antwort = null;
        e.merken = false;
        const stichwort = WG.bonStichwort(e.text);
        e.lernen = stichwort ? { produkt: p.produkt, stichwort } : null;
        zeichnePositionen(); zeichneErgebnis();
      } }, WG.kurzname(p.produkt))));
    const feld = el('input', { type: 'search', placeholder: 'Ist das …? Produkt suchen', 'aria-label': 'Bekanntes Produkt suchen', autocomplete: 'off',
      oninput: (ev) => zeigeTreffer(ev.target.value) });
    return el('div', { class: 'produkt-wahl' }, feld, treffer);
  }

  /** Gelöschte Zeilen dieses Bons – mit „Wiederherstellen“ an der alten Stelle. */
  function zeichneGeloeschte() {
    const b = zustand.bon;
    const g = (b && b.geloescht) || [];
    const box = $('geloescht');
    box.hidden = !g.length;
    if (!g.length) return box.replaceChildren();
    box.replaceChildren(el('summary', {}, 'Gelöschte Zeilen (' + g.length + ')'),
      ...g.slice().reverse().map(d => el('div', { class: 'geloescht-zeile' },
        el('span', {}, d.eintrag.text || 'Zeile'), el('span', {}, WG.euro(d.eintrag.cent)),
        el('button', { type: 'button', class: 'text-knopf', onclick: () => {
          b.geloescht = b.geloescht.filter(x => x !== d);
          b.eintraege.splice(Math.min(d.index, b.eintraege.length), 0, d.eintrag);
          for (const k of d.kinder) {
            const x = b.eintraege.find(y => y.id === k.id);
            if (x) { x.gehoertZu = d.eintrag.id; x.art = k.art; }
          }
          zeichnePositionen(); zeichneErgebnis();
        } }, 'Wiederherstellen'))));
  }

  /** Kleine Auswahl, mit wem dieser eine Artikel geteilt wird (Standard: wie beim Bon). */
  function aufteilung(e) {
    const b = zustand.bon;
    const pers = WG.personenVon(e, b.eintraege, b.geteilt);
    const eigen = !!(e.personen && e.personen.length);
    const kopf = el('button', { type: 'button', class: 'aufteilung-knopf' + (eigen ? ' eigen' : ''),
      onclick: () => { e.aufgeklappt = !e.aufgeklappt; zeichnePositionen(); } },
      '÷' + pers.length + ' ' + (eigen ? pers.join(' + ') : 'wie der Bon') + ' ▾');
    const box = el('div', { class: 'aufteilung' }, kopf);
    if (e.aufgeklappt) {
      box.append(el('div', { class: 'chips klein' }, ...WG.PERSONEN.map(p => el('button', {
        type: 'button', class: 'chip' + (pers.includes(p) ? ' an' : ''),
        onclick: () => {
          let neu = pers.includes(p) ? pers.filter(x => x !== p) : [...pers, p];
          if (!neu.length) return;
          neu = WG.PERSONEN.filter(x => neu.includes(x));
          e.personen = neu.join() === WG.PERSONEN.filter(x => b.geteilt.includes(x)).join() ? null : neu;
          zeichnePositionen(); zeichneErgebnis();
        } }, p))));
    }
    return box;
  }

  function zeichneErgebnis() {
    const b = zustand.bon;
    if (!b) return;
    const r = WG.rechne(b.eintraege, b.geteilt, b.bonusCent);
    // Summen-Check
    if (b.summeCent != null) {
      const diff = r.summeCent - b.summeCent;
      if (diff === 0) status('summen-check', '✓ Positionen ergeben die Bonsumme (' + WG.euro(b.summeCent) + ')', 'gut');
      else status('summen-check', 'Positionen ergeben ' + WG.euro(r.summeCent) + ', Bon sagt ' + WG.euro(b.summeCent) + ' (Differenz ' + WG.euro(diff) + '). Bitte Zeilen prüfen.', 'fehler');
    } else status('summen-check', 'Positionen zusammen: ' + WG.euro(r.summeCent));

    const box = $('ergebnis');
    const zeilen = [el('div', { class: 'zahl' }, WG.euro(r.gemeinsamCent)), el('div', { class: 'hinweis' }, 'gemeinsam')];
    if (r.bonusAnteilCent) zeilen.push(el('div', { class: 'zeile' }, el('span', {}, 'davon Bonus abgezogen'), el('span', {}, '−' + WG.euro(r.bonusAnteilCent))));
    for (const p of WG.PERSONEN) {
      if (r.proPerson[p] != null) zeilen.push(el('div', { class: 'zeile' }, el('span', {}, p), el('span', {}, WG.euro(r.proPerson[p]))));
    }
    if (r.gruppen.length > 1) {
      zeilen.push(el('p', { class: 'hinweis' }, 'In Splitwise als ' + r.gruppen.length + ' Ausgaben eintragen:'));
      r.gruppen.forEach(g => zeilen.push(el('div', { class: 'zeile' }, el('span', {}, '÷' + g.personen.length + ' ' + g.personen.join(', ')), el('span', {}, WG.euro(g.gemeinsamCent)))));
    }
    const probleme = [];
    if (!b.zahler.length) probleme.push('Wer hat bezahlt?');
    if (!b.datum) probleme.push('Datum eintragen (oben bei „Bon prüfen“)');
    if (!b.geteilt.length) probleme.push('Mit wem geteilt? (oben auswählen)');
    if (r.offen) probleme.push(r.offen + (r.offen === 1 ? ' Zeile braucht' : ' Zeilen brauchen') + ' noch deine Antwort');
    if (!b.eintraege.length) probleme.push('Noch keine Positionen');
    if (probleme.length) zeilen.push(el('p', { class: 'status fehler' }, probleme.join(' · ')));
    box.replaceChildren(...zeilen);

    $('splitwise-text').value = probleme.length ? '' : splitwiseText(b, r);
    $('splitwise-text').rows = Math.max(3, r.gruppen.length * 3);
    $('speichern').disabled = !!probleme.length || b.gespeichert;
    sichereEntwurf();
  }

  function splitwiseText(b, r) {
    const titel = (b.laden || 'Einkauf') + ' ' + b.datum;
    return r.gruppen.map((g, i) => `${titel}${r.gruppen.length > 1 ? ' (' + (i + 1) + '/' + r.gruppen.length + ')' : ''}: ${WG.euro(g.gemeinsamCent)} – bezahlt von ${b.zahler[0]}, gleich geteilt mit ${g.personen.join(', ')} (${g.anteile.map(WG.euro).join(' / ')})`).join('\n')
      || `${titel}: nichts Gemeinsames`;
  }

  // Nach dem Speichern: schnell weiter
  function zeigeNachSpeichern(an) {
    $('nach-speichern').hidden = !an;
    $('entwurf-knopf').hidden = an;
    zeichneAuchGekauft(an);
  }
  // Was noch auf den Listen steht (z. B. Tippfehler oder anderer Name auf dem Bon) – mit einem Tipp abhaken
  function zeichneAuchGekauft(an) {
    const ich = zustand.einstellungen.ich;
    const offen = an ? zustand.einkauf.filter(x => x.status === 'fehlt' && (x.liste === 'gemeinsam' || x.liste === ich || listeVon(x.liste))) : [];
    $('auch-gekauft').hidden = !offen.length;
    $('auch-gekauft-liste').replaceChildren(...offen.map(x => el('li', {},
      el('span', {}, x.name, x.liste !== 'gemeinsam' ? el('span', { class: 'klein' }, ' · ' + (listeVon(x.liste) ? listeVon(x.liste).name : 'privat')) : null),
      el('button', { type: 'button', class: 'zweit klein-knopf', onclick: (ev) => {
        ev.target.disabled = true; ev.target.textContent = 'Abgehakt ✓';
        setzeStatus(x, true);
      } }, 'Gekauft ✓'))));
  }
  $('zur-startseite').addEventListener('click', () => { zustand.bon = null; zeigeStart(); });
  $('weiterer-bon').addEventListener('click', () => neuerBon());

  $('speichern').addEventListener('click', async () => {
    const b = zustand.bon;
    const r = WG.rechne(b.eintraege, b.geteilt, b.bonusCent);
    const summe = WG.euro(b.summeCent != null ? b.summeCent : r.summeCent);
    const doppelt = zustand.verlauf.find(v => v['Datum'] === b.datum && v['Laden'] === b.laden && String(v['Bonsumme']).replace(/\s/g, '') === summe.replace(/\s/g, ''));
    if (doppelt && !confirm('Diesen Bon (' + b.laden + ', ' + b.datum + ', ' + summe + ') hat ' + (doppelt['Eingetragen von'] || 'jemand') + ' schon eingetragen. Trotzdem speichern?')) return;
    $('speichern').disabled = true;
    status('speicher-status', 'Speichere …');
    try {
      const positionen = b.eintraege.map(e => {
        const g = WG.istGeteilt(e, b.eintraege);
        const grund = e.gehoertZu ? 'folgt Artikel' : e.regel === 'teilen' ? (e.diesmalPrivat ? 'dieses Mal privat' : 'Produktliste')
          : e.regel === 'privat' ? (e.diesmalGeteilt ? 'dieses Mal geteilt' : 'Produktliste') : 'Antwort';
        const mit = g ? WG.personenVon(e, b.eintraege, b.geteilt) : [];
        return { artikel: e.text, preis: WG.euro(e.cent), entscheidung: g ? 'geteilt (' + mit.join(', ') + ')' : 'privat', grund };
      });
      const gespeichert = await sende({ action: 'saveBon', bon: {
        datum: b.datum, laden: b.laden, bonsumme: summe, bonus: b.bonusCent ? WG.euro(b.bonusCent) : '',
        gemeinsam: WG.euro(r.gemeinsamCent), gemeinsamEuro: centZuEuro(r.gemeinsamCent),
        salden: centObjZuEuro(WG.bonSalden(r, b.zahler[0])),
        proPerson: WG.PERSONEN.filter(p => r.proPerson[p] != null).map(p => p + ' ' + WG.euro(r.proPerson[p])).join(' · '),
        bezahltVon: b.zahler[0],
        geteiltMit: r.gruppen.map(g => g.personen.join(', ') + (r.gruppen.length > 1 ? ' (' + WG.euro(g.gemeinsamCent) + ')' : '')).join(' + '),
        eingetragenVon: zustand.einstellungen.ich
      }, positionen });
      const neu = b.eintraege.filter(e => !e.gehoertZu && !e.produkt && e.merken && e.antwort && e.text);
      for (const e of neu) {
        await sende({ action: 'addProdukt', produkt: { produkt: e.text, entscheidung: e.antwort === 'wg' ? 'Teilen' : 'Privat',
          stichwoerter: e.text.toLowerCase(), notiz: 'von ' + zustand.einstellungen.ich + ' am ' + new Date().toLocaleDateString('de-DE') } });
      }
      const lernen = b.eintraege.filter(e => e.lernen && e.produkt === e.lernen.produkt);
      for (const e of lernen) {
        try { await sende({ action: 'produkt', op: 'stichwort', alt: e.lernen.produkt, stichwort: e.lernen.stichwort, von: zustand.einstellungen.ich }); } catch (err) { /* nicht schlimm */ }
      }
      if (lernen.length || neu.length) ladeProdukte();
      b.gespeichert = true;
      loescheEntwurf(b.id);
      $('bon-verwerfen').hidden = true;
      const abgehakt = await hakeEinkaufAb(b.eintraege.map(e => e.text), gespeichert && gespeichert.id, b.datum);
      status('speicher-status', 'Gespeichert und im Kontostand verbucht' + (neu.length ? ', ' + neu.length + ' neue Produkte gemerkt' : '')
        + (abgehakt.length ? '. Von der Einkaufsliste abgehakt: ' + abgehakt.join(', ') : '') + '.', 'gut');
      zeigeNachSpeichern(true);
      ladeKonto();
      ladeProdukte().catch(() => {});
    } catch (e) {
      $('speichern').disabled = false;
      status('speicher-status', 'Nicht gespeichert: ' + e.message, 'fehler');
    }
  });

  $('bon-verwerfen').addEventListener('click', () => {
    const b = zustand.bon;
    if (!b || b.gespeichert) return;
    if (!confirm('Diesen Bon verwerfen? Alles, was du bisher eingetragen hast, wird gelöscht.')) return;
    loescheEntwurf(b.id);
    zustand.bon = null;
    zeigeStart();
  });
  $('entwurf-knopf').addEventListener('click', () => {
    sichereEntwurf();
    zeigeStart();
  });

  // ---------- Konto (Splitwise-Ersatz) ----------
  const euroZuCent = (e) => Math.round((Number(e) || 0) * 100);
  const centZuEuro = (c) => Math.round(c) / 100;
  const centObjZuEuro = (o) => { const r = {}; WG.PERSONEN.forEach(p => { r[p] = centZuEuro(o[p] || 0); }); return r; };
  const heute = () => new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });

  async function ladeKonto() {
    try {
      const j = await hole('konto&limit=100000');
      if (!j.salden) throw new Error('Kontostand braucht das neue Apps Script');
      const salden = {};
      WG.PERSONEN.forEach(p => { salden[p] = euroZuCent(j.salden[p]); });
      zustand.konto = { salden, buchungen: j.buchungen || [], profile: j.profile || {} };
      const aktiv = zustand.konto.buchungen.filter(b => !b.storniert).map(b => {
        const c = {}; WG.PERSONEN.forEach(p => { c[p] = euroZuCent(b.salden[p]); }); return c; });
      zustand.konto.paare = WG.paarSalden(aktiv);
      // 4.8: kein Schalter für alle mehr. „Wer schuldet wem“ wird nur dann vereinfacht angezeigt,
      // wenn sich die Schulden pro Person im Kreis drehen (z. B. nach einer vereinfachten Zahlung).
      zustand.konto.vereinfachen = hatKreis(zustand.konto.paare);
      zustand.konto.protokoll = WG.protokoll(zustand.konto.buchungen.slice().reverse().map(b => {
        const c = {}; WG.PERSONEN.forEach(p => { c[p] = euroZuCent(b.salden[p]); }); return { ...b, salden: c }; }));
      if (lade(PROTOKOLL_GESEHEN) == null) sichere(PROTOKOLL_GESEHEN, zustand.konto.protokoll.map(e => e.id));
      zeichneKontostand();
      zeichneHaushalt();
      if (!$('ansicht-konto').hidden || !$('ansicht-verlauf').hidden) zeichneKonto();
      if (!$('ansicht-monate').hidden) zeichneMonate();
    } catch (e) {
      $('kontostand').replaceChildren(el('p', { class: 'status fehler' }, 'Kontostand nicht erreichbar: ' + e.message));
    }
  }
  function saldoText(c) {
    if (c > 0) return el('span', { class: 'plus' }, 'bekommt ' + WG.euro(c));
    if (c < 0) return el('span', { class: 'minus' }, 'schuldet ' + WG.euro(-c));
    return el('span', {}, 'ausgeglichen');
  }
  // Wie bei Splitwise: insgesamt und pro Person. „du/dir“ für die eigene Person.
  function insgesamtText(p, c) {
    const du = p === zustand.einstellungen.ich;
    if (c > 0) return el('span', { class: 'plus' }, (du ? 'Du bekommst' : p + ' bekommt') + ' insgesamt ' + WG.euro(c) + ' zurück');
    if (c < 0) return el('span', { class: 'minus' }, (du ? 'Du schuldest' : p + ' schuldet') + ' insgesamt ' + WG.euro(-c));
    return el('span', {}, du ? 'Du bist ausgeglichen' : p + ' ist ausgeglichen');
  }
  function anzeigePaare() {
    const k = zustand.konto;
    if (!k) return null;
    return k.vereinfachen ? WG.paarSalden([k.salden]) : k.paare;
  }
  // Beim Ausgleichen wählt jede:r selbst: Pro Person (Standard) oder Vereinfacht
  let ausgleichModus = 'pro';
  function vorschlaege() {
    const k = zustand.konto;
    return ausgleichModus === 'einfach' ? WG.ausgleichVorschlag(k.salden) : WG.paarZahlungen(k.paare);
  }
  // paare[p][q] > 0 heißt: q schuldet p. Ein Kreis: A schuldet B, B schuldet C, C schuldet A.
  function hatKreis(paare) {
    if (!paare) return false;
    const schuldet = (x, y) => (paare[y] && paare[y][x]) > 0;
    const [a, b, c] = WG.PERSONEN;
    return (schuldet(a, b) && schuldet(b, c) && schuldet(c, a)) || (schuldet(a, c) && schuldet(c, b) && schuldet(b, a));
  }
  function paarZeilen(p) {
    const paare = anzeigePaare();
    if (!paare) return [];
    const du = p === zustand.einstellungen.ich;
    return WG.PERSONEN.filter(q => q !== p && paare[p][q] !== 0).map(q => {
      const c = paare[p][q];
      const text = c > 0 ? q + ' schuldet ' + (du ? 'dir' : p) + ' ' + WG.euro(c)
        : (du ? 'Du schuldest ' : p + ' schuldet ') + q + ' ' + WG.euro(-c);
      return el('li', { class: c > 0 ? 'plus' : 'minus' }, text);
    });
  }
  function zeichneKontostand() {
    const k = zustand.konto;
    if (!k) return;
    const ich = zustand.einstellungen.ich;
    const ohneStart = !k.buchungen.some(b => b.art === 'Startstand' && !b.storniert);
    const meine = paarZeilen(ich);
    // Finanzen: insgesamt + wer wem
    $('kontostand').replaceChildren(
      ...(WG.PERSONEN.includes(ich) ? [el('div', { class: 'saldo-gesamt gross' }, insgesamtText(ich, k.salden[ich])),
        ...(meine.length ? [el('ul', { class: 'paar-liste' }, ...meine)] : []),
        ...(k.vereinfachen ? [el('p', { class: 'klein-hinweis hinweis' }, 'Vereinfacht angezeigt, weil sich die Schulden sonst im Kreis drehen würden.')] : [])] : []),
      ...(ohneStart ? [el('button', { type: 'button', class: 'text-knopf', onclick: () => $('startstand-karte').scrollIntoView({ behavior: 'smooth' }) }, 'Startstand aus Splitwise eintragen ›')] : []));
    // Start: kompakt
    const c = k.salden[ich] || 0;
    $('kontostand-kompakt').replaceChildren(
      el('span', { class: 'kompakt-betrag ' + (c > 0 ? 'plus' : c < 0 ? 'minus' : '') },
        c > 0 ? 'Du bekommst ' + WG.euro(c) + ' zurück' : c < 0 ? 'Du schuldest ' + WG.euro(-c) : 'Alles ausgeglichen'),
      ...(meine.length ? [el('span', { class: 'klein' }, meine.map(li => li.textContent).join(' · '))] : []));
    const neu = neueEreignisse().length;
    $('protokoll-neu').hidden = !neu;
    $('protokoll-neu').textContent = neu + ' neu';
    zeichneNeues();
    zeichneFuerDich();
  }
  // Gesamtbilanz pro Person: bekommt / schuldet
  function zeichneProPerson() {
    const k = zustand.konto;
    const ich = zustand.einstellungen.ich;
    const reihe = [ich, ...WG.PERSONEN.filter(p => p !== ich)].filter(p => WG.PERSONEN.includes(p));
    $('pro-person').replaceChildren(...reihe.map(p => el('div', { class: 'saldo' + (p === ich ? ' ich' : '') }, el('span', {}, p), saldoText(k.salden[p]))));
  }
  // Neues von den Stressis: die letzten Änderungen am Kontostand, die jemand anderes gemacht hat
  function zeichneNeues() {
    const k = zustand.konto;
    const ich = zustand.einstellungen.ich;
    const neu = new Set(neueEreignisse().map(e => e.id));
    const liste = (k.protokoll || []).filter(e => werHatsGemacht(e) && e.b.art !== 'Einstellung').slice(0, 3);   // 4.7.2: Schalter-Änderungen sind kein „Neues“
    $('neues').replaceChildren(...(liste.length ? liste.map(e => {
      const wer = werHatsGemacht(e) === ich ? 'Du' : werHatsGemacht(e);
      const b = e.b;
      const text = e.art === 'storno' ? wer + (wer === 'Du' ? ' hast „' : ' hat „') + (b.beschreibung || b.art) + '“ storniert'
        : b.art === 'Einstellung' ? wer + ': ' + b.beschreibung.replace(': an', ' eingeschaltet').replace(': aus', ' ausgeschaltet')
        : wer + ': ' + (b.beschreibung || b.art);
      const fuerMich = e.aenderung[ich] || 0;
      const wann = e.art === 'storno' ? (String(b.storniert).match(/\d{1,2}\.\d{1,2}\.\d{4}/) || [''])[0] : String(b.erstellt || b.datum || '').split(' ')[0];
      return el('li', { class: neu.has(e.id) ? 'neu' : '' },
        el('span', {}, neu.has(e.id) ? el('span', { class: 'punkt', 'aria-label': 'neu' }) : null, text),
        el('span', { class: 'klein' }, (fuerMich ? (fuerMich > 0 ? '+' : '') + WG.euro(fuerMich) + ' · ' : '') + wann));
    }) : [el('li', { class: 'leer' }, 'Noch nichts Neues von den Stressis.')]));
  }
  // Für dich: was gerade ansteht (Entwürfe und Logbuch-Hinweis stehen darunter)
  function zeichneFuerDich() {
    const k = zustand.konto;
    const punkte = [];
    if (k && !k.buchungen.some(b => b.art === 'Startstand' && !b.storniert))
      punkte.push(el('button', { type: 'button', class: 'fuer-dich-zeile', onclick: zeigeFinanzen }, 'Startstand aus Splitwise eintragen ›'));
    for (const g of geburtstageZwischen(heuteKey(), heuteKey()))
      punkte.push(el('p', { class: 'fuer-dich-zeile fuer-dich-info' }, g.name === zustand.einstellungen.ich
        ? 'Alles Gute zum Geburtstag, ' + g.name + '!' : 'Heute hat ' + g.name + ' Geburtstag' + (g.alter > 0 ? ' und wird ' + g.alter : '') + ' – gratulieren nicht vergessen!'));
    punkte.push(...putzFuerDich());
    for (const e of offeneZuhauseFragen()) {
      const st = WG.zuhauseStatus(e, zustand.haushalt);
      const meins = st[zustand.einstellungen.ich];
      const titel = el('strong', {}, zeitraum(e) + ': ' + e.titel);
      if (meins === 'offen') {
        punkte.push(el('div', { class: 'fuer-dich-frage' },
          el('p', {}, titel, el('br'), 'Wer ist zu Hause? Noch niemand.'),
          el('div', { class: 'reihe' },
            el('button', { type: 'button', class: 'hell-knopf', onclick: () => antworte(e, 'ja') }, 'Ich bin zu Hause'),
            el('button', { type: 'button', class: 'rand-knopf', onclick: () => antworte(e, 'nein') }, 'Ich kann nicht'))));
      } else {
        punkte.push(el('div', { class: 'fuer-dich-frage gedaempft' },
          el('p', {}, titel, el('br'), (meins === 'weg' ? 'Du bist da weg' : 'Du kannst nicht') + ' · noch niemand zu Hause'),
          el('button', { type: 'button', class: 'rand-knopf', onclick: () => antworte(e, 'ja') }, 'Doch, ich bin zu Hause')));
      }
    }
    // 4.8: Termine, bei denen du zu Hause bist – ab 7 Tage vorher als Info
    for (const e of meineZusagen()) {
      const st = WG.zuhauseStatus(e, zustand.haushalt);
      const auch = WG.PERSONEN.filter(p => p !== zustand.einstellungen.ich && st[p] === 'ja');
      punkte.push(el('p', { class: 'fuer-dich-zeile fuer-dich-info' }, el('strong', {}, zeitraum(e) + ': ' + e.titel), el('br'),
        'Du bist zu Hause' + (auch.length ? ' – ' + auch.join(' und ') + (auch.length === 1 ? ' ist' : ' sind') + ' auch da' : '') + '.'));
    }
    const pushHinweis = pushHinweisFuerDich();
    if (pushHinweis) punkte.push(pushHinweis);
    const nichts = !punkte.length && !$('entwuerfe').childElementCount && $('neu-hinweis').hidden;
    $('fuer-dich').replaceChildren(...punkte, ...(nichts ? [el('p', { class: 'fuer-dich-leer' }, 'Alles erledigt ✓ – gerade steht nichts für dich an.')] : []));
  }

  let verlaufFilter = 'Alle';
  // Startstand wie in Splitwise pro Person: für jedes Paar, wer wem wie viel schuldet.
  // (iPhone-Zahlentastatur hat kein Minus: Richtung per Knopf, Betrag ohne Vorzeichen.)
  const PAARE = WG.PERSONEN.flatMap((a, i) => WG.PERSONEN.slice(i + 1).map(b => [a, b]));
  function zeichneStartstand() {
    const k = zustand.konto;
    const fehlt = !k.buchungen.some(b => b.art === 'Startstand' && !b.storniert);
    $('startstand-karte').hidden = !fehlt;
    if (!fehlt || $('startstand-felder').childElementCount) return;
    $('startstand-felder').replaceChildren(...PAARE.map(([a, b]) => {
      const zeile = el('div', { class: 'feld startstand-paar', 'data-a': a, 'data-b': b, 'data-schuldner': '' });
      const knopf = (schuldner, glaeubiger) => el('button', { type: 'button', class: 'chip', 'data-s': schuldner, 'aria-pressed': 'false',
        onclick: () => setzeSchuldner(zeile, schuldner) }, schuldner + ' schuldet ' + glaeubiger);
      const feld = el('input', { type: 'text', inputmode: 'decimal', 'aria-label': 'Betrag ' + a + ' und ' + b, placeholder: '0,00',
        oninput: pruefeStartstand });
      zeile.append(el('div', { class: 'paar-titel' }, a + ' und ' + b),
        el('div', { class: 'paar-eingabe' }, el('div', { class: 'chips klein' }, knopf(b, a), knopf(a, b)), feld));
      return zeile;
    }));
    pruefeStartstand();
  }
  function setzeSchuldner(zeile, s) {
    zeile.dataset.schuldner = s;
    for (const k of zeile.querySelectorAll('.chip')) { const an = k.dataset.s === s; k.classList.toggle('an', an); k.setAttribute('aria-pressed', String(an)); }
    pruefeStartstand();
  }
  // Liste der Einzel-Schulden: { schuldner, glaeubiger, cent }
  function startstandPaare() {
    const liste = [], fehler = [];
    for (const z of $('startstand-felder').querySelectorAll('.startstand-paar')) {
      const c = Math.abs(WG.zuCent(z.querySelector('input').value.replace(/^[-−+]/, '')) || 0);
      if (!c) continue;
      const s = z.dataset.schuldner;
      if (!s) { fehler.push(z.dataset.a + ' und ' + z.dataset.b + ': bitte antippen, wer schuldet'); continue; }
      liste.push({ schuldner: s, glaeubiger: s === z.dataset.a ? z.dataset.b : z.dataset.a, cent: c });
    }
    return { liste, fehler };
  }
  function pruefeStartstand() {
    const { liste, fehler } = startstandPaare();
    const gesamt = {}; WG.PERSONEN.forEach(p => { gesamt[p] = 0; });
    liste.forEach(x => { gesamt[x.glaeubiger] += x.cent; gesamt[x.schuldner] -= x.cent; });
    $('startstand-summe').replaceChildren(
      el('strong', {}, 'Insgesamt – bitte mit Splitwise vergleichen:'),
      ...WG.PERSONEN.map(p => el('div', {}, p + ': ' + (gesamt[p] > 0 ? 'bekommt ' + WG.euro(gesamt[p]) + ' zurück' : gesamt[p] < 0 ? 'schuldet ' + WG.euro(-gesamt[p]) : 'ausgeglichen'))),
      ...fehler.map(f => el('div', { class: 'minus' }, '⚠︎ ' + f)));
    $('startstand-speichern').disabled = !liste.length || fehler.length > 0;
  }
  $('startstand-speichern').addEventListener('click', async () => {
    const { liste } = startstandPaare();
    $('startstand-speichern').disabled = true;
    status('startstand-status', 'Speichere …');
    let fertig = 0;
    try {
      for (const x of liste) {
        const salden = {}; WG.PERSONEN.forEach(p => { salden[p] = p === x.glaeubiger ? x.cent : p === x.schuldner ? -x.cent : 0; });
        await sende({ action: 'buchung', buchung: { datum: heute(), art: 'Startstand', beschreibung: 'Startstand Splitwise: ' + x.schuldner + ' schuldet ' + x.glaeubiger,
          bezahltVon: x.glaeubiger, betrag: x.cent / 100, salden: centObjZuEuro(salden), eingetragenVon: zustand.einstellungen.ich } });
        fertig++;
      }
      status('startstand-status', 'Startstand eingetragen.', 'gut');
      $('startstand-felder').replaceChildren();
      ladeKonto();
    } catch (e) {
      $('startstand-speichern').disabled = false;
      status('startstand-status', 'Nicht vollständig gespeichert (' + fertig + ' von ' + liste.length + '): ' + e.message + (fertig ? ' – bitte die gespeicherten im Verlauf stornieren und neu eintragen.' : ''), 'fehler');
      if (fertig) ladeKonto();
    }
  });

  function zeichneKonto() {
    const k = zustand.konto;
    if (!k) return;
    zeichneStartstand();
    zeichneProPerson();
    // Beide Möglichkeiten nebeneinander: pro Person und vereinfacht
    const varianten = [
      { titel: 'Pro Person', unter: 'Jede Person zahlt direkt an die, der sie etwas schuldet.', zahlungen: WG.paarZahlungen(k.paare) },
      { titel: 'Vereinfacht', unter: 'Möglichst wenige Zahlungen.', zahlungen: WG.ausgleichVorschlag(k.salden) }
    ];
    const gleich = JSON.stringify(varianten[0].zahlungen.map(z => [z.von, z.an, z.cent]).sort()) === JSON.stringify(varianten[1].zahlungen.map(z => [z.von, z.an, z.cent]).sort());
    $('vorschlag').replaceChildren(...(!varianten[0].zahlungen.length && !varianten[1].zahlungen.length
      ? [el('p', { class: 'hinweis' }, 'Alles ausgeglichen ✓')]
      : [el('div', { class: 'varianten' }, ...varianten.map(v => el('div', { class: 'variante' },
          el('div', { class: 'variante-kopf' }, el('strong', {}, v.titel)),
          el('p', { class: 'klein-hinweis' }, v.unter),
          el('ul', { class: 'zeilen-liste' }, ...(v.zahlungen.length ? v.zahlungen.map(z => el('li', {}, el('span', {}, z.von + ' → ' + z.an), el('strong', {}, WG.euro(z.cent))))
            : [el('li', { class: 'leer' }, 'Nichts offen')])),
          el('p', { class: 'klein-hinweis' }, v.zahlungen.length + (v.zahlungen.length === 1 ? ' Zahlung' : ' Zahlungen'))))),
        ...(gleich ? [el('p', { class: 'klein-hinweis' }, 'Gerade ergeben beide Möglichkeiten dieselben Zahlungen.')] : [])]));
    chips($('verlauf-filter'), ['Alle', ...WG.PERSONEN], [verlaufFilter], false, (n) => { verlaufFilter = n[0]; zeichneKonto(); });
    const symbol = { Bon: 'bon', Ausgabe: 'plus', Ausgleich: 'geld', Startstand: 'flagge' };
    const liste = k.buchungen.filter(b => b.art !== 'Einstellung' && (verlaufFilter === 'Alle' || euroZuCent(b.salden[verlaufFilter]) !== 0));
    $('buchungen').replaceChildren(...(liste.length ? liste.map(b => {
      const wer = verlaufFilter === 'Alle' ? zustand.einstellungen.ich : verlaufFilter;
      const wirkung = euroZuCent(b.salden[wer]);
      const unter = [b.datum, b.bezahltVon && b.art !== 'Startstand' ? 'bezahlt von ' + b.bezahltVon : '', b.betrag ? WG.euro(euroZuCent(b.betrag)) : '', 'eingetragen von ' + b.eingetragenVon].filter(Boolean).join(' · ');
      const kinder = [
        el('div', {}, el('div', { class: 'titel' }, symbol[b.art] ? icon(symbol[b.art]) : '', b.beschreibung || b.art),
          el('div', { class: 'klein' }, unter),
          b.storniert ? el('div', { class: 'klein' }, b.storniert) : null),
        el('div', { class: 'wert' }, el('div', { class: wirkung > 0 ? 'plus' : wirkung < 0 ? 'minus' : '' },
          (wirkung > 0 ? '+' : '') + WG.euro(wirkung)), el('div', { class: 'klein' }, 'für ' + wer),
          b.storniert ? null : el('button', { type: 'button', class: 'text-knopf', onclick: () => storniere(b) }, 'Stornieren'))
      ];
      return el('li', { class: 'buchung' + (b.storniert ? ' storniert' : '') }, ...kinder);
    }) : [el('li', {}, 'Noch keine Einträge.')]));
  }
  async function storniere(b) {
    if (!confirm('„' + (b.beschreibung || b.art) + '“ vom ' + b.datum + ' stornieren? Die Beträge werden dann aus dem Kontostand herausgerechnet.')) return;
    try { await sende({ action: 'storno', id: b.id, von: zustand.einstellungen.ich }); await ladeKonto(); }
    catch (e) { alert('Nicht storniert: ' + e.message); }
  }
  $('kontostand-karte').addEventListener('click', zeigeFinanzen);
  $('neuer-bon-2').addEventListener('click', () => neuerBon());
  $('verlauf-oeffnen').addEventListener('click', () => { zeige('verlauf'); zeichneKonto(); });
  $('bons-oeffnen').addEventListener('click', () => { zeige('bons'); zeichneEntwuerfe(); ladeBons(); });
  $('monate-oeffnen').addEventListener('click', () => { zeige('monate'); zeichneMonate(); });
  function zeichneMonate() {
    const k = zustand.konto;
    if (!k) return;
    const liste = WG.monatsUebersicht(k.buchungen.map(b => {
      const c = {}; WG.PERSONEN.forEach(p => { c[p] = euroZuCent(b.salden[p]); });
      return { ...b, betrag: euroZuCent(b.betrag), salden: c };
    }));
    const ich = zustand.einstellungen.ich;
    $('monate').replaceChildren(...(liste.length ? liste.map(m => {
      const name = new Date(Number(m.monat.slice(0, 4)), Number(m.monat.slice(4, 6)) - 1, 1).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
      return el('div', { class: 'karte monat-karte' },
        el('div', { class: 'karten-kopf' }, el('h2', {}, name), el('span', { class: 'klein' }, m.anzahl + (m.anzahl === 1 ? ' Eintrag' : ' Einträge'))),
        el('p', { class: 'monat-summe' }, WG.euro(m.summe) + ' gemeinsam'),
        el('div', { class: 'monat-tabelle' },
          el('span', { class: 'kopf' }, ''), el('span', { class: 'kopf' }, 'bezahlt'), el('span', { class: 'kopf' }, 'Anteil'),
          ...WG.PERSONEN.flatMap(p => [el('span', { class: p === ich ? 'ich' : '' }, p), el('span', {}, WG.euro(m.bezahlt[p] || 0)), el('span', {}, WG.euro(m.anteil[p] || 0))])));
    }) : [el('p', { class: 'hinweis' }, 'Noch keine Bons oder Ausgaben eingetragen.')]));
  }
  $('neues-alle').addEventListener('click', () => oeffneProtokoll());

  // ---------- Pro Person oder Vereinfacht (4.8: Wahl beim Ausgleichen statt Schalter für alle) ----------
  function zeichneModus() {
    for (const k of document.querySelectorAll('#ausgleich-modus button')) k.classList.toggle('an', k.dataset.modus === ausgleichModus);
    $('modus-hinweis').textContent = ausgleichModus === 'einfach'
      ? 'Möglichst wenige Zahlungen. Dabei zahlst du eventuell an jemanden, dem du direkt nichts schuldest.'
      : 'Jede Person zahlt direkt an die, der sie etwas schuldet.';
  }
  for (const k of document.querySelectorAll('#ausgleich-modus button')) k.addEventListener('click', () => {
    ausgleichModus = k.dataset.modus; zeichneAusgleich();
  });

  // ---------- Protokoll: jede Änderung am Kontostand ----------
  function werHatsGemacht(e) {
    if (e.art === 'storno') { const m = String(e.b.storniert).match(/von (\S+)/); return m ? m[1] : ''; }
    return e.b.eingetragenVon || '';
  }
  function neueEreignisse() {
    const k = zustand.konto;
    if (!k || !k.protokoll) return [];
    const gesehen = new Set(lade(PROTOKOLL_GESEHEN) || []);
    return k.protokoll.filter(e => !gesehen.has(e.id) && werHatsGemacht(e) !== zustand.einstellungen.ich && e.b.art !== 'Einstellung');
  }
  function standText(c) { return c > 0 ? 'bekommt ' + WG.euro(c) : c < 0 ? 'schuldet ' + WG.euro(-c) : 'ausgeglichen'; }
  function zeichneProtokoll() {
    const k = zustand.konto;
    if (!k || !k.protokoll) return;
    const neu = new Set(neueEreignisse().map(e => e.id));
    const symbol = { Bon: 'bon', Ausgabe: 'plus', Ausgleich: 'geld', Startstand: 'flagge', Einstellung: 'zahnrad' };
    $('protokoll-liste').replaceChildren(...(k.protokoll.length ? k.protokoll.map(e => {
      const b = e.b;
      const einstellung = b.art === 'Einstellung';
      let titel = [symbol[b.art] ? icon(symbol[b.art]) : '', b.beschreibung || b.art];
      if (einstellung) titel = [icon('zahnrad'), b.beschreibung.replace(': an', ' eingeschaltet').replace(': aus', ' ausgeschaltet')];
      if (e.art === 'storno') titel = '↩︎ Storniert: ' + (b.beschreibung || b.art);
      const wann = e.art === 'storno' ? b.storniert : [b.erstellt || b.datum, 'eingetragen von ' + (b.eingetragenVon || '?')].join(' · ');
      const zeilen = WG.PERSONEN.filter(p => e.aenderung[p]).map(p => el('li', {},
        el('span', { class: 'person' }, p),
        el('span', {}, standText(e.vorher[p]) + ' → ', el('strong', {}, standText(e.nachher[p]))),
        el('span', { class: e.aenderung[p] > 0 ? 'plus' : 'minus' }, ' (' + (e.aenderung[p] > 0 ? '+' : '') + WG.euro(e.aenderung[p]) + ')')));
      return el('li', { class: 'protokoll-eintrag' + (neu.has(e.id) ? ' neu' : '') },
        el('div', { class: 'titel' }, neu.has(e.id) ? el('span', { class: 'neu-marke' }, 'Neu') : null, titel),
        el('div', { class: 'klein' }, wann),
        zeilen.length ? el('ul', { class: 'protokoll-zeilen' }, ...zeilen) : null);
    }) : [el('li', {}, 'Noch keine Änderungen.')]));
  }
  function oeffneProtokoll() {
    zeige('protokoll');
    zeichneProtokoll();
    if (zustand.konto && zustand.konto.protokoll) sichere(PROTOKOLL_GESEHEN, zustand.konto.protokoll.map(e => e.id));
    zeichneKontostand();
  }
  $('protokoll-oeffnen').addEventListener('click', oeffneProtokoll);


  // Ausgleich
  const ausgleich = { von: [], an: [] };
  function paypalLink(paypal, cent) {
    const t = String(paypal || '').trim();
    if (!t || t.includes('@') && !t.startsWith('@')) return null;     // E-Mail: kein Direktlink möglich
    const name = t.replace(/^https?:\/\//, '').replace(/^(www\.)?paypal\.me\//i, '').replace(/^@/, '').split(/[/?#]/)[0];
    if (!/^[A-Za-z0-9._-]{2,}$/.test(name)) return null;
    return 'https://paypal.me/' + encodeURIComponent(name) + (cent > 0 ? '/' + (cent / 100).toFixed(2) + 'EUR' : '');
  }
  function kopierKnopf(text, label) {
    return el('button', { type: 'button', class: 'zweit', onclick: async (ev) => {
      try { await navigator.clipboard.writeText(text); ev.target.textContent = 'Kopiert ✓'; } catch (e) { prompt('Zum Kopieren:', text); }
    } }, label);
  }
  function zeichneAusgleich() {
    const k = zustand.konto;
    zeichneModus();
    chips($('ausgleich-von'), WG.PERSONEN, ausgleich.von, false, (n) => { ausgleich.von = n; if (ausgleich.an[0] === n[0]) ausgleich.an = []; zeichneAusgleich(); });
    chips($('ausgleich-an'), WG.PERSONEN.filter(p => p !== ausgleich.von[0]), ausgleich.an, false, (n) => { ausgleich.an = n; zeichneAusgleich(); });
    // Vorschläge: möglichst wenige Zahlungen, eigene zuerst
    const ich = zustand.einstellungen.ich;
    const vs = k ? vorschlaege().sort((a, b) => ((b.von === ich || b.an === ich) - (a.von === ich || a.an === ich))) : [];
    $('ausgleich-vorschlaege').replaceChildren(...(vs.length ? [el('div', { class: 'vorschlaege' },
      el('p', { class: 'klein-titel' }, 'Vorschläge – antippen zum Übernehmen:'),
      ...vs.map(z => el('button', { type: 'button', class: 'vorschlag-knopf' + (z.von === ich || z.an === ich ? ' meins' : ''),
        onclick: () => { ausgleich.von = [z.von]; ausgleich.an = [z.an]; $('ausgleich-betrag').value = (z.cent / 100).toFixed(2).replace('.', ','); zeichneAusgleich(); } },
        el('span', {}, z.von + ' → ' + z.an), el('strong', {}, WG.euro(z.cent)))))] : []));
    // Hinweis für ein einzelnes Paar
    const von = ausgleich.von[0], an = ausgleich.an[0];
    const hinweis = [];
    if (k && von && an) {
      // 4.7.1: Hinweis folgt der gültigen Möglichkeit (Pro Person / Vereinfacht) – dieselben Beträge wie bei den Vorschlägen
      const passend = vs.find(z => z.von === von && z.an === an);
      const umgekehrt = vs.find(z => z.von === an && z.an === von);
      if (passend) {
        hinweis.push(el('div', { class: 'betrag-tipp' }, el('span', {}, von + ' zahlt ' + an + ' laut Kontostand ' + WG.euro(passend.cent) + '.'),
          el('button', { type: 'button', class: 'text-knopf', onclick: () => { $('ausgleich-betrag').value = (passend.cent / 100).toFixed(2).replace('.', ','); zeichneAusgleich(); } },
            WG.euro(passend.cent) + ' übernehmen')));
      } else if (umgekehrt) {
        hinweis.push(el('p', { class: 'betrag-tipp' }, 'Andersherum: ' + an + ' zahlt ' + von + ' laut Kontostand ' + WG.euro(umgekehrt.cent) + '. Betrag trotzdem frei eintragbar.'));
      } else {
        hinweis.push(el('p', { class: 'betrag-tipp' }, von + ' schuldet ' + an + ' laut Kontostand nichts – Betrag trotzdem frei eintragbar.'));
      }
    }
    $('ausgleich-hinweis').replaceChildren(...hinweis);
    // Auszahlungsweg der Empfängerin / des Empfängers
    const box = [];
    if (an) {
      const p = eigenesProfil(an);
      const cent = WG.zuCent($('ausgleich-betrag').value);
      const zeilen = [el('div', {}, el('strong', {}, an), ' möchte am liebsten: ', el('strong', {}, p.weg || '– noch nicht hinterlegt –'))];
      const knoepfe = [];
      const link = paypalLink(p.paypal, cent > 0 ? cent : 0);
      if (p.paypal) zeilen.push(el('div', { class: 'klein' }, 'PayPal: ' + p.paypal));
      if (link) knoepfe.push(el('a', { class: 'haupt', href: link, target: '_blank', rel: 'noopener' }, 'Mit PayPal zahlen'));
      else if (p.paypal) knoepfe.push(kopierKnopf(p.paypal, 'PayPal kopieren'));
      if (p.iban) { zeilen.push(el('div', { class: 'klein' }, 'IBAN: ' + p.iban)); knoepfe.push(kopierKnopf(p.iban.replace(/\s+/g, ''), 'IBAN kopieren')); }
      if (knoepfe.length) zeilen.push(el('div', { class: 'reihe' }, ...knoepfe));
      box.push(el('div', { class: 'empfaenger' }, ...zeilen));
    }
    $('ausgleich-empfaenger').replaceChildren(...box);
  }
  $('ausgleich-betrag').addEventListener('change', () => zeichneAusgleich());
  function oeffneAusgleich(vorschlag) {
    ausgleich.von = vorschlag ? [vorschlag.von] : [zustand.einstellungen.ich];
    ausgleich.an = vorschlag ? [vorschlag.an] : [];
    $('ausgleich-betrag').value = vorschlag ? (vorschlag.cent / 100).toFixed(2).replace('.', ',') : '';
    $('ausgleich-notiz').value = '';
    status('ausgleich-status', '');
    $('ausgleich-speichern').disabled = false;
    ausgleichModus = 'pro';   // Standard: Pro Person
    zeichneAusgleich();
    zeige('ausgleich');
  }
  $('ausgleich-oeffnen').addEventListener('click', () => oeffneAusgleich(null));
  $('ausgleich-speichern').addEventListener('click', async () => {
    const cent = WG.zuCent($('ausgleich-betrag').value);
    if (!ausgleich.von.length || !ausgleich.an.length) return status('ausgleich-status', 'Bitte auswählen, wer an wen gezahlt hat.', 'fehler');
    if (!(cent > 0)) return status('ausgleich-status', 'Bitte einen Betrag eintragen.', 'fehler');
    const notiz = $('ausgleich-notiz').value.trim();
    $('ausgleich-speichern').disabled = true;
    status('ausgleich-status', 'Speichere …');
    try {
      await sende({ action: 'buchung', buchung: { datum: heute(), art: 'Ausgleich',
        beschreibung: ausgleich.von[0] + ' → ' + ausgleich.an[0] + (notiz ? ' (' + notiz + ')' : ''), bezahltVon: ausgleich.von[0],
        betrag: centZuEuro(cent), salden: centObjZuEuro(WG.ausgleichSalden(cent, ausgleich.von[0], ausgleich.an[0])),
        eingetragenVon: zustand.einstellungen.ich } });
      status('ausgleich-status', 'Eingetragen: ' + ausgleich.von[0] + ' hat ' + ausgleich.an[0] + ' ' + WG.euro(cent) + ' gezahlt.', 'gut');
      ladeKonto();
    } catch (e) {
      $('ausgleich-speichern').disabled = false;
      status('ausgleich-status', 'Nicht gespeichert: ' + e.message, 'fehler');
    }
  });

  // Ausgabe ohne Bon
  const ausgabe = { zahler: [], geteilt: [] };
  function zeichneAusgabe() {
    chips($('ausgabe-zahler'), WG.PERSONEN, ausgabe.zahler, false, (n) => { ausgabe.zahler = n; zeichneAusgabe(); });
    chips($('ausgabe-geteilt'), WG.PERSONEN, ausgabe.geteilt, true, (n) => { ausgabe.geteilt = WG.PERSONEN.filter(p => n.includes(p)); zeichneAusgabe(); });
    const cent = WG.zuCent($('ausgabe-betrag').value);
    $('ausgabe-vorschau').textContent = cent > 0 && ausgabe.geteilt.length
      ? 'Je Person: ' + WG.verteile(cent, ausgabe.geteilt.length).map(WG.euro).join(' / ') : '';
  }
  $('ausgabe-betrag').addEventListener('input', zeichneAusgabe);
  $('ausgabe-oeffnen').addEventListener('click', () => {
    ausgabe.zahler = [zustand.einstellungen.ich]; ausgabe.geteilt = anwesendHeute();
    $('ausgabe-text').value = ''; $('ausgabe-betrag').value = ''; $('ausgabe-datum').value = heute();
    status('ausgabe-status', ''); $('ausgabe-speichern').disabled = false;
    zeichneAusgabe(); zeige('ausgabe');
  });
  $('ausgabe-speichern').addEventListener('click', async () => {
    const cent = WG.zuCent($('ausgabe-betrag').value);
    const text = $('ausgabe-text').value.trim();
    if (!text) return status('ausgabe-status', 'Bitte eintragen, wofür.', 'fehler');
    if (!(cent > 0)) return status('ausgabe-status', 'Bitte einen Betrag eintragen.', 'fehler');
    if (!ausgabe.zahler.length || !ausgabe.geteilt.length) return status('ausgabe-status', 'Bitte auswählen, wer bezahlt hat und mit wem geteilt wird.', 'fehler');
    $('ausgabe-speichern').disabled = true;
    status('ausgabe-status', 'Speichere …');
    try {
      await sende({ action: 'buchung', buchung: { datum: $('ausgabe-datum').value.trim() || heute(), art: 'Ausgabe', beschreibung: text,
        bezahltVon: ausgabe.zahler[0], betrag: centZuEuro(cent), salden: centObjZuEuro(WG.ausgabeSalden(cent, ausgabe.zahler[0], ausgabe.geteilt)),
        eingetragenVon: zustand.einstellungen.ich } });
      status('ausgabe-status', 'Eingetragen: ' + text + ', ' + WG.euro(cent) + '.', 'gut');
      ladeKonto();
    } catch (e) {
      $('ausgabe-speichern').disabled = false;
      status('ausgabe-status', 'Nicht gespeichert: ' + e.message, 'fehler');
    }
  });

  // ---------- Logbuch ----------
  const LOGBUCH = window.WG_LOGBUCH || [];
  const VERSION = LOGBUCH.length ? LOGBUCH[0].version : '';
  const GESEHEN = 'wgtool-gesehene-version';
  $('app-version').textContent = VERSION ? '· Version ' + VERSION : '';
  function zeigeNeuHinweis() {
    const h = $('neu-hinweis');
    const gesehen = lade(GESEHEN) || (LOGBUCH[1] && LOGBUCH[1].version) || VERSION; // ohne Eintrag: nur das letzte Update zeigen
    const neu = LOGBUCH.filter(l => vergleicheVersion(l.version, gesehen) > 0);
    h.hidden = !neu.length;
    if (neu.length) $('neu-hinweis-text').textContent = 'Neu in Version ' + VERSION + ': ' + neu[0].punkte[0].replace(/^Neu:\s*/, '') + ' Mehr anzeigen ›';
    zeichneFuerDich();
  }
  function vergleicheVersion(a, b) {
    const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
    for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; }
    return 0;
  }
  function zeigeLogbuch() {
    sichere(GESEHEN, VERSION);
    $('logbuch').replaceChildren(...LOGBUCH.map(l => el('div', { class: 'log-eintrag' },
      el('h3', {}, 'Version ' + l.version + ' ', el('span', {}, '· ' + l.datum)),
      el('ul', {}, ...l.punkte.map(p => el('li', {}, p))))));
    zeige('logbuch');
  }
  $('logbuch-oeffnen').addEventListener('click', zeigeLogbuch);
  $('neu-hinweis-text').addEventListener('click', zeigeLogbuch);
  $('neu-hinweis-zu').addEventListener('click', () => { sichere(GESEHEN, VERSION); zeigeNeuHinweis(); });   // 4.7.3: kleines × schließt den Hinweis

  // ---------- Feedback ----------
  let feedbackArt = ['Idee'];
  function zeichneFeedbackArt() {
    chips($('feedback-art'), ['Idee', 'Problem', 'Sonstiges'], feedbackArt, false, (n) => { feedbackArt = n; zeichneFeedbackArt(); });
  }
  function oeffneFeedback(vorgabe, von) {
    ELTERN.feedback = von || 'einrichtung';
    zeichneFeedbackArt();
    $('feedback-text').value = vorgabe || lade('wgtool-feedback-entwurf') || '';
    status('feedback-status', '');
    $('feedback-senden').disabled = false;
    zeige('feedback');
  }
  $('feedback-oeffnen').addEventListener('click', () => oeffneFeedback());
  $('hilfe-fragen').addEventListener('click', () => {
    const q = $('hilfe-suche').value.trim();
    oeffneFeedback(q ? 'Ich habe in der Hilfe gesucht: „' + q + '“ – ' : 'Ich finde in der Hilfe nicht: ', 'hilfe');
    setTimeout(() => { const t = $('feedback-text'); t.focus(); t.setSelectionRange(t.value.length, t.value.length); }, 50);
  });
  $('feedback-text').addEventListener('input', (e) => { sichere('wgtool-feedback-entwurf', e.target.value); $('feedback-senden').disabled = false; });
  $('feedback-senden').addEventListener('click', async () => {
    const text = $('feedback-text').value.trim();
    if (!text) return $('feedback-text').focus();
    $('feedback-senden').disabled = true;
    status('feedback-status', 'Sende …');
    try {
      await sende({ action: 'feedback', feedback: { von: zustand.einstellungen.ich, art: feedbackArt[0], text, version: VERSION,
        geraet: navigator.userAgent.includes('iPhone') ? 'iPhone' : navigator.userAgent.includes('Android') ? 'Android' : 'Computer' } });
      $('feedback-text').value = '';
      sichere('wgtool-feedback-entwurf', '');
      status('feedback-status', 'Danke! Deine Nachricht ist im Sheet unter „Feedback“ gespeichert.', 'gut');
    } catch (e) {
      $('feedback-senden').disabled = false;
      status('feedback-status', 'Nicht gesendet: ' + e.message + ' – dein Text bleibt erhalten.', 'fehler');
    }
  });

  // ---------- Einkauf ----------
  // Gemeinsame Liste + private Liste pro Person. Änderungen erscheinen sofort, gespeichert wird im Hintergrund.
  const EINKAUF_CACHE = 'wgtool-einkauf';
  zustand.einkauf = lade(EINKAUF_CACHE) || [];
  let einkaufListe = 'gemeinsam';      // 'gemeinsam' | 'privat' | 'L:<ID>' (Special-Liste, seit 4.9)
  let erledigtOffen = false;
  // Special-Einkaufslisten (4.9): z. B. IKEA oder Baumarkt, geteilt oder privat; nach dem Einkauf wird die Liste gelöscht
  const LISTEN_CACHE = 'wgtool-listen';
  zustand.listen = lade(LISTEN_CACHE) || [];
  let listenOk = true;                 // false = Sheet hat noch das alte Apps Script
  function listeVon(liste) { return /^L:/.test(String(liste || '')) ? zustand.listen.find(l => 'L:' + l.id === liste) || null : null; }
  function listenName() { return einkaufListe === 'gemeinsam' ? 'gemeinsam' : einkaufListe === 'privat' ? zustand.einstellungen.ich : einkaufListe; }
  function setzeEinkauf(liste, listen) {
    zustand.einkauf = liste || [];
    sichere(EINKAUF_CACHE, zustand.einkauf);
    if (listen !== undefined) { listenOk = Array.isArray(listen); zustand.listen = listen || []; sichere(LISTEN_CACHE, zustand.listen); }
    if (/^L:neu/.test(einkaufListe) && echteId[einkaufListe.slice(2)]) einkaufListe = 'L:' + echteId[einkaufListe.slice(2)];
    if (/^L:/.test(einkaufListe) && !listeVon(einkaufListe)) einkaufListe = 'gemeinsam';
    zeichneEinkauf();
  }
  async function ladeEinkauf() {
    try {
      const j = await hole('einkauf&ich=' + encodeURIComponent(zustand.einstellungen.ich || ''));
      if (!j.einkauf) throw new Error('Einkaufsliste braucht das neue Apps Script');
      setzeEinkauf(j.einkauf, j.listen || null);
      status('einkauf-status', '');
    } catch (e) {
      status('einkauf-status', 'Liste nicht erreichbar: ' + e.message, 'fehler');
    }
  }
  // Änderungen nacheinander senden: ein frisch eingetragener Eintrag hat erst nach der Antwort seine echte ID
  // (vorher „neu…“). Notiz/Haken direkt danach warten darauf und nehmen dann die echte ID.
  let einkaufKette = Promise.resolve();
  const echteId = {};
  function einkaufAendern(daten, vorher) {
    const sicherung = zustand.einkauf.map(x => ({ ...x })), listenSicherung = zustand.listen.map(l => ({ ...l }));
    vorher();
    zeichneEinkauf();
    const lauf = einkaufKette.then(async () => {
      try {
        const d = { ...daten };
        if (d.id && echteId[d.id]) d.id = echteId[d.id];
        if (/^L:neu/.test(d.liste || '') && echteId[d.liste.slice(2)]) d.liste = 'L:' + echteId[d.liste.slice(2)];
        if ((d.id && /^neu/.test(d.id)) || /^L:neu/.test(d.liste || '')) throw new Error('Eintrag wird noch gespeichert – bitte gleich nochmal');
        const j = await sende({ action: 'einkauf', von: zustand.einstellungen.ich, ...d });
        if (daten.tempId && j.id) echteId[daten.tempId] = j.id;
        if (j.einkauf) setzeEinkauf(j.einkauf, j.listen || null);
        return j;
      } catch (e) {
        setzeEinkauf(sicherung, listenSicherung);
        status('einkauf-status', 'Nicht gespeichert: ' + altesScript(e.message), 'fehler');
        ladeEinkauf().catch(() => {});
        return null;
      }
    });
    einkaufKette = lauf;
    return lauf;
  }
  function neuerEinkauf(name, liste) {
    name = String(name || '').trim();
    if (!name) return;
    const listeName = liste || listenName();
    const k = WG.normalisiere(name);
    if (zustand.einkauf.some(x => x.liste === listeName && x.status === 'fehlt' && WG.normalisiere(x.name) === k)) {
      status('einkauf-status', '„' + name + '“ steht schon auf der Liste.');
      return;
    }
    status('einkauf-status', '');
    const tempId = 'neu' + Date.now();
    einkaufAendern({ op: 'neu', tempId, name, liste: listeName === 'gemeinsam' || /^L:/.test(listeName) ? listeName : 'privat' }, () => {
      zustand.einkauf.push({ id: tempId, name, liste: listeName, status: 'fehlt', von: zustand.einstellungen.ich, erstellt: '' });
    });
  }
  // Kommentar, z. B. „bitte Gouda“ – optional, für alle sichtbar
  function kommentiere(x) {
    const text = prompt('Kommentar zu „' + x.name + '“ (z. B. welche Sorte) – leer lassen zum Entfernen:', x.kommentar || '');
    if (text === null) return;
    einkaufAendern({ op: 'kommentar', id: x.id, kommentar: text.trim() }, () => { x.kommentar = text.trim(); });
  }
  function bringeMit(x, ja) {
    einkaufAendern({ op: 'bringt', id: x.id, person: ja }, () => { x.bringt = ja ? zustand.einstellungen.ich : ''; });
  }
  function setzeStatus(x, erledigt) {
    einkaufAendern({ op: 'status', id: x.id, status: erledigt ? 'erledigt' : 'fehlt' }, () => {
      x.status = erledigt ? 'erledigt' : 'fehlt';
      x.erledigtVon = erledigt ? zustand.einstellungen.ich : ''; x.bonId = '';
    });
  }
  function loescheEinkauf(x) {
    einkaufAendern({ op: 'loeschen', id: x.id }, () => { zustand.einkauf = zustand.einkauf.filter(y => y !== x); }).then(j => {
      if (!j) return;
      $('einkauf-status').replaceChildren('„' + x.name + '“ gelöscht. ',
        el('button', { type: 'button', class: 'text-knopf', onclick: () => {
          status('einkauf-status', '');
          einkaufAendern({ op: 'status', id: x.id, status: 'fehlt' }, () => { zustand.einkauf.push({ ...x, status: 'fehlt' }); });
        } }, 'Rückgängig'));
      $('einkauf-status').className = 'status';
    });
  }
  function einkaufZeile(x) {
    const erledigt = x.status === 'erledigt';
    const unter = erledigt ? (x.bonId ? 'abgehakt durch Bon' + (x.erledigtVon ? ' von ' + x.erledigtVon : '') : 'abgehakt von ' + (x.erledigtVon || '?'))
      : 'eingetragen von ' + (x.von || '?');
    // „Ich bring's mit“ (4.5): nur auf der gemeinsamen Liste, solange etwas fehlt
    const ich = zustand.einstellungen.ich;
    const geteilt = x.liste === 'gemeinsam' || (listeVon(x.liste) && listeVon(x.liste).art === 'geteilt');
    const bringt = !erledigt && geteilt ? (x.bringt
      ? el('button', { type: 'button', class: 'bringt-knopf an' + (x.bringt === ich ? ' meins' : ''), 'aria-pressed': 'true',
          onclick: () => { if (x.bringt === ich) bringeMit(x, false); } }, x.bringt === ich ? [icon('wagen'), 'Du bringst es mit', el('span', { class: 'bringt-weg', 'aria-label': 'zurücknehmen' }, ' ✕')] : [icon('wagen'), x.bringt + ' bringt es mit'])
      : el('button', { type: 'button', class: 'bringt-knopf', 'aria-pressed': 'false', onclick: () => bringeMit(x, true) }, "Ich bring's mit")) : null;
    return el('li', { class: (erledigt ? 'erledigt' : '') + (x.bringt && !erledigt ? ' wird-gebracht' : '') },
      el('label', {},
        el('input', { type: 'checkbox', checked: erledigt, onchange: (ev) => setzeStatus(x, ev.target.checked) }),
        el('span', { class: 'einkauf-text' }, el('span', { class: 'name' }, x.name),
          x.kommentar ? el('span', { class: 'kommentar' }, x.kommentar) : null,
          el('span', { class: 'klein' }, unter), bringt)),
      erledigt ? null : el('button', { type: 'button', class: 'notiz-knopf', 'aria-label': 'Kommentar zu „' + x.name + '“', onclick: () => kommentiere(x) },
        x.kommentar ? '✎' : '+ Notiz'),
      el('button', { type: 'button', class: 'weg-knopf', 'aria-label': '„' + x.name + '“ löschen', onclick: () => loescheEinkauf(x) }, '×'));
  }
  // ---------- Produktliste bearbeiten (4.3) ----------
  let produktInArbeit = null;   // null = neues Produkt, sonst das Produkt-Objekt
  function zeichneProdukte() {
    const q = $('produkt-suche').value;
    const liste = q.trim() ? [{ gruppe: 'Treffer', produkte: WG.sucheProdukte(zustand.produkte, q) }] : WG.produktGruppen(zustand.produkte);
    const zeile = (p) => el('li', {}, el('button', { type: 'button', class: 'produkt-zeile', onclick: () => oeffneProdukt(p) },
      el('span', { class: 'name' }, p.produkt),
      el('span', { class: 'marke ' + WG.regel(p.entscheidung) }, WG.regel(p.entscheidung) === 'teilen' ? 'Teilen' : WG.regel(p.entscheidung) === 'privat' ? 'Privat' : 'Fragen')));
    $('produkte-liste').replaceChildren(...liste.filter(g => g.produkte.length).map(g => el('div', { class: 'karte liste-karte' },
      el('div', { class: 'karten-kopf' }, el('h2', {}, g.gruppe), el('span', { class: 'klein' }, String(g.produkte.length))),
      el('ul', { class: 'zeilen-liste produkt-liste' }, ...g.produkte.map(zeile)))),
      ...(q.trim() && !liste[0].produkte.length ? [el('p', { class: 'hinweis' }, 'Nichts gefunden – mit + legst du „' + q.trim() + '“ neu an.')] : []));
  }
  function oeffneProdukte() {
    zeige('produkte');
    zeichneProdukte();
    ladeProdukte().then(() => { if (aktuelleAnsicht === 'produkte') zeichneProdukte(); }).catch(() => {});
  }
  function oeffneProdukt(p) {
    produktInArbeit = p || null;
    zeige('produkt');
    $('seiten-titel').textContent = p ? WG.kurzname(p.produkt) : 'Neues Produkt';
    $('pf-name').value = p ? p.produkt : $('produkt-suche').value.trim();
    $('pf-gruppe').value = p ? (p.gruppe || '') : '';
    $('pf-stichwoerter').value = p ? (p.stichwoerter || '') : '';
    setzeEntscheidung(p ? (WG.regel(p.entscheidung) === 'teilen' ? 'Teilen' : WG.regel(p.entscheidung) === 'privat' ? 'Privat' : 'Kommt drauf an') : 'Teilen');
    $('pf-gruppen').replaceChildren(...[...new Set(zustand.produkte.map(x => x.gruppe).filter(Boolean))].sort().map(g => el('option', { value: g })));
    $('pf-loeschen').hidden = !p;
    status('produkt-status', '');
  }
  function setzeEntscheidung(wert) {
    for (const k of $('pf-entscheidung').querySelectorAll('button')) {
      k.classList.toggle('an', k.dataset.wert === wert); k.setAttribute('aria-pressed', String(k.dataset.wert === wert));
    }
  }
  $('pf-entscheidung').addEventListener('click', (ev) => { const k = ev.target.closest('button'); if (k) setzeEntscheidung(k.dataset.wert); });
  $('produkte-oeffnen').addEventListener('click', oeffneProdukte);
  $('produkt-suche').addEventListener('input', zeichneProdukte);
  $('produkt-neu').addEventListener('click', () => oeffneProdukt(null));
  $('produkt-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const an = $('pf-entscheidung').querySelector('.an');
    const neu = { produkt: $('pf-name').value.trim(), entscheidung: an ? an.dataset.wert : 'Kommt drauf an',
      gruppe: $('pf-gruppe').value.trim(), stichwoerter: $('pf-stichwoerter').value.split(',').map(w => w.trim().toLowerCase()).filter(Boolean).join(', ') };
    if (!neu.produkt) return status('produkt-status', 'Bitte einen Namen eintragen.', 'fehler');
    $('pf-speichern').disabled = true;
    status('produkt-status', 'Speichere …');
    try {
      const j = await sende({ action: 'produkt', op: produktInArbeit ? 'aendern' : 'neu', alt: produktInArbeit && produktInArbeit.produkt, produkt: neu, von: zustand.einstellungen.ich });
      if (!j.produkte) throw new Error('Dafür braucht es das neue Apps Script');
      zustand.produkte = j.produkte; sichere(PRODUKTE_CACHE, j.produkte);
      zeige('produkte'); zeichneProdukte();
      status('produkte-status', '„' + neu.produkt + '“ gespeichert.', 'gut');
    } catch (e) {
      status('produkt-status', 'Nicht gespeichert: ' + e.message, 'fehler');
    } finally { $('pf-speichern').disabled = false; }
  });
  $('pf-loeschen').addEventListener('click', async () => {
    const p = produktInArbeit;
    if (!p || !confirm('„' + p.produkt + '“ aus der Produktliste löschen? Die App fragt dann beim Bon wieder nach.')) return;
    try {
      const j = await sende({ action: 'produkt', op: 'loeschen', alt: p.produkt, von: zustand.einstellungen.ich });
      zustand.produkte = j.produkte || zustand.produkte.filter(x => x !== p); sichere(PRODUKTE_CACHE, zustand.produkte);
      zeige('produkte'); zeichneProdukte();
      status('produkte-status', '„' + p.produkt + '“ gelöscht.', 'gut');
    } catch (e) { status('produkt-status', 'Nicht gelöscht: ' + e.message, 'fehler'); }
  });

  function zeichneEinkauf() {
    const ich = zustand.einstellungen.ich;
    const liste = zustand.einkauf.filter(x => x.liste === listenName());
    const fehlt = liste.filter(x => x.status === 'fehlt');
    const erledigt = liste.filter(x => x.status === 'erledigt');
    // nach Gruppen der Produktliste (Käse, Obst & Gemüse …) – wie man durch den Laden läuft; Überschriften erst ab 2 Gruppen
    const gruppen = WG.einkaufNachGruppen(fehlt, zustand.produkte);
    $('fehlt-liste').replaceChildren(...(fehlt.length ? gruppen.flatMap(g => [
        gruppen.length > 1 ? el('li', { class: 'gruppen-titel', 'aria-hidden': 'true' }, g.gruppe) : null, ...g.eintraege.map(einkaufZeile)]).filter(Boolean)
      : [el('li', { class: 'leer' }, einkaufListe === 'gemeinsam' ? 'Alles da – trag oben ein, wenn etwas fehlt.' : einkaufListe === 'privat' ? 'Deine private Liste ist leer.'
          : 'Noch leer – trag oben ein, was du ' + (listeVon(einkaufListe) ? 'für „' + listeVon(einkaufListe).name + '“' : '') + ' brauchst.')]));
    $('fehlt-anzahl').textContent = fehlt.length ? fehlt.length + (fehlt.length === 1 ? ' Sache' : ' Sachen') : '';
    $('erledigt-liste').replaceChildren(...(erledigt.length ? erledigt.map(einkaufZeile) : [el('li', { class: 'leer' }, 'Noch nichts erledigt.')]));
    $('erledigt-bereich').hidden = !erledigtOffen;
    $('erledigt-pfeil').textContent = erledigtOffen ? 'zuklappen' : 'anzeigen';
    $('erledigt-umschalten').setAttribute('aria-expanded', String(erledigtOffen));
    for (const k of $('einkauf-wahl').querySelectorAll('button')) {
      const an = k.dataset.liste === einkaufListe;
      k.classList.toggle('an', an); k.setAttribute('aria-pressed', String(an));
    }
    $('schnell-bereich').hidden = einkaufListe !== 'gemeinsam';
    $('privat-hinweis').hidden = einkaufListe !== 'privat';
    zeichneListen();
    const vorschlaege = WG.schnellVorschlaege(zustand.produkte, zustand.einkauf.filter(x => x.liste === 'gemeinsam'), 12);
    $('schnell').replaceChildren(...vorschlaege.map(n => el('button', { type: 'button', class: 'chip schnell-chip', onclick: () => neuerEinkauf(n, 'gemeinsam') }, '+ ' + n)));
    // Startseite: gemeinsame Liste kurz
    const gemeinsam = zustand.einkauf.filter(x => x.liste === 'gemeinsam' && x.status === 'fehlt');
    const privat = zustand.einkauf.filter(x => x.liste === ich && x.status === 'fehlt').length;
    $('einkauf-kurz').textContent = gemeinsam.length
      ? gemeinsam.length + ' fehlen: ' + gemeinsam.slice(0, 5).map(x => x.name).join(', ') + (gemeinsam.length > 5 ? ' …' : '')
      : 'Alles da.';
    if (privat) $('einkauf-kurz').textContent += ' · ' + privat + ' auf deiner privaten Liste';
    const spezial = zustand.listen.map(l => ({ l, n: zustand.einkauf.filter(x => x.liste === 'L:' + l.id && x.status === 'fehlt').length })).filter(y => y.n);
    if (spezial.length) $('einkauf-kurz').textContent += ' · ' + spezial.map(y => y.l.name + ': ' + y.n).join(', ');
  }
  // Chips für die Special-Listen + „Neue Liste“; Kopf und „Einkauf erledigt“ für die gewählte Liste
  let listeNeuArt = 'geteilt';
  function zeichneListen() {
    const ich = zustand.einstellungen.ich;
    $('listen-chips').replaceChildren(...zustand.listen.map(l => el('button', { type: 'button', class: 'chip' + (einkaufListe === 'L:' + l.id ? ' an' : ''),
        'aria-pressed': String(einkaufListe === 'L:' + l.id), onclick: () => { einkaufListe = 'L:' + l.id; $('liste-neu-form').hidden = true; status('einkauf-status', ''); zeichneEinkauf(); } },
        l.name + (l.art === 'privat' ? ' · privat' : ''))),
      el('button', { type: 'button', class: 'chip schnell-chip', 'aria-expanded': String(!$('liste-neu-form').hidden), onclick: oeffneListeNeu }, '+ Neue Liste'));
    const l = listeVon(einkaufListe);
    $('liste-kopf').hidden = !l;
    $('liste-fertig').hidden = !l;
    if (l) $('liste-kopf').replaceChildren(el('span', { class: 'klein' }, icon(l.art === 'privat' ? 'schloss' : 'leute'),
      (l.art === 'privat' ? 'Nur für dich' : 'Geteilt – alle sehen sie') + ' · angelegt von ' + (l.von === ich ? 'dir' : l.von) + (WG.tagKey(l.erstellt) ? ' am ' + ttmm(WG.tagKey(l.erstellt)) : '')));
  }
  function oeffneListeNeu() {
    if (!listenOk) { status('einkauf-status', 'Eigene Listen kommen mit dem neuen Apps Script (4.9). Sobald Levi es eingespielt hat, geht es los.'); return; }
    $('liste-neu-form').hidden = !$('liste-neu-form').hidden;
    if (!$('liste-neu-form').hidden) { $('liste-neu-name').value = ''; setzeListeNeuArt('geteilt'); $('liste-neu-name').focus(); }
    zeichneListen();
  }
  function setzeListeNeuArt(art) {
    listeNeuArt = art;
    for (const k of $('liste-neu-art').querySelectorAll('button')) { k.classList.toggle('an', k.dataset.art === art); k.setAttribute('aria-pressed', String(k.dataset.art === art)); }
  }
  $('liste-neu-art').addEventListener('click', (ev) => { const k = ev.target.closest('button'); if (k) setzeListeNeuArt(k.dataset.art); });
  $('liste-neu-vorschlaege').addEventListener('click', (ev) => { const k = ev.target.closest('button'); if (k) { $('liste-neu-name').value = k.dataset.name; $('liste-neu-name').focus(); } });
  $('liste-neu-abbrechen').addEventListener('click', () => { $('liste-neu-form').hidden = true; zeichneListen(); });
  $('liste-neu-form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const name = $('liste-neu-name').value.trim().slice(0, 40);
    if (!name) { $('liste-neu-name').focus(); return; }
    if (zustand.listen.some(l => WG.normalisiere(l.name) === WG.normalisiere(name))) { status('einkauf-status', 'Eine Liste „' + name + '“ gibt es schon.'); return; }
    const tempId = 'neu' + Date.now(), art = listeNeuArt;
    $('liste-neu-form').hidden = true;
    status('einkauf-status', '');
    einkaufAendern({ op: 'liste-neu', tempId, name, art }, () => {
      zustand.listen.push({ id: tempId, name, art, von: zustand.einstellungen.ich, erstellt: jetztText(), status: 'offen' });
      einkaufListe = 'L:' + tempId;
    }).then(j => {
      if (j && j.id && einkaufListe === 'L:' + tempId) { einkaufListe = 'L:' + j.id; zeichneEinkauf(); }
      if (j) status('einkauf-status', 'Liste „' + name + '“ angelegt ✓ ' + (art === 'privat' ? '– nur du siehst sie.' : '– alle sehen sie.'), 'gut');
    });
  });
  // Nach dem Einkauf: Liste löschen (mit Rückgängig)
  $('liste-fertig').addEventListener('click', () => {
    const l = listeVon(einkaufListe);
    if (!l) return;
    if (/^neu/.test(l.id)) { status('einkauf-status', 'Liste wird noch gespeichert – bitte gleich nochmal'); return; }
    einkaufAendern({ op: 'liste-loeschen', id: l.id }, () => { zustand.listen = zustand.listen.filter(y => y !== l); einkaufListe = 'gemeinsam'; }).then(j => {
      if (!j) return;
      $('einkauf-status').replaceChildren('Liste „' + l.name + '“ gelöscht. ',
        el('button', { type: 'button', class: 'text-knopf', onclick: () => {
          status('einkauf-status', '');
          einkaufAendern({ op: 'liste-zurueck', id: l.id }, () => { zustand.listen.push(l); einkaufListe = 'L:' + l.id; });
        } }, 'Rückgängig'));
      $('einkauf-status').className = 'status';
    });
  });
  for (const k of $('einkauf-wahl').querySelectorAll('button')) k.addEventListener('click', () => { einkaufListe = k.dataset.liste; $('liste-neu-form').hidden = true; status('einkauf-status', ''); zeichneEinkauf(); });
  $('erledigt-umschalten').addEventListener('click', () => { erledigtOffen = !erledigtOffen; zeichneEinkauf(); });
  $('einkauf-form').addEventListener('submit', (ev) => { ev.preventDefault(); neuerEinkauf($('einkauf-feld').value); $('einkauf-feld').value = ''; });
  $('einkauf-form-start').addEventListener('submit', (ev) => { ev.preventDefault(); neuerEinkauf($('einkauf-feld-start').value, 'gemeinsam'); $('einkauf-feld-start').value = ''; });
  // Nach dem Speichern eines Bons: passende offene Einträge (gemeinsam + eigene private Liste) abhaken
  async function hakeEinkaufAb(bonTexte, bonId, bonDatum) {
    try {
      const ich = zustand.einstellungen.ich;
      const kandidaten = zustand.einkauf.filter(x => x.liste === 'gemeinsam' || x.liste === ich || listeVon(x.liste));
      const treffer = WG.einkaufTreffer(kandidaten, bonTexte, zustand.produkte, bonDatum, new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }));
      if (!treffer.length) return [];
      const j = await sende({ action: 'einkauf', op: 'abhaken', ids: treffer.map(x => x.id), bonId: bonId || '', von: ich });
      if (j.einkauf) setzeEinkauf(j.einkauf, j.listen || null);
      return treffer.map(x => x.name);
    } catch (e) { return []; }
  }

  // ---------- Haushalt: Hinweise + Kalender (Liste / Monat), ein Datenbestand ----------
  const HAUSHALT_CACHE = 'wgtool-haushalt';
  zustand.haushalt = lade(HAUSHALT_CACHE) || [];
  let kalenderAnsicht = 'liste';
  let monatKey = '';            // JJJJMM
  let gewaehlterTag = '';       // JJJJMMTT
  let eintragForm = null;       // { id, art, ... } beim Bearbeiten
  const WOCHENTAGE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  function heuteKey() { const d = new Date(); return String(d.getFullYear()) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); }
  function kurzDatum(k) {
    if (!k) return '';
    const d = new Date(Number(k.slice(0, 4)), Number(k.slice(4, 6)) - 1, Number(k.slice(6, 8)));
    return WOCHENTAGE[d.getDay()] + ' ' + d.getDate() + '.' + (d.getMonth() + 1) + '.';
  }
  function zeitraum(e) {
    const v = WG.tagKey(e.von), b = WG.tagKey(e.bis);
    return (b && b !== v ? kurzDatum(v) + '–' + kurzDatum(b) : kurzDatum(v)) + (e.uhrzeit ? ', ' + e.uhrzeit : '');
  }
  function setzeHaushalt(liste) {
    zustand.haushalt = liste || [];
    sichere(HAUSHALT_CACHE, zustand.haushalt);
    zeichneHaushalt();
  }
  async function ladeHaushalt() {
    try {
      const j = await hole('haushalt');
      if (!j.haushalt) throw new Error('Haushalt braucht das neue Apps Script');
      setzeHaushalt(j.haushalt);
      status('haushalt-status', '');
    } catch (e) {
      status('haushalt-status', 'Haushalt nicht erreichbar: ' + e.message, 'fehler');
      zeichneHaushalt();
    }
  }
  async function haushaltAendern(daten, vorher) {
    const sicherung = zustand.haushalt.map(x => ({ ...x }));
    if (vorher) { vorher(); zeichneHaushalt(); }
    try {
      const j = await sende({ action: 'haushalt', von: zustand.einstellungen.ich, ...daten });
      if (j.haushalt) setzeHaushalt(j.haushalt);
      return j;
    } catch (e) {
      setzeHaushalt(sicherung);
      status('haushalt-status', 'Nicht gespeichert: ' + e.message, 'fehler');
      return null;
    }
  }
  // „Wer ist zu Hause?“ – eigene Antwort
  function antworte(e, antwort) {
    const ich = zustand.einstellungen.ich;
    haushaltAendern({ op: 'antwort', id: e.id, person: ich, antwort }, () => {
      const m = WG.antwortenAus(e.antworten);
      if (antwort) m[ich] = antwort; else delete m[ich];
      e.antworten = Object.keys(m).map(p => p + ':' + m[p]).join(';');
    });
  }
  const STATUS_TEXT = { ja: 'ist da ✓', nein: 'kann nicht', weg: 'kann nicht (weg)', offen: 'noch keine Antwort' };
  function zuhauseBlock(e) {
    const ich = zustand.einstellungen.ich;
    const st = WG.zuhauseStatus(e, zustand.haushalt);
    const meins = st[ich];
    const knoepfe = meins === 'weg' ? [] : meins === 'ja'
      ? [el('button', { type: 'button', class: 'zweit', onclick: () => antworte(e, '') }, 'Doch nicht')]
      : [el('button', { type: 'button', class: 'haupt', onclick: () => antworte(e, 'ja') }, 'Ich bin zu Hause'),
         el('button', { type: 'button', class: 'zweit', onclick: () => antworte(e, meins === 'nein' ? '' : 'nein') }, meins === 'nein' ? 'Doch offen' : 'Ich kann nicht')];
    return el('div', { class: 'zuhause' },
      el('p', { class: 'zuhause-frage' }, 'Wer ist zu Hause?'),
      ...WG.PERSONEN.map(p => el('div', { class: 'zuhause-zeile ' + st[p] }, el('span', {}, p === ich ? p + ' (du)' : p), el('span', {}, STATUS_TEXT[st[p]]))),
      knoepfe.length ? el('div', { class: 'reihe' }, ...knoepfe) : null);
  }
  function eintragKarte(e) {
    const unter = 'eingetragen von ' + (e.eingetragenVon || '?') + (e.geaendertVon ? ' · geändert von ' + e.geaendertVon : '');
    const titel = e.art === 'Abwesenheit' ? (e.titel || (e.personen + ' ist weg')) : e.titel;
    return el('div', { class: 'karte eintrag ' + e.art.toLowerCase() },
      el('div', { class: 'karten-kopf' }, el('h2', {}, titel),
        el('button', { type: 'button', class: 'text-knopf', onclick: () => oeffneEintrag(e) }, 'Bearbeiten')),
      el('p', { class: 'eintrag-zeit' }, zeitraum(e) + (e.art === 'Abwesenheit' ? ' · weg: ' + WG.personenAus(e.personen).join(', ') : '')),
      e.notiz ? el('p', { class: 'hinweis' }, e.notiz) : null,
      e.art === 'Termin' && e.zuhause ? zuhauseBlock(e) : null,
      e.art === 'Abwesenheit' ? el('p', { class: 'klein-hinweis' }, 'Bei Terminen automatisch „kann nicht“ · bei „Mit wem geteilt?“ nicht vorausgewählt') : null,
      el('p', { class: 'klein-hinweis' }, unter));
  }
  // „040 / 47 83 29“ → antippbarer Link tel:040478329
  function mitTelefonLinks(text) {
    const teile = []; let rest = String(text); const re = /(?:\+49|0)[\d][\d \/\-]{5,}\d/g; let m, pos = 0;
    while ((m = re.exec(rest))) {
      // keine Kundennummern („Kd.-Nr. 015/2239“, „40105319/1“)
      if (/[\w\/.-]$/.test(rest.slice(0, m.index)) || /nr\.?\s*:?\s*$/i.test(rest.slice(Math.max(0, m.index - 10), m.index))) continue;
      if (m.index > pos) teile.push(rest.slice(pos, m.index));
      teile.push(el('a', { href: 'tel:' + m[0].replace(/[^\d+]/g, '') }, m[0]));
      pos = m.index + m[0].length;
    }
    if (pos < rest.length) teile.push(rest.slice(pos));
    return teile;
  }
  function zeichneHaushalt() {
    // Hinweise ohne Datum
    const hinweise = zustand.haushalt.filter(e => e.art === 'Hinweis');
    $('hinweise').replaceChildren(...(hinweise.length ? hinweise.map(e => el('li', {},
      el('div', { class: 'hinweis-text' }, el('strong', {}, e.titel), el('span', { class: 'klein' }, (e.eingetragenVon || '?') + (e.notiz ? ' · ' + e.notiz : ''))),
      el('div', { class: 'reihe' },
        el('button', { type: 'button', class: 'zweit', onclick: () => {
          haushaltAendern({ op: 'erledigt', id: e.id }, () => { zustand.haushalt = zustand.haushalt.filter(x => x !== e); }).then(j => {
            if (!j) return;
            $('haushalt-status').replaceChildren('„' + e.titel + '“ erledigt. ', el('button', { type: 'button', class: 'text-knopf',
              onclick: () => { status('haushalt-status', ''); haushaltAendern({ op: 'wiederherstellen', id: e.id }); } }, 'Rückgängig'));
            $('haushalt-status').className = 'status';
          });
        } }, 'Erledigt'),
        )))
      : []));
    // Wichtige Infos (WLAN, Kontakte aus dem Hausflur …)
    // Reihenfolge wie eingetragen; zugeklappt, antippen öffnet; Telefonnummern zum Antippen
    const infos = zustand.haushalt.filter(e => e.art === 'Info');
    const notfall = notfallZeile();
    $('infos').replaceChildren(...(notfall ? [notfall] : []), ...(infos.length ? infos.map(e => el('li', { class: 'info-zeile' },
      el('details', {}, el('summary', {}, e.titel), e.notiz ? el('div', { class: 'info-inhalt' }, ...mitTelefonLinks(e.notiz)) : null,
      el('div', { class: 'reihe' },
        e.notiz ? el('button', { type: 'button', class: 'zweit klein-knopf', onclick: (ev) => {
          const k = ev.target;
          (navigator.clipboard ? navigator.clipboard.writeText(e.notiz) : Promise.reject()).then(() => { k.textContent = 'Kopiert ✓'; setTimeout(() => { k.textContent = 'Kopieren'; }, 1500); }, () => {});
        } }, 'Kopieren') : null,
        el('button', { type: 'button', class: 'text-knopf', onclick: () => oeffneEintrag(e) }, 'Bearbeiten')))))
      : [el('li', { class: 'leer' }, 'Noch nichts eingetragen – z. B. WLAN, Hausmeister oder Nummern aus dem Hausflur.')]));
    // Liste (Geburtstage der nächsten 30 Tage dazwischen)
    const heute = heuteKey();
    const termine = WG.anstehend(zustand.haushalt, heute, '99991231');
    const gbListe = geburtstageZwischen(heute, WG.tagPlus(heute, 30));
    const karten = [...termine.map(e => ({ k: WG.tagKey(e.von) + '1', n: eintragKarte(e) })), ...gbListe.map(g => ({ k: g.tag + '0', n: geburtstagKarte(g) }))]
      .sort((a, b) => a.k.localeCompare(b.k)).map(x => x.n);
    $('kalender-liste').replaceChildren(...(karten.length ? karten
      : [el('p', { class: 'hinweis leer-text' }, 'Keine Termine oder Abwesenheiten. Vergangenes verschwindet von allein.')]));
    for (const k of $('kalender-wahl').querySelectorAll('button')) {
      const an = k.dataset.ansicht === kalenderAnsicht;
      k.classList.toggle('an', an); k.setAttribute('aria-pressed', String(an));
    }
    $('kalender-liste').hidden = kalenderAnsicht !== 'liste';
    $('kalender-monat').hidden = kalenderAnsicht !== 'monat';
    zeichneMonat();
    zeichnePutz();
    zeichneDieseWoche();
    zeichneFuerDich();
  }
  // ---------- Notfallkontakte + Geburtstage (4.5, aus den Profilen) ----------
  function notfallZeile() {
    if (!zustand.konto) return null;
    const ich = zustand.einstellungen.ich;
    const zeilen = WG.PERSONEN.map(p => {
      const n = eigenesProfil(p);
      const kontakt = (name, wer, tel) => el('div', { class: 'notfall-kontakt' }, name ? name + (wer ? ' (' + wer + ')' : '') + ' · ' : '',
        el('a', { href: 'tel:' + tel.replace(/[^\d+]/g, '') }, tel));
      const kontakte = [n.notfallTel ? kontakt(n.notfallName, n.notfallWer, n.notfallTel) : null, n.notfall2Tel ? kontakt(n.notfall2Name, n.notfall2Wer, n.notfall2Tel) : null].filter(Boolean);
      return el('div', { class: 'notfall-zeile' }, el('strong', {}, p + ':'),
        kontakte.length ? kontakte
          : [' ', el('span', { class: 'klein' }, 'noch nicht eingetragen'),
             p === ich ? el('button', { type: 'button', class: 'text-knopf', onclick: () => { zeigeEinrichtung(); $('ich-karte').open = true; setTimeout(() => $('notfall-name').focus(), 100); } }, ' Jetzt eintragen ›') : null]);
    });
    return el('li', { class: 'info-zeile notfall' }, el('details', {}, el('summary', {}, el('span', {}, icon('herz'), 'Notfallkontakte')),
      el('div', { class: 'info-inhalt' }, ...zeilen),
      el('p', { class: 'klein-hinweis' }, 'Jede:r trägt die eigenen (bis zu zwei) unter Einstellungen → Mein Konto ein.')));
  }
  function geburtstageZwischen(von, bis) { return zustand.konto ? WG.geburtstage(zustand.konto.profile, von, bis) : []; }
  function geburtstagText(g) {
    return (g.name === zustand.einstellungen.ich ? 'Du hast Geburtstag' : g.name + ' hat Geburtstag') + (g.alter > 0 ? ' (' + (g.name === zustand.einstellungen.ich ? 'du wirst ' : 'wird ') + g.alter + ')' : '');
  }
  function geburtstagKarte(g) {
    return el('div', { class: 'karte eintrag geburtstag' }, el('div', { class: 'karten-kopf' }, el('h2', {}, icon('kuchen'), geburtstagText(g))),
      el('p', { class: 'eintrag-zeit' }, kurzDatum(g.tag)), el('p', { class: 'klein-hinweis' }, 'Geburtsdatum: ' + WG.keyZuDatum(g.geboren)));
  }
  // Kurze Zeile für eine Abwesenheit im Monatskalender: Titel, wer weg ist, von–bis; Antippen = bearbeiten
  function wegZeile(e) {
    const wer = WG.personenAus(e.personen);
    return el('button', { type: 'button', class: 'karte weg-zeile', onclick: () => oeffneEintrag(e) },
      el('span', { class: 'weg-farben', 'aria-hidden': 'true' }, ...wer.map(p => el('span', { class: 'p-' + p.toLowerCase() }))),
      el('span', { class: 'weg-text' },
        el('strong', {}, e.titel || (wer.join(' & ') + ' weg')),
        el('span', { class: 'klein-hinweis' }, (e.titel ? wer.join(' & ') + ' weg · ' : '') + zeitraum(e))),
      el('span', { class: 'text-knopf' }, 'Bearbeiten'));
  }
  function zeichneMonat() {
    if (!monatKey) monatKey = heuteKey().slice(0, 6);
    const j = Number(monatKey.slice(0, 4)), m = Number(monatKey.slice(4, 6));
    $('monat-titel').textContent = new Date(j, m - 1, 1).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
    const erster = (new Date(j, m - 1, 1).getDay() + 6) % 7;   // Montag = 0
    const tage = new Date(j, m, 0).getDate();
    const heute = heuteKey();
    const zellen = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(t => el('span', { class: 'wt' }, t));
    for (let i = 0; i < erster; i++) zellen.push(el('span', {}));
    for (let d = 1; d <= tage; d++) {
      const k = monatKey + String(d).padStart(2, '0');
      const anTag = WG.anstehend(zustand.haushalt, k, k);
      const gbTag = geburtstageZwischen(k, k);
      const wt = (erster + d - 1) % 7;   // Wochentag der Zelle, Montag = 0
      const klassen = ['tag'];
      if (k === heute) klassen.push('heute');
      if (k === gewaehlterTag) klassen.push('gewaehlt');
      // Abwesenheit: dünner Streifen am unteren Rand, pro Person eine feste Spur und Farbnuance,
      // von der ersten bis zur letzten Abwesenheitszeile (innerhalb der Woche verbunden)
      const streifen = [];
      const wegNamen = [];
      WG.PERSONEN.forEach((person, spur) => {
        if (!WG.abwesend(zustand.haushalt, person, k)) return;
        wegNamen.push(person);
        const davor = d > 1 && wt > 0 && WG.abwesend(zustand.haushalt, person, WG.tagPlus(k, -1));
        const danach = d < tage && wt < 6 && WG.abwesend(zustand.haushalt, person, WG.tagPlus(k, 1));
        streifen.push(el('span', { class: 'streifen spur' + spur + ' p-' + person.toLowerCase() + (davor ? ' davor' : '') + (danach ? ' danach' : ''), 'aria-hidden': 'true' }));
      });
      zellen.push(el('button', { type: 'button', class: klassen.join(' '),
        'aria-label': kurzDatum(k) + (anTag.length ? ', ' + anTag.length + ' Einträge' : '') + (wegNamen.length ? ', weg: ' + wegNamen.join(', ') : ''),
        onclick: () => { gewaehlterTag = gewaehlterTag === k ? '' : k; zeichneMonat(); } },   // nochmal tippen = Auswahl aufheben
        String(d), gbTag.length ? el('span', { class: 'gb-zeichen', 'aria-hidden': 'true' }, icon('kuchen')) : anTag.some(e => e.art === 'Termin') ? el('span', { class: 'punkt' }) : null, ...streifen));
    }
    $('monat-raster').replaceChildren(...zellen);
    const auswahl = gewaehlterTag && gewaehlterTag.startsWith(monatKey)
      ? [...geburtstageZwischen(gewaehlterTag, gewaehlterTag).map(geburtstagKarte), ...WG.anstehend(zustand.haushalt, gewaehlterTag, gewaehlterTag).map(e => e.art === 'Abwesenheit' ? wegZeile(e) : eintragKarte(e))] : [];
    $('monat-tag').replaceChildren(...(gewaehlterTag && gewaehlterTag.startsWith(monatKey)
      ? (auswahl.length ? auswahl : [el('p', { class: 'hinweis leer-text' }, kurzDatum(gewaehlterTag) + ': nichts eingetragen.')])
      : [el('p', { class: 'hinweis leer-text' }, 'Tippe auf einen Tag, um seine Einträge zu sehen.')]));
  }
  function wechsleMonat(n) {
    const j = Number(monatKey.slice(0, 4)), m = Number(monatKey.slice(4, 6)) - 1 + n;
    const d = new Date(j, m, 1);
    monatKey = String(d.getFullYear()) + String(d.getMonth() + 1).padStart(2, '0');
    zeichneMonat();
  }
  // Startseite: Diese Woche
  function zeichneDieseWoche() {
    const heute = heuteKey();
    // Termine, bei denen du zu Hause bist, stehen unter „Für dich“ (4.8)
    const liste = WG.anstehend(zustand.haushalt, heute, WG.tagPlus(heute, 6))
      .filter(e => !(e.art === 'Termin' && e.zuhause && WG.zuhauseStatus(e, zustand.haushalt)[zustand.einstellungen.ich] === 'ja'));
    const hinweise = zustand.haushalt.filter(e => e.art === 'Hinweis').length;
    const zeilen = liste.map(e => {
      const n = dieseWocheZeile(e);
      return { k: WG.tagKey(e.von) + '1' + (e.uhrzeit || ''), n };
    });
    for (const g of geburtstageZwischen(heute, WG.tagPlus(heute, 6)))
      zeilen.push({ k: g.tag + '0', n: el('li', {}, el('span', {}, el('strong', {}, kurzDatum(g.tag)), ' ', icon('kuchen'), geburtstagText(g)),
        el('span', { class: 'klein' }, g.tag === heute ? 'heute' : '')) });
    zeilen.sort((a, b) => a.k.localeCompare(b.k));
    const putz = meinPutzdienst();
    const fertig = zeilen.map(x => x.n);
    const serie = putzOk ? WG.putzSerie(zustand.putz || [], heute) : 0;
    if (serie) fertig.unshift(el('li', {}, el('span', {}, serieMitIcon(serie)), el('span', { class: 'klein' }, 'Putzplan')));
    if (putz) fertig.unshift(putz);
    if (hinweise) fertig.push(el('li', {}, el('span', {}, hinweise === 1 ? '1 Hinweis für alle' : hinweise + ' Hinweise für alle'), el('span', { class: 'klein' }, 'Notiz')));
    $('diese-woche').replaceChildren(...(fertig.length ? fertig : [el('li', { class: 'leer' }, 'Diese Woche steht nichts an.')]));
  }
  function dieseWocheZeile(e) {
    let rechts = '';
    if (e.art === 'Abwesenheit') rechts = 'abwesend';
    else if (e.zuhause) { const st = WG.zuhauseStatus(e, zustand.haushalt); const da = WG.PERSONEN.filter(p => st[p] === 'ja'); rechts = da.length ? da.join(' und ') + (da.length === 1 ? ' ist' : ' sind') + ' da ✓' : 'Wer ist da? offen'; }
    const titel = e.art === 'Abwesenheit' ? WG.personenAus(e.personen).join(', ') + ' ist weg' : e.titel;
    return el('li', {}, el('span', {}, el('strong', {}, zeitraum(e).split(',')[0]), ' ' + titel + (e.uhrzeit ? ', ' + e.uhrzeit : '')),
      el('span', { class: 'klein' + (rechts.includes('offen') ? ' offen' : '') }, rechts));
  }
  // Für dich: Termine, bei denen noch niemand zu Hause ist (auch wenn du schon „kann nicht“ gesagt hast)
  function offeneZuhauseFragen() {
    return WG.anstehend(zustand.haushalt, heuteKey(), '99991231').filter(e => {
      if (e.art !== 'Termin' || !e.zuhause) return false;
      const st = WG.zuhauseStatus(e, zustand.haushalt);
      return !WG.PERSONEN.some(p => st[p] === 'ja');
    });
  }
  // Termine in den nächsten 7 Tagen, bei denen du „Ich bin zu Hause“ gesagt hast
  function meineZusagen() {
    const heute = heuteKey();
    return WG.anstehend(zustand.haushalt, heute, WG.tagPlus(heute, 7)).filter(e =>
      e.art === 'Termin' && e.zuhause && WG.zuhauseStatus(e, zustand.haushalt)[zustand.einstellungen.ich] === 'ja');
  }
  // Formular
  function oeffneEintrag(e, neueArt) {
    eintragForm = e ? { ...e, art: neueArt || e.art } : { art: neueArt || 'Termin', personen: zustand.einstellungen.ich };
    const f = eintragForm;
    $('eintrag-titel').value = f.titel || '';
    $('eintrag-von').value = WG.keyZuIso(WG.tagKey(f.von));
    $('eintrag-bis').value = WG.keyZuIso(WG.tagKey(f.bis));
    $('eintrag-uhrzeit').value = f.uhrzeit || '';
    $('eintrag-zuhause').checked = !!f.zuhause;
    $('eintrag-notiz').value = f.notiz || '';
    $('eintrag-loeschen').hidden = !f.id;
    status('eintrag-status', '');
    zeichneEintragForm();
    zeige('eintrag');
    $('seiten-titel').textContent = f.art === 'Info' ? (f.id ? 'Info bearbeiten' : 'Neue Info') : f.id ? 'Eintrag bearbeiten' : 'Neuer Eintrag';
  }
  function zeichneEintragForm() {
    const f = eintragForm;
    chips($('eintrag-art'), ['Termin', 'Abwesenheit'], [f.art], false, (n) => { f.art = n[0] || f.art; zeichneEintragForm(); });
    const personen = WG.personenAus(f.personen);
    chips($('eintrag-personen'), WG.PERSONEN, personen, true, (n) => { f.personen = WG.PERSONEN.filter(p => n.includes(p)).join(', '); zeichneEintragForm(); });
    const info = f.art === 'Info';
    $('eintrag-art-feld').hidden = info;
    $('eintrag-notiz-label').textContent = info ? 'Inhalt (z. B. Name und Passwort, Telefonnummer)' : 'Notiz (optional)';
    $('eintrag-notiz').rows = info ? 5 : 2;
    $('eintrag-datum').hidden = f.art === 'Hinweis' || info;
    $('eintrag-bis-feld').hidden = f.art !== 'Abwesenheit';
    $('eintrag-uhrzeit-feld').hidden = f.art !== 'Termin';
    $('eintrag-personen-feld').hidden = f.art !== 'Abwesenheit';
    $('eintrag-zuhause-feld').hidden = f.art !== 'Termin';
    $('eintrag-titel').placeholder = info ? 'z. B. WLAN oder Hausmeister' : f.art === 'Abwesenheit' ? 'z. B. Urlaub (optional)' : f.art === 'Hinweis' ? 'z. B. Abfluss im Bad läuft langsam' : 'z. B. Handwerker Heizung';
  }
  $('eintrag-speichern').addEventListener('click', async () => {
    const f = eintragForm;
    const personen = WG.personenAus(f.personen);
    const von = WG.keyZuDatum(WG.tagKey($('eintrag-von').value));
    let bis = WG.keyZuDatum(WG.tagKey($('eintrag-bis').value));
    let titel = $('eintrag-titel').value.trim();
    if (f.art === 'Abwesenheit' && !titel) titel = personen.join(', ') + ' ist weg';
    if (!titel) return status('eintrag-status', 'Bitte einen Titel eintragen.', 'fehler');
    if (f.art !== 'Hinweis' && f.art !== 'Info' && !von) return status('eintrag-status', 'Bitte ein Datum wählen.', 'fehler');
    if (f.art === 'Abwesenheit' && !personen.length) return status('eintrag-status', 'Bitte auswählen, wer weg ist.', 'fehler');
    if (f.art === 'Abwesenheit' && bis && WG.tagKey(bis) < WG.tagKey(von)) return status('eintrag-status', '„bis“ liegt vor dem Datum.', 'fehler');
    if (f.art !== 'Abwesenheit') bis = '';
    const eintrag = { art: f.art, titel, von: f.art === 'Hinweis' || f.art === 'Info' ? '' : von, bis, uhrzeit: f.art === 'Termin' ? $('eintrag-uhrzeit').value.trim() : '',
      personen: f.art === 'Abwesenheit' ? personen : [], zuhause: f.art === 'Termin' && $('eintrag-zuhause').checked,
      antworten: f.antworten || '', notiz: $('eintrag-notiz').value.trim() };
    $('eintrag-speichern').disabled = true;
    status('eintrag-status', 'Speichere …');
    const j = await haushaltAendern({ op: f.id ? 'aendern' : 'neu', id: f.id, eintrag });
    $('eintrag-speichern').disabled = false;
    if (!j) return status('eintrag-status', 'Nicht gespeichert – bitte nochmal versuchen.', 'fehler');
    oeffneBereich('haushalt');
  });
  $('eintrag-loeschen').addEventListener('click', async () => {
    const f = eintragForm;
    if (!f.id || !confirm('„' + (f.titel || 'Eintrag') + '“ löschen?')) return;
    const j = await haushaltAendern({ op: 'loeschen', id: f.id }, () => { zustand.haushalt = zustand.haushalt.filter(x => x.id !== f.id); });
    if (j) oeffneBereich('haushalt');
  });
  $('info-neu').addEventListener('click', () => oeffneEintrag(null, 'Info'));
  // Ein Feld für alles: Hinweis wird sofort gespeichert, Termin/Abwesenheit öffnen das Formular mit dem Text als Titel
  let neuArt = 'Hinweis';
  const NEU_PLATZHALTER = { Hinweis: 'z. B. Abfluss läuft langsam', Termin: 'z. B. Handwerker Heizung', Abwesenheit: 'z. B. Urlaub (optional)' };
  function zeichneNeuArt() {
    chips($('neu-art'), ['Hinweis', 'Termin', 'Abwesenheit'], [neuArt], false, (n) => { neuArt = n[0] || neuArt; zeichneNeuArt(); });
    $('hinweis-feld').placeholder = NEU_PLATZHALTER[neuArt];
  }
  zeichneNeuArt();
  $('hinweis-form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const titel = $('hinweis-feld').value.trim();
    if (neuArt !== 'Hinweis') {
      $('hinweis-feld').value = '';
      oeffneEintrag({ art: neuArt, titel, personen: zustand.einstellungen.ich });
      neuArt = 'Hinweis'; zeichneNeuArt();
      setTimeout(() => $(titel ? 'eintrag-von' : 'eintrag-titel').focus(), 50);
      return;
    }
    if (!titel) return;
    $('hinweis-feld').value = '';
    haushaltAendern({ op: 'neu', eintrag: { art: 'Hinweis', titel } }, () => {
      zustand.haushalt.push({ id: 'neu' + Date.now(), art: 'Hinweis', titel, eingetragenVon: zustand.einstellungen.ich, status: 'offen' });
    });
  });
  for (const k of $('kalender-wahl').querySelectorAll('button')) k.addEventListener('click', () => { kalenderAnsicht = k.dataset.ansicht; zeichneHaushalt(); });
  $('monat-zurueck').addEventListener('click', () => wechsleMonat(-1));
  $('monat-vor').addEventListener('click', () => wechsleMonat(1));
  // Urlaubsmodus: wer heute als abwesend eingetragen ist, wird bei „Mit wem geteilt?“ nicht vorausgewählt
  function anwesendHeute() { return WG.PERSONEN.filter(p => !WG.abwesend(zustand.haushalt, p, heuteKey())); }

  // ---------- Putzplan (4.5) ----------
  // Küche, Bad, Staub & Boden rotieren jeden Montag. 10 Tage Zeit: Tag 1–7 grün, 8–9 gelb, ab Tag 10 rot.
  // Special-Aufgaben: alle tragen ein, übernehmen („Ich mach's“), haken ab; Ampel stellt man selbst.
  const PUTZ_CACHE = 'wgtool-putzplan';
  zustand.putz = lade(PUTZ_CACHE) || [];
  let putzOk = true;                 // false = Sheet hat noch das alte Apps Script
  let putzKette = Promise.resolve();
  const echtePutzId = {};
  const AMPEL_NAECHSTE = { 'grün': 'gelb', gelb: 'rot', rot: 'grün' };
  function setzePutz(liste) {
    zustand.putz = liste || [];
    sichere(PUTZ_CACHE, zustand.putz);
    zeichnePutz(); zeichneDieseWoche(); zeichneFuerDich();
  }
  async function ladePutz() {
    try {
      const j = await hole('putzplan');
      putzOk = !!j.putzplan;
      if (putzOk) { setzePutz(j.putzplan); status('putz-status', ''); pruefePopup(); } else zeichnePutz();
    } catch (e) { status('putz-status', 'Putzplan nicht erreichbar: ' + e.message, 'fehler'); }
  }
  function putzAendern(daten, vorher) {
    const sicherung = zustand.putz.map(x => ({ ...x }));
    if (vorher) vorher();
    zeichnePutz(); zeichneDieseWoche(); zeichneFuerDich();
    const lauf = putzKette.then(async () => {
      try {
        const d = { ...daten };
        if (d.id && echtePutzId[d.id]) d.id = echtePutzId[d.id];
        if (d.id && /^neu/.test(d.id)) throw new Error('Aufgabe wird noch gespeichert – bitte gleich nochmal');
        const j = await sende({ action: 'putzplan', von: zustand.einstellungen.ich, ...d });
        if (daten.tempId && j.id) echtePutzId[daten.tempId] = j.id;
        if (j.putzplan) setzePutz(j.putzplan);
        return j;
      } catch (e) {
        setzePutz(sicherung);
        status(daten.op === 'zusatz' || daten.op === 'zusatz-neu' || daten.op === 'regel' || (daten.op === 'erinnern' && daten.bezug) ? 'special-status' : 'putz-status', 'Nicht gespeichert: ' + altesScript(e.message), 'fehler');
        return null;
      }
    });
    putzKette = lauf;
    return lauf;
  }
  function jetztText() { return new Date().toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(',', ''); }
  // Hauptaufgabe abhaken / Haken raus
  // Rückfrage (seit 4.10.1): Haken, den jemand anderes gesetzt hat, nicht aus Versehen wegnehmen
  function fremderHakenOk(von, was) {
    if (!von || von === zustand.einstellungen.ich) return true;
    return window.confirm(von + ' hat „' + was + '“ erledigt. Haken wirklich zurücknehmen?');
  }
  function hakeHauptAb(h, knopf) {
    const ja = !h.erledigt;
    if (!ja && !fremderHakenOk(h.erledigtVon, h.aufgabe)) return;
    const ort = knopf && knopf.getBoundingClientRect ? knopf.getBoundingClientRect() : null;   // vor dem Neuzeichnen merken
    const vorherSerie = WG.putzSerie(zustand.putz, heuteKey());
    putzAendern({ op: 'haupt', aufgabe: h.aufgabe, woche: h.woche, erledigt: ja, zustaendig: h.person }, () => {
      let e = zustand.putz.find(x => x.art === 'Haupt' && x.aufgabe === h.aufgabe && x.woche === h.woche);
      if (!e) { e = { id: 'neu' + Date.now(), art: 'Haupt', aufgabe: h.aufgabe, woche: h.woche, zustaendig: h.person }; zustand.putz.push(e); }
      e.status = ja ? 'erledigt' : 'offen'; e.erledigtVon = ja ? zustand.einstellungen.ich : ''; e.erledigtAm = ja ? jetztText() : ''; e.notiz = '';
    });
    if (!ja) return;
    const serie = WG.putzSerie(zustand.putz, heuteKey());
    if (serie > vorherSerie) { konfetti(ort, true); status('putz-status', 'Saubere Runde! Ihr seid bei ' + serie + (serie === 1 ? ' Runde' : ' Runden') + ' in Folge.', 'gut'); }
    else { konfetti(ort); status('putz-status', ''); }
  }
  function aendereZusatz(x, feld, wert, knopf) {
    if (feld === 'status' && wert === 'offen' && x.status === 'erledigt' && !fremderHakenOk(x.erledigtVon, x.aufgabe)) return;
    const ort = knopf && knopf.getBoundingClientRect ? knopf.getBoundingClientRect() : null;
    putzAendern({ op: 'zusatz', id: x.id, feld, wert }, () => {
      if (feld === 'zustaendig') x.zustaendig = wert ? zustand.einstellungen.ich : '';
      else if (feld === 'ampel') x.ampel = wert;
      else if (feld === 'status') {
        if (wert === 'gelöscht') zustand.putz = zustand.putz.filter(y => y !== x);
        else { x.status = wert; x.erledigtVon = wert === 'erledigt' ? zustand.einstellungen.ich : ''; x.erledigtAm = wert === 'erledigt' ? jetztText() : ''; }
      }
    });
    if (feld === 'status' && wert === 'erledigt') konfetti(ort);
  }
  function neueZusatzaufgabe(aufgabe) {
    aufgabe = String(aufgabe || '').trim();
    if (!aufgabe) return;
    const tempId = 'neu' + Date.now();
    putzAendern({ op: 'zusatz-neu', tempId, aufgabe }, () => {
      zustand.putz.push({ id: tempId, art: 'Zusatz', aufgabe, ampel: 'grün', status: 'offen', eingetragenVon: zustand.einstellungen.ich, erstellt: jetztText() });
    });
  }
  // ---------- Wiederkehrende Special-Aufgaben (4.9) ----------
  // Rhythmus steht in logic.js (SPECIAL_REGELMAESSIG). Eine Zeile „Regelmäßig“ pro Durchgang: offen = jemand macht es gerade, erledigt = fertig.
  function ttmm(k) { return k ? k.slice(6, 8) + '.' + k.slice(4, 6) + '.' : ''; }
  function zuletztText(z) { return z ? 'zuletzt: ' + wer(z.von || '?') + ' am ' + ttmm(z.am) : 'noch nie erledigt'; }
  function regelStand(aufgabe) { return WG.specialRegelmaessig(zustand.putz, heuteKey()).find(r => r.aufgabe === aufgabe); }
  function regelAendern(r, aktion, knopf) {
    const ort = knopf && knopf.getBoundingClientRect ? knopf.getBoundingClientRect() : null;
    const ich = zustand.einstellungen.ich;
    let o = zustand.putz.find(x => x.art === 'Regelmäßig' && x.aufgabe === r.aufgabe && x.status === 'offen');
    const daten = { op: 'regel', aufgabe: r.aufgabe, aktion };
    if (aktion === 'zurueck') daten.id = r.zuletzt && r.zuletzt.id;
    if (!o && (aktion === 'mach' || aktion === 'erledigt')) daten.tempId = 'neu' + Date.now();
    putzAendern(daten, () => {
      if (daten.tempId) { o = { id: daten.tempId, art: 'Regelmäßig', aufgabe: r.aufgabe, status: 'offen', zustaendig: '', eingetragenVon: ich, erstellt: jetztText() }; zustand.putz.push(o); }
      if (aktion === 'mach') o.zustaendig = ich;
      if (aktion === 'nichtmehr' && o) o.zustaendig = '';
      if (aktion === 'erledigt') { o.status = 'erledigt'; o.erledigtVon = ich; o.erledigtAm = jetztText(); }
      if (aktion === 'zurueck') zustand.putz = zustand.putz.filter(x => x.id !== daten.id);
    });
    if (aktion !== 'erledigt') { status('special-status', ''); return; }
    konfetti(ort);
    const neu = regelStand(r.aufgabe);
    $('special-status').replaceChildren(r.aufgabe + ' erledigt ✓ – kommt wieder am ' + ttmm(neu ? neu.faellig : '') + ' ',
      el('button', { type: 'button', class: 'text-knopf', onclick: () => { const jetzt = regelStand(r.aufgabe); if (jetzt && jetzt.zuletzt) regelAendern(jetzt, 'zurueck'); } }, 'Rückgängig'));
    $('special-status').className = 'status gut';
  }
  function regelZeile(r) {
    const ich = zustand.einstellungen.ich;
    const knopf = el('button', { type: 'button', class: 'putz-haken', 'aria-pressed': 'false', 'aria-label': r.aufgabe + ' als erledigt abhaken',
      onclick: (ev) => regelAendern(r, 'erledigt', ev.currentTarget) }, '');
    const wer_ = r.zustaendig ? (r.zustaendig === ich ? 'du machst es' : r.zustaendig + ' macht es') : 'noch frei';
    const aktionen = [
      !r.zustaendig ? el('button', { type: 'button', class: 'bringt-knopf', onclick: () => regelAendern(r, 'mach') }, "Ich mach's")
        : r.zustaendig === ich ? el('button', { type: 'button', class: 'text-knopf klein-text', onclick: () => regelAendern(r, 'nichtmehr') }, 'Doch nicht')
        : el('button', { type: 'button', class: 'text-knopf klein-text', disabled: schonErinnert(r.aufgabe, r.zustaendig),
            onclick: () => erinnere(r.aufgabe, [r.zustaendig], { id: r.offenId }) }, schonErinnert(r.aufgabe, r.zustaendig) ? 'erinnert ✓' : 'Erinnern')];
    return el('li', { class: 'putz-zeile ampel-' + r.ampel }, knopf,
      el('span', { class: 'putz-text' }, el('span', { class: 'name' }, r.aufgabe, el('span', { class: 'putz-wer' }, ' · ' + wer_)),
        el('span', { class: 'klein' }, r.rhythmus + ' · fällig seit ' + ttmm(r.faellig) + ' · ' + zuletztText(r.zuletzt)),
        el('span', { class: 'putz-aktionen' }, ...aktionen)));
  }
  // Übersicht „Regelmäßig“ (zugeklappt): alle mit Rhythmus, nächstem Termin und „zuletzt“. Früher erledigt? „Heute gemacht“.
  let regelOffen = false;
  function regelUebersicht(liste) {
    return liste.map(r => el('li', { class: 'regel-zeile' },
      el('span', { class: 'putz-text' }, el('span', { class: 'name' }, r.aufgabe),
        el('span', { class: 'klein' }, r.rhythmus + ' · ' + (r.istFaellig ? 'fällig seit ' + ttmm(r.faellig) : (r.zuletzt ? 'wieder am ' : 'zum ersten Mal am ') + ttmm(r.faellig)) + ' · ' + zuletztText(r.zuletzt))),
      r.istFaellig ? null : el('button', { type: 'button', class: 'text-knopf klein-text', onclick: (ev) => regelAendern(r, 'erledigt', ev.currentTarget) }, 'Heute gemacht')));
  }
  // Schnell-Knöpfe ohne Rhythmus (Altglas, Pfandflaschen): ein Tipp trägt sie als Special-Aufgabe ein
  function zeichneSpecialSchnell() {
    const offen = (n) => zustand.putz.some(x => x.art === 'Zusatz' && x.status !== 'erledigt' && x.aufgabe === n);
    $('special-schnell').replaceChildren(...WG.SPECIAL_SCHNELL.map(n => el('button', { type: 'button', class: 'chip schnell-chip', disabled: offen(n),
      onclick: () => { neueZusatzaufgabe(n); status('special-status', '„' + n + '“ steht jetzt in der Liste – jede:r kann es übernehmen.', 'gut'); } }, offen(n) ? n + ' ✓' : '+ ' + n)));
    $('special-schnell-zuletzt').textContent = WG.SPECIAL_SCHNELL.map(n => {
      const z = WG.zuletztErledigt(zustand.putz, 'Zusatz', n);
      return n.split(' ')[0] + ': ' + (z ? wer(z.erledigtVon || '?') + ' am ' + ttmm(WG.tagKey(z.erledigtAm)) : 'noch nie');
    }).join(' · ');
  }
  // Checkliste unter einer Hauptaufgabe (Sieb unter Küche, Duschabfluss unter Bad), pro Runde
  function checkTeil(h) {
    const punkte = WG.PUTZ_CHECKLISTE[h.aufgabe];
    if (!punkte || !punkte.length) return null;
    const fertig = WG.putzCheckliste(zustand.putz, h.aufgabe, h.woche);
    return el('span', { class: 'putz-check' }, ...punkte.map(p => {
      const e = fertig[p];
      return el('button', { type: 'button', class: 'check-knopf' + (e ? ' an' : ''), 'aria-pressed': String(!!e),
        'aria-label': p + (e ? ' – Haken rausnehmen' : ' abhaken'),
        onclick: () => putzAendern({ op: 'check', aufgabe: h.aufgabe, woche: h.woche, punkt: p, erledigt: !e }, () => {
          let z = zustand.putz.find(x => x.art === 'Check' && x.aufgabe === h.aufgabe && x.woche === h.woche && x.notiz === p);
          if (!z) { z = { id: 'neu' + Date.now(), art: 'Check', aufgabe: h.aufgabe, woche: h.woche, notiz: p }; zustand.putz.push(z); }
          z.status = e ? 'offen' : 'erledigt'; z.erledigtVon = e ? '' : zustand.einstellungen.ich; z.erledigtAm = e ? '' : jetztText();
        }) }, el('span', { class: 'check-kasten', 'aria-hidden': 'true' }, e ? '✓' : ''), p + (e ? ' · ' + wer(e.erledigtVon || '?') : ''));
    }));
  }
  // „Erinnern“: erscheint bei der Person unter „Für dich“, höchstens 1× am Tag pro Aufgabe
  function schonErinnert(aufgabe, an) {
    const heute = heuteKey(), ich = zustand.einstellungen.ich;
    return zustand.putz.some(x => x.art === 'Erinnerung' && x.eingetragenVon === ich && x.zustaendig === an && x.aufgabe === aufgabe && WG.tagKey(x.erstellt) === heute);
  }
  function erinnere(aufgabe, an, bezug) {
    const ich = zustand.einstellungen.ich;
    for (const p of an.filter(p => p !== ich && !schonErinnert(aufgabe, p))) {
      putzAendern({ op: 'erinnern', aufgabe, an: p, woche: bezug.woche || '', bezug: bezug.id || '' }, () => {
        zustand.putz.push({ id: 'neu' + Date.now() + p, art: 'Erinnerung', aufgabe, zustaendig: p, woche: bezug.woche || '', notiz: bezug.id || '', eingetragenVon: ich, erstellt: jetztText() });
      });
    }
    status(bezug.id ? 'special-status' : 'putz-status', 'Erinnert ✓ – ' + an.filter(p => p !== ich).join(' und ') + ' sieht es jetzt unter „Für dich“.', 'gut');
  }
  // Tausch (seit 4.10): jede:r kann die eigene offene Aufgabe anbieten – an alle oder direkt an eine Person – bis die Runde rot wird.
  // Bei „an alle“ gilt: wer zuerst tippt. Direkt angeboten kann die Person annehmen oder ablehnen (dann bleibt die Aufgabe bei dir).
  function putzTausch(h, aktion, an) {
    const ich = zustand.einstellungen.ich;
    const daten = { op: 'tausch', aktion, aufgabe: h.aufgabe, woche: h.woche };
    if (aktion === 'anbieten' && an) daten.an = an;
    putzAendern(daten, () => {
      if (aktion === 'anbieten') {
        zustand.putz = zustand.putz.filter(x => !(x.art === 'Tausch' && x.woche === h.woche && x.aufgabe === h.aufgabe && (x.status === 'abgelehnt' || x.status === 'offen')));
        zustand.putz.push({ id: 'neu' + Date.now(), art: 'Tausch', aufgabe: h.aufgabe, woche: h.woche, eingetragenVon: ich, notiz: an || '', status: 'offen', erstellt: jetztText() });
      } else if (h.angebot) {
        const t = zustand.putz.find(x => x.art === 'Tausch' && x.woche === h.woche && x.aufgabe === h.aufgabe && x.status === 'offen');
        if (t && aktion === 'annehmen') { t.status = 'angenommen'; t.zustaendig = ich; }
        if (t && aktion === 'ablehnen') { t.status = 'abgelehnt'; t.zustaendig = ich; }
        if (t && aktion === 'zurueck') zustand.putz = zustand.putz.filter(x => x !== t);
      }
    });
    status('putz-status', aktion === 'anbieten' ? (an ? 'Angeboten ✓ – ' + an + ' sieht es unter „Für dich“.' : 'Angeboten ✓ – die anderen sehen es unter „Für dich“.')
      : aktion === 'annehmen' ? 'Getauscht ✓ – nur für diese Runde.' : aktion === 'ablehnen' ? 'Abgelehnt ✓ – ' + h.person + ' bekommt Bescheid.' : '', 'gut');
  }
  // eigene Aufgabe in derselben Runde, die man gegen ein Angebot tauschen könnte
  function meineTauschAufgabe(h) {
    const ich = zustand.einstellungen.ich;
    if (!h.angebot || h.person === ich) return null;
    if (h.angebot.notiz && h.angebot.notiz !== ich) return null;   // direkt an jemand anderen angeboten
    return WG.putzHaupt(zustand.putz, zustand.haushalt, heuteKey()).find(y => y.woche === h.woche && y.person === ich && !y.erledigt && !y.getauschtMit && !y.weg) || null;
  }
  // „die ganze Runde weg“ / „in dieser Runde 9 von 10 Tagen weg“ – die Zahl gilt nur für die 10-Tage-Runde, nicht für die ganze Reise
  function wegText(h) { return h.tageWeg >= WG.PUTZ_TAGE ? 'die ganze Runde weg' : 'in dieser Runde ' + h.tageWeg + ' von ' + WG.PUTZ_TAGE + ' Tagen weg'; }
  function tauschTeil(h) {
    const ich = zustand.einstellungen.ich;
    if (h.erledigt) return null;
    const andere = WG.PERSONEN.filter(p => p !== ich);
    if (h.person === ich && h.angebot) return el('span', { class: 'putz-aktionen' }, el('span', { class: 'klein' }, icon('tausch'), 'zum Tausch angeboten' + (h.angebot.notiz ? ' an ' + h.angebot.notiz : ' an alle')),
      el('button', { type: 'button', class: 'text-knopf klein-text', onclick: () => putzTausch(h, 'zurueck') }, 'zurücknehmen'));
    if (h.person === ich && h.tauschbar) return el('span', { class: 'putz-aktionen' },
      h.absage ? el('span', { class: 'klein' }, icon('tausch'), h.absage.zustaendig + ' hat abgelehnt') : null,
      el('span', { class: 'klein' }, 'Zum Tausch anbieten:'),
      el('button', { type: 'button', class: 'bringt-knopf', onclick: () => putzTausch(h, 'anbieten') }, 'an alle'),
      ...andere.map(p => el('button', { type: 'button', class: 'bringt-knopf', onclick: () => putzTausch(h, 'anbieten', p) }, 'an ' + p)),
      h.tageWeg >= 4 ? el('span', { class: 'klein' }, 'du bist ' + wegText(h)) : null);
    if (h.angebot && h.angebot.notiz && h.angebot.notiz !== ich) return null;   // direkt an jemand anderen
    const meine = meineTauschAufgabe(h);
    const direkt = !!(h.angebot && h.angebot.notiz === ich);
    const ablehnen = direkt ? el('button', { type: 'button', class: 'text-knopf klein-text', onclick: () => putzTausch(h, 'ablehnen') }, 'Ablehnen') : null;
    if (meine) return el('span', { class: 'putz-aktionen' }, el('span', { class: 'klein' }, icon('tausch'), h.person + (direkt ? ' bietet es dir zum Tausch an' : ' bietet es zum Tausch an')),
      el('button', { type: 'button', class: 'bringt-knopf', onclick: () => putzTausch(h, 'annehmen') }, 'Gegen ' + meine.aufgabe + ' tauschen'), ablehnen);
    if (h.angebot) return el('span', { class: 'putz-aktionen' }, el('span', { class: 'klein' }, icon('tausch'), h.person + (direkt ? ' bietet es dir zum Tausch an – du hast gerade nichts zum Tauschen' : ' bietet es zum Tausch an')), ablehnen);
    return null;
  }
  function fristText(h) {
    const frist = WG.tagPlus(h.start, 8);
    if (h.erledigt) return 'erledigt von ' + (h.erledigtVon === zustand.einstellungen.ich ? 'dir' : h.erledigtVon || '?');
    if (h.ampel.tag <= 0) return 'ab ' + kurzDatum(h.start);
    if (h.ampel.farbe === 'rot') return 'überfällig seit ' + kurzDatum(WG.tagPlus(h.start, 9));
    return (h.ampel.farbe === 'gelb' ? 'bald fällig – bis ' : 'bis ') + kurzDatum(frist);
  }
  function wer(p) { return p === zustand.einstellungen.ich ? 'du' : p; }
  function werDir(p) { return p === zustand.einstellungen.ich ? 'dir' : p; }
  // Teilweise erledigt (seit 4.10): halber Haken + kurze Notiz, was noch fehlt. Die Aufgabe bleibt offen, die Ampel läuft weiter.
  const teilOffen = new Set();
  function putzTeilweise(h, ja, notiz) {
    const ich = zustand.einstellungen.ich;
    putzAendern({ op: 'haupt', aufgabe: h.aufgabe, woche: h.woche, erledigt: false, teilweise: ja, notiz: ja ? notiz : '', zustaendig: h.person }, () => {
      let e = zustand.putz.find(x => x.art === 'Haupt' && x.aufgabe === h.aufgabe && x.woche === h.woche);
      if (!e) { e = { id: 'neu' + Date.now(), art: 'Haupt', aufgabe: h.aufgabe, woche: h.woche, zustaendig: h.person }; zustand.putz.push(e); }
      e.status = ja ? 'teilweise' : 'offen'; e.notiz = ja ? notiz : '';
      e.erledigtVon = ja ? ich : ''; e.erledigtAm = ja ? jetztText() : '';
    });
    teilOffen.delete(h.woche + h.aufgabe);
    zeichnePutz();
    status('putz-status', ja ? 'Teilweise erledigt ✓ – die anderen sehen es.' : '', 'gut');
  }
  function teilTeil(h) {
    if (h.erledigt) return null;
    const ich = zustand.einstellungen.ich, schluessel = h.woche + h.aufgabe;
    const darf = h.fuer.includes(ich);
    const info = h.teilweise ? el('span', { class: 'klein' }, 'teilweise erledigt von ' + werDir(h.teilVon || '?') + (h.teilNotiz ? ' · noch offen: ' + h.teilNotiz : '')) : null;
    if (!darf) return info;
    if (!teilOffen.has(schluessel)) return el('span', { class: 'putz-aktionen' }, info,
      el('button', { type: 'button', class: 'text-knopf klein-text', onclick: () => {
        teilOffen.add(schluessel); zeichnePutz();
        const feld = document.querySelector('[data-teil="' + schluessel.replace(/"/g, '') + '"]'); if (feld) feld.focus();
      } }, h.teilweise ? 'Notiz ändern' : 'Teilweise erledigt'));
    const eingabe = el('input', { type: 'text', class: 'teil-eingabe', maxlength: '80', value: h.teilNotiz || '', placeholder: 'Was fehlt noch? (z. B. Boden)',
      'aria-label': 'Was fehlt noch?', 'data-teil': schluessel.replace(/"/g, '') });
    return el('span', { class: 'putz-aktionen teil-form' }, eingabe,
      el('button', { type: 'button', class: 'bringt-knopf', onclick: () => putzTeilweise(h, true, eingabe.value.trim().slice(0, 80)) }, 'Speichern'),
      h.teilweise ? el('button', { type: 'button', class: 'text-knopf klein-text', onclick: () => putzTeilweise(h, false, '') }, 'Zurücksetzen') : null,
      el('button', { type: 'button', class: 'text-knopf klein-text', onclick: () => { teilOffen.delete(schluessel); zeichnePutz(); } }, 'Abbrechen'));
  }
  function hauptZeile(h) {
    const ich = zustand.einstellungen.ich;
    const farbe = h.erledigt ? 'fertig' : h.ampel.farbe;
    const knopf = el('button', { type: 'button', class: 'putz-haken' + (h.erledigt ? ' an' : h.teilweise ? ' halb' : ''), 'aria-pressed': String(h.erledigt),
      'aria-label': h.aufgabe + (h.erledigt ? ' – Haken rausnehmen' : h.teilweise ? ' ist teilweise erledigt – antippen: ganz erledigt' : ' als erledigt abhaken'), onclick: (ev) => hakeHauptAb(h, ev.currentTarget) }, h.erledigt ? '✓' : '');
    const zust = h.weg ? h.person + ' ist ' + wegText(h) + ' – ' + h.fuer.map(wer).join(' & ') + ' teilen es auf'
      : wer(h.person) + (h.getauschtMit ? ' (getauscht mit ' + (h.getauschtMit === zustand.einstellungen.ich ? 'dir' : h.getauschtMit) + ')' : '');
    const kannErinnern = !h.erledigt && h.ampel.tag > 0 && !h.fuer.includes(ich);
    const erinnert = h.fuer.every(p => p === ich || schonErinnert(h.aufgabe, p));
    return el('li', { class: 'putz-zeile ampel-' + farbe + (h.fuer.includes(ich) ? ' meins' : '') }, knopf,
      el('span', { class: 'putz-text' }, el('span', { class: 'name' }, h.aufgabe, el('span', { class: 'putz-wer' }, ' · ' + zust)),
        el('span', { class: 'klein' }, (h.aktuell ? '' : 'Runde ab ' + kurzDatum(h.start) + ' · ') + fristText(h)),
        checkTeil(h), teilTeil(h), tauschTeil(h)),
      kannErinnern ? el('button', { type: 'button', class: 'text-knopf klein-text', disabled: erinnert,
        onclick: () => erinnere(h.aufgabe, h.fuer, { woche: h.woche }) }, erinnert ? 'erinnert ✓' : 'Erinnern') : null);
  }
  function zusatzZeile(x) {
    const ich = zustand.einstellungen.ich;
    const fertig = x.status === 'erledigt';
    const ampel = ['grün', 'gelb', 'rot'].includes(x.ampel) ? x.ampel : 'grün';
    const knopf = el('button', { type: 'button', class: 'putz-haken' + (fertig ? ' an' : ''), 'aria-pressed': String(fertig),
      'aria-label': x.aufgabe + (fertig ? ' – Haken rausnehmen' : ' als erledigt abhaken'),
      onclick: (ev) => aendereZusatz(x, 'status', fertig ? 'offen' : 'erledigt', ev.currentTarget) }, fertig ? '✓' : '');
    const unter = fertig ? 'erledigt von ' + werDir(x.erledigtVon || '?')
      : (x.zustaendig ? (x.zustaendig === ich ? 'du machst es' : x.zustaendig + ' macht es') : 'noch frei · eingetragen von ' + werDir(x.eingetragenVon || '?'))
        + (WG.SPECIAL_SCHNELL.includes(x.aufgabe) ? ' · ' + zuletztSchnell(x.aufgabe) : '')
        + (x.aufgabe === 'Pfandflaschen wegbringen' ? ' · das Pfand behält, wer es wegbringt' : '');
    const aktionen = fertig ? [] : [
      !x.zustaendig ? el('button', { type: 'button', class: 'bringt-knopf', onclick: () => aendereZusatz(x, 'zustaendig', true) }, "Ich mach's")
        : x.zustaendig === ich ? el('button', { type: 'button', class: 'text-knopf klein-text', onclick: () => aendereZusatz(x, 'zustaendig', false) }, 'Doch nicht') : null,
      el('button', { type: 'button', class: 'ampel-knopf ampel-' + ampel, 'aria-label': 'Ampel: ' + ampel + ' – antippen zum Ändern',
        onclick: () => aendereZusatz(x, 'ampel', AMPEL_NAECHSTE[ampel]) }, { 'grün': 'hat Zeit', gelb: 'wird dringend', rot: 'dringend' }[ampel]),
      x.zustaendig && x.zustaendig !== ich ? el('button', { type: 'button', class: 'text-knopf klein-text', disabled: schonErinnert(x.aufgabe, x.zustaendig),
        onclick: () => erinnere(x.aufgabe, [x.zustaendig], { id: x.id }) }, schonErinnert(x.aufgabe, x.zustaendig) ? 'erinnert ✓' : 'Erinnern') : null];
    return el('li', { class: 'putz-zeile ampel-' + (fertig ? 'fertig' : ampel) }, knopf,
      el('span', { class: 'putz-text' }, el('span', { class: 'name' }, x.aufgabe), el('span', { class: 'klein' }, unter),
        aktionen.some(Boolean) ? el('span', { class: 'putz-aktionen' }, ...aktionen) : null),
      el('button', { type: 'button', class: 'weg-knopf', 'aria-label': '„' + x.aufgabe + '“ löschen', onclick: () => {
        aendereZusatz(x, 'status', 'gelöscht');
        $('special-status').replaceChildren('„' + x.aufgabe + '“ gelöscht. ', el('button', { type: 'button', class: 'text-knopf',
          onclick: () => { status('special-status', ''); putzAendern({ op: 'zusatz', id: x.id, feld: 'status', wert: 'offen' }, () => { zustand.putz.push({ ...x, status: 'offen' }); }); } }, 'Rückgängig'));
        $('special-status').className = 'status';
      } }, '×'));
  }
  function zuletztSchnell(n) {
    const z = WG.zuletztErledigt(zustand.putz, 'Zusatz', n);
    return z ? 'zuletzt: ' + wer(z.erledigtVon || '?') + ' am ' + ttmm(WG.tagKey(z.erledigtAm)) : 'noch nie erledigt';
  }
  const AMPEL_RANG = { rot: 0, gelb: 1, 'grün': 2 };
  function zeichnePutz() {
    if (!$('putz-karte')) return;
    const heute = heuteKey();
    if (!putzOk) {
      $('putz-woche').textContent = '';
      $('putz-haupt').replaceChildren(el('li', { class: 'leer' }, 'Der Putzplan braucht das neue Apps Script (4.5). Sobald Levi es eingespielt hat, geht es hier los.'));
      $('putz-alt-bereich').hidden = true; $('putz-zusatz').replaceChildren(); $('putz-serie').textContent = '';
      $('special-form').hidden = true; $('special-schnell-bereich').hidden = true; $('regel-karte').hidden = true;
      $('putz-zusatz').replaceChildren(el('li', { class: 'leer' }, 'Kommt mit dem neuen Apps Script (4.5).'));
      return;
    }
    $('special-form').hidden = false; $('special-schnell-bereich').hidden = false; $('regel-karte').hidden = false;
    const haupt = WG.putzHaupt(zustand.putz, zustand.haushalt, heute);
    const aktuell = haupt.filter(h => h.aktuell), alt = haupt.filter(h => !h.aktuell);
    const start = WG.rundenStart(heute);
    $('putz-woche').textContent = (heute < WG.PUTZ_START ? 'Erste Runde · ' : 'Diese Runde · ') + kurzDatum(start) + '–' + kurzDatum(WG.tagPlus(start, WG.PUTZ_TAGE - 1));
    $('putz-haupt').replaceChildren(...aktuell.map(hauptZeile));
    $('putz-alt-bereich').hidden = !alt.length;
    $('putz-alt').replaceChildren(...alt.map(hauptZeile));
    const zusatz = zustand.putz.filter(x => x.art === 'Zusatz' && x.alt !== 'ja');
    const regeln = WG.specialRegelmaessig(zustand.putz, heute);
    // offene Special-Aufgaben + fällige wiederkehrende, dringende zuerst
    const offen = [...zusatz.filter(x => x.status !== 'erledigt').map(x => ({ x, ampel: x.ampel, zeit: WG.zeitSchluessel(x.erstellt) })),
      ...regeln.filter(r => r.istFaellig).map(r => ({ r, ampel: r.ampel, zeit: r.faellig }))]
      .sort((a, b) => (AMPEL_RANG[a.ampel] ?? 2) - (AMPEL_RANG[b.ampel] ?? 2) || String(a.zeit).localeCompare(String(b.zeit)));
    const fertig = zusatz.filter(x => x.status === 'erledigt').sort((a, b) => WG.zeitSchluessel(b.erledigtAm).localeCompare(WG.zeitSchluessel(a.erledigtAm))).slice(0, 5);
    $('putz-zusatz').replaceChildren(...(offen.length || fertig.length ? [...offen.map(o => o.r ? regelZeile(o.r) : zusatzZeile(o.x)), ...fertig.map(zusatzZeile)]
      : [el('li', { class: 'leer' }, 'Gerade nichts offen. Trag oben ein, was extra anfällt – jede:r kann es übernehmen. Regelmäßiges taucht von allein wieder auf.')]));
    zeichneSpecialSchnell();
    const bald = regeln.filter(r => !r.istFaellig).sort((a, b) => a.faellig.localeCompare(b.faellig))[0];
    $('regel-kurz').textContent = bald ? 'als Nächstes: ' + bald.aufgabe + ' am ' + ttmm(bald.faellig) : regeln.length + ' Aufgaben';
    $('regel-bereich').hidden = !regelOffen;
    $('regel-umschalten').setAttribute('aria-expanded', String(regelOffen));
    $('regel-liste').replaceChildren(...regelUebersicht(regeln));
    const serie = WG.putzSerie(zustand.putz, heute);
    $('putz-serie').replaceChildren(...[].concat(serieMitIcon(serie)));
  }
  function serieText(n) { return n ? n + (n === 1 ? ' saubere Runde' : ' saubere Runden in Folge') : ''; }
  function serieMitIcon(n) { return n ? [icon('flamme'), serieText(n)] : ''; }
  // Startseite: „Du bist dran: …“ in „Diese Woche“
  function meinPutzdienst() {
    if (!putzOk || !zustand.einstellungen.ich) return null;
    const ich = zustand.einstellungen.ich;
    const meine = WG.putzHaupt(zustand.putz || [], zustand.haushalt, heuteKey()).filter(h => h.aktuell && h.fuer.includes(ich));
    if (!meine.length) return null;
    const offen = meine.filter(h => !h.erledigt);
    return el('li', {}, el('span', {}, icon('funkeln'), el('strong', {}, 'Du bist dran:'), ' ' + meine.map(h => h.aufgabe).join(' + ')),
      el('span', { class: 'klein' + (offen.some(h => h.ampel.farbe !== 'grün') ? ' offen' : '') }, offen.length ? fristText(offen[0]) : 'erledigt ✓'));
  }
  // Für dich: Erinnerungen an mich, eigene gelbe/rote Aufgaben, rote Zusatzaufgaben
  function putzFuerDich() {
    if (!putzOk || !zustand.einstellungen.ich) return [];
    const ich = zustand.einstellungen.ich, heute = heuteKey();
    const haupt = WG.putzHaupt(zustand.putz, zustand.haushalt, heute);
    const punkte = [], gezeigt = new Set();
    const zeile = (text, knopfText, aktion) => el('div', { class: 'fuer-dich-frage' }, el('p', {}, text),
      el('button', { type: 'button', class: 'hell-knopf', onclick: (ev) => aktion(ev.currentTarget) }, knopfText));
    for (const r of zustand.putz.filter(x => x.art === 'Erinnerung' && x.zustaendig === ich && WG.tagKey(x.erstellt) >= WG.tagPlus(heute, -1))) {
      const h = r.woche ? haupt.find(y => y.aufgabe === r.aufgabe && y.woche === r.woche && !y.erledigt) : null;
      const z = r.notiz ? zustand.putz.find(y => y.id === r.notiz && y.status !== 'erledigt') : null;
      if (z && z.art === 'Regelmäßig') {
        const rs = regelStand(z.aufgabe);
        if (!rs || gezeigt.has(z.id)) continue;
        gezeigt.add(z.id);
        punkte.push(zeile([icon('glocke'), el('strong', {}, r.eingetragenVon + ' erinnert dich: ' + r.aufgabe)], 'Erledigt ✓', (k) => regelAendern(rs, 'erledigt', k)));
        continue;
      }
      const schluessel = h ? h.woche + h.aufgabe : z ? z.id : '';
      if (!schluessel || gezeigt.has(schluessel)) continue;
      gezeigt.add(schluessel);
      punkte.push(zeile([icon('glocke'), el('strong', {}, r.eingetragenVon + ' erinnert dich: ' + r.aufgabe)], 'Erledigt ✓',
        (k) => h ? hakeHauptAb(h, k) : aendereZusatz(z, 'status', 'erledigt', k)));
    }
    for (const h of haupt.filter(y => !y.erledigt && y.fuer.includes(ich) && y.ampel.farbe !== 'grün')) {
      if (gezeigt.has(h.woche + h.aufgabe)) continue;
      gezeigt.add(h.woche + h.aufgabe);
      punkte.push(zeile([ampelPunkt(h.ampel.farbe === 'rot' ? 'rot' : 'gelb'), el('strong', {}, h.aufgabe), ' – ' + fristText(h)], 'Erledigt ✓', (k) => hakeHauptAb(h, k)));
    }
    for (const h of haupt.filter(y => y.aktuell && y.angebot && y.person !== ich)) {
      const meine = meineTauschAufgabe(h);
      if (!meine) continue;
      punkte.push(zeile([icon('tausch'), el('strong', {}, h.person + (h.angebot.notiz ? ' bietet dir ' : ' bietet ') + h.aufgabe + ' zum Tausch an'), (h.tageWeg >= 4 ? ' (ist ' + wegText(h) + ')' : '') + '. Du machst dann ' + h.aufgabe + ', ' + h.person + ' macht ' + meine.aufgabe + '.'],
        'Tauschen', () => putzTausch(h, 'annehmen')));
    }
    for (const z of zustand.putz.filter(y => y.art === 'Zusatz' && y.status !== 'erledigt' && y.ampel === 'rot' && (!y.zustaendig || y.zustaendig === ich))) {
      if (gezeigt.has(z.id)) continue;
      punkte.push(zeile([ampelPunkt('rot'), el('strong', {}, 'Dringend: ' + z.aufgabe)], z.zustaendig ? 'Erledigt ✓' : "Ich mach's",
        (k) => z.zustaendig ? aendereZusatz(z, 'status', 'erledigt', k) : aendereZusatz(z, 'zustaendig', true)));
    }
    for (const r of WG.specialRegelmaessig(zustand.putz, heute).filter(y => y.ampel === 'rot' && (!y.zustaendig || y.zustaendig === ich))) {
      if (gezeigt.has(r.offenId)) continue;
      punkte.push(zeile([ampelPunkt('rot'), el('strong', {}, 'Dringend: ' + r.aufgabe), ' – fällig seit ' + ttmm(r.faellig) + ', ' + zuletztText(r.zuletzt)],
        r.zustaendig ? 'Erledigt ✓' : "Ich mach's", (k) => regelAendern(r, r.zustaendig ? 'erledigt' : 'mach', k)));
    }
    return punkte;
  }
  // Konfetti beim Abhaken (Flieder/Pflaume): Explosion am Kreis + Regen über den ganzen Bildschirm.
  // stark = saubere Runde geschafft → noch mehr. Ohne Animation bei „Bewegung reduzieren“.
  function konfetti(von, stark) {
    try {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const r = von && typeof von.left === 'number' && (von.width || von.height) ? von : { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
      const farben = ['#7b3f6b', '#c4a9bc', '#5d3757', '#f0c95a', '#e7a6c8', '#9fd8b9', '#ffffff', '#ff9f7a'];
      const form = (t, i) => { const f = i % 3; t.style.width = (f === 2 ? 8 : 6 + Math.random() * 6) + 'px'; t.style.height = (f === 2 ? 8 : 10 + Math.random() * 8) + 'px'; if (f === 2) t.style.borderRadius = '50%'; };
      // Explosion
      const box = el('div', { class: 'konfetti', 'aria-hidden': 'true' });
      box.style.left = (r.left + r.width / 2) + 'px'; box.style.top = (r.top + r.height / 2) + 'px';
      const n1 = stark ? 180 : 110;
      for (let i = 0; i < n1; i++) {
        const t = el('span');
        const w = Math.random() * Math.PI * 2, weit = 60 + Math.random() * (stark ? 320 : 230);
        t.style.setProperty('--dx', Math.round(Math.cos(w) * weit) + 'px');
        t.style.setProperty('--dy', Math.round(Math.sin(w) * weit - 80) + 'px');
        t.style.setProperty('--dr', Math.round(Math.random() * 1080 - 540) + 'deg');
        t.style.background = farben[i % farben.length];
        t.style.animationDuration = (1000 + Math.random() * 700) + 'ms';
        t.style.animationDelay = Math.round(Math.random() * 120) + 'ms';
        form(t, i);
        box.append(t);
      }
      // Regen von oben
      const regen = el('div', { class: 'konfetti-regen', 'aria-hidden': 'true' });
      const n2 = stark ? 320 : 170;
      for (let i = 0; i < n2; i++) {
        const t = el('i');
        t.style.left = (Math.random() * 100) + '%';
        t.style.setProperty('--sx', Math.round(Math.random() * 160 - 80) + 'px');
        t.style.setProperty('--dr', Math.round(Math.random() * 1440 - 720) + 'deg');
        t.style.background = farben[(i + 3) % farben.length];
        t.style.animationDuration = (1800 + Math.random() * 1700) + 'ms';
        t.style.animationDelay = Math.round(Math.random() * (stark ? 1400 : 900)) + 'ms';
        form(t, i);
        regen.append(t);
      }
      document.body.append(box, regen);
      setTimeout(() => { box.remove(); regen.remove(); }, stark ? 5200 : 4600);
    } catch (e) { /* egal */ }
  }
  // Pop-up beim Öffnen der App: eigene gelbe oder rote Hauptaufgabe. „Später“ = heute nicht mehr.
  const POPUP_SPAETER = 'wgtool-popup-spaeter';
  let popupFaellig = true, popupAufgabe = null, verstecktSeit = 0;
  function pruefePopup() {
    if (!popupFaellig || !putzOk || !zustand.einstellungen.ich || !$('popup').hidden) return;
    popupFaellig = false;
    const ich = zustand.einstellungen.ich, heute = heuteKey(), spaeter = lade(POPUP_SPAETER) || {};
    const h = WG.putzHaupt(zustand.putz, zustand.haushalt, heute)
      .filter(y => !y.erledigt && y.fuer.includes(ich) && y.ampel.farbe !== 'grün' && spaeter[y.woche + y.aufgabe] !== heute)
      .sort((a, b) => (a.ampel.farbe === 'rot' ? 0 : 1) - (b.ampel.farbe === 'rot' ? 0 : 1))[0];
    if (!h) return;
    popupAufgabe = h;
    $('popup-titel').replaceChildren(ampelPunkt(h.ampel.farbe === 'rot' ? 'rot' : 'gelb'), h.ampel.farbe === 'rot' ? 'Du bist dran – überfällig' : 'Du bist dran – bald fällig');
    $('popup-text').textContent = h.aufgabe + (h.weg ? ' (mit ' + h.fuer.filter(p => p !== ich).join(' & ') + ' zusammen)' : '') + ' – '
      + (h.ampel.farbe === 'rot' ? fristText(h) : 'bis ' + kurzDatum(WG.tagPlus(h.start, 8)));
    $('popup').hidden = false;
    $('popup-ok').focus();
  }
  function schliessePopup() { $('popup').hidden = true; popupAufgabe = null; }
  $('popup-ok').addEventListener('click', (ev) => { const h = popupAufgabe; schliessePopup(); if (h && !h.erledigt) hakeHauptAb(h, ev.currentTarget); });
  $('popup-spaeter').addEventListener('click', () => {
    const h = popupAufgabe, sp = lade(POPUP_SPAETER) || {};
    if (h) { sp[h.woche + h.aufgabe] = heuteKey(); sichere(POPUP_SPAETER, sp); }
    schliessePopup();
  });
  // Wieder geöffnet nach mehr als 30 Minuten im Hintergrund = wie neu geöffnet
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { verstecktSeit = Date.now(); return; }
    if (verstecktSeit && Date.now() - verstecktSeit > 30 * 60 * 1000 && eingerichtet()) { popupFaellig = true; ladePutz(); }
  });
  $('regel-umschalten').addEventListener('click', () => { regelOffen = !regelOffen; zeichnePutz(); });
  $('special-form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    neueZusatzaufgabe($('special-feld').value);
    $('special-feld').value = '';
  });

  // ---------- Navigation ----------
  // Wischen vom linken Bildschirmrand nach rechts = Zurück (wie in iPhone-Apps)
  let wisch = null;
  const pfeil = () => $('wisch-pfeil');
  function wischEnde() { wisch = null; pfeil().style.opacity = '0'; pfeil().style.transform = 'translate(-60px, -50%)'; }
  document.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    wisch = e.touches.length === 1 && t.clientX < 30 && !$('zurueck').hidden ? { x: t.clientX, y: t.clientY, dx: 0 } : null;
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (!wisch) return;
    const t = e.touches[0];
    wisch.dx = t.clientX - wisch.x;
    const dy = Math.abs(t.clientY - wisch.y);
    if (dy > 50 && dy > wisch.dx) return wischEnde();   // eher nach oben/unten gescrollt
    const weg = Math.max(0, Math.min(wisch.dx, 100));
    pfeil().style.opacity = String(Math.min(1, weg / 70));
    pfeil().style.transform = 'translate(' + (weg - 60) + 'px, -50%)';
    pfeil().classList.toggle('bereit', wisch.dx > 80);
  }, { passive: true });
  document.addEventListener('touchend', () => {
    const zurueck = wisch && wisch.dx > 80;
    wischEnde();
    if (zurueck && !$('zurueck').hidden) $('zurueck').click();
  });
  document.addEventListener('touchcancel', wischEnde);
  $('neuer-bon').addEventListener('click', neuerBon);
  $('einstellungen-knopf').addEventListener('click', zeigeEinrichtung);
  $('zurueck').addEventListener('click', () => {
    if (!$('ansicht-bon').hidden) sichereEntwurf(); // angefangene Bons bleiben als Entwurf erhalten
    const ziel = ELTERN[aktuelleAnsicht] || 'start';
    if (ziel === 'einrichtung') zeigeEinrichtung(); else oeffneBereich(ziel);
  });

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  // iPhone holt die App vom Home-Bildschirm oft nur aus dem Hintergrund, ohne neu zu laden.
  // Darum beim Öffnen prüfen, ob es eine neuere Version gibt, und einen Knopf zum Aktualisieren zeigen.
  async function pruefeUpdate() {
    try {
      const r = await fetch('logbuch.js?pruefen=' + Date.now(), { cache: 'no-store' });
      const m = (await r.text()).match(/version:\s*'([^']+)'/);
      const neu = m && m[1];
      if (!neu || !VERSION || vergleicheVersion(neu, VERSION) <= 0) return false;
      $('update-hinweis').replaceChildren(el('span', {}, 'Neue Version ' + neu + ' ist da'), el('span', { class: 'update-pille' }, 'Jetzt aktualisieren'));
      $('update-hinweis').hidden = false;
      return true;
    } catch (e) { return null; /* offline – egal */ }
  }
  $('update-suchen').addEventListener('click', async () => {
    $('update-ergebnis').textContent = 'suche …';
    const da = await pruefeUpdate();
    $('update-ergebnis').textContent = da ? 'Neue Version – oben antippen' : da === false ? 'Du hast die neueste ✓' : 'Gerade offline';
  });
  $('einst-produkte').addEventListener('click', oeffneProdukte);
  $('einst-infos').addEventListener('click', () => {
    oeffneBereich('haushalt');
    setTimeout(() => { const k = $('infos-karte'); if (k) k.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 300);
  });
  $('update-hinweis').addEventListener('click', () => {
    if (!$('ansicht-bon').hidden) sichereEntwurf();   // angefangener Bon bleibt als Entwurf erhalten
    const neuLaden = () => location.reload();
    if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) {
      navigator.serviceWorker.getRegistration().then(r => r ? r.update().finally(neuLaden) : neuLaden()).catch(neuLaden);
    } else neuLaden();
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pruefeUpdate(); });
  pruefeUpdate();
  if (eingerichtet()) zeigeStart(); else {
    zeigeEinrichtung();
    if (einladungGeladen) status('verbindung-status', 'Einladung übernommen ✓ Wähl oben, wer du bist, und tipp auf „Verbinden und speichern“.', 'gut');
  }
})();
