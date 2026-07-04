# Allgemein, Logo & Sprache

Einstellungen → **Allgemein**. Identität der Instanz und Formatierungsstandards.

<div class="screenshot"><span><strong>Screenshot:</strong> die Einstellungsseite „Allgemein“.</span></div>

## Identität

- **Name der Instanz** — wird im Schriftzug der Seitenleiste angezeigt und in E-Mail-Vorlagen als
  <code v-pre>{{instance_name}}</code> verwendet.
- **Logo** — laden Sie ein kleines Bild hoch (PNG, JPEG, GIF, WebP oder SVG, unter 512 KB), das
  in der Seitenleiste anstelle des integrierten Zeichens angezeigt wird; entfernen Sie es, um
  zurückzusetzen. SVGs werden beim Hochladen bereinigt (Skripte und externe Verweise werden
  entfernt).
- **Präfix der Ticket-ID** — neue Tickets werden mit `PREFIX-1001` nummeriert (z. B. `REQ-1042`).
  Bestehende IDs bleiben unverändert.

## Formatierung

- **Zeitzone** — IANA-Zeitzone (z. B. `Europe/Berlin`), die für SLA-/Geschäftszeiten-Berechnungen
  verwendet wird; leer bedeutet UTC. Setzen Sie die Zeitzone explizit, damit die
  Geschäftszeiten-Berechnung der Uhr Ihrer Organisation entspricht.
- **Datumsformat** und **Sprache** — steuern, wie Datum und Uhrzeit angezeigt werden (z. B.
  `en-GB`, `de-DE`); eine leere Sprache verwendet die Standardeinstellung des Browsers.

## Richtlinie für Anhänge

Ebenfalls unter „Allgemein“ (oder „Anhänge“):

- **Maximale Uploadgröße** (MB).
- **Blockierte Dateitypen** — Erweiterungen, die nicht hochgeladen werden dürfen, als **Chips**
  erfasst (Erweiterung eingeben und Eingabetaste drücken oder unter dem Feld eine gängige riskante
  Endung auswählen) — kein fehleranfälliges Tippen kommagetrennter Listen. Skriptfähige Typen
  (**SVG, HTML** u. Ä.) sind zusätzlich zu Ihrer Liste immer blockiert, da sie im Browser Skripte
  ausführen können; hochgeladene Dateien werden zudem als Download ausgeliefert (nie inline
  dargestellt).

## Sicherheit

- **Sitzungsdauer** — wie lange eine Anmeldung gültig bleibt.
- **Ratenbegrenzungen für die Anmeldung** — wie viele Versuche innerhalb eines Zeitfensters erlaubt
  sind, um Brute-Force-Versuche zu verlangsamen.
