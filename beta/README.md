# Rosavio Beta für Windows x64

Die [Beta-Seite](https://aheinen1971-cmd.github.io/rosavio/beta/) zeigt die zuletzt geprüfte Vorabversion. Bis zur ersten Freigabe bleibt der Download ausgeblendet. Das Setup ist nicht mit Authenticode signiert. Die Prüfsummen stehen bei der jeweiligen GitHub-Vorabversion.

## Testen

1. Installiere Rosavio Beta unter deinem Windows-Benutzerkonto. Die Verknüpfungen mit blauer Rose liegen auf dem Desktop und im Startmenü.
2. Prüfe in `about:support` den Profilordner. Die Standardwurzel liegt unter `%APPDATA%\RosavioBeta\RosavioBeta`. Übergib der Beta nie das Profil der normalen Ausgabe per Kommandozeile. Die Kontosynchronisierung ist standardmäßig aus.
3. Öffne `about:rosavio-actions`, speichere eine Schnellaktion und teste das angezeigte Tastenkürzel. In der normalen Ausgabe sollte sich dabei nichts ändern.
4. Über „Hilfe“ und „Über Rosavio Beta“ prüfst du Updates. Deinstalliere bei Bedarf über die Windows-Einstellungen „Rosavio Beta“. Das Benutzerprofil bleibt erhalten.

## Grenzen der Trennung

| Merkmal | Windows Beta |
| --- | --- |
| Programm | `%LOCALAPPDATA%\Programs\Rosavio Beta\rosaviobeta.exe` |
| Windows-Registrierung | eigener Deinstallationseintrag unter HKCU, keine Protokoll- oder Dateizuordnungen durch das Setup |
| Build und Warteschlange | `beta/windows` und `rosavio-windows-beta` |
| MAR-Kanal | nur `rosavio-beta` |
| Update-Datei | `rosavio-beta-feed/rosavio-beta-win64.xml` in einem eigenen Git-Zweig ohne Browsercode |
| GitHub-Vorabversion | `rosavio-beta-win64-<BuildID>` |

Beide Ausgaben verwenden das bestehende öffentliche Rosavio-Updatezertifikat. Die signierten MAR-Archive enthalten die Kanalkennung. Die Beta prüft ausschließlich den Beta-Kanal. Ein eigener Signaturschlüssel ist damit noch nicht eingerichtet. Die Firefox-Anwendungs-ID für Erweiterungen bleibt kompatibel. Windows-Benutzerkonto und gewählte Downloadordner können gemeinsam genutzt werden.

## Bauen und prüfen

Ein Push mit Codeänderungen auf `beta/windows` startet den Windows-Build. Änderungen aus der normalen Ausgabe werden bewusst in diesen Zweig übernommen. Nur vertrauenswürdige Änderungen auf diesen Zweig übertragen, da der Workflow nach den Tests mit dem vorhandenen Rosavio-Schlüssel signiert und die Vorabversion veröffentlicht.

Die Tests verwenden eine kurzlebige Windows-Maschine. Der Lauf prüft das installierte Programm, die Profilwurzel, 20 Sprachen, die deutschen Schnellaktionen, die Verknüpfungen, die Deinstallation und die MAR-Signatur. Ab der zweiten Version muss zusätzlich das native Update von der letzten Beta samt Neustart und Erhalt einer Testeinstellung bestehen. Für die allererste Beta fehlt ein Vorgänger.

Die Freigabe läuft separat auf Linux. Sie vergleicht den getesteten Commit, die bisherige Beta und die Prüfsummen der hochgeladenen Dateien. Erst danach wird der eigene Feed aktualisiert. Der Transport zwischen den Jobs wird einen Tag aufbewahrt. Öffentliche Vorabversionen bleiben auf GitHub verfügbar.

Lokale Prüfungen ohne Schlüssel sind mit `python beta/test_beta.py` und `node --test tests/quick-actions.test.mjs tests/browser-pages.test.mjs` möglich. Der Windows-Build nutzt den verifizierten Firefox-Quelltext, die vorhandenen Projektabhängigkeiten und NSIS. Die neuen Skripte stehen unter MPL 2.0. Die Lizenzen des eingebundenen Quelltexts bleiben erhalten.
