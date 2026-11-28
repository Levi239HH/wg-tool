// WG Tool – Bon lesen, einordnen, rechnen. Läuft im Browser und (für Tests) in Node.
(function (root) {
  'use strict';

  const PERSONEN = ['Levi', 'Emil', 'Rieke'];
  const LADEN_NAME = { ALDI: 'ALDI', LIDL: 'Lidl', REWE: 'REWE', PENNY: 'Penny', EDEKA: 'Edeka', NETTO: 'Netto',
    KAUFLAND: 'Kaufland', BUDNI: 'budni', ROSSMANN: 'Rossmann', NORMA: 'Norma', DM: 'dm' };
  const LAEDEN = Object.keys(LADEN_NAME);
  const PREIS = /-?\d{1,4}[,.]\d{2}(?!\d)/g;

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

    for (const zeile of zeilen) {
      const klein = zeile.toLowerCase();
      if (/zu\s*zahlen|summe|gesamtbetrag|^\s*total/.test(klein)) {
        const p = zeile.match(PREIS);
        if (p) ergebnis.summeCent = zuCent(p[p.length - 1]);
        break;
      }
      if (/kundenbeleg|kartenzahlung|mwst|bar\s*gegeben|r[uü]ckgeld/.test(klein)) break;
      if (/^\s*\d+\s*(stk|st)?\.?\s*[x×*]\s*-?\d/i.test(zeile)) continue; // Mengenzeile „2 x 0,89 €“
      const preise = zeile.match(PREIS);
      if (!preise) continue;
      const preisText = preise[preise.length - 1];
      const bis = zeile.lastIndexOf(preisText);
      let name = zeile.slice(0, bis)
        .replace(/(\s+-?\d{1,4}[,.]\d{2})+\s*$/, '')
        .replace(/[€*]+/g, ' ')
        .replace(/\s+/g, ' ').trim();
      if (!/[a-zäöüß]{2,}/i.test(name)) continue;
      ergebnis.positionen.push({ text: name, cent: zuCent(preisText) });
    }
    return ergebnis;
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
        produkt: null, regel: 'fragen', antwort: null, diesmalPrivat: false, merken: true };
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
  }

  /** true = geteilt, false = privat, null = noch offen */
  function istGeteilt(e, eintraege) {
    if (e.gehoertZu) {
      const vater = eintraege.find(x => x.id === e.gehoertZu);
      return vater ? istGeteilt(vater, eintraege) : null;
    }
    if (e.regel === 'teilen') return !e.diesmalPrivat;
    if (e.regel === 'privat') return false;
    return e.antwort === 'wg' ? true : e.antwort === 'ich' ? false : null;
  }

  /**
   * Rechnet den gemeinsamen Betrag aus.
   * bonusCent: Bonus/Gutschein für den ganzen Einkauf – wird anteilig verrechnet (ohne Pfand).
   */
  function rechne(eintraege, anzahlPersonen, bonusCent) {
    let geteilt = 0, geteiltOhnePfand = 0, alleOhnePfand = 0, offen = 0, summe = 0;
    for (const e of eintraege) {
      summe += e.cent;
      const g = istGeteilt(e, eintraege);
      if (e.art !== 'pfand') alleOhnePfand += e.cent;
      if (g === null) { offen++; continue; }
      if (g) {
        geteilt += e.cent;
        if (e.art !== 'pfand') geteiltOhnePfand += e.cent;
      }
    }
    const bonus = Math.abs(bonusCent || 0);
    const bonusAnteil = bonus && alleOhnePfand > 0 ? Math.round(bonus * geteiltOhnePfand / alleOhnePfand) : 0;
    const gemeinsam = Math.max(0, geteilt - bonusAnteil);
    const n = Math.max(1, anzahlPersonen || 1);
    const basis = Math.floor(gemeinsam / n);
    const rest = gemeinsam - basis * n;
    const anteile = Array.from({ length: n }, (_, i) => basis + (i >= n - rest ? 1 : 0));
    return { summeCent: summe, geteiltCent: geteilt, bonusAnteilCent: bonusAnteil, gemeinsamCent: gemeinsam, anteile, offen };
  }

  const api = { PERSONEN, normalisiere, zuCent, euro, leseBon, art, ordneZu, regel, baueEintraege, aktualisiereZuordnung, istGeteilt, rechne };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WG = api;
})(typeof window !== 'undefined' ? window : globalThis);
