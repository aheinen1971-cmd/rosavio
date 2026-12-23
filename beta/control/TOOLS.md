# Rosavio Beta · Werkzeuge

Entwicklungsstand für Windows x64 und Linux x86_64. Die Werkzeuge setzen das Beta-Schaltzentrum voraus. Sie werden über die Beta-Vorbereitung eingebunden. Für die Bedienung sind Deutsch und Englisch vorgesehen.

Öffne **Menü → Rosavio · Werkzeuge** oder **Extras → Rosavio · Werkzeuge**. Ein Tastenkürzel lässt sich über die Tastaturverwaltung vergeben. Unter **Einstellungen** kannst du jedes Werkzeug einzeln ein- und ausschalten. Die Einstellungen gelten für das Beta-Profil. Der Dialog ist in privaten Fenstern gesperrt.

## Erste Schritte

1. **Befehlszentrale** – Gib den Namen einer Schnellaktion ein. Die Liste berücksichtigt die aktuelle Website. Eingabe fokussiert den ersten Treffer, eine weitere Eingabe führt ihn aus. Auch Startseite, Notizen, Zoom und das Schaltzentrum sind direkt erreichbar.
2. **Rosenkorb** – Übernimm die Adresse der aktuellen Seite oder füge Text, einen Link oder eine Bildadresse ein. Wähle anschließend den Typ. Bis zu 100 Einträge. Bilder bleiben Links und werden beim Sammeln nicht geladen.
3. **Tab-Schlafmodus** – Wähle einen geeigneten Hintergrundtab und bestätige das Entladen. Firefox kann den Vorgang ablehnen. Beim nächsten Aufruf wird die Seite wieder geladen. Speichere vorher offene Eingaben. Kein automatischer Zeitplan.
4. **Arbeitsbereiche** – Benenne eine Gruppe der sichtbaren HTTP- und HTTPS-Tabs im aktuellen Fenster und Container. Prüfe die Adressen vor dem Speichern. Bis zu 12 Gruppen mit jeweils 20 Adressen. Öffnen fügt neue Tabs hinzu, bestehende bleiben offen. Anmeldungen, Scrollpositionen und Formulare werden nicht kopiert.
5. **Makro-Rekorder** – Starte eine Aufnahme und wähle Schritte im Rekorder. Auch Startseite, Notizen und Zoom aus der Befehlszentrale werden während einer Aufnahme als Schritte übernommen. Über „Zur Aufnahme“ kannst du die Folge prüfen und speichern. Bis zu 32 Makros mit je 12 Schritten. Der Entwurf endet bei Verwerfen, Abschalten, Fensterende oder Öffnen der Werkzeuge in einem anderen Container. Die Wiedergabe verlangt eine Bestätigung. Es gibt keine Aufzeichnung von Tastatureingaben, Webseitenklicks oder Formularen.
6. **Webseiten-Wächter** – Starte die Überwachung auf einem geöffneten HTTPS-Tab. Pro Fenster wird ein Tab einmal pro Minute geprüft, solange der Browser läuft. Verglichen wird ein Fingerabdruck des Dokumenttexts, auch nach manuellem Neuladen. Eine Änderung wird am betroffenen Tab angezeigt. Die Funktion fragt keinen Server ab. Bei statischen Seiten werden Änderungen auf dem Server daher erst nach einem Neuladen erkannt. Der Vergleich ist auf 12.000 DOM-Knoten und 65.536 Textzeichen begrenzt. Dynamische Inhalte wie Uhrzeiten können Meldungen auslösen. Keine Prüfung von Bildern, Formularwerten oder Unterfenstern.

## Daten und Grenzen

Rosenkorb, Arbeitsbereiche und gespeicherte Makros liegen lokal **unverschlüsselt** in `rosavio-tools-<Container-ID>.json` im Beta-Profil. Adressen können sensible Parameter enthalten. Prüfe sie vor dem Speichern. Einträge einzeln über „Löschen“ entfernen. Abschalten oder Löschen des Browserverlaufs entfernt die gespeicherten Listen nicht. Höchstens 1 MiB pro Datei. Bei konkurrierenden Änderungen das Fenster erneut öffnen. Die Inhalte einer beobachteten Seite werden nicht in die Datei geschrieben.

## Prüfung vor der Freigabe

- Mit Node 22 oder neuer `node --test tests/beta-tools*.test.mjs` und mit Python `python -m unittest discover -s beta -p 'test_control_overlay.py'` ausführen.
- Optionaler grafischer Test mit Playwright und Chromium über `node tests/beta-tools-ui.cjs`. Bei einem separat installierten Chromium kann `TEST_CHROMIUM` den Pfad angeben. Der Test simuliert Firefox-Dienste.
- In echten Beta-Paketen für beide Systeme Menü, Tastatur, private Fenster, Container, Neustart, Entladen und Wiederherstellen, Benachrichtigung nach einer Textänderung sowie Abschalten während der Beobachtung prüfen. Startzeit, Speicher und CPU mit und ohne Werkzeuge vergleichen. Anschließend die regulären Installations-, Signatur- und Updateprüfungen durchführen.
- Die Vorbereitung enthält keine Änderung an den Freigabeverfahren. Vor einem Linux-Folgebuild müssen die in der bestehenden Freigabeprüfung erwarteten Vorgängerstände zur tatsächlich veröffentlichten Beta passen.
