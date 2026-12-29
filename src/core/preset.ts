import type { Model } from './palette';
import { LIMITS, isValidGithubHandle, slugify, validatePreset } from './validate';
import type { Preset, ValidationResult } from './validate';

export const REPO = { owner: 'hypeJunction', name: 'color-wizard', branch: 'master' } as const;

/** GitHub rejects very long request lines, so keep prefilled links comfortably below ~8 KB. */
export const MAX_SUBMIT_URL_LENGTH = 7000;

/**
 * Stable, reviewable formatting: one property per line, but compact color/level
 * entries (one per line) so the file stays small enough to fit in a prefilled link.
 */
export const formatPresetJson = (preset: Preset): string => {
  const { model } = preset;
  const compact = (v: unknown): string => JSON.stringify(v);
  const lines: string[] = [];
  lines.push('{');
  lines.push(`  "schemaVersion": ${preset.schemaVersion},`);
  lines.push(`  "name": ${compact(preset.name)},`);
  lines.push(`  "description": ${compact(preset.description)},`);
  if (preset.author) {
    lines.push(`  "author": ${compact(preset.author)},`);
  }
  lines.push('  "model": {');
  lines.push(`    "luminance": ${model.luminance},`);
  lines.push(`    "hue": ${model.hue},`);
  lines.push(`    "formulaType": ${compact(model.formulaType)},`);
  lines.push(`    "formulaParams": ${compact(model.formulaParams)},`);
  lines.push(`    "contrast": ${model.contrast},`);
  lines.push(`    "light": ${compact(model.light)},`);
  lines.push(`    "dark": ${compact(model.dark)},`);
  lines.push('    "levels": [');
  lines.push(model.levels.map((l) => `      ${compact(l)}`).join(',\n'));
  lines.push('    ],');
  lines.push('    "colors": [');
  lines.push(model.colors.map((c) => `      ${compact(c)}`).join(',\n'));
  lines.push('    ]');
  lines.push('  }');
  lines.push('}');
  return `${lines.join('\n')}\n`;
};

export interface PresetDraft {
  name: string;
  description: string;
  author: string;
  model: Model;
}

/** Builds and validates a preset from user-entered fields. */
export const makePreset = (draft: PresetDraft): ValidationResult<Preset> => {
  const author = draft.author.trim().replace(/^@/, '');
  if (author !== '' && !isValidGithubHandle(author)) {
    return { ok: false, errors: ['Author must be a valid GitHub username'] };
  }
  return validatePreset({
    schemaVersion: 1,
    name: draft.name,
    description: draft.description,
    ...(author ? { author } : {}),
    model: draft.model,
  });
};

export const presetSlug = (preset: Preset): string => slugify(preset.name) || 'preset';

export interface SubmitLink {
  url: string;
  filename: string;
  json: string;
}

/**
 * Link to GitHub's "create new file" page with the preset prefilled.
 * Nothing is sent until the signed-in user commits; without write access GitHub
 * offers to fork the repo and open a pull request.
 * Returns null when the content is too large for a prefilled link.
 */
export const buildSubmitLink = (preset: Preset): { link: SubmitLink | null; json: string; filename: string } => {
  const json = formatPresetJson(preset);
  const filename = `${presetSlug(preset)}.json`;
  if (new TextEncoder().encode(json).length > LIMITS.maxPresetBytes * 2) {
    return { link: null, json, filename };
  }
  const url = new URL(`https://github.com/${REPO.owner}/${REPO.name}/new/${REPO.branch}/presets`);
  url.searchParams.set('filename', filename);
  url.searchParams.set('value', json);
  if (url.toString().length > MAX_SUBMIT_URL_LENGTH) {
    return { link: null, json, filename };
  }
  return { link: { url: url.toString(), filename, json }, json, filename };
};
