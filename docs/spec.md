# Spezifikation

_Entsteht im Dialog zwischen Auftraggeber und Claude (`/start-project`). Danach ändert Claude es nur auf ausdrücklichen Wunsch._

**Stand: Entwurf vom 25.12.2026.** Vom Auftraggeber vorgegeben sind nur „Ziel und Nutzer“ sowie „keine Kämpfe“. Alles andere ist Vorschlag; „(offen)“ markiert Fragen, die als Nächstes zu klären sind.

## Ziel und Nutzer
Eine Web-App (PWA) nach Art des RPG Maker: Der Auftraggeber baut damit Top-Down-Rollenspiele und spielt sie selbst. Welt, Inhalte und Verhalten sind editierbar. Im Mittelpunkt stehen Erkundung, die Interaktion mit Gegenständen, Objekten und NPCs sowie das Erzählen und Erleben von Geschichten. Langfristig sollen sich früher gespielte RPGs vollständig nachbauen lassen.

**Bauen ist Teil des Spiels:** Editieren und Spielen sind nicht getrennt. Wie in Minecraft verändert man die Welt beim Spielen und entdeckt oder erfindet dabei neue Bauelemente. Die Form ist (offen); „Editieren“ und die Ausbaustufen unten stammen noch aus dem Entwurf mit getrenntem Editor und werden nach der Wahl der Variante angepasst.

## Funktionen
**★** = kleinste nützliche Version.

### Spielen
- ★ Figur über Karten bewegen, mit Kollision und Übergängen zwischen Karten; Tastatur und Touch
- ★ Objekte und NPCs ansprechen: Dialog mit Sprecher und Antwortauswahl
- ★ Gegenstände finden, im Inventar sehen und verwenden (Schlüssel öffnet Tür)
- ★ Die Welt merkt sich, was geschehen ist (Truhe leer, NPC reagiert anders)
- ★ Spielstände
- Tagebuch mit Aufgaben und Hinweisen
- Zwischensequenzen, Musik und Geräusche

### Editieren
- ★ Karten malen: Boden, Objekte und Überdachung in Ebenen, begehbar oder nicht
- ★ Objekte und NPCs platzieren und ihr Verhalten festlegen
- ★ Gegenstände anlegen
- ★ Jederzeit von der aktuellen Karte aus testen, Rückgängig machen
- ★ Projekt als eine Datei exportieren und importieren
- Eigene Töne importieren; Bilder importieren (offen, da Sprites im Spiel gemalt werden)
- Übersicht: Wo wird ein Merker oder Gegenstand gesetzt, wo abgefragt?

### Sprites
Vorgabe des Auftraggebers: Alles Sichtbare besteht aus Sprites, die man im Spiel selbst definiert.

- ★ Sprites in einem Raster malen
- ★ Mit Eigenschaften versehen und danach als Objekt in der Welt verwenden
- Bewegungsanimationen für NPCs und andere Objekte
- Definierbare Bewegungsmuster: laufen (in verschiedene Richtungen), springen, schwimmen und weitere, selbst benannte

Vorschlag zur Ausgestaltung:

| Teil | Inhalt |
|---|---|
| Raster | 16 × 16 Punkte, größere Sprites aus mehreren Feldern; feste Farbpalette je Welt |
| Eigenschaften | fest oder begehbar, aufhebbar, Untergrundart (Land, Wasser …), davor oder dahinter |
| Bewegungsart | Name, Bilder je Richtung (links aus rechts spiegelbar), Tempo, erlaubter Untergrund, Sprungweite |
| Bewegungsablauf | stehen, umherstreifen, Weg ablaufen, Spieler folgen oder meiden |

Die Bewegungsart wechselt passend zum Untergrund: Wer „schwimmen“ kann, betritt Wasser und zeigt dort die Schwimmbilder. Wer es nicht kann, bleibt am Ufer stehen.

### Verhalten: das Kernstück
Jedes Objekt und jeder NPC hat eine oder mehrere **Seiten**. Es gilt die letzte Seite, deren Bedingungen erfüllt sind. Eine Seite besteht aus:

| Teil | Auswahl |
|---|---|
| Bedingung | Merker gesetzt, Zahl erreicht, Gegenstand im Besitz |
| Auslöser | ansprechen, betreten, beim Laden der Karte |
| Befehle | Text, Auswahl, Merker oder Zahl setzen, Gegenstand geben oder nehmen, Karte wechseln, Figur bewegen, Wenn/Sonst, Warten, Ton |

Beispiel Tür: Seite 1 „Verschlossen.“; Seite 2 (Bedingung: Schlüssel im Besitz) öffnet und wechselt die Karte. Das Verhalten wird zusammengeklickt, nicht programmiert.

## Abgrenzung (nicht bauen)
- Kämpfe, Erfahrungspunkte, Ausrüstungswerte (vorerst; die Datenstruktur soll sie später nicht ausschließen)
- Benutzerkonten, Server, Mehrspieler
- Import von RPG-Maker-Projekten oder Spiel-ROMs
- Frei programmierbare Skripte

## Technische Vorgaben
- Läuft im Browser, installierbar, vollständig offline nutzbar.
- TypeScript mit Vite. Spielansicht auf Canvas 2D ohne Spiele-Engine: Kacheln und Dialoge brauchen keine, und Editor und Spiel nutzen denselben Zeichencode. Preis: Bewegung, Kollision und Animation schreiben wir selbst.
- Spiellogik ohne Oberfläche und ohne Uhr, daher ohne Browser testbar.
- Ein Spiel ist reine Daten (JSON plus Bilder und Töne) mit Versionsnummer; ältere Projekte werden beim Öffnen umgewandelt.
- Speicherung lokal in IndexedDB. Browser können lokale Daten löschen, deshalb gehört der Dateiexport zur kleinsten nützlichen Version.
- Das Repository enthält nur frei lizenzierte Grafiken. Material aus Originalspielen bleibt im lokalen Projekt des Nutzers und kommt nie ins Repository.
- Zielgeräte zum Editieren und Spielen (offen; Vorschlag: Editor für PC, Spielen auch auf dem Handy)
- Bewegung (offen; Vorschlag: feldweise)
- Sprites werden im Spiel gemalt. Mitgeliefertes Starterset zum Loslegen und Abwandeln (offen; Vorschlag: ja, klein)
- Veröffentlichung auf GitHub Pages (offen)

## Ausbaustufen
Jede Stufe endet mit etwas Benutzbarem.

1. **M1 Spielbare Geschichte:** Eine mitgelieferte Mini-Geschichte, etwa zehn Minuten kurz: Dorf und Haus, ein NPC mit Auswahl, eine Truhe mit Schlüssel, eine verschlossene Tür, veränderte Dialoge danach, ein Spielstand. Noch ohne Editor, aber vollständig aus Projektdaten gespeist. Beweist Datenformat und Verhaltensmodell.
2. **M2 Karteneditor:** Karten anlegen und malen, Übergänge setzen, sofort testen, Projekt exportieren und importieren.
3. **M3 Verhaltenseditor:** Objekte, NPCs, Gegenstände, Dialoge und Seiten bearbeiten. Ab hier entsteht eine eigene Geschichte ganz ohne Code.
4. **M4 Eigene Grafiken und Töne:** Kachelsätze und Figuren importieren, Musik und Geräusche.
5. **M5 Erzählwerkzeuge:** Zwischensequenzen, Aufgabentagebuch, Merker-Übersicht.
