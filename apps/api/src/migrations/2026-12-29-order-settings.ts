import type { Migration } from '@eleansphere/be-core';

/**
 * How long unpaid orders wait becomes one row the admin edits, and an order gets its due date. The
 * bank transfers still unpaid get the 7 days the terms promised them, except those from before the
 * order's history was written. Safe to run again (existing values are left alone), and on a schema
 * `sync()` built. Frozen: it uses nothing from the domain.
 */
const CREATE_ORDER_SETTINGS = `CREATE TABLE IF NOT EXISTS "OrderSettings" ("id" VARCHAR(255) NOT NULL, "paymentDueDays" INTEGER NOT NULL, "cancelNoticeDays" INTEGER NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL, "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL, PRIMARY KEY ("id"))`;

/** Ids like the API's own: the model prefix and 32 hex characters. */
const INSERT_FIRST_SETTINGS = `INSERT INTO "OrderSettings" ("id", "paymentDueDays", "cancelNoticeDays", "createdAt", "updatedAt")
  SELECT 'ost' || md5(random()::text || clock_timestamp()::text), 7, 3, now(), now()
  WHERE NOT EXISTS (SELECT 1 FROM "OrderSettings")`;

const ADD_DUE_DATE = `ALTER TABLE "Orders" ADD COLUMN IF NOT EXISTS "paymentDueAt" TIMESTAMP WITH TIME ZONE`;

const SET_DUE_DATES = `UPDATE "Orders" SET "paymentDueAt" = "createdAt" + INTERVAL '7 days'
  WHERE "paymentDueAt" IS NULL AND "paymentKind" = 'bank_transfer'
    AND "paymentStatus" IN ('pending', 'failed') AND "history" LIKE '[{"type":"placed"%'`;

export const orderSettings: Migration = {
  name: '2026-12-29-order-settings',
  async up({ sequelize }) {
    await sequelize.query(CREATE_ORDER_SETTINGS);
    await sequelize.query(INSERT_FIRST_SETTINGS);
    await sequelize.query(ADD_DUE_DATE);
    await sequelize.query(SET_DUE_DATES);
  },
};
