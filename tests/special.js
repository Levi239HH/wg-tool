// Wiederkehrende Special-Aufgaben und Checkliste (seit 4.9). Start: node tests/special.js
const WG = require('../logic.js');
let ok = true;
const pruefe = (name, wert, soll) => { const g = JSON.stringify(wert) === JSON.stringify(soll); ok = ok && g; console.log(g ? '✔' : '✘', name, g ? '' : JSON.stringify(wert) + ' ≠ ' + JSON.stringify(soll)); };

pruefe('Monat später', WG.monatPlus('20261212', 1), '20270112');
pruefe('31.01. + 1 Monat = 28.02.', WG.monatPlus('20270131', 1), '20270228');
pruefe('3 Monate über den Jahreswechsel', WG.monatPlus('20261115', 3), '20270215');

const stand = (putz, heute, aufgabe) => WG.specialRegelmaessig(putz, heute).find(r => r.aufgabe === aufgabe);
let r = stand([], '20261205', 'Kühlschrank auswischen');
pruefe('Noch nie erledigt: erst ab dem Startdatum fällig', [r.istFaellig, r.faellig, r.zuletzt], [false, '20261214', null]);
r = stand([], '20261214', 'Kühlschrank auswischen');
pruefe('Am Startdatum fällig, grün', [r.istFaellig, r.ampel], [true, 'grün']);
pruefe('Tag 8 gelb, Tag 15 rot', [stand([], '20261221', 'Kühlschrank auswischen').ampel, stand([], '20261228', 'Kühlschrank auswischen').ampel], ['gelb', 'rot']);

const putz = [
  { id: 'a', art: 'Regelmäßig', aufgabe: 'Waschmaschine reinigen', status: 'erledigt', erledigtVon: 'Emil', erledigtAm: '12.11.2026 18:00' },
  { id: 'b', art: 'Regelmäßig', aufgabe: 'Waschmaschine reinigen', status: 'erledigt', erledigtVon: 'Levi', erledigtAm: '03.12.2026 10:00' },
  { id: 'c', art: 'Regelmäßig', aufgabe: 'Fenster putzen', status: 'offen', zustaendig: 'Rieke' }
];
r = stand(putz, '20261210', 'Waschmaschine reinigen');
pruefe('Zuletzt = neueste Erledigung, nächstes Mal 2 Monate später', [r.zuletzt, r.faellig, r.istFaellig], [{ id: 'b', von: 'Levi', am: '20261203' }, '20270203', false]);
pruefe('Rhythmus-Text', [r.rhythmus, stand(putz, '20261210', 'Kühlschrank auswischen').rhythmus], ['alle 2 Monate', 'jeden Monat']);
r = stand(putz, '20270201', 'Fenster putzen');
pruefe('Offene Zeile: wer macht es', [r.zustaendig, r.offenId, r.istFaellig], ['Rieke', 'c', true]);

pruefe('Zuletzt erledigte Special-Aufgabe (Altglas)', WG.zuletztErledigt([
  { art: 'Zusatz', aufgabe: 'Altglas wegbringen', status: 'erledigt', erledigtVon: 'Rieke', erledigtAm: '01.12.2026 09:00' },
  { art: 'Zusatz', aufgabe: 'Altglas wegbringen', status: 'erledigt', erledigtVon: 'Emil', erledigtAm: '20.11.2026 09:00' },
  { art: 'Zusatz', aufgabe: 'Altglas wegbringen', status: 'offen' }], 'Zusatz', 'Altglas wegbringen').erledigtVon, 'Rieke');

const check = WG.putzCheckliste([
  { art: 'Check', aufgabe: 'Bad', woche: '30.11.2026', notiz: 'Duschabfluss', status: 'erledigt', erledigtVon: 'Levi' },
  { art: 'Check', aufgabe: 'Bad', woche: '10.12.2026', notiz: 'Duschabfluss', status: 'offen' }], 'Bad', '30.11.2026');
pruefe('Checkliste pro Runde', Object.keys(check), ['Duschabfluss']);
pruefe('Checklisten: Sieb bei Küche, Duschabfluss bei Bad', WG.PUTZ_CHECKLISTE, { 'Küche': ['Spülmaschinen-Sieb'], 'Bad': ['Duschabfluss'] });
pruefe('Sieb ist keine eigene regelmäßige Aufgabe mehr', WG.SPECIAL_REGELMAESSIG.map(r => r.aufgabe), ['Kühlschrank auswischen', 'Waschmaschine reinigen', 'Fenster putzen']);
process.exitCode = ok ? 0 : 1;
