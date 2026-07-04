# Tickets & Automatisierung

Einstellungen → **Tickets & SLA**. Diese Seite enthält die grundlegenden SLA-Ziele, die
Schalter für das Ticketverhalten und die Automatisierung.

<div class="screenshot"><span><strong>Screenshot:</strong> die Einstellungen für Tickets & SLA mit Schaltern für Verhalten und Automatisierung.</span></div>

## SLA-Ziele

Legen Sie ein grundlegendes **Lösungsfenster je Priorität** (in Stunden) fest. Dies steuert die
Kennzeichnung „Fällig in …“ und den Status „überfällig“, wenn ein Ticket nicht von einem
[SLA-Plan](/de/admin/sla-business-hours) eines Teams abgedeckt wird.

## Verhaltensschalter

- **Ticket folgt dem Team des Agenten** — beim Zuweisen eines Tickets wird es zugleich an das Team
  dieses Agenten weitergeleitet.
- **Hinweis bei Selbstzuweisung unterdrücken** — einen Agenten nicht benachrichtigen, wenn er sich
  selbst ein Ticket zuweist.
- **Zitierten Verlauf bei Antworten entfernen** — nur den neu geschriebenen Text aus eingehenden
  E-Mail-Antworten behalten.
- **Wiederöffnen gelöster Tickets zulassen** — Agenten erlauben, ein gelöstes/geschlossenes Ticket
  wieder zu öffnen. Die Richtlinie gilt auch für Massen-Statusänderungen aus dem Posteingang: Ist
  das Wiederöffnen deaktiviert, werden Tickets, die dadurch wiedergeöffnet würden, übersprungen
  (im Ergebnis „angewendet/übersprungen“ ausgewiesen).

## Automatisierung

- **Begründung zum Lösen/Schließen verlangen** — Agenten müssen eine Begründung eingeben, wenn sie
  ein Ticket in einen gelösten/geschlossenen Status versetzen (im Verlauf festgehalten). Dies gilt
  auch für Massen-Statusänderungen aus dem Posteingang: Wird keine Begründung angegeben, werden
  Tickets, die dadurch geschlossen würden, übersprungen (im Ergebnis „angewendet/übersprungen“
  ausgewiesen).
- **Neue Tickets automatisch bestätigen** — den Autoresponder für neue Tickets auf jedem Kanal
  senden (nicht nur per E-Mail). Setzt voraus, dass die entsprechende
  [Vorlage](/de/admin/email-templates) aktiviert ist.
- **Inaktive Tickets automatisch schließen** — offene Tickets ohne Aktivität nach einer
  festgelegten Anzahl von Tagen automatisch schließen (0 deaktiviert dies). Läuft im Hintergrund.

::: info
Die Hintergrund-Automatisierung (automatisches Schließen, [Eskalation](/de/admin/escalation),
Aufbewahrung) läuft in einem periodischen Durchlauf und ist so koordiniert, dass sie auch dann
nur einmal pro Intervall ausgeführt wird, wenn ReqSolve in mehreren Instanzen läuft.
:::
