<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { useToast } from '@nuxt/ui/composables';
import { useMutation, useQueryClient } from '@tanstack/vue-query';
import {
  DEFAULT_EMAIL_PHRASES,
  EMAIL_TEMPLATES,
  emailPhraseFields,
  emailPhraseKeysOf,
  emailTemplateFields,
  hasBrokenPlaceholder,
  unknownPlaceholders,
} from '@klotilda/domain';
import type {
  EmailPhraseKey,
  EmailPhrases,
  EmailPreview,
  EmailTemplate,
  EmailTemplateKey,
  EmailText,
} from '@klotilda/domain';
import PageHeader from '@/components/PageHeader.vue';
import SaveBar from '@/components/SaveBar.vue';
import { services } from '@/app/api';
import { EMAIL_PHRASES_QUERY_KEY, useEmailPhrases } from '@/app/email-phrases';
import { EMAIL_TEMPLATES_QUERY_KEY, useEmailTemplates } from '@/app/email-templates';
import { describeError } from '@/app/errors';
import { pick } from '@/app/form-values';
import { EMAIL_PHRASE_LABELS, EMAIL_PLACEHOLDER_LABELS, EMAIL_TEMPLATE_LABELS } from '@/app/labels';
import { useUnsavedChanges } from '@/app/unsaved-changes';
import { describeIssue, formSchema, VALIDATE_ON } from '@/app/validation';

const props = defineProps<{ templateKey: EmailTemplateKey }>();

interface TemplateValues extends EmailText {
  enabled: boolean;
}
/** The e-mail's own texts and, under their keys, the sentences the e-shop adds to it. */
type TemplateForm = TemplateValues & Partial<EmailPhrases>;

/** How long the preview waits for typing to pause before it asks the API. */
const PREVIEW_DELAY_MS = 400;
const TEXT_FIELDS = ['subject', 'heading', 'body'] as const;
const TEMPLATE_FIELDS = [...TEXT_FIELDS, 'enabled'] as const;
const PHRASE_MAX_LENGTH = emailPhraseFields.text.maxLength;

const toast = useToast();
const queryClient = useQueryClient();
const { byKey, isError, isPending } = useEmailTemplates();
const { byKey: phraseRows, isError: phrasesFailed, isPending: phrasesPending } = useEmailPhrases();
const template = computed<EmailTemplate | undefined>(() => byKey.value.get(props.templateKey));
const definition = computed(() => EMAIL_TEMPLATES[props.templateKey]);
const labels = computed(() => EMAIL_TEMPLATE_LABELS[props.templateKey]);

const phraseKeys = emailPhraseKeysOf(props.templateKey);
/** The sentences the database has a row for; one without it goes out with its default text. */
const editablePhrases = computed(() => phraseKeys.filter((key) => phraseRows.value.has(key)));

const form = reactive<TemplateForm>({
  subject: '',
  heading: '',
  body: '',
  enabled: true,
  ...Object.fromEntries(phraseKeys.map((key) => [key, ''])),
});
const changes = useUnsavedChanges(form);

/** The key is fixed per row, so the form checks only what the admin may change. */
const { key: _key, ...checkedFields } = emailTemplateFields;
const schema = formSchema(checkedFields, 'patch');

/** A template and its sentences as the form edits them. */
function toForm(loaded: EmailTemplate): TemplateForm {
  return {
    subject: loaded.subject,
    heading: loaded.heading,
    body: loaded.body ?? '',
    enabled: loaded.enabled ?? true,
    ...Object.fromEntries(phraseKeys.map((key) => [key, phraseRows.value.get(key)?.text ?? ''])),
  };
}

watch(
  [template, phraseRows],
  ([loaded]) => {
    if (loaded) changes.load(toForm(loaded));
  },
  { immediate: true }
);

/** How a placeholder is written in the text (`{{vs}}`). */
const token = (name: string) => `{{${name}}}`;

/** What is wrong with a field's placeholders: the customer would see them as written. */
function placeholderError(text: string): string | undefined {
  const unknown = unknownPlaceholders(text, definition.value.placeholders);
  if (unknown.length) return `Neznámá značka ${unknown.map(token).join(', ')}`;
  if (hasBrokenPlaceholder(text)) return 'Značka se píše celá ve dvojitých závorkách, např. {{vs}}';
  return undefined;
}

const placeholderErrors = computed(
  () =>
    Object.fromEntries(
      TEXT_FIELDS.map((field) => [field, placeholderError(form[field])])
    ) as Record<(typeof TEXT_FIELDS)[number], string | undefined>
);
/** What the API would refuse in a sentence, or the customer would see as written. */
const phraseError = (text = '') =>
  text.trim()
    ? placeholderError(text)
    : describeIssue({ path: 'text', code: 'required', params: {} });
const phraseErrors = computed(
  () => new Map(editablePhrases.value.map((key) => [key, phraseError(form[key])]))
);
const hasTextErrors = computed(() =>
  [...Object.values(placeholderErrors.value), ...phraseErrors.value.values()].some(Boolean)
);

function restoreDefaults() {
  const { subject, heading, body } = definition.value;
  Object.assign(
    form,
    { subject, heading, body },
    pick(DEFAULT_EMAIL_PHRASES, editablePhrases.value)
  );
}

const isDefault = computed(
  () =>
    TEXT_FIELDS.every((field) => form[field] === definition.value[field]) &&
    editablePhrases.value.every((key) => form[key] === DEFAULT_EMAIL_PHRASES[key])
);

/** A saved row takes its place in the list the page reads, so the form never sees the old one. */
function keepSaved<Row extends { id: string }>(queryKey: string[], saved: Row) {
  queryClient.setQueryData<Row[]>(queryKey, (rows) =>
    rows?.map((row) => (row.id === saved.id ? saved : row))
  );
}

async function saveTemplate(values: Partial<TemplateValues>) {
  const saved = await services.emailTemplates.update(template.value!.id, values);
  keepSaved(EMAIL_TEMPLATES_QUERY_KEY, saved);
}

async function savePhrase(key: EmailPhraseKey, text: string | undefined) {
  const saved = await services.emailPhrases.update(phraseRows.value.get(key)!.id, { text });
  keepSaved(EMAIL_PHRASES_QUERY_KEY, saved);
}

/** Saves the e-mail's row and those of its sentences that changed. */
async function saveChanged(sent: TemplateForm) {
  const changed = changes.changed.value;
  const templateFields = TEMPLATE_FIELDS.filter((name) => changed.includes(name));
  const phrases = editablePhrases.value.filter((key) => changed.includes(key));
  await Promise.all([
    ...(templateFields.length ? [saveTemplate(pick(sent, templateFields))] : []),
    ...phrases.map((key) => savePhrase(key, sent[key])),
  ]);
}

/** Saves what changed, as it was when sent. */
const save = useMutation({
  mutationFn: saveChanged,
  onSuccess: (_saved, sent) => {
    changes.markSaved(sent);
    toast.add({ title: 'Uloženo', color: 'success' });
  },
  onError: (err) => toast.add({ title: describeError(err), color: 'error' }),
});

function submit() {
  if (hasTextErrors.value) {
    toast.add({ title: 'Opravte prosím označené texty.', color: 'error' });
    return;
  }
  save.mutate({ ...form });
}

// ── The preview: the API renders the text around a sample order ────
const preview = ref<EmailPreview>();
/** Why the last preview failed, if it did. */
const previewError = ref<string>();
/** The sentence being edited: the preview shows an order whose e-mail holds it. */
const shownPhrase = ref<EmailPhraseKey>();
let previewTimer: ReturnType<typeof setTimeout> | undefined;
/** Only the answer to the latest request is shown; an older one arriving late is dropped. */
let previewRequest = 0;

async function loadPreview() {
  const request = ++previewRequest;
  const { subject, heading, body } = form;
  try {
    const answer = await services.emailTemplates.preview({
      key: props.templateKey,
      subject,
      heading,
      body,
      phrases: pick(form, editablePhrases.value),
      shownPhrase: shownPhrase.value,
    });
    if (request !== previewRequest) return;
    preview.value = answer;
    previewError.value = undefined;
  } catch (err) {
    if (request === previewRequest) previewError.value = describeError(err);
  }
}

watch(
  () => [
    form.subject,
    form.heading,
    form.body,
    ...phraseKeys.map((key) => form[key]),
    shownPhrase.value,
  ],
  () => {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(() => void loadPreview(), PREVIEW_DELAY_MS);
  },
  { immediate: true }
);
onBeforeUnmount(() => clearTimeout(previewTimer));

/** The preview frame's height: the e-mail's own, once it has loaded. */
const previewHeight = ref('36rem');
let previewFrame: HTMLIFrameElement | undefined;
/** The width last measured at: a change of height alone (our own resize) needs no new measure. */
let frameWidth = 0;

/** Sizes the frame to the e-mail it shows, again whenever the frame's width changes. */
function fitPreview(event: Event) {
  previewFrame = event.target as HTMLIFrameElement;
  frameWidth = previewFrame.clientWidth;
  measurePreview();
  frameObserver.disconnect();
  frameObserver.observe(previewFrame);
}

/** The e-mail's own height: its root box, which (unlike its scroll height) ignores the frame's. */
function measurePreview() {
  const content = previewFrame?.contentDocument?.documentElement;
  if (content) previewHeight.value = `${content.offsetHeight}px`;
}

const frameObserver = new ResizeObserver(() => {
  if (!previewFrame || previewFrame.clientWidth === frameWidth) return;
  frameWidth = previewFrame.clientWidth;
  requestAnimationFrame(measurePreview);
});
onBeforeUnmount(() => frameObserver.disconnect());
</script>

<template>
  <PageHeader :title="labels.name" :back="{ name: 'email-templates' }" />

  <UAlert v-if="isError" title="E-mail se nepodařilo načíst." color="error" variant="soft" />
  <UAlert
    v-else-if="!isPending && !template"
    title="Tento e-mail v databázi chybí."
    description="E-shop ho posílá s výchozím textem. Upravit ho půjde, až se doplní migrací."
    color="warning"
    variant="soft"
  />
  <div v-else-if="!template || phrasesPending" class="grid gap-4 lg:grid-cols-2" aria-busy="true">
    <USkeleton class="h-96" />
    <USkeleton class="h-96" />
  </div>
  <div v-else class="grid items-start gap-4 lg:grid-cols-2">
    <UForm
      :schema="schema"
      :state="form"
      :validate-on="VALIDATE_ON"
      class="space-y-4"
      @submit="submit"
    >
      <UCard>
        <p class="mb-4 text-sm text-muted">
          {{ labels.when }}
          {{ definition.to === 'artist' ? 'Chodí na vaši adresu.' : '' }}
        </p>
        <div class="space-y-4">
          <UFormField label="Předmět" name="subject" required :error="placeholderErrors.subject">
            <UInput v-model="form.subject" class="w-full" />
          </UFormField>
          <UFormField label="Nadpis" name="heading" required :error="placeholderErrors.heading">
            <UInput v-model="form.heading" class="w-full" />
          </UFormField>
          <UFormField
            label="Text"
            name="body"
            help="Prázdný řádek začne nový odstavec. Za text e-shop doplní údaje z objednávky."
            :error="placeholderErrors.body"
          >
            <UTextarea v-model="form.body" :rows="6" autoresize class="w-full" />
          </UFormField>
        </div>
        <USwitch
          v-if="!definition.required"
          v-model="form.enabled"
          label="Posílat"
          description="Vypnutý e-mail e-shop neposílá."
          class="mt-4"
        />
        <p v-else class="mt-4 text-sm text-muted">
          Tento e-mail se posílá vždy: zákazník musí dostat potvrzení objednávky.
        </p>
        <UButton
          class="mt-4"
          icon="i-lucide-rotate-ccw"
          label="Obnovit výchozí text"
          color="neutral"
          variant="soft"
          :disabled="isDefault"
          @click="restoreDefaults"
        />
      </UCard>

      <UAlert
        v-if="phrasesFailed"
        title="Věty podle objednávky se nepodařilo načíst."
        color="error"
        variant="soft"
      />
      <UCard v-else-if="editablePhrases.length">
        <template #header><h2 class="font-semibold">Věty podle objednávky</h2></template>
        <p class="mb-4 text-sm text-muted">
          E-shop je přidá za text jen tehdy, když se objednávky týkají. Náhled ukáže tu, kterou
          právě upravujete.
        </p>
        <div class="space-y-4">
          <UFormField
            v-for="key in editablePhrases"
            :key="key"
            :label="EMAIL_PHRASE_LABELS[key]"
            required
            :error="phraseErrors.get(key)"
          >
            <UTextarea
              v-model="form[key]"
              :rows="2"
              autoresize
              :maxlength="PHRASE_MAX_LENGTH"
              class="w-full"
              @focus="shownPhrase = key"
            />
          </UFormField>
        </div>
      </UCard>

      <UCard>
        <template #header><h2 class="font-semibold">Značky</h2></template>
        <p class="mb-3 text-sm text-muted">
          Do předmětu, nadpisu, textu i vět můžete vložit značku, e-shop ji nahradí údajem z
          objednávky.
        </p>
        <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <template v-for="name in definition.placeholders" :key="name">
            <dt><code v-text="token(name)" /></dt>
            <dd class="text-muted">{{ EMAIL_PLACEHOLDER_LABELS[name] }}</dd>
          </template>
        </dl>
      </UCard>

      <SaveBar
        :dirty="changes.dirty.value"
        :saving="save.isPending.value"
        :cancel-to="{ name: 'email-templates' }"
      />
    </UForm>

    <!-- On a wide screen the preview stays beside the form, scrolling on its own. -->
    <UCard
      class="lg:sticky lg:top-0 lg:flex lg:max-h-[calc(100dvh-7rem)] lg:flex-col"
      :ui="{ body: 'lg:min-h-0 lg:flex-1 lg:overflow-y-auto' }"
    >
      <template #header>
        <h2 class="font-semibold">Náhled</h2>
        <p class="text-xs text-muted">S ukázkovou objednávkou, tak jak e-mail odejde.</p>
      </template>
      <UAlert
        v-if="previewError"
        :title="`Náhled se nepodařilo připravit: ${previewError}`"
        color="warning"
        variant="soft"
        class="mb-3"
      />
      <template v-if="preview">
        <p class="mb-3 text-sm">
          <span class="text-muted">Předmět:</span>{{ ' ' }}
          <span class="font-medium text-highlighted">{{ preview.subject }}</span>
        </p>
        <!-- The API's HTML, isolated: no scripts run in it. Same origin only so the page can read
             its height and show the whole e-mail without a second scrollbar. -->
        <iframe
          :srcdoc="preview.html"
          sandbox="allow-same-origin"
          title="Náhled e-mailu"
          class="w-full rounded-md bg-white ring ring-default"
          :style="{ height: previewHeight }"
          @load="fitPreview"
        />
      </template>
      <USkeleton v-else-if="!previewError" class="h-[36rem] w-full" />
    </UCard>
  </div>
</template>
