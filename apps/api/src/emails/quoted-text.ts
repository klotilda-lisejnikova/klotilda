/** Spaces, line breaks and other control characters. */
const BLANK_RUN = /[\s\p{Cc}]+/gu;
/** A dot, or the ideographic one a domain name may use instead, with something right after it. */
const JOINING_DOT = /([.。])(?=[^\s.。])/gu;

/**
 * A customer's name or address as an e-mail repeats it. Anyone can have the shop e-mail any
 * address, so what they typed stays one line that no mail client turns into a link: every dot gets
 * a space after it (`nám.Míru` reads `nám. Míru`, `evil.com` reads `evil. com`), and a scheme or
 * an address is pulled apart.
 */
export function quoteCustomerText(text: string): string {
  return text
    .normalize('NFKC')
    .replace(JOINING_DOT, '$1 ')
    .replaceAll('://', ': //')
    .replaceAll('@', ' @ ')
    .replace(BLANK_RUN, ' ')
    .trim();
}
