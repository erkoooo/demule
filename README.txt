demule v0.3.7 • Apple Silicon • macOS 13+
Lokaler Prototyp. Die Grafiken stammen aus den bereitgestellten eMule-Screenshots. Vor einer Veröffentlichung bitte Rechte klären.

Transfers → Links hinzufügen
Alles wird automatisch erkannt. Videoseiten laufen über yt-dlp, Filehoster über Deepbrid und bei Fehler über LinkSnappy, normale Dateien direkt. Unbekannte Seiten werden der Reihe nach probiert. Rechtsklick auf laufende direkte Downloads zum Pausieren oder Fortsetzen. Nach App-Ende werden Aufträge nicht wiederhergestellt.

Tools → Video-Werkzeuge einrichten / aktualisieren
Nach ausdrücklicher Bestätigung führt demule über das vorhandene Homebrew ein Update der Paketinformationen und Installation bzw. Aktualisierung von yt-dlp und Deno samt Abhängigkeiten aus. Keine automatische Hintergrundinstallation. Anschließend den Link erneut starten. Die Formatwahl bleibt yt-dlp überlassen.

Servers → Konten verwalten
Deepbrid-API-Key gilt bis zum Beenden der App. LinkSnappy im separaten Fenster anmelden. Die Sitzung kann im WebKit-Profil gespeichert bleiben. Zum Abmelden LinkSnappy öffnen und dort abmelden.

Shared Files zeigt den lokalen Ordner ~/Downloads/demule. Keine Freigabe. Kein P2P.
Messages zeigt Fehler und Systemmeldungen. Search durchsucht die aktuelle Sitzung. IRC dient zum Einfügen mehrerer Links. Statistics zeigt die Sitzung. Tools öffnet den Entpacker für lokale, vertrauenswürdige Archive. Unterstützung für ZIP, 7z und RAR hängt von macOS bsdtar ab. Keine Passwortabfrage.

Entwicklung
sh build.sh kompiliert die App mit dem bestehenden index.html. Für UI-Änderungen an nav.js, frames.css, classic.css oder original.html zuerst python3 assemble.py ausführen. sh verify.sh prüft Anfragen, JavaScript mit simulierten Bedienelementen und lokale Signatur. Keine Live-Kontotests. Provider und Anfragen in main.swift, Zuordnung in nav.js.

Options → Fensterstil
Windows XP (Luna) bleibt die Voreinstellung. Vista (Aero), Mac OS 9 (Platinum) und Mac OS X (Aqua) sind nachgebaute Fensterstile. Die Wahl gilt sofort für Titelleiste und Rahmen des Hauptfensters und wird lokal für weitere Starts gespeichert.

Click’n’Load
Läuft automatisch, solange demule offen ist. Im normalen Browser auf einer Seite auf Click’n’Load klicken, die Links erscheinen in „Links hinzufügen“. Gestartet wird nichts von selbst. JDownloader darf nicht gleichzeitig laufen, beide nutzen Port 9666. Der Empfänger ist nur von diesem Mac erreichbar.

DLC
Transfers → DLC öffnen oder die Datei ins Fenster ziehen. Der Inhalt wird unverschlüsselt an dcrypt.it gesendet und dort entschlüsselt.
