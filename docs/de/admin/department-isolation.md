# Abteilungsisolation

ReqSolve ist **ein System, das intern mandantenfähig ist**: Jedes Team (jede Abteilung) sieht und
bearbeitet ausschließlich seine eigenen Daten. Ein IT-Agent sieht nie die Tickets, das Wissen,
die Kunden oder den Prüfprotokoll-Verlauf der Personalabteilung und umgekehrt — es sei denn,
jemandem wird ausdrücklich abteilungsübergreifender Zugriff gewährt.

::: info Serverseitig durchgesetzt
Die Isolation wird im Backend auf jedem Datenpfad durchgesetzt, nicht nur in der Oberfläche
verborgen. Selbst eine handgefertigte API-Anfrage liefert nur Daten aus Abteilungen, denen die
aufrufende Person angehört.
:::

## Die drei Rollenebenen

| Rolle | Wer das ist | Was sie sehen / tun darf |
| --- | --- | --- |
| **System-Administrator** | Eine Person, deren Rolle die Berechtigung **„Auf alle Abteilungen zugreifen (System-Admin)“** besitzt — ein eigenes Kontrollkästchen neben „Einstellungen aufrufen“ unter [Rollen & Berechtigungen](/de/admin/roles-permissions) (die integrierte Admin-Rolle besitzt sie immer). | Alles, über **alle** Abteilungen hinweg: alle Tickets, das gesamte Wissen, alle Anfragenden, Prüfprotokoll und Konfiguration. Verwaltet Abteilungen, Mitgliedschaften, Rollen und globale Konfiguration. Die einzige Rolle, die DSGVO-Export/-Löschung ausführen und einen Anfragenden löschen darf. |
| **Abteilungs-Administrator** | Ein Mitglied, das als **Administrator seines Teams** markiert ist (derzeit durch einen System-Administrator zugewiesen, nicht auf der Seite [Teams](/de/admin/teams)). | Alles **innerhalb seiner eigenen Abteilung(en)** — und darf deren Mitglieder, Konfiguration und Postfach verwalten. Kann andere Abteilungen weder sehen noch verwalten. |
| **Agent** | Ein einfaches Mitglied eines oder mehrerer Teams. | Tickets, Wissen, Anfragende usw. **nur innerhalb seiner Team(s)**. Keine Verwaltungsrechte. |

Eine Person kann mehreren Abteilungen angehören; ihr Zugriff ist die **Vereinigung** dieser
Abteilungen. „System-Administrator“ bezieht sich auf *abteilungsübergreifende Reichweite*,
„Abteilungs-Administrator“ auf das *Verwalten einer Abteilung* — beides ist unabhängig (Sie
können das eine, beides oder keines sein).

## Was abteilungsbezogen ist

Jeder kundenseitige Datenpfad wahrt die Grenze:

- **Tickets** — Liste, Suche, Detailansicht, Export und alle Änderungen sind auf Ihre
  Abteilungen beschränkt. Ein Direktlink zu einem Ticket einer anderen Abteilung führt zu
  „nicht gefunden“.
- **Wissensdatenbank & KI-Vorschläge** — Sie sehen, durchsuchen und rufen Wissen ausschließlich
  aus Ihren Abteilungen ab. KI-Lösungsvorschläge zu einem Ticket stützen sich **nur** auf die
  Abteilung dieses Tickets (siehe [KI-Unterstützung](/de/using/ai-assist) und
  [Wissensdatenbank](/de/using/knowledge-base)).
- **Anfragende (Kunden)** — Sie sehen einen Anfragenden nur, wenn er ein Ticket in einer Ihrer
  Abteilungen hat, und seine Ticketanzahl spiegelt nur diese Tickets wider.
- **Prüfprotokoll** — zeigt nur Ereignisse zu Tickets Ihrer Abteilungen.
- **Benachrichtigungen** — Benachrichtigungen zu einem Ticket, auf das Sie keinen Zugriff mehr
  haben (etwa nach einer Weiterleitung), werden Ihnen nicht angezeigt.
- **Konfiguration** — Status, Hilfethemen, Textbausteine und Postfächer können **global**
  (gemeinsam, von einem System-Administrator eingerichtet) oder **abteilungsspezifisch** sein.
  Sie sehen die globale Konfiguration plus die Ihrer eigenen Abteilungen.
- **Dashboard-Zähler** spiegeln nur die Tickets Ihrer Abteilungen wider.

## Wie Daten Abteilungen überqueren

Die einzige bewusste Brücke ist eine **Weiterleitung**: Das Verschieben eines Tickets an ein
anderes Team übergibt die Sichtbarkeit — das ursprüngliche Team verliert den Zugriff, das
empfangende Team erhält ihn, und die Weiterleitung wird im Prüfprotokoll festgehalten. Es gibt
keinen anderen Weg, auf dem Daten einer Abteilung in einer anderen erscheinen.

## Mitgliedschaft & Konfiguration verwalten

- Der **System-Administrator** erstellt und löscht Abteilungen, legt auf der Seite
  [Teams](/de/admin/teams) fest, wer zu welchem Team gehört, und weist die Administratoren jedes
  Teams zu; verwaltet [Rollen](/de/admin/roles-permissions) und jegliche globale Konfiguration.
- Der **Abteilungs-Administrator** verwaltet die Mitglieder, die Konfiguration (Status,
  Hilfethemen, Textbausteine) und das Postfach des eigenen Teams — aber nur für Abteilungen, die
  er administriert.
- Das Erstellen oder Bearbeiten **globaler** (gemeinsamer) Konfiguration ist System-
  Administratoren vorbehalten.

## Datenschutzvorgänge

DSGVO-**Datenexport** und **Löschung/Anonymisierung** sowie das **Löschen eines Anfragenden**
umfassen die Datensätze einer Person über *alle* Abteilungen hinweg. Daher sind sie **nur für
System-Administratoren** verfügbar — ein Abteilungs-Administrator kann auf diesem Weg keine Daten
außerhalb seiner Abteilungen erreichen. Siehe [Daten & Datenschutz (DSGVO)](/de/admin/gdpr).
