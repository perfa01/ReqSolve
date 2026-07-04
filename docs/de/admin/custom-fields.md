# Benutzerdefinierte Felder

Einstellungen → **Benutzerdefinierte Felder**. Erfassen Sie auf Tickets zusätzliche Informationen
über die integrierten Felder hinaus.

<div class="screenshot"><span><strong>Screenshot:</strong> die Verwaltung der benutzerdefinierten Felder.</span></div>

## Ein Feld definieren

Jedes benutzerdefinierte Feld hat:

- **Bezeichnung** — der Feldname, den Agenten/Besucher sehen (ReqSolve leitet daraus einen stabilen
  Schlüssel ab).
- **Typ** — Text, Langtext, Zahl, Auswahlliste oder Kontrollkästchen.
- **Optionen** — bei Auswahllisten-Feldern die Liste der Auswahlmöglichkeiten (kommagetrennt).
- **Pflichtfeld** — ob ein Wert angegeben werden muss.
- **Im Formular anzeigen** — das Feld auch im Formular „Neue Anfrage“ und im öffentlichen
  [Webformular](/de/admin/web-form) anzeigen.
- **Aktiv** — das Feld anzeigen oder ausblenden, ohne es zu löschen (vorhandene Werte bleiben
  erhalten).

## Wo sie erscheinen

Felder erscheinen in einem **Details**-Bereich auf dem Ticket (Agenten können Werte bearbeiten),
im Formular „Neue Anfrage“ und — falls „im Formular anzeigen“ — im öffentlichen Webformular.
Eingereichte Werte werden anhand der Definition validiert (z. B. werden nur gültige
Auswahllisten-Optionen gespeichert).

::: tip
Das Löschen eines Feldes blendet es überall aus; bereits auf Tickets gespeicherte Werte bleiben
erhalten, werden aber nicht mehr angezeigt. Deaktivieren Sie das Feld statt es zu löschen, falls
Sie es eventuell wieder benötigen.
:::
