import bcrypt from 'bcrypt';
import type { Request } from 'express';
import {
  createRateLimiter,
  createVerifyToken,
  generateId,
  HttpError,
  validateFields,
  ValidationError,
} from '@eleansphere/be-core';
import type { EmailService, ProjectPlugin, RateLimitConfig, Sequelize } from '@eleansphere/be-core';
import {
  adminUserEntity,
  BANK_ACCOUNT_PATH,
  bankAccountChangeFields,
  bankAccountEntity,
  isBic,
  parseAccountNumber,
} from '@klotilda/domain';
import type { BankAccountChanged, EmailOutcome, ShopAccount } from '@klotilda/domain';
import { bankAccountChangedEmail } from '../emails/bank-account-email';
import { sendEmail } from '../emails/send-email';
import { asyncHandler } from '../http/async-handler';
import type { ModelRegistry } from '../models-registry';
import { resolveArtistEmail } from '../orders/order-settings';
import { resolveSellerLine } from '../seller/seller';
import { findBankAccount, resolveBankAccount } from './bank-account';

const FORBIDDEN = 403;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
/** Per account: enough to mistype a password, too few to guess one from a borrowed session. */
export const BANK_ACCOUNT_RATE_LIMIT: RateLimitConfig = { windowMs: RATE_LIMIT_WINDOW_MS, max: 10 };

export interface BankAccountPluginOptions {
  registry: ModelRegistry;
  jwtSecret: string;
  /** The account in use until the admin sets one. */
  bankAccount: ShopAccount;
  /** `ADMIN_EMAIL`: told about a change even when the notices go elsewhere. */
  adminEmail: string | undefined;
  siteUrl: string;
  rateLimit: RateLimitConfig | 'off';
}

/** The account the request asks for, its number checked, and the password that allows it. */
function readChange(body: unknown): { account: ShopAccount; password: string } {
  const request = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const issues = validateFields(bankAccountChangeFields, request, { mode: 'create' });
  const parsed =
    typeof request.account === 'string' ? parseAccountNumber(request.account) : undefined;
  const bic = typeof request.bic === 'string' ? request.bic.replace(/\s+/g, '').toUpperCase() : '';
  const isFaulty = (path: string) => issues.some((issue) => issue.path === path);
  if (!parsed && !isFaulty('account')) issues.push({ path: 'account', code: 'format', params: {} });
  if (bic && !isBic(bic) && !isFaulty('bic')) {
    issues.push({ path: 'bic', code: 'format', params: {} });
  }
  if (!parsed || issues.length > 0) throw new ValidationError(issues);
  return { account: { ...parsed, bic: bic || null }, password: String(request.password) };
}

/** Refuses (403) a password that isn't the signed-in admin's; their e-mail otherwise. */
async function confirmPassword(
  registry: ModelRegistry,
  req: Request,
  password: string
): Promise<string> {
  const admin = await registry.get(adminUserEntity.config.name).findByPk(req.user?.id);
  if (!admin || !(await bcrypt.compare(password, String(admin.get('password'))))) {
    throw new HttpError(FORBIDDEN, 'Heslo nesouhlasí.');
  }
  return String(admin.get('email'));
}

/** Saves the account and answers the one it replaced, one change at a time. */
function replaceAccount(
  { registry, bankAccount }: BankAccountPluginOptions,
  sequelize: Sequelize,
  account: ShopAccount
): Promise<ShopAccount> {
  return sequelize.transaction(async (transaction) => {
    const { name, prefix } = bankAccountEntity.config;
    await sequelize.query('SELECT pg_advisory_xact_lock(hashtext($name))', {
      bind: { name },
      transaction,
    });
    const previous = await resolveBankAccount(registry, bankAccount, transaction);
    const row = await findBankAccount(registry, transaction);
    if (row) await row.update(account, { transaction });
    else await registry.get(name).create({ id: generateId(prefix), ...account }, { transaction });
    return previous;
  });
}

/** Everyone who would notice a change that wasn't theirs, each address once. */
async function noticeAddresses({
  registry,
  adminEmail,
}: BankAccountPluginOptions): Promise<string[]> {
  const admins = await registry.get(adminUserEntity.config.name).findAll({ attributes: ['email'] });
  const artist = await resolveArtistEmail(registry, adminEmail);
  const addresses = [...admins.map((admin) => String(admin.get('email'))), artist, adminEmail]
    .filter((address) => address !== undefined)
    .map((address) => address.toLowerCase());
  return [...new Set(addresses)];
}

/**
 * Tells every address about the change, one after another (a mail service limits how many at once);
 * `failed` unless each of them was told.
 */
async function announceChange(
  options: BankAccountPluginOptions,
  emailService: EmailService | undefined,
  change: { previous: ShopAccount; account: ShopAccount; changedBy: string }
): Promise<EmailOutcome> {
  const footer = {
    siteUrl: options.siteUrl,
    sellerLine: await resolveSellerLine(options.registry),
  };
  const content = bankAccountChangedEmail(change, new Date());
  const addresses = await noticeAddresses(options);
  const outcomes: EmailOutcome[] = [];
  for (const address of addresses) {
    outcomes.push(await sendEmail(emailService, address, content, footer));
  }
  return outcomes.every((outcome) => outcome === 'sent') ? 'sent' : 'failed';
}

const isSameAccount = (one: ShopAccount, other: ShopAccount) =>
  one.iban === other.iban && one.bic === other.bic;

/**
 * The bank account orders are paid to, signed in:
 *
 * - `GET BANK_ACCOUNT_PATH` — the account in use;
 * - `PUT BANK_ACCOUNT_PATH` (`BankAccountChange`) — changes it once the signed-in admin's password
 *   fits (403 otherwise, rate-limited per account), then e-mails everyone who should know. That
 *   e-mail is not among the ones the admin words or turns off.
 */
export function createBankAccountPlugin(options: BankAccountPluginOptions): ProjectPlugin {
  const { registry, jwtSecret, bankAccount, rateLimit } = options;
  const limits =
    rateLimit === 'off'
      ? []
      : [createRateLimiter({ ...rateLimit, keyOf: (req) => String(req.user?.id) })];
  return {
    registerRoutes(app, sequelize, _models, emailService) {
      const signedIn = createVerifyToken(jwtSecret);

      app.get(
        BANK_ACCOUNT_PATH,
        signedIn,
        asyncHandler(async (_req, res) => {
          res.json(await resolveBankAccount(registry, bankAccount));
        })
      );

      app.put(
        BANK_ACCOUNT_PATH,
        signedIn,
        ...limits,
        asyncHandler(async (req, res) => {
          const { account, password } = readChange(req.body);
          const changedBy = await confirmPassword(registry, req, password);
          const previous = await replaceAccount(options, sequelize, account);
          const notice = isSameAccount(previous, account)
            ? 'skipped'
            : await announceChange(options, emailService, { previous, account, changedBy });
          const answer: BankAccountChanged = { account, notice };
          res.json(answer);
        })
      );
    },
  };
}
