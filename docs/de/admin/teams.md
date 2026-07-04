# Teams

Einstellungen → **Teams**. Teams (Abteilungen) sind die Art, wie Sie die Arbeit organisieren —
Support, Finanzen, IT und so weiter. Tickets werden an ein Team geroutet, und Agenten gehören
Teams an.

<div class="screenshot"><span><strong>Screenshot:</strong> die Team-Liste mit Farben und Mitgliedern.</span></div>

## Erstellen / bearbeiten / löschen

- **Erstellen** Sie ein Team mit einem **Namen** und einer **Farbe** (in ganz ReqSolve als Punkt/
  Beschriftung des Teams verwendet). Legen Sie optional eine **Posteingangs-E-Mail** (die
  Adresse, von der die Nachrichten für dieses Team abgerufen werden, sobald die E-Mail verbunden
  ist) und eine **Managerin oder einen Manager** fest.
- **Bearbeiten** Sie all dies später.
- **Löschen** Sie ein Team — ReqSolve lässt das Löschen eines Teams nicht zu, das noch Tickets hat,
  und **auch geschlossene Tickets zählen**; leiten Sie dessen Tickets zuerst an ein anderes Team
  weiter.

## Mitglieder

Weisen Sie dem Team Agenten aus der Mitgliederliste zu. Die Mitgliedschaft steuert die Team-Liste
in der Seitenleiste sowie Funktionen wie „Ticket folgt dem Team des Agenten“.

**Die Mitgliedschaft bestimmt auch, was ein Agent sehen kann** — ReqSolve ist abteilungsisoliert,
sodass ein Agent nur die Tickets, das Wissen, die Kunden und das Prüfprotokoll der Teams sieht,
denen er angehört. Ein Mitglied kann zusätzlich **Team-Administrator** sein und damit die
Mitglieder, die Konfiguration und das Postfach dieses Teams verwalten (aber nicht die eines
anderen Teams). Team-Administratoren werden derzeit von einem **System-Administrator** zugewiesen,
nicht auf dieser Seite. Ein **System-Administrator** verwaltet alle Teams und Mitgliedschaften.
Siehe [Abteilungsisolation](/de/admin/department-isolation).

::: warning
Die Mitgliedschaft ist die Zugriffsgrenze. Jemanden zu einem Team hinzuzufügen, gewährt ihm die
Daten dieses Teams; ihn zu entfernen, entzieht sie. Nur ein System-Administrator oder ein
bestehender Administrator eines Teams kann dessen Mitgliedschaft ändern.
:::

## Ticket-Routing

- Eingehende E-Mails können pro Postfach an ein Team geroutet werden (siehe
  [E-Mail-Konfiguration](/de/admin/email-config)).
- [Hilfethemen](/de/admin/help-topics) und [Routing-Regeln](/de/admin/routing-rules) können an ein
  Team routen.
- Agenten können ein Ticket jederzeit zwischen Teams weiterleiten.

## Standard-SLA-Plan

Ein Team kann einen **Standard-SLA-Plan** haben, der seinen neuen Tickets automatisch ein
Fälligkeitsdatum gibt. Siehe [SLA & Geschäftszeiten](/de/admin/sla-business-hours).
