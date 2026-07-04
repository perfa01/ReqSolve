# KI-Einstellungen

Einstellungen → **KI-Einstellungen**. Hier aktivieren Sie die KI von ReqSolve und stimmen sie ab.
Solange kein Anbieter gewählt und kein Schlüssel hinterlegt ist, sind alle KI-Funktionen
deaktiviert.

<div class="screenshot"><span><strong>Screenshot:</strong> die Seite der KI-Einstellungen mit der Anbieterauswahl, dem Schlüsselfeld und den Funktionsschaltern.</span></div>

## Ihren KI-Anbieter wählen

ReqSolve ist anbieterunabhängig: **Sie wählen einen Anbieter und geben einen API-Schlüssel ein, und
dieser Anbieter betreibt jede KI-Funktion** — Lösungsvorschläge, Notizbereinigung, Prioritäts- und
Antragserkennung, Routing in natürlicher Sprache sowie Verlaufs- und Dashboard-Zusammenfassungen.
Der Anbieterwechsel ist eine einzige Auswahl; sonst ändert sich in ReqSolve nichts.

Wählen Sie den Anbieter unter **KI-Anbieter**. Die Liste ist gruppiert, damit Sie nach
**Datenresidenz- oder geopolitischen Gesichtspunkten** wählen können — jeder Eintrag zeigt die
primäre Region des Anbieters.

| Anbieter | Region | Hinweise |
| --- | --- | --- |
| **Anthropic (Claude)** | USA | Standard. Native Claude-API. |
| **OpenAI (GPT)** | USA | |
| **Google Gemini** | USA | über den OpenAI-kompatiblen Endpunkt |
| **Mistral AI** | EU (Frankreich) | EU-basierte Option |
| **Azure OpenAI** | Konfigurierbar | Basis-URL Ihrer Bereitstellung eingeben |
| **Groq** | USA | |
| **xAI (Grok)** | USA | |
| **DeepSeek** | China | |
| **OpenRouter** | Aggregator | leitet an viele Modelle weiter |
| **Together AI** | USA | |
| **Ollama (selbst gehostet)** | Selbst gehostet | läuft auf Ihrem eigenen Server, kein API-Schlüssel |
| **Custom (OpenAI-kompatibel)** | Selbst definiert | jeder Endpunkt, der die OpenAI-API spricht |
| **Microsoft 365 Copilot** | Microsoft 365-Mandant | experimentell; siehe unten |

Jeder Anbieter außer Anthropic (nativ) und Microsoft 365 Copilot wird über das gemeinsame
**OpenAI-kompatible** Protokoll aufgerufen, sodass ein einziger, gut getesteter Pfad die ganze
Liste abdeckt.

<div class="ai-note"><strong>Embeddings bleiben lokal.</strong> Die obige Anbieterauswahl steuert nur die Textgenerierung. Die <strong>Embeddings</strong> der Wissensdatenbank verwenden unabhängig vom gewählten Anbieter stets das lokale <strong>BGE-M3</strong>-Modell in Ihrer Bereitstellung.</div>

## Den API-Schlüssel hinzufügen

Fügen Sie den API-Schlüssel des gewählten Anbieters in das Feld **API-Schlüssel** ein und speichern
Sie. Der Schlüssel wird serverseitig **im Ruhezustand verschlüsselt** gespeichert und **niemals
zurück** in der Oberfläche angezeigt oder an den Browser gesendet. Verwenden Sie **Testen**, um
einen minimalen Live-Aufruf durchzuführen und zu bestätigen, dass er funktioniert.

<div class="ai-note"><strong>Erfordert <code>ENCRYPTION_KEY</code>.</strong> Das Speichern des API-Schlüssels (und des Copilot-Client-Secrets) erfordert den serverseitigen Schlüssel <code>ENCRYPTION_KEY</code>. Solange er fehlt, weigert sich ReqSolve, das Geheimnis zu speichern, und zeigt einen klaren Fehler an, statt es im Klartext abzulegen. Erzeugen Sie einen mit <code>openssl rand -base64 32</code>.</div>

<div class="ai-note"><strong>Bewahren Sie Ihren Schlüssel sicher auf.</strong> Behandeln Sie ihn wie ein Passwort. Falls er jemals offengelegt wird, rotieren Sie ihn bei Ihrem Anbieter und fügen Sie den neuen hier ein.</div>

## Modell & Endpunkt

Unter **Modell & Endpunkt** können Sie:

- **Modell** — die von ReqSolve verwendete Modell-ID überschreiben; leer lassen, um den sinnvollen
  Standard des Anbieters zu verwenden (z. B. `claude-sonnet-5`, `gpt-4o`, `mistral-large-latest`).
  So übernehmen Sie ein neues Modell ohne Codeänderung.
- **Basis-URL** — für die Anbieter **Azure OpenAI**, **Ollama** und **Custom** müssen Sie den
  OpenAI-kompatiblen Endpunkt angeben (Ihre Azure-Bereitstellungs-URL, Ihren Ollama-Server oder Ihr
  eigenes Gateway). Andere Anbieter verwenden ihren dokumentierten Endpunkt automatisch.

Ein Anbieterwechsel setzt Modell und Basis-URL auf die Standardwerte dieses Anbieters zurück, sodass
Sie sauber starten und nur bei Bedarf überschreiben.

<div class="ai-note"><strong>Selbst gehostet (Ollama) benötigt keinen Schlüssel.</strong> Wenn Sie Ollama wählen, verschwindet die API-Schlüssel-Karte — richten Sie einfach die Basis-URL auf Ihren Server. Alles läuft lokal.</div>

## Microsoft 365 Copilot (experimentell)

<div class="ai-note"><strong>Experimentell.</strong> Die Option Microsoft 365 Copilot ist <strong>delegiert und benutzerbezogen</strong> und hängt von der Copilot-API von Microsoft ab, die sich noch weiterentwickelt und ändern kann. Sie betreibt <strong>nur Lösungsvorschläge</strong>; die übrigen KI-Funktionen laufen über den API-Schlüssel eines herkömmlichen Anbieters. Bevorzugen Sie einen der direkten Anbieter oben, sofern Sie nicht ausdrücklich möchten, dass Vorschläge innerhalb Ihres Microsoft 365-Mandanten ausgeführt werden.</div>

Copilot nutzt das vorhandene Microsoft 365 Copilot Ihrer Organisation, sodass Microsoft-zentrierte
Kunden Vorschläge mit KI ausführen können, für die sie bereits bezahlen.

### Microsoft 365 Copilot einrichten (Entra ID)

Copilot verwendet Microsoft Entra ID (Azure AD) mit **delegierten** Berechtigungen — keinen
eingefügten Schlüssel. ReqSolve ruft Copilot **im Namen des angemeldeten Agenten** unter dessen
Identität und Lizenz auf.

1. Registrieren Sie im **Entra Admin Center → App-Registrierungen** eine neue App.
2. Fügen Sie eine **Web-Umleitungs-URI** hinzu: `https://<your-reqsolve-host>/api/ai/copilot/callback`.
3. Fügen Sie die **delegierte Berechtigung für Microsoft 365 Copilot** hinzu und **erteilen Sie
   die Administratoreinwilligung** für Ihren Mandanten.
4. Erstellen Sie einen **Clientschlüssel** (Client Secret).
5. Wählen Sie in den KI-Einstellungen von ReqSolve **Microsoft 365 Copilot** aus, fügen Sie die
   **Verzeichnis-(Mandanten-)ID**, die **Anwendungs-(Client-)ID** und den **Clientschlüssel** ein
   und speichern Sie. Der Schlüssel wird verschlüsselt gespeichert und nie wieder angezeigt.
6. Klicken Sie auf **Microsoft-Konto verbinden**, um die Einwilligung zu erteilen und Ihr Konto
   zu verknüpfen, und anschließend auf **Verbindung testen**.

Jeder Agent, der Copilot-generierte Vorschläge erhalten soll, verbindet auf dieselbe Weise sein
**eigenes** Microsoft-Konto und muss eine **Microsoft 365 Copilot-Lizenz** besitzen. Agenten ohne
Verbindung (oder Lizenz) erhalten ersatzweise Vorschläge ohne KI.

<div class="ai-note"><strong>Copilot betreibt nur Vorschläge.</strong> Wenn Microsoft 365 Copilot der gewählte Anbieter ist, laufen die übrigen KI-Funktionen (Notizbereinigung, Prioritäts- und Antragserkennung, Routing, Zusammenfassungen) weiterhin über den <strong>Anthropic-API-Schlüssel</strong>, den Sie oben im Feld „API-Schlüssel“ eingegeben haben. Hinterlegen Sie dort einen Schlüssel, damit diese Funktionen verfügbar bleiben.</div>

<div class="ai-note"><strong>Wohin Ihre Daten gehen.</strong> Wenn Copilot ausgewählt ist, wird die Vorschlagsanfrage — der Ticket-Text und das von ReqSolve gesendete Wissen — in <strong>Ihrem Microsoft 365-Mandanten (Microsoft-Cloud)</strong> unter dem angemeldeten Benutzer verarbeitet, was sich von einer vollständig selbst gehosteten/On-Prem-Option unterscheidet. Wählen Sie den Anbieter, der zu Ihren Anforderungen an die Datenresidenz passt.</div>

::: warning Die Abteilungsisolation bleibt erhalten
ReqSolve setzt seine Abteilungsgrenze durch, **bevor** etwas die KI erreicht: Es wird mit beiden
Anbietern stets nur das abteilungsbezogene Wissen für das Team des Tickets gesendet. Bei Copilot
weist ReqSolve das Modell zusätzlich an, **ausschließlich** aus dem bereitgestellten Wissen zu
antworten und nicht aus anderen Microsoft 365-Inhalten — sodass ein Vorschlag keine Daten einer
anderen Abteilung oder des weiteren Mandanten heranziehen kann. Siehe
[Abteilungsisolation](/de/admin/department-isolation).
:::

## Funktionsschalter pro Funktion

Aktivieren oder deaktivieren Sie einzelne KI-Funktionen:

- **Vorschläge** — Lösungsvorschläge zu Tickets, aus der Wissensdatenbank gespeist.
- **Notizbereinigung** — die Aktion „Grammatik & Ton verbessern“ bei Antworten/Notizen.
- **Prioritätserkennung** — die Aktion „Priorität erkennen“.
- **Routing** — die Verwendung Ihrer [Regeln in einfacher Sprache](/de/admin/routing-rules), um
  neue Tickets nach Bedeutung weiterzuleiten.
- **Antrag-Erkennung** — Ticket vs. Antrag bei neuen Tickets erkennen und die strukturierten
  Felder eines Antrags vorausfüllen.
- **Verlaufszusammenfassung** — die Zusammenfassung eines langen Ticketverlaufs mit einem Klick.
  Dieser Schalter steuert außerdem die **KI-Übersicht** auf dem Dashboard; wird er deaktiviert,
  entfällt beides.

## Die Karte „KI-Vorschläge“ (Abstimmung & Wissensdatenbank-Optionen)

Die folgenden Abstimmungsoptionen befinden sich auf einer **eigenen Einstellungskarte**:
Einstellungen → **KI-Vorschläge** (neben den KI-Einstellungen in der KI-Gruppe des
Einstellungs-Hubs) — nicht auf der Seite der KI-Einstellungen selbst.

### Vorschläge abstimmen

- **Ähnlichkeitsschwelle** — Vorschläge unterhalb dieser Konfidenz werden ausgeblendet. Erhöhen
  Sie sie für weniger, dafür hochwertigere Treffer; senken Sie sie, um mehr zu sehen.
- **Treffer-% anzeigen** — ob Agenten die Konfidenzzahl bei jedem Vorschlag sehen.

### Modell- & Wissensdatenbank-Optionen

- **Modell-Überschreibung** — optional ein bestimmtes Modell für die schwereren KI-Aufgaben
  festlegen; leer lassen, um das Standardmodell zu verwenden.
- **Embeddings verwenden (semantische Suche)** — wenn aktiviert, nutzen der Wissensabruf und die
  Suche „Ähnliche finden“ den Embedding-Dienst. Wenn deaktiviert, greift der Abruf auf die
  Stichwort-/Textsuche zurück.
- **Genehmigung für neues Wissen erforderlich** — neue Wissenseinträge bleiben *ausstehend* und
  werden von der KI erst verwendet, wenn ein autorisierter Agent sie genehmigt.
- **Wissensablauf (Tage)** — Einträge, die nicht innerhalb dieser Anzahl von Tagen aktualisiert
  wurden, vom KI-Abruf ausschließen (0 = nie ablaufen).

::: info
ReqSolve verwendet Ihren **gewählten Anbieter** für die Textgenerierung und ein lokales
**BGE-M3**-Embedding-Modell für die Ähnlichkeit. Der Embedding-Dienst ist Teil Ihrer Bereitstellung;
semantische Funktionen fallen anmutig auf die Stichwortsuche zurück, wenn er nicht erreichbar ist.
:::

## Wissenslücken

Administration → **Wissenslücken** listet Tickets auf, bei denen der KI-Vorschlag aus der
Wissensdatenbank nicht half — Agenten markierten ihn als *nicht hilfreich* oder *nicht zutreffend*.
Das sind Ihre besten Kandidaten für neue Artikel. Die Liste ist abteilungsbezogen (Sie sehen die
Lücken Ihrer Teams), und jede Zeile verlinkt auf das Ticket. Nutzen Sie sie, um zu entscheiden, was
Sie der Wissensdatenbank hinzufügen.
