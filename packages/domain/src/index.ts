import { adminUserEntity } from './entities/admin-user';
import { bankAccountEntity } from './entities/bank-account';
import { categoryEntity } from './entities/category';
import { emailPhraseEntity } from './entities/email-phrase';
import { emailTemplateEntity } from './entities/email-template';
import { galleryItemEntity } from './entities/gallery-item';
import { legalDocumentVersionEntity } from './entities/legal-document';
import { orderEntity } from './entities/order';
import { orderSettingsEntity } from './entities/order-settings';
import { paymentMethodEntity } from './entities/payment-method';
import { productEntity } from './entities/product';
import { reviewEntity } from './entities/review';
import { sellerEntity } from './entities/seller';
import { shippingMethodEntity } from './entities/shipping-method';
import { shopStateEntity } from './entities/shop-state';
import { siteTextEntity } from './entities/site-text';

export * from './codes';
export * from './constants';
export * from './czech-typography';
export * from './legal-text';
export * from './ordering';
export * from './placeholders';
export { asReadOnly, type ReadOnlyFields } from './read-only';
export * from './seller';
export * from './site-images';
export { adminUserEntity, type AdminUser } from './entities/admin-user';
export { adminUserFields } from './entities/admin-user/fields';
export * from './entities/bank-account';
export { bankAccountChangeFields } from './entities/bank-account/fields';
export {
  CATEGORIES_ORDER_ROUTE,
  CATEGORIES_PATH,
  categoryEntity,
  CATEGORY_ORDER,
  toSlug,
  type Category,
  type CategorySummary,
} from './entities/category';
export { categoryFields } from './entities/category/fields';
export {
  EMAIL_PLACEHOLDERS,
  EMAIL_TEMPLATE_KEYS,
  EMAIL_TEMPLATE_PREVIEW_ROUTE,
  EMAIL_TEMPLATES,
  EMAIL_TEMPLATES_PATH,
  emailTemplateEntity,
  isEmailTemplateKey,
  type EmailPlaceholder,
  type EmailPreview,
  type EmailPreviewRequest,
  type EmailTemplate,
  type EmailTemplateDefinition,
  type EmailTemplateKey,
  type EmailText,
} from './entities/email-template';
export { emailTemplateFields } from './entities/email-template/fields';
export * from './entities/email-phrase';
export { emailPhraseFields } from './entities/email-phrase/fields';
export * from './entities/shop-state';
export { shopStateFields } from './entities/shop-state/fields';
export {
  SELLER_PATH,
  sellerEntity,
  sellerLine,
  type Seller,
  type SellerDetails,
} from './entities/seller';
export { sellerFields } from './entities/seller/fields';
export * from './entities/site-text';
export { siteTextFields } from './entities/site-text/fields';
export * from './entities/legal-document';
export {
  LEGAL_VERSION_MAX_LENGTH,
  legalDocumentVersionFields,
} from './entities/legal-document/fields';
export {
  PRODUCT_IMAGE_ORDER_ROUTE,
  productEntity,
  PRODUCTS_PATH,
  type Product,
  type ProductWithImages,
} from './entities/product';
export { productFields } from './entities/product/fields';
export {
  galleryItemEntity,
  GALLERY_ORDER,
  GALLERY_PATH,
  GALLERY_ROW_ORDER_ROUTE,
  type GalleryItem,
  type GalleryItemWithImages,
} from './entities/gallery-item';
export { galleryItemFields } from './entities/gallery-item/fields';
export {
  addDays,
  AWAITING_TRANSFER,
  awaitsTransfer,
  extendDueDate,
  holdsPieces,
  isPaymentOverdue,
  unpaidOrderCancelsAt,
  unpaidOrderStep,
  type UnpaidOrder,
  applyAction,
  availableActions,
  CHECKOUT_PATH,
  MAX_ITEM_QUANTITY,
  MAX_ORDER_LINES,
  ORDER_ACTION_ROUTE,
  ORDER_ACTIONS,
  orderEntity,
  ORDERS_PATH,
  parseOrderHistory,
  TERMS_CHANGED,
  parseOrderItems,
  type CheckoutItem,
  type CheckoutRequest,
  type CheckoutResponse,
  type EmailOutcome,
  type Order,
  type OrderAction,
  type OrderActionRequest,
  type OrderEvent,
  type OrderItem,
  type OrderState,
} from './entities/order';
export {
  SHIPPING_METHOD_ORDER,
  SHIPPING_METHODS_ORDER_ROUTE,
  SHIPPING_METHODS_PATH,
  shippingMethodEntity,
  TRACKING_NUMBER_PLACEHOLDER,
  trackingUrlFor,
  type ShippingMethod,
} from './entities/shipping-method';
export { shippingMethodFields, TRACKING_URL_MAX_LENGTH } from './entities/shipping-method/fields';
export {
  PAYMENT_METHOD_ORDER,
  PAYMENT_METHODS_ORDER_ROUTE,
  PAYMENT_METHODS_PATH,
  paymentFitsShipping,
  paymentMethodEntity,
  type PaymentMethod,
} from './entities/payment-method';
export { paymentMethodFields } from './entities/payment-method/fields';
export {
  DEFAULT_ORDER_RULES,
  ORDER_SETTINGS_PATH,
  orderSettingsEntity,
  type OrderDeadlines,
  type OrderRules,
  type OrderSettings,
} from './entities/order-settings';
export { orderSettingsFields } from './entities/order-settings/fields';
export {
  customerFields,
  deliveryAddressFields,
  orderActionFields,
  orderFields,
} from './entities/order/fields';
export {
  DEFAULT_REVIEW_STATUS,
  MAX_RATING,
  MIN_RATING,
  parseReviewedItems,
  PUBLIC_REVIEWS_DEFAULT_LIMIT,
  PUBLIC_REVIEWS_MAX_LIMIT,
  PUBLIC_REVIEWS_ROUTE,
  REVIEW_AUTHOR_NAME_MAX_LENGTH,
  REVIEW_BODY_MAX_LENGTH,
  REVIEW_BODY_MIN_LENGTH,
  REVIEW_HIDDEN_REASON_MAX_LENGTH,
  REVIEW_INVITATION_ROUTE,
  REVIEW_LOCALES,
  REVIEW_NOT_DELIVERED_MESSAGE,
  REVIEW_REPLY_MAX_LENGTH,
  REVIEW_REQUEST_ROUTE,
  REVIEW_STATUSES,
  REVIEW_TOKEN_MAX_LENGTH,
  REVIEW_WRITE_PATH,
  reviewEntity,
  reviewFields,
  REVIEWS_PATH,
  reviewSubmissionFields,
  suggestedAuthorName,
  type PublicReview,
  type PublicReviewsPage,
  type PublicReviewsQuery,
  type Review,
  type ReviewedItem,
  type ReviewInvitation,
  type ReviewLocale,
  type ReviewStatus,
  type ReviewSubmission,
} from './entities/review';
export { createServices, KlotildaAuthService, type Services } from './services';

/** Every entity, for the API's `toModelConfigs(allEntities)`. */
export const allEntities = {
  adminUser: adminUserEntity,
  bankAccount: bankAccountEntity,
  category: categoryEntity,
  product: productEntity,
  galleryItem: galleryItemEntity,
  order: orderEntity,
  orderSettings: orderSettingsEntity,
  shippingMethod: shippingMethodEntity,
  paymentMethod: paymentMethodEntity,
  emailTemplate: emailTemplateEntity,
  emailPhrase: emailPhraseEntity,
  seller: sellerEntity,
  legalDocumentVersion: legalDocumentVersionEntity,
  shopState: shopStateEntity,
  siteText: siteTextEntity,
  review: reviewEntity,
};

/**
 * Accounts are made by the seed script and signed in to through `/api/auth` only; the bank account
 * changes only with the admin's password (`BANK_ACCOUNT_PATH`).
 */
export const ENTITIES_WITHOUT_CRUD_ROUTES = [
  adminUserEntity.config.name,
  bankAccountEntity.config.name,
];
