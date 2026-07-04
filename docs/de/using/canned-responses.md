# Textbausteine

Textbausteine sind wiederverwendbare, vorgefertigte Antworten — ideal für Antworten, die Sie häufig versenden („Wir haben Ihre Anfrage erhalten…", „So setzen Sie Ihr Passwort zurück…").

## Einen Textbaustein einfügen

Öffnen Sie während des Verfassens einer Antwort die Textbaustein-Auswahl, wählen Sie einen aus, und ReqSolve fügt dessen Text in das Eingabefeld ein. Bearbeiten Sie ihn bei Bedarf vor dem Senden — ein Textbaustein ist ein Ausgangspunkt, keine festgelegte Nachricht.

<div class="screenshot"><span><strong>Screenshot:</strong> Auswahl eines Textbausteins im Antwort-Eingabefeld.</span></div>

## Variablen

Textbausteine können **Variablen** enthalten, die ReqSolve beim Einfügen automatisch ausfüllt, sodass die Nachricht personalisiert ist:

| Variable | Wird zu |
| --- | --- |
| <code v-pre>{{requester.name}}</code> | Der Name des Anfragenden |
| <code v-pre>{{ticket.id}}</code> | Die Ticket-ID (z. B. REQ-1042) |
| <code v-pre>{{agent.name}}</code> | Ihr Name |

Die verfügbaren Variablen werden angezeigt, wenn Sie einen Textbaustein erstellen oder bearbeiten. Geben Sie die Variable exakt ein (einschließlich der doppelten geschweiften Klammern), und sie wird beim Einfügen ersetzt.

::: info
Administratoren erstellen und verwalten Textbausteine und können sie auf ein bestimmtes Team beschränken — siehe [Verwaltung von Textbausteinen](/de/admin/canned-responses).
:::
