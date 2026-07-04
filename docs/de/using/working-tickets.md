# Tickets bearbeiten

Öffnen Sie ein Ticket aus der Liste, um seine Konversation und einen seitlichen
Eigenschaftsbereich zu sehen. Hier erledigen Sie den Großteil Ihrer Arbeit.

<div class="screenshot"><span><strong>Screenshot:</strong> ein geöffnetes Ticket — Konversation links, Eigenschaftsbereich rechts.</span></div>

## Dashboard

Das **Dashboard** (oben in der Seitenleiste) ist eine freundliche Karten-Übersicht über den Stand
Ihrer Warteschlange. Vier **Kennzahlen-Karten** führen — **offen**, **überfällig**, **nicht
zugewiesen** und **bald fällig** — jede mit einem getönten Symbol und einer kräftigen Zahl; ein
Klick auf eine Karte führt an die passende Stelle — die Karte **überfällig** öffnet die Ansicht
**Überfällig**.

Das breite Diagramm **erstellt vs. gelöst** zeigt die letzten sechs Monate als Balkenpaare über
einer echten y-Achse, damit Sie sehen, ob Sie mit dem Zulauf Schritt halten. An seinem unteren Rand
stehen drei ruhige Fakten: die Zahl **dieses Monats** mit ihrer Veränderung zum Vormonat, die
**Median-Lösung** (typische Zeit von Eingang bis Abschluss) und **Erstantwort rechtzeitig** (Anteil
der Tickets, die innerhalb ihres Antwortziels beantwortet wurden). Bei wenig Verlauf erscheint ein
kurzer Hinweis statt eines leeren Rahmens. Daneben zeigt die Karte **Offen nach Team** den Anteil
jedes Teams als Balken, mit dem **Prioritätsmix** der offenen Arbeit darunter.

**Überfällig** hat außerdem einen eigenen Platz in der Seitenleiste — eine gefilterte Liste aller
offenen Tickets über ihrer Fälligkeit, mit eigenem Link (`?view=overdue`) und einem roten Zähler,
sodass Sie auf einen Blick sehen, wie viel verspätet ist.

Die **Überfällig-Liste** arbeitet von oben nach unten, das am längsten überfällige Ticket zuerst.
Jede Zeile zeigt die Priorität, das **Team** des Tickets, **seit wann es überfällig ist**
(„seit 3 Std." / „seit 2 Tagen") mit einer kompakten Verspätungsanzeige (je später, desto voller
und röter) sowie die zuständige Person — ein **nicht zugewiesenes** Ticket zeigt stattdessen einen
gestrichelten Platzhalter und einen bernsteinfarbenen Hinweis. **Alle anzeigen** öffnet die
vollständige Ansicht **Überfällig**. Ist nichts verspätet, erscheint ein ruhiger Hinweis „Alles im
grünen Bereich". Alles ist auf die Teams beschränkt, auf die Sie Zugriff
haben — Sie sehen also nur die Zahlen Ihrer eigenen Abteilungen, und jede Zeile verlinkt direkt auf
das Ticket.

::: info
Karten und Diagramme fassen die aktuell für Ihre Teams geladenen Tickets zusammen; Werte wie
Median-Lösung und Erstantwort spiegeln also die jüngste Aktivität wider, nicht eine serverseitige
Gesamtsumme über den gesamten Zeitraum.
:::

### Tagesbriefing (KI)

Die eine farbige Karte auf der Seite ist das petrolfarbene **Tagesbriefing**. Es **schreibt sich
von selbst, sobald Sie das Dashboard öffnen** — ohne Knopfdruck. Es beginnt mit dem **Netto-Fluss**
dieser Woche (Tickets rein vs. raus); dann liest die KI die aggregierten Zahlen dieser Woche
(offen, überfällig, erstellt vs. gelöst, pro Team), und eine kurze Kurzfassung erscheint, die
Auffälligkeiten hervorhebt — einen wachsenden Rückstau, einen Anstieg überfälliger Tickets, ein
Team, das die Hauptlast trägt — und worauf man sich konzentrieren sollte. Sie arbeitet
ausschließlich mit diesen Zahlen (keine Ticket-Inhalte) und wird an niemanden gesendet. Die
Kurzfassung wird **einmal pro Tag** erstellt — beim erneuten Öffnen des Dashboards am selben Tag
erscheint derselbe Text, am nächsten Tag ein neuer. Hat ein Administrator die Funktion unter
**KI-Einstellungen → Verlaufszusammenfassung** deaktiviert, erscheint die Karte einfach nicht.

## Auf ein Ticket verlinken

Jedes geöffnete Ticket hat seinen **eigenen Link**. Solange ein Ticket geöffnet ist, zeigt die
Adressleiste es an (eine `?ticket=…`-Adresse), sodass Sie die **URL kopieren, als Lesezeichen
speichern oder an Kolleginnen und Kollegen weitergeben** können — das Öffnen dieses Links führt
direkt zum Ticket. Ein Neuladen der Seite bleibt beim selben Ticket, statt Sie in den Posteingang
zurückzuwerfen, und die **Zurück**-Schaltfläche des Browsers führt dorthin zurück, wo Sie waren.
Sind Sie beim Öffnen eines solchen Links nicht angemeldet, bittet ReqSolve Sie zunächst um die
Anmeldung und bringt Sie anschließend direkt zum Ticket. (Eine Kollegin oder ein Kollege benötigt
weiterhin die Berechtigung für das Team des Tickets, um es zu sehen.) Benachrichtigungs-E-Mails
verlinken auf dieselbe Weise direkt auf das Ticket.

Das gilt für **jeden Bereich**, nicht nur für Tickets: der Posteingang, **Mir zugewiesen**,
**Überfällig**, **Gelöst**, die Wissensdatenbank und jede Einstellungsseite haben ihren **eigenen
Link** (eine `?view=…`-Adresse). Sie können jeden davon als Lesezeichen speichern oder teilen, ein Neuladen
bleibt im jeweiligen Bereich, statt in den Posteingang zurückzukehren, und **Zurück / Vor**
wechseln zwischen den besuchten Bereichen.

## Den Posteingang bearbeiten

Jede Zeile zeigt eine **Nachrichtenanzahl**, wenn ein Ticket mehr als eine Nachricht hat, sodass
Sie lange Verläufe auf einen Blick erkennen. Um mehrere auf einmal zu bearbeiten, setzen Sie die
**Häkchen** links und nutzen Sie die **Sammelleiste**, um sie gemeinsam zuzuweisen, den Status oder
die Priorität zu setzen oder sie zu übertragen. Ein Ticket wird übersprungen, wenn Sie keinen
Zugriff darauf haben — und ebenso, wenn die Änderung gegen die Status-Richtlinie Ihres
Arbeitsbereichs verstoßen würde: das Wiederöffnen, wenn Ihr Administrator es deaktiviert hat, oder
das Lösen/Schließen, wenn eine Begründung erforderlich ist (lösen Sie diese Tickets einzeln, damit
Sie die Begründung eingeben können). Die Bestätigungsmeldung zeigt, wie viele Tickets übernommen
bzw. übersprungen wurden. Bei
**zwei oder mehr** ausgewählten Tickets erscheint **Zusammenführen**: Wählen Sie, welches behalten
wird, und die übrigen werden hineinverschmolzen (siehe [Tickets zusammenführen](#tickets-zusammenfuhren)).

Verfeinern Sie die Liste mit den Schnell-Chips sowie den Auswahlfeldern **Priorität** und **Typ**
und speichern Sie diese Kombination mit **Ansicht speichern** als benannten, wiederverwendbaren
Filter (nur für Sie sichtbar). Gespeicherte Ansichten erscheinen als Chips, die Sie zum erneuten
Anwenden anklicken oder entfernen können. Die Schaltfläche **CSV exportieren** in der
Werkzeugleiste lädt die Ticketliste als datierte CSV-Datei herunter — beschränkt auf die Teams,
auf die Sie Zugriff haben.

## Tickets vs. Anträge

Jeder Eintrag ist entweder ein einfaches **Ticket** (ein Vorfall, eine Frage oder ein Problem)
oder ein **Antrag** — die förmliche Bitte, etwas für jemanden bereitzustellen, zu gewähren oder
einzurichten (z. B. „eine E-Mail-Adresse für die neue Kollegin anlegen"). Der Typ wird als
Kennzeichen am Ticket angezeigt und lässt sich jederzeit über die Auswahl **Typ** im Seitenbereich
ändern.

Beim Typ **Antrag** erscheinen zusätzliche strukturierte Felder:

- **Für wen wird etwas beantragt?** — die Person, für die der Antrag gestellt wird.
- **Was wird beantragt?** — eine kurze Beschreibung des Anliegens.
- **Genehmigte(r) Antrag/Anträge** — laden Sie die unterzeichneten/genehmigten Unterlagen hoch;
  sie gehören zum Antrag (getrennt von der Konversation) und werden über denselben
  zugriffsgeschützten Link heruntergeladen.

Im Formular **Neue Anfrage** können Sie den Typ selbst wählen oder auf **Automatisch erkennen
(KI)** belassen. Ist die KI aktiviert, erkennt ReqSolve bei der Erstellung Ticket vs. Antrag und füllt
bei einem Antrag **„Für wen" und „Was"** aus dem Antragstext vor — Sie prüfen und bearbeiten stets;
die KI schließt nichts ab. Siehe [KI-Unterstützung](/de/using/ai-assist).

## Antwort vs. interne Notiz

Am unteren Rand eines Tickets können Sie zwei Arten von Nachrichten verfassen:

- **Antwort** — geht an den Anfragenden. Ist ein Postfach verbunden, wird sie ihm per E-Mail
  gesendet und an die ursprüngliche Konversation angehängt. Verwenden Sie dies, um tatsächlich
  zu antworten.
- **Interne Notiz** — nur für Ihr Team sichtbar, wird nie an den Anfragenden gesendet.
  Verwenden Sie sie für Kontext, Übergaben oder „Ich habe X geprüft, es ist ein
  Abrechnungsthema“.

Wählen Sie vor dem Schreiben den Reiter über dem Eingabefeld. An beide können Sie Dateien
anhängen.

::: tip
Antworten erfordern die Berechtigung „Anfragenden antworten“; interne Notizen kann jede Person
mit Zugriff hinzufügen. Falls Sie nicht antworten können, fragen Sie Ihren Administrator nach
Ihrer [Rolle](/de/admin/roles-permissions).
:::

## Der Status-Workflow

Ein Ticket durchläuft verschiedene Status. Die Standardwerte sind:

| Status | Bedeutung |
| --- | --- |
| **Neu** | Gerade eingetroffen, noch nicht begonnen. |
| **In Bearbeitung** | Jemand arbeitet aktiv daran. |
| **Wartend** | Warten auf den Anfragenden (oder einen Dritten). |
| **Gelöst** | Beantwortet — gilt als erledigt. |
| **Geschlossen** | Abgeschlossen und archiviert. |

Ändern Sie den Status im Seitenbereich. **Neu / In Bearbeitung / Wartend** gelten als *offen*;
**Gelöst / Geschlossen** gelten als *geschlossen*. Antwortet ein Anfragender per E-Mail auf ein
gelöstes Ticket, **öffnet** ReqSolve es automatisch erneut, damit nichts verloren geht. Sie können
auch manuell wieder öffnen, sofern Ihr Administrator dies nicht deaktiviert hat. Je nach den
Einstellungen Ihres Arbeitsbereichs fragt ReqSolve beim Wechsel zu **Gelöst** oder **Geschlossen**
zunächst nach einer kurzen Begründung; sie wird im Verlauf des Tickets gespeichert.

::: info
Status, ihre Farben und ihre Reihenfolge sind konfigurierbar, daher kann Ihr ReqSolve andere
Bezeichnungen anzeigen — siehe [Status & Prioritäten](/de/admin/statuses-priorities).
:::

## Priorität

Legen Sie die Priorität eines Tickets (z. B. Dringend, Hoch, Normal, Niedrig) im Seitenbereich
fest. Die Priorität steuert die Fälligkeitsanzeige und hilft bei der Triage. ReqSolve kann auch
[eine Priorität per KI erkennen](/de/using/ai-assist#ki-prioritatserkennung).

## Zuweisen und Zuweisung aufheben

Verwenden Sie die Auswahl **Zugewiesen an**, um das Ticket sich selbst oder einer Kollegin bzw.
einem Kollegen zuzuweisen oder die Zuweisung aufzuheben. Die neue zuständige Person wird
benachrichtigt (Administratoren können den Hinweis unterdrücken, wenn Sie ein Ticket sich selbst
zuweisen). Ist in Ihrem Arbeitsbereich „Ticket folgt dem Team des Agenten“ aktiviert, kann das
Zuweisen ein Ticket zugleich an das Team dieser Person weiterleiten.

## Weiterleiten an ein anderes Team

Verwenden Sie **Team** im Seitenbereich, um ein Ticket an ein anderes Team zu übergeben — etwa
eine Abrechnungsfrage von Support an Finanzen. Die Weiterleitung wird im Verlauf festgehalten.

## Tags

Fügen Sie frei wählbare **Tags** hinzu, um Tickets zu gruppieren oder zu kennzeichnen (z. B.
`vip`, `bug`, `refund`). Geben Sie ein Tag ein und drücken Sie die Eingabetaste; klicken Sie auf
das × eines Tags, um es zu entfernen. Während der Eingabe **schlägt ReqSolve bereits verwendete Tags**
aus den Tickets Ihrer Teams vor, damit Sie vorhandene wiederverwenden statt Beinahe-Dubletten anzulegen.

## Mitwirkende (CC)

Fügen Sie **Mitwirkende** hinzu — auf CC gesetzte Kolleginnen und Kollegen, die bei einem Ticket
auf dem Laufenden gehalten werden sollen, ohne die zuständige Person zu sein. Sie werden wie die
zuständige Person über neue Antworten und Aktualisierungen benachrichtigt. Sie können nur
Kolleginnen und Kollegen hinzufügen, die auf das Team dieses Tickets zugreifen können — ein
Mitwirkender erhält so nie teamübergreifenden Zugriff.

## Eine Kollegin/einen Kollegen erwähnen

Verwenden Sie in einer **internen Notiz** die Auswahl **@ Erwähnen**, um jemanden zu markieren. Die
Person erhält eine Benachrichtigung (in der App und, falls aktiviert, per E-Mail) — aber nur, wenn
sie auf das Team dieses Tickets zugreifen kann, sodass eine Erwähnung ein Ticket nie teamübergreifend
offenlegt.

## Tickets zusammenführen

Sind zwei Tickets dasselbe Anliegen, öffnen Sie eines und verwenden Sie **Zusammenführen** (im
Seitenbereich): **Wählen Sie das Zielticket aus der Liste** Ihrer offenen Tickets (kein manuelles
Eintippen einer ID) oder nutzen Sie **Zusammenführen in** bei einem vorgeschlagenen verwandten
Ticket, um es vorzubelegen. Da das Zusammenführen nicht rückgängig gemacht werden kann, bittet ReqSolve
Sie zuvor um eine **Bestätigung**; danach wandern die Nachrichten und Anhänge des aktuellen Tickets
in das Zielticket, und das aktuelle wird mit einem Verweis geschlossen. Erfordert die Berechtigung
zum Übertragen.

Sie können auch **aus dem Posteingang** zusammenführen: Wählen Sie zwei oder mehr Tickets aus,
klicken Sie in der Sammelleiste auf **Zusammenführen** und wählen Sie, welches Ticket behalten
wird — alle anderen ausgewählten Tickets werden hineinverschmolzen.

## Fälligkeitsdaten

Ein Ticket kann ein **Fälligkeitsdatum** haben. Lassen Sie es leer, damit ReqSolve das Ziel
automatisch aus der Priorität (und, falls Ihr Team sie nutzt,
[SLA-Plänen](/de/admin/sla-business-hours)) ableitet. Der Posteingang zeigt „Fällig in …“ und
kennzeichnet überfällige Tickets.

## Anhänge

Ziehen Sie Dateien in das Eingabefeld oder verwenden Sie die Anhang-Schaltfläche, um sie einer
Antwort oder Notiz hinzuzufügen. Anhänge aus eingehenden E-Mails erscheinen automatisch am
Ticket. Anhänge sind privat — nur angemeldete Agenten können sie öffnen.

::: info
Ihr Administrator kann eine maximale Uploadgröße festlegen und bestimmte Dateitypen sperren —
siehe [Allgemeine Einstellungen](/de/admin/general).
:::
