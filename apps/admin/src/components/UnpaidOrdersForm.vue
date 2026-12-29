<script setup lang="ts">
import { reactive, watch } from 'vue';
import { orderSettingsFields } from '@klotilda/domain';
import type { OrderDeadlines, OrderSettings } from '@klotilda/domain';
import { pick } from '@/app/form-values';
import { useUnsavedChanges } from '@/app/unsaved-changes';
import { formSchema, VALIDATE_ON } from '@/app/validation';

/** How long unpaid orders wait. Once saved, the row given anew counts as the saved state. */
const props = defineProps<{
  /** `undefined` while loading, `null` when the database has no row. */
  settings: OrderSettings | null | undefined;
  failed: boolean;
  saving: boolean;
}>();
const emit = defineEmits<{ save: [changes: Partial<OrderDeadlines>] }>();

/** A number is missing before the row loads; the form refuses to save without it. */
type DeadlinesForm = { [Name in keyof OrderDeadlines]: number | undefined };

const form = reactive<DeadlinesForm>({ paymentDueDays: undefined, cancelNoticeDays: undefined });
const changes = useUnsavedChanges(form);
const schema = formSchema(orderSettingsFields, 'create');

watch(
  () => props.settings,
  (loaded) => {
    if (!loaded) return;
    const { paymentDueDays, cancelNoticeDays } = loaded;
    changes.load({ paymentDueDays, cancelNoticeDays });
  },
  { immediate: true }
);

/** The form is valid by now, so neither number is missing. */
const submit = () => emit('save', pick(form, changes.changed.value) as Partial<OrderDeadlines>);
</script>

<template>
  <UCard>
    <template #header><h2 class="font-semibold">Nezaplacené objednávky</h2></template>
    <p class="mb-4 max-w-2xl text-sm text-muted">
      Objednávka placená převodem drží zboží, dokud nedorazí platba. Po splatnosti vám přijde e-mail
      a když objednávku neoznačíte jako zaplacenou ani jí neprodloužíte splatnost, sama se zruší a
      kusy se vrátí do nabídky. Objednávek placených hotově se to netýká.
    </p>
    <UAlert v-if="failed" title="Lhůty se nepodařilo načíst." color="error" variant="soft" />
    <UAlert
      v-else-if="settings === null"
      title="Nastavení lhůt v databázi chybí."
      description="E-shop zatím používá výchozí lhůty. Řádek je potřeba doplnit v databázi."
      color="warning"
      variant="soft"
    />
    <USkeleton v-else-if="!settings" class="h-24" />
    <UForm v-else :schema="schema" :state="form" :validate-on="VALIDATE_ON" @submit="submit">
      <div class="grid gap-x-4 gap-y-1 sm:grid-cols-2">
        <UFormField
          label="Splatnost (dny)"
          name="paymentDueDays"
          required
          help="Změna platí pro nové objednávky."
        >
          <UInputNumber v-model="form.paymentDueDays" :min="1" class="w-full" />
        </UFormField>
        <UFormField
          label="Zrušit po upozornění za (dny)"
          name="cancelNoticeDays"
          required
          help="Čas na kontrolu účtu. Platí i pro čekající objednávky."
        >
          <UInputNumber v-model="form.cancelNoticeDays" :min="1" class="w-full" />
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
      <!-- Below the button: appearing, it must not move it from under the pointer. -->
      <UAlert
        v-if="changes.changed.value.includes('paymentDueDays')"
        title="Upravte i obchodní podmínky"
        description="Splatnost je napsaná i v nich, v části o platbě. Lhůty se musí shodovat."
        color="warning"
        variant="soft"
        class="mt-4"
        :actions="[
          {
            label: 'Otevřít obchodní podmínky',
            color: 'neutral',
            variant: 'outline',
            to: { name: 'legal-document', params: { document: 'terms' } },
          },
        ]"
      />
    </UForm>
  </UCard>
</template>
