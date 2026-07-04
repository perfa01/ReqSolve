# Erste Schritte

Willkommen bei ReqSolve — einem gemeinsamen Ort, an dem Ihr Team Anfragen entgegennimmt,
organisiert und beantwortet, unterstützt von KI. Diese Seite verschafft Ihnen einen Überblick.

## Anmelden

Öffnen Sie ReqSolve im Browser und melden Sie sich mit der E-Mail-Adresse und dem Passwort an,
die Ihr Administrator für Sie eingerichtet hat. Falls Sie Ihr Passwort vergessen haben,
verwenden Sie **Passwort vergessen** auf der Anmeldeseite, um per E-Mail einen Link zum
Zurücksetzen zu erhalten.

<div class="screenshot"><span><strong>Screenshot:</strong> die ReqSolve-Anmeldeseite.</span></div>

Die allererste Person, die ein brandneues ReqSolve öffnet, erstellt das anfängliche
Administratorkonto. Danach werden Konten von einem Administrator angelegt (siehe
[Agenten](/de/admin/agents)).

## Was ist ein Ticket?

Ein **Ticket** ist eine einzelne Anfrage einer Person (eines „Anfragenden“) — zum Beispiel
eine E-Mail mit einer Frage, eine aus einer anderen Abteilung weitergeleitete Anfrage oder eine
Einsendung über Ihr Webformular. Jedes Ticket bewahrt die gesamte Konversation, seinen Status,
die zugewiesene Person sowie einen Verlauf aller Vorgänge auf.

## Der Aufbau

Nach der Anmeldung landen Sie im **Posteingang**. Die wichtigsten Bereiche sind:

- **Seitenleiste (links):** Ihre Ansichten — Dashboard, Posteingang, Mir zugewiesen,
  Überfällig, Gelöst, Wissen — sowie Ihre Teamliste und (für Administratoren) die Links zu den
  Einstellungen und „KI-Anweisungen geben“.
- **Liste (Mitte):** die Tickets der aktuellen Ansicht, neueste Aktivität zuerst.
- **Detailansicht (rechts / Hauptbereich):** Öffnen Sie ein Ticket, um die Konversation zu
  sehen, zu antworten und seine Eigenschaften im Seitenbereich zu ändern.

<div class="screenshot"><span><strong>Screenshot:</strong> der Posteingang mit der Ticketliste und einem geöffneten Ticket.</span></div>

## Zwischen Ansichten wechseln

- **Dashboard** — eine Kartenübersicht über den Stand Ihrer Warteschlange (siehe
  [Tickets bearbeiten](/de/using/working-tickets#dashboard)).
- **Posteingang** — alle offenen Tickets der für Sie sichtbaren Teams.
- **Mir zugewiesen** — Tickets, die aktuell Ihnen zugewiesen sind.
- **Überfällig** — offene Tickets, deren Fälligkeitsdatum überschritten ist, mit einem roten
  Zähler-Badge in der Seitenleiste.
- **Gelöst** — Tickets, die gelöst oder geschlossen wurden.
- **Wissen** — die [Wissensdatenbank](/de/using/knowledge-base) Ihres Teams.

Verwenden Sie das **Suchfeld** oben, um Tickets zu finden, und die Zähler-Badges in der
Seitenleiste, um zu sehen, wie viel offen ist. Während der Eingabe zeigt eine **Vorschlagsliste**
die am besten passenden Tickets und Personen — wählen Sie ein Ticket, um direkt dorthin zu
springen, oder eine Person, um die Personenliste zu öffnen; ↑/↓ + Eingabetaste funktionieren auch
ohne Maus. Die Suche berücksichtigt **das gesamte Ticket** — Betreff, Ticket-ID, Anfragender sowie
der Nachrichtentext, die Antworten und interne Notizen — sodass ein Wort, das nur in der
Konversation vorkommt, dennoch gefunden wird. Sie ist zudem
**semantisch**: neben exakten Texttreffern findet sie Tickets, die *dasselbe Thema* behandeln,
auch wenn andere Wörter verwendet werden (eine Suche nach „kann mich nicht anmelden" findet z. B.
auch ein Ticket zum „Passwort zurücksetzen"). Exakte Treffer stehen zuerst, dann verwandte. Sie
sehen ausschließlich Tickets Ihrer eigenen Teams (die Suche berücksichtigt die
[Abteilungsisolation](/de/admin/department-isolation)).

::: info
Die semantische Zuordnung nutzt den lokalen Embeddings-Dienst. Ist er nicht aktiv, funktioniert
die Suche weiterhin als Volltextsuche über das gesamte Ticket.
:::

## Ein Ticket manuell erstellen

Die meisten Tickets treffen von selbst ein (per E-Mail oder über das Webformular), Sie können
aber auch selbst eines mit **Neue Anfrage** anlegen: Geben Sie Namen und E-Mail-Adresse des
Anfragenden ein (ReqSolve schlägt Personen vor, denen Sie bereits geholfen haben), wählen Sie Team,
Kanal und Priorität, optional ein Hilfethema, verfassen Sie die erste Nachricht und fügen Sie
Anhänge hinzu. Anschließend [bearbeiten Sie es](/de/using/working-tickets) wie jedes andere Ticket.

## Nächste Schritte

- [Tickets bearbeiten](/de/using/working-tickets) — Antworten, Status, Zuweisung und mehr.
- [KI-Unterstützung](/de/using/ai-assist) — wie ReqSolve Ihnen hilft, schneller zu antworten.
