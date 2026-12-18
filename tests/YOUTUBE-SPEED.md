# Video Finder · 18.12.2026

Lokaler Windows-Test auf Basis d6b368b mit Rosavio 162.0.1 und yt-dlp 2026.11.23. Keine Veröffentlichung oder Änderung an installierten Paketen.

Der erste Speicherversuch verwendet die im selben Vorgang frisch ermittelten Formate. Kein Zugriff auf Profil oder Cookies. Bei alternativen Versuchen bleiben die erneute Abfrage und die getrennten Arbeitsordner erhalten. Bis zu drei Teilabrufe bei geeigneten segmentierten Quellen. Die Anzeige nennt Übertragungsrate und geschätzte Restzeit der aktuellen Spur, soweit verfügbar.

## Prüfergebnisse

- youtube-live-speed.py mit dem installierten Werkzeugverzeichnis und 1080 2160. Big Buck Bunny ohne Anmeldung, jeweils einmal vollständig. 299+bestaudio nach 4,46 s erste Fortschrittsmeldung, 165,78 s gesamt. 315+bestaudio nach 4,51 s erste Meldung, 468,03 s gesamt. Bild 1920×1080 und 3840×2160, Ton, Paketprüfung, Dauer jeweils 634,624 s, Geschwindigkeit und Restzeit vorhanden. Einzelne HTTPS-Spuren. Kein Geschwindigkeitsvergleich mit der alten Version. Die Fehlerzuordnung für geschlossene Dateien wurde danach separat geprüft.
- youtube-fragment-speed.py mit lokalem Server und künstlicher Verzögerung. Je 1 serieller Vergleich und 5 parallele Läufe pro Auflösung, maximal 3 gleichzeitig, identische Prüfsummen nach vollständiger Dekodierung beider Spuren. Fehlender Abschnitt in beiden Auflösungen abgelehnt.
- check-hls-neutral.cjs mit denselben Testdaten über den normalen HLS-Pfad. MPEG-TS und fragmentiertes MP4 in beiden Auflösungen bytegleich zusammengefügt und vollständig dekodiert.
- Gesonderter Grenzfall beim Erzwingen einer TS-zu-MP4-Konvertierung über das mitgelieferte native Werkzeug. Es meldet bei der künstlichen TS-Datei 0 Hz für AAC, externes FFprobe 44100 Hz. Die Konvertierung scheitert auch direkt ohne parallele Übertragung. Der reguläre HLS-Pfad speichert TS ohne diese Konvertierung. Keine Änderung an der Werkzeugkette.
- 83 JS- und 45 Python-Tests bestanden. Isolierte Rosavio-Oberfläche und Chromium bei 320 Pixeln in 20 Sprachen mit simulierten Browser- und Helferantworten, auch direkte Downloads, HLS, Spurwechsel und Dateinamen.

## Lokale Testdaten erzeugen

In einem leeren Testordner mit vollständigem FFmpeg ausführen. Die beiden lokalen Medientests verwenden unter Windows WSL für die unabhängige Dekodierung.

```sh
for h in 1080 2160; do
  ffmpeg -f lavfi -i "testsrc2=size=$((h*16/9))x${h}:rate=4" -f lavfi -i sine=frequency=440 -t 4 -c:v libx264 -threads 3 -preset ultrafast -g 4 -c:a aac -f hls -hls_time 1 -hls_list_size 0 "$h.m3u8"
  ffmpeg -i "$h.m3u8" -c copy -bsf:a aac_adtstoasc -f hls -hls_segment_type fmp4 -hls_fmp4_init_filename "${h}init.mp4" -hls_time 1 -hls_list_size 0 "${h}a.m3u8"
done
```
