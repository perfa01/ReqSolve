# Benachrichtigungen

Einstellungen → **Benachrichtigungen**. Legen Sie fest, wie Agenten für jede Art von Ereignis
benachrichtigt werden.

<div class="screenshot"><span><strong>Screenshot:</strong> die Benachrichtigungsmatrix je Ereignis.</span></div>

## Die Matrix

Schalten Sie für jedes Ereignis zwei Kanäle unabhängig voneinander um:

- **In-App** — wird im Glockenmenü innerhalb von ReqSolve angezeigt.
- **E-Mail** — sendet zusätzlich eine E-Mail.

Abgedeckte Ereignisse:

- **Ticket Ihnen zugewiesen** — wenn einem Agenten ein Ticket zugewiesen wird.
- **Neue Antwort auf ein verfolgtes Ticket** — wenn ein Anfragender auf ein Ticket antwortet, das
  Ihnen zugewiesen ist oder das Sie beobachten.
- **SLA-Eskalation** — wenn ein Ticket sein SLA überschreitet (an den Team-Manager gesendet).

::: info @-Erwähnungen sind immer aktiv
Wird ein Agent in einer Ticketnotiz **@-erwähnt**, wird der erwähnte Agent in-app **und** per
E-Mail benachrichtigt. Erwähnungen sind nicht Teil der obigen Matrix und lassen sich hier nicht
abschalten — nur die persönliche E-Mail-Abmeldung des Agenten (siehe unten) unterdrückt die
E-Mail.
:::

## Zusammenspiel mit persönlichen Einstellungen

Jeder Agent hat in [seinem Konto](/de/using/your-account) einen eigenen Schalter für
**E-Mail-Benachrichtigungen**. Diese persönliche Abmeldung hat immer Vorrang: Wenn ein Agent
E-Mails deaktiviert, sendet ReqSolve ihm auch für hier aktivierte Ereignisse keine E-Mail.
In-App-Benachrichtigungen erscheinen weiterhin.

## Links in Benachrichtigungs-E-Mails

Benachrichtigungs-E-Mails enthalten einen **direkten Link zum Ticket**. Damit dieser Link auf
Ihre echte Seite zeigt (nicht auf `localhost`), setzen Sie die Umgebungsvariable **`APP_URL`** auf
die Basis-URL Ihrer ReqSolve-Instanz, z. B. `https://help.example.com`. In-App-Benachrichtigungen
öffnen unabhängig davon stets das richtige Ticket.
