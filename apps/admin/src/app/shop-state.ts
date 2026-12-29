import { useQuery } from '@tanstack/vue-query';
import type { ShopState } from '@klotilda/domain';
import { services } from './api';

export const SHOP_STATE_QUERY_KEY = ['shop-state'];

/** The row saying whether the shop is open; `null` while the database has none. */
export function useShopState() {
  return useQuery({
    queryKey: SHOP_STATE_QUERY_KEY,
    queryFn: async (): Promise<ShopState | null> =>
      (await services.shopState.getAll({ limit: 1 })).data[0] ?? null,
  });
}
