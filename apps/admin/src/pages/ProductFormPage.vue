<script setup lang="ts">
import { computed, nextTick, reactive, watch } from 'vue';
import { useToast } from '@nuxt/ui/composables';
import { useRoute, useRouter } from 'vue-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { DEFAULT_STOCK_COUNT, productFields } from '@klotilda/domain';
import type { ProductWithImages } from '@klotilda/domain';
import ConfirmDelete from '@/components/ConfirmDelete.vue';
import PageHeader from '@/components/PageHeader.vue';
import PhotoManager from '@/components/PhotoManager.vue';
import SaveBar from '@/components/SaveBar.vue';
import { services } from '@/app/api';
import { describeError } from '@/app/errors';
import { useListReturn } from '@/app/list-return';
import { emptyToNull, nullToEmpty, pick } from '@/app/form-values';
import { NO_CATEGORY, toCategoryChoice, toCategoryId, useCategories } from '@/app/categories';
import { useUnsavedChanges } from '@/app/unsaved-changes';
import { formSchema, VALIDATE_ON } from '@/app/validation';

const props = defineProps<{ id?: string }>();

interface ProductForm {
  name_cs: string;
  name_en: string;
  description_cs: string;
  description_en: string;
  details_cs: string;
  details_en: string;
  care_cs: string;
  care_en: string;
  price: number | undefined;
  categoryId: string;
  stockCount: number;
  active: boolean;
}

const EMPTY_FORM: ProductForm = {
  name_cs: '',
  name_en: '',
  description_cs: '',
  description_en: '',
  details_cs: '',
  details_en: '',
  care_cs: '',
  care_en: '',
  price: undefined,
  categoryId: NO_CATEGORY,
  stockCount: DEFAULT_STOCK_COUNT,
  active: true,
};

const toast = useToast();
const router = useRouter();
/** The products list as the admin left it (tab, category), or the plain list. */
const listLink = useListReturn('products');
const queryClient = useQueryClient();
const isNew = computed(() => !props.id);
/** The category is picked from a list that also offers "none", so the form doesn't check it. */
const { categoryId: _categoryId, ...checkedFields } = productFields;
const schema = computed(() => formSchema(checkedFields, isNew.value ? 'create' : 'patch'));
const { selectItems } = useCategories();
const categoryItems = computed(() => [
  { value: NO_CATEGORY, label: 'Bez kategorie' },
  ...selectItems.value,
]);
const form = reactive<ProductForm>({ ...EMPTY_FORM });
const changes = useUnsavedChanges(form);

const {
  data: product,
  isError,
  refetch,
} = useQuery({
  queryKey: ['product', () => props.id],
  queryFn: () => services.products.getById(props.id!) as Promise<ProductWithImages>,
  enabled: () => !isNew.value,
});

/** A product as the form edits it. */
function toForm(loaded: ProductWithImages): ProductForm {
  return {
    ...nullToEmpty({
      name_cs: loaded.name_cs,
      name_en: loaded.name_en,
      description_cs: loaded.description_cs,
      description_en: loaded.description_en,
      details_cs: loaded.details_cs,
      details_en: loaded.details_en,
      care_cs: loaded.care_cs,
      care_en: loaded.care_en,
    }),
    price: loaded.price,
    categoryId: toCategoryChoice(loaded.categoryId),
    stockCount: loaded.stockCount,
    active: loaded.active,
  };
}

watch(product, (loaded) => changes.load(loaded ? toForm(loaded) : { ...EMPTY_FORM }), {
  immediate: true,
});

/** A product just created opens on its photos, the next thing it needs. */
const PHOTOS_HASH = '#fotky';
const route = useRoute();
watch(
  () => Boolean(product.value) && route.hash === PHOTOS_HASH,
  async (showPhotos) => {
    if (!showPhotos) return;
    await nextTick();
    document.querySelector(PHOTOS_HASH)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  },
  { immediate: true }
);

/** The form's values as the API takes them. */
function toValues(values: ProductForm) {
  return {
    ...emptyToNull({ ...values }),
    price: values.price ?? 0,
    categoryId: toCategoryId(values.categoryId),
  };
}

/** Saves the form as it was when sent: a new product whole, an existing one only what changed. */
const save = useMutation({
  mutationFn: (sent: ProductForm) => {
    const values = toValues(sent);
    return props.id
      ? services.products.update(props.id, pick(values, changes.changed.value))
      : services.products.create(values);
  },
  onSuccess: async (saved, sent) => {
    changes.markSaved(sent);
    void queryClient.invalidateQueries({ queryKey: ['products'] });
    const title = isNew.value ? 'Uloženo. Teď můžete přidat fotky.' : 'Uloženo';
    toast.add({ title, color: 'success' });
    if (isNew.value) {
      await router.replace({ name: 'product', params: { id: saved.id }, hash: PHOTOS_HASH });
    } else {
      await refetch();
    }
  },
  onError: (err) => toast.add({ title: describeError(err), color: 'error' }),
});

const remove = useMutation({
  mutationFn: () => services.products.delete(props.id!),
  onSuccess: async () => {
    changes.markSaved();
    void queryClient.invalidateQueries({ queryKey: ['products'] });
    toast.add({ title: 'Produkt smazán', color: 'success' });
    await router.push(listLink);
  },
  onError: (err) => toast.add({ title: describeError(err), color: 'error' }),
});

function photosChanged() {
  void refetch();
  void queryClient.invalidateQueries({ queryKey: ['products'] });
}
</script>

<template>
  <PageHeader :title="isNew ? 'Nový produkt' : form.name_cs || 'Produkt'" :back="listLink">
    <template v-if="product" #actions>
      <ConfirmDelete
        :question="`Smazat produkt ${product.name_cs}?`"
        detail="Smažou se i jeho fotky. Objednávky, ve kterých je, zůstanou."
        :loading="remove.isPending.value"
        @confirm="remove.mutate()"
      />
    </template>
  </PageHeader>

  <UAlert v-if="isError" title="Produkt se nepodařilo načíst." color="error" variant="soft" />
  <div v-else-if="!isNew && !product" class="grid gap-4 lg:grid-cols-5" aria-busy="true">
    <USkeleton class="h-96 lg:col-span-3" />
    <USkeleton class="h-64 lg:col-span-2" />
  </div>
  <!-- One form around both columns, so the save bar comes last and stays in view on a phone
       too, below the photos. -->
  <UForm
    v-else
    :schema="schema"
    :state="form"
    :validate-on="VALIDATE_ON"
    class="grid items-start gap-4 lg:grid-cols-5 lg:grid-rows-[auto_1fr]"
    @submit="save.mutate({ ...form })"
  >
    <div class="space-y-4 lg:col-span-3">
      <UCard>
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <UFormField label="Název" name="name_cs" required>
            <UInput v-model="form.name_cs" class="w-full" />
          </UFormField>
          <UFormField label="Název anglicky" name="name_en">
            <UInput v-model="form.name_en" class="w-full" />
          </UFormField>
          <UFormField label="Popis" name="description_cs">
            <UTextarea v-model="form.description_cs" :rows="5" autoresize class="w-full" />
          </UFormField>
          <UFormField label="Popis anglicky" name="description_en">
            <UTextarea v-model="form.description_en" :rows="5" autoresize class="w-full" />
          </UFormField>
          <UFormField
            label="Rozměry a materiál"
            name="details_cs"
            help="Např. průměr 14 cm, kamenina. Prázdné se na webu nezobrazí."
          >
            <UTextarea v-model="form.details_cs" :rows="3" autoresize class="w-full" />
          </UFormField>
          <UFormField label="Rozměry a materiál anglicky" name="details_en">
            <UTextarea v-model="form.details_en" :rows="3" autoresize class="w-full" />
          </UFormField>
          <UFormField
            label="Péče"
            name="care_cs"
            help="Jak o kus pečovat. Prázdné se na webu nezobrazí."
          >
            <UTextarea v-model="form.care_cs" :rows="3" autoresize class="w-full" />
          </UFormField>
          <UFormField label="Péče anglicky" name="care_en">
            <UTextarea v-model="form.care_en" :rows="3" autoresize class="w-full" />
          </UFormField>
        </div>
      </UCard>

      <UCard>
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <UFormField label="Cena (Kč)" name="price" required>
            <UInputNumber v-model="form.price" :min="0" :step="10" class="w-full" />
          </UFormField>
          <UFormField label="Kategorie" name="categoryId">
            <USelect v-model="form.categoryId" :items="categoryItems" class="w-full" />
          </UFormField>
          <UFormField label="Kusů skladem" name="stockCount">
            <UInputNumber v-model="form.stockCount" :min="0" class="w-full" />
          </UFormField>
        </div>
        <USwitch
          v-model="form.active"
          label="V nabídce"
          description="Vypnutý produkt na webu není vidět."
          class="mt-4"
        />
      </UCard>
    </div>

    <UCard id="fotky" class="scroll-mt-4 lg:col-span-2 lg:row-span-2">
      <template #header><h2 class="font-semibold">Fotky</h2></template>
      <PhotoManager
        v-if="product"
        :service="services.products"
        :ref-id="product.id"
        :photos="product.images"
        @changed="photosChanged"
      />
      <p v-else class="text-sm text-muted">Fotky přidáte, jakmile produkt uložíte.</p>
    </UCard>

    <SaveBar
      class="lg:col-span-3"
      :dirty="changes.dirty.value"
      :saving="save.isPending.value"
      :cancel-to="listLink"
      :is-new="isNew"
    />
  </UForm>
</template>
