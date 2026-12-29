<script setup lang="ts">
import { computed, reactive, watch } from 'vue';
import { SHOP_MODES, shopStateFields } from '@klotilda/domain';
import type { ShopMode, ShopState } from '@klotilda/domain';
import { emptyToNull, pick } from '@/app/form-values';
import { SHOP_MODE_LABELS } from '@/app/labels';
import { useUnsavedChanges } from '@/app/unsaved-changes';
import { formSchema, VALIDATE_ON } from '@/app/validation';

/** Whether the shop is open. Once saved, the row given anew counts as the saved state. */
const props = defineProps<{
  /** `undefined` while loading, `null` when the database has no row. */
  state: ShopState | null | undefined;
  failed: boolean;
  saving: boolean;
  /** The seller's details are marked complete; `undefined` while loading. */
  sellerComplete: boolean | undefined;
}>();
const emit = defineEmits<{ save: [changes: Partial<StateForm>] }>();

interface StateForm {
  mode: ShopMode;
  message_cs: string;
  message_en: string;
}

const MODE_ITEMS = SHOP_MODES.map((mode) => ({ value: mode, ...SHOP_MODE_LABELS[mode] }));

const form = reactive<StateForm>({ mode: 'hidden', message_cs: '', message_en: '' });
const changes = useUnsavedChanges(form);
const schema = formSchema(shopStateFields, 'patch');

watch(
  () => props.state,
  (loaded) => {
    if (!loaded) return;
    const { mode, message_cs, message_en } = loaded;
    changes.load({ mode, message_cs: message_cs ?? '', message_en: message_en ?? '' });
  },
  { immediate: true }
);

/** Opening before the seller's details are complete: the law wants them on the website. */
const opensIncomplete = computed(() => form.mode !== 'hidden' && props.sellerComplete === false);

const submit = () => emit('save', pick(emptyToNull({ ...form }), changes.changed.value));
</script>

<template>
  <UCard>
    <template #header><h2 class="font-semibold">Stav e-shopu</h2></template>
    <UAlert v-if="failed" title="Stav e-shopu se nepodařilo načíst." color="error" variant="soft" />
    <UAlert
      v-else-if="state === null"
      title="Stav e-shopu v databázi chybí."
      description="Web e-shop neukazuje a objednávky nepřijímá. Řádek je potřeba doplnit v databázi."
      color="warning"
      variant="soft"
    />
    <USkeleton v-else-if="!state" class="h-48" />
    <UForm v-else :schema="schema" :state="form" :validate-on="VALIDATE_ON" @submit="submit">
      <URadioGroup v-model="form.mode" :items="MODE_ITEMS" aria-label="Stav e-shopu" />
      <div v-if="form.mode === 'paused'" class="mt-4 grid gap-x-4 gap-y-1 sm:grid-cols-2">
        <UFormField
          label="Zpráva pro návštěvníky"
          name="message_cs"
          hint="česky"
          help="Např. do kdy máte dovolenou. Web ji ukáže pod větou, že teď nové objednávky nepřijímáte."
        >
          <UTextarea v-model="form.message_cs" :rows="3" autoresize class="w-full" />
        </UFormField>
        <UFormField
          label="Zpráva pro návštěvníky"
          name="message_en"
          hint="anglicky"
          help="Nepovinná. Dokud je prázdná, anglický web ukazuje českou."
        >
          <UTextarea
            v-model="form.message_en"
            :rows="3"
            autoresize
            :placeholder="form.message_cs"
            class="w-full"
          />
        </UFormField>
      </div>
      <div class="mt-4 flex justify-end">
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
        v-if="opensIncomplete"
        title="Údaje prodávajícího nejsou označené jako úplné"
        description="E-shop je musí ze zákona uvádět. Doplňte je, než začnete prodávat."
        color="warning"
        variant="soft"
        class="mt-4"
        :actions="[
          {
            label: 'Otevřít údaje prodávajícího',
            color: 'neutral',
            variant: 'outline',
            to: { name: 'seller' },
          },
        ]"
      />
    </UForm>
  </UCard>
</template>
