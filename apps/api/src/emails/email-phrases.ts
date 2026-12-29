import { DEFAULT_EMAIL_PHRASES, emailPhraseEntity } from '@klotilda/domain';
import type { EmailPhrases } from '@klotilda/domain';
import type { ModelReader } from '../models-registry';

/**
 * The admin's wording of the sentences the e-mails add (`EmailPhrase`); the default for a missing
 * or blank row, and for all of them when the rows can't be read (the e-mail still goes out).
 */
export async function resolveEmailPhrases(registry: ModelReader): Promise<EmailPhrases> {
  const rows = await registry
    .get(emailPhraseEntity.config.name)
    .findAll()
    .catch((err: unknown) => {
      console.error("Reading the e-mails' sentences failed, sending the defaults:", err);
      return [];
    });
  const worded = Object.fromEntries(
    rows
      .map((row) => [String(row.get('key')), String(row.get('text'))] as const)
      .filter(([, text]) => text.trim() !== '')
  );
  return { ...DEFAULT_EMAIL_PHRASES, ...worded };
}
