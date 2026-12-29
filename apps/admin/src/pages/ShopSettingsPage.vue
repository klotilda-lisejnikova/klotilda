<script setup lang="ts">
import { computed } from 'vue';
import { useToast } from '@nuxt/ui/composables';
import { useMutation, useQueryClient } from '@tanstack/vue-query';
import type { OrderRules, ShopState } from '@klotilda/domain';
import NoticesForm from '@/components/NoticesForm.vue';
import PageHeader from '@/components/PageHeader.vue';
import ShopStateForm from '@/components/ShopStateForm.vue';
import { services } from '@/app/api';
import { describeError } from '@/app/errors';
import { ORDER_SETTINGS_QUERY_KEY, useOrderSettings } from '@/app/order-settings';
import { useSeller } from '@/app/seller';
import { SHOP_STATE_QUERY_KEY, useShopState } from '@/app/shop-state';

const toast = useToast();
const queryClient = useQueryClient();
const { data: shopState, isError: stateFailed } = useShopState();
const { data: orderSettings, isError: settingsFailed } = useOrderSettings();
const { data: seller } = useSeller();
const sellerComplete = computed(() =>
  seller.value === undefined ? undefined : seller.value?.complete === true
);

const saveState = useMutation({
  mutationFn: (changes: Partial<ShopState>) =>
    services.shopState.update(shopState.value!.id, changes),
  onSuccess: (updated) => {
    queryClient.setQueryData(SHOP_STATE_QUERY_KEY, updated);
    toast.add({ title: 'Uloženo, web se během chvíle obnoví', color: 'success' });
  },
  onError: (err) => toast.add({ title: describeError(err), color: 'error' }),
});

const saveSettings = useMutation({
  mutationFn: (changes: Partial<OrderRules>) =>
    services.orderSettings.update(orderSettings.value!.id, changes),
  onSuccess: (updated) => {
    queryClient.setQueryData(ORDER_SETTINGS_QUERY_KEY, updated);
    toast.add({ title: 'Uloženo', color: 'success' });
  },
  onError: (err) => toast.add({ title: describeError(err), color: 'error' }),
});
</script>

<template>
  <PageHeader title="E-shop" />

  <div class="space-y-6">
    <ShopStateForm
      :state="shopState"
      :failed="stateFailed"
      :saving="saveState.isPending.value"
      :seller-complete="sellerComplete"
      @save="saveState.mutate"
    />
    <NoticesForm
      :settings="orderSettings"
      :failed="settingsFailed"
      :saving="saveSettings.isPending.value"
      @save="saveSettings.mutate"
    />
  </div>
</template>
