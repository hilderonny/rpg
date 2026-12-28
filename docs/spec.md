# Spezifikation

_Entsteht im Dialog zwischen Auftraggeber und Claude (`/start-project`). Danach ändert Claude es nur auf ausdrücklichen Wunsch._

**Stand: 28.12.2026.** Mit **(V)** markierte Punkte sind unbestätigte Vorschläge von Claude, alles andere ist vom Auftraggeber vorgegeben oder bestätigt.

## Ziel und Nutzer
Eine Web-App (PWA) nach Art des RPG Maker: Der Auftraggeber baut damit Top-Down-Rollenspiele und spielt sie selbst. Im Mittelpunkt stehen Erkundung, die Interaktion mit Gegenständen, Objekten und NPCs sowie das Erzählen und Erleben von Geschichten. Langfristig sollen sich früher gespielte RPGs vollständig nachbauen lassen.

Editieren und Spielen sind getrennt:

| Modus | Geräte |
|---|---|
| Editor | maßgeblich PC (Maus und Tastatur) |
| Spiel | Smartphone, Tablet und PC (Touch und Tastatur) |

## Funktionen

### Tilesets
- Tiles in einem Raster selbst malen.
- Mehrere Tilesets, getrennt nach Verwendung: Welten, Dungeons, Charaktere und NPCs.
- Ränder und Übergänge malt der Auftraggeber selbst und setzt sie von Hand; keine automatische Berechnung.
- Standard-Tile 16 × 16 Punkte. (V) Größere Dinge aus mehreren Tiles; ein kleines mitgeliefertes Starterset zum Abwandeln.

### Welten
- Tiles platzieren und Eigenschaften festlegen, auch animierte Tiles.
- Portale zwischen Welten.
- Vorlagen: Objekte und NPCs einmal definieren und beliebig oft platzieren. Änderungen wirken überall, einzelne Exemplare dürfen abweichen.
- (V) Eigenschaften gelten am Tile und lassen sich pro Feld überschreiben: begehbar, fest, Untergrundart (Land, Wasser …).
- Höhenebenen: Jede Position besteht aus x, y und Ebene (normalerweise 0). So geht man über eine Brücke und auch darunter durch. Figuren laufen und interagieren nur auf ihrer Ebene; Felder wie Treppen wechseln sie. Von Anfang an im Datenformat, im Editor später.
- Beliebig viele Ebenen je Welt, von unten nach oben gezeichnet. Baumwipfel und Dächer liegen auf einer höheren Ebene und verdecken so die Figuren darunter. Auch Nebel, Wolken und die Wasseroberfläche beim Tauchen sind Ebenen.

### Tageszeiten (später)
- Eigene Spielzeit, die von selbst abläuft und sich pro Welt anhalten lässt, zum Beispiel in Dungeons.
- Halbtransparente Farbschicht über dem Spielbild mit Aussparungen für Lichtquellen; einzelne Tiles können eine Nachtvariante haben.
- Die Uhrzeit ist eine Bedingung im Ereignissystem: Läden schließen, NPCs gehen schlafen.

### Charaktere und NPCs
- Tiles für Blickrichtungen und Bewegungsanimationen festlegen.
- Figuren dürfen größer sein als ein Tile, in der Regel höher, und auch mehrere Felder belegen, zum Beispiel ein Drache mit 3 × 3. Maßgeblich für Position und Bewegungsmöglichkeiten ist ein Ankerfeld: unterste Reihe, Mitte.
- Definierbare Bewegungsarten wie laufen, springen und schwimmen.
- Spielfigur und NPCs bewegen sich in Echtzeit, aber nur feldweise wie in Pokémon. Freie Bewegung ist eine mögliche spätere Erweiterung.
- Man kann mit NPCs interagieren.
- Interaktionsmöglichkeiten und Dialoge werden im Editor bearbeitet.
- (V) Ein Feld fasst höchstens eine Figur; das Zielfeld wird beim Losgehen belegt. Springen überquert Felder.
- Später soll eine einfache KI einen NPC oder Charakter steuern können. (V) Eingabe, Bewegungsablauf und KI steuern Figuren deshalb über dieselben wenigen Aktionen: gehen, drehen, interagieren, warten.
- (V) Bewegungsabläufe: stehen, umherstreifen, Weg ablaufen, folgen.

### Interaktionen und Ereignisse
- Objekte wie Knöpfe und Türen reagieren auf den Spieler; Dialoge sind ereignisbasiert.
- Ein gemeinsames Ereignissystem für Objekte, Portale, NPCs und Gegenstände, zusammengeklickt statt programmiert:

| Teil | Beispiele |
|---|---|
| Auslöser | ansprechen, betreten, verlassen, Zeit abgelaufen |
| Bedingung | Merker gesetzt, Gegenstand im Besitz, Level erreicht |
| Aktion | Text zeigen, Auswahl, Merker setzen, Tile wechseln, Welt wechseln, Gegenstand geben |

### Inventar, Ausrüstung, Fortschritt
- Inventar und Ausrüstung; Spielerlevels und Erfolge.
- Quests (Aufgaben), später.
- Der Spielstand ist für eine Gruppe von Charakteren ausgelegt, zunächst mit genau einer Figur.
- (V) Solange es keine Kämpfe gibt, verleiht Ausrüstung Fähigkeiten (Schwimmflossen: schwimmen), und Erfahrung entsteht durch Entdecken, Gespräche und gelöste Aufgaben.

### Daten
- Alle Daten werden lokal gespeichert.
- Von Anfang an lässt sich alles exportieren und importieren: Spielstand samt gesamtem Spiel und Tilesets.
- Spiel und Spielstand sind intern getrennt, werden aber gemeinsam exportiert, damit ein geändertes Spiel den Spielstand nicht zerstört.
- (V) Mehrere Spiele nebeneinander, je Spiel eine Datei und mehrere Spielstände.
- (V) Alles hat feste Kennungen statt Listenpositionen, damit Umsortieren im Editor keine Spielstände beschädigt.
- Die Datei ist zugleich der Weg vom PC auf Smartphone und Tablet.

## Abgrenzung (nicht bauen)
- Kämpfe (vorerst)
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
Stufe 0 und 1 bilden zusammen den Meilenstein M1.

| Stufe | Inhalt | Ergänzung |
|---|---|---|
| 0 | – | Grundgerüst: Datenmodell, lokale Speicherung, Export und Import |
| 1 | Tilesets malen, mehrere je nach Verwendung | |
| 2 | Welt editieren: Tiles platzieren, Eigenschaften, animierte Tiles | Testlauf mit einfacher Platzhalterfigur, auch auf dem Smartphone |
| 3 | Charakter: Tiles für Blickrichtungen und Bewegungsanimationen | |
| 4 | Interaktionen mit Objekten, zum Beispiel Knöpfe und Türen | Ereignissystem und erster Spielstand; einfache Texte wie Schilder |
| 5 | Portale zwischen Welten | Portal ist eine Aktion im Ereignissystem |
| 6 | NPC-Verhalten und ereignisbasierte Dialoge | |
| 7 | Inventar, Ausrüstung | |
| 8 | Spielerlevels, Erfolge | |

Danach, Reihenfolge offen: Quests, Tageszeiten, einfache KI für Figuren.

## Zu klären: Erweiterungen mit Folgen für das Datenmodell
Alles hier ist Vorschlag (V) und noch nicht entschieden. Jetzt festlegen heißt nur: im Datenmodell vorsehen. Gebaut wird es später.

| Thema | Worum es geht | Empfehlung |
|---|---|---|
| Eine Ebenenliste | Höhenebenen und Zeichenebenen zusammenlegen | eine geordnete Liste je Welt; je Ebene Name, begehbar ja/nein, Deckkraft, Eigenbewegung (Nebel, Wolken). Figuren werden direkt nach der Ebene gezeichnet, auf der sie stehen; Figuren derselben Ebene sortiert das Spiel selbst |
| Hindernisse | Ein Baumstamm oder Zaun liegt auf einer anderen Ebene als der Boden, auf dem man läuft | es blockieren feste Tiles der eigenen Ebene und der Ebenen darunter bis zur nächsten begehbaren |
| Ebenen einfügen | Neue Ebene zwischen vorhandenen | Positionen verweisen auf die Kennung der Ebene, nicht auf ihre Nummer |
| Große Figuren | Ankerfeld bei gerader Breite; Wirkung der übrigen Felder | links der Mitte; ob die übrigen Felder andere Figuren blockieren, ist offen |
| Stufen 7 und 8 | Zweck von Ausrüstung und Levels ohne Kämpfe | siehe „Inventar, Ausrüstung, Fortschritt“ |

### Folgen der Vorgaben
- **Feldweise Bewegung** passt gut zu Schieberätseln, Wegfindung, KI und rundenbasierten Kämpfen. Echtzeitkampf wie in Zelda würde freie Bewegung voraussetzen; ihr Nachrüsten berührt Kollision, Auslöser und NPC-Wege. Risiko vom Auftraggeber akzeptiert.
- **Rein lokale Daten** heißen: kein automatischer Abgleich. PC und Smartphone tauschen Dateien aus; wird auf beiden weitergespielt, gewinnt die zuletzt importierte. Vom Auftraggeber akzeptiert.

### Später ohne Umbau ergänzbar
Wetter, Musik und Geräusche, Bildimport, Zwischensequenzen, Minikarte, Gamepad, rundenbasierte Kämpfe.
