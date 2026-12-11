// WG Tool – Bon lesen, einordnen, rechnen. Läuft im Browser und (für Tests) in Node.
(function (root) {
  'use strict';

  const PERSONEN = ['Levi', 'Emil', 'Rieke'];
  const LADEN_NAME = { ALDI: 'ALDI', LIDL: 'Lidl', REWE: 'REWE', PENNY: 'Penny', EDEKA: 'Edeka', NETTO: 'Netto',
    KAUFLAND: 'Kaufland', BUDNI: 'budni', ROSSMANN: 'Rossmann', NORMA: 'Norma', DM: 'dm' };
  const LAEDEN = Object.keys(LADEN_NAME);
  const PREIS = /-?\d{1,4}[,.]\d{2}(?![0-9A-Za-zÄÖÜäöüß])/g;
  const PREIS1 = /-?\d{1,4}[,.]\d{2}(?![0-9A-Za-zÄÖÜäöüß])/;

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

    const istMenge = (z) => /^\s*\d+\s*(stk|st)?\.?\s*[x×*]\s*-?\d/i.test(z) || /\d\s*kg\s*[x×*]|€\s*\/\s*kg|eur\s*\/\s*kg/i.test(z)
      // „0,99 € x 3“ – Einzelpreis vor der Menge, ohne „Stk“ (z. B. EDEKA); bisher kannte der Parser nur „2 Stk x“
      || /^\s*-?\d{1,4}[,.]\d{2}\s*€?\s*[x×*]\s*\d+\s*$/i.test(z);
    const preiseVon = (z) => z.match(PREIS);
    const nameVon = (z, preise) => preise ? bereinige(z.slice(0, z.lastIndexOf(preise[preise.length - 1]))) : bereinige(z);
    const hatNameText = (n) => /[a-zäöüß]{3,}/i.test(n) && !/^eur$/i.test(n);
    // Mengenpreis am Zeilenende, mit oder ohne Namen davor und mit oder ohne Menge dahinter – z. B.
    // „Bio E.ve.Hafe 0,99 € x“ (Name + Einzelpreis, Menge folgt in der nächsten Zeile, echter Google-Text
    // EDEKA 11.12.2026), „1,89 € x“ (nur Einzelpreis, Name stand schon in einer eigenen Zeile davor) oder
    // „1,79 € x 2“ (Einzelpreis + Menge zusammen). Der Einzelpreis selbst ist NIE der Artikelpreis – der steht
    // in einer späteren Zeile (nach evtl. einer reinen Mengenzahl) als eigener Preis.
    const MENGE_X_PREIS = /-?\d{1,4}[,.]\d{2}\s*€?\s*[x×*]\s*\d*\s*$/i;
    const mengeNameUndRest = (z) => {
      const m = z.match(MENGE_X_PREIS);
      if (!m) return null;
      return { name: bereinige(z.slice(0, m.index)) };
    };
    const istNurPreis = (z) => { const p = preiseVon(z); return !!p && !hatNameText(nameVon(z, p)) && !istMenge(z); };
    // „Posten: 1“ (budni) zählt nur die Artikel – kein Artikel, kein Preis
    const istPosten = (z) => /^\s*posten\s*:?\s*\d*\s*$/i.test(z);
    const istSummeZeile = (z) => /zu\s*zahlen|^\s*summe|gesamtbetrag|^\s*total/i.test(z);
    const istRauschen = (z) => istPosten(z) || !preiseVon(z) && !hatNameText(bereinige(z)) && !/€\s*$|\d[^\d\s]{1,2}\d{2}/.test(z.replace(/^€\s*$/, ''));
    // Erkennt eine Kopfzeile des Ladens (Name, Rechtsform, Telefon/Fax/Web, PLZ, „EUR“-Marke) unabhängig von
    // Groß-/Kleinschreibung – ein Logo in GROSSBUCHSTABEN („E EDEKA“) oder normal geschriebene Artikelnamen
    // (EDEKA, budni) dürfen die Erkennung nicht mehr durcheinanderbringen.
    const istKopfMarke = (z) => {
      if (PREIS1.test(z)) return false;
      const ohneLeer = z.toUpperCase().replace(/\s+/g, '');
      if (treffer && ohneLeer.includes(treffer)) return true;
      if (/\b(gmbh|co\.?\s*kg|e\.?\s*k\.?|ag|ohg)\b/i.test(z)) return true;
      if (/\btel\.?\s*:?\s*\d|\bfax\b|\bwww\.|\buid[\s-]*nr/i.test(z)) return true;
      if (/\b\d{5}\b/.test(z)) return true;
      if (/^\s*eur\s*$/i.test(z)) return true;
      return false;
    };

    /** Liest die Positionen ab einer bestimmten Zeile (nach dem Kopf). */
    function leseRest(rest) {
      const r = { summeCent: null, positionen: [] };
      // Namen und Preise können in einer Zeile stehen (Foto-Texterkennung) oder getrennt
      // (iPhone Live Text / Google: Name-Zeile, dann Preis-Zeile, oder erst alle Namen, dann alle Preise).
      // Namen ohne Preis kommen in eine Warteschlange und bekommen der Reihe nach die nächsten Preise.
      const offen = [];
      const SUMME = { summe: true };
      const MENGE = { menge: true };
      let namenEnde = false;
      const fertig = () => r.summeCent != null;
      const nimmPreis = (cent) => {
        const n = offen.shift();
        if (n === MENGE) return;
        if (n === SUMME) r.summeCent = cent;
        else r.positionen.push({ text: n, cent });
      };
      const folgende = (i) => rest.slice(i + 1).filter(z => !istRauschen(z) && !istMenge(z));

      for (let i = 0; i < rest.length; i++) {
        if (fertig()) break;
        const zeile = rest[i];
        const klein = zeile.toLowerCase();
        const nurBuchstaben = klein.replace(/[^a-zäöüß]/g, '');
        let preise = preiseVon(zeile);
        const istSumme = /zu\s*zahlen|^\s*summe|gesamtbetrag|^\s*total/.test(klein);
        if (/kundenbeleg|kartenzahlung|mwst|barbezahlt|gegeben|rueckgeld|rückgeld|terminal/.test(nurBuchstaben) && !istSumme) {
          namenEnde = true;
          if (!offen.length) break;
          continue;
        }
        // Mengenzeile ohne Preis („2 Stk x“) – der Einzelpreis steht oft in der nächsten Zeile („1,29“): beides überspringen
        if (/^\s*\d+\s*(stk|st)\.?\s*[x×*]\s*$/i.test(zeile)) {
          if (rest[i + 1] && istNurPreis(rest[i + 1])) i++;
          else if (offen.length) offen.push(MENGE);   // Einzelpreis kommt später in der Preisspalte – dann verwerfen
          continue;
        }
        // Name mit angehängtem Mengenpreis in derselben Zeile (z. B. „Bio E.ve.Hafe 0,99 € x“, echter
        // EDEKA-Text) oder nur der Mengenpreis allein (Name stand schon in einer eigenen Zeile, oder
        // Menge + Preis zusammen wie „1,79 € x 2“): Name vormerken (falls vorhanden), Einzelpreis NIE als
        // Artikelpreis nehmen – der steht erst in einer späteren Zeile.
        if (!istSumme) {
          const menge = mengeNameUndRest(zeile);
          if (menge) {
            if (hatNameText(menge.name) && !namenEnde) {
              if (!offen.length) {
                let k = 0;
                for (const z2 of folgende(i)) { if (istNurPreis(z2)) k++; else break; }
                if (k >= 2) teileNamen(menge.name, k).forEach(n => offen.push(n));
                else offen.push(menge.name);
              } else offen.push(menge.name);
            }
            continue;
          }
        }
        if (istMenge(zeile) || istPosten(zeile)) continue;
        if (/^\d[\d\s,]*$/.test(zeile) && /\b\d{5}\b/.test(zeile) && !preise) continue; // Adressrest „147, 20539“
        // „PFAND 0,25 EURO“: Die Zahl vor „EUR(O)“ gehört zum Namen – der Preis steht woanders
        if (preise && preise.length === 1 && /^\s*euro?\s*$/i.test(zeile.slice(zeile.lastIndexOf(preise[0]) + preise[0].length))) preise = null;
        let name = nameVon(zeile, preise);
        const hatName = hatNameText(name);

        if (istSumme) {
          if (preise) { if (!offen.length) { r.summeCent = zuCent(preise[preise.length - 1]); break; } }
          offen.push(SUMME); namenEnde = true;
          if (preise) nimmPreis(zuCent(preise[preise.length - 1]));
          continue;
        }
        // „PFANDWERT 0,25“ ohne € und danach eine reine Preiszeile: die Zahl gehört zum Namen
        if (preise && hatName && !/€|eur/i.test(zeile.slice(zeile.lastIndexOf(preise[preise.length - 1]))) && !offen.length) {
          const naechste = folgende(i)[0];
          if (naechste && istNurPreis(naechste)) preise = null;
        }
        if (preise && hatName && !namenEnde) {
          r.positionen.push({ text: name, cent: zuCent(preise[preise.length - 1]) });
        } else if (preise && !hatName) {
          if (offen.length) nimmPreis(zuCent(preise[preise.length - 1]));
        } else if (!preise && hatName && !namenEnde) {
          // Mehrere Artikelnamen in einer Zeile („GOURMET RACLETTE VARIA VEG. WÜRSTCHEN…“), danach mehrere Preise
          let k = 0;
          if (!offen.length) { for (const z of folgende(i)) { if (istNurPreis(z)) k++; else break; } }
          if (k >= 2) teileNamen(name, k).forEach(n => offen.push(n));
          else offen.push(name);
        } else if (!preise && !hatName && offen.length && /\d/.test(zeile) && /€|\d[^\d\s]{1,2}\d{2}/.test(zeile)) {
          nimmPreis(null); // unleserlicher Preis („1DD49 €“) – Platz halten, damit die Reihenfolge stimmt
        }
      }

      // Übrig gebliebene Mengenzeilen („2 Stk x“ mit Einzelpreis) gehören zum Artikel darüber
      r.positionen = r.positionen.filter((p, i, alle) => {
        const m = String(p.text).match(/^\s*(\d+)\s*(stk|st)\.?\s*[x×*]?\s*$/i);
        return !(m && i > 0 && alle[i - 1].cent === Number(m[1]) * p.cent);
      });

      // Unleserliche Preise: ist es genau einer, ergibt er sich aus der Bonsumme.
      const fehlend = r.positionen.filter(p => p.cent == null);
      const bekannt = r.positionen.reduce((s, p) => s + (p.cent || 0), 0);
      for (const p of fehlend) {
        if (fehlend.length === 1 && r.summeCent != null) { p.cent = r.summeCent - bekannt; p.hinweis = 'Preis aus Bonsumme ergänzt – bitte prüfen'; }
        else { p.cent = 0; p.hinweis = 'Preis unleserlich – bitte eintragen'; }
      }
      return r;
    }

    // Kopf überspringen: mehrere mögliche Längen durchprobieren (0 bis Fenster), die kürzeste nehmen, bei der
    // Positionssumme und Bonsumme übereinstimmen und keine Position wie eine Kopfzeile aussieht. So verlässt
    // sich die Erkennung nicht mehr allein auf „hat Kleinbuchstaben“ (brach bei EDEKA: Logo „E EDEKA“ ganz in
    // Großbuchstaben, dazwischen Kopfzeilen in gemischter Schreibweise wie bei normal geschriebenen Artikeln).
    const fenster = Math.min(zeilen.length, 10);
    let bestes = null, ersterVersuch = null;
    for (let start = 0; start <= fenster; start++) {
      const versuch = leseRest(zeilen.slice(start));
      if (!ersterVersuch) ersterVersuch = versuch;
      const summe = versuch.positionen.reduce((s, p) => s + (p.cent || 0), 0);
      const sauber = versuch.positionen.every(p => !istKopfMarke(p.text) && !p.hinweis);
      if (versuch.summeCent != null && versuch.positionen.length && summe === versuch.summeCent && sauber) { bestes = versuch; break; }
    }
    // Keine Länge ergab eine stimmige Summe (z. B. Bonsumme nicht lesbar): die alte, zeilenweise Kopf-Erkennung
    // als Rückfalllösung, damit nie ungeprüft der ganze Bon oder gar nichts übersprungen wird.
    if (!bestes) {
      let start = 0;
      for (let i = 0; i < fenster; i++) {
        const z = zeilen[i];
        if (istMenge(z) || istRauschen(z)) continue;
        const ohneLeer = z.toUpperCase().replace(/\s+/g, '');
        const kopfZeile = !PREIS1.test(z) && ((treffer && ohneLeer === treffer) || /\b\d{5}\b/.test(z) || /[a-zäöüß]/.test(z));
        if (!kopfZeile) break;
        const istLaden = treffer && ohneLeer.includes(treffer);
        const naechste = zeilen.slice(i + 1).find(n => !istRauschen(n) && !istMenge(n));
        if (!istLaden && !/\b\d{5}\b/.test(z) && hatNameText(bereinige(z)) && naechste && (istNurPreis(naechste) || istSummeZeile(naechste))) break;
        start = i + 1;
      }
      bestes = leseRest(zeilen.slice(start));
    }

    ergebnis.summeCent = bestes.summeCent;
    ergebnis.positionen = bestes.positionen;
    return ergebnis;
  }
  /** Teilt eine Zeile mit k zusammengezogenen Artikelnamen an Wortgrenzen in k möglichst gleich lange Teile. */
  function teileNamen(text, k) {
    const w = text.split(' ').filter(Boolean);
    if (w.length < k) return [text];
    const len = (a, b) => w.slice(a, b).join(' ').length;
    const memo = new Map();
    const best = (i, teile) => {          // kleinste maximale Länge für w[i..] in „teile“ Teilen
      const key = i + ',' + teile;
      if (memo.has(key)) return memo.get(key);
      let r;
      if (teile === 1) r = { max: len(i, w.length), schnitte: [] };
      else {
        r = { max: Infinity, schnitte: [] };
        for (let j = i + 1; j <= w.length - teile + 1; j++) {
          const sub = best(j, teile - 1);
          const m = Math.max(len(i, j), sub.max);
          if (m < r.max) r = { max: m, schnitte: [j, ...sub.schnitte] };
        }
      }
      memo.set(key, r);
      return r;
    };
    const s = [0, ...best(0, k).schnitte, w.length];
    return s.slice(0, -1).map((a, i) => w.slice(a, s[i + 1]).join(' '));
  }

  /** Entfernt Störzeichen am Anfang/Ende, Euro-Zeichen, Steuerklassen und doppelte Leerzeichen. */
  function bereinige(s) {
    return String(s)
      .replace(/(\s+-?\d{1,4}[,.]\d{2})+\s*$/, '')
      .replace(/[€*|]+/g, ' ')
      .replace(/^[^A-Za-zÄÖÜäöüß0-9]+/, '')
      .replace(/^(?:[a-zäöü]{1,2}[\s.,:;'"-]+)(?=[A-ZÄÖÜ]{3,})/, '')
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
        } else if (!k.includes(' ')) {
          // Abgekürzt auf dem Bon („HAUCHSCHN KH“ = hauchschnitt): Bonwort ab 5 Buchstaben ist der Anfang des Stichworts
          const t = n.trim().split(' ').find(x => x.length >= 5 && x.length < k.length && k.startsWith(x));
          if (t && (!best || t.length - 0.5 > best.laenge)) best = { produkt: p.produkt, entscheidung: p.entscheidung, laenge: t.length - 0.5 };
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

  /** Saldo-Änderung eines Bons pro Person (Cent): Zahler bekommt den gemeinsamen Betrag, alle zahlen ihren Anteil. */
  function bonSalden(r, zahler) {
    const s = {};
    PERSONEN.forEach(p => { s[p] = (p === zahler ? r.gemeinsamCent : 0) - (r.proPerson[p] || 0); });
    return s;
  }

  /** Saldo-Änderung einer Ausgabe ohne Bon (Cent), gleich geteilt. */
  function ausgabeSalden(cent, zahler, personen) {
    const anteile = verteile(cent, personen.length);
    const s = {};
    PERSONEN.forEach(p => { const i = personen.indexOf(p); s[p] = (p === zahler ? cent : 0) - (i >= 0 ? anteile[i] : 0); });
    return s;
  }

  /** Saldo-Änderung eines Ausgleichs (Cent): „von“ zahlt „an“. */
  function ausgleichSalden(cent, von, an) {
    const s = {};
    PERSONEN.forEach(p => { s[p] = (p === von ? cent : 0) - (p === an ? cent : 0); });
    return s;
  }

  /** Wer schuldet wem wie viel (paarweise, wie bei Splitwise pro Person).
   *  liste = Saldo-Änderungen pro Buchung in Cent. Jede Buchung wird in Einzel-Schulden zerlegt
   *  (bei Bon/Ausgabe schulden die Mitteilenden dem Zahler, beim Ausgleich umgekehrt) und je Paar verrechnet.
   *  Ergebnis: paar[a][b] > 0 heißt „b schuldet a“, < 0 heißt „a schuldet b“. */
  function paarSalden(liste) {
    const paar = {};
    PERSONEN.forEach(a => { paar[a] = {}; PERSONEN.forEach(b => { if (a !== b) paar[a][b] = 0; }); });
    for (const s of liste) {
      for (const z of ausgleichVorschlag(s)) { paar[z.an][z.von] += z.cent; paar[z.von][z.an] -= z.cent; }
    }
    return paar;
  }

  // ---------- Monatsübersicht ----------
  /** Gemeinsame Ausgaben pro Monat aus Bons und Ausgaben ohne Bon (ohne Startstand, Ausgleiche, Stornos).
   *  buchungen: { datum: 'TT.MM.JJJJ', art, betrag (Cent), bezahltVon, salden (Cent), storniert }
   *  Anteil einer Person = was sie bezahlt hat minus ihre Saldo-Änderung. Neueste Monate zuerst. */
  function monatsUebersicht(buchungen) {
    const monate = {};
    for (const b of buchungen || []) {
      if (b.storniert || (b.art !== 'Bon' && b.art !== 'Ausgabe')) continue;
      const k = tagKey(b.datum).slice(0, 6);
      if (!k) continue;
      const m = monate[k] || (monate[k] = { monat: k, summe: 0, anzahl: 0, bezahlt: {}, anteil: {} });
      m.summe += b.betrag || 0; m.anzahl++;
      PERSONEN.forEach(p => {
        const bezahlt = p === b.bezahltVon ? (b.betrag || 0) : 0;
        m.bezahlt[p] = (m.bezahlt[p] || 0) + bezahlt;
        m.anteil[p] = (m.anteil[p] || 0) + bezahlt - ((b.salden && b.salden[p]) || 0);
      });
    }
    return Object.values(monate).sort((a, b) => b.monat.localeCompare(a.monat));
  }

  // ---------- Haushalt ----------
  /** „TT.MM.JJJJ“ oder „JJJJ-MM-TT“ → „JJJJMMTT“ ('' wenn kein Datum). */
  function tagKey(text) {
    const t = String(text || '').trim();
    let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return m[1] + m[2] + m[3];
    m = t.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);
    return m ? m[3] + m[2].padStart(2, '0') + m[1].padStart(2, '0') : '';
  }
  function keyZuDatum(k) { return k ? k.slice(6, 8) + '.' + k.slice(4, 6) + '.' + k.slice(0, 4) : ''; }
  function keyZuIso(k) { return k ? k.slice(0, 4) + '-' + k.slice(4, 6) + '-' + k.slice(6, 8) : ''; }
  function antwortenAus(text) {
    const m = {};
    String(text || '').split(';').forEach(t => { const [p, a] = t.split(':'); if (p && a) m[p.trim()] = a.trim(); });
    return m;
  }
  function personenAus(text) { return String(text || '').split(',').map(x => x.trim()).filter(Boolean); }
  /** Ist die Person an diesem Tag (JJJJMMTT) als abwesend eingetragen? */
  function abwesend(eintraege, person, tag) {
    return (eintraege || []).some(e => e.art === 'Abwesenheit' && e.status !== 'gelöscht' && personenAus(e.personen).includes(person)
      && tagKey(e.von) <= tag && (tagKey(e.bis) || tagKey(e.von)) >= tag);
  }
  /** Wer ist bei einem Termin zu Hause? ja / nein / weg (abwesend) / offen – pro Person. */
  function zuhauseStatus(termin, eintraege) {
    const a = antwortenAus(termin.antworten);
    const tag = tagKey(termin.von);
    const s = {};
    PERSONEN.forEach(p => { s[p] = a[p] === 'ja' ? 'ja' : abwesend(eintraege, p, tag) ? 'weg' : a[p] === 'nein' ? 'nein' : 'offen'; });
    return s;
  }
  /** Termine und Abwesenheiten, die sich mit [vonTag, bisTag] überschneiden, nach Datum sortiert. */
  function anstehend(eintraege, vonTag, bisTag) {
    return (eintraege || []).filter(e => e.art !== 'Hinweis' && e.art !== 'Info' && e.status !== 'gelöscht' && tagKey(e.von)
        && tagKey(e.von) <= bisTag && (tagKey(e.bis) || tagKey(e.von)) >= vonTag)
      .sort((x, y) => tagKey(x.von).localeCompare(tagKey(y.von)) || String(x.uhrzeit).localeCompare(String(y.uhrzeit)));
  }
  /** JJJJMMTT + n Tage */
  function tagPlus(k, n) {
    const d = new Date(Number(k.slice(0, 4)), Number(k.slice(4, 6)) - 1, Number(k.slice(6, 8)) + n);
    return String(d.getFullYear()) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
  }

  /** Geburtstage aus den Profilen („TT.MM.JJJJ“) zwischen vonTag und bisTag (JJJJMMTT), nach Datum sortiert.
   *  29.02. wird in Nicht-Schaltjahren am 28.02. gefeiert. */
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

  /** Einkaufsliste nach Gruppen der Produktliste (Reihenfolge wie im Sheet), Unbekanntes zuletzt unter „Sonstiges“. */
  function einkaufNachGruppen(eintraege, produkte) {
    const reihenfolge = [];
    for (const p of produkte || []) { const g = String(p.gruppe || '').trim(); if (g && g !== 'Neu' && !reihenfolge.includes(g)) reihenfolge.push(g); }
    const gruppeVon = (name) => {
      const k = normalisiere(name).trim();
      const gleich = (produkte || []).find(p => normalisiere(einkaufsName(p)).trim() === k || normalisiere(kurzname(p.produkt)).trim() === k);
      const z = gleich || (ordneZu(name, produkte) && (produkte || []).find(p => p.produkt === ordneZu(name, produkte).produkt));
      const g = z && String(z.gruppe || '').trim();
      return g && g !== 'Neu' ? g : 'Sonstiges';
    };
    const map = new Map();
    for (const x of eintraege || []) { const g = gruppeVon(x.name); if (!map.has(g)) map.set(g, []); map.get(g).push(x); }
    const pos = (g) => g === 'Sonstiges' ? 9999 : (reihenfolge.indexOf(g) < 0 ? 9998 : reihenfolge.indexOf(g));
    return [...map.keys()].sort((a, b) => pos(a) - pos(b) || a.localeCompare(b, 'de')).map(g => ({ gruppe: g, eintraege: map.get(g) }));
  }

  // ---------- Putzplan (seit 4.5) ----------
  // Küche, Bad, Staub & Boden rotieren alle 10 Tage (eine „Runde“). Start Mo 30.11.2026: Levi Bad, Emil Staub & Boden, Rieke Küche.
  // Ampel je Runde: Tag 1–7 grün, Tag 8–9 gelb, ab Tag 10 rot.
  // Abwesenheit in der Runde: 4–6 Tage → Aufgabe kann zum Tausch angeboten werden; ab 7 Tagen teilen die anderen beiden.
  const PUTZ_AUFGABEN = ['Küche', 'Bad', 'Staub & Boden'];
  const PUTZ_START = '20261130';
  const PUTZ_TAGE = 10;
  const PUTZ_START_ZUORDNUNG = { 'Küche': 'Rieke', 'Bad': 'Levi', 'Staub & Boden': 'Emil' };
  function tageZwischen(a, b) {
    const d = (k) => Date.UTC(Number(k.slice(0, 4)), Number(k.slice(4, 6)) - 1, Number(k.slice(6, 8)));
    return Math.round((d(b) - d(a)) / 864e5);
  }
  /** Erster Tag der Runde, in der der Tag liegt (vor dem Start: die erste Runde). */
  function rundenStart(k) {
    if (k < PUTZ_START) return PUTZ_START;
    return tagPlus(PUTZ_START, Math.floor(tageZwischen(PUTZ_START, k) / PUTZ_TAGE) * PUTZ_TAGE);
  }
  /** Wer macht in der Runde ab start (JJJJMMTT) welche Hauptaufgabe? (ohne Tausch) */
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
  /** Zuordnung einer Runde inklusive angenommener Tausche. */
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
  /** Hauptaufgaben zum Anzeigen: alle der aktuellen Runde + offene aus früheren Runden. */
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
  /** „Saubere Runden in Folge“: alle 3 Hauptaufgaben einer Runde erledigt, bevor sie rot wurden (spätestens Tag 9).
   *  Runden, die noch laufen und noch nicht fertig sind, zählen weder mit noch brechen sie die Serie. */
  function putzSerie(putz, heute) {
    if (heute < PUTZ_START) return 0;
    let n = 0;
    for (let m = rundenStart(heute); m >= PUTZ_START; m = tagPlus(m, -PUTZ_TAGE)) {
      const frist = tagPlus(m, 8);
      const sauber = PUTZ_AUFGABEN.every(a => { const e = hauptEintrag(putz, m, a); return e && e.status === 'erledigt' && tagKey(e.erledigtAm) && tagKey(e.erledigtAm) <= frist; });
      if (sauber) n++;
      else if (heute > frist) break;
    }
    return n;
  }

  // ---------- Wiederkehrende Special-Aufgaben (seit 4.9, Levi 29.11.) ----------
  // Tauchen nach ihrem Rhythmus wieder auf (gerechnet ab dem letzten Erledigen). Ampel ab Fälligkeit: Tag 1–7 grün, 8–14 gelb, ab 15 rot.
  // „ab“ = erstes Mal fällig, solange sie noch nie erledigt wurde (verteilt, damit nicht alles auf einmal kommt).
  const SPECIAL_REGELMAESSIG = [
    { aufgabe: 'Kühlschrank auswischen', monate: 1, ab: '20261214' },
    { aufgabe: 'Waschmaschine reinigen', monate: 2, ab: '20261221' },
    { aufgabe: 'Fenster putzen', monate: 3, ab: '20270111' }
  ];
  // Schnell-Knöpfe ohne Rhythmus: ein Tipp trägt sie als Special-Aufgabe ein
  const SPECIAL_SCHNELL = ['Altglas wegbringen', 'Pfandflaschen wegbringen'];
  // Checkliste unter einer Hauptaufgabe, pro Runde abhaken (Spülmaschinen-Sieb gehört fest zur Küche, Levi 03.12.)
  const PUTZ_CHECKLISTE = { 'Küche': ['Spülmaschinen-Sieb'], 'Bad': ['Duschabfluss'] };
  /** Gleicher Tag n Monate später (31.01. + 1 Monat → 28.02.). */
  function monatPlus(k, n) {
    const j = Number(k.slice(0, 4)), m = Number(k.slice(4, 6)) - 1 + n, t = Number(k.slice(6, 8));
    const d = new Date(j, m, 1);
    const letzter = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    return String(d.getFullYear()) + String(d.getMonth() + 1).padStart(2, '0') + String(Math.min(t, letzter)).padStart(2, '0');
  }
  function rhythmusText(monate) { return monate === 1 ? 'jeden Monat' : 'alle ' + monate + ' Monate'; }
  /** Zuletzt erledigt (Zeile mit erledigtVon/erledigtAm) einer Aufgabe der Art „Zusatz“ oder „Regelmäßig“, sonst null. */
  function zuletztErledigt(putz, art, aufgabe) {
    let best = null;
    for (const x of putz || []) {
      if (x.art !== art || x.aufgabe !== aufgabe || x.status !== 'erledigt' || !tagKey(x.erledigtAm)) continue;
      if (!best || zeitSchluessel(x.erledigtAm) >= zeitSchluessel(best.erledigtAm)) best = x;
    }
    return best;
  }
  /** Stand aller wiederkehrenden Special-Aufgaben: wann fällig, Ampel, wer macht es gerade, zuletzt erledigt. */
  function specialRegelmaessig(putz, heute) {
    return SPECIAL_REGELMAESSIG.map(r => {
      const zuletzt = zuletztErledigt(putz, 'Regelmäßig', r.aufgabe);
      const offen = (putz || []).find(x => x.art === 'Regelmäßig' && x.aufgabe === r.aufgabe && x.status === 'offen') || null;
      const faellig = zuletzt ? monatPlus(tagKey(zuletzt.erledigtAm), r.monate) : r.ab;
      const tag = heute >= faellig ? tageZwischen(faellig, heute) + 1 : 0;
      return { aufgabe: r.aufgabe, monate: r.monate, rhythmus: rhythmusText(r.monate), faellig, istFaellig: tag > 0,
        ampel: tag <= 0 ? '' : tag <= 7 ? 'grün' : tag <= 14 ? 'gelb' : 'rot',
        zustaendig: offen ? offen.zustaendig || '' : '', offenId: offen ? offen.id : '',
        zuletzt: zuletzt ? { id: zuletzt.id, von: zuletzt.erledigtVon, am: tagKey(zuletzt.erledigtAm) } : null };
    });
  }
  /** Abgehakte Punkte der Checkliste einer Hauptaufgabe in einer Runde (woche = TT.MM.JJJJ): { punkt: Zeile } */
  function putzCheckliste(putz, aufgabe, woche) {
    const r = {};
    for (const x of putz || []) if (x.art === 'Check' && x.aufgabe === aufgabe && x.woche === woche && x.status === 'erledigt') r[x.notiz] = x;
    return r;
  }

  // ---------- Einkaufsliste ----------
  /** Produkte für Suche/Auswahl: Treffer im Namen, in der Gruppe oder in den Stichwörtern, beste zuerst. */
  function sucheProdukte(produkte, text, anzahl) {
    const q = normalisiere(text).trim();
    const liste = (produkte || []).map(p => {
      if (!q) return { p, punkte: 1 };
      const name = normalisiere(p.produkt), rest = normalisiere((p.gruppe || '') + ' ' + (p.stichwoerter || ''));
      const punkte = name.startsWith(' ' + q) ? 4 : name.includes(' ' + q) ? 3 : name.includes(q) ? 2 : rest.includes(q) ? 1 : 0;
      return { p, punkte };
    }).filter(x => x.punkte > 0);
    liste.sort((a, b) => b.punkte - a.punkte || String(a.p.produkt).localeCompare(String(b.p.produkt), 'de'));
    return liste.slice(0, anzahl || liste.length).map(x => x.p);
  }
  /** Produktliste nach Gruppen, „Neu“ zuerst (die sollte jemand einsortieren), Rest alphabetisch. */
  function produktGruppen(produkte) {
    const map = new Map();
    for (const p of produkte || []) {
      const g = String(p.gruppe || '').trim() || 'Ohne Gruppe';
      if (!map.has(g)) map.set(g, []);
      map.get(g).push(p);
    }
    const namen = [...map.keys()].sort((a, b) => (a === 'Neu' ? -1 : b === 'Neu' ? 1 : a.localeCompare(b, 'de')));
    return namen.map(g => ({ gruppe: g, produkte: map.get(g).sort((a, b) => String(a.produkt).localeCompare(String(b.produkt), 'de')) }));
  }
  /** Bon-Zeile → Stichwort fürs Produkt: Kleinbuchstaben, ohne Zahlen/Mengen („HAUCHSCHN KH 1,59“ → „hauchschn kh“). */
  function bonStichwort(text) {
    return String(text || '').toLowerCase()
      .replace(/\d+([.,]\d+)?\s*(kg|g|l|ml|stk|st|x|%)?\b/g, ' ')
      .replace(/[^a-zäöüß ]+/g, ' ').split(' ').filter(w => w.length >= 2).join(' ').trim();
  }

  /** Name auf der Einkaufsliste: ähnliche Sorten zusammengefasst (von Levi so gewünscht), sonst Kurzname. */
  function einkaufsName(p) {
    const name = String(p && p.produkt || ''), gruppe = String(p && p.gruppe || '');
    if (/^käse$/i.test(gruppe.trim())) return 'Käse';
    if (/toast|sandwich/i.test(name)) return 'Toast';
    if (/brötchen|laugen|croissant/i.test(name)) return 'Brötchen';
    if (/aufschnitt/i.test(name)) return 'Aufschnitt';
    if (/tomaten$/i.test(kurzname(name)) && !/produkt/i.test(name)) return 'Tomaten';
    return kurzname(name);
  }
  /** Kurzer Name für Knöpfe: „Sandwichbrot / Toast (Körner …)“ → „Sandwichbrot“. */
  function kurzname(produkt) {
    return String(produkt || '').split('(')[0].split(' / ')[0].trim();
  }

  /** Gemeinsame Produkte für „Schnell hinzufügen“: häufig eingetragene zuerst, ohne das, was schon fehlt. */
  function schnellVorschlaege(produkte, einkauf, anzahl) {
    const fehlt = new Set((einkauf || []).filter(x => x.status === 'fehlt').map(x => normalisiere(x.name)));
    // (Knopf „Käse“ verschwindet, wenn „Käse“ schon fehlt; Knopf „Gouda“ gibt es nicht mehr einzeln)
    const fehltProdukt = new Set((einkauf || []).filter(x => x.status === 'fehlt').map(x => { const z = ordneZu(x.name, produkte); return z && z.produkt; }).filter(Boolean));
    const haeufig = {};
    for (const x of einkauf || []) { const k = normalisiere(x.name); haeufig[k] = (haeufig[k] || 0) + 1; }
    const gesehen = new Set();
    return (produkte || [])
      .filter(p => regel(p.entscheidung) === 'teilen' && !fehltProdukt.has(p.produkt))
      .map((p, i) => ({ name: einkaufsName(p), i }))
      .filter(x => { const k = normalisiere(x.name); if (!x.name || fehlt.has(k) || gesehen.has(k)) return false; gesehen.add(k); return true; })
      .sort((a, b) => (haeufig[normalisiere(b.name)] || 0) - (haeufig[normalisiere(a.name)] || 0) || a.i - b.i)
      .slice(0, anzahl || 12)
      .map(x => x.name);
  }

  /** Welche offenen Einkaufs-Einträge ein Bon erledigt: gleiches Produkt aus der Produktliste
   *  oder der Name (auch ohne Plural-Endung) steht als Wortanfang auf dem Bon.
   *  Nur Einträge, die am oder vor dem Einkaufstag eingetragen wurden – wer einen alten Bon später scannt,
   *  hakt nichts ab, was danach wieder neu auf die Liste kam. bonDatum/heute: „TT.MM.JJJJ“. */
  function einkaufTreffer(einkauf, bonTexte, produkte, bonDatum, heute) {
    const tag = (t) => zeitSchluessel(t).slice(0, 8);
    const heuteTag = tag(heute) || '99999999';
    const bonTag = tag(bonDatum) || heuteTag;
    einkauf = (einkauf || []).filter(x => (tag(x.erstellt) || heuteTag) <= bonTag);
    const texte = (bonTexte || []).map(normalisiere);
    const bonProdukte = new Set((bonTexte || []).map(t => { const z = ordneZu(t, produkte); return z && z.produkt; }).filter(Boolean));
    const bonNamen = new Set((produkte || []).filter(p => bonProdukte.has(p.produkt)).map(p => normalisiere(einkaufsName(p))));
    return (einkauf || []).filter(x => x.status === 'fehlt').filter(x => {
      const z = ordneZu(x.name, produkte);
      if (z && bonProdukte.has(z.produkt)) return true;
      if (bonNamen.has(normalisiere(x.name))) return true;
      const k = normalisiere(x.name).trim();
      const formen = [k, k.replace(/(en|n|e|s)$/, '')].filter(f => f.length >= 4);
      return texte.some(t => formen.some(f => t.includes(' ' + f)));
    });
  }

  /** Zahlungen pro Paar (ohne Vereinfachen): jede offene Paar-Schuld wird direkt beglichen. */
  function paarZahlungen(paar) {
    const z = [];
    PERSONEN.forEach((a, i) => PERSONEN.slice(i + 1).forEach(b => {
      const c = paar[a][b];
      if (c > 0) z.push({ von: b, an: a, cent: c });
      if (c < 0) z.push({ von: a, an: b, cent: -c });
    }));
    return z.sort((x, y) => y.cent - x.cent);
  }

  /** Zeitstempel „TT.MM.JJJJ HH:MM“ (auch in längerem Text) → sortierbarer Schlüssel „JJJJMMTTHHMM“. */
  function zeitSchluessel(text) {
    const m = String(text || '').match(/(\d{1,2})\.(\d{1,2})\.(\d{4})(?:,?\s+(\d{1,2}):(\d{2}))?/);
    if (!m) return '';
    const zwei = (x) => String(x || 0).padStart(2, '0');
    return m[3] + zwei(m[2]) + zwei(m[1]) + zwei(m[4]) + zwei(m[5]);
  }

  /** Protokoll: jede Änderung am Kontostand in zeitlicher Reihenfolge, mit Stand vorher und nachher.
   *  buchungen in Reihenfolge des Sheets (älteste zuerst), salden in Cent. Stornos sind eigene Ereignisse. */
  function protokoll(buchungen) {
    const ereignisse = [];
    buchungen.forEach((b, i) => {
      ereignisse.push({ id: b.id, art: 'buchung', b, zeit: zeitSchluessel(b.erstellt), nr: i, aenderung: b.salden });
      if (b.storniert) {
        const minus = {}; PERSONEN.forEach(p => { minus[p] = -(b.salden[p] || 0); });
        ereignisse.push({ id: b.id + ':storno', art: 'storno', b, zeit: zeitSchluessel(b.storniert) || zeitSchluessel(b.erstellt), nr: i + 0.5, aenderung: minus });
      }
    });
    ereignisse.sort((x, y) => (x.zeit && y.zeit && x.zeit !== y.zeit) ? (x.zeit < y.zeit ? -1 : 1) : x.nr - y.nr);
    const stand = {}; PERSONEN.forEach(p => { stand[p] = 0; });
    for (const e of ereignisse) {
      e.vorher = { ...stand };
      PERSONEN.forEach(p => { stand[p] += e.aenderung[p] || 0; });
      e.nachher = { ...stand };
    }
    return ereignisse.reverse();
  }

  /** Möglichst wenige Zahlungen, damit alle bei 0 landen. salden in Cent (positiv = bekommt). */
  function ausgleichVorschlag(salden) {
    const plus = PERSONEN.filter(p => salden[p] > 0).map(p => ({ p, c: salden[p] })).sort((a, b) => b.c - a.c);
    const minus = PERSONEN.filter(p => salden[p] < 0).map(p => ({ p, c: -salden[p] })).sort((a, b) => b.c - a.c);
    const zahlungen = [];
    let i = 0, j = 0;
    while (i < minus.length && j < plus.length) {
      const c = Math.min(minus[i].c, plus[j].c);
      if (c > 0) zahlungen.push({ von: minus[i].p, an: plus[j].p, cent: c });
      minus[i].c -= c; plus[j].c -= c;
      if (!minus[i].c) i++;
      if (!plus[j].c) j++;
    }
    return zahlungen;
  }

  const api = { PERSONEN, einkaufsName, sucheProdukte, produktGruppen, bonStichwort, monatsUebersicht, tagKey, keyZuDatum, keyZuIso, antwortenAus, personenAus, abwesend, zuhauseStatus, anstehend, tagPlus, geburtstage, einkaufNachGruppen, PUTZ_AUFGABEN, PUTZ_START, PUTZ_TAGE, SPECIAL_REGELMAESSIG, SPECIAL_SCHNELL, PUTZ_CHECKLISTE, monatPlus, zuletztErledigt, specialRegelmaessig, putzCheckliste, putzZuordnung, putzZuordnungMitTausch, putzAmpel, putzHaupt, putzSerie, rundenStart, tageZwischen, kurzname, schnellVorschlaege, einkaufTreffer, paarSalden, paarZahlungen, protokoll, zeitSchluessel, bonSalden, ausgabeSalden, ausgleichSalden, ausgleichVorschlag, verteile, normalisiere, bereinige, zuCent, euro, leseBon, art, ordneZu, regel, baueEintraege, aktualisiereZuordnung, istGeteilt, personenVon, rechne };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WG = api;
})(typeof window !== 'undefined' ? window : globalThis);
