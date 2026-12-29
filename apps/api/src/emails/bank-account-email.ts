import type { ShopAccount } from '@klotilda/domain';
import type { EmailContent } from './email-layout';

const formatMoment = (moment: Date) =>
  moment.toLocaleString('cs-CZ', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'Europe/Prague',
  });

/** To everyone who runs the shop: orders are paid to another account from now on. */
export function bankAccountChangedEmail(
  change: { previous: ShopAccount; account: ShopAccount; changedBy: string },
  changedAt: Date
): EmailContent {
  return {
    subject: 'Změnil se účet, na který chodí platby',
    title: 'Změnil se účet pro platby',
    blocks: [
      { kind: 'paragraph', text: 'E-shop odteď posílá zákazníkům nové číslo účtu.' },
      {
        kind: 'facts',
        rows: [
          ['Nový účet', change.account.display],
          ['Původní účet', change.previous.display],
          ['Změna z účtu správce', change.changedBy],
          ['Kdy', formatMoment(changedAt)],
        ],
      },
      {
        kind: 'paragraph',
        text: 'Pokud o změně nevíte, vraťte v administraci v části Platby původní účet a co nejdřív změňte hesla správců.',
      },
    ],
  };
}
