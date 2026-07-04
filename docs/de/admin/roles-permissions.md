# Rollen & Berechtigungen

Einstellungen → **Rollen & Berechtigungen**. Legen Sie mit einer Kontrollkästchen-Matrix je
Berechtigung genau fest, was jede Rolle tun darf. Berechtigungen werden überall serverseitig
durchgesetzt und nicht nur in der Oberfläche verborgen.

<div class="screenshot"><span><strong>Screenshot:</strong> die Berechtigungsmatrix — Rollen als Spalten, Berechtigungen als Zeilen.</span></div>

## Die Matrix

Jede Zeile ist eine Berechtigung; jede Spalte ist eine Rolle. Setzen Sie ein Häkchen, um zu
gewähren, entfernen Sie es, um zu entziehen. Änderungen werden sofort wirksam. Die Berechtigungen
sind gruppiert:

- **Tickets** — Tickets ansehen, Anfragenden antworten, Status ändern, zuweisen, Priorität
  ändern, an ein Team weiterleiten.
- **Wissen** — Wissen erstellen & bearbeiten, Wissen genehmigen / korrigieren.
- **Administration** — Agenten & Benutzer verwalten, Einstellungen aufrufen, **auf alle
  Abteilungen zugreifen (System-Admin)**. Das Setzen dieser letzten Berechtigung macht die Rolle
  zu einem System-Administrator mit Zugriff auf jede Abteilung — gewähren Sie sie mit Bedacht.

## Standardrollen

- **Admin** — besitzt stets jede Berechtigung (ihre Spalte ist fest aktiviert).
- **Agent** — ein sinnvoller Arbeitsumfang (ansehen, antworten, Status, zuweisen, Priorität,
  weiterleiten, Wissen verwalten), aber **kein** Zugriff auf die Einstellungen.

Beide sind voreingestellte Standardrollen; Sie können die Berechtigungen der Rolle Agent
bearbeiten, und Admin behält den vollen Zugriff.

## Rollen vs. Abteilungs-Geltungsbereich

Berechtigungen entscheiden, **welche Aktionen** jemand durchführen kann; die
**Abteilungsmitgliedschaft** entscheidet, **auf welchen Daten** er sie durchführen kann. Beides
kombiniert sich zu drei wirksamen Ebenen:

- **System-Administrator** — abteilungsübergreifende Reichweite: die Daten jedes Teams sowie die
  Verwaltung von Abteilungen, Mitgliedschaften und Rollen und Datenschutzvorgänge. Eine Rolle wird
  zum System-Administrator, indem sie die Berechtigung **„Auf alle Abteilungen zugreifen
  (System-Admin)“** besitzt (die integrierte Admin-Rolle, die jede Berechtigung hält, erfüllt dies
  immer).
- **Abteilungs-Administrator** — ein Mitglied, das als Administrator seines Teams (seiner Teams)
  markiert ist; die Zuweisung erfolgt derzeit durch einen System-Administrator. Verwaltet
  ausschließlich die Mitglieder, Konfiguration und das Postfach des eigenen Teams.
- **Agent** — ein einfaches Mitglied; arbeitet nur innerhalb seines Teams (seiner Teams).

Eine Berechtigung wie „Wissen verwalten“ gilt also immer nur für die Abteilungen, denen die
Person angehört. Das Gewähren von Berechtigungen (das Bearbeiten von Rollen) ist eine Aktion des
System-Administrators. Siehe [Abteilungsisolation](/de/admin/department-isolation) für genau das,
was jede Ebene sieht.

## Benutzerdefinierte Rollen

Fügen Sie eigene Rollen hinzu — zum Beispiel eine Rolle **Supervisor** mit Zugriff auf die
Einstellungen oder eine **Nur-Lese**-Betrachterin. Erstellen Sie die Rolle, setzen Sie Häkchen
bei ihren Berechtigungen und weisen Sie ihr dann auf dem Bildschirm [Agenten](/de/admin/agents)
Agenten zu. Systemrollen (Admin/Agent) können nicht gelöscht werden, benutzerdefinierte schon.

::: info
Die alte Admin/Agent-Kennzeichnung eines Agenten leitet sich aus seiner zugewiesenen Rolle ab
(eine Rolle mit „Einstellungen aufrufen“ zählt als Admin), sodass bestehende Schutzmechanismen
wie „der letzte Admin kann nicht entfernt werden“ weiterhin funktionieren.
:::
