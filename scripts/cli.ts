/**
 * Generate a palette locally. Usage:
 *   yarn -s cli [--format css|scss|json|csv|tokens|link] [--file path] [--preset slug] [--list]
 * Reads a preset (or bare model) as JSON from --file, --preset, or stdin.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { argv, exit, stdin, stdout, stderr } from 'node:process';
import { generateSwatches } from '../src/core/palette';
import { toCss, toScss, toJson, toCsv, toDesignTokens } from '../src/core/export';
import { LIMITS, isValidSlug, validateModel, validatePreset } from '../src/core/validate';
import { buildShareUrl } from '../src/core/state';

const APP_URL = 'https://hypejunction.github.io/color-wizard/';
const PRESETS_DIR = resolve(__dirname, '../presets');
const FORMATS = ['css', 'scss', 'json', 'csv', 'tokens', 'link'] as const;
type Format = typeof FORMATS[number];

const fail = (message: string): never => {
  stderr.write(`${message}\n`);
  return exit(1);
};

const args = argv.slice(2);
const option = (name: string): string | undefined => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};

if (args.includes('--list')) {
  readdirSync(PRESETS_DIR)
    .filter((f) => f.endsWith('.json'))
    .forEach((f) => stdout.write(`${f.replace(/\.json$/, '')}\n`));
  exit(0);
}

const format = (option('format') ?? 'json') as Format;
if (!FORMATS.includes(format)) {
  fail(`Unknown format "${format}". Use one of: ${FORMATS.join(', ')}`);
}

const readInput = async (): Promise<string> => {
  const slug = option('preset');
  if (slug !== undefined) {
    if (!isValidSlug(slug)) {
      fail('Invalid preset name');
    }
    return readFileSync(resolve(PRESETS_DIR, `${slug}.json`), 'utf8');
  }
  const file = option('file');
  if (file !== undefined) {
    return readFileSync(file, 'utf8');
  }
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of stdin) {
    size += chunk.length;
    if (size > LIMITS.maxPresetBytes * 8) {
      fail('Input too large');
    }
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks).toString('utf8');
};

let parsed: unknown;
try {
  parsed = JSON.parse(await readInput());
} catch (error) {
  fail(`Could not read input as JSON: ${error instanceof Error ? error.message : String(error)}`);
}

const isPreset = typeof parsed === 'object' && parsed !== null && 'model' in parsed;
const result = isPreset ? validatePreset(parsed) : validateModel(parsed);
if (!result.ok) {
  fail(`Invalid input:\n- ${result.errors.join('\n- ')}`);
} else {
  const model = 'model' in result.value ? result.value.model : result.value;
  const swatches = generateSwatches(model);
  const output: Record<Format, () => string> = {
    css: () => toCss(swatches),
    scss: () => toScss(swatches),
    json: () => JSON.stringify(toJson(swatches), null, 2),
    csv: () => toCsv(swatches),
    tokens: () => JSON.stringify(toDesignTokens(swatches), null, 2),
    link: () => buildShareUrl(APP_URL, model),
  };
  stdout.write(`${output[format]()}\n`);
}
