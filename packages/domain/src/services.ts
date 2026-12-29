import { AuthService, createServiceContainer } from '@eleansphere/entity-core';
import type { AccessTokenSource } from '@eleansphere/entity-core';
import type { AdminUser } from './entities/admin-user';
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
import { SiteImagesService } from './site-images';

/** Admin accounts sign in and out; there is no registration or profile. */
export class KlotildaAuthService extends AuthService<AdminUser> {}

/**
 * Every API client, sharing one base URL and session. The website passes a token source that
 * never has a token; it only reads and places orders.
 */
export function createServices(baseUrl: string, tokenSource: AccessTokenSource) {
  return createServiceContainer(
    {
      auth: KlotildaAuthService,
      categories: categoryEntity,
      products: productEntity,
      gallery: galleryItemEntity,
      orders: orderEntity,
      orderSettings: orderSettingsEntity,
      bankAccount: bankAccountEntity,
      shippingMethods: shippingMethodEntity,
      paymentMethods: paymentMethodEntity,
      emailTemplates: emailTemplateEntity,
      emailPhrases: emailPhraseEntity,
      seller: sellerEntity,
      legalDocuments: legalDocumentVersionEntity,
      shopState: shopStateEntity,
      siteTexts: siteTextEntity,
      siteImages: SiteImagesService,
      reviews: reviewEntity,
    },
    baseUrl,
    tokenSource
  );
}

export type Services = ReturnType<typeof createServices>;
