# Video Finder: verständlicher Fortschritt

Stand: 01.12.2026. Nur lokaler Implementierungs- und Teststand, keine Veröffentlichung.

Die Downloadanzeige benennt Bild, Ton oder gemeinsame Bild-/Tondatei anhand der tatsächlichen Formatmetadaten. Unbekannte Formate behalten den neutralen Spurtext. Prozentwerte gelten ausschließlich für die aktuelle Spur.

Nach Spurabschluss, während Wiederholung, Verarbeitung und Medienprüfung bleibt der Fortschrittsbalken unbestimmt. Erst das native Saved-Ereignis gibt das Ergebnis frei. Die native Drosselung lässt Spurwechsel und Wiederanlauf nach Retry unverzüglich durch.

Begrenzte interne Downloader-Wiederholungen werden aus dessen Retry-Meldung erkannt; alternative gleichwertige Formate und erneute Medienprüfung melden Retry explizit. Rohfehler, URLs und Anmeldedaten werden nicht in die Oberfläche übertragen. Wiederholungslimits, Qualitätsanforderungen und Veröffentlichungsprüfungen bleiben unverändert.

## Prüfung

- 61 JavaScript-Tests: Medienkern, bestehende Abläufe, Controller und Statusanzeigen in allen 20 Sprachen, Abbruch, Fehler, bearbeitbarer Name, Sprach-/RTL-Vertrag.
- 13 Worker-Tests: darunter echte RetryManager-Meldungen der installierten yt-dlp-Version, unbekannte Dateigröße, Spurtypen, Verarbeitung, erschöpfte Wiederholungen und beschädigte Medien.
- 11 native Tests: einschließlich realer Nachrichtenrahmung und Drosselung bei schnellen Spurwechseln/Retry, abgesicherter Ausgabe und Eingabevalidierung.
- 3 Dateinamen- und 3 Öffnen-Aktionen-Tests.
- Ein neutraler lokaler HTTP-Medientest mit echter yt-dlp-/FFmpeg-Verarbeitung: erster Videoabruf HTTP503, zweiter erfolgreich, getrennte Video-/Audiospuren, Retry-Ereignis, MKV-Zusammenführung, Prüfung und vollständige strenge Bild-/Ton-Decodierung bestanden. Beleg `evidence/progress-media-20261201.json`.
- Echte DOM-Anzeige im In-app-Browser: 20/20 Sprachoberflächen bei 320 Pixel Breite, RTL und unbestimmter Balken bestanden. Extension-/Native-APIs dabei simuliert. Beleg `evidence/progress-ui-20261201.json`.

Im bestehenden gezielten Windows-Ressourcenfreigabetest erscheint eine ResourceWarning beim absichtlich offenen Teststream; Test bestanden. Das ist kein neuer Produktfehler.

Keine neue YouTube-Liveprüfung, keine erneute fünfmalige 1080p-/4K-Serie und keine installierten Windows-/Linux-/Flatpak-Paketnachweise für diesen neuen Stand. Diese müssen vor einer separaten Veröffentlichung erfolgen. Kein Push, Dispatch, persönlicher Profilzugriff oder Produkt-/Website-Release.
