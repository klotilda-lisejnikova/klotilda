import type { Migration } from '@eleansphere/be-core';

/**
 * Whether the shop is open becomes one row the admin edits. It starts hidden, whatever the website
 * showed: a deploy never opens a shop, the admin does. Safe to run again (an existing row is left
 * alone), and on a schema `sync()` built. Frozen: it uses nothing from the domain.
 */
const CREATE_SHOP_STATES = `CREATE TABLE IF NOT EXISTS "ShopStates" ("id" VARCHAR(255) NOT NULL, "mode" VARCHAR(255) NOT NULL, "message_cs" TEXT, "message_en" TEXT, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL, "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL, PRIMARY KEY ("id"))`;

/** Ids like the API's own: the model prefix and 32 hex characters. */
const INSERT_FIRST_STATE = `INSERT INTO "ShopStates" ("id", "mode", "createdAt", "updatedAt")
  SELECT 'sst' || md5(random()::text || clock_timestamp()::text), 'hidden', now(), now()
  WHERE NOT EXISTS (SELECT 1 FROM "ShopStates")`;

export const shopState: Migration = {
  name: '2026-12-29-shop-state',
  async up({ sequelize }) {
    await sequelize.query(CREATE_SHOP_STATES);
    await sequelize.query(INSERT_FIRST_STATE);
  },
};
