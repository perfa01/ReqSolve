# Status & Prioritäten

Einstellungen → **Status** und **Prioritäten**. Passen Sie die Lebenszyklus-Zustände und Prioritätsstufen an die
Arbeitsweise Ihres Teams an.

<div class="screenshot"><span><strong>Screenshot:</strong> der Status-Editor mit Farben und Offen/Geschlossen-Kennzeichen.</span></div>

## Status

Jeder Status hat eine **Bezeichnung**, eine **Farbe**, eine Reihenfolge und ein **Offen/Geschlossen**-Kennzeichen:

- **Zählt als offen** — das Ticket ist noch aktiv; es erscheint im Posteingang und in der SLA-Logik „Fällig“.
- Nicht offen (geschlossen) — gelöste/geschlossene Zustände; diese steuern „Erfüllte“ SLA, das Wiedereröffnungsverhalten
  und das automatische Schließen.

Sie können Status hinzufügen (z. B. „Eskaliert“), sie umfärben und neu anordnen sowie festlegen, welcher der
**Standard für neue Tickets** ist. ReqSolve schützt Sie davor, den Standardstatus oder einen noch verwendeten Status zu löschen.

## Prioritäten

Jede Priorität hat eine **Bezeichnung**, **Farbe** und Reihenfolge sowie einen **Standard** für neue Tickets. Fügen Sie
Stufen hinzu oder entfernen Sie sie passend zu Ihrer Triage (z. B. „Kritisch“ hinzufügen). Die Priorität steuert die
SLA-Anzeige „Fällig“ und kann von der KI erkannt werden.

## Kanäle

Einstellungen → **Kanäle** konfiguriert die Eingangskanäle — woher Tickets kommen. Die Standardwerte sind **Email**,
**Web form**, **Phone**, **Chat** und **API**.

Für jeden Kanal können Sie:

- ihn **umbenennen** — die Bezeichnung wird an Tickets angezeigt.
- ihn **aktivieren oder deaktivieren** — ein deaktivierter Kanal wird im Formular „Neue Anfrage“ ausgeblendet.
- ihn **löschen** oder einen neuen **hinzufügen** (z. B. „WhatsApp“).

Kanäle können außerdem als Bedingungen in [Routing-Regeln](/de/admin/routing-rules) verwendet werden, damit Tickets
aus einem bestimmten Kanal beim richtigen Team landen.

::: info
Da diese konfigurierbar sind, sind die anderswo in diesem Handbuch verwendeten Namen (Neu, In Bearbeitung, Wartend,
Gelöst, Geschlossen; Dringend/Hoch/Normal/Niedrig) lediglich die Standardwerte — Ihre können abweichen.
:::
