# RPG

Eine Web-App nach Art des RPG Maker: Im Editor am PC entstehen eigene Top-Down-Rollenspiele mit selbst gemalten Tilesets, Welten, Figuren und Geschichten. Gespielt wird auf Smartphone, Tablet oder PC.

- Alle Daten bleiben lokal auf dem Gerät und lassen sich als Datei exportieren und importieren.
- Schwerpunkt sind Erkundung, Interaktion und Geschichten, vorerst ohne Kämpfe.

**App öffnen: <https://hilderonny.github.io/rpg/>** (im Browser über „Installieren“ oder „Zum Startbildschirm“ auch als App, dann läuft sie offline)

![Startseite mit zwei Spielen vor einer Pixel-Landschaft](docs/images/start.png)

## Welten bauen
**Bearbeiten** öffnet am PC den Editor. Oben wechselt man zwischen **Welten** und **Tilesets**.

![Welt-Editor mit einem Dorf, Bäumen und einem Teich](docs/images/world.png)

- Unten ein Tile wählen und mit dem Stift malen. **Leer** macht Felder wieder frei.
- **Animation** lässt ein Tile mit seinen Nachfolgern wechseln, zum Beispiel Wasser.
- Eine Welt hat beliebig viele Ebenen. Was in der Liste oben steht, verdeckt das andere; ziehen sortiert. Auf der Ebene mit den Fußspuren laufen später die Figuren.
- Strg und Mausrad ändern die Größe der Ansicht. Verschoben wird mit dem Mausrad, der mittleren Maustaste oder mit Leertaste und Ziehen.

**Speichern** (Strg+S) leuchtet, sobald es Änderungen gibt. Von selbst wird nichts gespeichert; vor dem Verlassen fragt die App.

## Tilesets malen

![Tileset-Editor mit einem Lagerfeuer in vier Animationsschritten](docs/images/editor.png)

- Stift, Füllen, Linie, Rechteck, Pipette und Auswahl; die Taste steht im Hinweis zum Werkzeug. Radiert wird mit einer durchsichtigen Farbe.
- Jedes Spiel hat 64 Farben. **Ändern** färbt alle Tiles um, die eine Farbe benutzen.
- **Animation** zeigt das gewählte Tile im Wechsel mit seinen Nachfolgern. Tiles lassen sich durch Ziehen sortieren.

## Exportieren und importieren
- **Exportieren** auf der Karte eines Spiels speichert eine Datei `<Name>.rpg.json` mit dem ganzen Spiel und seinen Spielständen. Sie ist Sicherung und Weg auf ein anderes Gerät zugleich.
- **Spiel importieren** oben auf der Startseite liest sie wieder ein. Gibt es das Spiel schon, fragt die App: ersetzen oder als Kopie anlegen.
- Browser können lokale Daten löschen. Ist der Export überfällig, hebt die Karte das hervor.

## Stand
Spiele verwalten, exportieren und importieren sowie Tilesets und Welten malen. Als Nächstes kommen Begehbarkeit und Testlauf. Näheres in der [Spezifikation](docs/spec.md), Reihenfolge und Fortschritt in [docs/status.md](docs/status.md).

Lokal starten: `npm start` (Node ab Version 22, keine Installation nötig).

Entwickelt mit [Claude Code](https://claude.com/claude-code). Lizenz: [0BSD](LICENSE).
