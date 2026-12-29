<template>
  <div class="color-wizard">
    <SettingsSidebar
      :model="settingsModel"
      :chart-data="chartData"
      :chart-options="chartOptions"
      @update:model="updateModel"
    >
      <template #palette>
        <MiniPalette
          :swatches="swatches"
          :contrast="model.contrast"
        />
      </template>
    </SettingsSidebar>

    <div class="main-area">
      <header class="app-header">
        <div class="main-tabs">
          <a
            v-for="tab in mainTabs"
            :key="tab.id"
            :class="{ active: activeTab === tab.id }"
            @click.prevent="activeTab = tab.id"
          >
            {{ tab.label }}
          </a>
        </div>
        <button
          class="ui button mini share-button"
          type="button"
          @click="copyShareLink"
        >
          {{ shareStatus || 'Copy link' }}
        </button>
        <button
          class="ui button mini print-button"
          @click="printPalette"
        >
          Print
        </button>
      </header>

      <main class="app-content">
        <div
          v-show="activeTab === 'palette'"
          class="tab-content"
        >
          <form class="ui form mini">
            <div class="ui grid padded">
              <div class="column">
                <table class="ui celled table">
                  <thead>
                    <tr>
                      <th />
                      <th
                        v-for="(_level, index) in model.levels"
                        :key="index"
                      >
                        Level {{ index }}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td />
                      <td
                        v-for="(level, index) in model.levels"
                        :key="index"
                      >
                        <div class="field">
                          <div class="ui left labeled input">
                            <div
                              class="ui label"
                              title="Luminance offset from Base Luminance"
                            >
                              L<sub>d</sub>
                            </div>
                            <input
                              v-model.number="level.offset"
                              type="number"
                              step="1"
                              min="-100"
                              max="100"
                            >
                          </div>
                        </div>

                        <div class="field">
                          <div class="ui checkbox">
                            <input
                              v-model="level.lightText"
                              type="checkbox"
                            >
                            <label>Light Text</label>
                          </div>
                        </div>

                        <div class="field">
                          <button
                            class="mini ui button basic"
                            @click.prevent="removeLevel(index)"
                          >
                            Remove
                          </button>
                        </div>
                      </td>
                    </tr>

                    <tr
                      v-for="(color, index) in model.colors"
                      :key="index"
                      class="top aligned"
                    >
                      <td>
                        <div class="field">
                          <div class="ui left labeled input">
                            <div
                              class="ui label"
                              title="Color Variable Name"
                            >
                              $
                            </div>
                            <input
                              v-model="color.name"
                              type="text"
                              required
                            >
                          </div>
                        </div>

                        <div class="field">
                          <div class="ui left labeled input">
                            <div
                              class="ui label"
                              title="Hue"
                            >
                              H<sup>&deg;</sup>
                            </div>
                            <input
                              v-model.number="color.hue"
                              type="number"
                              step="1"
                              min="0"
                              max="360"
                              required
                            >
                          </div>
                        </div>

                        <div class="field">
                          <div class="ui left labeled input">
                            <div
                              class="ui label"
                              title="Saturation Offset"
                            >
                              S<sub>d</sub>
                            </div>
                            <input
                              v-model.number="color.saturationOffset"
                              type="number"
                              step="1"
                              min="-100"
                              max="100"
                              required
                            >
                          </div>
                        </div>

                        <div class="field">
                          <div class="ui left labeled input">
                            <div
                              class="ui label"
                              title="Luminance Offset"
                            >
                              L<sub>d</sub>
                            </div>
                            <input
                              v-model.number="color.luminanceOffset"
                              type="number"
                              step="1"
                              min="-100"
                              max="100"
                              required
                            >
                          </div>
                        </div>

                        <div class="field">
                          <button
                            class="mini ui button basic"
                            @click.prevent="removeColor(index)"
                          >
                            Remove
                          </button>
                        </div>
                      </td>

                      <td
                        v-for="(swatch, index2) in swatches[index]"
                        :key="index2"
                        :class="{ negative: swatch.contrast < model.contrast }"
                      >
                        <div
                          class="color-box"
                          :style="getBoxStyle(swatch)"
                        >
                          <span
                            class="color-name"
                            title="Color Variant Name"
                          >
                            {{ swatch.name }}
                          </span>

                          <span
                            class="color-contrast"
                            title="Contrast Ratio"
                          >
                            {{ `${swatch.contrast}:1` }}
                          </span>
                        </div>

                        <div class="color-meta">
                          <div>{{ swatch.toHexString() }}</div>
                          <div>{{ swatch.toRgbString() }}</div>
                          <div>{{ swatch.toHslString() }}</div>
                        </div>

                        <div class="field">
                          <div class="ui left labeled input">
                            <div
                              class="ui label"
                              title="Luminance offset from Level Luminance"
                            >
                              L<sub>d</sub>
                            </div>
                            <input
                              v-model.number="color.levels[index2].offset"
                              type="number"
                              step="1"
                              min="-50"
                              max="50"
                            >
                          </div>
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>

                <a
                  class="ui button primary"
                  @click.prevent="addColor"
                >Add Color</a>

                <a
                  class="ui button secondary"
                  @click.prevent="addLevel"
                >Add Level</a>

                <!-- Print-only layout -->
                <div class="print-palette">
                  <div class="print-settings">
                    <h2 class="print-title">Color Palette</h2>
                    <div class="print-formula">
                      <div class="print-formula-row">
                        <span class="print-label">Formula:</span>
                        <span class="print-value">{{ model.formulaType }}</span>
                      </div>
                      <div class="print-formula-row">
                        <span class="print-label">Parameters:</span>
                        <span class="print-value">
                          a={{ model.formulaParams.a }},
                          b={{ model.formulaParams.b }},
                          c={{ model.formulaParams.c }},
                          d={{ model.formulaParams.d }}
                        </span>
                      </div>
                      <div class="print-formula-row">
                        <span class="print-label">Base Luminance:</span>
                        <span class="print-value">{{ model.luminance }}%</span>
                      </div>
                      <div class="print-formula-row">
                        <span class="print-label">Target Contrast:</span>
                        <span class="print-value">{{ model.contrast }}:1</span>
                      </div>
                    </div>
                  </div>

                  <div
                    v-for="(color, colorIndex) in model.colors"
                    :key="colorIndex"
                    class="print-color-section"
                  >
                    <div class="print-color-header">
                      <span class="print-color-title">{{ color.name }}</span>
                      <span class="print-color-info">
                        H: {{ color.hue }}° | S<sub>d</sub>: {{ color.saturationOffset }} | L<sub>d</sub>: {{ color.luminanceOffset }}
                      </span>
                    </div>
                    <div class="print-swatches">
                      <div
                        v-for="(swatch, swatchIndex) in swatches[colorIndex]"
                        :key="swatchIndex"
                        class="print-swatch"
                      >
                        <div class="print-swatch-header">
                          <span class="print-swatch-name">{{ swatch.name }}</span>
                          <span class="print-swatch-contrast">{{ swatch.contrast }}:1</span>
                        </div>
                        <div
                          class="print-swatch-box"
                          :style="getBoxStyle(swatch)"
                        />
                        <div class="print-swatch-values">
                          <div>{{ swatch.toHexString() }}</div>
                          <div>{{ swatch.toRgbString() }}</div>
                          <div>{{ swatch.toHslString() }}</div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </form>
        </div>

        <div
          v-show="activeTab === 'css'"
          class="tab-content code-tab"
        >
          <pre class="code-block"><code>{{ css }}</code></pre>
        </div>

        <div
          v-show="activeTab === 'scss'"
          class="tab-content code-tab"
        >
          <pre class="code-block"><code>{{ scss }}</code></pre>
        </div>

        <div
          v-show="activeTab === 'json'"
          class="tab-content code-tab"
        >
          <pre class="code-block"><code>module.exports = {{ JSON.stringify(json, undefined, 2) }}</code></pre>
        </div>

        <div
          v-show="activeTab === 'tokens'"
          class="tab-content code-tab"
        >
          <pre class="code-block"><code>{{ JSON.stringify(designTokens, undefined, 2) }}</code></pre>
        </div>

        <div
          v-show="activeTab === 'csv'"
          class="tab-content code-tab"
        >
          <pre class="code-block"><code>{{ csv }}</code></pre>
        </div>

        <div
          v-if="activeTab === 'presets'"
          class="tab-content"
        >
          <PresetList
            :current-model="model"
            @use="usePreset"
          />
        </div>

        <div
          v-show="activeTab === 'about'"
          class="tab-content about-content"
        >
          <h2>Systematic Color Palette Generator</h2>

          <p>
            Welcome to Color Wizard! I built this tool because I was struggling to find
            a palette generator that was easy to use and customize. I hope you find it useful.
          </p>

          <h3>How It Works</h3>
          <p>
            This tool uses a parabolic formula to automatically calculate color saturation
            across different luminance levels. The formula <strong>S = aL² + bL + c</strong>
            creates smooth, natural-looking color transitions.
          </p>

          <h3>Features</h3>
          <ul>
            <li>Generate systematic color palettes with consistent luminance levels</li>
            <li>Fine-tune saturation curves using parabolic coefficients</li>
            <li>Bulk edit HSL values across all colors</li>
            <li>Define custom number of shades and hues</li>
            <li>Real-time contrast ratio checking for accessibility</li>
            <li>Export to CSS, SCSS, JSON, or Design Tokens formats</li>
          </ul>

          <h3>Accessibility</h3>
          <p>
            Each color swatch displays its contrast ratio against text. WCAG 2.0 requires
            a minimum contrast ratio of <strong>4.5:1</strong> for normal text (under 18pt/24px)
            to be accessible for people with vision impairments.
          </p>
          <p>
            Swatches that fail to meet your target contrast ratio are marked with an ×.
            Adjust the target in Settings to match your accessibility requirements.
          </p>

          <h3>Tips</h3>
          <ul>
            <li>Use the saturation curve chart to visualize how saturation changes with luminance</li>
            <li>Adjust coefficient <strong>a</strong> to control curve steepness</li>
            <li>Adjust coefficient <strong>b</strong> to shift the curve linearly</li>
            <li>Adjust coefficient <strong>c</strong> to set the base saturation level</li>
            <li>Per-color luminance offsets let you fine-tune individual colors</li>
          </ul>

          <div class="about-footer">
            <a href="https://github.com/hypejunction/color-wizard">
              <i class="github icon" /> View on GitHub
            </a>
          </div>
        </div>
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, onBeforeUnmount } from 'vue';
import type { ChartData, ChartOptions } from 'chart.js';
import SettingsSidebar from './SettingsSidebar.vue';
import MiniPalette from './MiniPalette.vue';
import PresetList from './PresetList.vue';
import {
  createDefaultModel,
  calcLuminance as coreCalcLuminance,
  calcSaturation as coreCalcSaturation,
  calcContrast,
  generateSwatches,
} from '../core/palette';
import type { ColorDefinition, FormulaParams, FormulaType, Model, Swatch } from '../core/palette';
import { toCss, toScss, toJson, toCsv, toDesignTokens } from '../core/export';
import { buildShareUrl, readStateFromHash, decodeState } from '../core/state';

const mainTabs = [
  { id: 'palette', label: 'Palette' },
  { id: 'css', label: 'CSS' },
  { id: 'scss', label: 'SCSS' },
  { id: 'json', label: 'JSON' },
  { id: 'csv', label: 'CSV' },
  { id: 'tokens', label: 'Design Tokens' },
  { id: 'presets', label: 'Presets' },
  { id: 'about', label: 'About' },
];

const activeTab = ref('palette');

const model = reactive<Model>(createDefaultModel());

const loadModel = (next: Model): void => {
  model.luminance = next.luminance;
  model.hue = next.hue;
  model.formulaType = next.formulaType;
  model.formulaParams = { ...next.formulaParams };
  model.contrast = next.contrast;
  model.light = next.light;
  model.dark = next.dark;
  model.levels = next.levels.map((level) => ({ ...level }));
  model.colors = next.colors.map((color) => ({
    ...color,
    levels: color.levels.map((level) => ({ ...level })),
  }));
};

// Shareable links: only validated palette parameters are ever applied from the URL.
const applyHashState = (): void => {
  const encoded = readStateFromHash(window.location.hash);
  if (encoded === null) {
    return;
  }
  const result = decodeState(encoded);
  if (result.ok) {
    loadModel(result.value);
    baseline = snapshot();
  }
};

// Snapshot of the last loaded palette, used to warn before replacing unsaved edits.
const snapshot = (): string => JSON.stringify(model);
let baseline = snapshot();

const usePreset = (next: Model): void => {
  if (snapshot() !== baseline
    && !window.confirm('Replace your current palette with this preset? Unsaved changes will be lost.')) {
    return;
  }
  loadModel(next);
  baseline = snapshot();
  activeTab.value = 'palette';
};

const shareStatus = ref('');
let shareTimer: ReturnType<typeof setTimeout> | undefined;

const copyShareLink = async (): Promise<void> => {
  const url = buildShareUrl(window.location.href, model);
  window.history.replaceState(null, '', url);
  try {
    await navigator.clipboard.writeText(url);
    shareStatus.value = 'Link copied';
  } catch {
    shareStatus.value = 'Link in address bar';
  }
  clearTimeout(shareTimer);
  shareTimer = setTimeout(() => {
    shareStatus.value = '';
  }, 2000);
};

onMounted(() => {
  applyHashState();
  window.addEventListener('hashchange', applyHashState);
});

onBeforeUnmount(() => {
  window.removeEventListener('hashchange', applyHashState);
  clearTimeout(shareTimer);
});


const settingsModel = computed(() => ({
  luminance: model.luminance,
  hue: model.hue,
  formulaType: model.formulaType,
  formulaParams: { ...model.formulaParams },
  contrast: model.contrast,
  light: model.light,
  dark: model.dark,
}));

interface SettingsModel {
  luminance: number;
  hue: number;
  formulaType: FormulaType;
  formulaParams: FormulaParams;
  contrast: number;
  light: string;
  dark: string;
}

const updateModel = (newModel: SettingsModel) => {
  model.luminance = newModel.luminance;
  model.hue = newModel.hue;
  model.formulaType = newModel.formulaType;
  model.formulaParams = { ...newModel.formulaParams };
  model.contrast = newModel.contrast;
  model.light = newModel.light;
  model.dark = newModel.dark;
};

const calcLuminance = (levelIndex: number, color: ColorDefinition | null = null): number => (
  coreCalcLuminance(model, levelIndex, color)
);

const calcSaturation = (luminance: number): number => coreCalcSaturation(model, luminance);

const swatches = computed<Swatch[][]>(() => generateSwatches(model));


const chartData = computed<ChartData<'scatter'>>(() => ({
  datasets: model.levels.map((_level, index) => {
    const luminance = calcLuminance(index);
    const saturation = calcSaturation(luminance);

    return {
      backgroundColor: `hsla(${model.hue}, ${saturation * 100}%, ${luminance * 100}%, 1)`,
      borderColor: 'transparent',
      fill: false,
      pointRadius: 5,
      data: [{
        y: luminance,
        x: saturation,
      }],
    };
  }),
}));

const chartOptions = computed<ChartOptions<'scatter'>>(() => ({
  maintainAspectRatio: false,
  plugins: {
    legend: {
      display: false,
    },
    title: {
      display: false,
    },
  },
  scales: {
    x: {
      min: 0,
      max: 1,
      title: {
        display: true,
        text: 'Saturation',
      },
    },
    y: {
      min: 0,
      max: 1,
      title: {
        display: true,
        text: 'Luminance',
      },
    },
  },
}));

const getBoxStyle = (swatch: Swatch): { backgroundColor: string; color: string } => ({
  backgroundColor: swatch.toHslString(),
  color: swatch.text,
});

const addColor = (): void => {
  model.colors.push({
    name: 'other',
    hue: Math.floor(Math.random() * 360),
    saturationOffset: 0,
    luminanceOffset: 0,
    levels: model.levels.map(() => ({ offset: 0 })),
  });
};

const removeColor = (index: number): void => {
  model.colors.splice(index, 1);
};

const removeLevel = (index: number): void => {
  model.levels.splice(index, 1);
  model.colors.forEach((color) => color.levels.splice(index, 1));
};

const addLevel = (): void => {
  // Calculate the next offset by continuing the pattern from the last level
  // Default pattern continues with -9 increments for darker shades
  const lastOffset = model.levels.length > 0
    ? model.levels[model.levels.length - 1].offset
    : 0;
  const newOffset = lastOffset - 9;

  // New levels are typically darker, so use light text by default
  model.levels.push({
    offset: newOffset,
    lightText: true,
  });

  // Add corresponding level entry to each color
  model.colors.forEach((color) => {
    color.levels.push({ offset: 0 });
  });
};

const printPalette = (): void => {
  window.print();
};

// Export format computations
const css = computed(() => toCss(swatches.value));
const scss = computed(() => toScss(swatches.value));
const json = computed(() => toJson(swatches.value));
const csv = computed(() => toCsv(swatches.value));
const designTokens = computed(() => toDesignTokens(swatches.value));


// Expose for testing
defineExpose({
  model,
  swatches,
  calcContrast,
  addColor,
  addLevel,
  loadModel,
});
</script>

<style scoped>
.color-wizard {
  display: flex;
  min-height: 100vh;
}

.main-area {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  margin-left: 280px;
}

.app-header {
  display: flex;
  align-items: center;
  background: #f9fafb;
  border-bottom: 1px solid #e0e0e0;
  position: sticky;
  top: 0;
  z-index: 50;
}

.main-tabs {
  display: flex;
}

.main-tabs a {
  padding: 0.75rem 1.25rem;
  text-align: center;
  color: #666;
  cursor: pointer;
  border-bottom: 2px solid transparent;
  transition: all 0.2s ease;
  font-size: 0.9rem;
  text-decoration: none;
}

.main-tabs a:hover {
  color: #333;
  background: #f0f0f0;
}

.main-tabs a.active {
  color: #2185d0;
  border-bottom-color: #2185d0;
  background: #fff;
}

.app-content {
  flex: 1;
  overflow-y: auto;
}

.tab-content {
  padding: 1rem;
}

.tab-content.code-tab {
  padding: 0;
}

.code-block {
  background: #1d1f21;
  color: #c5c8c6;
  padding: 1.5em;
  margin: 0;
  min-height: calc(100vh - 60px);
  overflow-x: auto;
  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
  font-size: 13px;
  line-height: 1.5;
}

.code-block code {
  white-space: pre;
}

.color-box {
  position: relative;
  min-width: 100px;
  width: 100%;
  height: 100px;
  display: block;
  border-radius: 4px;
  text-align: center;
  font-weight: bold;
}

.color-name,
.color-contrast {
  position: absolute;
  top: 0;
  right: 0;
  margin: 4px 8px;
  font-size: 12px;
}

.color-contrast {
  top: auto;
  bottom: 0;
}

.color-meta {
  margin: 8px 0;
  white-space: nowrap;
  font-size: 12px;
  line-height: normal;
}

.color-meta > div {
  margin-top: 4px;
}

.ui.form.mini .ui.checkbox label {
  font-size: 0.8em;
}

.ui.celled.table th:first-child,
.ui.celled.table td:first-child {
  width: 140px;
  min-width: 140px;
  max-width: 140px;
}

.ui.celled.table td:first-child .ui.left.labeled.input {
  width: 100%;
}

.ui.celled.table td:first-child .ui.left.labeled.input > input {
  width: 100% !important;
  flex: 1;
  min-width: 0;
}

.about-content {
  max-width: 800px;
  padding: 2rem !important;
}

.about-content h2 {
  margin-top: 0;
  margin-bottom: 1.5rem;
  color: #333;
}

.about-content h3 {
  margin-top: 2rem;
  margin-bottom: 0.75rem;
  color: #444;
}

.about-content p {
  font-size: 1rem;
  line-height: 1.7;
  color: #555;
  margin-bottom: 1rem;
}

.about-content ul {
  margin: 1rem 0;
  padding-left: 1.5rem;
}

.about-content li {
  font-size: 1rem;
  line-height: 1.7;
  color: #555;
  margin-bottom: 0.5rem;
}

.about-footer {
  margin-top: 3rem;
  padding-top: 1.5rem;
  border-top: 1px solid #e0e0e0;
}

.about-footer a {
  color: #2185d0;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 1rem;
}

.about-footer a:hover {
  text-decoration: underline;
}

.share-button {
  margin-left: auto;
}

.print-button {
  margin-right: 1rem;
}

/* Hide print-only elements on screen */
.print-palette {
  display: none;
}

/* Print styles */
@media print {
  .color-wizard {
    display: block;
  }

  /* Hide sidebar */
  .color-wizard > :deep(.settings-sidebar) {
    display: none !important;
  }

  .main-area {
    margin-left: 0;
  }

  /* Hide header with tabs and print button */
  .app-header {
    display: none !important;
  }

  /* Hide non-palette tabs */
  .tab-content:not(:first-child) {
    display: none !important;
  }

  /* Show palette tab */
  .tab-content:first-child {
    display: block !important;
    padding: 0;
  }

  /* Hide the form grid padding */
  .ui.grid.padded {
    margin: 0 !important;
    padding: 0 !important;
  }

  /* Hide Add Color / Add Level buttons */
  .tab-content > form > .ui.grid > .column > a.ui.button {
    display: none !important;
  }

  /* Hide the table on print */
  .ui.celled.table {
    display: none !important;
  }

  /* Show print palette */
  .print-palette {
    display: block !important;
    padding: 0.5em;
  }

  .print-settings {
    margin-bottom: 1.5em;
    padding-bottom: 1em;
    border-bottom: 2px solid #333;
  }

  .print-title {
    margin: 0 0 0.5em 0;
    font-size: 16pt;
    font-weight: bold;
  }

  .print-formula {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5em 2em;
    font-size: 9pt;
  }

  .print-formula-row {
    display: flex;
    gap: 0.3em;
  }

  .print-label {
    color: #666;
  }

  .print-value {
    font-weight: 500;
  }

  .print-color-section {
    page-break-inside: avoid;
    margin-bottom: 1.5em;
  }

  .print-color-header {
    display: flex;
    align-items: baseline;
    gap: 1em;
    border-bottom: 1px solid #ccc;
    padding-bottom: 0.3em;
    margin-bottom: 0.5em;
  }

  .print-color-title {
    font-weight: bold;
    font-size: 12pt;
    text-transform: capitalize;
  }

  .print-color-info {
    font-size: 9pt;
    color: #666;
  }

  .print-swatches {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5em;
  }

  .print-swatch {
    width: 80px;
    flex-shrink: 0;
  }

  .print-swatch-header {
    display: flex;
    justify-content: space-between;
    font-size: 7pt;
    margin-bottom: 2px;
  }

  .print-swatch-name {
    font-weight: bold;
  }

  .print-swatch-contrast {
    color: #666;
  }

  .print-swatch-box {
    width: 100%;
    height: 40px;
    border-radius: 2px;
    border: 1px solid #ddd;
    print-color-adjust: exact;
    -webkit-print-color-adjust: exact;
  }

  .print-swatch-values {
    font-size: 6pt;
    line-height: 1.4;
    margin-top: 2px;
    word-break: break-all;
  }

  /* Ensure colors print correctly */
  * {
    print-color-adjust: exact !important;
    -webkit-print-color-adjust: exact !important;
  }
}
</style>
