import { describe, expect, it } from 'vitest';
import {
  fillLegalText,
  formatCzechDate,
  isLegalVersion,
  legalSellerSnapshot,
  legalTextFor,
  legalTextProblems,
  legalDraftProblems,
  namesPaymentDueDays,
  nextLegalVersion,
  pragueDate,
} from './index';

const SELLER = {
  name: 'Klotilda',
  ico: '87654321',
  address: 'Dlouhá 1, Praha',
  email: 'a@b.cz',
  phone: null,
  registration: null,
};

describe('Legal document versions', () => {
  it("name a version by Prague's date, whatever the server's zone", () => {
    expect(pragueDate(new Date('2026-11-01T22:59:00Z'))).toBe('2026-11-01');
    expect(pragueDate(new Date('2026-11-01T23:30:00Z'))).toBe('2026-11-02');
    // Summer time: Prague is two hours ahead.
    expect(pragueDate(new Date('2026-07-01T21:59:00Z'))).toBe('2026-07-01');
    expect(pragueDate(new Date('2026-07-01T22:00:00Z'))).toBe('2026-07-02');
    // The night the clocks go forward.
    expect(pragueDate(new Date('2027-03-28T00:30:00Z'))).toBe('2027-03-28');
  });

  it('number a second version the same day, and never date one before an earlier', () => {
    expect(nextLegalVersion('2026-12-01', ['2026-11-02'])).toBe('2026-12-01');
    expect(nextLegalVersion('2026-12-01', ['2026-12-01'])).toBe('2026-12-01-2');
    expect(nextLegalVersion('2026-12-01', ['2026-12-01', '2026-12-01-2'])).toBe('2026-12-01-3');
    expect(nextLegalVersion('2026-11-01', ['2026-11-02'])).toBe('2026-11-02-2');
  });

  it('name versions so a URL segment can carry them', () => {
    for (const taken of [[], ['2026-12-01'], ['2026-12-01', '2026-12-01-2']]) {
      expect(isLegalVersion(nextLegalVersion('2026-12-01', taken))).toBe(true);
    }
    for (const bad of ['2026-12-01.2', '2026-12-01-1', '2026-12-01-02', '../x', '2026-12-1']) {
      expect(isLegalVersion(bad)).toBe(false);
    }
  });

  it('fill the seller, the date and the paths', () => {
    expect(
      fillLegalText(
        '{{sellerName}}, IČO {{sellerIco}}, od {{effectiveFrom}}, [x]({{termsPath}}) {{sellerPhone}}|',
        { seller: SELLER, effectiveFrom: '2026-11-02-2', paymentDueDays: null }
      )
    ).toBe('Klotilda, IČO 87654321, od 2. 11. 2026, [x](/obchodni-podminky) |');
    expect(formatCzechDate('2026-01-09')).toBe('9. 1. 2026');
  });

  it('fill the days to pay, and know the texts that name them', () => {
    const text = 'Cena je splatná do {{ paymentDueDays }} dnů.';
    const version = { seller: SELLER, effectiveFrom: '2026-12-29', paymentDueDays: 14 };
    expect(fillLegalText(text, version)).toBe('Cena je splatná do 14 dnů.');
    expect(namesPaymentDueDays(text)).toBe(true);
    expect(namesPaymentDueDays('Cena je splatná do 7 dnů, {{sellerName}}.')).toBe(false);
    expect(legalTextProblems('privacy', text)).toEqual([]);
  });

  it('take the days to pay from the settings in both languages or in neither', () => {
    const named = 'Splatnost {{paymentDueDays}}.';
    const drafts = (body_cs: string, body_en: string | null) =>
      legalDraftProblems('privacy', { body_cs, body_en });
    expect(drafts(named, named)).toEqual([]);
    expect(drafts(named, null)).toEqual([]);
    expect(drafts('Splatnost 7.', 'Due in 7.')).toEqual([]);
    const mixed = ['Značka {{paymentDueDays}} musí být v obou jazycích, nebo v žádném.'];
    expect(drafts(named, 'Due in 7.')).toEqual(mixed);
    expect(drafts('Splatnost 7.', named)).toEqual(mixed);
    expect(drafts('Text', '{{vs}}')).toEqual(['Anglický text: Neznámá značka {{vs}}']);
  });

  it('refuse unknown and broken placeholders, and terms without the complaints heading', () => {
    expect(legalTextProblems('privacy', 'Text {{sellerName}}.')).toEqual([]);
    expect(legalTextProblems('privacy', ' \n ')).toEqual(['Text je prázdný.']);
    expect(legalTextProblems('terms', '## Reklamace {#{{complaintsAnchor}}}\n\nText')).toEqual([]);
    expect(legalTextProblems('terms', '## Reklamace {#reklamace}')).toEqual([]);
    const problems = legalTextProblems('terms', 'Text {{vs}} a {{sellerName}');
    expect(problems).toHaveLength(3);
    expect(problems[0]).toContain('{{vs}}');
    expect(problems[2]).toContain('{#reklamace}');
  });

  it("keep the seller's row with an empty optional detail as none", () => {
    const row = { ...SELLER, phone: '', registration: 'OSVČ', complete: false };
    expect(legalSellerSnapshot(row)).toEqual({ ...SELLER, registration: 'OSVČ', complete: false });
  });

  it('show the English page the Czech text while it has none', () => {
    expect(legalTextFor({ body_cs: 'cs', body_en: 'en' }, 'en')).toEqual({
      text: 'en',
      czechOnly: false,
    });
    expect(legalTextFor({ body_cs: 'cs', body_en: '  ' }, 'en')).toEqual({
      text: 'cs',
      czechOnly: true,
    });
    expect(legalTextFor({ body_cs: 'cs', body_en: 'en' }, 'cs')).toEqual({
      text: 'cs',
      czechOnly: false,
    });
  });
});
