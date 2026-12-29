import type {
  EmailPhraseKey,
  EmailPlaceholder,
  EmailTemplateKey,
  LegalDocumentKey,
  LegalPlaceholder,
  OrderAction,
  OrderEvent,
  OrderStatus,
  PaymentKind,
  PaymentStatus,
  ReviewLocale,
  ReviewStatus,
  ShippingKind,
  ShopMode,
  SiteImageKey,
  SiteTextKey,
} from '@klotilda/domain';
import type { BadgeProps } from '@nuxt/ui';

type BadgeColor = NonNullable<BadgeProps['color']>;

export const SHOP_MODE_LABELS: Record<ShopMode, { label: string; description: string }> = {
  open: { label: 'Otevřený', description: 'Zákazníci si můžou prohlížet díla a objednávat.' },
  paused: {
    label: 'Pozastavený',
    description: 'Díla jsou vidět, ale objednat nejde, třeba když máte dovolenou.',
  },
  hidden: {
    label: 'Skrytý',
    description:
      'Web e-shop vůbec neukazuje, jen upoutávku, že se připravuje. Zmizí i obchodní podmínky, na které odkazují e-maily, takže s rozdělanými objednávkami ho radši jen pozastavte.',
  },
};

export const SHIPPING_KIND_LABELS: Record<ShippingKind, string> = {
  delivery: 'Doručení dopravcem',
  pickup: 'Osobní odběr',
};

export const PAYMENT_KIND_LABELS: Record<PaymentKind, string> = {
  bank_transfer: 'Bankovní převod předem',
  cash: 'Hotově při osobním odběru',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pending: 'Čeká na platbu',
  paid: 'Zaplaceno',
  failed: 'Neproběhla',
  refunded: 'Vráceno',
};

export const PAYMENT_STATUS_COLORS: Record<PaymentStatus, BadgeColor> = {
  pending: 'warning',
  paid: 'success',
  failed: 'error',
  refunded: 'neutral',
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  new: 'Nová',
  processing: 'Připravuji',
  ready: 'K vyzvednutí',
  shipped: 'Odesláno',
  delivered: 'Doručeno',
  cancelled: 'Zrušeno',
};

export const ORDER_STATUS_COLORS: Record<OrderStatus, BadgeColor> = {
  new: 'info',
  processing: 'warning',
  ready: 'secondary',
  shipped: 'primary',
  delivered: 'success',
  cancelled: 'neutral',
};

/** What the admin can do with an order: button, icon and what it will do. */
export const ORDER_ACTION_LABELS: Record<OrderAction, string> = {
  'mark-paid': 'Platba dorazila',
  ship: 'Odeslat',
  'ready-for-pickup': 'Připraveno k vyzvednutí',
  'mark-delivered': 'Předáno zákazníkovi',
  'extend-payment': 'Prodloužit splatnost',
  cancel: 'Zrušit objednávku',
  'mark-refunded': 'Peníze vráceny',
};

export const ORDER_ACTION_ICONS: Record<OrderAction, string> = {
  'mark-paid': 'i-lucide-banknote',
  ship: 'i-lucide-truck',
  'ready-for-pickup': 'i-lucide-hand-heart',
  'mark-delivered': 'i-lucide-package-check',
  'extend-payment': 'i-lucide-calendar-plus',
  cancel: 'i-lucide-x',
  'mark-refunded': 'i-lucide-undo-2',
};

export const ORDER_ACTION_HINTS: Record<OrderAction, string> = {
  'mark-paid':
    'Objednávka se označí jako zaplacená a zákazník dostane potvrzení, že platba dorazila.',
  ship: 'Zákazník dostane e-mail, že je zásilka na cestě, s číslem zásilky a odkazem na sledování.',
  'ready-for-pickup':
    'Zákazník dostane e-mail, že si objednávku může vyzvednout. Napište mu, kde a kdy — jinak ho e-mail požádá, ať se ozve.',
  'mark-delivered':
    'Objednávka se uzavře a zákazník dostane poděkování s odkazem, kde může napsat recenzi.',
  'extend-payment':
    'Zákazník má na zaplacení znovu celou lhůtu ode dneška, podle nastavení v Platbách. Žádný e-mail se mu nepošle.',
  cancel: 'Zákazník dostane e-mail o zrušení; zaplacenou objednávku mu slíbí vrátit peníze.',
  'mark-refunded': 'Zákazník dostane e-mail, že jste mu peníze poslali zpět.',
};

/** Actions that would send the customer an e-mail. */
export const NOTIFYING_ACTIONS: readonly OrderAction[] = [
  'mark-paid',
  'ship',
  'ready-for-pickup',
  'mark-delivered',
  'cancel',
  'mark-refunded',
];

export const ORDER_EVENT_LABELS: Record<OrderEvent['type'], string> = {
  placed: 'Objednávka přijata',
  'mark-paid': 'Platba dorazila',
  ship: 'Odesláno',
  'ready-for-pickup': 'Připraveno k vyzvednutí',
  'mark-delivered': 'Předáno zákazníkovi',
  'extend-payment': 'Splatnost prodloužena',
  cancel: 'Zrušeno',
  'mark-refunded': 'Peníze vráceny',
  'payment-overdue': 'Po splatnosti, upozornění pro vás',
  'review-request': 'Znovu poslán odkaz na recenzi',
};

export const EMAIL_OUTCOME_LABELS: Record<NonNullable<OrderEvent['email']>, string> = {
  sent: 'e-mail odešel',
  failed: 'e-mail se nepodařilo odeslat',
  skipped: 'bez e-mailu',
};

export const REVIEW_STATUS_LABELS: Record<ReviewStatus, string> = {
  pending: 'Ke schválení',
  published: 'Zveřejněná',
  hidden: 'Skrytá',
};

/** The language a review was written in, shown when it isn't Czech. */
export const REVIEW_LOCALE_LABELS: Record<ReviewLocale, string> = {
  cs: 'česky',
  en: 'anglicky',
};

/** `USelect` items from a label map, in its order. */
export function toSelectItems<T extends string>(labels: Record<T, string>) {
  return (Object.entries(labels) as [T, string][]).map(([value, label]) => ({ value, label }));
}

/** What each automatic e-mail is, as the "E-maily" page names it. */
export const EMAIL_TEMPLATE_LABELS: Record<EmailTemplateKey, { name: string; when: string }> = {
  'order-received': {
    name: 'Potvrzení objednávky',
    when: 'Zákazníkovi hned po odeslání objednávky, s položkami a údaji k platbě.',
  },
  'new-order': {
    name: 'Nová objednávka (pro vás)',
    when: 'Vám, když přijde objednávka: zákazník, položky a co dál.',
  },
  'mark-paid': { name: 'Platba dorazila', when: 'Zákazníkovi po kliknutí na „Platba dorazila“.' },
  ship: {
    name: 'Zásilka odeslána',
    when: 'Zákazníkovi po kliknutí na „Odeslat“, s číslem a odkazem na sledování zásilky.',
  },
  'ready-for-pickup': {
    name: 'Připraveno k vyzvednutí',
    when: 'Zákazníkovi po kliknutí na „Připraveno k vyzvednutí“.',
  },
  cancel: {
    name: 'Objednávka zrušena',
    when: 'Zákazníkovi po zrušení objednávky, s tím, jak dostane peníze zpět.',
  },
  'mark-delivered': {
    name: 'Předáno, prosba o recenzi',
    when: 'Zákazníkovi po kliknutí na „Předáno zákazníkovi“, s odkazem, kde napíše recenzi.',
  },
  'mark-refunded': { name: 'Peníze vráceny', when: 'Zákazníkovi po kliknutí na „Peníze vráceny“.' },
  'new-review': {
    name: 'Nová recenze (pro vás)',
    when: 'Vám, když zákazník napíše recenzi: hvězdičky a text, ke schválení.',
  },
  'payment-overdue': {
    name: 'Nezaplacená objednávka (pro vás)',
    when: 'Vám, když převod nedorazí do splatnosti. Nezaplacená objednávka se po čase sama zruší, i když tento e-mail vypnete. Lhůty nastavíte v Platbách.',
  },
};

/** When the e-shop adds each sentence to its e-mail. */
export const EMAIL_PHRASE_LABELS: Record<EmailPhraseKey, string> = {
  'order-received.transfer': 'Když se platí převodem',
  'order-received.cash': 'Když se platí hotově',
  'order-received.pickup': 'Když si objednávku vyzvedne',
  'mark-paid.delivery': 'Když se objednávka posílá',
  'mark-paid.pickup': 'Když si objednávku vyzvedne',
  'ready-for-pickup.arrange': 'Když nenapíšete, kde a kdy',
  'cancel.overdue': 'Když se zrušila sama, protože nedorazila platba',
  'cancel.refund-transfer': 'Když byla zaplacená převodem',
  'cancel.refund-cash': 'Když byla zaplacená hotově',
  'cancel.unpaid': 'Když na převod ještě čekala',
  'mark-refunded.transfer': 'Když se peníze vracejí převodem',
};

/** What each placeholder is replaced with, shown beside the text. */
export const EMAIL_PLACEHOLDER_LABELS: Record<EmailPlaceholder, string> = {
  vs: 'variabilní symbol (číslo objednávky)',
  jmeno: 'křestní jméno zákazníka',
  prijmeni: 'příjmení zákazníka',
  castka: 'celková částka, např. 1 299 Kč',
  doprava: 'název dopravy',
  platba: 'název způsobu platby',
  cislo_zasilky: 'číslo zásilky',
};

export const LEGAL_DOCUMENT_LABELS: Record<LegalDocumentKey, { name: string; about: string }> = {
  terms: {
    name: 'Obchodní podmínky',
    about: 'Smlouva se zákazníkem. Zákazník s nimi souhlasí při objednávce.',
  },
  privacy: {
    name: 'Ochrana osobních údajů',
    about: 'Jaké údaje e-shop o zákaznících zpracovává, proč a jak dlouho.',
  },
  withdrawal: {
    name: 'Odstoupení od smlouvy',
    about: 'Vzorový formulář pro vrácení zboží do 14 dnů.',
  },
};

export const LEGAL_PLACEHOLDER_LABELS: Record<LegalPlaceholder, string> = {
  sellerName: 'jméno prodávajícího',
  sellerIco: 'IČO',
  sellerAddress: 'sídlo',
  sellerEmail: 'e-mail prodávajícího',
  sellerPhone: 'telefon (prázdný, není-li vyplněný)',
  sellerRegistration: 'zápis (prázdný, není-li vyplněný)',
  effectiveFrom: 'den, od kterého verze platí',
  paymentDueDays: 'splatnost převodu ve dnech (z nastavení v Platbách)',
  termsPath: 'adresa obchodních podmínek (pro odkaz)',
  privacyPath: 'adresa stránky o osobních údajích',
  withdrawalPath: 'adresa formuláře pro odstoupení',
  complaintsAnchor: 'značka oddílu o reklamacích (#reklamace)',
};

/** How the admin shows a website text: where on the site it is, and how it is typed. */
export interface SiteTextLabel {
  section: string;
  label: string;
  help?: string;
  /** Paragraphs rather than a line. */
  long?: boolean;
}

export const SITE_TEXT_LABELS: Record<SiteTextKey, SiteTextLabel> = {
  'home.hero.headline': { section: 'Úvod', label: 'Hlavní nadpis na úvodní fotce' },
  'home.hero.subtitle': { section: 'Úvod', label: 'Řádek nad nadpisem' },
  'home.about.title': { section: 'O mně', label: 'Nadpis' },
  'home.about.bio1': { section: 'O mně', label: 'První odstavec', long: true },
  'home.about.bio2': {
    section: 'O mně',
    label: 'Druhý odstavec',
    help: 'Nepovinný. Prázdný se na webu nezobrazí.',
    long: true,
  },
  'home.about.bio3': {
    section: 'O mně',
    label: 'Třetí odstavec',
    help: 'Nepovinný. Prázdný se na webu nezobrazí.',
    long: true,
  },
  'home.gallery.subtitle': { section: 'Galerie', label: 'Podtitul' },
  'home.cta.title': {
    section: 'E-shop',
    label: 'Nadpis upoutávky na e-shop',
    help: 'Ukáže se, když je e-shop skrytý nebo v něm není nic skladem.',
  },
  'home.cta.subtitle': {
    section: 'E-shop',
    label: 'Text upoutávky',
    help: 'Je i pod nadpisem „Nově v e-shopu“.',
  },
  'home.cta.soon': {
    section: 'E-shop',
    label: 'Místo tlačítka, dokud je e-shop skrytý',
  },
  'shop.description': {
    section: 'E-shop',
    label: 'Popis e-shopu',
    help: 'Pod nadpisem e-shopu a ve vyhledávačích.',
  },
  'home.contact.subtitle': { section: 'Kontakt', label: 'Podtitul' },
  'home.contact.email': { section: 'Kontakt', label: 'E-mail' },
  'home.contact.instagram': {
    section: 'Kontakt',
    label: 'Instagram',
    help: 'Jméno účtu, např. @klotilda.lisejnikova. Odkaz z něj web složí sám.',
  },
  'footer.tagline': { section: 'Patička', label: 'Text pod jménem' },
  'metadata.title': {
    section: 'Vyhledávače',
    label: 'Název webu',
    help: 'Nadpis ve vyhledávačích a název záložky v prohlížeči.',
  },
  'metadata.description': {
    section: 'Vyhledávače',
    label: 'Popis webu',
    help: 'Text, který ukazují vyhledávače a sociální sítě pod názvem stránky.',
    long: true,
  },
};

/** The home page's photos: where each is, and how the website crops it. */
export const SITE_IMAGE_LABELS: Record<SiteImageKey, { label: string; help: string }> = {
  hero: {
    label: 'Úvodní fotka',
    help: 'Na celou šířku pod hlavním nadpisem. Na počítači se ořízne na šířku, na telefonu skoro do čtverce, takže to hlavní nechte uprostřed.',
  },
  about: { label: 'Fotka u části O mně', help: 'Na webu se ořízne na výšku 4 : 5.' },
  workshop1: { label: 'První fotka z dílny', help: 'Pod textem O mně, oříznutá do čtverce.' },
  workshop2: { label: 'Druhá fotka z dílny', help: 'Vedle první, oříznutá do čtverce.' },
};
