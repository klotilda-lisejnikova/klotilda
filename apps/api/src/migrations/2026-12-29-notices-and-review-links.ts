import type { Migration } from '@eleansphere/be-core';

/**
 * The order settings also say how long a review link works and where the artist's notices go (nowhere
 * named: the API's own address), and get their one row: 7 days to pay, 3 days' notice before an
 * order is cancelled, 180 days for a review. Safe to run again, and
 * on a schema `sync()` built. Frozen: it uses nothing from the domain.
 */
const STATEMENTS = [
  `ALTER TABLE "OrderSettings" ADD COLUMN IF NOT EXISTS "reviewLinkDays" INTEGER`,
  `UPDATE "OrderSettings" SET "reviewLinkDays" = 180 WHERE "reviewLinkDays" IS NULL`,
  `ALTER TABLE "OrderSettings" ALTER COLUMN "reviewLinkDays" SET NOT NULL`,
  `ALTER TABLE "OrderSettings" ADD COLUMN IF NOT EXISTS "notificationEmail" VARCHAR(255)`,
  // Ids like the API's own: the model prefix and 32 hex characters.
  `INSERT INTO "OrderSettings" ("id", "paymentDueDays", "cancelNoticeDays", "reviewLinkDays", "createdAt", "updatedAt")
  SELECT 'ost' || md5(random()::text || clock_timestamp()::text), 7, 3, 180, now(), now()
  WHERE NOT EXISTS (SELECT 1 FROM "OrderSettings")`,
];

export const noticesAndReviewLinks: Migration = {
  name: '2026-12-29-notices-and-review-links',
  async up({ sequelize }) {
    for (const statement of STATEMENTS) await sequelize.query(statement);
  },
};
