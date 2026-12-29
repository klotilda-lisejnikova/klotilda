/** A bank account as it is stored: where the money goes, and how customers read it. */
export interface AccountNumber {
  iban: string;
  /** `19-2000145399/0800`; the IBAN in groups of four for an account abroad. */
  display: string;
}

const BIC = /^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/;
const CZECH_ACCOUNT = /^(?:(\d{1,6})-)?(\d{2,10})\/(\d{4})$/;
const IBAN = /^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/;
/** `CZ`, the check digits, the bank (4 digits), the prefix (6) and the number (10). */
const CZECH_IBAN = /^CZ\d{2}(\d{4})(\d{6})(\d{10})$/;
const PREFIX_LENGTH = 6;
const NUMBER_LENGTH = 10;
/** The Czech National Bank's weights, from the right; the weighted sum divides by 11. */
const WEIGHTS_FROM_RIGHT = [1, 2, 4, 8, 5, 10, 9, 7, 3, 6];
const CZECH_MODULUS = 11;
const IBAN_MODULUS = 97;
/** What an IBAN's check digits complete to one, past a multiple of 97. */
const IBAN_CHECK_BASE = 98;
/** `A` stands for 10 in an IBAN's checksum, `B` for 11… */
const LETTER_BASE = 36;

/** Whether a prefix or a number passes the banks' own check. */
function passesCzechCheck(digits: string): boolean {
  const sum = [...digits]
    .reverse()
    .reduce((total, digit, index) => total + Number(digit) * (WEIGHTS_FROM_RIGHT[index] ?? 0), 0);
  return sum % CZECH_MODULUS === 0;
}

/** The IBAN's remainder: its first four characters moved to the end, letters as numbers. */
function ibanRemainder(iban: string): number {
  const digits = [...iban.slice(4), ...iban.slice(0, 4)]
    .map((character) => parseInt(character, LETTER_BASE))
    .join('');
  return [...digits].reduce(
    (remainder, digit) => (remainder * 10 + Number(digit)) % IBAN_MODULUS,
    0
  );
}

const withoutLeadingZeros = (digits: string) => digits.replace(/^0+/, '');

/** The account from its parts, once both pass the check; a number of zeros is no account. */
function czechAccount(prefix: string, number: string, bank: string): AccountNumber | undefined {
  const shownPrefix = withoutLeadingZeros(prefix);
  const shownNumber = withoutLeadingZeros(number);
  if (!shownNumber || !passesCzechCheck(prefix) || !passesCzechCheck(number)) return undefined;
  const base = `${bank}${prefix.padStart(PREFIX_LENGTH, '0')}${number.padStart(NUMBER_LENGTH, '0')}`;
  const check = IBAN_CHECK_BASE - ibanRemainder(`CZ00${base}`);
  return {
    iban: `CZ${String(check).padStart(2, '0')}${base}`,
    display: `${shownPrefix && `${shownPrefix}-`}${shownNumber}/${bank}`,
  };
}

/**
 * What the admin typed, as an account: a Czech number (`19-2000145399/0800`) or an IBAN, spaces
 * allowed. `undefined` when it isn't one or its check digits don't fit, which catches a mistyped
 * number. A Czech bank code has no check digit of its own: whoever types it has to compare it.
 */
export function parseAccountNumber(text: string): AccountNumber | undefined {
  const compact = text.replace(/\s+/g, '').toUpperCase();
  const czech = CZECH_ACCOUNT.exec(compact);
  if (czech) return czechAccount(czech[1] ?? '', czech[2] ?? '', czech[3] ?? '');
  if (!IBAN.test(compact) || ibanRemainder(compact) !== 1) return undefined;
  const [, bank, prefix, number] = CZECH_IBAN.exec(compact) ?? [];
  if (bank && prefix && number) return czechAccount(prefix, number, bank);
  if (compact.startsWith('CZ')) return undefined;
  return { iban: compact, display: compact.replace(/(.{4})(?=.)/g, '$1 ') };
}

/** Whether `text` is a bank's BIC, in capitals (`GIBACZPX`). */
export const isBic = (text: string): boolean => BIC.test(text);
