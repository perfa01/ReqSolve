# Einstellungen & Administration

Alles in diesem Abschnitt wird **innerhalb von ReqSolve** durch eine Administratorin oder einen
Administrator konfiguriert. Öffnen Sie den Bereich **Einstellungen** über die Seitenleiste. Die
Einstellungen sind in einem Hub gruppiert; jede Karte öffnet ihre eigene Seite mit einem Link
„← Einstellungen“ zurück.

<div class="screenshot"><span><strong>Screenshot:</strong> der Einstellungs-Hub mit gruppierten Konfigurationskarten.</span></div>

Diese Dokumentation behandelt ausschließlich die In-App-Einstellungen — es gibt keine Inhalte zu
Server, Umgebungsvariablen oder Installation, da die Konfiguration über die Oberfläche erfolgt.

## Was Sie konfigurieren können

**System**
- [Allgemeines, Logo & Sprache](/de/admin/general) · [Anhänge](/de/admin/general#richtlinie-fur-anhange) · [Sicherheit](/de/admin/general#sicherheit)
- [Tickets & SLA-Ziele](/de/admin/ticket-automation), [SLA & Geschäftszeiten](/de/admin/sla-business-hours)
- [Status & Prioritäten](/de/admin/statuses-priorities) · [Kanäle](/de/admin/statuses-priorities#kanale) · [E-Mail-Vorlagen](/de/admin/email-templates)
- [Ticket-Automatisierung](/de/admin/ticket-automation) · [SLA-Eskalation](/de/admin/escalation)

**Personen**
- [Teams](/de/admin/teams) · [Agenten](/de/admin/agents) · [Rollen & Berechtigungen](/de/admin/roles-permissions)
- [Benutzer / Anfragende](/de/admin/users)

**Kanäle & Eingang**
- [E-Mail-Konfiguration](/de/admin/email-config) · [Öffentliches Webformular](/de/admin/web-form)
- [Hilfethemen](/de/admin/help-topics) · [Benutzerdefinierte Felder](/de/admin/custom-fields)

**Produktivität & KI**
- [Textbausteine](/de/admin/canned-responses) · [Wissensdatenbank-Administration](/de/admin/knowledge-admin)
- [KI-Einstellungen](/de/admin/ai-settings) · [KI-Vorschläge](/de/admin/ai-settings#vorschlage-abstimmen)
- [Wissenslücken](/de/admin/ai-settings#wissenslucken) · [Wissensnutzung](/de/admin/knowledge-admin#nutzungsstatistik)
- [KI-Anweisungen & Routing](/de/admin/routing-rules)

**Governance**
- [Benachrichtigungen](/de/admin/notifications) · [Prüfprotokoll](/de/admin/audit-log)
- [Daten & Datenschutz (DSGVO)](/de/admin/gdpr)

## Wer die Einstellungen sehen kann

Der Zugriff auf die Einstellungen wird über die **Berechtigung „Einstellungen aufrufen“**
gesteuert. Standardmäßig besitzt die Rolle **Admin** sie, die Rolle **Agent** nicht. Mit
[Rollen & Berechtigungen](/de/admin/roles-permissions) können Sie einen feiner abgestuften
Zugriff definieren. Alle Änderungen an den Einstellungen werden serverseitig durchgesetzt und
nicht nur in der Oberfläche verborgen.
