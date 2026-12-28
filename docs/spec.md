# Spezifikation

_Entsteht im Dialog zwischen Auftraggeber und Claude (`/start-project`). Danach ändert Claude es nur auf ausdrücklichen Wunsch._

**Stand: Entwurf vom 28.12.2026, noch nicht freigegeben.** Mit **(V)** markierte Punkte sind Vorschläge von Claude, alles andere ist Vorgabe des Auftraggebers.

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
- (V) Raster 16 × 16 Punkte, größere Dinge aus mehreren Tiles; ein kleines mitgeliefertes Starterset zum Abwandeln.

### Welten
- Tiles platzieren und Eigenschaften festlegen, auch animierte Tiles.
- Portale zwischen Welten.
- (V) Eigenschaften gelten am Tile und lassen sich pro Feld überschreiben: begehbar, fest, Untergrundart (Land, Wasser …), vor oder hinter der Figur.
- (V) Mehrere Ebenen: Boden, Objekte, Überdachung.

### Charaktere und NPCs
- Tiles für Blickrichtungen und Bewegungsanimationen festlegen.
- Definierbare Bewegungsarten wie laufen, springen und schwimmen.
- NPCs bewegen sich frei und in Echtzeit; man kann mit ihnen interagieren.
- Interaktionsmöglichkeiten und Dialoge werden im Editor bearbeitet.
- (V) Auch die Spielfigur bewegt sich stufenlos statt feldweise; Kollision über ein Rechteck an den Füßen.
- (V) Bewegungsabläufe: stehen, umherstreifen, Weg ablaufen, folgen.

### Interaktionen und Ereignisse
- Objekte wie Knöpfe und Türen reagieren auf den Spieler; Dialoge sind ereignisbasiert.
- (V) Ein gemeinsames Ereignissystem für Objekte, Portale, NPCs und Gegenstände, zusammengeklickt statt programmiert:

| Teil | Beispiele |
|---|---|
| Auslöser | ansprechen, betreten, verlassen, Zeit abgelaufen |
| Bedingung | Merker gesetzt, Gegenstand im Besitz, Level erreicht |
| Aktion | Text zeigen, Auswahl, Merker setzen, Tile wechseln, Welt wechseln, Gegenstand geben |

### Inventar, Ausrüstung, Fortschritt
- Inventar und Ausrüstung; Spielerlevels und Erfolge.
- (V) Solange es keine Kämpfe gibt, verleiht Ausrüstung Fähigkeiten (Schwimmflossen: schwimmen), und Erfahrung entsteht durch Entdecken, Gespräche und gelöste Aufgaben.

### Daten
- Alle Daten werden lokal gespeichert.
- Von Anfang an lässt sich alles exportieren und importieren: Spielstand samt gesamtem Spiel und Tilesets.
- (V) Eine einzige Datei. Spiel und Spielstand sind intern getrennt, damit ein geändertes Spiel den Spielstand nicht zerstört.
- (V) Die Datei ist zugleich der Weg vom PC auf Smartphone und Tablet.

## Abgrenzung (nicht bauen)
- Kämpfe (vorerst)
- (V) Benutzerkonten, Server, automatischer Abgleich zwischen Geräten, Mehrspieler
- (V) Import von RPG-Maker-Projekten oder Spiel-ROMs
- (V) Frei programmierbare Skripte
- (V) Für Smartphones optimierter Editor

## Technische Vorgaben
- PWA: läuft im Browser, installierbar; (V) vollständig offline nutzbar.
- (V) TypeScript mit Vite, Darstellung auf Canvas 2D ohne Spiele-Engine; Editor und Spiel nutzen denselben Zeichencode.
- (V) Spiellogik rechnet in festen Zeitschritten, ohne Oberfläche und ohne eigene Uhr, daher ohne Browser testbar.
- (V) Spieldaten tragen eine Versionsnummer; ältere Dateien werden beim Öffnen umgewandelt.
- (V) Speicherung in IndexedDB. Browser können lokale Daten löschen, deshalb erinnert die App an den Export.
- (V) Das öffentliche Repository enthält nur eigene oder frei lizenzierte Grafiken.
- Veröffentlichung, zum Beispiel auf GitHub Pages: offen.

## Ausbaustufen
Reihenfolge 1 bis 8 vom Auftraggeber. Stufe 0 und die rechte Spalte sind Vorschläge (V).

| Stufe | Inhalt | Ergänzung (V) |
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
