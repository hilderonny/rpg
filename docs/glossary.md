# Glossary

German domain term ↔ identifier ↔ UI label. Add a row whenever a new domain term gets an identifier.

| German term | Identifier | UI label | Meaning |
|---|---|---|---|
| Spiel | `Game` | Spiel | Everything built in the editor; exported with its saves |
| Spielstand | `Save` | Spielstand, Weiterspielen | Progress of a game, one per game, stored while playing and testing |
| Merkpunkt | `Save.mark` | Merken, Merkpunkte, Zurückholen | Kept state to which the test run can return, made by the user or automatically |
| Tileset | `Tileset` | Tileset | Ordered list of painted tiles for worlds or characters |
| Welt | `World` | Welt | One map of tiles; connected by portals |
| Feld | `Cell` | Feld | One grid position in a world; in a layer: its tile and animation |
| Figur | `Actor` | Figur | Player character or NPC |
| Spielfigur | `playerId` | Spielfigur, Stern | The character that the user plays |
| Aussehen | `Look`, `Play.look` | Aussehen, zum Beispiel „Gehen“, „Schwimmen“ | Named set of directions of a character with its own pace |
| Im Stehen animieren | `Look.movesStanding` | auch im Stehen animieren | The animation of a look also runs without movement |
| Tempo | `Look.stepTime` | Tempo, „Ein Schritt dauert“ | Time per cell while the player steers |
| Blickrichtung | `Look.directions`, `Direction` | Nach oben, Nach links, … | Tile and animation of a character per direction |
| Vorlage | `Template` | Vorlage | An object or a character as built in its editor |
| Objekt | `Thing` | Objekt | Door, button, chest: picture, properties and logic as a template |
| Gesetztes Objekt, gesetzte Figur | `Placed` | Name, zum Beispiel „Tür 1“, „Fischer“ | An object or a character on a cell of a world |
| Eigenschaft | `Property`, `isWalkable`, `facing`, `isVisible` | Eigenschaft, begehbar, Blickrichtung, sichtbar | Value of an object that logic reads and sets |
| Logik | `Rule` | Logik, „Wenn …“ | A trigger with its blocks |
| Block | `Block` | Falls, Setze, Zeige, Frage, Gib, Nimm, Bewege, Lass darauf, Warte, Öffne Welt | One instruction |
| Frage, Antwort | `AskBlock`, `Answer` | Frage, Antwort | Text with one to four answers, each with its own blocks |
| Eigenschaft der Spielfigur | `Play.values`, target `player` | Spielfigur | Memory of the story, known in every world |
| Gegenstand | `Item` | Gegenstand | Something the player character can have; sets properties to "ja" |
| Tasche | `Play.items`, `bagOf` | Tasche | What the player character has, with numbers |
| Portal | `GotoBlock`, `Passage` | Öffne Welt, Ziel wählen | Block that puts the player into a cell of a world |
| Design | `Design` | Design | Look of the dialogues and buttons of a game: frame, colours, font, tiles |
| Rahmen | `Design.frame` | Rahmen, Standardrahmen | Nine tiles around dialogues and answers |
| Tasten | `Design.buttons` | Tasten | Buttons on the screen: cross, A, bag |
| Hervorhebung | `markSlot` | Hervorhebung | Colour of the chosen answer |
| Teil | `Page` | – | What a dialogue shows at once of a text that does not fit |
| Auslöser | `Trigger` | angesprochen, angestoßen, betreten, verlassen, sich ändert, Immer wieder | What starts a rule; `repeat`: by itself, again and again |
| Anstoßen | `bump`, `AdmitBlock` | angestoßen, „Lass die Spielfigur darauf“ | Player wants onto an object that is not walkable; its rule may let it in |
| Springen | `MoveBlock.manner` | gehend, springend | Movement over everything, drawn flat (0087); only the goal must be free |
| Palette | `palette` | Farbe | 64 colours of a game |
| Ebene | `Layer` | Ebene | One of the stacked tile maps of a world |
| Begehbarkeit | `blocked` | Begehbarkeit | Per cell of a world: walkable or blocked |
| Testlauf | `isTest` | Testen, Testlauf | Playing the working copy from the editor, with the save |
| Startpunkt | `start` | Startpunkt, Fahne | World, cell and facing where game and test run begin |
| Geräusch | `Sound` | Geräusch, Spiele Geräusch | Short sound made from a few numbers |
| Musik | `Song` | Musik, Musik dieser Welt, Spiele Musik | Imported MIDI file, played in a loop |
| Vorlage (Klang) | `PRESETS` | Vorlagen | Beginning for an own sound, not a template of objects |
| Handbuch | `app/handbuch/`, `GROUPS` | Handbuch, ? | User manual of the editor |
