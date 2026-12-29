import { reviewEntity } from '@klotilda/domain';
import type { ActionDetails } from '../emails/order-emails';
import type { ModelReader } from '../models-registry';
import { resolveOrderRules } from '../orders/order-settings';
import { createReviewLink } from './review-link';
import type { ReviewLinkSettings } from './review-link';

/** Whether the order has its review already: one order, one review. */
export async function hasReview(registry: ModelReader, orderId: string): Promise<boolean> {
  const review = await registry.get(reviewEntity.config.name).findOne({ where: { orderId } });
  return review !== null;
}

/**
 * The link the e-mail about a delivered order invites the customer with, and when it ends; nothing
 * once the order has its review.
 */
export async function resolveReviewInvitation(
  registry: ModelReader,
  settings: ReviewLinkSettings,
  orderId: string,
  now = new Date()
): Promise<Pick<ActionDetails, 'reviewUrl' | 'reviewUrlExpiresAt'>> {
  if (await hasReview(registry, orderId)) return {};
  const { reviewLinkDays } = await resolveOrderRules(registry);
  const { url, expiresAt } = createReviewLink(settings, orderId, reviewLinkDays, now);
  return { reviewUrl: url, reviewUrlExpiresAt: expiresAt };
}
