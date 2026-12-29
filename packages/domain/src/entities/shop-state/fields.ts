import type { Fields } from '@eleansphere/entity-core';
import { SHOP_MODES } from './modes';

const MESSAGE_MAX_LENGTH = 500;

export const shopStateFields = {
  mode: { type: 'ENUM', values: SHOP_MODES, required: true },
  /** Shown under the website's own sentence while the shop is paused; empty adds nothing. */
  message_cs: { type: 'TEXT', maxLength: MESSAGE_MAX_LENGTH },
  /** Empty shows the Czech message on the English site too. */
  message_en: { type: 'TEXT', maxLength: MESSAGE_MAX_LENGTH },
} as const satisfies Fields;
