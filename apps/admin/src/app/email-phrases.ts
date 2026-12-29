import { computed } from 'vue';
import { useQuery } from '@tanstack/vue-query';
import type { EmailPhrase, EmailPhraseKey } from '@klotilda/domain';
import { services } from './api';

export const EMAIL_PHRASES_QUERY_KEY = ['email-phrases'];
const LIST_LIMIT = 50;

/** Every sentence the e-shop adds to its e-mails, by its key. */
export function useEmailPhrases() {
  const query = useQuery({
    queryKey: EMAIL_PHRASES_QUERY_KEY,
    queryFn: async (): Promise<EmailPhrase[]> =>
      (await services.emailPhrases.getAll({ limit: LIST_LIMIT })).data,
  });
  const byKey = computed(
    () =>
      new Map(query.data.value?.map((phrase) => [phrase.key, phrase])) as Map<
        EmailPhraseKey,
        EmailPhrase
      >
  );
  return { ...query, byKey };
}
