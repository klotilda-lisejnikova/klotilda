import { describe, expect, it } from 'vitest';
import { isBic, parseAccountNumber } from './index';

describe('Bank account numbers', () => {
  it('turn a Czech number into its IBAN, spaces and leading zeros aside', () => {
    const account = { iban: 'CZ6508000000192000145399', display: '19-2000145399/0800' };
    expect(parseAccountNumber('19-2000145399/0800')).toEqual(account);
    expect(parseAccountNumber(' 000019 - 2000145399 / 0800 ')).toEqual(account);
    expect(parseAccountNumber('cz65 0800 0000 1920 0014 5399')).toEqual(account);
  });

  it('read a number without a prefix', () => {
    expect(parseAccountNumber('2000145399/0800')).toMatchObject({ display: '2000145399/0800' });
    expect(parseAccountNumber('000000-2000145399/0800')?.display).toBe('2000145399/0800');
  });

  it('take an account abroad by its IBAN, shown in groups', () => {
    expect(parseAccountNumber('DE89370400440532013000')).toEqual({
      iban: 'DE89370400440532013000',
      display: 'DE89 3704 0044 0532 0130 00',
    });
  });

  it('refuse a typo in any part', () => {
    for (const typo of [
      '19-2000145398/0800', // the number's check digit
      '18-2000145399/0800', // the prefix's
      '2000145399/080', // a bank code of three digits
      '0000000000/0800', // no account
      '2000145399', // no bank
      'CZ6608000000192000145399', // the IBAN's check digits
      'CZ650800000019200014539', // a digit short
      'DE89370400440532013001',
      '',
    ]) {
      expect(parseAccountNumber(typo), typo).toBeUndefined();
    }
  });

  it('refuse a Czech IBAN whose account number fails the banks’ check', () => {
    // Valid check digits around an account no bank could have given out.
    expect(parseAccountNumber('CZ9208000000192000145398')).toBeUndefined();
  });

  it('tell a BIC', () => {
    expect(['GIBACZPX', 'GIBACZPXXXX'].map(isBic)).toEqual([true, true]);
    expect(['GIBACZP', 'gibaczpx', '12345678', 'GIBACZPXX'].some(isBic)).toBe(false);
  });
});
