# Wissensdatenbank

Die Wissensdatenbank ist ReqSolves **Lösungsgedächtnis**. Sie speist die KI-Vorschläge, die Sie an
Tickets sehen, und ist zugleich ein Nachschlagewerk, das Ihr ganzes Team durchsuchen kann.
Antworten stammen ausschließlich von hier — ReqSolve erfindet sie nie.

Öffnen Sie sie über **Wissen** in der Seitenleiste.

<div class="screenshot"><span><strong>Screenshot:</strong> die Wissensdatenbank mit Kategorie-Chips und dem Suchfeld.</span></div>

::: info Abteilungsbezogen
Sie sehen, durchsuchen und speichern Wissen ausschließlich für die **Abteilungen, denen Sie
angehören** — Suche, KI-Abruf und Dublettenprüfung greifen nie auf die Artikel eines anderen
Teams zu. Ein neuer Artikel, den Sie speichern, gehört zur Abteilung seines Quell-Tickets (oder
zu Ihrer eigenen). Siehe [Abteilungsisolation](/de/admin/department-isolation).
:::

## Einen Artikel lesen

Klicken Sie auf einen Artikel, um ihn in einer **Leseansicht** zu öffnen — der vollständige Text
ist zum Lesen formatiert, mit Diagramm und Bildern direkt darin, sodass Sie auf einen Blick
nachschlagen können. Über die Schaltfläche **Bearbeiten** dort ändern Sie ihn. (Das Stift-Symbol
auf einer Karte führt direkt zur Bearbeitung.)

## Flussdiagramme

Wenn Sie einen Artikel speichern, dessen Inhalt eine **mehrschrittige Anleitung oder ein
Entscheidungsfluss** ist, fügt ReqSolve automatisch ein **Flussdiagramm** hinzu, das ihn
veranschaulicht — Sie müssen nichts anfordern. Die KI entscheidet, ob ein Diagramm wirklich hilft:
Fließtext, Definitionen und FAQs erhalten keines. Das Diagramm wird überall mit dem Artikel direkt
angezeigt (in der Leseansicht und im am Ticket vorgeschlagenen Artikel) und bleibt synchron — wenn
Sie den Inhalt bearbeiten, wird es beim Speichern neu gezeichnet.

::: tip Hinweis
Diagramme werden vom konfigurierten KI-Anbieter aus dem Text des Artikels gezeichnet, sie setzen
also konfigurierte **KI-Einstellungen** voraus und geben immer nur wieder, was im Artikel steht —
nie Schritte, die er nicht beschreibt. Ohne konfigurierte KI wird der Artikel einfach ohne
Diagramm gespeichert.
:::

## Suchen

Verwenden Sie das Suchfeld, um Artikel zu finden. Die Suche berücksichtigt **Titel und den
vollständigen Text** jedes Artikels und nutzt KI-Ähnlichkeit, sodass sie auch **nahe, nicht
exakte Treffer** findet (verwandte Formulierungen, Synonyme) — nicht nur exakte Stichwörter.
Filtern Sie über die Kategorie-Chips oberhalb der Liste.

::: info
Die Suche nach „verwandt, nicht nur exakt“ nutzt den Embeddings-Dienst. Ist dieser nicht aktiv,
funktioniert die Suche weiterhin über Stichwort- und Textabgleich.
:::

## ReqSolve eine Lösung aus einem Ticket beibringen

Wenn Sie etwas gelöst haben, das sich wiederverwenden lässt, speichern Sie es als Wissen:

1. Verfassen oder bereinigen Sie die Antwort (die KI-Aktion **Verbessern** hilft dabei — sie behält die Sprache Ihres Artikels bei und übersetzt ihn nie).
2. Verwenden Sie **Als Lösung speichern**, um daraus einen Wissenseintrag zu machen.
3. ReqSolve prüft auf nahezu identische Dubletten, damit Sie denselben Artikel nicht zweimal anlegen.

Neue Einträge werden automatisch eingebettet und tauchen daher sofort als Vorschläge an passenden
Tickets auf.
