import {
  createStorageAdapter,
  createVerifyToken,
  MemoryStorageAdapter,
} from '@eleansphere/be-core';
import type {
  AccessDecider,
  AppConfig,
  EmailTransport,
  RateLimitConfig,
  StorageAdapter,
} from '@eleansphere/be-core';
import { toModelConfigs } from '@eleansphere/entity-core';
import {
  adminUserEntity,
  allEntities,
  categoryEntity,
  emailPhraseEntity,
  emailTemplateEntity,
  ENTITIES_WITHOUT_CRUD_ROUTES,
  FILE_REF_TYPES,
  galleryItemEntity,
  legalDocumentVersionEntity,
  orderEntity,
  orderSettingsEntity,
  paymentMethodEntity,
  productEntity,
  reviewEntity,
  sellerEntity,
  shippingMethodEntity,
  shopStateEntity,
  siteTextEntity,
} from '@klotilda/domain';
import { PASSWORD_HASH_ROUNDS } from './auth/password-hashing';
import { createSessionCap } from './auth/session-cap';
import {
  BANK_ACCOUNT_RATE_LIMIT,
  createBankAccountPlugin,
} from './bank-account/bank-account-plugin';
import { normalizeSlug, withCategory } from './catalogue/categories';
import { createReorderPlugin } from './catalogue/reorder-plugin';
import { CHECKOUT_RATE_LIMIT, createCheckoutPlugin } from './checkout/checkout-plugin';
import { CHECKOUT_RECIPIENT_RATE_LIMIT } from './checkout/recipient-limit';
import { createEmailPreviewPlugin } from './emails/email-preview-plugin';
import type { Environment, StorageSettings } from './env';
import { authorizeFileAccess } from './files/authorize-file-access';
import { createSiteImagesPlugin } from './files/site-images-plugin';
import { createShopImages } from './files/shop-images';
import { normalizeCode } from './http/normalize-code';
import { rejectEmptyQueryObjects } from './http/query-guard';
import { securityHeaders } from './http/security-headers';
import { createLegalDocumentsPlugin } from './legal/legal-documents-plugin';
import { createModelRegistry } from './models-registry';
import { migrations } from './migrations';
import { createOrderActionsPlugin } from './orders/order-actions-plugin';
import {
  createReviewsPlugin,
  refuseDeletingReviewedOrder,
  REVIEW_RATE_LIMIT,
} from './reviews/reviews-plugin';
import { createWebRevalidator } from './web/revalidate-web';

const ACCESS_TOKEN_LIFETIME = '15m';
/** How long an unused sign-in lasts; `SESSION_MAX_AGE_MS` ends a used one. */
const REFRESH_TOKEN_LIFETIME = '14d';
const SESSION_MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000;
const CREATE_METHOD = 'POST';
const DELETE_METHOD = 'DELETE';

/** Test and script hooks: replace infrastructure without touching the environment. */
export interface AppConfigOverrides {
  schema?: string;
  emailTransport?: EmailTransport;
  storageAdapter?: StorageAdapter;
  rateLimit?: RateLimitConfig | 'off';
  /** The checkout's limit per e-mail address; off whenever `rateLimit` is. */
  recipientRateLimit?: RateLimitConfig;
}

/** Visitors see what is on offer; the signed-in admin sees everything, hidden rows too. */
const activeUnlessSignedIn: AccessDecider = (req) => (req.user ? true : { active: true });

/**
 * The e-mail templates and their sentences, the order settings, the seller, the shop's state and
 * the site texts are fixed rows: the admin edits them, never adds or removes one.
 */
const signedInEditingOnly: AccessDecider = (req) =>
  req.user !== undefined && req.method !== CREATE_METHOD && req.method !== DELETE_METHOD;

/** Legal versions change only through `src/legal/`, which keeps a published one frozen. */
const nobody: AccessDecider = () => false;

/**
 * Orders are placed only through `POST /api/checkout`, reviews only through the link from the
 * e-mail (`REVIEW_INVITATION_ROUTE`); the admin updates and deletes them.
 */
const signedInExceptCreating: AccessDecider = (req) =>
  req.user !== undefined && req.method !== CREATE_METHOD;

function buildStorageAdapter(
  settings: StorageSettings,
  override: StorageAdapter | undefined
): StorageAdapter {
  if (override) return override;
  if (settings.kind === 's3') return createStorageAdapter({ s3: settings.s3 });
  return new MemoryStorageAdapter();
}

/** The whole backend, declared: models, routes, auth, e-mail, files and the checkout. */
export function buildAppConfig(
  environment: Environment,
  overrides: AppConfigOverrides = {}
): AppConfig {
  const models = createModelRegistry();
  const storageAdapter = buildStorageAdapter(environment.storage, overrides.storageAdapter);
  const productImages = createShopImages(models, storageAdapter, FILE_REF_TYPES.product);
  const galleryImages = createShopImages(models, storageAdapter, FILE_REF_TYPES.galleryItem);
  const rateLimitsOff = overrides.rateLimit === 'off';

  return {
    databaseUrl: environment.databaseUrl,
    dbSsl: environment.databaseSsl,
    schema: overrides.schema,
    syncMode: 'migrate',
    migrations,
    jwtSecret: environment.jwtSecret,
    port: environment.port,
    trustProxy: environment.trustProxy,
    cors: { origin: environment.corsOrigins },
    middleware: [
      securityHeaders,
      rejectEmptyQueryObjects,
      createSessionCap(models, SESSION_MAX_AGE_MS),
      createWebRevalidator(environment.webRevalidation),
    ],
    modelConfigs: toModelConfigs(allEntities, { custom: ENTITIES_WITHOUT_CRUD_ROUTES }),
    routes: {
      [categoryEntity.config.name]: {
        hooks: { beforeCreate: normalizeSlug, beforeUpdate: normalizeSlug },
      },
      [productEntity.config.name]: {
        access: { read: activeUnlessSignedIn },
        enrich: withCategory(models, productImages.attach),
        beforeDelete: productImages.removeWithRow,
      },
      [galleryItemEntity.config.name]: {
        access: { read: activeUnlessSignedIn },
        enrich: withCategory(models, galleryImages.attach),
        beforeDelete: galleryImages.removeWithRow,
      },
      [shippingMethodEntity.config.name]: {
        access: { read: activeUnlessSignedIn },
        hooks: { beforeCreate: normalizeCode, beforeUpdate: normalizeCode },
      },
      [paymentMethodEntity.config.name]: {
        access: { read: activeUnlessSignedIn },
        hooks: { beforeCreate: normalizeCode, beforeUpdate: normalizeCode },
      },
      [orderEntity.config.name]: {
        access: { write: signedInExceptCreating },
        beforeDelete: refuseDeletingReviewedOrder(models),
      },
      [reviewEntity.config.name]: {
        access: { write: signedInExceptCreating },
      },
      [emailTemplateEntity.config.name]: {
        access: { write: signedInEditingOnly },
      },
      [emailPhraseEntity.config.name]: {
        access: { write: signedInEditingOnly },
      },
      [orderSettingsEntity.config.name]: {
        access: { write: signedInEditingOnly },
      },
      [sellerEntity.config.name]: {
        access: { write: signedInEditingOnly },
      },
      [shopStateEntity.config.name]: {
        access: { write: signedInEditingOnly },
      },
      [siteTextEntity.config.name]: {
        access: { write: signedInEditingOnly },
      },
      [legalDocumentVersionEntity.config.name]: {
        access: { write: nobody },
      },
    },
    plugins: [
      models.plugin,
      createSiteImagesPlugin({ registry: models, storage: storageAdapter }),
      createCheckoutPlugin({
        registry: models,
        bankAccount: environment.bankAccount,
        adminEmail: environment.adminEmail,
        siteUrl: environment.siteUrl,
        rateLimit: rateLimitsOff ? 'off' : (overrides.rateLimit ?? CHECKOUT_RATE_LIMIT),
        recipientRateLimit: rateLimitsOff
          ? 'off'
          : (overrides.recipientRateLimit ?? CHECKOUT_RECIPIENT_RATE_LIMIT),
      }),
      createOrderActionsPlugin({
        registry: models,
        jwtSecret: environment.jwtSecret,
        siteUrl: environment.siteUrl,
      }),
      createReorderPlugin({ registry: models, jwtSecret: environment.jwtSecret }),
      createLegalDocumentsPlugin({ registry: models, jwtSecret: environment.jwtSecret }),
      createReviewsPlugin({
        registry: models,
        jwtSecret: environment.jwtSecret,
        siteUrl: environment.siteUrl,
        adminEmail: environment.adminEmail,
        rateLimit: rateLimitsOff ? 'off' : (overrides.rateLimit ?? REVIEW_RATE_LIMIT),
      }),
      createBankAccountPlugin({
        registry: models,
        jwtSecret: environment.jwtSecret,
        bankAccount: environment.bankAccount,
        adminEmail: environment.adminEmail,
        siteUrl: environment.siteUrl,
        rateLimit: rateLimitsOff ? 'off' : (overrides.rateLimit ?? BANK_ACCOUNT_RATE_LIMIT),
      }),
      createEmailPreviewPlugin({
        registry: models,
        jwtSecret: environment.jwtSecret,
        bankAccount: environment.bankAccount,
        siteUrl: environment.siteUrl,
      }),
    ],
    email: {
      from: environment.emailFrom,
      transport: overrides.emailTransport ?? environment.email,
    },
    storage: {
      adapter: storageAdapter,
      authorize: authorizeFileAccess,
      // Refuses an anonymous upload before its body is read into memory.
      writeMiddleware: [createVerifyToken(environment.jwtSecret)],
    },
    auth: {
      modelName: adminUserEntity.config.name,
      expiresIn: ACCESS_TOKEN_LIFETIME,
      refreshTokens: { expiresIn: REFRESH_TOKEN_LIFETIME },
      rateLimit: overrides.rateLimit,
      passwordHashRounds: PASSWORD_HASH_ROUNDS,
    },
  };
}
