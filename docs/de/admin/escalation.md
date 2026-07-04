# SLA-Eskalation

Einstellungen → **Tickets & SLA → SLA-Eskalation**. Reagieren Sie automatisch auf Tickets, die ihr
SLA-Fälligkeitsdatum überschreiten.

<div class="screenshot"><span><strong>Screenshot:</strong> die Schalter für die SLA-Eskalation.</span></div>

## Was sie bewirkt

Wenn aktiviert, prüft ReqSolve in einem periodischen Hintergrunddurchlauf auf überfällige Tickets und
kann:

- **Priorität bei Überschreitung anheben** — ein überfälliges Ticket um eine Prioritätsstufe
  höher setzen.
- **Team-Manager bei Überschreitung benachrichtigen** — den Manager des Team des Tickets per
  E-Mail benachrichtigen.

Jedes Ticket wird **nur einmal eskaliert**, sodass ein Manager für dieselbe Überschreitung nicht
wiederholt per E-Mail benachrichtigt wird.

## Einrichtung

1. Schalten Sie **Eskalation aktivieren** ein.
2. Wählen Sie die gewünschten Aktionen (Priorität anheben und/oder Manager benachrichtigen).
3. Stellen Sie für Manager-Benachrichtigungen sicher, dass für das [Team](/de/admin/teams) des
   Tickets ein **Manager** festgelegt und ein [sendendes Postfach](/de/admin/email-config)
   konfiguriert ist.

::: info
Die Eskalation greift nur bei Tickets mit einem **tatsächlichen Fälligkeitsdatum** — gesetzt durch
einen [SLA-Plan](/de/admin/sla-business-hours) oder manuell am Ticket eingetragen. Tickets, die nur
durch die grundlegenden Ziele je Priorität abgedeckt sind, werden im Posteingang zwar als
*Überfällig* angezeigt, aber **nicht** eskaliert (keine Prioritätsanhebung, keine E-Mail an den
Manager).
:::
