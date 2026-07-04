# SLA & Geschäftszeiten

Einstellungen → **SLA & Geschäftszeiten**. Definieren Sie Reaktions-/Lösungsziele und die Arbeitszeitpläne,
gegen die sie gemessen werden, und weisen Sie dann jedem Team einen Standardplan zu.

<div class="screenshot"><span><strong>Screenshot:</strong> SLA-Pläne und Geschäftszeiten-Pläne.</span></div>

## SLA-Pläne

Ein **SLA-Plan** legt Zielzeiten (in Stunden) fest:

- **Reaktion** — Ziel für die Erstreaktion. Neue Tickets erhalten daraus eine **Frist für die
  Erstreaktion** (innerhalb der Geschäftszeiten berechnet); ReqSolve zeichnet auf, wann die erste
  Agentenantwort tatsächlich hinausgeht, und zeigt an, ob sie rechtzeitig war. Interne Notizen
  und eingehende Nachrichten zählen nicht — nur eine Antwort an die anfragende Person.
- **Lösung** — Lösungsziel. Daraus ergibt sich das **Fälligkeitsdatum** eines neuen Tickets.
- **Geschäftszeiten** — innerhalb welches Plans die Ziele gezählt werden (oder „Kalenderzeit / 24/7“).

Erstellen Sie so viele Pläne, wie Sie benötigen (z. B. *Standard 24 Std.*, *Priorität 8 Std.*, *Gold 4 Std.*).

## Geschäftszeiten

Ein **Geschäftszeiten**-Plan definiert Ihre Arbeitsfenster:

- Schalten Sie jeden **Tag** ein/aus und legen Sie dessen **Öffnungs-/Schließzeiten** fest.
- Fügen Sie **Feiertage** als Liste von Daten hinzu.

Die Zielzeit zählt nur **innerhalb** dieser Fenster — ein 8-Stunden-Ziel, das spät am Freitag eröffnet wird,
endet am Montag, überspringt das Wochenende und etwaige Feiertage und berücksichtigt Ihre Zeitzone.

## Einem Team einen Plan zuweisen

Wählen Sie bei einem [Team](/de/admin/teams) einen **Standard-SLA-Plan**. Neue Tickets in diesem Team erhalten
dann ein Fälligkeitsdatum, das aus dem Plan und seinen Geschäftszeiten berechnet wird. Ein ausdrücklich auf einem
Ticket gesetztes Fälligkeitsdatum hat immer Vorrang. Die einfacheren prioritätsbezogenen **SLA-Ziele** unter
[Tickets & Automatisierung](/de/admin/ticket-automation) dienen als Grundlage, wenn kein Plan zutrifft.
