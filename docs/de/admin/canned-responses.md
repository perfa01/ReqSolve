# Textbausteine (Verwaltung)

Einstellungen → **Textbausteine**. Erstellen und verwalten Sie die wiederverwendbaren Antworten, die
Ihr Team beim Beantworten von Tickets einfügt. (Für die Sicht aus Agentenperspektive siehe
[Textbausteine](/de/using/canned-responses).)

<div class="screenshot"><span><strong>Screenshot:</strong> die Verwaltung der Textbausteine.</span></div>

## Anlegen / bearbeiten

Jeder Textbaustein hat:

- **Titel** — wie Agenten ihn in der Auswahl finden.
- **Text** — der Nachrichtentext, der **Platzhalter** enthalten kann, die ReqSolve beim Einfügen ausfüllt:
  - <code v-pre>{{requester.name}}</code> — der Name des Anfragenden
  - <code v-pre>{{requester.email}}</code> — die E-Mail-Adresse des Anfragenden
  - <code v-pre>{{ticket.id}}</code> — die Ticket-ID
  - <code v-pre>{{ticket.subject}}</code> — der Betreff des Tickets
  - <code v-pre>{{agent.name}}</code> — der Name des einfügenden Agenten
  - <code v-pre>{{agent.signature}}</code> — die Signatur des einfügenden Agenten
- **Team-Geltungsbereich** — beschränken Sie einen Textbaustein optional auf ein bestimmtes Team, sodass
  jedes Team nur seine eigenen sieht. Lassen Sie den Geltungsbereich leer, um ihn allen zur Verfügung zu stellen.

Agenten fügen diese aus dem Antwort-Editor ein und können den Text vor dem Senden bearbeiten.
