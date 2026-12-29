import { FORMULA_TYPES } from './palette';
import type { ColorDefinition, FormulaType, Level, Model } from './palette';

/**
 * Validation for every untrusted entry point (URL state, preset files, CLI input).
 * Structural problems are errors; out-of-range numbers are clamped.
 */

export const LIMITS = {
  maxLevels: 20,
  maxColors: 40,
  maxNameLength: 32,
  maxPresetNameLength: 60,
  maxDescriptionLength: 280,
  maxPresetBytes: 8 * 1024,
} as const;

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; errors: string[] };

export interface Preset {
  schemaVersion: 1;
  name: string;
  description: string;
  author?: string;
  model: Model;
}

const HEX_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const GITHUB_HANDLE_RE = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;

const isRecord = (v: unknown): v is Record<string, unknown> => (
  typeof v === 'object' && v !== null && !Array.isArray(v)
);

const clamp = (v: number, min: number, max: number): number => Math.min(Math.max(v, min), max);

export const sanitizeName = (raw: string, fallback = 'color'): string => {
  let cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (cleaned === '') {
    return fallback;
  }
  // Identifiers must not start with a digit to stay valid CSS custom property/SCSS names.
  if (/^[0-9]/.test(cleaned)) {
    cleaned = `c-${cleaned}`;
  }
  return cleaned.slice(0, LIMITS.maxNameLength).replace(/-+$/g, '');
};

export const isValidSlug = (slug: string): boolean => slug.length <= 60 && SLUG_RE.test(slug);

export const isValidGithubHandle = (handle: string): boolean => GITHUB_HANDLE_RE.test(handle);

export const slugify = (raw: string): string => (
  raw.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/g, '')
);

const readNumber = (
  source: Record<string, unknown>,
  key: string,
  min: number,
  max: number,
  path: string,
  errors: string[],
): number => {
  const v = source[key];
  if (typeof v !== 'number' || !Number.isFinite(v)) {
    errors.push(`${path}.${key} must be a finite number`);
    return min;
  }
  return clamp(v, min, max);
};

const readColorString = (
  source: Record<string, unknown>,
  key: string,
  path: string,
  errors: string[],
): string => {
  const v = source[key];
  if (typeof v !== 'string' || !HEX_RE.test(v)) {
    errors.push(`${path}.${key} must be a hex color like #ffffff`);
    return '#000000';
  }
  return v.toLowerCase();
};

export const validateModel = (input: unknown): ValidationResult<Model> => {
  const errors: string[] = [];

  if (!isRecord(input)) {
    return { ok: false, errors: ['model must be an object'] };
  }

  const luminance = readNumber(input, 'luminance', 0, 100, 'model', errors);
  const hue = readNumber(input, 'hue', 0, 360, 'model', errors);
  const contrast = readNumber(input, 'contrast', 1, 21, 'model', errors);
  const light = readColorString(input, 'light', 'model', errors);
  const dark = readColorString(input, 'dark', 'model', errors);

  const formulaType = input.formulaType;
  if (typeof formulaType !== 'string' || !(FORMULA_TYPES as readonly string[]).includes(formulaType)) {
    errors.push(`model.formulaType must be one of: ${FORMULA_TYPES.join(', ')}`);
  }

  const fp = input.formulaParams;
  const formulaParams = { a: 0, b: 0, c: 0, d: 0 };
  if (!isRecord(fp)) {
    errors.push('model.formulaParams must be an object');
  } else {
    (['a', 'b', 'c', 'd'] as const).forEach((k) => {
      formulaParams[k] = readNumber(fp, k, -100, 100, 'model.formulaParams', errors);
    });
  }

  const levels: Level[] = [];
  if (!Array.isArray(input.levels) || input.levels.length < 1 || input.levels.length > LIMITS.maxLevels) {
    errors.push(`model.levels must be an array of 1-${LIMITS.maxLevels} items`);
  } else {
    input.levels.forEach((lv, i) => {
      const path = `model.levels[${i}]`;
      if (!isRecord(lv)) {
        errors.push(`${path} must be an object`);
        return;
      }
      if (typeof lv.lightText !== 'boolean') {
        errors.push(`${path}.lightText must be a boolean`);
      }
      levels.push({
        offset: readNumber(lv, 'offset', -100, 100, path, errors),
        lightText: lv.lightText === true,
      });
    });
  }

  const colors: ColorDefinition[] = [];
  if (!Array.isArray(input.colors) || input.colors.length < 1 || input.colors.length > LIMITS.maxColors) {
    errors.push(`model.colors must be an array of 1-${LIMITS.maxColors} items`);
  } else {
    input.colors.forEach((c, i) => {
      const path = `model.colors[${i}]`;
      if (!isRecord(c)) {
        errors.push(`${path} must be an object`);
        return;
      }
      if (typeof c.name !== 'string') {
        errors.push(`${path}.name must be a string`);
      }
      const rawLevels = Array.isArray(c.levels) ? c.levels : [];
      const colorLevels = levels.map((_, li) => {
        const entry = rawLevels[li];
        if (isRecord(entry) && typeof entry.offset === 'number' && Number.isFinite(entry.offset)) {
          return { offset: clamp(entry.offset, -100, 100) };
        }
        return { offset: 0 };
      });
      colors.push({
        name: sanitizeName(typeof c.name === 'string' ? c.name : '', `color-${i}`),
        hue: readNumber(c, 'hue', 0, 360, path, errors),
        saturationOffset: readNumber(c, 'saturationOffset', -100, 100, path, errors),
        luminanceOffset: readNumber(c, 'luminanceOffset', -100, 100, path, errors),
        levels: colorLevels,
      });
    });
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      luminance,
      hue,
      formulaType: formulaType as FormulaType,
      formulaParams,
      contrast,
      light,
      dark,
      levels,
      colors,
    },
  };
};

const cleanText = (raw: string, max: number): string => (
  // Strip control characters; length-cap. Display code must still render this as text only.
  // eslint-disable-next-line no-control-regex
  raw.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max)
);

export const validatePreset = (input: unknown): ValidationResult<Preset> => {
  if (!isRecord(input)) {
    return { ok: false, errors: ['preset must be an object'] };
  }
  const errors: string[] = [];

  if (input.schemaVersion !== 1) {
    errors.push('preset.schemaVersion must be 1');
  }
  if (typeof input.name !== 'string' || cleanText(input.name, LIMITS.maxPresetNameLength).length === 0) {
    errors.push('preset.name must be a non-empty string');
  }
  if (input.description !== undefined && typeof input.description !== 'string') {
    errors.push('preset.description must be a string');
  }
  if (input.author !== undefined && (typeof input.author !== 'string' || !isValidGithubHandle(input.author))) {
    errors.push('preset.author must be a valid GitHub handle');
  }

  const model = validateModel(input.model);
  if (!model.ok) {
    errors.push(...model.errors);
  }

  if (errors.length > 0 || !model.ok) {
    return { ok: false, errors };
  }

  const preset: Preset = {
    schemaVersion: 1,
    name: cleanText(input.name as string, LIMITS.maxPresetNameLength),
    description: cleanText(typeof input.description === 'string' ? input.description : '', LIMITS.maxDescriptionLength),
    model: model.value,
  };
  if (typeof input.author === 'string') {
    preset.author = input.author;
  }
  return { ok: true, value: preset };
};
