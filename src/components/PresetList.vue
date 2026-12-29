<template>
  <div class="preset-list">
    <div class="preset-toolbar">
      <input
        v-if="presets.length > FILTER_THRESHOLD"
        v-model="filter"
        class="preset-filter"
        type="search"
        placeholder="Filter presets"
        aria-label="Filter presets"
      >
      <button
        class="ui button mini primary"
        type="button"
        @click="submitOpen = !submitOpen"
      >
        Submit current palette as preset
      </button>
    </div>

    <form
      v-if="submitOpen"
      class="ui form mini submit-form"
      @submit.prevent
    >
      <h3>Submit a preset</h3>
      <p>
        This opens a prefilled GitHub page. Nothing is sent until you commit it there,
        and if you can't push to the repository GitHub will offer to fork it and open a pull request.
        Presets are published publicly under the repository's MIT license.
      </p>
      <div class="field">
        <label for="preset-name">Name</label>
        <input
          id="preset-name"
          v-model="draft.name"
          type="text"
          maxlength="60"
          required
        >
      </div>
      <div class="field">
        <label for="preset-description">Description</label>
        <input
          id="preset-description"
          v-model="draft.description"
          type="text"
          maxlength="280"
        >
      </div>
      <div class="field">
        <label for="preset-author">GitHub username (optional)</label>
        <input
          id="preset-author"
          v-model="draft.author"
          type="text"
          maxlength="39"
        >
      </div>

      <p
        v-if="submitErrors.length"
        class="submit-errors"
        role="alert"
      >
        {{ submitErrors.join('. ') }}
      </p>

      <template v-if="submission">
        <p>
          This is the exact file that will be proposed as
          <code>presets/{{ submission.filename }}</code>:
        </p>
        <pre class="submit-preview">{{ submission.json }}</pre>
        <p v-if="!submission.link">
          This preset is too large for a prefilled link. Download the file and add it to the
          <code>presets/</code> folder in a pull request.
        </p>
        <a
          v-if="submission.link"
          class="ui button mini positive"
          :href="submission.link.url"
          target="_blank"
          rel="noopener noreferrer"
        >
          Continue on GitHub
        </a>
        <a
          v-else
          class="ui button mini"
          :href="downloadUrl"
          :download="submission.filename"
        >
          Download {{ submission.filename }}
        </a>
      </template>
      <button
        v-else
        class="ui button mini"
        type="button"
        @click="prepareSubmission"
      >
        Review file
      </button>
    </form>

    <p
      v-if="visiblePresets.length === 0"
      class="preset-empty"
    >
      No presets match.
    </p>

    <div class="preset-grid">
      <article
        v-for="preset in visiblePresets"
        :key="preset.slug"
        class="preset-card"
      >
        <MiniPalette
          :swatches="preset.swatches"
          :contrast="preset.model.contrast"
        />
        <div class="preset-body">
          <h3>{{ preset.name }}</h3>
          <p
            v-if="preset.description"
            class="preset-description"
          >
            {{ preset.description }}
          </p>
          <p
            v-if="preset.author"
            class="preset-author"
          >
            by
            <a
              :href="`https://github.com/${preset.author}`"
              target="_blank"
              rel="noopener noreferrer"
            >@{{ preset.author }}</a>
          </p>
          <div class="preset-actions">
            <button
              class="ui button mini primary"
              type="button"
              @click="emit('use', preset.model)"
            >
              Use preset
            </button>
            <button
              class="ui button mini basic"
              type="button"
              @click="copyLink(preset)"
            >
              {{ copiedSlug === preset.slug ? 'Link copied' : 'Copy link' }}
            </button>
          </div>
        </div>
      </article>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import MiniPalette from './MiniPalette.vue';
import { generateSwatches } from '../core/palette';
import type { Model, Swatch } from '../core/palette';
import { buildSubmitLink, makePreset } from '../core/preset';
import { buildShareUrl } from '../core/state';
import { isValidSlug, validatePreset } from '../core/validate';

const props = defineProps<{
  currentModel: Model;
}>();

const emit = defineEmits<{
  (e: 'use', model: Model): void;
}>();

const FILTER_THRESHOLD = 12;

interface PresetCard {
  slug: string;
  name: string;
  description: string;
  author?: string;
  model: Model;
  swatches: Swatch[][];
}

// Presets are bundled at build time. Every file is validated again here; invalid files are skipped.
const files = import.meta.glob<unknown>('../../presets/*.json', { eager: true, import: 'default' });

const presets: PresetCard[] = Object.entries(files)
  .flatMap(([path, content]) => {
    const slug = path.split('/').pop()!.replace(/\.json$/, '');
    const result = validatePreset(content);
    if (!isValidSlug(slug) || !result.ok) {
      return [];
    }
    const { name, description, author, model } = result.value;
    return [{ slug, name, description, author, model, swatches: generateSwatches(model) }];
  })
  .sort((a, b) => (a.slug === 'default' ? -1 : b.slug === 'default' ? 1 : a.name.localeCompare(b.name)));

const filter = ref('');
const visiblePresets = computed(() => {
  const q = filter.value.trim().toLowerCase();
  return q === ''
    ? presets
    : presets.filter((p) => `${p.name} ${p.description} ${p.author ?? ''}`.toLowerCase().includes(q));
});

const copiedSlug = ref('');
let copiedTimer: ReturnType<typeof setTimeout> | undefined;

const copyLink = async (preset: PresetCard): Promise<void> => {
  const url = buildShareUrl(window.location.href, preset.model);
  try {
    await navigator.clipboard.writeText(url);
    copiedSlug.value = preset.slug;
  } catch {
    window.prompt('Copy this link', url);
  }
  clearTimeout(copiedTimer);
  copiedTimer = setTimeout(() => {
    copiedSlug.value = '';
  }, 2000);
};

const submitOpen = ref(false);
const draft = reactive({ name: '', description: '', author: '' });
const submitErrors = ref<string[]>([]);
const submission = ref<ReturnType<typeof buildSubmitLink> | null>(null);

// Any change to the form or the palette invalidates the reviewed file.
watch([() => draft.name, () => draft.description, () => draft.author, () => props.currentModel], () => {
  submission.value = null;
  submitErrors.value = [];
}, { deep: true });

const prepareSubmission = (): void => {
  const result = makePreset({ ...draft, model: props.currentModel });
  if (!result.ok) {
    submitErrors.value = result.errors;
    return;
  }
  submitErrors.value = [];
  submission.value = buildSubmitLink(result.value);
};

const downloadUrl = computed(() => (
  submission.value
    ? `data:application/json;charset=utf-8,${encodeURIComponent(submission.value.json)}`
    : ''
));

onBeforeUnmount(() => clearTimeout(copiedTimer));
</script>

<style scoped>
.preset-toolbar {
  display: flex;
  gap: 1rem;
  align-items: center;
  justify-content: flex-end;
  margin-bottom: 1rem;
}

.preset-filter {
  flex: 1;
  max-width: 20rem;
  margin-right: auto;
}

.submit-form {
  max-width: 48rem;
  margin-bottom: 1.5rem;
  padding: 1rem;
  border: 1px solid #e0e0e0;
  border-radius: 4px;
  background: #f9fafb;
}

.submit-errors {
  color: #9f3a38;
}

.submit-preview {
  max-height: 16rem;
  overflow: auto;
  padding: 0.75rem;
  background: #1d1f21;
  color: #c5c8c6;
  font-size: 12px;
  line-height: 1.4;
}

.preset-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 1rem;
}

.preset-card {
  border: 1px solid #e0e0e0;
  border-radius: 4px;
  background: #fff;
  overflow: hidden;
}

.preset-body {
  padding: 0 0.75rem 0.75rem;
}

.preset-body h3 {
  margin: 0 0 0.25rem;
}

.preset-description,
.preset-author {
  margin: 0 0 0.5rem;
  font-size: 0.85rem;
  color: #666;
}

.preset-actions {
  display: flex;
  gap: 0.5rem;
}

.preset-empty {
  color: #666;
}
</style>
