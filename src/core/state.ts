import type { Model } from './palette';
import { LIMITS, validateModel } from './validate';
import type { ValidationResult } from './validate';

/**
 * Shareable-link state: base64url(JSON) of the palette model.
 * Decoding never trusts the payload: size-capped, parsed as JSON only, then validated.
 */

const MAX_ENCODED_LENGTH = Math.ceil((LIMITS.maxPresetBytes * 4) / 3) + 4;

const toBase64Url = (bytes: Uint8Array): string => {
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
};

const fromBase64Url = (value: string): Uint8Array => {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(value.length / 4) * 4, '=');
  const binary = atob(padded);
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
};

export const encodeState = (model: Model): string => (
  toBase64Url(new TextEncoder().encode(JSON.stringify(model)))
);

export const decodeState = (encoded: string): ValidationResult<Model> => {
  if (encoded.length === 0 || encoded.length > MAX_ENCODED_LENGTH) {
    return { ok: false, errors: ['state is empty or too large'] };
  }
  if (!/^[A-Za-z0-9_-]+$/.test(encoded)) {
    return { ok: false, errors: ['state is not valid base64url'] };
  }
  try {
    const json = new TextDecoder('utf-8', { fatal: true }).decode(fromBase64Url(encoded));
    return validateModel(JSON.parse(json));
  } catch {
    return { ok: false, errors: ['state could not be decoded'] };
  }
};

/** Extracts the state parameter from a URL hash such as "#state=abc". */
export const readStateFromHash = (hash: string): string | null => {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  return params.get('state');
};

export const buildShareUrl = (baseUrl: string, model: Model): string => {
  const url = new URL(baseUrl);
  url.search = '';
  url.hash = `state=${encodeState(model)}`;
  return url.toString();
};
