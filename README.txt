deMule • Apple- und Intel-Chips • macOS 12+
Oberfläche im eMule-Stil. Die Arbeit macht JDownloader, der unsichtbar im Hintergrund läuft.

Browser.swift  kleiner Browser mit Werbeblocker, YouTube.swift  YouTube-Downloads, Anmeldung und Musik-Tags
main.swift   Fenster, Dateien, Motor starten und beenden
ui/app.js    gesamte Bedienlogik, spricht über 127.0.0.1:31289 mit JDownloader
ui/style.css, ui/page.html, ui/images   Aussehen
build.sh     baut deMule.app mit eigenem kleinen Java
test/        Selbsttest auf dem Bau-Mac

JDownloader wird beim ersten Start von installer.jdownloader.org geladen und liegt in
~/Library/Application Support/demule/motor. Es hält sich selbst aktuell.
Downloads liegen in ~/Downloads/deMule (änderbar unter Options).
Die Grafiken stammen aus eMule-Screenshots. Vor einer Veröffentlichung Rechte klären.
