# Lokale KI in Rosavio Beta für Linux x86_64

Der Dienst gehört nur zur Linux-Beta. PDF Digital und die Windows-Installation
sind unabhängig davon. Die Beta lädt beim Start keine Modelle herunter.
Für dieses Paket wurden Ubuntu 24.04, Python 3.12 und die CPU-Laufzeit getestet.
Bei rund 16 GiB RAM kann die Antwort wegen Auslagerung sehr lange dauern.
Für längere Aufgaben ist zusätzlicher freier Arbeitsspeicher sinnvoll.

## Offline einrichten

Zwei bereits lokal vorliegende Originaldateien werden benötigt.

* Qwen3.8-27B-UD-Q4_K_M.gguf (SHA-256 siehe linux_ai.py)
* llama-b13710-bin-ubuntu-x64.tar.gz oder llama-b13710-bin-ubuntu-vulkan-x64.tar.gz aus ggml-org/llama.cpp, Release b13710
  (SHA-256 siehe install-linux-ai.py)

Im entpackten Browserordner als normaler Nutzer ausführen, Python 3.12 oder neuer:

    python3 -I install-linux-ai.py /pfad/Qwen3.8-27B-UD-Q4_K_M.gguf /pfad/llama-b13710-bin-ubuntu-x64.tar.gz

Das Hilfsprogramm prüft beide Kopien vor der Installation. Es benötigt
zusätzlich etwa 17 GB freien Platz und überschreibt keine vorhandene Einrichtung.
Die Dateien liegen unter ~/.local/share/rosavio-beta/ai mit privaten Zugriffsrechten.
Ein Browserupdate lässt diesen Ordner unberührt. Keine API-Schlüssel erforderlich.

## Grafikbeschleunigung

Für Vulkan beim Installieren das Vulkan-Archiv anstelle des CPU-Archivs angeben.
Beide Archive enthalten den CPU-Rechenweg. Die Modellgewichte bleiben identisch.
Beim Start prüft der Dienst lokal mit `llama-server --list-devices`, welche
Vulkan-Geräte die installierte Laufzeit sieht. Er bevorzugt die Karte mit dem
meisten freien Speicher ab 19 GiB frei. Software-Renderer sind ausgeschlossen.
Bei fehlender Geräteerkennung, Zeitüberschreitung oder einem gescheiterten
GPU-Start wird die CPU genutzt. Die Prüfung verändert keine Grafiktreiber.
Eine bereits laufende Anfrage wird nach einem Ausfall nicht automatisch erneut
gesendet. Die Diagnose ist auch manuell möglich:

    ~/.local/share/rosavio-beta/ai/runtime/llama-server --list-devices

Unter WSL kann die Liste leer sein, obwohl Windows eine Grafikkarte anzeigt.
Der speichersparende CPU-Modus verzichtet auf das Umpacken der Gewichte und
verwendet einen kompakteren Zwischenspeicher für den Gesprächskontext.

## Nutzung

Im normalen Anwendungsmenü den KI-Assistenten öffnen, eigenen Text einfügen
und Zusammenfassen, Einfach erklären oder Frage stellen wählen. Keine automatische
Seitenübernahme. Antworten können falsch sein. Zahlen und Beträge mit dem Original
vergleichen. Der Assistent ist in privaten Fenstern deaktiviert.

Browser und Dienst tauschen Text über Prozessleitungen aus. Die Warteschlange
serialisiert Anfragen mit einer Dateisperre. Die CPU-Laufzeit nutzt einen privaten
Unix-Socket ohne TCP-Port. Eingaben und Antworten werden nicht protokolliert.
Abbrechen beendet den anfragenden Prozess. Bereits begonnene Berechnungen
können kurz nachlaufen. Nach drei Minuten Leerlauf wird das Modell entladen.
Bei einem Modellwechsel müssen die Prüfsummen, die Tests und die Angaben zum
veröffentlichten Modell gemeinsam aktualisiert werden.

## Offline prüfen

Im Linux-Quellbaum prüft `python3 beta/test_linux_ai.py` unter anderem die
Warteschlange und die Geräteauswahl mit simulierten Geräten.
`python3 beta/check_linux_model.py` startet separat das installierte Modell
für einen kurzen Sprachtest. Den Assistenten vorher auslaufen lassen, da
sonst zwei Modellinstanzen Speicher belegen. Dieser Test verarbeitet 20
Kurzfragen gemeinsam, während die Oberfläche eine Anfrage nach der anderen
abarbeitet. Er ist kein Maß für die Wartezeit einer einzelnen Anfrage.
