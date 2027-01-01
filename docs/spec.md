# Spezifikation

_Entsteht im Dialog zwischen Auftraggeber und Claude (`/start-project`). Danach ändert Claude es nur auf ausdrücklichen Wunsch._

**Stand: 31.12.2026.** Mit **(V)** markierte Punkte sind unbestätigte Vorschläge von Claude, alles andere ist vom Auftraggeber vorgegeben oder bestätigt.

## Ziel und Nutzer
Eine Web-App (PWA) nach Art des RPG Maker: Der Auftraggeber baut damit Top-Down-Rollenspiele und spielt sie selbst. Im Mittelpunkt stehen Erkundung, die Interaktion mit Gegenständen, Objekten und NPCs sowie das Erzählen und Erleben von Geschichten. Langfristig sollen sich früher gespielte RPGs vollständig nachbauen lassen.

Editieren und Spielen sind getrennt:

| Modus | Geräte |
|---|---|
| Editor | maßgeblich PC (Maus und Tastatur) |
| Spiel | Smartphone, Tablet und PC (Touch und Tastatur) |

## Funktionen

### Tilesets
- Tiles in einem Raster selbst malen. Ein Tile ist nur ein Bild und trägt selbst keine Bedeutung.
- Mehrere Tilesets, getrennt nach Verwendung: Welten (auch Dungeons) und Figuren (Charaktere und NPCs).
- Je Spiel eine feste Palette mit 64 Farben. Jede lässt sich mit R, G, B und A bearbeiten, auch halb oder ganz durchsichtig. (V) Der erste Platz ist die leere Farbe, mit der neue Tiles gefüllt sind, anfangs durchsichtig. Einen Radierer gibt es nicht: Man malt mit einer durchsichtigen Farbe. Pixel verweisen auf den Palettenplatz, eine geänderte Farbe wirkt also auf alle Tiles, die sie benutzen.
- Ränder und Übergänge malt der Auftraggeber selbst und setzt sie von Hand; keine automatische Berechnung.
- Ein Tileset ist eine fortlaufende Liste von Tiles ohne feste Spalten und Zeilen; der Editor bricht sie nur zur Anzeige um.
- Tile-Größe je Tileset: Standard 16 × 16 Punkte, für Figuren zum Beispiel 16 × 32.
- Gemalt werden nur einzelne Tiles, keine großen Motive und keine Stempel.
- Felder merken sich ihr Tile über eine feste Kennung, Umsortieren verändert fertige Welten also nicht. Nur die Bilder einer Animation müssen beieinander bleiben.
- (V) Neue Tiles kommen ans Ende; der Editor warnt, wenn Umsortieren oder Löschen eine benutzte Animation verändert.
- Strg+V fügt ein Bild aus der Zwischenablage in Originalgröße als verschiebbare Auswahl ein, zuerst mit der Ecke oben links; durch Verschieben wählt man den Ausschnitt. Jeder Pixel bekommt die ähnlichste Farbe der vorhandenen Palette, die Palette bleibt unverändert.
- Strg+C und Strg+X legen die Auswahl als Bild in Originalgröße in die Zwischenablage, durchsichtige Pixel bleiben durchsichtig. So lässt sie sich in einem anderen Browserfenster in ein anderes Spiel einfügen.
- Ein kleines mitgeliefertes Beispielspiel mit Starterset zum Abwandeln.

### Welten
- Tiles platzieren und Eigenschaften festlegen, auch animierte Tiles. Gemalt wird immer mit dem Stift, weitere Werkzeuge gibt es im Welt-Editor nicht.
- Tile und Animation gehören zum Feld einer Ebene. Begehbarkeit und später Interaktionen gibt es einmal je Feld der Welt, sie gelten auf der Ebene der Figuren. Alle Eigenschaften sind voneinander unabhängig.
- Genau eine Ebene je Welt ist als die festgelegt, auf der sich die Figuren bewegen. Einen Wechsel der Ebene gibt es nicht, also keine Treppen und keine Brücken, unter denen man hindurchgeht.
- Animation über die Feldeigenschaft „Tile-Anzahl“: Bei 1 wird nur das gewählte Tile gezeichnet. Bei 4 wechseln sich das Tile und seine drei Nachfolger im Tileset im Abstand von 250 ms ab, zum Beispiel für Wasser.
- (V) Alle Felder laufen im gemeinsamen Takt; der Abstand ist je Feld änderbar. Laufanimationen von Figuren folgen demselben Prinzip.
- Jedes Feld ist anfangs begehbar und lässt sich sperren.
- Beim Anlegen einer Welt gibt man Breite und Höhe direkt ein, vorbelegt mit 40 × 30 Feldern. Die Feldgröße steht danach fest; zur Auswahl stehen Tilesets mit derselben Tile-Größe.
- Wasser, Gräben und Klippen sind Objekte. Ihre Logik startet, wenn die Spielfigur sie betreten will („angestoßen“), und entscheidet: darauf gehen, darüberspringen oder etwas anderes. Eine Untergrundart gibt es nicht.
- Portale zwischen Welten als Logikblock: „Wenn betreten: öffne Welt Z, setze die Spielfigur auf Feld X/Y mit Blickrichtung rechts“.
- Vorlagen: Objekte und NPCs einmal definieren und beliebig oft platzieren. Änderungen wirken überall, einzelne Exemplare dürfen abweichen.
- Beliebig viele Ebenen je Welt in einer geordneten Liste, von unten nach oben gezeichnet, zum Beispiel Boden, Objekte, Baumwipfel, Wolken. Je Ebene: Name, Deckkraft, Eigenbewegung. Damit gehen auch Nebel und die Wasseroberfläche beim Tauchen.
- Eine Position besteht aus Welt, x und y. Figuren werden direkt nach ihrer Ebene gezeichnet, alles darüber verdeckt sie. Untereinander steht vorne, wer weiter unten steht; das sortiert das Spiel selbst.

### Charaktere und NPCs
- Tiles für Blickrichtungen und Bewegungsanimationen festlegen.
- Figuren dürfen größer sein als ein Tile, in der Regel höher, und auch mehrere Felder belegen, zum Beispiel ein Drache mit 3 × 3. Maßgeblich für Position und Bewegungsmöglichkeiten ist ein Ankerfeld: unterste Reihe, Mitte (bei gerader Breite links der Mitte). Welche übrigen Felder andere Figuren blockieren, ist je Figur einstellbar. Hindernisse prüfen sie nicht, eine große Figur kann also in Wände ragen.
- Je Blickrichtung ein Tile und eine Tile-Anzahl wie bei Feldern: Beim Gehen läuft die Animation, im Stehen ist das erste Tile zu sehen. Eine leere Richtung sieht aus wie „nach unten“.
- Eine Figur je Spiel ist die Spielfigur.
- Eine Figur hat beliebig viele selbst benannte Aussehen, zum Beispiel Gehen, Schwimmen, Rennen. Jedes hat eigene Tiles je Blickrichtung und ein eigenes Tempo; Logikblöcke schalten um. Rennen auf Tastendruck gibt es vorerst nicht.
- Spielfigur und NPCs bewegen sich in Echtzeit, aber nur feldweise wie in Pokémon. Freie Bewegung ist eine mögliche spätere Erweiterung.
- Man kann mit NPCs interagieren.
- Interaktionsmöglichkeiten und Dialoge werden im Editor bearbeitet.
- (V) Ein Feld fasst höchstens eine Figur; das Zielfeld wird beim Losgehen belegt. Springen überquert Felder.
- Bewegungsabläufe wie Umherstreifen, Weg ablaufen und Folgen entstehen aus Logikblöcken, die sich immer wieder wiederholen. Feste Muster gibt es nicht.
- Figuren setzt man wie Objekte in Welten. Sie laufen nicht durcheinander hindurch; wer einen festen Weg abläuft, wartet, bis das Feld frei ist.
- Angesprochene Figuren drehen sich zur Spielfigur.
- Fragen haben Antworten mit je eigenen Blöcken.
- Die Eigenschaften der Spielfigur gelten in allen Welten. Sie merken sich den Stand der Geschichte.

### Interaktionen und Ereignisse
- Objekte wie Knöpfe und Türen reagieren auf den Spieler; Dialoge sind ereignisbasiert.
- Ein gemeinsames Ereignissystem für Objekte, Portale, NPCs und Gegenstände, zusammengeklickt statt programmiert:

| Teil | Beispiele |
|---|---|
| Auslöser | ansprechen, betreten, verlassen, Eigenschaft ändert sich, immer wieder |
| Bedingung | Eigenschaft hat einen Wert, Gegenstand im Besitz |
| Aktion | Text zeigen, Figur oder Objekt bewegen, warten, Eigenschaft setzen, Frage mit Antworten, Welt wechseln, Gegenstand geben |

- Die Logik entsteht aus eigenen Blöcken, die man zieht und verschachtelt, mit dem Komfort von Blockly. Ein anderes Objekt wählt man direkt im Block durch Anklicken in der Welt.
- Objekte haben Eigenschaften statt fester Zustände: Bild, begehbar und eigene (Ja/Nein oder Zahl). Ein Knopf schaltet um, indem sein Tile getauscht wird.
- Bewegungen von Figuren und Objekten haben eine Gesamtdauer in Millisekunden.
- Ein gesetztes Objekt kann eigene Logik haben; sie ersetzt dann die der Vorlage.

### Inventar und Ausrüstung
- Der Spielstand ist für eine Gruppe von Charakteren ausgelegt, zunächst mit genau einer Figur.
- Gegenstände haben Bild, Name und zwei Zeilen Beschreibung. In der Tasche sieht man sie an; Benutzen kommt vielleicht später.
- Ausrüstung verleiht Fähigkeiten: Ein Gegenstand setzt frei wählbare Ja/Nein-Eigenschaften der Spielfigur auf Ja, solange er in der Tasche ist, zum Beispiel Flossen „kann schwimmen“. Der Besitz genügt, Anlegen gibt es nicht.

### Klänge
- Geräusche entstehen in der App aus Vorlagen und wenigen Reglern. Musik wird als MIDI-Datei importiert. Beides klingt nach 8-Bit und braucht kaum Platz; MP3 gibt es nicht. Von einem Stück lässt sich ein Teil wählen, der in Schleife läuft.
- Jede Welt kann eine Musik haben. Logikblöcke spielen Geräusche und wechseln die Musik, bis die Spielfigur die Welt verlässt. Von selbst erklingt sonst nichts, auch keine Schritte.
- Ein Knopf im Spiel schaltet den Ton aus und an.

### Gestaltung
- Alles ist von Anfang an hübsch und nicht nur zweckmäßig: Entwerfen und Spielen sollen Spaß machen. Es gibt keinen Dunkelmodus.
- Jedes Spiel kann ein eigenes Design für Dialoge haben: Der Rahmen besteht aus neun selbst gemalten Tiles (16x16) und gilt für Dialoge und Auswahl. Dazu kommen Schriftfarbe, Farbe der gewählten Antwort und Schriftart. Ohne Angaben gilt ein Standarddesign.
- Auch die Tasten auf dem Bildschirm (hoch, runter, links, rechts, A, Tasche) können je ein eigenes Tile (16x16) bekommen. Ohne Tile sehen sie aus wie im Standarddesign, Position und Größe sind fest.
- Ein Dialog ist höchstens zwei Zeilen hoch, für jede Zeile gibt es im Editor ein eigenes Textfeld. Was auf dem Bildschirm nicht hineinpasst, erscheint in Teilen, weiter geht es mit A, Leertaste, Enter oder Tippen. Keine Porträts, kein Namensschild, kein buchstabenweises Erscheinen.

### Daten
- Alle Daten werden lokal gespeichert.
- Der Editor speichert nicht von selbst: Der Knopf „Speichern“ wird bei Änderungen hervorgehoben. Vor dem Verlassen mit ungespeicherten Änderungen fragt die App. Rückgängig und Wiederholen gibt es nicht.
- Von Anfang an lässt sich alles exportieren und importieren: Spielstand samt gesamtem Spiel und Tilesets.
- Spiel und Spielstand sind intern getrennt, werden aber gemeinsam exportiert, damit ein geändertes Spiel den Spielstand nicht zerstört.
- Mehrere Spiele nebeneinander, je Spiel eine Datei und ein Spielstand, der sich beim Spielen und Testen von selbst speichert. Im Testlauf lassen sich Stände merken und zurückholen.
- (V) Alles hat feste Kennungen statt Listenpositionen, damit Umsortieren im Editor keine Spielstände beschädigt.
- Die Datei ist zugleich der Weg vom PC auf Smartphone und Tablet.

## Abgrenzung (nicht bauen)
- Kämpfe (vorerst)
- Spielerlevels, Erfolge, Quests
- (V) Benutzerkonten, Server, automatischer Abgleich zwischen Geräten, Mehrspieler
- (V) Import von RPG-Maker-Projekten oder Spiel-ROMs
- (V) Frei programmierbare Skripte
- (V) Für Smartphones optimierter Editor

## Technische Vorgaben
- PWA: läuft im Browser, installierbar; (V) vollständig offline nutzbar.
- Nur Vue.js als JavaScript-Module: kein Build-Schritt, kein TypeScript. Typsicherheit durch Kommentare im Quellcode.
- (V) Vue liegt als Datei im Repository, damit die App offline läuft.
- (V) Darstellung der Spielwelt auf Canvas 2D ohne Spiele-Engine; Editor und Spiel nutzen denselben Zeichencode. Vue übernimmt die Bedienoberfläche.
- (V) Spiellogik rechnet in festen Zeitschritten, ohne Oberfläche und ohne eigene Uhr, daher ohne Browser testbar.
- (V) Spieldaten tragen eine Versionsnummer; ältere Dateien werden beim Öffnen umgewandelt.
- (V) Speicherung in IndexedDB. Browser können lokale Daten löschen, deshalb erinnert die App an den Export.
- (V) Das öffentliche Repository enthält nur eigene oder frei lizenzierte Grafiken.
- Veröffentlichung auf GitHub Pages, Entwicklung auf `main`.
- (V) Alle Pages-Projekte des Auftraggebers teilen sich denselben Browserspeicher, daher eigene, eindeutige Namen für Datenbank und Cache.

## Ausbaustufen
Stufe 0 ist der Meilenstein M1a, Stufe 1 der Meilenstein M1b.

| Stufe | Inhalt | Ergänzung |
|---|---|---|
| 0 | – | Grundgerüst: Datenmodell, lokale Speicherung, Export und Import |
| 1 | Tilesets malen, mehrere je nach Verwendung | |
| 2 | Welt editieren: Tiles platzieren, Eigenschaften, animierte Tiles | Testlauf mit einfacher Platzhalterfigur, auch auf dem Smartphone |
| 3 | Charakter: Tiles für Blickrichtungen und Bewegungsanimationen | Mehrere Figuren anlegen, eine davon spielen |
| 4 | Interaktionen mit Objekten, zum Beispiel Knöpfe und Türen | Ereignissystem und erster Spielstand; einfache Texte wie Schilder |
| 5 | Portale zwischen Welten | Logikblock mit Welt, Feld und Blickrichtung, direkt nach Stufe 4 |
| 6 | NPC-Verhalten und ereignisbasierte Dialoge | Figuren in Welten setzen |
| 7 | Inventar, Ausrüstung | Fähigkeiten durch Gegenstände, anstoßen, springen, mehrere Aussehen |

Zwischen Stufe 6 und 7 kommt das Design der Dialoge (M11).

Danach: Online-Benutzerhandbuch für den Editor (M16). Gestrichen sind Spielerlevels, Erfolge, Quests, Tageszeiten und eine KI für Figuren.

## Folgen und Erweiterbarkeit

### Folgen der Vorgaben
- **Feldweise Bewegung** passt gut zu Schieberätseln, Wegfindung und rundenbasierten Kämpfen. Echtzeitkampf wie in Zelda würde freie Bewegung voraussetzen; ihr Nachrüsten berührt Kollision, Auslöser und NPC-Wege. Risiko vom Auftraggeber akzeptiert.
- **Rein lokale Daten** heißen: kein automatischer Abgleich. PC und Smartphone tauschen Dateien aus; wird auf beiden weitergespielt, gewinnt die zuletzt importierte. Vom Auftraggeber akzeptiert.

### Später ohne Umbau ergänzbar
Wetter, Schrittgeräusche, Bildimport, Zwischensequenzen, Minikarte, Gamepad, rundenbasierte Kämpfe.
