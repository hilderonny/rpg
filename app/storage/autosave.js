// Collects changes and writes the newest state of each record after a short pause.

/**
 * @template {{ id: string }} T
 * @param {(record: T) => Promise<void>} write
 * @param {(error: unknown) => void} onError
 * @param {number} [delay] milliseconds
 */
export function createAutosave(write, onError, delay = 500) {
  /** @type {Map<string, T>} */
  const waiting = new Map();
  /** @type {Map<string, T>} */
  const writing = new Map();
  /** @type {ReturnType<typeof setTimeout>|undefined} */
  let timer;

  async function flush() {
    clearTimeout(timer);
    const records = [...waiting.values()];
    waiting.clear();
    await Promise.all(records.map(writeOne));
  }

  /** A failed record waits again, unless it was cancelled or changed meanwhile. @param {T} record */
  async function writeOne(record) {
    writing.set(record.id, record);
    try {
      await write(record);
    } catch (error) {
      if (writing.get(record.id) === record && !waiting.has(record.id)) waiting.set(record.id, record);
      onError(error);
    }
    if (writing.get(record.id) === record) writing.delete(record.id);
  }

  return {
    /** @param {T} record */
    schedule(record) {
      waiting.set(record.id, record);
      clearTimeout(timer);
      timer = setTimeout(flush, delay);
    },
    /** Forgets a waiting change, because the record is deleted or replaced. @param {string} id */
    cancel(id) {
      waiting.delete(id);
      writing.delete(id);
    },
    hasUnsaved: () => waiting.size > 0,
    /** Writes everything that waits, now. */
    flush,
  };
}
