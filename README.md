# RPG

Eine Web-App nach Art des RPG Maker: Im Editor am PC entstehen eigene Top-Down-Rollenspiele mit selbst gemalten Tilesets, Welten, Figuren und Geschichten. Gespielt wird auf Smartphone, Tablet oder PC.

- Alle Daten bleiben lokal auf dem Gerät und lassen sich als Datei exportieren und importieren.
- Schwerpunkt sind Erkundung, Interaktion und Geschichten, vorerst ohne Kämpfe.

**App öffnen: <https://hilderonny.github.io/rpg/>** (im Browser über „Installieren“ oder „Zum Startbildschirm“ auch als App, dann läuft sie offline)

![Startseite mit zwei Spielen vor einer Pixel-Landschaft](docs/images/start.png)

## Exportieren und importieren
- **Exportieren** auf der Karte eines Spiels speichert eine Datei `<Name>.rpg.json` mit dem ganzen Spiel und seinen Spielständen. Sie ist Sicherung und Weg auf ein anderes Gerät zugleich.
- **Spiel importieren** oben auf der Startseite liest sie wieder ein. Gibt es das Spiel schon, fragt die App: ersetzen oder als Kopie anlegen.
- Browser können lokale Daten löschen. Ist der Export überfällig, hebt die Karte das hervor.

## Stand
Grundgerüst: Spiele anlegen, umbenennen, duplizieren, löschen, exportieren und importieren. Als Nächstes kommt der Tileset-Editor. Näheres in der [Spezifikation](docs/spec.md), Reihenfolge und Fortschritt in [docs/status.md](docs/status.md).

Lokal starten: `npm start` (Node ab Version 22, keine Installation nötig).

Entwickelt mit [Claude Code](https://claude.com/claude-code). Lizenz: [0BSD](LICENSE).
