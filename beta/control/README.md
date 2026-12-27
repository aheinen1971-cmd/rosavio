# Rosavio Beta · Schaltzentrum

Dieser Entwicklungsstand erweitert die Schnellaktionen der Beta. Die Menüleiste unter **Extras → Rosavio · Schnellaktionen**, das Hauptmenü und `about:rosavio-control` führen zum Editor. Die bisherige Adresse `about:rosavio-actions` bleibt gültig.

## Erste Schritte

1. Wähle einen der 32 Plätze und gib der Aktion einen Namen.
2. Stelle bis zu zwölf Schritte zusammen. Für eine Morgenrunde kannst du zwei Webseiten und danach die Notizen öffnen. Bei Aktionen auf der aktuellen Seite bleiben zusätzlich geöffnete Tabs im Hintergrund.
3. Wähle ein Symbol und aktiviere die Aktionsleiste oder das Rechtsklick-Menü. Die Platznummer bestimmt die Reihenfolge. Eine leere Leiste bleibt ausgeblendet.
4. Eine optionale HTTPS-Adresse begrenzt die Aktion auf exakt diesen Ursprung einschließlich Port. Unterseiten sind eingeschlossen, Unterdomains ausgeschlossen. Die Regel begrenzt auch Tastenkürzel. Ein Seitenaufruf allein löst keine Aktion aus.
5. Speichere und weise in der Tastaturverwaltung unter „Rosavio“ ein Kürzel zu. Alternativ kannst du je eine Aktion pro Richtung mit **Alt + rechter Maustaste** auslösen. Ziehe mindestens 60 Pixel in höchstens drei Sekunden. Diagonale Bewegungen werden ignoriert.

## Besondere Aktionen

- **Mehrfachsuche** nutzt zwei bis vier ausgewählte Suchdienste. Bei einem Rechtsklick auf markierten Text wird der Suchbegriff vorausgefüllt. Erst nach Bestätigung wird er an die im Dialog genannten Dienste gesendet. Die Ergebnisse öffnen sich in demselben Tab-Container wie die Ausgangsseite.
- **Neuladen** öffnet die bestätigte HTTP- oder HTTPS-Adresse im aktiven Tab erneut per GET. Ungespeicherte Eingaben können verloren gehen. Es gibt pro Fenster höchstens einen Timer mit 1, 5, 15 oder 30 Minuten Intervall. Bei fehlendem Fokus, laufendem Ladevorgang oder Ton wird die Runde übersprungen. Der Stoppknopf, Tabwechsel, eine andere Adresse, das Schließen des Tabs oder geänderte Einstellungen beenden den Timer.
- **Darstellung** bietet drei Farben für die Leiste und eine kompakte Ansicht mit Symbolen. Die zugänglichen Namen und die Hinweise der Schaltflächen bleiben erhalten.
- **Sicherung** exportiert den gespeicherten Stand im Klartext einschließlich Webadressen. Prüfe den Inhalt einer importierten Datei vor der Bestätigung. Sie ersetzt die Aktionen und Optionen. Die Tastenkürzel verwaltet Firefox separat, sie bleiben an die Platznummer gebunden.

## Technische Grenzen

Die Linux-Beta x86_64 aktiviert das Modul über `beta/prepare.py` und behält ihren eigenen Beta-Updatekanal. Das reguläre Quell-Overlay behält acht Plätze und sechs Schritte. Bisherige Beta-Daten werden beim Lesen auf 32 Plätze erweitert und erst beim Speichern im neuen Format geschrieben. Vor einem Downgrade das Profil sichern. Eine alte Version kann das neue Format nicht lesen.

Die Oberfläche ergänzt deutsche und englische Texte. Alle anderen Sprachen verwenden für die neuen Bedienelemente vorläufig Englisch. Private Fenster sind ausgenommen. Es gibt keine freie Skriptsprache, keinen Start externer Programme, keine automatischen Befehle beim Seitenaufruf und keinen Import von K-Meleon-Dateien. Die Implementierung verwendet Rosavios bestehende Firefox-Integration und steht unter MPL-2.0.

## Prüfung vor der Freigabe

- Mit Node ab Version 22 im Projektverzeichnis `node --test tests/control.test.mjs tests/control-editor.test.mjs tests/control-measure.test.mjs tests/quick-actions.test.mjs tests/browser-pages.test.mjs` ausführen. Die Host-Tests verwenden simulierte Fenster.
- Mit `python -m unittest discover -s beta -p "test_*.py"` die Vorbereitung des Quellbaums und die Kanaltrennung offline prüfen. Der Test für das Schaltzentrum erzeugt die Menüeinträge, Kürzel und Befehle in einem temporären Verzeichnis.
- Das entpackte Linux-Archiv mit `scripts/linux-beta-check.cjs` im Wegwerfprofil prüfen. Der Test verwendet `scripts/check-quick-actions.cjs` mit 32 Plätzen. Der Test öffnet beide internen Adressen, wählt Platz 32, prüft die Aktionsleiste und die Zuordnung aller Menüeinträge. Strg + Umschalt + F8 muss über den ersten Befehl genau einen neuen Notizen-Tab öffnen.
- In einer echten Beta zusätzlich Gesten, Rechtsklick bei markiertem Text, helle und dunkle Darstellung, schmale Fenster, Tastaturnavigation, Container, private Fenster, Sicherungsdownload und Timer-Abbruch testen. Startzeit und Speicherverbrauch bei leeren sowie voll belegten Plätzen mit dem vorherigen Stand vergleichen.

Der Linux-Workflow ist für ein einzelnes Update vorgesehen. Er prüft die veröffentlichten Beta-Vorgänger und die aktuelle Linux-Stable-Freigabe. Der Update-Test verwendet das frühere Linux-Archiv, prüft das signierte Update und kontrolliert nach dem Neustart, dass eine Aktion auf Platz acht erhalten blieb. Der Linux-Beta-Feed wird nur vom getesteten Vorgänger aus fortgeschrieben.

## Startzeit und Speicher in der Beta prüfen

Nur auf einem isolierten Testrechner mit einer entbehrlichen Beta-Kopie und per Richtlinie deaktivierten Updates ausführen. Das Skript verlangt die passende Build-ID, einen Beta-Dateinamen und den Beta-Kanal der jeweiligen Plattform. Es legt für jeden Start ein leeres Testprofil oder ein Profil mit 32 Schaltflächen und je zwölf Schritten an. Es führt keine dieser Aktionen aus.

```sh
node beta/control/measure.cjs "<Pfad zur rosaviobeta oder rosaviobeta.exe>" "<14-stellige Build-ID>"
```

Nach zwei Aufwärmstarts folgen fünf Messpaare in wechselnder Reihenfolge. Die JSON-Ausgabe enthält Einzelwerte und Mediane. `readyMs` misst den Start bis zur Bereitschaft der getesteten Oberfläche einschließlich der Verbindung zur Teststeuerung. `parentBytes` ist der residente Speicher des Hauptprozesses zwei Sekunden danach. Weitere Prozesse und die Zeit bis zur ersten sichtbaren Darstellung sind darin nicht erfasst. Der Vergleich zeigt den Unterschied zwischen leerer und voller Belegung innerhalb derselben Beta.

### Beta · Werkzeuge

Im Beta-Menü stehen die acht Werkzeuge auch über die Befehlssuche bereit.
Sie arbeiten im normalen Fenster. Für die Tab-Auswahl bleiben angeheftete, geteilte,
gruppierte, wiedergebende und isolierte Container-Tabs außen vor.

1. **Webseiten nebenan** verbindet zwei geeignete Tabs in der eingebauten geteilten
   Ansicht. Bis zu acht HTTPS-Startadressen ohne Pfad oder Suchparameter können
   als Kurzbefehle in der Fenstersitzung gespeichert werden.
2. **Bildschirmfoto bearbeiten** nimmt den sichtbaren Seitenbereich auf. Mit der Maus
   lassen sich Pfeile und deckende schwarze Rechtecke zeichnen oder ein Ausschnitt
   wählen. Rückgängig gilt für den letzten Schritt. PNG wird erst nach Auswahl des
   Speicherorts geschrieben.
3. **Lesefokus** hebt einen mit der Maus beweglichen Streifen hervor
   (1, 3 oder 5 Standardzeilen zu je 24 Pixeln). Esc oder Tabwechsel beendet ihn.
4. **Pause** überdeckt das aktuelle Fenster und pausiert erreichbare HTML-Medien
   im Hauptdokument. Die Seite kann die Fortsetzung verhindern. Keine Bildschirmsperre.
5. **Tabs aufräumen** schlägt doppelte URLs und seit mindestens 24 Stunden inaktive
   Seiten vor. Auswahl ist freiwillig. Vor dem Schließen werden geschützte Inhalte
   und veränderte Adressen erneut geprüft.
6. **KI** verwendet nach Auswahl und Klick auf Vorschau nur die markierten Titel
   (bis 20, je 120 Zeichen) im lokalen Dienst. Vorschläge gruppieren erst nach
   Bestätigung. Unbekannte oder doppelte Tabnummern werden verworfen.
7. **Sicherungen vergleichen** zeigt in der Zeitreise Unterschiede zwischen
   gespeicherten Tab-Listen oder zum aktuellen Fenster. Öffnen ergänzt fehlende
   Seiten und entfernt keine anderen Tabs.
8. **Schutzbericht** zeigt die lokalen Schutzereignisse des Browsers für heute und
   sieben Tage nach UTC, ohne separate uBlock-Origin-Zählung. Keine neue Telemetrie.
