import { describe, it, expect, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import PresetList from '../../src/components/PresetList.vue';
import { createDefaultModel } from '../../src/core/palette';
import { buildSubmitLink, formatPresetJson, makePreset, MAX_SUBMIT_URL_LENGTH } from '../../src/core/preset';
import { isValidSlug, validatePreset } from '../../src/core/validate';

const rawPresets = import.meta.glob<string>('../../presets/*.json', {
  eager: true,
  query: '?raw',
  import: 'default',
});
const presetFiles = Object.keys(rawPresets).map((path) => path.split('/').pop()!);

describe('bundled presets', () => {
  it('has at least the default preset', () => {
    expect(presetFiles).toContain('default.json');
  });

  presetFiles.forEach((file) => {
    it(`${file} is a valid, canonically formatted preset`, () => {
      expect(isValidSlug(file.replace(/\.json$/, ''))).toBe(true);
      const raw = rawPresets[`../../presets/${file}`];
      const result = validatePreset(JSON.parse(raw));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(formatPresetJson(result.value)).toBe(raw);
      }
    });
  });
});

describe('submit preset link', () => {
  const draft = { name: 'My Brand', description: 'Warm tones', author: '@octocat', model: createDefaultModel() };

  it('builds a prefilled GitHub new-file link under the length limit', () => {
    const preset = makePreset(draft);
    expect(preset.ok).toBe(true);
    if (!preset.ok) return;
    const { link } = buildSubmitLink(preset.value);
    expect(link).not.toBeNull();
    const url = new URL(link!.url);
    expect(url.origin + url.pathname).toBe('https://github.com/hypeJunction/color-wizard/new/master/presets');
    expect(url.searchParams.get('filename')).toBe('my-brand.json');
    expect(JSON.parse(url.searchParams.get('value')!).author).toBe('octocat');
    expect(link!.url.length).toBeLessThanOrEqual(MAX_SUBMIT_URL_LENGTH);
  });

  it('returns no link when the preset is too large', () => {
    const model = createDefaultModel();
    model.levels = Array.from({ length: 20 }, () => ({ offset: 0, lightText: false }));
    model.colors = Array.from({ length: 40 }, (_, i) => ({
      name: `color-${i}`, hue: 0, saturationOffset: 0, luminanceOffset: 0,
      levels: Array.from({ length: 20 }, () => ({ offset: 0 })),
    }));
    const preset = makePreset({ ...draft, model });
    expect(preset.ok).toBe(true);
    if (!preset.ok) return;
    expect(buildSubmitLink(preset.value).link).toBeNull();
  });

  it('rejects empty names and invalid GitHub handles', () => {
    expect(makePreset({ ...draft, name: ' ' }).ok).toBe(false);
    expect(makePreset({ ...draft, author: 'not valid!' }).ok).toBe(false);
    expect(makePreset({ ...draft, author: '' }).ok).toBe(true);
  });

  it('keeps hostile text out of the link path', () => {
    const preset = makePreset({ ...draft, name: '../../.github/workflows/x' });
    expect(preset.ok).toBe(true);
    if (!preset.ok) return;
    const { filename } = buildSubmitLink(preset.value);
    expect(filename).toBe('github-workflows-x.json');
  });
});

describe('PresetList.vue', () => {
  it('lists bundled presets and emits the chosen model', async () => {
    const wrapper = mount(PresetList, { props: { currentModel: createDefaultModel() } });
    const cards = wrapper.findAll('.preset-card');
    expect(cards).toHaveLength(presetFiles.length);
    expect(cards[0].text()).toContain('Default');

    await cards[1].find('button').trigger('click');
    const emitted = wrapper.emitted('use');
    expect(emitted).toHaveLength(1);
    expect((emitted![0][0] as { formulaType: string }).formulaType).toBe('constant');
  });

  it('shows the exact file before offering the GitHub link', async () => {
    vi.stubGlobal('open', vi.fn());
    const wrapper = mount(PresetList, { props: { currentModel: createDefaultModel() } });
    await wrapper.find('.preset-toolbar button').trigger('click');
    expect(wrapper.find('a.positive').exists()).toBe(false);

    await wrapper.find('#preset-name').setValue('Test preset');
    await wrapper.find('.submit-form button').trigger('click');
    expect(wrapper.find('.submit-preview').text()).toContain('"name": "Test preset"');
    const link = wrapper.find('a.positive');
    expect(link.attributes('href')).toContain('https://github.com/hypeJunction/color-wizard/new/master/presets?filename=test-preset.json');
    expect(link.attributes('rel')).toContain('noopener');

    // Editing the form invalidates the reviewed file.
    await wrapper.find('#preset-name').setValue('Changed');
    expect(wrapper.find('a.positive').exists()).toBe(false);
  });
});
