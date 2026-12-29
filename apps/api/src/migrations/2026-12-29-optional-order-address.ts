import type { Migration } from '@eleansphere/be-core';

const COLUMNS = ['street', 'city', 'zip'];

/** An order picked up in person has no address. */
export const optionalOrderAddress: Migration = {
  name: '2026-12-29-optional-order-address',
  async up({ sequelize }) {
    for (const column of COLUMNS) {
      await sequelize.query(`ALTER TABLE "Orders" ALTER COLUMN "${column}" DROP NOT NULL`);
    }
  },
};
