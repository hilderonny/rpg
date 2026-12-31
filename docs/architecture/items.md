# Items and bag

| File in `app/` | Content |
|---|---|
| `domain/item.js` | items: editing, uses, cleaning, what is granted, content of the bag |
| `ui/item-state.js`, `item-editor.js` | area "Gegenstände" |
| `ui/bag.js` | `BagWindow`: the window above the text box |

## Properties from items (0079)
- `Play.items` counts what the player has. `playerValue` in `play.js` is the only way to read a property of the player: true while an item there grants it, else `Play.values`.
- "Setze" writes `Play.values` and compares with it, never with the granted value. So the own value shows again when the item is gone.
- "Falls" reads the number of an item through the property `item:<id>`. `typeFor` knows it, "Setze" does not offer it.
- The bag belongs to the game, not to a character: it works without one and stays when another one is played. `playWith` gives the new one the granted properties it lacks.
- `Save.party[0].items` holds only numbers that differ from `initial`.

## Deleting
- An item: `removeItem` empties the slots of "Gib" and "Falls". A property: `withoutGrants` takes it out of the items. Every dialog that deletes says so (`countItemUses`, `countPropertyUses`, `usesOfActor`).
- A tile or tileset: `emptyItems`, called with the pictures of objects.

## Bag
- `GameView.bag` is the list made when opening, null when closed. While it is open `advancePlay` is not called, so the list cannot become outdated and nothing of it reaches the save.
- `shown` is what the text box gets: the text of the chosen item, else what the game says. So parts, A and closing work as with every text; `done` closes the bag.
- `BagWindow` sits in the slot of `SpeechBox`, which gives it width and frame.
- Arrows go to `BagWindow.move`, never to `controls`. A direction still held from walking repeats its key: it must not choose.
- Presses inside `.bag` choose or scroll and do not turn the text.
- `CHOICES` in `game-view.js` names buttons on which Space and Enter stay the button A.
