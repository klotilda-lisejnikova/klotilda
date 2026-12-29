import { createVerifyToken, validateFields, ValidationError } from '@eleansphere/be-core';
import type { ProjectPlugin } from '@eleansphere/be-core';
import {
  addDays,
  EMAIL_TEMPLATE_KEYS,
  EMAIL_TEMPLATE_PREVIEW_ROUTE,
  emailPhraseFields,
  emailTemplateFields,
  isEmailPhraseKey,
  pragueDate,
} from '@klotilda/domain';
import type {
  EmailPhraseKey,
  EmailPhrases,
  EmailPreview,
  EmailPreviewRequest,
  EmailTemplateKey,
  OrderRules,
  ShopAccount,
} from '@klotilda/domain';
import type { ValidationIssue } from '@eleansphere/schema';
import { resolveBankAccount } from '../bank-account/bank-account';
import { asyncHandler } from '../http/async-handler';
import type { ModelRegistry } from '../models-registry';
import { resolveOrderRules } from '../orders/order-settings';
import { reviewLinkExpiry, reviewPageUrl } from '../reviews/review-link';
import { resolveSellerLine } from '../seller/seller';
import { renderEmail } from './email-layout';
import type { EmailContent } from './email-layout';
import { resolveEmailPhrases } from './email-phrases';
import {
  fillPhrase,
  newOrderEmail,
  newReviewEmail,
  orderActionEmail,
  orderReceivedEmail,
  paymentOverdueEmail,
} from './order-emails';
import type { ActionDetails, PlacedOrder } from './order-emails';

export interface EmailPreviewPluginOptions {
  registry: ModelRegistry;
  jwtSecret: string;
  /** The account in use until the admin sets one. */
  bankAccount: ShopAccount;
  siteUrl: string;
}

/** What decides which sentences an order's e-mails hold. */
interface SampleCase {
  pickup: boolean;
  cash: boolean;
  paid: boolean;
}

const BY_POST: SampleCase = { pickup: false, cash: false, paid: false };
const PICKED_UP: SampleCase = { pickup: true, cash: false, paid: false };
const PAID_IN_CASH: SampleCase = { pickup: true, cash: true, paid: false };

/** An order whose e-mail holds the sentence. */
const PHRASE_CASES: Record<EmailPhraseKey, SampleCase> = {
  'order-received.transfer': BY_POST,
  'order-received.cash': PAID_IN_CASH,
  'order-received.pickup': PICKED_UP,
  'mark-paid.delivery': BY_POST,
  'mark-paid.pickup': PICKED_UP,
  'ready-for-pickup.arrange': PAID_IN_CASH,
  'cancel.overdue': BY_POST,
  'cancel.refund-transfer': { ...BY_POST, paid: true },
  'cancel.refund-cash': { ...PAID_IN_CASH, paid: true },
  'cancel.unpaid': BY_POST,
  'mark-refunded.transfer': { ...BY_POST, paid: true },
};

/** The usual order of an e-mail shown without a sentence picked. */
const TEMPLATE_CASES: Partial<Record<EmailTemplateKey, SampleCase>> = {
  'ready-for-pickup': PAID_IN_CASH,
  cancel: { ...BY_POST, paid: true },
  'mark-refunded': { ...BY_POST, paid: true },
};

const sampleCase = ({ key, shownPhrase }: EmailPreviewRequest): SampleCase =>
  shownPhrase ? PHRASE_CASES[shownPhrase] : (TEMPLATE_CASES[key] ?? BY_POST);

/** An order to show the e-mails on: delivered or picked up, paid by transfer or in cash. */
function sampleOrder(
  { pickup, cash, paid }: SampleCase,
  { paymentDueDays }: OrderRules
): PlacedOrder {
  return {
    id: 'ord_sample',
    customerFirstName: 'Jana',
    customerLastName: 'Nováková',
    customerEmail: 'jana@example.cz',
    ...(!pickup && { street: 'Dlouhá 1', city: 'Praha', zip: '110 00' }),
    shippingName: pickup ? 'Osobní odběr v Praze' : 'Zásilkovna',
    shippingKind: pickup ? 'pickup' : 'delivery',
    shippingPrice: pickup ? 0 : 99,
    paymentName: cash ? 'Hotově při převzetí' : 'Bankovní převod',
    paymentKind: cash ? 'cash' : 'bank_transfer',
    paymentFee: 0,
    totalAmount: pickup ? 1200 : 1299,
    variableSymbol: '2611011234',
    paymentStatus: paid ? 'paid' : 'pending',
    paymentDueAt: cash ? null : addDays(new Date(), paymentDueDays),
    items: [{ productId: 'prod_sample', name: 'Váza s modrou glazurou', price: 1200, quantity: 1 }],
    termsVersion: pragueDate(new Date()),
  };
}

/** What an action adds to the sample order; the review link leads nowhere real. */
function sampleDetails(siteUrl: string, { reviewLinkDays }: OrderRules): ActionDetails {
  return {
    trackingNumber: 'Z 1234567890',
    trackingUrl: 'https://tracking.packeta.com/cs/?id=Z%201234567890',
    reviewUrl: reviewPageUrl(siteUrl, 'ukazka'),
    reviewUrlExpiresAt: reviewLinkExpiry(reviewLinkDays, new Date()),
  };
}

const SAMPLE_REVIEW = {
  rating: 5,
  authorName: 'Jana N.',
  body: 'Váza je ještě krásnější než na fotce a přišla skvěle zabalená. Děkuji!',
};

/** The sentences sent along, each by the field rules of its row; `issues` gets what is wrong. */
function readPhrases(sent: unknown, issues: ValidationIssue[]): Partial<EmailPhrases> {
  if (sent === undefined) return {};
  if (!sent || typeof sent !== 'object' || Array.isArray(sent)) {
    issues.push({ path: 'phrases', code: 'type', params: {} });
    return {};
  }
  const phrases = sent as Record<string, unknown>;
  for (const [key, text] of Object.entries(phrases)) {
    const path = `phrases.${key}`;
    if (!isEmailPhraseKey(key)) {
      issues.push({ path, code: 'enum', params: {} });
      continue;
    }
    const wrong = validateFields({ text: emailPhraseFields.text }, { text }, { mode: 'create' });
    issues.push(...wrong.map((issue) => ({ ...issue, path })));
  }
  return phrases;
}

/** The body checked: a known key, the texts and the sentences by their own field rules. */
function readPreviewRequest(body: unknown): EmailPreviewRequest {
  const request = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const { key, phrases: sentPhrases, shownPhrase, ...texts } = request;
  // The key is not one of the texts (it is read-only on the row): checked on its own.
  const issues = validateFields(emailTemplateFields, texts, { mode: 'patch' });
  if (!(EMAIL_TEMPLATE_KEYS as readonly unknown[]).includes(key)) {
    issues.push({ path: 'key', code: 'enum', params: {} });
  }
  if (shownPhrase !== undefined && !isEmailPhraseKey(shownPhrase)) {
    issues.push({ path: 'shownPhrase', code: 'enum', params: {} });
  }
  const phrases = readPhrases(sentPhrases, issues);
  for (const name of ['subject', 'heading'] as const) {
    if (typeof request[name] !== 'string')
      issues.push({ path: name, code: 'required', params: {} });
  }
  if (issues.length > 0) throw new ValidationError(issues);
  return {
    key: key as EmailTemplateKey,
    subject: String(request.subject),
    heading: String(request.heading),
    body: typeof request.body === 'string' ? request.body : '',
    phrases,
    shownPhrase: shownPhrase as EmailPhraseKey | undefined,
  };
}

/** What the e-mail is made from besides the request: the settings as saved. */
interface PreviewSettings {
  rules: OrderRules;
  account: ShopAccount;
  phrases: EmailPhrases;
  siteUrl: string;
}

function previewContent(request: EmailPreviewRequest, settings: PreviewSettings): EmailContent {
  const { key, subject, heading, body, shownPhrase } = request;
  const { rules, account, siteUrl } = settings;
  const text = { subject, heading, body };
  const phrases = { ...settings.phrases, ...request.phrases };
  const order = sampleOrder(sampleCase(request), rules);
  if (key === 'order-received') return orderReceivedEmail(order, account.display, text, phrases);
  if (key === 'new-order') return newOrderEmail(order, text);
  if (key === 'new-review') return newReviewEmail(order, SAMPLE_REVIEW, text);
  if (key === 'payment-overdue') {
    return paymentOverdueEmail(order, addDays(new Date(), rules.cancelNoticeDays), text);
  }
  const details = sampleDetails(siteUrl, rules);
  // The hourly check sends this sentence as the reason of the cancelling.
  if (shownPhrase === 'cancel.overdue') details.message = fillPhrase(phrases, shownPhrase, order);
  return orderActionEmail(key, order, details, text, phrases);
}

/**
 * `POST /api/email-templates/all/preview` — the signed-in admin sees an e-mail as it would go out,
 * worded as in the form (not yet saved), on a sample order. Rendered by the same code that sends.
 */
export function createEmailPreviewPlugin({
  registry,
  jwtSecret,
  bankAccount,
  siteUrl,
}: EmailPreviewPluginOptions): ProjectPlugin {
  return {
    registerRoutes(app) {
      app.post(
        EMAIL_TEMPLATE_PREVIEW_ROUTE,
        createVerifyToken(jwtSecret),
        asyncHandler(async (req, res) => {
          const request = readPreviewRequest(req.body);
          const [rules, account, phrases, sellerLine] = await Promise.all([
            resolveOrderRules(registry),
            resolveBankAccount(registry, bankAccount),
            resolveEmailPhrases(registry),
            resolveSellerLine(registry),
          ]);
          const content = previewContent(request, { rules, account, phrases, siteUrl });
          const answer: EmailPreview = renderEmail(content, { siteUrl, sellerLine });
          res.json(answer);
        })
      );
    },
  };
}
