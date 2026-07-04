# Prüfprotokoll

Einstellungen → **Prüfprotokoll**. Eine durchsuchbare, schreibgeschützte Aufzeichnung jeder
Änderung über alle Tickets hinweg.

<div class="screenshot"><span><strong>Screenshot:</strong> das Prüfprotokoll mit Filtern.</span></div>

## Was es anzeigt

Jede Zeile ist ein aufgezeichnetes Ereignis. Zwei Arten werden erfasst:

- **Ticket-Aktionen** — erstellt, Statusänderung, Schließen/Wiederöffnen, Zuweisung,
  Prioritätsänderung, Weiterleitung, Änderung des Fälligkeitsdatums, Notiz und Routing-Aktionen.
- **Administrations-, Sicherheits- & DSGVO-Ereignisse** (nur System-Administratoren) —
  Hinzufügen/Ändern/Entfernen von Agenten, Rollen und Teams, Einrichtung und Entfernung von
  Postfächern, Änderungen der KI-Einstellungen sowie DSGVO-Datenexporte und -löschungen.
  Geheime Werte (Passwörter, API-Schlüssel, OAuth-Token) und gelöschte personenbezogene Daten
  werden **niemals** aufgezeichnet — nur, dass die Aktion stattfand, durch wen und an welchem Ziel.

Zu jedem Ereignis sehen Sie, **wann** es geschah, den **Typ**, das **Ticket** (bei
Ticket-Aktionen), den **Akteur** und ein kurzes Detail. Abteilungs-Administratoren sehen die
Ticket-Aktionen ihrer Abteilungen; die globalen Administrations-, Sicherheits- und
DSGVO-Ereignisse sind für System-Administratoren sichtbar.

## Dinge finden

- **Suche** nach Ticket-ID, Akteur oder Text im Detail.
- **Filtern** nach Ereignistyp.
- **Blättern** durch den Verlauf.

Das Prüfprotokoll ist schreibgeschützt — es ist eine Aufzeichnung, kein Element, das Sie
bearbeiten. Es ist nützlich, um „wer hat dies wann geändert“ zu beantworten, für
Compliance-Prüfungen und um unerwartete Aktivitäten zu erkennen.
