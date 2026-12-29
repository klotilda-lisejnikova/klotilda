<script setup lang="ts">
import { computed, reactive, watch } from 'vue';
import { DEFAULT_ORDER_RULES, orderSettingsFields } from '@klotilda/domain';
import type { OrderDeadlines, OrderSettings } from '@klotilda/domain';
import { plural } from '@/app/format';
import { pick } from '@/app/form-values';
import { useUnsavedChanges } from '@/app/unsaved-changes';
import { formSchema, VALIDATE_ON } from '@/app/validation';

/** How long unpaid orders wait. Once saved, the row given anew counts as the saved state. */
const props = defineProps<{
  /** `undefined` while loading, `null` when the database has no row. */
  settings: OrderSettings | null | undefined;
  failed: boolean;
  saving: boolean;
  /** The days the terms in force took from this setting; `null` when their text has its own number. */
  termsDueDays: number | null;
}>();
const emit = defineEmits<{ save: [changes: Partial<OrderDeadlines>] }>();

/** A number is missing before the row loads; the form refuses to save without it. */
type DeadlinesForm = { [Name in keyof OrderDeadlines]: number | undefined };

const form = reactive<DeadlinesForm>({ paymentDueDays: undefined, cancelNoticeDays: undefined });
const changes = useUnsavedChanges(form);
const { paymentDueDays, cancelNoticeDays } = orderSettingsFields;
const schema = formSchema({ paymentDueDays, cancelNoticeDays }, 'create');

watch(
  () => props.settings,
  (loaded) => {
    if (!loaded) return;
    changes.load({
      paymentDueDays: loaded.paymentDueDays,
      cancelNoticeDays: loaded.cancelNoticeDays,
    });
  },
  { immediate: true }
);

/**
 * The terms name other days than the form. Terms whose text has its own number say it nowhere else:
 * the shop's first terms promise the default, so anything but that one asks for a look.
 */
const termsDiffer = computed(
  () =>
    form.paymentDueDays !== undefined &&
    form.paymentDueDays !== (props.termsDueDays ?? DEFAULT_ORDER_RULES.paymentDueDays)
);
const termsAdvice = computed(() =>
  props.termsDueDays === null
    ? 'V podmínkách, které teď platí, je splatnost napsaná přímo v textu. Zkontrolujte, že je tam stejné číslo. Když místo něj dáte značku {{paymentDueDays}}, další verze si ho vezme odsud.'
    : `Podmínky, které teď platí, uvádějí ${plural(props.termsDueDays, 'den', 'dny', 'dní')} a tolik na zaplacení zákazníci mají. Zveřejněte novou verzi, číslo si vezme odsud.`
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
        v-if="termsDiffer"
        title="Splatnost musí souhlasit s obchodními podmínkami"
        :description="termsAdvice"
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
