<script setup lang="ts">
import { computed, reactive, watch } from 'vue';
import { useToast } from '@nuxt/ui/composables';
import { useRouter } from 'vue-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { GALLERY_ROWS, galleryItemFields } from '@klotilda/domain';
import type { GalleryItemWithImages, GalleryRow } from '@klotilda/domain';
import ConfirmDelete from '@/components/ConfirmDelete.vue';
import PageHeader from '@/components/PageHeader.vue';
import PhotoManager from '@/components/PhotoManager.vue';
import SaveBar from '@/components/SaveBar.vue';
import { services } from '@/app/api';
import { describeError } from '@/app/errors';
import { fetchGallery, GALLERY_QUERY_KEY } from '@/app/gallery';
import { emptyToNull, pick } from '@/app/form-values';
import { NO_CATEGORY, toCategoryChoice, toCategoryId, useCategories } from '@/app/categories';
import { useUnsavedChanges } from '@/app/unsaved-changes';
import { formSchema, VALIDATE_ON } from '@/app/validation';

const props = defineProps<{ id?: string }>();

interface GalleryForm {
  title_cs: string;
  title_en: string;
  categoryId: string;
  row: GalleryRow;
  active: boolean;
}

const EMPTY_FORM: GalleryForm = {
  title_cs: '',
  title_en: '',
  categoryId: NO_CATEGORY,
  row: GALLERY_ROWS[0],
  active: true,
};

const toast = useToast();
const router = useRouter();
const queryClient = useQueryClient();
const isNew = computed(() => !props.id);
const { selectItems } = useCategories();
const categoryItems = computed(() => [
  { value: NO_CATEGORY, label: 'Bez kategorie' },
  ...selectItems.value,
]);
const rowItems = GALLERY_ROWS.map((row) => ({ value: row, label: `${row}. řada` }));
const form = reactive<GalleryForm>({ ...EMPTY_FORM });
const changes = useUnsavedChanges(form);

/**
 * The category is picked from a list that also offers "none", so the form doesn't check it; the
 * place in the row is set by dragging in the gallery, not here.
 */
const { categoryId: _categoryId, sortOrder: _sortOrder, ...checkedFields } = galleryItemFields;
const schema = computed(() => formSchema(checkedFields, isNew.value ? 'create' : 'patch'));

/** The form's values as the API takes them. */
function toValues(values: GalleryForm) {
  return emptyToNull({
    ...values,
    categoryId: toCategoryId(values.categoryId),
  });
}

const {
  data: item,
  isError,
  refetch,
} = useQuery({
  queryKey: ['gallery-item', () => props.id],
  queryFn: () => services.gallery.getById(props.id!) as Promise<GalleryItemWithImages>,
  enabled: () => !isNew.value,
});

/** A gallery picture as the form edits it. */
function toForm(loaded: GalleryItemWithImages): GalleryForm {
  return {
    title_cs: loaded.title_cs,
    title_en: loaded.title_en ?? '',
    categoryId: toCategoryChoice(loaded.categoryId),
    row: loaded.row,
    active: loaded.active,
  };
}

watch(item, (loaded) => changes.load(loaded ? toForm(loaded) : { ...EMPTY_FORM }), {
  immediate: true,
});

/** The place after the last picture of `row`: where a new picture, or one moved there, goes. */
async function resolveEndOfRow(row: GalleryRow): Promise<number> {
  // Fresh, not the list as the gallery page last saw it: another tab may have added since.
  const gallery = await queryClient.fetchQuery({
    queryKey: GALLERY_QUERY_KEY,
    queryFn: fetchGallery,
    staleTime: 0,
  });
  const others = gallery.data.filter((other) => other.row === row && other.id !== props.id);
  return Math.max(-1, ...others.map((other) => other.sortOrder)) + 1;
}

/**
 * Saves the form as it was when sent: a new picture whole, an existing one only what changed.
 * A new picture, or one moved to the other row, goes to the end of its row.
 */
const save = useMutation({
  mutationFn: async (sent: GalleryForm) => {
    const values = toValues(sent);
    if (!props.id) {
      return services.gallery.create({ ...values, sortOrder: await resolveEndOfRow(sent.row) });
    }
    const changed = pick(values, changes.changed.value);
    const moved = 'row' in changed ? { sortOrder: await resolveEndOfRow(sent.row) } : {};
    return services.gallery.update(props.id, { ...changed, ...moved });
  },
  onSuccess: async (saved, sent) => {
    changes.markSaved(sent);
    void queryClient.invalidateQueries({ queryKey: GALLERY_QUERY_KEY });
    const title = isNew.value ? 'Uloženo. Teď nahrajte fotku.' : 'Uloženo';
    toast.add({ title, color: 'success' });
    if (isNew.value) {
      await router.replace({ name: 'gallery-item', params: { id: saved.id } });
    } else {
      await refetch();
    }
  },
  onError: (err) => toast.add({ title: describeError(err), color: 'error' }),
});

const remove = useMutation({
  mutationFn: () => services.gallery.delete(props.id!),
  onSuccess: async () => {
    changes.markSaved();
    void queryClient.invalidateQueries({ queryKey: GALLERY_QUERY_KEY });
    toast.add({ title: 'Smazáno', color: 'success' });
    await router.push({ name: 'gallery' });
  },
  onError: (err) => toast.add({ title: describeError(err), color: 'error' }),
});

function photoChanged() {
  void refetch();
  void queryClient.invalidateQueries({ queryKey: GALLERY_QUERY_KEY });
}
</script>

<template>
  <PageHeader
    :title="isNew ? 'Nová fotka do galerie' : form.title_cs || 'Galerie'"
    :back="{ name: 'gallery' }"
  >
    <template v-if="item" #actions>
      <ConfirmDelete
        :question="`Smazat ${item.title_cs} z galerie?`"
        detail="Smaže se i fotka."
        :loading="remove.isPending.value"
        @confirm="remove.mutate()"
      />
    </template>
  </PageHeader>

  <UAlert v-if="isError" title="Fotku se nepodařilo načíst." color="error" variant="soft" />
  <div v-else-if="!isNew && !item" class="grid gap-4 lg:grid-cols-5" aria-busy="true">
    <USkeleton class="h-80 lg:col-span-3" />
    <USkeleton class="h-64 lg:col-span-2" />
  </div>
  <!-- One form around both columns, so the save bar comes last, below the photo on a phone. -->
  <UForm
    v-else
    :schema="schema"
    :state="form"
    :validate-on="VALIDATE_ON"
    class="grid items-start gap-4 lg:grid-cols-5 lg:grid-rows-[auto_1fr]"
    @submit="save.mutate({ ...form })"
  >
    <div class="lg:col-span-3">
      <UCard>
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <UFormField label="Název" name="title_cs" required>
            <UInput v-model="form.title_cs" class="w-full" />
          </UFormField>
          <UFormField label="Název anglicky" name="title_en">
            <UInput v-model="form.title_en" class="w-full" />
          </UFormField>
          <UFormField label="Kategorie" name="categoryId" help="Jen štítek u fotky.">
            <USelect v-model="form.categoryId" :items="categoryItems" class="w-full" />
          </UFormField>
          <UFormField label="Řada" name="row" help="Na konec řady; pořadí změníte v galerii.">
            <USelect v-model="form.row" :items="rowItems" class="w-full" />
          </UFormField>
        </div>
        <USwitch
          v-model="form.active"
          label="Na webu"
          description="Vypnutá fotka se v galerii nezobrazí."
          class="mt-4"
        />
      </UCard>
    </div>

    <UCard class="lg:col-span-2 lg:row-span-2">
      <template #header><h2 class="font-semibold">Fotka</h2></template>
      <PhotoManager
        v-if="item"
        :service="services.gallery"
        :ref-id="item.id"
        :photos="item.images"
        single
        crop-hint="V galerii na webu se fotky střídají ve dvou výškách, takže se okraje mohou oříznout. Po kliknutí se ukáže celá fotka."
        @changed="photoChanged"
      />
      <p v-else class="text-sm text-muted">Fotku nahrajete, jakmile položku uložíte.</p>
    </UCard>

    <SaveBar
      class="lg:col-span-3"
      :dirty="changes.dirty.value"
      :saving="save.isPending.value"
      :cancel-to="{ name: 'gallery' }"
      :is-new="isNew"
    />
  </UForm>
</template>
