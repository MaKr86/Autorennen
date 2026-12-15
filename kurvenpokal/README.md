# Kurvenpokal

Eigenständiges 3D-Würfelrennen für 2–6 Personen. Eine Person erstellt eine Lobby und teilt den Einladungslink. Der Link öffnet die Startseite mit der ausgewählten Lobby. Nach einem Neuladen erkennt der Browser den eigenen Sitz wieder.

Auf der Startseite beginnt **Solo gegen Computer spielen** sofort eine Partie gegen zwei Computerfahrer. Der Spielstand dieser Partie bleibt im offenen Tab. Solo und Online nutzen dieselben Würfel- und Streckenregeln. Ereignis Nr. 8 bei 5.050 m löst in beiden Modi eine zufällige Überraschung aus.

## Lokal starten

Node.js 24 oder neuer. Im Projektordner zuerst `curl -fsSL https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js -o three.min.js` ausführen und dann `node server.mjs` starten und `http://localhost:3000` öffnen. Die Lobby-Daten liegen in einer lokalen SQLite-Datei. Der gleiche Browser teilt seine Sitzung zwischen Tabs. Zum Testen eines zweiten Sitzes eignet sich ein anderes Browserprofil.

`node build.mjs` erzeugt den Cloudflare Worker. Die DB-Bindung heißt `DB`. Die Tabelle wird über `drizzle/0001_rooms.sql` eingerichtet.
