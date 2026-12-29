import type { Migration } from '@eleansphere/be-core';

const COLUMNS = ['details_cs', 'details_en', 'care_cs', 'care_en'];

/** Products say their dimensions and material, and how to look after them, apart from the description. */
export const productDetails: Migration = {
  name: '2026-12-29-product-details',
  async up({ sequelize }) {
    for (const column of COLUMNS) {
      await sequelize.query(`ALTER TABLE "Products" ADD COLUMN IF NOT EXISTS "${column}" TEXT`);
    }
  },
};
