# WG Tool

Kassenbons fotografieren, gemeinsame Einkäufe ausrechnen und für Splitwise aufteilen – für die WG von Levi, Emil und Rieke.
Kostenlos: Die Texterkennung läuft im Handy-Browser (Tesseract.js), die Daten liegen im Google Sheet „WG Tool“, die App bei GitHub Pages.

## Benutzen (Emil, Rieke, Levi)

1. Link zur App in **Safari** öffnen → **Teilen** → **Zum Home-Bildschirm**.
2. Beim ersten Start: auswählen, wer du bist, und den Sheet-Link von Levi einfügen.
3. **Neuer Bon** → wer hat bezahlt, mit wem geteilt → **Foto aufnehmen oder auswählen** → gelbe Zeilen beantworten → **Speichern** → **Text kopieren** und in Splitwise eintragen.

Texterkennung: Das Foto wird über das Apps Script von Googles Texterkennung gelesen (kurz als Google-Dokument in Levis Drive angelegt und sofort in den Papierkorb gelegt). Fällt das aus, liest die App das Foto selbst (ungenauer). Alternativ: iPhone Live Text kopieren und unter „Text einfügen“ einfügen.

## Regeln

- Grün = wird laut Produktliste geteilt (Häkchen **„Dieses Mal privat“** für Ausnahmen, z. B. Besuch).
- Grau = privat für die Person, die bezahlt hat.
- Gelb = „Für mich“ oder „Für die WG“ antworten (Zutaten für ein Gericht, Genusssachen, neue Produkte).
- Pfand und Rabatte folgen dem Artikel darüber. Ein Bonus für den ganzen Einkauf wird anteilig verrechnet (ohne Pfand).
- Geteilt wird gleichmäßig durch die ausgewählten Personen; ein Cent-Rest geht an die Letzten.
- Die Produktliste (Blatt „Produkte“) ist die Quelle: Spalte „Entscheidung“ (Teilen / Privat / Kommt drauf an) und „Stichwörter“ (Wortanfänge auf dem Bon, mit Komma getrennt).

## Einrichten (einmalig, Levi)

1. Google Sheet „WG Tool“ öffnen → **Erweiterungen → Apps Script**.
2. Inhalt von [`apps-script/Code.gs`](apps-script/Code.gs) komplett einfügen → Speichern.
3. Funktion **setup** auswählen → **Ausführen** → Zugriff erlauben (bei „Google hat diese App nicht überprüft“: Erweitert → Weiter).
4. **Bereitstellen → Neue Bereitstellung** → Typ **Web-App** · Ausführen als **Ich** · Zugriff **Jeder** → Bereitstellen.
5. Funktion **sicherheitEinrichten** auswählen → **Ausführen**. Sie legt den **WG-Code** in den Script-Eigenschaften an (`WG_CODE`, steht danach im Ausführungsprotokoll) und das wöchentliche Backup (Drive-Ordner „WG Tool Backups“, sonntags, die letzten 8 bleiben).
6. In der App die Web-App-URL und den WG-Code eintragen. Emil und Rieke bekommen über Einstellungen → Verbindung zum Sheet → „Einladungslink … teilen“ einen Link mit beidem.

7. Seit 4.8 **Benachrichtigungen** (OneSignal, App „Die Stressi's“, Typical Site, Service-Worker unter `/wg-tool/push/onesignal/`): Projekteinstellungen → Script-Eigenschaften → `ONESIGNAL_KEY` = App API Key (nie in den Code). Dann `sicherheitEinrichten` noch einmal ausführen (legt die Morgen-Benachrichtigung um 8 Uhr an) und mit `testBenachrichtigung` prüfen. Die Putzplan-Logik im Apps Script ist eine Kopie aus `logic.js`: nach Änderungen dort `node werkzeuge/logik-kopieren.js`.

**Sicherheit (seit 4.6):** Ohne gültigen WG-Code beantwortet das Script keine Anfrage (`{ok:false, zugriff:false}`). Der Code steht nur in den Script-Eigenschaften, nie im Code oder im Repository. Neuer Code (z. B. bei Auszug): `WG_CODE` in den Script-Eigenschaften löschen und `sicherheitEinrichten` erneut ausführen, dann neuen Einladungslink teilen. Gelöschte Produkte landen im Blatt „Produkte gelöscht“.

Nach Änderungen an `Code.gs`: Code neu einfügen, einmal **setup** ausführen (fragt ggf. neue Berechtigungen ab), dann Bereitstellen → Bereitstellungen verwalten → Bearbeiten → Version „Neu“ → Bereitstellen (die URL bleibt gleich).

## Entwicklung

- Bei jedem Update: Eintrag oben in `logbuch.js` (neue Versionsnummer, Punkte in einfachen Worten) und `?v=` in `index.html`/`sw.js` sowie `VERSION` in `sw.js` erhöhen.
- Feedback aus der App steht im Blatt „Feedback“ des Sheets (Status „neu“ → nach Umsetzung „erledigt“).
- `logic.js` – Bon lesen, einordnen, rechnen · `app.js` – Oberfläche · `sw.js` – Offline-Cache (bei Änderungen `VERSION` erhöhen)
- Test mit Emils ALDI-Bons: `node tests/test.js` · WG-Code im Apps Script: `node tests/zugriff.js` · Tausch und teilweise erledigt im Apps Script: `node tests/putzplan.js` · Special-Aufgaben mit Rhythmus: `node tests/special.js`
- Seit 4.9: Blatt „Einkaufslisten“ (Special-Listen, geteilt/privat; Einträge im Blatt „Einkauf“ mit Liste `L:<ID>`), im Blatt „Putzplan“ die Arten „Regelmäßig“ (wiederkehrende Special-Aufgaben, Rhythmus in `logic.js` → `SPECIAL_REGELMAESSIG`) und „Check“ (Checkliste unter Bad).
