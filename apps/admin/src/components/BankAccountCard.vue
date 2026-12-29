<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { bankAccountChangeFields, isBic, parseAccountNumber } from '@klotilda/domain';
import type { BankAccountChange, ShopAccount } from '@klotilda/domain';
import { emptyToNull } from '@/app/form-values';
import { formSchema, VALIDATE_ON } from '@/app/validation';

/** The account orders are paid to, and the dialog that changes it with the admin's password. */
defineProps<{
  /** `undefined` while loading. */
  account: ShopAccount | undefined;
  failed: boolean;
  changing: boolean;
  /** Why the last change was refused, shown at the password. */
  passwordError: string | undefined;
}>();
const emit = defineEmits<{ change: [request: BankAccountChange] }>();
/** The page closes the dialog once the account is changed. */
const open = defineModel<boolean>('open', { required: true });

const EMPTY_FORM = { account: '', bic: '', password: '' };
const form = reactive({ ...EMPTY_FORM });
/** The change was asked for: what is wrong shows from then on, not while the number is typed. */
const attempted = ref(false);
const schema = formSchema(bankAccountChangeFields, 'create');

/** The password must not wait in a closed dialog. */
watch(open, () => {
  Object.assign(form, EMPTY_FORM);
  attempted.value = false;
});

const parsed = computed(() => parseAccountNumber(form.account));
const bic = computed(() => form.bic.replace(/\s+/g, '').toUpperCase());
const accountError = computed(() =>
  attempted.value && !parsed.value ? 'Tohle není platné číslo účtu ani IBAN.' : undefined
);
const bicError = computed(() =>
  attempted.value && bic.value && !isBic(bic.value)
    ? 'BIC má 8 nebo 11 znaků, např. GIBACZPX.'
    : undefined
);
/** How the number was understood: a mistyped bank code is for the admin to notice. */
const accountHelp = computed(() =>
  parsed.value
    ? `IBAN ${parsed.value.iban}. Zkontrolujte ho i s kódem banky.`
    : 'Např. 19-2000145399/0800'
);

function submit() {
  attempted.value = true;
  if (accountError.value || bicError.value) return;
  emit('change', emptyToNull({ ...form }));
}
</script>

<template>
  <UCard>
    <template #header>
      <div class="flex items-center gap-2">
        <h2 class="mr-auto font-semibold">Bankovní účet</h2>
        <UButton
          icon="i-lucide-pencil"
          label="Změnit účet"
          color="neutral"
          variant="soft"
          :disabled="!account"
          @click="open = true"
        />
      </div>
    </template>
    <p class="mb-4 max-w-2xl text-sm text-muted">
      Sem zákazníci platí převodem. Účet je v potvrzení objednávky, v e-mailu i v QR kódu.
    </p>
    <UAlert v-if="failed" title="Účet se nepodařilo načíst." color="error" variant="soft" />
    <USkeleton v-else-if="!account" class="h-12" />
    <dl v-else class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
      <dt class="text-muted">Číslo účtu</dt>
      <dd class="font-medium break-words text-highlighted tabular-nums">{{ account.display }}</dd>
      <dt class="text-muted">IBAN</dt>
      <dd class="break-all tabular-nums">{{ account.iban }}</dd>
      <template v-if="account.bic">
        <dt class="text-muted">BIC</dt>
        <dd>{{ account.bic }}</dd>
      </template>
    </dl>

    <UModal
      v-model:open="open"
      title="Změnit bankovní účet"
      description="Nové objednávky se budou platit na nový účet. Zákazníci, kteří už objednali a ještě nezaplatili, mají v e-mailu ten starý, takže ho ještě chvíli sledujte."
    >
      <template #body>
        <UForm
          id="bank-account-form"
          :schema="schema"
          :state="form"
          :validate-on="VALIDATE_ON"
          class="space-y-1"
          @submit="submit"
        >
          <UFormField
            label="Číslo účtu nebo IBAN"
            name="account"
            required
            :help="accountHelp"
            :error="accountError"
          >
            <UInput v-model="form.account" class="w-full" autocomplete="off" autofocus />
          </UFormField>
          <UFormField label="BIC (SWIFT)" name="bic" help="Nepovinný." :error="bicError">
            <UInput v-model="form.bic" class="w-full" autocomplete="off" />
          </UFormField>
          <UFormField
            label="Vaše heslo do administrace"
            name="password"
            required
            help="Změnu potvrzuje heslo a všem správcům o ní přijde e-mail."
            :error="passwordError"
          >
            <UInput
              v-model="form.password"
              type="password"
              class="w-full"
              autocomplete="current-password"
            />
          </UFormField>
        </UForm>
      </template>
      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton label="Zrušit" color="neutral" variant="ghost" @click="open = false" />
          <UButton
            type="submit"
            form="bank-account-form"
            label="Změnit účet"
            icon="i-lucide-save"
            :loading="changing"
          />
        </div>
      </template>
    </UModal>
  </UCard>
</template>
