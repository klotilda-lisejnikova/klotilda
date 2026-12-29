import { describe, expect, it } from 'vitest';
import { quoteCustomerText } from './quoted-text';

describe('quoteCustomerText', () => {
  it.each([
    ['Jana Nováková', 'Jana Nováková'],
    ['Dlouhá 12/3a, 110 00 Praha', 'Dlouhá 12/3a, 110 00 Praha'],
    ['nám.Míru 5', 'nám. Míru 5'],
    ['17.listopadu 1', '17. listopadu 1'],
    ['tř. 5. května', 'tř. 5. května'],
  ])('leaves %s readable', (typed, quoted) => {
    expect(quoteCustomerText(typed)).toBe(quoted);
  });

  it.each([
    'evil.com',
    'Klotilda-Platba.Store',
    'x.dev/pay',
    'klotilda2.website',
    'klotilda.сайт',
    'www.evil.example',
    'https://evil.example',
    'evil。com',
    'evil．com',
    'evil｡com',
    'evil.\u200Bcom',
    'evil.c\u00ADom',
    '192.168.0.1/x',
    'piste@evil.example',
  ])('leaves no domain, scheme or address in %j', (typed) => {
    const quoted = quoteCustomerText(typed);
    expect(quoted).not.toMatch(/[\p{L}\p{N}][.。][\p{L}\p{N}]/u);
    expect(quoted).not.toContain('://');
    expect(quoted).not.toMatch(/\S@\S/);
  });

  it('keeps the text on one line', () => {
    expect(quoteCustomerText('Dlouhá 1\r\n\r\nVaše objednávka\u2028byla zrušena')).toBe(
      'Dlouhá 1 Vaše objednávka byla zrušena'
    );
  });
});
