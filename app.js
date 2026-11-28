/* WG Tool – Oberfläche */
(function () {
  'use strict';
  const WG = window.WG;
  const $ = (id) => document.getElementById(id);
  const SPEICHER = 'wgtool-einstellungen';
  const PRODUKTE_CACHE = 'wgtool-produkte';
  const ENTWUERFE = 'wgtool-entwuerfe';

  const zustand = {
    einstellungen: lade(SPEICHER) || { url: '', ich: '' },
    produkte: lade(PRODUKTE_CACHE) || [],
    verlauf: [],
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
  function status(id, text, art) { const s = $(id); s.textContent = text || ''; s.className = 'status' + (art ? ' ' + art : ''); }

  // ---------- Verbindung zum Google Sheet ----------
  async function hole(aktion) {
    const url = zustand.einstellungen.url + (zustand.einstellungen.url.includes('?') ? '&' : '?') + 'action=' + aktion;
    const r = await fetch(url, { redirect: 'follow' });
    const j = await r.json();
    if (!j.ok) throw new Error(j.fehler || 'Fehler vom Sheet');
    return j;
  }
  async function sende(daten) {
    const r = await fetch(zustand.einstellungen.url, { method: 'POST', body: JSON.stringify(daten), redirect: 'follow' });
    const j = await r.json();
    if (!j.ok) throw new Error(j.fehler || 'Fehler vom Sheet');
    return j;
  }
  async function ladeProdukte() {
    const j = await hole('produkte');
    zustand.produkte = j.produkte;
    sichere(PRODUKTE_CACHE, j.produkte);
  }

  // ---------- Ansichten ----------
  function zeige(name) {
    for (const s of document.querySelectorAll('.ansicht')) s.hidden = s.id !== 'ansicht-' + name;
    $('zurueck').hidden = name === 'start' || (name === 'einrichtung' && !eingerichtet());
    window.scrollTo(0, 0);
  }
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
  function zeigeEinrichtung() {
    ichAuswahl = zustand.einstellungen.ich ? [zustand.einstellungen.ich] : [];
    $('url-feld').value = zustand.einstellungen.url || '';
    const neuZeichnen = () => chips($('ich-auswahl'), WG.PERSONEN, ichAuswahl, false, (n) => { ichAuswahl = n; neuZeichnen(); });
    neuZeichnen();
    status('einrichtung-status', '');
    zeige('einrichtung');
  }
  $('einrichtung-speichern').addEventListener('click', async () => {
    const url = $('url-feld').value.trim();
    if (!ichAuswahl.length) return status('einrichtung-status', 'Bitte auswählen, wer du bist.', 'fehler');
    if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(url)) return status('einrichtung-status', 'Der Link muss mit https://script.google.com/ anfangen.', 'fehler');
    status('einrichtung-status', 'Verbinde mit der WG Einkaufsliste …');
    const vorher = zustand.einstellungen;
    zustand.einstellungen = { url, ich: ichAuswahl[0] };
    try {
      await ladeProdukte();
      sichere(SPEICHER, zustand.einstellungen);
      status('einrichtung-status', 'Verbunden: ' + zustand.produkte.length + ' Produkte geladen.', 'gut');
      setTimeout(zeigeStart, 700);
    } catch (e) {
      zustand.einstellungen = vorher;
      status('einrichtung-status', 'Keine Verbindung: ' + e.message, 'fehler');
    }
  });

  // ---------- Start ----------
  async function zeigeStart() {
    zeige('start');
    zeichneEntwuerfe();
    zeigeNeuHinweis();
    status('verlauf-status', 'Lade …');
    try {
      ladeProdukte().catch(() => {});
      const j = await hole('bons&limit=20');
      zustand.verlauf = j.bons;
      zeichneVerlauf();
      status('verlauf-status', j.bons.length ? '' : 'Noch keine Bons eingetragen.');
    } catch (e) {
      status('verlauf-status', 'Verlauf nicht erreichbar (' + e.message + ').', 'fehler');
    }
  }
  function zeichneVerlauf() {
    $('verlauf').replaceChildren(...zustand.verlauf.map(b => el('li', {},
      el('div', {}, el('strong', {}, (b['Laden'] || 'Bon') + ' · ' + (b['Datum'] || '')), ' – ', b['Gemeinsam'] || ''),
      el('div', { class: 'klein' }, 'bezahlt von ' + b['Bezahlt von'] + ' · geteilt mit ' + b['Geteilt mit'] + ' · je ' + b['Pro Person'])
    )));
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
  function zeichneEntwuerfe() {
    const liste = Object.values(ladeEntwuerfe()).sort((a, b) => b.geaendert - a.geaendert);
    $('entwuerfe-titel').hidden = !liste.length;
    $('entwuerfe').replaceChildren(...liste.map(d => {
      const r = WG.rechne(d.eintraege, d.geteilt, d.bonusCent);
      const zeit = new Date(d.geaendert).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
      return el('li', { class: 'entwurf' },
        el('button', { type: 'button', class: 'entwurf-oeffnen', onclick: () => oeffneEntwurf(d.id) },
          el('strong', {}, (d.laden || 'Bon') + (d.datum ? ' · ' + d.datum : '')),
          el('div', { class: 'klein' }, d.eintraege.length + ' Positionen · ' + (r.offen ? r.offen + ' offen · ' : '') + 'zuletzt ' + zeit)),
        el('button', { type: 'button', class: 'pos-weg', 'aria-label': 'Entwurf löschen',
          onclick: () => { if (confirm('Entwurf „' + (d.laden || 'Bon') + '“ löschen?')) { loescheEntwurf(d.id); zeichneEntwuerfe(); } } }, '×'));
    }));
  }
  function oeffneEntwurf(id) {
    const d = ladeEntwuerfe()[id];
    if (!d) return zeichneEntwuerfe();
    zustand.bon = d;
    $('text-eingabe').value = '';
    $('ocr-fortschritt').hidden = true;
    status('speicher-status', '');
    zeichneKopf();
    if (d.eintraege.length || d.laden) zeigeBonInhalt(); else $('bon-inhalt').hidden = true;
    zeige('bon');
  }

  // ---------- Bon ----------
  function neuerBon() {
    zustand.bon = { id: 'b' + Date.now().toString(36), zahler: [zustand.einstellungen.ich], geteilt: [], laden: '', datum: '', summeCent: null, bonusCent: 0, eintraege: [], gespeichert: false };
    $('bon-inhalt').hidden = true;
    $('foto-eingabe').value = '';
    $('text-eingabe').value = '';
    $('ocr-fortschritt').hidden = true;
    status('speicher-status', '');
    zeichneKopf();
    zeige('bon');
  }
  function zeichneKopf() {
    const b = zustand.bon;
    chips($('zahler-auswahl'), WG.PERSONEN, b.zahler, false, (n) => { b.zahler = n; zeichneKopf(); zeichneErgebnis(); });
    chips($('geteilt-auswahl'), WG.PERSONEN, b.geteilt, true, (n) => { b.geteilt = WG.PERSONEN.filter(p => n.includes(p)); zeichneKopf(); zeichneErgebnis(); });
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
        uebernimm(text);
      }
      const n = b.eintraege.length - vorher;
      meldung(n + ' Positionen gelesen – bitte kurz prüfen');
      if (ersatz) status('ocr-grund', 'Google-Texterkennung nicht erreichbar, deshalb ungenaue Ersatz-Erkennung. Grund: ' + grund, 'fehler');
      else status('ocr-grund', '');
      zeigeBonInhalt();
    } catch (e) {
      meldung('Fehler: ' + e.message);
    }
    ev.target.value = '';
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
    zeichnePositionen(); zeichneErgebnis();
  }
  $('laden-feld').addEventListener('input', (e) => { zustand.bon.laden = e.target.value.trim(); zeichneErgebnis(); });
  $('datum-feld').addEventListener('input', (e) => { zustand.bon.datum = e.target.value.trim(); zeichneErgebnis(); });
  $('summe-feld').addEventListener('input', (e) => { const c = WG.zuCent(e.target.value); zustand.bon.summeCent = isNaN(c) ? null : c; zeichneErgebnis(); });
  $('bonus-feld').addEventListener('input', (e) => { const c = WG.zuCent(e.target.value); zustand.bon.bonusCent = isNaN(c) ? 0 : Math.abs(c); zeichneErgebnis(); });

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
      const li = el('li', { class: 'pos ' + klasse + farbe }, el('div', { class: 'pos-kopf' }, name, preis, weg), info);
      if (!e.gehoertZu && e.regel === 'fragen') {
        const antw = (wert, text) => el('button', { type: 'button', class: 'chip' + (e.antwort === wert ? ' an' : ''),
          onclick: () => { e.antwort = e.antwort === wert ? null : wert; zeichnePositionen(); zeichneErgebnis(); } }, text);
        li.append(el('div', { class: 'antworten' }, antw('ich', 'Für mich'), antw('wg', 'Für die WG')));
        if (!e.produkt) {
          li.append(el('label', { class: 'haken' }, el('input', { type: 'checkbox', checked: e.merken,
            onchange: (ev) => { e.merken = ev.target.checked; } }), 'In der Produktliste merken'));
        }
      }
      if (!e.gehoertZu && geteilt === true && b.geteilt.length) li.append(aufteilung(e));
      return li;
    });
    $('positionen').replaceChildren(...liste);
    zeichneGeloeschte();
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
    $('kopieren').disabled = !!probleme.length;
  }

  function splitwiseText(b, r) {
    const titel = (b.laden || 'Einkauf') + ' ' + b.datum;
    return r.gruppen.map((g, i) => `${titel}${r.gruppen.length > 1 ? ' (' + (i + 1) + '/' + r.gruppen.length + ')' : ''}: ${WG.euro(g.gemeinsamCent)} – bezahlt von ${b.zahler[0]}, gleich geteilt mit ${g.personen.join(', ')} (${g.anteile.map(WG.euro).join(' / ')})`).join('\n')
      || `${titel}: nichts Gemeinsames`;
  }

  $('kopieren').addEventListener('click', async () => {
    const t = $('splitwise-text').value;
    try { await navigator.clipboard.writeText(t); status('speicher-status', 'Kopiert – jetzt in Splitwise eintragen.', 'gut'); }
    catch (e) { $('splitwise-text').select(); document.execCommand('copy'); status('speicher-status', 'Kopiert.', 'gut'); }
  });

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
      await sende({ action: 'saveBon', bon: {
        datum: b.datum, laden: b.laden, bonsumme: summe, bonus: b.bonusCent ? WG.euro(b.bonusCent) : '',
        gemeinsam: WG.euro(r.gemeinsamCent),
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
      b.gespeichert = true;
      loescheEntwurf(b.id);
      status('speicher-status', 'Gespeichert' + (neu.length ? ', ' + neu.length + ' neue Produkte gemerkt' : '') + '. Text kopieren und in Splitwise eintragen.', 'gut');
      ladeProdukte().catch(() => {});
    } catch (e) {
      $('speichern').disabled = false;
      status('speicher-status', 'Nicht gespeichert: ' + e.message, 'fehler');
    }
  });

  $('entwurf-knopf').addEventListener('click', () => {
    sichereEntwurf();
    zeigeStart();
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
    if (neu.length) h.textContent = '✨ Neu in Version ' + VERSION + ': ' + neu[0].punkte[0].replace(/^Neu:\s*/, '') + ' Mehr anzeigen ›';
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
  $('neu-hinweis').addEventListener('click', zeigeLogbuch);

  // ---------- Feedback ----------
  let feedbackArt = ['Idee'];
  function zeichneFeedbackArt() {
    chips($('feedback-art'), ['Idee', 'Problem', 'Sonstiges'], feedbackArt, false, (n) => { feedbackArt = n; zeichneFeedbackArt(); });
  }
  $('feedback-oeffnen').addEventListener('click', () => {
    zeichneFeedbackArt();
    $('feedback-text').value = lade('wgtool-feedback-entwurf') || '';
    status('feedback-status', '');
    $('feedback-senden').disabled = false;
    zeige('feedback');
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

  // ---------- Navigation ----------
  $('neuer-bon').addEventListener('click', neuerBon);
  $('einstellungen-knopf').addEventListener('click', zeigeEinrichtung);
  $('zurueck').addEventListener('click', () => {
    if (!$('ansicht-bon').hidden) sichereEntwurf(); // angefangene Bons bleiben als Entwurf erhalten
    zeigeStart();
  });

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  if (eingerichtet()) zeigeStart(); else zeigeEinrichtung();
})();
