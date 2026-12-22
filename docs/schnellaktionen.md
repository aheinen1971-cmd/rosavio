# Schnellaktionen und Tastenkombinationen

## So richtest du eine Aktion ein

1. Öffne im Rosavio-Menü **Schnellaktionen** oder gib `about:rosavio-actions` ein.
2. Wähle einen der acht Plätze und vergib einen Namen, zum Beispiel „Mein Morgen“.
3. Wähle **Webseite öffnen** und trage die vollständige Adresse mit `https://` oder `http://` ein. Mit **+ Schritt hinzufügen** kannst du weitere Seiten, **Meine Startseite** oder **Meine Notizen** ergänzen. Die Pfeile ändern die Reihenfolge. Pro Platz sind bis zu sechs Schritte möglich.
4. Klicke auf **Speichern**. Mit der Alt-Taste kannst du unter Windows die klassische Menüleiste einblenden. Unter **Extras → Rosavio · Schnellaktionen** kannst du die gespeicherte Aktion starten.
5. Klicke im Editor auf **Tastenkombinationen** oder öffne `about:keyboard`. Suche nach „Rosavio“, bearbeite den gewünschten Platz und wähle ein freies Kürzel. Wiederbelegen und Zurücksetzen erledigt die Tastaturverwaltung. Die Kürzel sind anfangs frei.

## Zwei Beispiele

- **Mein Morgen** öffnet die Wetterseite und die Nachrichten in zwei Tabs und zeigt anschließend die Notizen im Vordergrund.
- **Größer lesen** führt **Vergrößern** und anschließend **Offline vorlesen** auf der aktuellen Webseite aus. Rosavio benötigt eine passende lokale Stimme. Erneutes Auslösen der Vorlesefunktion stoppt die Wiedergabe. Die Zoom-Einstellung kann wie beim normalen Browser-Zoom für die Website gespeichert werden.

Bei reinen Tabfolgen wird der letzte neue Tab aktiv. Sobald ein Schritt die aktuelle Webseite verwendet, bleiben neue Tabs im Hintergrund. Lesemodus, Vorlesen und QR-Code sind jeweils nur als letzter Schritt möglich. Der Lesemodus setzt einen geeigneten Artikel voraus. Bei einem Fehler bleiben bereits ausgeführte Schritte erhalten.

## Speicherung und Privatsphäre

Die Aktionen liegen im Browserprofil in `rosavio-actions.json`. Beim Speichern kann eine Sicherung des vorherigen Stands mit der Endung `.bak` entstehen. Verwende keine vertraulichen Links mit Zugangsdaten oder Anmeldetokens. In privaten Fenstern stehen Schnellaktionen nicht zur Verfügung.

**Entfernen** leert den gewählten Platz. Das Kürzel bleibt dem Platz zugeordnet, bis du es in der Tastaturverwaltung zurücksetzt. Ein leerer Platz führt nichts aus. Wenn du denselben Stand in mehreren Fenstern bearbeitest, lehnt Rosavio das Speichern veralteter Änderungen ab. Sichere deinen Entwurf vor dem Neuladen.
