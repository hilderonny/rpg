// Local storage in IndexedDB. The origin is shared with other projects, so names start with "hilderonny-rpg".
import {
  addActorLogic, addActors, addButtons, addDesign, addFollows, addItems, addLooks, addManner, addMark, addOrigins, addPartyItems, addPartyValues, addRanges, addRepeats, addSavedSong, addSounds, addStanding, addStartFacing, addThings, addWorlds,
} from '../domain/file.js';

/** @typedef {import('../domain/game.js').Game} Game */
/** @typedef {import('../domain/game.js').Save} Save */
/** @typedef {{ id: string, game: Game, modifiedAt: number, exportedAt: number|null }} GameRecord  local only */

const NAME = 'hilderonny-rpg';
const VERSION = 17;

/** @param {IDBRequest} request @returns {Promise<any>} */
const result = (request) =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

/** @param {((content: any) => any)[]} steps @param {any} content */
const applied = (steps, content) => steps.reduce((now, step) => step(now), content);

/** @param {IDBTransaction} transaction @returns {Promise<void>} */
const finished = (transaction) =>
  new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
  });

/**
 * @param {() => GameRecord} createFirst the example game: a new database starts with it, an untouched older one is replaced
 */
export async function openDatabase(createFirst) {
  const request = indexedDB.open(NAME, VERSION);
  request.onupgradeneeded = ({ oldVersion }) => {
    if (oldVersion === 0) {
      const games = request.result.createObjectStore('games', { keyPath: 'id' });
      request.result.createObjectStore('saves', { keyPath: 'id' }).createIndex('gameId', 'gameId');
      games.add(createFirst());
      return;
    }
    const saves = /** @type {IDBTransaction} */ (request.transaction).objectStore('saves');
    if (oldVersion < 5) saves.clear(); // they had no content
    // Versions 9, 10, 13 and 14 changed nothing in saves
    else saves.openCursor().onsuccess = ({ target }) => {
      const cursor = target.result;
      if (!cursor) return;
      cursor.update(applied([addFollows, addRepeats, addPartyValues, (now) => now, (now) => now, addPartyItems, addManner, (now) => now, (now) => now, addSavedSong, addMark, (now) => now].slice(oldVersion - 5), cursor.value));
      cursor.continue();
    };
    // Versions 6, 8 and 16 changed nothing in games
    const upgrade = (game) => applied([addWorlds, addActors, addThings, addOrigins, (now) => now, addActorLogic, (now) => now, addStartFacing, addDesign, addItems, addLooks, addStanding, addButtons, addSounds, (now) => now, addRanges].slice(oldVersion - 1), game);
    const example = createFirst();
    const games = /** @type {IDBTransaction} */ (request.transaction).objectStore('games');
    games.openCursor().onsuccess = ({ target }) => {
      const cursor = target.result;
      if (!cursor) return;
      const record = cursor.value;
      const isUntouched = record.id === example.id && record.modifiedAt === 0;
      cursor.update(isUntouched ? { ...example, exportedAt: record.exportedAt } : { ...record, game: upgrade(record.game) });
      cursor.continue();
    };
  };
  /** @type {IDBDatabase} */
  const db = await result(request);
  db.onversionchange = () => db.close();

  return {
    /** @returns {Promise<GameRecord[]>} */
    loadGames: () => result(db.transaction('games').objectStore('games').getAll()),

    /** @returns {Promise<Save[]>} of all games */
    loadAllSaves: () => result(db.transaction('saves').objectStore('saves').getAll()),

    /** @param {string} gameId @returns {Promise<Save[]>} */
    loadSaves: (gameId) => result(db.transaction('saves').objectStore('saves').index('gameId').getAll(gameId)),

    /**
     * Changes what is stored right now, whatever other windows have done.
     * @param {string} id
     * @param {(stored: GameRecord|undefined) => GameRecord|null} update null: leave it
     * @returns {Promise<GameRecord|null>} what was written
     */
    async updateGame(id, update) {
      const transaction = db.transaction('games', 'readwrite');
      const done = finished(transaction);
      const store = transaction.objectStore('games');
      /** @type {GameRecord|null} */
      let next = null;
      const request = store.get(id);
      request.onsuccess = () => {
        next = update(request.result);
        if (next) store.put(next);
        transaction.commit(); // else the browser drops it when the page closes right now
      };
      await done;
      return next;
    },

    /** Stores the game and replaces all its saves. @param {GameRecord} record @param {Save[]} saves */
    putGameWithSaves(record, saves) {
      const transaction = db.transaction(['games', 'saves'], 'readwrite');
      const done = finished(transaction);
      transaction.objectStore('games').put(record);
      deleteSaves(transaction, record.id, (store) => saves.forEach((save) => store.put(save)));
      return done;
    },

    /** Asks for nothing first: when the page closes, no answer would come any more and the write would be lost. @param {Save} save */
    putSave(save) {
      const transaction = db.transaction('saves', 'readwrite');
      const done = finished(transaction);
      transaction.objectStore('saves').put(save);
      transaction.commit(); // as in updateGame
      return done;
    },

    /** In one go, so that nothing gets lost in between. @param {Save[]} added @param {string[]} removed ids */
    changeSaves(added, removed) {
      const transaction = db.transaction('saves', 'readwrite');
      const done = finished(transaction);
      const store = transaction.objectStore('saves');
      added.forEach((save) => store.put(save));
      removed.forEach((id) => store.delete(id));
      transaction.commit();
      return done;
    },

    /** @param {string} gameId */
    deleteSaves(gameId) {
      const transaction = db.transaction('saves', 'readwrite');
      deleteSaves(transaction, gameId);
      return finished(transaction);
    },

    /** Deletes the game and its saves. @param {string} id */
    deleteGame(id) {
      const transaction = db.transaction(['games', 'saves'], 'readwrite');
      transaction.objectStore('games').delete(id);
      deleteSaves(transaction, id);
      return finished(transaction);
    },
  };
}

/**
 * @param {IDBTransaction} transaction
 * @param {string} gameId
 * @param {(store: IDBObjectStore) => void} [then]
 */
function deleteSaves(transaction, gameId, then) {
  const store = transaction.objectStore('saves');
  const request = store.index('gameId').getAllKeys(gameId);
  request.onsuccess = () => {
    request.result.forEach((key) => store.delete(key));
    then?.(store);
  };
}
