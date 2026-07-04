# Öffentliches Webformular

Einstellungen → **Öffentliches Webformular**. Eine Seite ohne Anmeldung, auf der jeder eine
Anfrage einreichen kann, die zu einem Ticket auf dem Kanal „Webformular“ wird.

<div class="screenshot"><span><strong>Screenshot:</strong> die Einstellungen des öffentlichen Webformulars und das aktive Formular.</span></div>

## Aktivieren & Teilen

Schalten Sie **Öffentliches Formular aktivieren** ein. ReqSolve zeigt dann den **öffentlichen Link**
an (er liegt unter `/form`). Teilen Sie diesen Link, betten Sie ihn ein oder verlinken Sie ihn von
Ihrer Website. Solange das Formular deaktiviert ist, gibt die Seite „nicht verfügbar“ zurück.

## Formular konfigurieren

- **Titel** und **Einleitungstext**, die oben im Formular angezeigt werden.
- **Bestätigungsnachricht**, die nach einer erfolgreichen Einreichung angezeigt wird.
- **Auswahl des Hilfethemas anzeigen** — Einreichenden erlauben, ein [Hilfethema](/de/admin/help-topics)
  auszuwählen, das das Ticket weiterleitet und seine Priorität festlegt.
- Aktive [benutzerdefinierte Felder](/de/admin/custom-fields), die als „im Formular anzeigen“
  markiert sind, erscheinen ebenfalls und werden auf dem Ticket erfasst.

## Was Einreichende angeben

Name, E-Mail, Betreff und Nachricht (sowie etwaige angezeigte Hilfethemen / benutzerdefinierte
Felder). Beim Absenden erstellt ReqSolve ein Webformular-Ticket, führt die
[Weiterleitungsregeln](/de/admin/routing-rules) aus und sendet (falls aktiviert) den Autoresponder.

<div class="ai-note"><strong>Integrierter Missbrauchsschutz.</strong> Das Formular ist pro Besucher ratenbegrenzt und enthält einen verborgenen Honeypot, um Spam-Bots stillschweigend abzuweisen. Es gibt die interne Ticket-ID niemals an die Öffentlichkeit zurück.</div>
