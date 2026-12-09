// Kontostand: Bon, Ausgabe, Ausgleich und Ausgleichsvorschlag
const WG = require('../logic.js');
let ok = true;
const pruefe = (name, wert, soll) => { const g = JSON.stringify(wert) === JSON.stringify(soll); ok = ok && g; console.log(g ? '✔' : '✘', name, g ? '' : JSON.stringify(wert) + ' ≠ ' + JSON.stringify(soll)); };
const summe = (s) => WG.PERSONEN.reduce((a, p) => a + s[p], 0);
// Beispiel-Startstand (erfundene Zahlen)
const start = { Levi: 10000, Emil: -12000, Rieke: 2000 };
pruefe('Startstand geht auf', summe(start), 0);
pruefe('Vorschlag Startstand', WG.ausgleichVorschlag(start), [{ von: 'Emil', an: 'Levi', cent: 10000 }, { von: 'Emil', an: 'Rieke', cent: 2000 }]);
// gemischter Bon (aus test.js): Levi zahlt, Anteile Levi 450, Emil 450, Rieke 200
const r = { gemeinsamCent: 1100, proPerson: { Levi: 450, Emil: 450, Rieke: 200 } };
const b = WG.bonSalden(r, 'Levi');
pruefe('Bon-Salden', b, { Levi: 650, Emil: -450, Rieke: -200 });
pruefe('Bon geht auf', summe(b), 0);
// Emil zahlt, aber nur Levi und Rieke teilen
pruefe('Zahler teilt nicht mit', WG.bonSalden({ gemeinsamCent: 1000, proPerson: { Levi: 500, Rieke: 500 } }, 'Emil'), { Levi: -500, Emil: 1000, Rieke: -500 });
const a = WG.ausgabeSalden(4000, 'Rieke', ['Levi', 'Emil', 'Rieke']);
pruefe('Ausgabe 40 € ÷3', a, { Levi: -1333, Emil: -1333, Rieke: 2666 });
pruefe('Ausgabe geht auf', summe(a), 0);
pruefe('Ausgleich Emil → Levi 50 €', WG.ausgleichSalden(5000, 'Emil', 'Levi'), { Levi: -5000, Emil: 5000, Rieke: 0 });
pruefe('Nichts offen', WG.ausgleichVorschlag({ Levi: 0, Emil: 0, Rieke: 0 }), []);
// Paarweise Salden (wie Splitwise pro Person), erfundene Zahlen
const paar = WG.paarSalden([
  { Levi: 5000, Emil: -5000, Rieke: 0 },          // Startstand: Emil schuldet Levi 50 €
  { Levi: -700, Emil: 0, Rieke: 700 },            // Startstand: Levi schuldet Rieke 7 €
  { Levi: 650, Emil: -450, Rieke: -200 },         // Bon von Levi
  { Levi: -2000, Emil: 2000, Rieke: 0 }           // Ausgleich Emil → Levi 20 €
]);
pruefe('Paar Emil schuldet Levi', paar.Levi.Emil, 5000 + 450 - 2000);
pruefe('Paar Levi schuldet Rieke', paar.Levi.Rieke, -700 + 200);
pruefe('Paar spiegelbildlich', paar.Emil.Levi, -paar.Levi.Emil);
pruefe('Paar Emil–Rieke leer', paar.Emil.Rieke, 0);
pruefe('Paare passen zum Gesamtstand Levi', paar.Levi.Emil + paar.Levi.Rieke, 5000 - 700 + 650 - 2000);
pruefe('Ausgabe ÷3 paarweise', WG.paarSalden([WG.ausgabeSalden(4000, 'Rieke', ['Levi', 'Emil', 'Rieke'])]).Rieke, { Levi: 1333, Emil: 1333 });
// Zahlungen pro Paar (ohne Vereinfachen)
pruefe('Paar-Zahlungen', WG.paarZahlungen(WG.paarSalden([{ Levi: 5000, Emil: -5000, Rieke: 0 }, { Levi: -700, Emil: 0, Rieke: 700 }])),
  [{ von: 'Emil', an: 'Levi', cent: 5000 }, { von: 'Levi', an: 'Rieke', cent: 700 }]);
pruefe('Vereinfacht', WG.ausgleichVorschlag({ Levi: 4300, Emil: -5000, Rieke: 700 }),
  [{ von: 'Emil', an: 'Levi', cent: 4300 }, { von: 'Emil', an: 'Rieke', cent: 700 }]);
// Protokoll mit Storno, erfundene Zahlen
const pr = WG.protokoll([
  { id: 'a', erstellt: '28.11.2026 10:00', salden: { Levi: 5000, Emil: -5000, Rieke: 0 }, storniert: '' },
  { id: 'b', erstellt: '28.11.2026 11:00', salden: { Levi: 600, Emil: -300, Rieke: -300 }, storniert: 'storniert von Emil am 28.11.2026 12:00' },
  { id: 'c', erstellt: '28.11.2026 11:30', salden: { Levi: -1000, Emil: 1000, Rieke: 0 }, storniert: '' }
]);
pruefe('Protokoll Reihenfolge', pr.map(e => e.id), ['b:storno', 'c', 'b', 'a']);
pruefe('Protokoll Storno vorher', pr[0].vorher, { Levi: 4600, Emil: -4300, Rieke: -300 });
pruefe('Protokoll Storno nachher', pr[0].nachher, { Levi: 4000, Emil: -4000, Rieke: 0 });
// Einkaufsliste (erfundene Einträge)
const produkteE = [
  { produkt: 'Toilettenpapier', entscheidung: 'teilen', stichwoerter: 'toilettenpapier, klopapier' },
  { produkt: 'Haferdrink', entscheidung: 'teilen', stichwoerter: 'haferdrink, hafer drink, hafer' },
  { produkt: 'Sandwichbrot / Toast (Körner, Vollkorn)', entscheidung: 'teilen', stichwoerter: 'sandwich, toast' },
  { produkt: 'Chips (Kesselchips)', entscheidung: 'privat', stichwoerter: 'chips' }
];
pruefe('Kurzname', WG.kurzname('Sandwichbrot / Toast (Körner, Vollkorn)'), 'Sandwichbrot');
const liste = [{ id: '1', name: 'Klopapier', status: 'fehlt' }, { id: '2', name: 'Zwiebeln', status: 'fehlt' },
  { id: '3', name: 'Haferdrink', status: 'erledigt' }, { id: '4', name: 'Tomaten', status: 'fehlt' }];
pruefe('Schnell: nur Geteiltes, ohne Fehlendes', WG.schnellVorschlaege(produkteE, liste), ['Haferdrink', 'Toast']);
pruefe('Bon hakt ab (Produkt + Plural)', WG.einkaufTreffer(liste, ['KLOPAPIER 8X150', 'ZWIEBEL 1KG', 'TOFU NATUR'], produkteE).map(x => x.id), ['1', '2']);
// Alter Bon hakt nichts ab, was erst nach dem Einkauf auf die Liste kam
const mitZeit = [{ id: 'x', name: 'Klopapier', status: 'fehlt', erstellt: '20.11.2026 09:00' },
  { id: 'y', name: 'Zwiebeln', status: 'fehlt', erstellt: '25.11.2026 18:00' }, { id: 'z', name: 'Tomaten', status: 'fehlt', erstellt: '' }];
pruefe('Bon vom 22.11. am 28.11. gescannt', WG.einkaufTreffer(mitZeit, ['KLOPAPIER', 'ZWIEBEL', 'TOMATEN'], produkteE, '22.11.2026', '28.11.2026').map(x => x.id), ['x']);
pruefe('Bon von heute', WG.einkaufTreffer(mitZeit, ['KLOPAPIER', 'ZWIEBEL', 'TOMATEN'], produkteE, '28.11.2026', '28.11.2026').map(x => x.id), ['x', 'y', 'z']);
// Haushalt (erfundene Einträge)
const hh = [
  { id: 'w', art: 'Abwesenheit', titel: 'Emil ist weg', von: '05.12.2026', bis: '07.12.2026', personen: 'Emil', status: 'offen' },
  { id: 't', art: 'Termin', titel: 'Handwerker', von: '06.12.2026', uhrzeit: '10–12 Uhr', zuhause: true, antworten: 'Rieke:nein', status: 'offen' },
  { id: 'u', art: 'Termin', titel: 'WG-Abend', von: '13.12.2026', status: 'offen' },
  { id: 'h', art: 'Hinweis', titel: 'Abfluss langsam', status: 'offen' }
];
pruefe('tagKey', [WG.tagKey('5.12.2026'), WG.tagKey('2026-12-05'), WG.tagKey('')], ['20261205', '20261205', '']);
pruefe('Emil weg am 6.12.', WG.abwesend(hh, 'Emil', '20261206'), true);
pruefe('Emil da am 8.12.', WG.abwesend(hh, 'Emil', '20261208'), false);
pruefe('Wer ist zu Hause', WG.zuhauseStatus(hh[1], hh), { Levi: 'offen', Emil: 'weg', Rieke: 'nein' });
pruefe('Diese Woche', WG.anstehend(hh, '20261201', '20261207').map(x => x.id), ['w', 't']);
pruefe('tagPlus', WG.tagPlus('20261228', 6), '20270103');
// Monatsübersicht (erfundene Zahlen)
const mu = WG.monatsUebersicht([
  { datum: '02.11.2026', art: 'Bon', betrag: 1100, bezahltVon: 'Levi', salden: { Levi: 650, Emil: -450, Rieke: -200 } },
  { datum: '20.11.2026', art: 'Ausgabe', betrag: 900, bezahltVon: 'Emil', salden: { Levi: -300, Emil: 600, Rieke: -300 } },
  { datum: '21.11.2026', art: 'Ausgleich', betrag: 500, bezahltVon: 'Emil', salden: { Levi: -500, Emil: 500, Rieke: 0 } },
  { datum: '01.12.2026', art: 'Bon', betrag: 300, bezahltVon: 'Rieke', salden: { Levi: -100, Emil: -100, Rieke: 200 }, storniert: 'storniert' }
]);
pruefe('Monat: nur Bons/Ausgaben, ohne Storno', mu.map(m => [m.monat, m.summe, m.anzahl]), [['202611', 2000, 2]]);
pruefe('Monat: bezahlt', mu[0].bezahlt, { Levi: 1100, Emil: 900, Rieke: 0 });
pruefe('Monat: Anteile', mu[0].anteil, { Levi: 750, Emil: 750, Rieke: 500 });
// Sammel-Update 4.3: abgekürzte Bonwörter, Einkaufsnamen, Abhaken über den Einkaufsnamen
const prod43 = [
  { produkt: 'Gouda (Scheiben, jung, gerieben)', entscheidung: 'Teilen', gruppe: 'Käse', stichwoerter: 'gouda' },
  { produkt: 'Butterkäse', entscheidung: 'Teilen', gruppe: 'Käse', stichwoerter: 'butterkäse' },
  { produkt: 'Sandwichbrot / Toast (Körner, Vollkorn, Dinkel)', entscheidung: 'Teilen', gruppe: 'Brot & Brötchen', stichwoerter: 'sandwich, toast, dinkelsandwich' },
  { produkt: 'Veganer Aufschnitt (Hauchschnitt Curry, Schinken Spicker, Salami)', entscheidung: 'Teilen', gruppe: 'Aufschnitt & Frühstück', stichwoerter: 'hauchschnitt, spicker, salami, aufschnitt, schinken' },
  { produkt: 'Zwiebeln', entscheidung: 'Teilen', gruppe: 'Obst & Gemüse', stichwoerter: 'zwiebel' },
  { produkt: 'Rispentomaten', entscheidung: 'Teilen', gruppe: 'Obst & Gemüse', stichwoerter: 'rispentomate, tomate' },
  { produkt: 'Cherrytomaten', entscheidung: 'Teilen', gruppe: 'Obst & Gemüse', stichwoerter: 'cherrytomate' },
  { produkt: 'Tomatenprodukte (passiert, gehackt)', entscheidung: 'Teilen', gruppe: 'Nudeln, Saucen, Basics', stichwoerter: 'passiert, gehackt' }
];
pruefe('HAUCHSCHN KH erkannt', (WG.ordneZu('HAUCHSCHN KH', prod43) || {}).produkt, prod43[3].produkt);
pruefe('Kein falscher Treffer bei kurzen Wörtern', WG.ordneZu('KH 1,59', prod43), null);
pruefe('Einkaufsnamen', prod43.map(WG.einkaufsName), ['Käse', 'Käse', 'Toast', 'Aufschnitt', 'Zwiebeln', 'Tomaten', 'Tomaten', 'Tomatenprodukte']);
pruefe('Schnell: zusammengefasst', WG.schnellVorschlaege(prod43, []), ['Käse', 'Toast', 'Aufschnitt', 'Zwiebeln', 'Tomaten', 'Tomatenprodukte']);
pruefe('Schnell: Käse fehlt schon', WG.schnellVorschlaege(prod43, [{ name: 'Käse', status: 'fehlt' }]).includes('Käse'), false);
pruefe('Bon hakt Käse und Veganer Aufschnitt ab', WG.einkaufTreffer([{ id: 'k', name: 'Käse', status: 'fehlt' }, { id: 'a', name: 'Veganer Aufschnitt', status: 'fehlt' }],
  ['GOUDA', 'HAUCHSCHN KH'], prod43).map(x => x.id), ['k', 'a']);
pruefe('Bon-Stichwort', [WG.bonStichwort('HAUCHSCHN KH 1,59'), WG.bonStichwort('Champignon braun 250g'), WG.bonStichwort('NOUGAT BITS')], ['hauchschn kh', 'champignon braun', 'nougat bits']);
pruefe('Produkt suchen', WG.sucheProdukte(prod43, 'auf', 3).map(p => p.produkt), [prod43[3].produkt]);
pruefe('Produkt suchen über Stichwort', WG.sucheProdukte(prod43, 'gouda', 2).map(p => p.produkt)[0], prod43[0].produkt);
pruefe('Gruppen, Neu zuerst', WG.produktGruppen([...prod43, { produkt: 'X', gruppe: 'Neu' }]).map(g => g.gruppe)[0], 'Neu');
// 4.5: Putzplan (10-Tage-Runden), Geburtstage, Einkauf nach Gruppen
pruefe('Putzplan Start 30.11.', WG.putzZuordnung('20261130'), { 'Küche': 'Rieke', Bad: 'Levi', 'Staub & Boden': 'Emil' });
pruefe('Runde 2 beginnt am 10.12.', WG.rundenStart('20261210'), '20261210');
pruefe('9.12. gehört noch zu Runde 1', WG.rundenStart('20261209'), '20261130');
pruefe('Putzplan rückt alle 10 Tage weiter', WG.putzZuordnung('20261210'), { 'Küche': 'Emil', Bad: 'Rieke', 'Staub & Boden': 'Levi' });
pruefe('Nach 3 Runden wieder wie am Start', WG.putzZuordnung('20261230'), WG.putzZuordnung('20261130'));
pruefe('Ampel: Tag 7 grün, Tag 8 gelb, Tag 9 gelb, Tag 10 rot',
  ['20261206', '20261207', '20261208', '20261209'].map(t => WG.putzAmpel('20261130', t).farbe), ['grün', 'gelb', 'gelb', 'rot']);
const putzFertig = (am) => WG.PUTZ_AUFGABEN.map(a => ({ art: 'Haupt', aufgabe: a, woche: '30.11.2026', status: 'erledigt', erledigtAm: am }));
pruefe('Saubere Runde zählt', WG.putzSerie(putzFertig('05.12.2026 10:00'), '20261212'), 1);
pruefe('Erst an Tag 10 erledigt: keine saubere Runde', WG.putzSerie(putzFertig('09.12.2026 10:00'), '20261212'), 0);
pruefe('Laufende Runde bricht die Serie nicht', WG.putzSerie(putzFertig('05.12.2026 10:00'), '20261215'), 1);
pruefe('Verpasste Runde bricht die Serie', WG.putzSerie(putzFertig('05.12.2026 10:00'), '20261219'), 0);
const weg = (von, bis) => [{ art: 'Abwesenheit', personen: 'Emil', von, bis, status: 'offen' }];
const emil = (h) => WG.putzHaupt([], h, '20261201').find(x => x.aufgabe === 'Staub & Boden');
pruefe('7 Tage weg: die anderen teilen auf', emil(weg('30.11.2026', '06.12.2026')).fuer, ['Levi', 'Rieke']);
pruefe('5 Tage weg: kann tauschen, Aufgabe bleibt', [emil(weg('01.12.2026', '05.12.2026')).tauschbar, emil(weg('01.12.2026', '05.12.2026')).fuer], [true, ['Emil']]);
// Seit 4.10: Tauschen auch ohne Abwesenheit, solange die Runde nicht rot ist und die Aufgabe offen und nicht schon getauscht ist
pruefe('Ohne Abwesenheit: kann tauschen', emil([]).tauschbar, true);
pruefe('7 Tage weg: kein Tausch (die anderen teilen auf)', emil(weg('30.11.2026', '06.12.2026')).tauschbar, false);
const hAm = (putz, tag, aufgabe) => WG.putzHaupt(putz, [], tag).find(x => x.aktuell && x.aufgabe === aufgabe);
pruefe('Rote Phase (Tag 10): kein Tausch mehr', hAm([], '20261209', 'Staub & Boden').tauschbar, false);
pruefe('Tag 9 (gelb): noch tauschbar', hAm([], '20261208', 'Staub & Boden').tauschbar, true);
pruefe('Erledigte Aufgabe: kein Tausch', hAm([{ art: 'Haupt', aufgabe: 'Staub & Boden', woche: '30.11.2026', status: 'erledigt' }], '20261201', 'Staub & Boden').tauschbar, false);
const angebotAlle = { art: 'Tausch', aufgabe: 'Staub & Boden', woche: '30.11.2026', eingetragenVon: 'Emil', notiz: '', status: 'offen' };
const angebotDirekt = { ...angebotAlle, notiz: 'Rieke' };
pruefe('Angebot an alle sichtbar', hAm([angebotAlle], '20261201', 'Staub & Boden').angebot.notiz, '');
pruefe('Direktes Angebot: Empfänger steht in der Notiz', hAm([angebotDirekt], '20261201', 'Staub & Boden').angebot.notiz, 'Rieke');
pruefe('Angebot läuft in der roten Phase ab', hAm([angebotDirekt], '20261209', 'Staub & Boden').angebot, null);
const absage = { ...angebotDirekt, status: 'abgelehnt', zustaendig: 'Rieke' };
pruefe('Absage sichtbar, kein offenes Angebot mehr', [hAm([absage], '20261201', 'Staub & Boden').angebot, hAm([absage], '20261201', 'Staub & Boden').absage.zustaendig], [null, 'Rieke']);
pruefe('Absage ändert die Zuordnung nicht', WG.putzZuordnungMitTausch([absage], '20261130'), WG.putzZuordnung('20261130'));
const teil = [{ art: 'Haupt', aufgabe: 'Bad', woche: '30.11.2026', status: 'teilweise', notiz: 'Dusche fehlt noch', erledigtVon: 'Levi', erledigtAm: '02.12.2026 18:00' }];
pruefe('Teilweise erledigt: bleibt offen, mit Notiz', [hAm(teil, '20261203', 'Bad').erledigt, hAm(teil, '20261203', 'Bad').teilweise, hAm(teil, '20261203', 'Bad').teilNotiz, hAm(teil, '20261203', 'Bad').teilVon], [false, true, 'Dusche fehlt noch', 'Levi']);
pruefe('Teilweise erledigt: Ampel läuft weiter', hAm(teil, '20261208', 'Bad').ampel.farbe, 'gelb');
pruefe('Teilweise erledigt: keine saubere Runde', WG.putzSerie([...teil, ...putzFertig('05.12.2026 10:00').filter(x => x.aufgabe !== 'Bad')], '20261212'), 0);
const tausch = [{ art: 'Tausch', aufgabe: 'Staub & Boden', woche: '30.11.2026', eingetragenVon: 'Emil', zustaendig: 'Levi', status: 'angenommen' }];
pruefe('Tausch angenommen: Levi macht Staub & Boden, Emil Bad', WG.putzZuordnungMitTausch(tausch, '20261130'), { 'Küche': 'Rieke', Bad: 'Emil', 'Staub & Boden': 'Levi' });
pruefe('Tausch gilt nur für die eine Runde', WG.putzZuordnungMitTausch(tausch, '20261210'), WG.putzZuordnung('20261210'));
pruefe('Offene Aufgabe der Vorrunde bleibt sichtbar', WG.putzHaupt([], [], '20261211').filter(h => !h.aktuell).length, 3);
pruefe('Erledigte Vorrunde verschwindet', WG.putzHaupt(putzFertig('02.12.2026 10:00'), [], '20261211').filter(h => !h.aktuell).length, 0);
pruefe('Vor dem Start: erste Runde, grün', WG.putzHaupt([], [], '20261129').map(h => h.ampel.farbe), ['grün', 'grün', 'grün']);
pruefe('Geburtstage über den Jahreswechsel', WG.geburtstage({ Emil: { geburtstag: '02.01.1998' }, Levi: { geburtstag: '' } }, '20261228', '20270104'), [{ name: 'Emil', tag: '20270102', geboren: '19980102', alter: 29 }]);
pruefe('29.02. in Nicht-Schaltjahren am 28.02.', WG.geburtstage({ Rieke: { geburtstag: '29.02.2000' } }, '20270201', '20270331'), [{ name: 'Rieke', tag: '20270228', geboren: '20000229', alter: 27 }]);
pruefe('Einkauf nach Gruppen', WG.einkaufNachGruppen([{ name: 'Zwiebeln' }, { name: 'Klopapier' }, { name: 'Käse' }, { name: 'Toast' }], prod43).map(g => g.gruppe),
  ['Käse', 'Brot & Brötchen', 'Obst & Gemüse', 'Sonstiges']);
if (!ok) process.exitCode = 1;
