# Verwaltung der Wissensdatenbank

Die Wissensdatenbank wird über **Wissen** in der Seitenleiste verwaltet. Jede Person mit der Berechtigung
„Wissen erstellen & bearbeiten“ kann sie pflegen; „Wissen freigeben / korrigieren“ regelt Freigaben und
Korrekturen.

<div class="screenshot"><span><strong>Screenshot:</strong> die Wissensdatenbank in der Verwaltungsansicht.</span></div>

## Einträge & Kategorien

- **Erstellen / bearbeiten / löschen** Sie Einträge mit Titel, **Kategorie** und Text.
- Kategorien sind frei wählbare Bezeichnungen; die Chips über der Liste filtern nach Kategorie.
- Einträge können als **veraltet** markiert werden, um sie aus den Vorschlägen zu nehmen, ohne sie zu löschen.

## Versionen

Jede Bearbeitung erzeugt eine neue **Version**. Öffnen Sie einen Eintrag, um seinen Versionsverlauf zu sehen,
sodass Sie nachvollziehen können, wie sich eine Antwort entwickelt hat.

## KI-Verbesserung

Verwenden Sie **Mit KI verbessern** während der Bearbeitung, um Titel, Kategorie und Formulierung eines Eintrags
zu bereinigen. Sie prüfen das Ergebnis vor dem Speichern (die KI überschreibt nie unbemerkt).

## Freigabe-Workflow (optional)

Ist **„Freigabe für neues Wissen erforderlich“** in den [KI-Einstellungen](/de/admin/ai-settings) aktiviert,
werden neue Einträge **ausstehend** angelegt und nicht von KI-Vorschlägen genutzt, bis sie freigegeben sind.
Ausstehende Einträge zeigen ein Abzeichen und eine **Freigeben**-Aktion (erfordert die Freigabeberechtigung).

## Flussdiagramme

Ist der Inhalt eines Artikels eine mehrschrittige Anleitung, fügt ReqSolve beim Speichern automatisch
ein KI-gezeichnetes **Flussdiagramm** hinzu, beschrieben unter
[Wissensdatenbank → Flussdiagramme](/de/using/knowledge-base). Diagramme werden stets mit
**Claude** aus dem Text des Artikels generiert und erfordern den **Anthropic-API-Schlüssel**
(Administration · KI-Einstellungen) — unabhängig davon, welcher Anbieter für Lösungsvorschläge
ausgewählt ist. Ohne Anthropic-Schlüssel (z. B. in einer reinen Copilot-Einrichtung) wird der
Artikel ohne Diagramm gespeichert.

::: info
Die Suche über die Wissensdatenbank berücksichtigt Titel **und** Texte und nutzt KI-Ähnlichkeit für verwandte
(nicht exakte) Treffer, sofern der Embeddings-Dienst verfügbar ist. Diese semantische Suche nutzt
das lokale Embeddings-Modell.
:::

## Nutzungsstatistik

Administration → **Wissensnutzung** zeigt, welche Artikel tatsächlich die Hauptlast tragen. Für
jeden Artikel, der als Vorschlag angezeigt und bewertet wurde, listet sie auf, wie oft er
**hilfreich** war und wie oft er **nicht half** (nicht hilfreich / nicht zutreffend), samt
Gesamtwerten — bewertete Artikel, Bewertungen insgesamt und die gesamte **Hilfreich-Quote**. Die
Liste wird ausschließlich aus dem Feedback der Agenten zu Vorschlägen erstellt (keine zusätzliche
Erfassung), ist **abteilungsbezogen** auf Ihre Teams und ergänzt die
[Wissenslücken](/de/admin/ai-settings#wissenslucken): Lücken zeigen, wo die Wissensdatenbank nichts
fand, die Nutzung zeigt, welche bestehenden Artikel funktionieren und welche danebenliegen und
überarbeitet werden sollten.
