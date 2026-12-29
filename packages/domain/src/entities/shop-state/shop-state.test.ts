import { describe, expect, it } from 'vitest';
import { shopMessageFor } from './index';

describe('A paused shop', () => {
  it('says its message in the page’s language, the Czech one while there is no English', () => {
    const state = { message_cs: 'Do 10. 1. odpočívám.', message_en: ' ' };
    expect(shopMessageFor(state, 'cs')).toBe('Do 10. 1. odpočívám.');
    expect(shopMessageFor(state, 'en')).toBe('Do 10. 1. odpočívám.');
    expect(shopMessageFor({ ...state, message_en: 'On holiday.' }, 'en')).toBe('On holiday.');
    expect(shopMessageFor({ message_cs: null, message_en: null }, 'cs')).toBe('');
  });
});
