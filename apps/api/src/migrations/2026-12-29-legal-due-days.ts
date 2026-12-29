import type { Migration } from '@eleansphere/be-core';

/**
 * A published legal text may name the days to pay a transfer by a placeholder, and keeps the number
 * it was published with. The versions there are spell it out: they get none. Safe to run again.
 */
const ADD_PAYMENT_DUE_DAYS = `ALTER TABLE "LegalDocumentVersions" ADD COLUMN IF NOT EXISTS "paymentDueDays" INTEGER`;

export const legalDueDays: Migration = {
  name: '2026-12-29-legal-due-days',
  async up({ sequelize }) {
    await sequelize.query(ADD_PAYMENT_DUE_DAYS);
  },
};
