import { useQuery } from '@tanstack/vue-query';
import type { OrderSettings } from '@klotilda/domain';
import { services } from './api';

export const ORDER_SETTINGS_QUERY_KEY = ['order-settings'];

/** The row saying how long unpaid orders wait; `null` while the database has none. */
export function useOrderSettings() {
  return useQuery({
    queryKey: ORDER_SETTINGS_QUERY_KEY,
    queryFn: async (): Promise<OrderSettings | null> =>
      (await services.orderSettings.getAll({ limit: 1 })).data[0] ?? null,
  });
}
