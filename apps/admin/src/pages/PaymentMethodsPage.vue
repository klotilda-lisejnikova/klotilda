<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useToast } from '@nuxt/ui/composables';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { ApiError } from '@eleansphere/entity-core';
import { PAYMENT_KINDS, paymentMethodFields, toCode } from '@klotilda/domain';
import type {
  BankAccountChange,
  OrderDeadlines,
  PaymentKind,
  PaymentMethod,
} from '@klotilda/domain';
import BankAccountCard from '@/components/BankAccountCard.vue';
import ConfirmDelete from '@/components/ConfirmDelete.vue';
import PageHeader from '@/components/PageHeader.vue';
import UnpaidOrdersForm from '@/components/UnpaidOrdersForm.vue';
import { services } from '@/app/api';
import { describeError } from '@/app/errors';
import { emptyToNull } from '@/app/form-values';
import { formatCzk } from '@/app/format';
import { PAYMENT_KIND_LABELS } from '@/app/labels';
import { useLegalVersions } from '@/app/legal-documents';
import { ORDER_SETTINGS_QUERY_KEY, useOrderSettings } from '@/app/order-settings';
import { PAYMENT_METHODS_QUERY_KEY, usePaymentMethods } from '@/app/payment-methods';
import { moveButtonKey, useDragReorder, useListReorder } from '@/app/reorder';
import { formSchema, VALIDATE_ON } from '@/app/validation';

interface MethodForm {
  name_cs: string;
  name_en: string;
  code: string;
  description_cs: string;
  description_en: string;
  fee: number | undefined;
  kind: PaymentKind;
  active: boolean;
}

const FORBIDDEN = 403;
const CONFLICT = 409;
const TOO_MANY_REQUESTS = 429;
const BANK_ACCOUNT_QUERY_KEY = ['bank-account'];
const FEE_STEP = 10;
const EMPTY_FORM: MethodForm = {
  name_cs: '',
  name_en: '',
  code: '',
  description_cs: '',
  description_en: '',
  fee: undefined,
  kind: 'bank_transfer',
  active: true,
};
const KIND_ITEMS = PAYMENT_KINDS.map((kind) => ({
  value: kind,
  label: PAYMENT_KIND_LABELS[kind],
}));
/** What each kind means for the customer and for the orders, under the choice in the form. */
const KIND_HELP: Record<PaymentKind, string> = {
  bank_transfer:
    'Zákazník dostane číslo účtu, variabilní symbol a QR kód. Objednávka se odesílá po připsání platby.',
  cash: 'Pokladna ji nabídne jen k osobnímu odběru. Objednávku připravíte hned, platbu potvrdíte při předání.',
};

const toast = useToast();
const queryClient = useQueryClient();
const { methods, isPending, isError } = usePaymentMethods();

function refresh() {
  void queryClient.invalidateQueries({ queryKey: PAYMENT_METHODS_QUERY_KEY });
}

// ── The dialog for adding and editing ───────────────────────────────
const editing = ref<PaymentMethod | null>(null);
const dialogOpen = ref(false);
const form = reactive<MethodForm>({ ...EMPTY_FORM });
/** A new method's code follows its name until the admin edits the code. */
const codeTouched = ref(false);
const isNew = computed(() => editing.value === null);
const schema = computed(() => formSchema(paymentMethodFields, isNew.value ? 'create' : 'patch'));

function openDialog(method: PaymentMethod | null) {
  editing.value = method;
  Object.assign(form, {
    name_cs: method?.name_cs ?? '',
    name_en: method?.name_en ?? '',
    code: method?.code ?? '',
    description_cs: method?.description_cs ?? '',
    description_en: method?.description_en ?? '',
    fee: method?.fee ?? undefined,
    kind: method?.kind ?? EMPTY_FORM.kind,
    active: method?.active ?? true,
  });
  codeTouched.value = method !== null;
  dialogOpen.value = true;
}

watch(
  () => form.name_cs,
  (name) => {
    if (!codeTouched.value) form.code = toCode(name);
  }
);

const nextSortOrder = computed(
  () => Math.max(-1, ...methods.value.map((method) => method.sortOrder ?? 0)) + 1
);

const save = useMutation({
  mutationFn: () => {
    const values = emptyToNull({ ...form, fee: form.fee ?? 0 });
    return editing.value
      ? services.paymentMethods.update(editing.value.id, values)
      : services.paymentMethods.create({ ...values, sortOrder: nextSortOrder.value });
  },
  onSuccess: () => {
    refresh();
    dialogOpen.value = false;
    toast.add({ title: 'Uloženo', color: 'success' });
  },
  onError: (err) =>
    toast.add({
      title:
        err instanceof ApiError && err.status === CONFLICT
          ? 'Platba s tímto kódem už existuje.'
          : describeError(err),
      color: 'error',
    }),
});

// ── In the shop or not ──────────────────────────────────────────────
const switching = reactive(new Set<string>());

const setActive = useMutation({
  mutationFn: ({ method, active }: { method: PaymentMethod; active: boolean }) =>
    services.paymentMethods.update(method.id, { active }),
  onMutate: ({ method }) => {
    switching.add(method.id);
  },
  onSuccess: (_saved, { active }) =>
    toast.add({ title: active ? 'Platba je v nabídce' : 'Platba skryta', color: 'success' }),
  onError: (err) => toast.add({ title: describeError(err), color: 'error' }),
  onSettled: (_saved, _err, { method }) => {
    switching.delete(method.id);
    refresh();
  },
});

// ── Order and deleting ──────────────────────────────────────────────
const { move, moveByArrow } = useListReorder({
  queryKey: PAYMENT_METHODS_QUERY_KEY,
  items: () => methods.value,
  save: (ids) => services.paymentMethods.reorder(ids),
  onError: (err) => toast.add({ title: describeError(err), color: 'error' }),
  onSettled: refresh,
});

const drag = useDragReorder<'methods'>((_group, from, to) => move(from, to));

const remove = useMutation({
  mutationFn: (method: PaymentMethod) => services.paymentMethods.delete(method.id),
  onSuccess: () => {
    refresh();
    toast.add({ title: 'Platba smazána', color: 'success' });
  },
  onError: (err) => toast.add({ title: describeError(err), color: 'error' }),
});

// ── The bank account ────────────────────────────────────────────────
const accountOpen = ref(false);
const passwordError = ref<string>();
const { data: bankAccount, isError: accountFailed } = useQuery({
  queryKey: BANK_ACCOUNT_QUERY_KEY,
  queryFn: () => services.bankAccount.current(),
});

watch(accountOpen, () => {
  passwordError.value = undefined;
});

/** A refused password is said at its field, anything else in a toast. */
function accountRefused(err: unknown) {
  if (err instanceof ApiError && err.status === FORBIDDEN) {
    passwordError.value = 'Heslo nesouhlasí.';
  } else if (err instanceof ApiError && err.status === TOO_MANY_REQUESTS) {
    passwordError.value = 'Moc pokusů. Zkuste to za čtvrt hodiny.';
  } else {
    toast.add({ title: describeError(err), color: 'error' });
  }
}

/** The request holds the password: nothing of it is kept once it is answered (with `gcTime: 0`). */
function forgetRequest(): void {
  changeAccount.reset();
}

const changeAccount = useMutation({
  mutationFn: (request: BankAccountChange) => services.bankAccount.change(request),
  gcTime: 0,
  onMutate: () => {
    passwordError.value = undefined;
  },
  onSuccess: ({ account, notice }) => {
    queryClient.setQueryData(BANK_ACCOUNT_QUERY_KEY, account);
    accountOpen.value = false;
    toast.add({
      title: notice === 'skipped' ? 'Tenhle účet už tu byl' : 'Účet změněn',
      description:
        notice === 'failed' ? 'E-mail o změně se nepodařilo poslat všem správcům.' : undefined,
      color: notice === 'failed' ? 'warning' : 'success',
    });
  },
  onError: accountRefused,
  onSettled: forgetRequest,
});

// ── How long unpaid orders wait ─────────────────────────────────────
const { data: orderSettings, isError: settingsFailed } = useOrderSettings();
const { byDocument } = useLegalVersions();
/** The due days the terms in force carry, when their text takes them from the setting. */
const termsDueDays = computed(() => byDocument.value.terms.published[0]?.paymentDueDays ?? null);

const saveSettings = useMutation({
  mutationFn: (changes: Partial<OrderDeadlines>) =>
    services.orderSettings.update(orderSettings.value!.id, changes),
  onSuccess: (updated) => {
    queryClient.setQueryData(ORDER_SETTINGS_QUERY_KEY, updated);
    toast.add({ title: 'Uloženo', color: 'success' });
  },
  onError: (err) => toast.add({ title: describeError(err), color: 'error' }),
});
</script>

<template>
  <PageHeader title="Platby">
    <template #actions>
      <UButton icon="i-lucide-plus" label="Nová platba" @click="openDialog(null)" />
    </template>
  </PageHeader>

  <p class="mb-4 max-w-2xl text-sm text-muted">
    Způsoby platby, které e-shop nabízí v pokladně, v pořadí jako tady. Poplatek se připočte k
    objednávce. Hotovost pokladna nabídne jen k osobnímu odběru. Objednávky si pamatují název a
    poplatek z doby objednání, takže úprava ani smazání platby starší objednávky nezmění.
  </p>

  <UAlert
    v-if="isError"
    title="Způsoby platby se nepodařilo načíst."
    color="error"
    variant="soft"
  />
  <div v-else-if="isPending" class="space-y-2">
    <USkeleton v-for="line in 2" :key="line" class="h-16 w-full" />
  </div>
  <UCard v-else-if="methods.length === 0" class="text-center text-sm text-muted">
    Zatím žádná platba. Bez ní nejde objednat.
  </UCard>
  <ul
    v-else
    class="divide-y divide-default overflow-hidden rounded-lg bg-default ring ring-default"
    @dragover.prevent
    @drop.prevent
  >
    <li
      v-for="(method, index) in methods"
      :key="method.id"
      class="flex items-center gap-3 bg-default px-4 py-3 transition"
      :class="{
        'opacity-40': drag.isDragged('methods', index),
        'bg-elevated': drag.isTarget('methods', index),
      }"
      data-drag-item
      v-bind="drag.target('methods', index)"
    >
      <span
        class="hidden shrink-0 cursor-grab text-dimmed sm:block"
        aria-hidden="true"
        v-bind="drag.source('methods', index)"
      >
        <UIcon name="i-lucide-grip-vertical" class="block size-4" />
      </span>
      <div class="flex shrink-0 flex-col">
        <UButton
          icon="i-lucide-chevron-up"
          color="neutral"
          variant="ghost"
          size="xs"
          :disabled="index === 0"
          :aria-label="`Posunout ${method.name_cs} výš`"
          :data-move="moveButtonKey(method.id, 'back')"
          @click="moveByArrow(index, 'back')"
        />
        <UButton
          icon="i-lucide-chevron-down"
          color="neutral"
          variant="ghost"
          size="xs"
          :disabled="index === methods.length - 1"
          :aria-label="`Posunout ${method.name_cs} níž`"
          :data-move="moveButtonKey(method.id, 'forward')"
          @click="moveByArrow(index, 'forward')"
        />
      </div>

      <div class="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2">
        <div class="mr-auto min-w-0">
          <p class="font-medium break-words text-highlighted">
            {{ method.name_cs }}
            <span class="ml-1 font-normal text-muted tabular-nums">
              · {{ method.fee === 0 ? 'bez poplatku' : `poplatek ${formatCzk(method.fee)}` }}
            </span>
          </p>
          <p class="text-xs break-words text-muted">
            {{ PAYMENT_KIND_LABELS[method.kind] }}
          </p>
        </div>

        <div class="flex items-center gap-1">
          <USwitch
            :model-value="method.active ?? true"
            :loading="switching.has(method.id)"
            label="V nabídce"
            size="sm"
            class="mr-2"
            :ui="{ label: 'whitespace-nowrap' }"
            @update:model-value="(active) => setActive.mutate({ method, active })"
          />
          <UButton
            icon="i-lucide-pencil"
            label="Upravit"
            color="neutral"
            variant="soft"
            @click="openDialog(method)"
          />
          <ConfirmDelete
            compact
            :question="`Smazat platbu ${method.name_cs}?`"
            :loading="remove.isPending.value"
            @confirm="remove.mutate(method)"
          />
        </div>
      </div>
    </li>
  </ul>

  <BankAccountCard
    v-model:open="accountOpen"
    class="mt-6"
    :account="bankAccount"
    :failed="accountFailed"
    :changing="changeAccount.isPending.value"
    :password-error="passwordError"
    @change="changeAccount.mutate"
  />

  <UnpaidOrdersForm
    class="mt-6"
    :terms-due-days="termsDueDays"
    :settings="orderSettings"
    :failed="settingsFailed"
    :saving="saveSettings.isPending.value"
    @save="saveSettings.mutate"
  />

  <UModal v-model:open="dialogOpen" :title="isNew ? 'Nová platba' : `Upravit ${editing?.name_cs}`">
    <template #body>
      <UForm
        id="payment-method-form"
        :schema="schema"
        :state="form"
        :validate-on="VALIDATE_ON"
        class="space-y-4"
        @submit="save.mutate()"
      >
        <UFormField label="Název" name="name_cs" required>
          <UInput v-model="form.name_cs" class="w-full" autofocus />
        </UFormField>
        <UFormField label="Název anglicky" name="name_en">
          <UInput v-model="form.name_en" class="w-full" />
        </UFormField>
        <UFormField label="Druh" name="kind" required :help="KIND_HELP[form.kind]">
          <USelect v-model="form.kind" :items="KIND_ITEMS" class="w-full" />
        </UFormField>
        <UFormField label="Poplatek (Kč)" name="fee" required help="0 znamená bez poplatku.">
          <UInputNumber v-model="form.fee" :min="0" :step="FEE_STEP" class="w-full" />
        </UFormField>
        <UFormField label="Popis v pokladně" name="description_cs" help="Nepovinné.">
          <UTextarea v-model="form.description_cs" :rows="2" autoresize class="w-full" />
        </UFormField>
        <UFormField label="Popis anglicky" name="description_en">
          <UTextarea v-model="form.description_en" :rows="2" autoresize class="w-full" />
        </UFormField>
        <UFormField
          label="Kód"
          name="code"
          required
          :help="
            isNew
              ? 'Vyplní se z názvu. Objednávky platbu poznají podle něj.'
              : 'Po změně kódu musí zákazník s rozpracovanou objednávkou platbu vybrat znovu.'
          "
        >
          <UInput v-model="form.code" class="w-full" @update:model-value="codeTouched = true" />
        </UFormField>
        <USwitch
          v-model="form.active"
          label="V nabídce"
          description="Vypnutou platbu pokladna nenabízí."
        />
      </UForm>
    </template>
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton label="Zrušit" color="neutral" variant="ghost" @click="dialogOpen = false" />
        <UButton
          type="submit"
          form="payment-method-form"
          label="Uložit"
          icon="i-lucide-save"
          :loading="save.isPending.value"
        />
      </div>
    </template>
  </UModal>
</template>
