import { describe, expect, it } from 'vitest';
import { bindMessages, bindOneLetterWords } from './czech-typography';

const NBSP = '\u00a0';

describe('bindOneLetterWords', () => {
  it('keeps a one-letter word on the line of the next one', () => {
    expect(bindOneLetterWords('Ručně z Prahy, s láskou')).toBe(
      `Ručně z${NBSP}Prahy, s${NBSP}láskou`
    );
    expect(bindOneLetterWords('V Praze')).toBe(`V${NBSP}Praze`);
  });

  it('binds one-letter words that follow each other', () => {
    expect(bindOneLetterWords('hrnky a v peci')).toBe(`hrnky a${NBSP}v${NBSP}peci`);
  });

  it('finds them after a bracket, a quotation mark and a tag', () => {
    expect(bindOneLetterWords('(v peci) „K moři“ <b>o hlíně</b>')).toBe(
      `(v${NBSP}peci) „K${NBSP}moři“ <b>o${NBSP}hlíně</b>`
    );
  });

  it('leaves the last letter of a longer word and other letters alone', () => {
    const text = 'Káva na stole, bod b je dál, á la carte, 5 kusů';
    expect(bindOneLetterWords(text)).toBe(text);
  });

  it('keeps line breaks', () => {
    expect(bindOneLetterWords('Miska a\nhrnek')).toBe('Miska a\nhrnek');
  });
});

describe('bindMessages', () => {
  it('goes through nested messages and leaves placeholders as they are', () => {
    const messages = {
      shop: { stock: '{count, plural, one {# kus} other {# kusů}} v dílně' },
      title: 'O mně',
    };
    expect(bindMessages(messages)).toEqual({
      shop: { stock: `{count, plural, one {# kus} other {# kusů}} v${NBSP}dílně` },
      title: `O${NBSP}mně`,
    });
    expect(messages.title).toBe('O mně');
  });
});
