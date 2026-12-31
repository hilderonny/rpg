# M7a: Items and bag

## 0. Read first
1. `docs/status.md`, `docs/decisions/README.md`; open 0068, 0073, 0078, 0079, 0082.
2. `docs/architecture/`: `data-model.md`, `objects.md`, `game-view.md`, `design.md`.
3. `plans/M7-mockups/`: `gegenstand.png`, `logik.png`, `eigenschaft.png`, `spiel.png` 1 and 2 (approved, binding); `items.js` for the pictures.
4. Affected files: `app/domain/{game,logic,template,actor,tileset,play,save,file,example}.js`, `app/storage/db.js`, `app/ui/{game-page,game-view,speech-box,logic-block,logic-slots,logic-state,texts,tile-strip,icons}.js`, `styles.css`. New: `app/domain/item.js`, `app/ui/{item-editor,item-state,bag}.js`.
5. Baseline: working tree clean, `npm run check` green.

## 1. Decisions (binding)
| Topic | Decision |
|---|---|
| Items, what they grant, possession is enough, blocks | 0079 |
| Details | 0082 |
| Look | As in the mockups |
| Not in M7a | Bumping, jumping, looks (M7b); using items in the bag; putting on and taking off; items lying on the ground as such (an object with "Gib" does that); prices, weight, limits of the bag |

## 2. Target state

### Data
```js
/** picture: tile of a world tileset. text: as in "say" (0075). initial: number at the beginning. grants: ids of yes/no properties of the player character. @typedef {{ id: string, name: string, picture: Cell|null, text: string, initial: number, grants: string[] }} Item */
/** @typedef {{ id: string, kind: 'give', mode: 'give'|'take', itemId: string|null, count: number }} GiveBlock */
// Game.items: Item[]   Save.party[0].items: Record<string, number>
```
- `MAX_ITEM_COUNT = 99`; a block counts 1 to 99, the bag 0 to 99, both cut off.
- "Falls" on an item: target 'player', `property` = `itemProperty(id)` (`item:<id>`, helper beside `allOf`), type 'number'. `typeFor` knows it; "Setze" does not offer it.
- `item.js`: `createItem`, `addItem`, `editItem`, `duplicateItem`, `moveItem`, `removeItem`, `countItemUses`, `toggleGrant`, `itemsWithTile`, `emptyItems`.
- `removeItem` leaves empty slots in "give" and "if". `removeProperty` takes the property out of `grants` and `countPropertyUses` counts them. `emptyEverywhere`, `lossOf`, `lossText` in the tileset code include pictures of items.
- `playWith` in `actor.js`: a property granted by an item counts as used, so another player character gets it.
- File version 12, database version 11: `addItems` as shared step: `Game.items = []`, party members get `items: {}`.

### Running
- `Play.items: Record<string, number>` begins with `initial`; the save holds only what differs, unknown items are ignored.
- `playerValue(game, play, propertyId)`: true if an item with a count above 0 grants it, else `Play.values`. "Falls" reads only this. "Setze" writes `Play.values` as before.
- "give" with an empty item is skipped. It shows no text by itself.

### Editor
- Area "Gegenstände" between "Figuren" and "Tilesets": list with drag to sort, menu of an entry as for objects (rename, duplicate, delete), picture from the tile strip (all sizes of world tilesets), name, two lines, preview with `SpeechBox`, grants, number at the beginning.
- Grants list the yes/no properties of the player character, nothing else, without a way to add one (0079). Without any: "Lege bei der Spielfigur eine Ja/Nein-Eigenschaft an."
- Block "Gib …" in the supply after "Setze …": `[Gib|Nimm] der Spielfigur [count] [item]`. Without items the slot says "Lege zuerst einen Gegenstand an".
- "Setze" with the mode "um" reads "Ändere … um …"; data unchanged.
- The menu of properties of the player in "Falls" shows items below the properties, with picture. A new "Falls" with an item begins with "mindestens 1".

### Bag (`bag.js`)
- Button "Tasche" beside "‹ Spiele", also in the test run; key I. Hidden while the game has no items. Not while a text, question or passage is open.
- Open: the game stands still like with a text. Window of 4 tiles height above the box, frame and colours from `Game.design`; without a frame the standard look. Items with a count above 0 in the order of the editor, number shown from 2 on. The first is chosen; its text stands in the `SpeechBox`, turned with A as always.
- Arrows and tapping choose. Tasche, I, Escape or A after the last part closes. More items than fit: the window scrolls, the chosen one is always visible.
- Empty bag: "Die Tasche ist leer."
- Whether the bag is open is not stored.

### Example game
- Tiles of `items.js` in the tileset "Gegenstände". Items "Laterne" (grants "hat Licht") and "Schlüssel"; the chest at the fence gives the key, the door of the house takes it. No dead end: whoever has a save from before can still enter the house.

## 3. Steps
1. Data, `item.js`, cleaning, `file.js`, `db.js`, with tests. Commit.
2. "give", "Falls", grants, save, with tests. Commit.
3. Area "Gegenstände", blocks.
4. Bag, example game, `npm run precache`.
5. Try it as a hurried user: open the bag while walking, during a text, with a held direction; take more than there is; delete an item that blocks use; delete a granted property; star another character; 60 items on a phone in both orientations; reload with an open bag.
6. Review with a subagent (0007).

## 4. Tests
- `item`: editing, uses, cleaning after deleting an item, property, tile, tileset.
- `play`: give, take below zero, limit 99; grant on and off, two items granting the same, own value after the item is gone; "Falls" on items.
- `save`: counts survive, unknown item, changed `initial`.
- `file`: round trip, version 11 becomes 12, `breakages` for items, grants of a missing or numeric property, "give".
- `actor`: another player character keeps granted properties.
- `example`: key and door can be played to the end.

## 5. Docs
- `docs/architecture/`: `data-model.md`, `objects.md` (limit: move the running of items to a new `items.md`), `game-view.md`, index. `docs/glossary.md`: Gegenstand, Tasche. `README.md`, `docs/status.md`.
- Own assumptions: one new file in `docs/decisions/`.

## 6. Acceptance
- [ ] `npm run check` green
- [ ] Checked in the running app at 1440x900, 390x844 and 844x390, matches the mockups
- [ ] Chest, door and cave entrance of the mockups can be built by hand
- [ ] A save and a game file from before M7a still work
- [ ] Docs and `docs/status.md` updated in the same commit
