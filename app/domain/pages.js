// Splits a long text into parts that fit into the text box. What fits is up to the caller.

/** from: index of its first character in the whole text. @typedef {{ from: number, text: string }} Page */

/** Where a line may break: also the end of the first line chosen by the user, but not the protected space. */
const SPACE = /[ \t\r\n]/;

/** The last index of a list whose entry passes, -1 if none does; those that pass come first. @param {number} length @param {(index: number) => boolean} passes */
function lastPassing(length, passes) {
  let [low, high] = [-1, length - 1];
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (passes(middle)) low = middle;
    else high = middle - 1;
  }
  return low;
}

/**
 * Breaks at spaces, and a word that is too long alone inside the word. The parts joined give the text without the spaces at the breaks
 * and at both ends. A text that fits stays as it is.
 * @param {string} text
 * @param {(part: string) => boolean} fits a shorter part must fit too; a single character is taken in any case
 * @returns {Page[]} at least one
 */
export function pagesOf(text, fits) {
  if (fits(text)) return [{ from: 0, text }];
  /** Behind the words. */
  const ends = Array.from({ length: text.length }, (_, at) => at + 1).filter(
    (end) => !SPACE.test(text[end - 1]) && (end === text.length || SPACE.test(text[end])),
  );
  /** @type {Page[]} */
  const pages = [];
  // An empty first line stays
  for (let from = text.startsWith('\n') && text.trim() ? 0 : nextWord(text, 0); from < text.length; from = nextWord(text, from)) {
    const left = ends.filter((end) => end > from);
    const word = lastPassing(left.length, (index) => fits(text.slice(from, left[index])));
    const end = word >= 0 ? left[word] : insideWord(text, from, left[0], fits);
    pages.push({ from, text: text.slice(from, end) });
    from = end;
  }
  return pages.length ? pages : [{ from: 0, text: '' }];
}

/** @param {string} text @param {number} from */
function nextWord(text, from) {
  let at = from;
  while (at < text.length && SPACE.test(text[at])) at++;
  return at;
}

/** Never between the two halves of one character. @param {string} text @param {number} from @param {number} end @param {(part: string) => boolean} fits */
function insideWord(text, from, end, fits) {
  const cuts = [];
  let at = from;
  for (const character of text.slice(from, end)) cuts.push((at += character.length));
  return cuts[Math.max(0, lastPassing(cuts.length, (index) => fits(text.slice(from, cuts[index]))))];
}

/** Index of the part with that character, or of the one before the space there. @param {Page[]} pages @param {number} offset */
export const pageAt = (pages, offset) => Math.max(0, pages.findLastIndex(({ from }) => from <= offset));
