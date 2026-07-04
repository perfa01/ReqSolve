# Benutzer (Anfragende)

Einstellungen → **Benutzer**. Dies sind die Personen, die Tickets **einreichen** — Ihre Kunden und
Kolleginnen und Kollegen — im Unterschied zu [Agenten](/de/admin/agents), die sich anmelden, um sie zu bearbeiten.

<div class="screenshot"><span><strong>Screenshot:</strong> das Verzeichnis der Benutzer / Anfragenden.</span></div>

## Automatische Erfassung aus E-Mails

In der Regel fügen Sie Anfragende nicht von Hand hinzu. Wenn eine E-Mail oder eine Einreichung über
das Webformular eintrifft, **erfasst ReqSolve den Absender automatisch** (anhand der E-Mail-Adresse) in
diesem Verzeichnis, sodass es mit der Zeit wächst. Wenn ein Agent ein neues Ticket eröffnet, schlägt
ReqSolve passende Personen während der Eingabe vor.

## Manuell anlegen, bearbeiten, löschen

- **Legen** Sie einen Anfragenden von Hand an, mit Name, E-Mail-Adresse sowie optional Organisation und Notizen.
- **Bearbeiten** Sie dessen Angaben.
- **Löschen** Sie einen Anfragenden — eine Aktion **nur für System-Administratoren**. Vor dem
  Löschen wird dieselbe dauerhafte Löschung wie mit dem DSGVO-Werkzeug **Löschen** durchgeführt —
  die Ticket-Betreffzeilen der Person werden geschwärzt, ihre Nachrichteninhalte entfernt und ihre
  angehängten Dateien gelöscht — und anschließend wird der Verzeichniseintrag entfernt.

::: warning
Das Löschen eines Anfragenden ist **keine** bloße Verzeichnisbereinigung: Es löscht die
personenbezogenen Daten der Person über alle ihre Tickets hinweg dauerhaft, bevor der Eintrag
entfernt wird, und kann nicht rückgängig gemacht werden. Siehe
[Daten & Datenschutz](/de/admin/gdpr) für Einzelheiten dazu, was die Löschung umfasst.
:::
