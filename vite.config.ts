import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import vue from '@vitejs/plugin-vue';
import { isValidSlug, validatePreset } from './src/core/validate';

const PRESETS_DIR = resolve(__dirname, 'presets');

interface PresetFile {
  slug: string;
  raw: string;
  index: { slug: string; name: string; description: string; author?: string };
}

/**
 * Reads and validates presets/*.json. An invalid preset fails the build, which
 * makes this the same gate CI uses for pull requests.
 */
const loadPresets = (): PresetFile[] => (
  readdirSync(PRESETS_DIR)
    .filter((file) => file.endsWith('.json') && file !== 'index.json')
    .sort()
    .map((file) => {
      const slug = file.slice(0, -'.json'.length);
      if (!isValidSlug(slug)) {
        throw new Error(`presets/${file}: file name must be a lowercase slug (a-z, 0-9, -)`);
      }
      const raw = readFileSync(resolve(PRESETS_DIR, file), 'utf8');
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        throw new Error(`presets/${file}: not valid JSON`);
      }
      const result = validatePreset(parsed);
      if (!result.ok) {
        throw new Error(`presets/${file}: ${result.errors.join('; ')}`);
      }
      const { name, description, author } = result.value;
      return { slug, raw, index: { slug, name, description, ...(author ? { author } : {}) } };
    })
);

/** Publishes presets/*.json and presets/index.json as static files (dev and build). */
const presetsPlugin = (): Plugin => ({
  name: 'color-wizard-presets',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const [path, query] = (req.url ?? '').split('?');
      // Requests with a query (e.g. "?import") are Vite module imports of the bundled
      // presets and must be handled by Vite's own JSON transform.
      if (query !== undefined || !path.startsWith('/presets/')) {
        next();
        return;
      }
      try {
        const presets = loadPresets();
        const name = path.slice('/presets/'.length);
        const body = name === 'index.json'
          ? JSON.stringify(presets.map((p) => p.index), null, 2)
          : presets.find((p) => `${p.slug}.json` === name)?.raw;
        if (body === undefined) {
          next();
          return;
        }
        res.setHeader('Content-Type', 'application/json');
        res.end(body);
      } catch (error) {
        res.statusCode = 500;
        res.end(String(error));
      }
    });
  },
  generateBundle() {
    const presets = loadPresets();
    presets.forEach((preset) => {
      this.emitFile({ type: 'asset', fileName: `presets/${preset.slug}.json`, source: preset.raw });
    });
    this.emitFile({
      type: 'asset',
      fileName: 'presets/index.json',
      source: JSON.stringify(presets.map((p) => p.index), null, 2),
    });
  },
});

export default defineConfig({
  plugins: [vue(), presetsPlugin()],
  base: process.env.NODE_ENV === 'production' ? '/color-wizard/' : '/',
  test: {
    environment: 'jsdom',
    globals: true,
  },
});
