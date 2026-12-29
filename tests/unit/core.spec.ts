import { describe, it, expect } from 'vitest';
import {
  FORMULA_TYPES,
  createDefaultModel,
  generateSwatches,
} from '../../src/core/palette';
import { toCss, toScss, toCsv, toJson, toDesignTokens } from '../../src/core/export';
import {
  validateModel,
  validatePreset,
  sanitizeName,
  isValidSlug,
  LIMITS,
} from '../../src/core/validate';
import { encodeState, decodeState, readStateFromHash, buildShareUrl } from '../../src/core/state';

describe('core palette + export', () => {
  it('generates 13 colors x 10 levels by default', () => {
    const swatches = generateSwatches(createDefaultModel());
    expect(swatches).toHaveLength(13);
    expect(swatches[0]).toHaveLength(10);
    expect(swatches[0][0].name).toBe('red-0');
  });

  it('exports every format', () => {
    const swatches = generateSwatches(createDefaultModel());
    expect(toCss(swatches)).toMatch(/^:root \{\n {2}--red-0: hsl\(/);
    expect(toScss(swatches)).toMatch(/^\$color-red-0: hsl\(/);
    expect(toCsv(swatches).split('\n')[0]).toBe('name,hex,r,g,b,h,s,l,text,contrast');
    expect(Object.keys(toJson(swatches))).toHaveLength(130);
    expect(toDesignTokens(swatches).color.$type).toBe('color');
  });
});

describe('validateModel', () => {
  const valid = () => JSON.parse(JSON.stringify(createDefaultModel()));

  it('accepts the default model', () => {
    const result = validateModel(valid());
    expect(result.ok).toBe(true);
  });

  it('rejects non-objects and unknown formula types', () => {
    expect(validateModel(null).ok).toBe(false);
    expect(validateModel('x').ok).toBe(false);
    expect(validateModel([]).ok).toBe(false);
    const m = valid();
    m.formulaType = '__proto__';
    expect(validateModel(m).ok).toBe(false);
  });

  it('rejects NaN/Infinity/strings for numbers', () => {
    ['luminance', 'hue', 'contrast'].forEach((key) => {
      [Number.NaN, Infinity, '50', null].forEach((bad) => {
        const m = valid();
        m[key] = bad;
        expect(validateModel(m).ok).toBe(false);
      });
    });
  });

  it('clamps out-of-range numbers', () => {
    const m = valid();
    m.luminance = 9999;
    m.colors[0].hue = -50;
    const result = validateModel(m);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.luminance).toBe(100);
      expect(result.value.colors[0].hue).toBe(0);
    }
  });

  it('rejects invalid colors', () => {
    const m = valid();
    m.light = 'url(javascript:alert(1))';
    expect(validateModel(m).ok).toBe(false);
  });

  it('caps array sizes', () => {
    const m = valid();
    m.levels = Array.from({ length: LIMITS.maxLevels + 1 }, () => ({ offset: 0, lightText: false }));
    expect(validateModel(m).ok).toBe(false);
    const m2 = valid();
    m2.colors = Array.from({ length: LIMITS.maxColors + 1 }, () => m2.colors[0]);
    expect(validateModel(m2).ok).toBe(false);
    const m3 = valid();
    m3.levels = [];
    expect(validateModel(m3).ok).toBe(false);
  });

  it('sanitizes color names so they are safe CSS/SCSS identifiers', () => {
    const m = valid();
    m.colors[0].name = 'red; } body { background: url(x) /*';
    const result = validateModel(m);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.colors[0].name).toMatch(/^[a-z_][a-z0-9_-]*$/);
      const css = toCss(generateSwatches(result.value));
      expect(css.split('\n').every((l) => /^(:root \{|\}|\s{2}--[a-z_][a-z0-9_-]*-\d+: hsl\([^;{}]*\);)$/.test(l))).toBe(true);
    }
  });

  it('normalizes per-color level arrays to the level count', () => {
    const m = valid();
    m.colors[0].levels = [{ offset: 5 }];
    const result = validateModel(m);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.colors[0].levels).toHaveLength(m.levels.length);
      expect(result.value.colors[0].levels[0].offset).toBe(5);
    }
  });

  it('does not pick up prototype pollution keys', () => {
    const polluted = JSON.parse('{"__proto__": {"polluted": true}}');
    validateModel({ ...valid(), ...polluted });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe('sanitizeName / slug', () => {
  it('sanitizes names', () => {
    expect(sanitizeName('Brand Blue')).toBe('brand-blue');
    expect(sanitizeName('123')).toBe('c-123');
    expect(sanitizeName('')).toBe('color');
    expect(sanitizeName('???', 'x')).toBe('x');
    expect(sanitizeName('a'.repeat(100)).length).toBeLessThanOrEqual(LIMITS.maxNameLength);
  });

  it('validates slugs', () => {
    expect(isValidSlug('my-preset')).toBe(true);
    expect(isValidSlug('../etc')).toBe(false);
    expect(isValidSlug('Upper')).toBe(false);
    expect(isValidSlug('a--b')).toBe(false);
  });
});

describe('validatePreset', () => {
  const preset = () => ({
    schemaVersion: 1,
    name: 'Test',
    description: 'A test',
    author: 'hypeJunction',
    model: JSON.parse(JSON.stringify(createDefaultModel())),
  });

  it('accepts a valid preset', () => {
    expect(validatePreset(preset()).ok).toBe(true);
  });

  it('rejects bad version, empty name and bad author', () => {
    expect(validatePreset({ ...preset(), schemaVersion: 2 }).ok).toBe(false);
    expect(validatePreset({ ...preset(), name: '   ' }).ok).toBe(false);
    expect(validatePreset({ ...preset(), author: '<script>' }).ok).toBe(false);
    expect(validatePreset({ ...preset(), author: 'a/b' }).ok).toBe(false);
  });

  it('strips control characters and caps length', () => {
    const result = validatePreset({ ...preset(), name: 'A\u0000B\nC', description: 'x'.repeat(1000) });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.name).toBe('A B C');
      expect(result.value.description.length).toBe(LIMITS.maxDescriptionLength);
    }
  });
});

describe('shareable state', () => {
  it('round-trips a model', () => {
    const model = createDefaultModel();
    const decoded = decodeState(encodeState(model));
    expect(decoded.ok).toBe(true);
    if (decoded.ok) {
      expect(decoded.value).toEqual(model);
    }
  });

  it('rejects garbage, oversized and non-JSON payloads', () => {
    expect(decodeState('').ok).toBe(false);
    expect(decodeState('!!!').ok).toBe(false);
    expect(decodeState('A'.repeat(100000)).ok).toBe(false);
    expect(decodeState(btoa('not json').replace(/=+$/, '')).ok).toBe(false);
    expect(decodeState(btoa('{"luminance":1}').replace(/=+$/, '')).ok).toBe(false);
  });

  it('reads state from a hash and builds share URLs without leaking search params', () => {
    const model = createDefaultModel();
    const url = buildShareUrl('https://example.com/color-wizard/?utm=1', model);
    expect(url).not.toContain('utm');
    const hash = new URL(url).hash;
    expect(readStateFromHash(hash)).toBe(encodeState(model));
    expect(readStateFromHash('')).toBeNull();
  });
});

describe('public/schema.json', () => {
  const raw = import.meta.glob<string>('../../public/schema.json', { eager: true, query: '?raw', import: 'default' });
  const schema = JSON.parse(Object.values(raw)[0]);

  it('stays in sync with the validator', () => {
    const model = schema.$defs.model.properties;
    expect(model.formulaType.enum).toEqual([...FORMULA_TYPES]);
    expect(model.levels.maxItems).toBe(LIMITS.maxLevels);
    expect(model.colors.maxItems).toBe(LIMITS.maxColors);
    expect(schema.properties.name.maxLength).toBe(LIMITS.maxPresetNameLength);
    expect(schema.properties.description.maxLength).toBe(LIMITS.maxDescriptionLength);
  });
});
