<script setup lang="ts">
import { reactive, watch } from 'vue';
import { orderSettingsFields } from '@klotilda/domain';
import type { OrderRules, OrderSettings } from '@klotilda/domain';
import { emptyToNull, pick } from '@/app/form-values';
import { useUnsavedChanges } from '@/app/unsaved-changes';
import { formSchema, VALIDATE_ON } from '@/app/validation';

/**
 * Where the artist's notices go and how long a review link works. Once saved, the row given anew
 * counts as the saved state.
 */
const props = defineProps<{
  /** `undefined` while loading, `null` when the database has no row. */
  settings: OrderSettings | null | undefined;
  failed: boolean;
  saving: boolean;
}>();
const emit = defineEmits<{ save: [changes: Partial<OrderRules>] }>();

interface NoticesValues {
  notificationEmail: string;
  /** Missing before the row loads; the form refuses to save without it. */
  reviewLinkDays: number | undefined;
}

const { notificationEmail, reviewLinkDays } = orderSettingsFields;
const schema = formSchema({ notificationEmail, reviewLinkDays }, 'create');
const form = reactive<NoticesValues>({ notificationEmail: '', reviewLinkDays: undefined });
const changes = useUnsavedChanges(form);

watch(
  () => props.settings,
  (loaded) => {
    if (!loaded) return;
    changes.load({
      notificationEmail: loaded.notificationEmail ?? '',
      reviewLinkDays: loaded.reviewLinkDays,
    });
  },
  { immediate: true }
);

/** The form is valid by now, so the number isn't missing. */
const submit = () =>
  emit('save', pick(emptyToNull({ ...form }), changes.changed.value) as Partial<OrderRules>);
</script>

<template>
  <UCard>
    <template #header><h2 class="font-semibold">Upozornění a recenze</h2></template>
    <UAlert v-if="failed" title="Nastavení se nepodařilo načíst." color="error" variant="soft" />
    <UAlert
      v-else-if="settings === null"
      title="Nastavení v databázi chybí."
      description="E-shop zatím používá výchozí hodnoty. Řádek je potřeba doplnit v databázi."
      color="warning"
      variant="soft"
    />
    <USkeleton v-else-if="!settings" class="h-24" />
    <UForm v-else :schema="schema" :state="form" :validate-on="VALIDATE_ON" @submit="submit">
      <div class="grid gap-x-4 gap-y-1 sm:grid-cols-2">
        <UFormField
          label="E-mail pro upozornění"
          name="notificationEmail"
          help="Sem chodí nové objednávky, recenze a nezaplacené převody. Prázdný: adresa nastavená na serveru."
        >
          <UInput v-model="form.notificationEmail" type="email" class="w-full" />
        </UFormField>
        <UFormField
          label="Platnost odkazu na recenzi (dny)"
          name="reviewLinkDays"
          required
          help="Jak dlouho může zákazník napsat recenzi. Platí pro nově poslané odkazy."
        >
          <UInputNumber v-model="form.reviewLinkDays" :min="1" class="w-full" />
        </UFormField>
      </div>
      <div class="mt-2 flex justify-end">
        <UButton
          type="submit"
          label="Uložit"
          icon="i-lucide-save"
          :loading="saving"
          :disabled="!changes.dirty.value"
        />
      </div>
    </UForm>
  </UCard>
</template>
