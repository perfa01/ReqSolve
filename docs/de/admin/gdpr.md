# Daten & Datenschutz (DSGVO)

Einstellungen → **Daten & Datenschutz**. Werkzeuge für die Datenaufbewahrung und für die
Bearbeitung einzelner Betroffenenanfragen (Export und Löschung).

<div class="screenshot"><span><strong>Screenshot:</strong> die Einstellungen für Daten & Datenschutz.</span></div>

## Aufbewahrung

Legen Sie eine **Aufbewahrungsfrist (Tage)** fest, um geschlossene Tickets, die älter als dieses
Alter sind, automatisch zu löschen (ihre Verlaufsereignisse **und die angehängten Dateien im
Speicher** werden ebenfalls entfernt). Setzen Sie **0**, um alles unbegrenzt zu behalten. Die
Aufbewahrung läuft im periodischen Hintergrunddurchlauf.

## Auskunft & Löschung von Betroffenen

Suchen Sie einen Anfragenden nach Name oder E-Mail und dann:

- **Export** — laden Sie alles herunter, was ReqSolve über diese Person vorhält (ihren
  Verzeichniseintrag, Tickets, alle Verlaufsereignisse und Anhang-Metadaten), als JSON-Datei, für
  eine Auskunftsanfrage. Nach einer Löschung gibt der Export den bereinigten Stand wieder.
- **Löschen** — den Anfragenden anonymisieren. In einem Schritt bereinigt ReqSolve seine
  personenbezogenen Daten überall, wo sie liegen: den Verzeichniseintrag, den auf den Tickets
  denormalisierten Namen/die E-Mail, den **Ticket-Betreff**, die **Nachrichtentexte** der von ihm
  gesendeten E-Mails (sowie verbleibende Nennungen seiner E-Mail-Adresse), das **Such-Embedding**
  (sodass der Inhalt nicht mehr semantisch durchsuchbar ist) und die **von ihm hochgeladenen
  Dateien** (aus dem Speicher gelöscht). Dies folgt seinen Nachrichten und Dateien auch auf Tickets,
  in die sie **zusammengeführt** wurden. Die Tickets selbst bleiben — anonymisiert — für Historie
  und Statistik erhalten. Dies ist dauerhaft.

<div class="ai-note"><strong>Die Löschung kann nicht rückgängig gemacht werden.</strong> ReqSolve bittet Sie um Bestätigung und meldet, wie viele Tickets bereinigt wurden.</div>

::: warning Nur System-Administrator
Export und Löschung umfassen die Datensätze einer Person über **alle** Abteilungen hinweg und sind
daher auf einen **System-Administrator** beschränkt — ein Abteilungs-Administrator kann darüber
keine Daten außerhalb seiner Abteilungen erreichen. Das Löschen eines Anfragenden aus dem
Verzeichnis ist aus demselben Grund System-Administratoren vorbehalten und **löscht nun zuerst
seine personenbezogenen Daten** (dieselbe Bereinigung wie **Löschen**), bevor der
Verzeichniseintrag entfernt wird. Siehe [Abteilungsisolation](/de/admin/department-isolation).
:::
