// Local storage in IndexedDB. The origin is shared with other projects, so names start with "hilderonny-rpg".

/** @typedef {import('../domain/game.js').Game} Game */
/** @typedef {import('../domain/game.js').Save} Save */
/** @typedef {{ id: string, game: Game, modifiedAt: number, exportedAt: number|null }} GameRecord  local only */

const NAME = 'hilderonny-rpg';
const VERSION = 1;

/** @param {IDBRequest} request @returns {Promise<any>} */
const result = (request) =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

/** @param {IDBTransaction} transaction @returns {Promise<void>} */
const finished = (transaction) =>
  new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
  });

/**
 * @param {() => GameRecord} createFirst record that a new database starts with
 */
export async function openDatabase(createFirst) {
  const request = indexedDB.open(NAME, VERSION);
  request.onupgradeneeded = () => {
    const games = request.result.createObjectStore('games', { keyPath: 'id' });
    request.result.createObjectStore('saves', { keyPath: 'id' }).createIndex('gameId', 'gameId');
    games.add(createFirst());
  };
  /** @type {IDBDatabase} */
  const db = await result(request);
  db.onversionchange = () => db.close();

  return {
    /** @returns {Promise<GameRecord[]>} */
    loadGames: () => result(db.transaction('games').objectStore('games').getAll()),

    /** @param {string} gameId @returns {Promise<Save[]>} */
    loadSaves: (gameId) => result(db.transaction('saves').objectStore('saves').index('gameId').getAll(gameId)),

    /** Stores the game only. @param {GameRecord} record */
    putGame(record) {
      const transaction = db.transaction('games', 'readwrite');
      transaction.objectStore('games').put(record);
      transaction.commit(); // else the browser drops it when the page closes right now
      return finished(transaction);
    },

    /** Stores the game and replaces all its saves. @param {GameRecord} record @param {Save[]} saves */
    putGameWithSaves(record, saves) {
      const transaction = db.transaction(['games', 'saves'], 'readwrite');
      const done = finished(transaction);
      transaction.objectStore('games').put(record);
      deleteSaves(transaction, record.id, (store) => saves.forEach((save) => store.put(save)));
      return done;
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
