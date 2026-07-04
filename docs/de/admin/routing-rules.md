# KI-Anweisungen & Routing-Regeln

Erreichbar über **KI-Anweisungen geben** in der Seitenleiste. Der Bildschirm ist eine **Übersicht
Ihrer Routing-Regeln** — jede Regel ist eine Karte, die zeigt, worauf sie zutrifft und was sie
tut. Sie fügen Regeln in einfacher Sprache hinzu und bearbeiten sie anschließend direkt.

<div class="screenshot"><span><strong>Screenshot:</strong> die Regelübersicht mit einer Karte pro Regel.</span></div>

## Eine Regel in einfacher Sprache hinzufügen

Klicken Sie auf **Regel hinzufügen**, um einen kurzen Chat zu öffnen. Beschreiben Sie, was
geschehen soll, z. B. *„Wenn eine Nachricht Rechnungen oder Abrechnung betrifft, leite sie an das
Team Finanzen weiter und setze die Priorität auf Hoch.“* ReqSolve wandelt Ihre Anweisung in eine
Regel mit Bedingungen und Aktionen um (an ein Team routen, zuweisen, Priorität setzen, ein
Schlagwort hinzufügen); bestätigen Sie sie mit **Regel speichern**, und sie erscheint in der
Übersicht. Der Chat dient nur zum Erstellen einer Regel — er bewahrt keinen Verlauf auf.

Wenn die KI-Funktion **Routing** aktiviert ist (siehe [KI-Einstellungen](/de/admin/ai-settings)),
werden neue Tickets nach **Bedeutung** mit Ihren Regeln abgeglichen — so kann „mein Laptop geht
nicht mehr an“ auch ohne das genaue Stichwort einer Hardware-Regel entsprechen. Ohne KI greifen
die Regeln auf die Auslöser-Stichwörter/den Kanal zurück.

Mit dem Filter **Leitet weiter an** über der Liste sehen Sie für einen einzelnen Agenten oder ein
Team genau, welche Regeln Tickets an ihn bzw. es zuweisen oder weiterleiten.

## Eine Regel bearbeiten

Klicken Sie auf eine Regelkarte, um sie in einem Editor zu öffnen und direkt zu ändern — ohne sie
erneut im Chat beschreiben zu müssen. Bearbeiten können Sie:

- den **Namen** und den **Auslöser** (eine kurze „Wenn“-Beschreibung sowie optionale Stichwörter
  und Kanäle, auf die sie beschränkt ist);
- die **Aktionen**: **wem** sie zuweist (z. B. die Person ändern), an welches **Team** sie
  weiterleitet, welche **Priorität** sie setzt und welche **Tags** sie hinzufügt.

Eine Regel benötigt mindestens eine Aktion. Über den Schalter **Aktiviert** (auf der Karte oder im
Editor) schalten Sie eine Regel ein oder aus, ohne sie zu löschen; mit dem Papierkorb-Symbol
entfernen Sie eine.

Regeln laufen automatisch bei neuen Tickets, und das Ergebnis wird im Verlauf des Tickets
festgehalten. Sie können Regeln auch erneut auf ein bestehendes Ticket aus dessen Detailansicht
ausführen.

::: info
Wenn keine Regel eine Priorität setzt und die KI-Prioritätserkennung aktiviert ist, greift ReqSolve
darauf zurück, anhand des Ticketinhalts eine sinnvolle Priorität zu ermitteln.
:::
