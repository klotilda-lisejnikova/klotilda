import type { Messages } from './entities/site-text';

const NO_BREAK_SPACE = '\u00a0';
/** A one-letter Czech preposition or conjunction standing alone, with the space after it. */
const ONE_LETTER_WORD = /(?<![^\s(„‚"'>])([aikosuvz]) (?=\S)/gi;

/**
 * Czech typography never leaves a one-letter preposition or conjunction at the end of a line:
 * `z Prahy` is kept together by a non-breaking space.
 */
export function bindOneLetterWords(text: string): string {
  return text.replace(ONE_LETTER_WORD, `$1${NO_BREAK_SPACE}`);
}

/** The same in every message of a translation file, as a copy. */
export function bindMessages(messages: Messages): Messages {
  return Object.fromEntries(
    Object.entries(messages).map(([key, message]) => [
      key,
      typeof message === 'string' ? bindOneLetterWords(message) : bindMessages(message),
    ])
  );
}
