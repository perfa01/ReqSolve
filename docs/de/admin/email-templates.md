# E-Mail-Vorlagen & Autoresponder

Einstellungen → **E-Mail-Vorlagen**. Automatische E-Mails, die ReqSolve an Anfragende senden kann. Jede ist
**deaktiviert, bis Sie sie aktivieren**, sodass das Einschalten der Funktion Ihre Kunden nie überrascht.

<div class="screenshot"><span><strong>Screenshot:</strong> der Editor für E-Mail-Vorlagen mit Aktivierungsschaltern.</span></div>

## Verfügbare Vorlagen

- **Autoresponder für neue Tickets** — eine Bestätigung „Wir haben Ihre Anfrage erhalten“, wenn ein Ticket
  eröffnet wird.
- **Hinweis bei gelöstem Ticket** — eine Nachricht, wenn ein Ticket in einen gelösten/geschlossenen Status wechselt.

## Eine Vorlage bearbeiten

Jede Vorlage hat einen **Aktivieren**-Schalter, einen **Betreff** und einen **Text**, mit Platzhaltern, die Sie verwenden können:

- <code v-pre>{{ticket_id}}</code>, <code v-pre>{{subject}}</code>, <code v-pre>{{requester_name}}</code>, <code v-pre>{{instance_name}}</code>

Bearbeiten Sie die Formulierung, schalten Sie sie ein und speichern Sie.

## Wann sie gesendet werden

- Der Autoresponder für neue Tickets wird für per E-Mail erstellte Tickets standardmäßig ausgelöst; mit
  **Automatisch bestätigen** (siehe [Ticket-Automatisierung](/de/admin/ticket-automation)) wird er auch für
  andere Kanäle ausgelöst.
- Beide erfordern ein konfiguriertes **Sende-Postfach** unter [E-Mail](/de/admin/email-config).

::: info
Der Versand nutzt Ihr verbundenes Postfach. Ist kein Postfach eingerichtet, bleiben die Vorlagen inaktiv, selbst
wenn sie aktiviert sind.
:::
