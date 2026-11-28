// WG Tool – Bon lesen, einordnen, rechnen. Läuft im Browser und (für Tests) in Node.
(function (root) {
  'use strict';

  const PERSONEN = ['Levi', 'Emil', 'Rieke'];
  const LADEN_NAME = { ALDI: 'ALDI', LIDL: 'Lidl', REWE: 'REWE', PENNY: 'Penny', EDEKA: 'Edeka', NETTO: 'Netto',
    KAUFLAND: 'Kaufland', BUDNI: 'budni', ROSSMANN: 'Rossmann', NORMA: 'Norma', DM: 'dm' };
  const LAEDEN = Object.keys(LADEN_NAME);
  const PREIS = /-?\d{1,4}[,.]\d{2}(?!\d)/g;
  const PREIS1 = /-?\d{1,4}[,.]\d{2}(?!\d)/;

  /** Kleinbuchstaben, Umlaute ausgeschrieben, nur Buchstaben/Ziffern, Wörter durch ein Leerzeichen getrennt. */
  function normalisiere(s) {
    return ' ' + String(s || '').toLowerCase()
      .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
  }

  function zuCent(text) {
    return Math.round(parseFloat(String(text).replace(/\s/g, '').replace(',', '.')) * 100);
  }

  function euro(cent) {
    const v = (cent / 100).toFixed(2).replace('.', ',');
    return v + ' €';
  }

  /** Liest den OCR-Text eines Bons: Laden, Datum, Endsumme und Positionen. */
  function leseBon(text) {
    const zeilen = String(text || '').split(/\r?\n/).map(z => z.trim()).filter(Boolean);
    const ergebnis = { laden: '', datum: '', summeCent: null, positionen: [] };

    const kopf = zeilen.slice(0, 6).join(' ').toUpperCase();
    const kopfOhneLeer = kopf.replace(/\s+/g, '');
    const treffer = LAEDEN.find(l => l.length <= 2
      ? new RegExp('\\b' + l + '\\b').test(kopf)
      : kopfOhneLeer.includes(l));
    ergebnis.laden = treffer ? LADEN_NAME[treffer] : '';

    const d = String(text).match(/\b(\d{1,2})[./](\d{1,2})[./](\d{2,4})\b/);
    if (d) {
      const jahr = d[3].length === 2 ? '20' + d[3] : d[3];
      ergebnis.datum = d[1].padStart(2, '0') + '.' + d[2].padStart(2, '0') + '.' + jahr;
    }

    // Kopfzeilen (Laden, Adresse, Ort) überspringen
    let start = 0;
    for (let i = 0; i < Math.min(zeilen.length, 7); i++) {
      const z = zeilen[i];
      const ohneLeer = z.toUpperCase().replace(/\s+/g, '');
      if (/\b\d{5}\b/.test(z) && !PREIS1.test(z)) { start = i + 1; if (zeilen[i + 1] && /^[A-Za-zÄÖÜäöüß .\-]+$/.test(zeilen[i + 1]) && zeilen[i + 1].split(' ').length <= 2) start = i + 2; }
      else if (treffer && ohneLeer === treffer) start = Math.max(start, i + 1);
    }

    // Namen und Preise können in einer Zeile stehen (Foto-Texterkennung) oder getrennt
    // (iPhone Live Text: Name-Zeile, dann Preis-Zeile, oder erst alle Namen, dann alle Preise).
    // Namen ohne Preis kommen in eine Warteschlange und bekommen der Reihe nach die nächsten Preise.
    const offen = [];
    const SUMME = { summe: true };
    let namenEnde = false;
    const fertig = () => ergebnis.summeCent != null;
    const nimmPreis = (cent) => {
      const n = offen.shift();
      if (n === SUMME) ergebnis.summeCent = cent;
      else ergebnis.positionen.push({ text: n, cent });
    };

    for (const zeile of zeilen.slice(start)) {
      if (fertig()) break;
      const klein = zeile.toLowerCase();
      const nurBuchstaben = klein.replace(/[^a-zäöüß]/g, '');
      const preise = zeile.match(PREIS);
      const istSumme = /zu\s*zahlen|^\s*summe|gesamtbetrag|^\s*total/.test(klein);
      if (/kundenbeleg|kartenzahlung|mwst|barbezahlt|gegeben|rueckgeld|rückgeld|terminal/.test(nurBuchstaben) && !istSumme) {
        namenEnde = true;
        if (!offen.length) break;
        continue;
      }
      if (/^\s*\d+\s*(stk|st)?\.?\s*[x×*]\s*-?\d/i.test(zeile)) continue;   // Mengenzeile „2 x 0,89 €“
      if (/\d\s*kg\s*[x×*]|€\s*\/\s*kg|eur\s*\/\s*kg/i.test(zeile)) continue; // Gewichtszeile „0,484 kg x 2,49 €/kg“
      const name = preise ? bereinige(zeile.slice(0, zeile.lastIndexOf(preise[preise.length - 1]))) : bereinige(zeile);
      const hatName = /[a-zäöüß]{3,}/i.test(name) && !/^eur$/i.test(name);

      if (istSumme) {
        if (preise) { if (!offen.length) { ergebnis.summeCent = zuCent(preise[preise.length - 1]); break; } }
        offen.push(SUMME); namenEnde = true;
        if (preise) nimmPreis(zuCent(preise[preise.length - 1]));
        continue;
      }
      if (preise && hatName && !namenEnde) {
        ergebnis.positionen.push({ text: name, cent: zuCent(preise[preise.length - 1]) });
      } else if (preise && !hatName) {
        if (offen.length) nimmPreis(zuCent(preise[preise.length - 1]));
      } else if (!preise && hatName && !namenEnde) {
        offen.push(name);
      } else if (!preise && !hatName && offen.length && /\d/.test(zeile) && /€|\d[^\d\s]{1,2}\d{2}/.test(zeile)) {
        nimmPreis(null); // unleserlicher Preis („1DD49 €“) – Platz halten, damit die Reihenfolge stimmt
      }
    }

    // Unleserliche Preise: ist es genau einer, ergibt er sich aus der Bonsumme.
    const fehlend = ergebnis.positionen.filter(p => p.cent == null);
    const bekannt = ergebnis.positionen.reduce((s, p) => s + (p.cent || 0), 0);
    for (const p of fehlend) {
      if (fehlend.length === 1 && ergebnis.summeCent != null) { p.cent = ergebnis.summeCent - bekannt; p.hinweis = 'Preis aus Bonsumme ergänzt – bitte prüfen'; }
      else { p.cent = 0; p.hinweis = 'Preis unleserlich – bitte eintragen'; }
    }
    return ergebnis;
  }

  /** Entfernt Störzeichen am Anfang/Ende, Euro-Zeichen, Steuerklassen und doppelte Leerzeichen. */
  function bereinige(s) {
    return String(s)
      .replace(/(\s+-?\d{1,4}[,.]\d{2})+\s*$/, '')
      .replace(/[€*|]+/g, ' ')
      .replace(/^[^A-Za-zÄÖÜäöüß0-9]+/, '')
      .replace(/^(?:[A-Za-zÄÖÜäöü0-9]{1,2}[\s.,:;'"-]+)(?=[A-ZÄÖÜ]{3,})/, '')
      .replace(/[\s.,:;'"_\-–—]+$/, '')
      .replace(/\s+/g, ' ').trim();
  }

  /** Art einer Position: Pfand und Rabatte hängen am Artikel davor. */
  function art(text, cent) {
    const n = normalisiere(text);
    if (/ pfand| leergut/.test(n) || n.includes('pfandwert')) return 'pfand';
    if (cent < 0 || /rabatt|nachlass|coupon|gutschein|preisvorteil|aktion/.test(n)) return 'rabatt';
    return 'artikel';
  }

  /** Sucht das passende Produkt in der Produktliste (längstes passendes Stichwort gewinnt). */
  function ordneZu(text, produkte) {
    const n = normalisiere(text);
    let best = null;
    for (const p of produkte || []) {
      const woerter = String(p.stichwoerter || '').split(',').map(s => s.trim()).filter(Boolean);
      if (!woerter.length) woerter.push(String(p.produkt).split('(')[0]);
      for (const w of woerter) {
        const k = normalisiere(w).trim();
        if (!k) continue;
        if (n.includes(' ' + k)) {
          if (!best || k.length > best.laenge) best = { produkt: p.produkt, entscheidung: p.entscheidung, laenge: k.length };
        }
      }
    }
    return best;
  }

  /** Regel aus der Entscheidung: 'teilen' | 'privat' | 'fragen' */
  function regel(entscheidung) {
    const e = String(entscheidung || '').toLowerCase();
    if (e.startsWith('teil')) return 'teilen';
    if (e.startsWith('priv')) return 'privat';
    return 'fragen';
  }

  /** Baut aus gelesenen Positionen die Einträge für die App. */
  function baueEintraege(positionen, produkte) {
    let letzterArtikel = null;
    return positionen.map((p, i) => {
      const a = art(p.text, p.cent);
      const e = { id: 'p' + Date.now().toString(36) + i, text: p.text, cent: p.cent, art: a, gehoertZu: null,
        produkt: null, regel: 'fragen', antwort: null, diesmalPrivat: false, diesmalGeteilt: false, personen: null, merken: true, hinweis: p.hinweis || '' };
      if (a !== 'artikel' && letzterArtikel) {
        e.gehoertZu = letzterArtikel.id;
      } else {
        e.art = 'artikel';
        aktualisiereZuordnung(e, produkte);
        letzterArtikel = e;
      }
      return e;
    });
  }

  function aktualisiereZuordnung(e, produkte) {
    const t = ordneZu(e.text, produkte);
    e.produkt = t ? t.produkt : null;
    e.regel = t ? regel(t.entscheidung) : 'fragen';
    if (e.regel !== 'fragen') e.antwort = null;
    if (e.regel !== 'teilen') e.diesmalPrivat = false;
    if (e.regel !== 'privat') e.diesmalGeteilt = false;
  }

  /** true = geteilt, false = privat, null = noch offen */
  function istGeteilt(e, eintraege) {
    if (e.gehoertZu) {
      const vater = eintraege.find(x => x.id === e.gehoertZu);
      return vater ? istGeteilt(vater, eintraege) : null;
    }
    if (e.regel === 'teilen') return !e.diesmalPrivat;
    if (e.regel === 'privat') return !!e.diesmalGeteilt;
    return e.antwort === 'wg' ? true : e.antwort === 'ich' ? false : null;
  }

  /** Mit wem ein geteilter Eintrag geteilt wird (eigene Auswahl oder Standard des Bons). */
  function personenVon(e, eintraege, standard) {
    if (e.gehoertZu) {
      const vater = eintraege.find(x => x.id === e.gehoertZu);
      if (vater) return personenVon(vater, eintraege, standard);
    }
    const p = e.personen && e.personen.length ? e.personen : standard;
    return PERSONEN.filter(x => p.includes(x));
  }

  function verteile(cent, n) {
    const basis = Math.floor(cent / n);
    const rest = cent - basis * n;
    return Array.from({ length: n }, (_, i) => basis + (i >= n - rest ? 1 : 0));
  }

  /**
   * Rechnet den gemeinsamen Betrag aus.
   * standard: Personen, mit denen der Bon standardmäßig geteilt wird (oder deren Anzahl).
   * Einzelne Einträge können eine eigene Personenauswahl haben (z. B. nur durch 2).
   * bonusCent: Bonus/Gutschein für den ganzen Einkauf – wird anteilig verrechnet (ohne Pfand).
   */
  function rechne(eintraege, standard, bonusCent) {
    const std = typeof standard === 'number' ? PERSONEN.slice(0, Math.max(1, standard)) : (standard || []);
    let geteilt = 0, alleOhnePfand = 0, offen = 0, summe = 0;
    const gruppen = new Map();
    for (const e of eintraege) {
      summe += e.cent;
      if (e.art !== 'pfand') alleOhnePfand += e.cent;
      const g = istGeteilt(e, eintraege);
      if (g === null) { offen++; continue; }
      if (!g) continue;
      geteilt += e.cent;
      const pers = personenVon(e, eintraege, std);
      if (!pers.length) continue;
      const k = pers.join(', ');
      if (!gruppen.has(k)) gruppen.set(k, { personen: pers, cent: 0, ohnePfand: 0 });
      const gr = gruppen.get(k);
      gr.cent += e.cent;
      if (e.art !== 'pfand') gr.ohnePfand += e.cent;
    }
    const bonus = Math.abs(bonusCent || 0);
    let bonusAnteil = 0;
    const liste = [...gruppen.values()].sort((a, b) => b.personen.length - a.personen.length || b.cent - a.cent);
    const proPerson = {};
    for (const gr of liste) {
      gr.bonusCent = bonus && alleOhnePfand > 0 ? Math.round(bonus * gr.ohnePfand / alleOhnePfand) : 0;
      bonusAnteil += gr.bonusCent;
      gr.gemeinsamCent = Math.max(0, gr.cent - gr.bonusCent);
      gr.anteile = verteile(gr.gemeinsamCent, gr.personen.length);
      gr.personen.forEach((p, i) => { proPerson[p] = (proPerson[p] || 0) + gr.anteile[i]; });
      delete gr.ohnePfand;
    }
    const gemeinsam = liste.reduce((s, g) => s + g.gemeinsamCent, 0);
    const anteile = std.map(p => proPerson[p] || 0);
    return { summeCent: summe, geteiltCent: geteilt, bonusAnteilCent: bonusAnteil, gemeinsamCent: gemeinsam,
      gruppen: liste, proPerson, anteile, offen };
  }

  const api = { PERSONEN, normalisiere, bereinige, zuCent, euro, leseBon, art, ordneZu, regel, baueEintraege, aktualisiereZuordnung, istGeteilt, personenVon, rechne };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WG = api;
})(typeof window !== 'undefined' ? window : globalThis);
