# E-Mail-Konfiguration

Einstellungen → **E-Mail**. Verbinden Sie ein oder mehrere Postfächer, damit eingehende
Nachrichten zu Tickets werden und Antworten von Ihrer echten Adresse aus hinausgehen.

<div class="screenshot"><span><strong>Screenshot:</strong> die Liste der E-Mail-Konten mit einer Schaltfläche „Postfach hinzufügen“.</span></div>

## Verbindungstypen

ReqSolve unterstützt drei Möglichkeiten der Verbindung, pro Postfach wählbar:

- **IMAP / SMTP** — funktioniert mit jedem Anbieter. Sie geben die Serverdetails und
  Anmeldedaten ein.
- **Gmail (OAuth)** — Gmail über ein autorisiertes OAuth-Token statt eines Passworts (derselbe
  IMAP/SMTP-Transport, Googles Server).
- **Gmail (API)** — Gmail über die HTTPS-API von Google (kein IMAP), nützlich, wo IMAP
  eingeschränkt ist.

::: info Gmail erfordert serverseitige Google-Anmeldedaten
Beide Gmail-Optionen stehen erst zur Verfügung, wenn auf dem Server Google-OAuth-Anmeldedaten
konfiguriert sind (`GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`). Bis dahin zeigt der
Gmail-Hinzufügen-Dialog einen Hinweis „nicht konfiguriert“ mit der zu registrierenden
**Umleitungs-URI** (Redirect URI) für Google Cloud an und schlägt stattdessen vor, Gmail über
IMAP/SMTP mit einem App-Passwort zu verbinden.
:::

## Felder

Beim Hinzufügen oder Bearbeiten eines Postfachs legen Sie Folgendes fest:

- **Bezeichnung** — ein menschenlesbarer Name für das Postfach (z. B. „Support-Eingang“).
- **Adresse** — die E-Mail-Adresse des Postfachs, an die Anfragende schreiben und von der
  Antworten kommen.
- **IMAP-Host / -Port / -TLS** und **SMTP-Host / -Port / -TLS** — die eingehenden und ausgehenden
  Server (für die Gmail-Typen sind die Gmail-Standardwerte vorausgefüllt).
- **Login & Passwort** — der Benutzername und das Passwort. Verwenden Sie bei Gmail/Microsoft mit
  Zwei-Faktor-Authentifizierung ein **App-Passwort**, nicht Ihr normales Passwort.
- **Eingang an ein Team routen** — welchem Team neue Tickets aus diesem Postfach zugewiesen
  werden.
- **Standardpriorität** — die Priorität, mit der neue Tickets aus diesem Postfach beginnen.
- **Aktiviert** — dieses Postfach vollständig ein- oder ausschalten (ein deaktiviertes Postfach
  ruft weder Nachrichten ab noch sendet es).
- **Neue Nachrichten abrufen** — ein separates Kontrollkästchen pro Postfach, das nur steuert, ob
  dieses Postfach in den Mail-Abruf einbezogen wird; ein Postfach kann für das Senden aktiviert
  bleiben, während der Abruf ausgeschaltet ist.

<div class="ai-note"><strong>Anmeldedaten werden im Ruhezustand verschlüsselt.</strong> Postfach-Passwörter und OAuth-Token werden verschlüsselt gespeichert und nie an den Browser zurückgegeben. Dafür muss der serverseitige Schlüssel <code>ENCRYPTION_KEY</code> gesetzt sein: Solange er fehlt, weigert sich ReqSolve, ein Postfach (oder dessen Passwort) zu speichern, und zeigt einen klaren Fehler an, statt das Geheimnis im Klartext abzulegen. Erzeugen Sie einen mit <code>openssl rand -base64 32</code> und halten Sie ihn stabil — siehe Ihre <code>.env</code>.</div>

## Testen & synchronisieren

- **Verbindung testen** — überprüft, ob sich mit den Einstellungen tatsächlich anmelden lässt
  (und meldet den tatsächlichen Fehler, falls nicht, damit Sie Host/Port/Anmeldedaten korrigieren
  können).
- **Jetzt synchronisieren** — ruft neue Nachrichten sofort ab, statt auf den nächsten Abruf zu
  warten.

## Wie es sich verhält

Sobald verbunden und aktiviert, wandelt ReqSolve neue Nachrichten in Tickets um, die an das
gewählte Team geroutet werden, und sendet Agentenantworten als Teil der ursprünglichen
Konversation (Threading). Unzustellbarkeitsmeldungen (Bounces) und automatische Antworten werden
herausgefiltert. Siehe [E-Mail-Grundlagen](/de/using/email-basics) für die Sicht des Agenten.

Das **automatische Abrufen** erfordert das serverseitige Abrufintervall `EMAIL_POLL_SECONDS`
(mindestens 15 Sekunden); oben auf der E-Mail-Einstellungsseite wird angezeigt, ob der
automatische Abruf aktiv ist und mit welchem Intervall. Ohne dieses Intervall werden Nachrichten
nur abgerufen, wenn Sie auf **Jetzt synchronisieren** klicken.

Eine Antwort geht stets über das **eigene** Postfach des Tickets hinaus: über sein ursprüngliches
Quellpostfach, sofern dieses noch aktiviert ist, andernfalls über ein Postfach des Team des
Tickets (oder ein globales, teamloses Postfach). Sie greift niemals auf das Postfach eines anderen
Teams zurück — hat ein Team also kein eigenes Postfach und existiert kein globales, meldet die
E-Mail-Antwort einen klaren Fehler, statt nach außen zu gehen.
