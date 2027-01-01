# RPG

Eine Web-App nach Art des RPG Maker: Im Editor am PC entstehen eigene Top-Down-Rollenspiele mit selbst gemalten Tilesets, Welten, Figuren und Geschichten. Gespielt wird auf Smartphone, Tablet oder PC.

- Alle Daten bleiben lokal auf dem Gerät und lassen sich als Datei exportieren und importieren.
- Schwerpunkt sind Erkundung, Interaktion und Geschichten, vorerst ohne Kämpfe.

**App öffnen: <https://hilderonny.github.io/rpg/>** (im Browser über „Installieren“ oder „Zum Startbildschirm“ auch als App, dann läuft sie offline)

![Startseite mit zwei Spielen vor einer Pixel-Landschaft](docs/images/start.png)

## Welten bauen
**Bearbeiten** öffnet am PC den Editor. Oben wechselt man zwischen **Welten**, **Objekte**, **Figuren**, **Gegenstände**, **Tilesets** und **Design**.

![Welt-Editor mit einem Dorf, Bäumen und einem Teich](docs/images/world.png)

- Unten ein Tile wählen und mit dem Stift malen. **Leer** macht Felder wieder frei.
- **Animation** lässt ein Tile mit seinen Nachfolgern wechseln, zum Beispiel Wasser.
- Eine Welt hat beliebig viele Ebenen. Was in der Liste oben steht, verdeckt das andere; ziehen sortiert. Auf der Ebene mit den Fußspuren laufen die Figuren.
- Strg und Mausrad ändern die Größe der Ansicht. Verschoben wird mit dem Mausrad, der mittleren Maustaste oder mit Leertaste und Ziehen.
- **Begehbarkeit** sperrt Felder oder gibt sie wieder frei. **Fahne setzen** bestimmt, wo das Spiel beginnt, die Pfeile darunter, wohin die Spielfigur dabei blickt.

## Objekte bauen
Türen, Knöpfe, Hebel oder Truhen: Ein Objekt hat ein Bild, Eigenschaften und eine Logik. Man baut es einmal und setzt es beliebig oft.

![Objekte-Editor mit der Logik einer Tür aus Blöcken](docs/images/objects.png)

- **Eigenschaften** sind Ja/Nein oder eine Zahl, zum Beispiel „offen“. „begehbar“ hat jedes Objekt.
- Die **Logik** entsteht aus Blöcken, die man von unten hineinzieht: **Wenn** (angesprochen, angestoßen, betreten, verlassen, Eigenschaft geändert) oder **Immer wieder**, dazu **Falls**, **Setze**, **Gib**, **Zeige**, **Frage**, **Bewege**, **Lass darauf**, **Warte** und **Öffne Welt**. Zurückziehen löscht einen Block.
- Unter **Welten**, **Objekte** kommen sie in die Welt, Figuren ebenso. Ein gesetztes Objekt kann eigene Werte und eine eigene Logik haben. Das Ziel eines Blocks klickt man in der Welt an, so öffnet ein Hebel genau eine Tür. „Alle …“ ändert mit einem Block sämtliche Objekte einer Vorlage, etwa um Wasser fließen zu lassen.
- **Öffne Welt** macht ein Objekt zum Portal: Im Dialog „Ziel wählen“ klickt man in einer Welt auf das Feld, auf dem die Spielfigur ankommt. Der Rückweg ist ein eigenes Portal, zum Beispiel eine Fußmatte.

![Dialog „Ziel wählen“ mit der Karte eines Hauses](docs/images/goal.png)

**Hindernisse** wie Wasser, Gräben und Klippen sind Objekte, die nicht begehbar sind. Will die Spielfigur darauf, startet „Wenn angestoßen“:

![Logik des Wassers: Wer schwimmen kann, darf darauf](docs/images/water.png)

- **Schwimmen:** „Falls Spielfigur kann schwimmen ist ja“, darin „Lass die Spielfigur darauf“, unter „sonst“ ein Text.
- **Springen:** „Bewege Spielfigur in Blickrichtung 2 Felder weit springend“. Der Sprung geht über alles hinweg, nur das Feld am Ende muss frei sein. Die Figur hebt dabei nicht von selbst ab: Wie der Sprung aussieht, zeigt ein eigenes Aussehen, das man vorher mit **Setze** einschaltet. Seine Animation beginnt dabei beim ersten Tile. Für einen Sprung auf der Stelle „auch im Stehen animieren“ anhaken und zwischen zwei **Setze** ein **Warte** legen.
- **Schieben:** „Bewege Dieses in Blickrichtung 1 Feld weit“ macht aus dem Objekt einen Felsbrocken.
- Im Beispielspiel liegen Sprungstiefel in der Truhe im Haus und Flossen hinter dem Graben.

![Der Held schwimmt durch den Teich](docs/images/swim.png)

## Figuren anlegen

![Figuren-Editor mit dem Helden in vier Blickrichtungen](docs/images/characters.png)

- **Neue Figur** anlegen, eine Blickrichtung anklicken und unten ein Tile wählen. Für den Anfang reicht „Nach unten“: Leere Richtungen sehen genauso aus.
- **Animation** läuft beim Gehen, im Stehen ist das erste Tile zu sehen.
- **+ Aussehen** legt weitere Aussehen an, zum Beispiel „Schwimmen“ oder „Rennen“, jedes mit eigenen Tiles und eigenem **Tempo**. Das erste gilt am Anfang, „Setze Spielfigur Aussehen auf …“ schaltet um. Leere Richtungen sehen aus wie im ersten.
- Die Figur mit dem Stern spielt man selbst. Alle anderen bekommen unter **Logik** ihr Verhalten und kommen unter **Welten**, **Objekte**, **Figuren** in die Welt.

![Welt-Editor mit gesetzten Figuren und der Logik eines Fischers](docs/images/villagers.png)

- **Umherstreifen:** „Immer wieder“, darin „Bewege Diese Figur zufällig“ und „Warte“.
- **Weg ablaufen:** „Immer wieder“, darin „Bewege … nach rechts“, „Warte“, „Bewege … nach links“. Steht jemand im Weg, wartet die Figur.
- **Folgen:** „Immer wieder“, darin „Bewege Diese Figur zur Spielfigur“. Läuft man länger gegen einen Begleiter, macht er Platz.
- Wer angesprochen wird, dreht sich zur Spielfigur. „sichtbar“ und „Blickrichtung“ lassen sich mit **Setze** auch im Spiel ändern.

**Dialoge:** **Zeige** und **Frage** haben je ein Textfeld für die erste und die zweite Zeile. Längere Dialoge entstehen aus mehreren **Zeige** hintereinander. Unter „Wenn angesprochen“ stellt **Frage** bis zu vier Antworten zur Wahl, jede mit eigenen Blöcken. Damit sich das Spiel die Antwort merkt, bekommt die Spielfigur unter **Logik** eine Eigenschaft, zum Beispiel „hilft“. Jede Figur und jedes Objekt in jeder Welt kann sie mit **Setze** ändern und mit **Falls** prüfen. Im Beispielspiel zeigt das die Dorfälteste mit ihrer Truhe.

![Die Dorfälteste fragt, zwei Antworten stehen zur Wahl](docs/images/dialogue.png)

## Gegenstände und Tasche

![Bereich „Gegenstände“ mit einer Laterne, ihrem Text und ihren Eigenschaften](docs/images/items.png)

- **Neuer Gegenstand** anlegen, unten ein Bild anklicken, zwei Zeilen Text dazu. Die Reihenfolge der Liste ist die der Tasche.
- **Eigenschaften der Spielfigur** anhaken: Solange der Gegenstand in der Tasche ist, stehen sie auf „ja“. So verleiht eine Laterne „hat Licht“, und jedes **Falls** kann das prüfen. Neue Eigenschaften legt man bei der Spielfigur an.
- Der Block **Gib** legt Gegenstände in die Tasche, umgestellt auf **Nimm** holt er sie heraus. **Falls** „Spielfigur“ „Schlüssel“ „mindestens 1“ prüft, ob einer da ist. Im Beispielspiel liegt der Schlüssel zum Haus in der Truhe am Zaun.
- Im Spiel öffnet der Knopf **Tasche** oder die Taste I die Tasche. Antippen oder die Pfeiltasten wählen einen Gegenstand und zeigen seinen Text.

![Die offene Tasche im Spiel](docs/images/bag.png)

## Dialoge und Tasten gestalten

![Bereich „Design“ mit Rahmen, Vorschau, Farben und Schriftart](docs/images/design.png)

- Der **Rahmen** besteht aus neun selbst gemalten Tiles mit 16 × 16 Pixeln: vier Ecken, vier Kanten und die Mitte. Feld anklicken, unten ein Tile wählen, das nächste Feld ist dann schon dran. Kanten und Mitte wiederholen sich.
- **Schrift** und **Hervorhebung** (die gewählte Antwort) kommen aus der Palette des Spiels, dazu eine von zwei Schriftarten. Die Vorschau zeigt alles sofort.
- Passt eine Zeile auf dem Smartphone nicht, wird sie umbrochen, und der Rest erscheint beim Weitertippen.

![Bereich „Design“ mit eigenen Tasten und Vorschau](docs/images/buttons.png)

- Unter **Tasten** bekommen Steuerkreuz, A und Tasche eigene Tiles mit 16 × 16 Pixeln: Taste anklicken, unten ein Tile wählen. Das Tile ersetzt die ganze Taste, Pfeil oder Buchstabe gehören also mit aufs Bild. **Leer** stellt das normale Aussehen wieder her.

**Speichern** (Strg+S) leuchtet, sobald es Änderungen gibt. Von selbst wird nichts gespeichert; vor dem Verlassen fragt die App.

## Testen und spielen

![Testlauf: die Spielfigur drückt einen Knopf, ein Text erscheint](docs/images/play.png)

- **Testen** im Editor probiert die offene Welt sofort aus, auch ohne zu speichern. Gelaufen wird mit den Pfeiltasten oder WASD, die Leertaste spricht Objekte und Figuren an. Antworten wählt man mit den Pfeiltasten und der Leertaste oder durch Antippen. Esc führt zurück.
- **Spielen** auf der Karte startet das gespeicherte Spiel, auf Smartphone und Tablet mit einem Steuerkreuz und dem Knopf A. Dorthin kommt es als exportierte Datei.
- Der **Spielstand** speichert sich beim Spielen von selbst, einer je Spiel. Danach heißt der Knopf **Weiterspielen**; **Von vorn beginnen** steht unter **Mehr**. Änderungen im Editor zerstören den Spielstand nicht, der Testlauf lässt ihn unberührt.

## Tilesets malen

![Tileset-Editor mit einem Lagerfeuer in vier Animationsschritten](docs/images/editor.png)

- Stift, Füllen, Linie, Rechteck, Pipette und Auswahl; die Taste steht im Hinweis zum Werkzeug. Radiert wird mit einer durchsichtigen Farbe.
- **Strg+V** fügt ein kopiertes Bild in Originalgröße ein, in den ähnlichsten Farben der Palette. Durch Ziehen wählt man, welcher Teil auf dem Tile liegt.
- **Strg+C** kopiert die Auswahl als Bild, **Strg+X** schneidet sie aus. Mit Strg+V landet sie auch in einem anderen Spiel in einem zweiten Browserfenster.
- Jedes Spiel hat 64 Farben. **Ändern** färbt alle Tiles um, die eine Farbe benutzen.
- **Animation** zeigt das gewählte Tile im Wechsel mit seinen Nachfolgern. Tiles lassen sich durch Ziehen sortieren.

## Exportieren und importieren
- **Exportieren** unter **Mehr** auf der Karte eines Spiels speichert eine Datei `<Datum-Uhrzeit> <Name>.rpg.json` mit dem ganzen Spiel und seinem Spielstand. Sie ist Sicherung und Weg auf ein anderes Gerät zugleich.
- **Spiel importieren** oben auf der Startseite liest sie wieder ein. Gibt es das Spiel schon, fragt die App: ersetzen oder als Kopie anlegen.
- Browser können lokale Daten löschen. Ist der Export überfällig, hebt die Karte das hervor.

## Stand
Spiele verwalten, exportieren und importieren, Tilesets und Welten malen, Figuren anlegen, mit einer davon durch die Welten laufen, Objekte mit eigener Logik benutzen, Figuren mit eigenem Verhalten treffen, Dialoge mit Antworten führen und ihr Aussehen gestalten, Gegenstände sammeln und benutzen, mit ihnen schwimmen und springen, durch Portale in andere Welten gehen und später weiterspielen. Näheres in der [Spezifikation](docs/spec.md), Reihenfolge und Fortschritt in [docs/status.md](docs/status.md).

Lokal starten: `npm start` (Node ab Version 22, keine Installation nötig).

Entwickelt mit [Claude Code](https://claude.com/claude-code). Lizenz: [0BSD](LICENSE).
