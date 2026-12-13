<script setup lang="ts">
import { ref } from 'vue';

defineProps<{
  /** What goes, for the question: „Smazat produkt Váza?" */
  question: string;
  /** What else goes with it. */
  detail?: string;
  loading?: boolean;
  /** Only the bin, for a row in a list. */
  compact?: boolean;
}>();
const emit = defineEmits<{ confirm: [] }>();

const open = ref(false);

function confirm() {
  open.value = false;
  emit('confirm');
}
</script>

<template>
  <UModal v-model:open="open" :title="question" :description="detail">
    <!-- The compact bin stays quiet until pointed at; the full button drops its word on a phone. -->
    <UButton
      v-if="compact"
      icon="i-lucide-trash-2"
      color="neutral"
      variant="ghost"
      class="hover:text-error focus-visible:text-error"
      aria-label="Smazat"
      :loading="loading"
    />
    <UButton
      v-else
      icon="i-lucide-trash-2"
      color="error"
      variant="soft"
      aria-label="Smazat"
      :loading="loading"
    >
      <span class="hidden sm:inline">Smazat</span>
    </UButton>
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton label="Nechat" color="neutral" variant="ghost" @click="open = false" />
        <UButton label="Smazat" color="error" @click="confirm" />
      </div>
    </template>
  </UModal>
</template>
