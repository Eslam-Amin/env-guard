import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { ParsedEnvExample } from './types.js';

const KEY_LINE_RE = /^(\s*(?:export\s+)?)([A-Za-z_][A-Za-z0-9_]*)(\s*=\s*)(.*)$/;

/**
 * Formats a value safely for `.env` output.
 */
export function formatEnvValue(value: string): string {
  if (value === '') {
    return '';
  }

  const needsQuotes =
    /[\s#"'`\\]/.test(value) || value.includes('\n') || value.includes('\r');

  if (!needsQuotes) {
    return value;
  }

  const escaped = value
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t');

  return `"${escaped}"`;
}

export interface WriteEnvResult {
  addedKeys: string[];
  updatedKeys: string[];
}
