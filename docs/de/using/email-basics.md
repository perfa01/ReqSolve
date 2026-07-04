# E-Mail-Grundlagen (für Agenten)

Die meisten Teams betreiben ReqSolve auf Basis eines gemeinsamen Postfachs. Hier erfahren Sie, was das im Alltag bedeutet. (Die Einrichtung des Postfachs ist eine Administratoraufgabe — siehe [E-Mail-Konfiguration](/de/admin/email-config).)

## Wie aus einer eingehenden E-Mail ein Ticket wird

Wenn jemand eine E-Mail an Ihre verbundene Support-Adresse schreibt:

- ReqSolve erstellt aus dieser E-Mail ein **neues Ticket** — der Betreff wird zum Ticket-Betreff, der Nachrichtentext zur ersten Nachricht, und etwaige Anhänge werden am Ticket gespeichert.
- Der Absender wird zum **Anfragenden** (automatisch in Ihr Benutzerverzeichnis übernommen).
- Das Ticket wird an das für dieses Postfach konfigurierte Team weitergeleitet, mit dessen Standardpriorität.

Automatische Unzustellbarkeitsmeldungen und automatische Antworten (Abwesenheitsnotizen, mailer-daemon usw.) werden erkannt und **nicht** in Tickets umgewandelt, damit Ihr Posteingang sauber bleibt.

## Wie Antworten zugeordnet werden

Wenn Sie aus einem Ticket eine **Antwort** senden, schickt ReqSolve sie per E-Mail aus dem verbundenen Postfach an den Anfragenden. Wenn dieser antwortet, ordnet ReqSolve seine Antwort wieder **demselben Ticket** zu und fügt sie der Konversation hinzu — es wird kein Duplikat geöffnet.

Damit Antworten lesbar bleiben, **entfernt ReqSolve den zitierten Verlauf** aus eingehenden Nachrichten und zeigt nur das an, was die Person neu geschrieben hat. (Ein Administrator kann dies deaktivieren.)

<div class="screenshot"><span><strong>Screenshot:</strong> eine E-Mail-Antwort, die der Konversation eines bestehenden Tickets zugeordnet wurde.</span></div>

## Eingangsbestätigungen

Ihr Arbeitsbereich kann eine automatische **„Wir haben Ihre Anfrage erhalten"-E-Mail** senden, wenn ein Ticket geöffnet wird, sowie einen Hinweis, wenn es gelöst wurde. Diese werden von Administratoren über [E-Mail-Vorlagen](/de/admin/email-templates) gesteuert und sind deaktiviert, bis sie aktiviert werden.
