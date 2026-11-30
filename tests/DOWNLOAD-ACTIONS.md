# Downloadaktionen – lokal vorbereitet, 30.11.2026

Vorhanden: allgemeiner Downloadordner-Knopf. Ergänzt: Video öffnen und konkreten Ordner öffnen nach erfolgreichem Abschluss für direkte Dateien, HLS-Ausgaben und native YouTube-Ausgabe; tatsächlicher Speicherpfad bleibt sichtbar. Alle20Sprachen. Firefox-Erweiterung nicht geändert.

Browserdownloads nutzen downloads.open und downloads.show anhand der gespeicherten Download-ID. Dafür kommt die erforderliche Berechtigung downloads.open hinzu. Keine automatische Ausführung: nur ausdrücklicher Klick. Native Aktionen nehmen keine Pfade entgegen, sondern nur openVideo/openFolder. Der Helfer prüft zuletzt selbst gespeicherte Datei, Existenz, Identität, Größe und Änderungszeit sowie den Zustand des Vorgangs. Keine Shell-Kommandotexte; Windows-Standardanwendung bzw. Linux xdg-open. Fehlende Anwendung/Datei/Timeout wird verständlich gemeldet. Dateiöffnung ist keine Wiedergabeprüfung.

Bestanden: 61 bestehende JS-Tests,10 bestehende nativeTests,3 neue nativeAktionsgruppen (Windows/Linux-Aufrufe simuliert; unveränderte/fehlende/veränderteDatei, laufenderJob, Timeout, abgewieseneFremdpfade), echte lokale DOM-Oberfläche für alle20Sprachen mit simulierten Browser-/Native-APIs und neutralem HLS-Testclip. Quelle tests/video-finder-names-ui.cjs, Belege tests/evidence/download-actions-ui. Deutsche schmale Oberfläche visuell angesehen. Keine persönlichen Videos/Profile verwendet.

Statusseite geprüft: bereits veröffentlichte Pakete/nächstesUpdate/getrennteZeitpunkte/Veraltungswarnung vorhanden.23Sammlertests und20Sprachen-/Frischetests bestanden. Kein Websiteumbau nötig.

NICHT veröffentlicht. Keine Paketbauten oder Dispatches gestartet. Echte Windows/Linux/Flatpak-Paket- und Öffnungsprüfung, insbesondere Linux-Desktop-/Flatpak-Portal, noch ausstehend vor Veröffentlichung.
