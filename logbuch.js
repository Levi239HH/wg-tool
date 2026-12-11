// Logbuch: Was ist neu? Neueste Version oben. Bei jedem Update hier einen Eintrag ergänzen.
window.WG_LOGBUCH = [
  { version: '4.11.2', datum: '11.12.2026', punkte: [
    'Bon scannen: EDEKA-Bons mit „Name + Einzelpreis x Menge“ in einer Zeile (z. B. „Bio E.ve.Hafe 0,99 € x 3“) werden jetzt richtig gelesen – vorher wurde manchmal eine falsche Zahl aus der MwSt-Tabelle als Bonsumme übernommen.'
  ] },
  { version: '4.11.1', datum: '11.12.2026', punkte: [
    'Bon scannen: Bei „Bon prüfen“ gibt es jetzt den Knopf „OCR-Rohtext kopieren“ – hilft dabei, einen falsch gelesenen Bon genau zu melden.'
  ] },
  { version: '4.11', datum: '11.12.2026', punkte: [
    'Bon scannen: Die Kopfzeilen-Erkennung ist jetzt robuster – sie prüft automatisch, bei welcher Zeile die erkannten Positionen zur Bonsumme passen, statt sich nur auf Groß-/Kleinschreibung zu verlassen. Dazu ein neues Mengenformat erkannt: „0,99 € x 3“ (Einzelpreis vor der Menge, ohne „Stk“ – z. B. bei EDEKA).'
  ] },
  { version: '4.10.1', datum: '09.12.2026', punkte: [
    'Putzplan und Special-Aufgaben: Wenn du einen Haken wegnehmen willst, den jemand anderes gesetzt hat, fragt die App vorher kurz nach. So wird nichts aus Versehen auf „offen“ gestellt.'
  ] },
  { version: '4.10', datum: '09.12.2026', punkte: [
    'Putzplan – Tauschen: Du kannst deine Aufgabe jetzt immer anbieten, nicht nur bei Abwesenheit. Entweder „an alle“ (wer zuerst tippt, bekommt sie) oder direkt „an Emil“ / „an Rieke“. Die Person kann annehmen oder ablehnen; bei einer Absage bleibt die Aufgabe bei dir und du siehst, wer abgelehnt hat. Das Angebot läuft ab, wenn die Runde rot wird (ab Tag 10).',
    'Putzplan – Teilweise erledigt: Tippe bei deiner Aufgabe auf „Teilweise erledigt“ und schreib kurz, was noch fehlt. Der Haken ist dann halb gefüllt, alle sehen die Notiz. Die Aufgabe zählt trotzdem noch nicht als erledigt, die Ampel läuft weiter.',
    'Neu im Apps Script (4.10): bitte einspielen, sonst klappen Direkt-Angebote und „teilweise erledigt“ nicht.'
  ] },
  { version: '4.9.3', datum: '08.12.2026', punkte: [
    'Die untere Leiste (Start · Finanzen · Einkauf · Haushalt) rutschte beim Scrollen manchmal kurz mit nach oben. Das ist jetzt behoben.'
  ] },
  { version: '4.9.2', datum: '03.12.2026', punkte: [
    'Bon scannen: Bons mit nur einem Artikel (z. B. budni) werden wieder erkannt. „Posten: 1“ wird nicht mehr als Artikel gelesen.'
  ] },
  { version: '4.9.1', datum: '03.12.2026', punkte: [
    'Bon scannen: Die erste Zeile auf dem Bon fehlt nicht mehr, wenn der Artikelname klein geschrieben ist (z. B. „Quarkkissenvanil“ bei Penny).'
  ] },
  { version: '4.9', datum: '03.12.2026', punkte: [
    'Eigene Einkaufslisten, z. B. für IKEA oder den Baumarkt: im Einkauf eine neue Liste anlegen, Namen wählen und ob alle sie sehen oder nur du. Nach dem Einkauf wird sie mit einem Tipp gelöscht.',
    'Special-Aufgaben kommen jetzt regelmäßig wieder: Kühlschrank jeden Monat, Waschmaschine alle 2 Monate, Fenster alle 3 Monate – mit „zuletzt: Name am Datum“.',
    'Altglas und Pfandflaschen trägst du jetzt mit einem Tipp als Special-Aufgabe ein.',
    'Kleine Checklisten im Putzplan: Spülmaschinen-Sieb bei der Küche, Duschabfluss beim Bad.'
  ] },
  { version: '4.8.3', datum: '03.12.2026', punkte: [
    'Putzplan: Wer weg ist, steht jetzt verständlich da – „die ganze Runde weg“ oder „in dieser Runde 9 von 10 Tagen weg“. Die Zahl gilt für die 10-Tage-Runde, nicht für die ganze Reise.'
  ] },
  { version: '4.8.2', datum: '03.12.2026', punkte: [
    'Kalender (Monat): Abwesenheiten sind jetzt ein dünner Streifen unten am Tag – von der ersten bis zur letzten Abwesenheit, pro Person in einer eigenen Farbe. Lange Reisen färben nicht mehr den ganzen Monat.',
    'Tippst du einen Tag an, steht eine Abwesenheit als kurze Zeile da: Titel, wer weg ist und von–bis. Antippen zum Bearbeiten.',
    'Den gleichen Tag nochmal antippen hebt die Auswahl wieder auf.'
  ] },
  { version: '4.8.1', datum: '29.11.2026', punkte: [
    'Neuer Text beim Hinweis auf die Benachrichtigungen.'
  ] },
  { version: '4.8', datum: '29.11.2026', punkte: [
    'Neu: Benachrichtigungen – unter Einstellungen einschalten und selbst wählen, was du bekommst.',
    'Zur Auswahl: Putzplan (gelb/rot morgens, Erinnern, Tausch, dringende Special-Aufgabe) und Haushalt (Hinweis, Termin mit „zu Hause“, Geburtstag). Mit Ruhezeit 22–8 Uhr. Auf dem iPhone geht das, wenn die App auf dem Home-Bildschirm liegt.',
    'Kontostand ausgleichen: Oben wählst du jetzt jedes Mal selbst „Pro Person“ oder „Vereinfacht“. Den Schalter für alle gibt es nicht mehr.',
    'Termine: Hast du „Ich bin zu Hause“ gesagt, steht der Termin ab 7 Tage vorher bei dir unter „Für dich“. Auch mehrere können zusagen – alle stehen dann dabei.',
    'Die Startseite lädt schneller: alles mit einer Anfrage statt sechs.'
  ] },
  { version: '4.7.3', datum: '29.11.2026', punkte: [
    'Der Hinweis auf eine neue Version in „Für dich“ hat jetzt ein kleines × zum Schließen.'
  ] },
  { version: '4.7.2', datum: '29.11.2026', punkte: [
    'Wenn jemand „Gruppenschulden vereinfachen“ umschaltet, steht das nicht mehr unter „Neues von den Stressis“ (im Protokoll bleibt es sichtbar).'
  ] },
  { version: '4.7.1', datum: '29.11.2026', punkte: [
    'Kontostand ausgleichen: Der Hinweis unter „Wer zahlt? / An wen?“ zeigt jetzt denselben Betrag wie die Vorschläge darüber (z. B. Emil zahlt Rieke 55,37 €). Vorher wurde dort mit dem Gesamtstand gerechnet.'
  ] },
  { version: '4.7', datum: '29.11.2026', punkte: [
    'Neuer Look „Ruhig in Brombeere“: eine Farbe in hellen und dunklen Stufen statt vieler verschiedener Lilatöne – auch im Dunkelmodus.',
    '„Für dich“ ist jetzt hell und passt zu den anderen Karten.',
    'Ruhiger fürs Auge: weniger Schriftgrößen, gleichmäßige Abstände, schlichte Zeichen statt bunter Emojis.',
    '„Bon scannen“ ist der Hauptknopf. In „Für dich“ sind die Knöpfe kräftig, solange du noch etwas auswählen musst.'
  ] },
  { version: '4.6', datum: '29.11.2026', punkte: [
    'Mehr Schutz für eure Daten: Ans Sheet kommt nur noch, wer den WG-Code hat. Du gibst ihn einmal unter Einstellungen → Verbindung zum Sheet ein, danach merkt sich die App ihn.',
    'Einladungslink: Unter Einstellungen → Verbindung zum Sheet kann Levi einen Link teilen, der Sheet-Link und WG-Code enthält. Öffnen oder in das Feld einfügen genügt – nichts abtippen.',
    'Gelöschte Produkte gehen nicht mehr verloren: Sie stehen im Sheet im Blatt „Produkte gelöscht“.',
    'Jeden Sonntag wird automatisch ein Backup des Sheets in Levis Google Drive gespeichert.'
  ] },
  { version: '4.5.5', datum: '29.11.2026', punkte: [
    'Mein Konto: Der Geburtstag steht jetzt über den Notfallkontakten.'
  ] },
  { version: '4.5.4', datum: '29.11.2026', punkte: [
    'In den Einstellungen heißt „Ich“ jetzt „Mein Konto“.'
  ] },
  { version: '4.5.3', datum: '29.11.2026', punkte: [
    'Viel mehr Konfetti, wenn du eine Putzaufgabe erledigst – und noch mehr, wenn ihr eine saubere Runde geschafft habt.',
    'Startseite: Statt „Dein Putzdienst“ steht jetzt „Du bist dran: …“.'
  ] },
  { version: '4.5.2', datum: '29.11.2026', punkte: [
    'Geburtstage mit Jahr: In „Diese Woche“ und im Kalender steht jetzt auch, wie alt jemand wird, und im Kalender das ganze Geburtsdatum.'
  ] },
  { version: '4.5.1', datum: '29.11.2026', punkte: [
    'Einstellungen → Ich: Jetzt ist Platz für einen zweiten Notfallkontakt („+ Zweiter Notfallkontakt“). Beide stehen in den Wichtigen Infos unter „Notfallkontakte“.'
  ] },
  { version: '4.5', datum: '29.11.2026', punkte: [
    'Neu: Putzplan ganz oben im Haushalt. Küche, Bad sowie Staub & Boden wechseln alle 10 Tage – los geht’s am 30.11. mit Levi: Bad, Emil: Staub & Boden, Rieke: Küche. Kreis antippen = erledigt. Deine Aufgabe steht auf der Startseite unter „Diese Woche“.',
    'Ampel: 7 Tage grün, dann 2 Tage gelb, danach rot. Wird deine Aufgabe gelb oder rot, steht sie oben unter „Für dich“ und beim Öffnen der App kommt ein Pop-up.',
    'Weg? Bei 4–6 Tagen Abwesenheit kannst du deine Aufgabe zum Tausch anbieten. Ab 7 Tagen teilen sich die anderen beiden die Aufgabe.',
    'Special-Aufgaben: Alle können sie eintragen, mit „Ich mach’s“ übernehmen und abhaken. Die Ampel stellt ihr dort selbst.',
    '„Erinnern“: Ein freundlicher Stups, der bei der Person unter „Für dich“ erscheint – einmal am Tag pro Aufgabe.',
    'Konfetti beim Abhaken und „Saubere Runden in Folge“ (auf der Startseite und im Haushalt): Sind alle drei Aufgaben erledigt, bevor sie rot werden, wächst eure gemeinsame Serie.',
    'Haushalt neu sortiert: Putzplan, Special-Aufgaben, dann Hinweis / Termin / Abwesenheit (Hinweise stehen direkt darunter), Kalender und Wichtige Infos.',
    'Einkauf: Mit „Ich bring’s mit“ sehen die anderen, dass du etwas kaufst – nichts wird doppelt gekauft. Die Liste ist jetzt nach Gruppen sortiert (Käse, Obst & Gemüse …).',
    'Einstellungen → Ich: Notfallkontakt und Geburtstag eintragen. Die Notfallkontakte stehen für alle ganz oben in „Wichtige Infos“, Geburtstage in „Diese Woche“ und im Kalender.',
    'Neu: Hilfe unter Einstellungen → App – mit Suche („Wo finde ich …?“) und euren WG-Regeln. Hinter jedem Info-i gibt es „Mehr dazu in der Hilfe“.'
  ] },
  { version: '4.4.2', datum: '29.11.2026', punkte: [
    'Einstellungen: „Ich“ ist jetzt zugeklappt wie „Verbindung zum Sheet“ – oben steht kurz dein Name und Auszahlungsweg. „Speichern“ sitzt direkt in der Karte.'
  ] },
  { version: '4.4.1', datum: '29.11.2026', punkte: [
    'Fehler behoben: Eine Notiz direkt nach dem Hinzufügen eines Eintrags (z. B. Pesto → „rot“) wurde nicht gespeichert. Jetzt wartet die App kurz, bis der Eintrag gespeichert ist.'
  ] },
  { version: '4.4', datum: '28.11.2026', punkte: [
    'Haushalt: Hinweis, Termin und Abwesenheit trägst du jetzt alle oben über ein Feld mit + ein. Bei Termin oder Abwesenheit wählst du danach Datum und Details.',
    '„Neues von den Stressis“ zeigt wieder die 3 aktuellsten Punkte.'
  ] },
  { version: '4.3', datum: '28.11.2026', punkte: [
    'Einkauf: „Schnell hinzufügen“ fasst ähnliche Sorten zusammen – z. B. nur noch „Käse“ statt Gouda, Butterkäse und Käsescheiben.',
    'Einkauf: Zu jedem Eintrag kannst du eine Notiz schreiben (z. B. „bitte Gouda“) – alle sehen sie in der Liste.',
    'Nach dem Speichern eines Bons zeigt die App, was noch auf der Einkaufsliste steht – mit einem Tipp als gekauft abhaken.',
    'Abgekürzte Wörter auf dem Bon werden erkannt, z. B. „HAUCHSCHN KH“ als veganer Aufschnitt.',
    'Neu: Produktliste in der App bearbeiten (Einkauf → ganz unten) – Name, Gruppe, Teilen/Privat und die Wörter auf dem Bon. Alles landet sofort im Google Sheet.',
    'Beim Bon: Unbekannte Zeile? Unter „Ist das …?“ das passende Produkt wählen – die App merkt sich das Bonwort für alle.',
    'Haushalt: neue Karte „Wichtige Infos“ ganz unten – WLAN, Vermieter, Hausverwaltung und Notfallnummern. Antippen klappt auf, Telefonnummern rufen direkt an.',
    'Startseite: Termine, bei denen noch niemand zu Hause ist, stehen unter „Für dich“ – auch wenn du schon „kann nicht“ gesagt hast. „Neues von den Stressis“ zeigt jetzt auch deine eigenen Einträge.',
    'Lange Bons: „Nur Offene zeigen“ blendet grüne und graue Zeilen aus.',
    'Einstellungen aufgeräumt: Ich (Name und Auszahlungsweg), WG-Daten, App mit „Nach Update suchen“; die Verbindung zum Sheet ist zugeklappt.',
    'Gespeicherte Bons unter Finanzen → Bons antippen und die geteilten Produkte sehen.',
    'Bon scannen ist aufgeräumt: „Text einfügen (Live Text)“ und „Bonus für ganzen Einkauf“ sind weg, von Hand eintragen geht weiter.'
  ] },
  { version: '4.2', datum: '28.11.2026', punkte: [
    'Finanzen: „So wird ausgeglichen“ zeigt jetzt beide Möglichkeiten nebeneinander – pro Person und vereinfacht – mit Anzahl der Zahlungen.',
    'Der Schalter „Gruppenschulden vereinfachen“ ist jetzt unter „Kontostand ausgleichen“.'
  ] },
  { version: '4.1', datum: '28.11.2026', punkte: [
    'Nach dem Speichern eines Bons: Knöpfe „Zur Startseite“ und „Weiteren Bon scannen“.',
    '„Text kopieren“ (für Splitwise) ist weg – brauchen wir nicht mehr.'
  ] },
  { version: '4.0', datum: '28.11.2026', punkte: [
    'Neu: Vom linken Bildschirmrand nach rechts wischen = Zurück – überall dort, wo oben „‹ Zurück“ steht.'
  ] },
  { version: '3.9', datum: '28.11.2026', punkte: [
    'Der Hinweis auf eine neue Version hat jetzt einen deutlichen Knopf „Jetzt aktualisieren“.'
  ] },
  { version: '3.8', datum: '28.11.2026', punkte: [
    'Bon scannen: Ganz unten kannst du einen Bon jetzt jederzeit verwerfen.',
    'Angefangene Bons findest du auch oben auf der Bon-Seite und unter Finanzen → Bons – zum Weitermachen oder Löschen.'
  ] },
  { version: '3.7', datum: '28.11.2026', punkte: [
    'Updates ohne Neuinstallieren: Gibt es eine neue Version, erscheint ganz oben ein dunkler Balken mit dem Knopf „Jetzt aktualisieren“.'
  ] },
  { version: '3.6', datum: '28.11.2026', punkte: [
    'Bon einlesen: „PFAND 0,25 EURO“ wird richtig erkannt – das Pfand steht direkt unter dem Artikel und die Preise danach verrutschen nicht mehr.',
    'Mengenzeilen wie „2 Stk x 1,29“ gehören jetzt zum Artikel darüber und werden nicht mehr als eigene Zeile angezeigt.'
  ] },
  { version: '3.5', datum: '28.11.2026', punkte: [
    'Haushalt: Hinweise heißen jetzt „Hinweis für alle“ – eine einfache Notiz für die ganze WG, ohne Datum. Termine trägst du separat ein.',
    'Startseite: „Neues von den Stressis“ statt „Neues von den anderen“.'
  ] },
  { version: '3.4', datum: '28.11.2026', punkte: [
    'Neu: Monatsübersicht unter Finanzen – gemeinsame Ausgaben pro Monat, wer wie viel bezahlt hat und wie hoch der Anteil war.',
    'Neues App-Symbol in Pflaume und Flieder. Auf dem iPhone erscheint es, wenn du die App einmal vom Home-Bildschirm löschst und neu hinzufügst.'
  ] },
  { version: '3.3', datum: '28.11.2026', punkte: [
    'Neu: Haushalt! Hinweise ohne Datum bleiben, bis jemand „Erledigt“ tippt – mit „Termin geben“ wird daraus ein Termin.',
    'Kalender als Liste oder Monat. Vergangene Termine verschwinden von allein. Alle dürfen alles ändern.',
    'Termine mit „Es muss jemand zu Hause sein“: Jede Person antwortet mit „Ich übernehme“ oder „Ich kann nicht“. Offene Fragen stehen unter „Für dich“.',
    'Abwesenheiten: Wer weg ist, kann bei Terminen automatisch nicht und wird bei „Mit wem geteilt?“ nicht vorausgewählt.',
    'Startseite: „Diese Woche“ zeigt Termine, Abwesenheiten und offene Hinweise.',
    'Finanzen: „Kontostand ausgleichen“ steht jetzt in der Karte „So wird ausgeglichen“.',
    '„Mit wem geteilt?“ ist jetzt mit allen vorausgewählt, die nicht weg sind.'
  ] },
  { version: '3.2', datum: '28.11.2026', punkte: [
    'Bon und Einkaufsliste: Ein Bon hakt nur ab, was am oder vor dem Einkaufstag auf der Liste stand. Wer einen alten Bon später scannt, hakt nichts ab, was danach wieder neu eingetragen wurde.',
    'Das Google Sheet heißt jetzt „WG Tool“.'
  ] },
  { version: '3.1', datum: '28.11.2026', punkte: [
    'Neu: Einkaufsliste! Trag ein, was fehlt – oder tipp auf „Schnell hinzufügen“ für gemeinsame Sachen.',
    'Fehlt und Erledigt getrennt, × zum Löschen (mit Rückgängig), Haken raus = fehlt wieder. Erledigtes verschwindet nach 7 Tagen.',
    'Beim Speichern eines Bons hakt die App gekaufte Sachen automatisch ab.',
    '„Nur für mich“: deine private Einkaufsliste, die die anderen nicht sehen.',
    'Auf der Startseite siehst du, was fehlt, und kannst direkt etwas eintragen.',
    'Die App lässt sich auf dem iPhone nicht mehr seitlich verschieben.'
  ] },
  { version: '3.0', datum: '28.11.2026', punkte: [
    'Neuer Look und neuer Name: Die Stressi\'s – dezent in Flieder und Pflaume.',
    'Neu: Leiste unten mit Start, Finanzen, Einkauf und Haushalt.',
    'Die Startseite ist jetzt ein Überblick: Für dich, Bon scannen, Kontostand und Neues von den anderen.',
    'Finanzen: Kontostand, Gesamtbilanz pro Person, Kontostand ausgleichen, Verlauf, Protokoll und Bons an einem Ort.',
    'Neu: das kleine „i“ neben jedem Seitentitel erklärt, was du dort machen kannst. Einstellungen oben rechts auf der Startseite.',
    'Einkauf und Haushalt haben schon ihren Platz – die Funktionen kommen mit den nächsten Updates.'
  ] },
  { version: '2.1', datum: '28.11.2026', punkte: [
    'Neu: „Gruppenschulden vereinfachen“ unter Kontostand → So wird ausgeglichen. Aus: Jede Person zahlt direkt an die, der sie etwas schuldet. An: möglichst wenige Zahlungen. Gilt für alle in der WG.',
    'Neu: Protokoll – jede Änderung am Kontostand mit Stand vorher und nachher, auch Stornos.',
    'Auf der Startseite siehst du, wenn jemand anderes etwas am Kontostand geändert hat.'
  ] },
  { version: '2.0', datum: '28.11.2026', punkte: [
    'Wie bei Splitwise: Auf der Startseite siehst du, was du insgesamt bekommst oder schuldest – und darunter, wer dir wie viel schuldet und wem du wie viel schuldest.',
    'Unter Kontostand gibt es „Stand pro Person“ für alle drei.',
    'Startstand aus Splitwise wird jetzt pro Paar eingetragen (z. B. „Emil schuldet Levi“), damit die Einzelbeträge vollständig übernommen werden.'
  ] },
  { version: '1.9', datum: '28.11.2026', punkte: [
    'Startstand aus Splitwise: Richtung per Knopf antippen – die iPhone-Zahlentastatur hat kein Minus.'
  ] },
  { version: '1.8', datum: '28.11.2026', punkte: [
    'Neu in den Einstellungen (⚙︎): Wie möchtest du Geld bekommen? PayPal, Überweisung oder bar – mit PayPal-Adresse und optional IBAN.',
    'Beim Ausgleich: Vorschläge für möglichst wenige Zahlungen, Betrag für einzelne Personen übernehmen oder Teilbetrag eintragen.',
    'Beim Ausgleich siehst du, wie die Person Geld bekommen möchte – mit „Mit PayPal zahlen“ direkt aus der App.',
    'Im Kontostand ist nur noch dein eigener Stand fett.'
  ] },
  { version: '1.7', datum: '28.11.2026', punkte: [
    'Neu: Kontostand auf der Startseite – wer bekommt, wer schuldet. Ersetzt Splitwise.',
    'Gespeicherte Bons werden automatisch im Kontostand verbucht.',
    '„Ausgleich“ eintragen, wenn jemand Geld zurückgezahlt hat, und „Ausgabe ohne Bon“ für Internet, Lieferdienst & Co.',
    'Verlauf mit Filter pro Person und Vorschlag, wie mit möglichst wenigen Zahlungen ausgeglichen wird.',
    'Falsche Einträge lassen sich stornieren.'
  ] },
  { version: '1.6', datum: '28.11.2026', punkte: [
    'Neu: „Was ist neu“ – dieses Logbuch mit allen Updates.',
    'Neu: „Idee oder Problem melden“ – Vorschläge direkt aus der App schicken.'
  ] },
  { version: '1.5', datum: '28.11.2026', punkte: [
    'Gelöschte Zeilen lassen sich unter „Gelöschte Zeilen“ wiederherstellen.'
  ] },
  { version: '1.4', datum: '28.11.2026', punkte: [
    'Fotos werden jetzt mit Googles Texterkennung gelesen – deutlich genauer, auch bei zerknitterten Bons.',
    'Foto direkt aufnehmen oder aus der Galerie wählen.'
  ] },
  { version: '1.3', datum: '28.11.2026', punkte: [
    'Entwürfe: Angefangene Bons werden automatisch gesichert und stehen auf der Startseite.'
  ] },
  { version: '1.2', datum: '28.11.2026', punkte: [
    'Einzelne Artikel können nur durch 2 geteilt werden (÷3 / ÷2 pro Artikel).',
    'Private Artikel haben das Häkchen „Dieses Mal geteilt“.',
    'Ergebnis zeigt den Betrag pro Person und einen Splitwise-Text pro Gruppe.'
  ] },
  { version: '1.1', datum: '28.11.2026', punkte: [
    'Bontext einfügen (iPhone Live Text) als zweiter Weg.',
    'Unleserliche Preise werden markiert; ein einzelner fehlender Preis wird aus der Bonsumme ergänzt.'
  ] },
  { version: '1.0', datum: '28.11.2026', punkte: [
    'Erste Version: Bon einlesen, nach Produktliste einordnen, Splitwise-Text kopieren, im Sheet speichern.'
  ] }
];
