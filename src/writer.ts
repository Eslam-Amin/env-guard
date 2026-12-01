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

/**
 * Safely writes or updates key-value pairs in `.env` without destroying
 * existing comments, formatting, or unrelated keys.
 */
export async function writeEnvValues(
  envPath: string,
  updates: Record<string, string>,
): Promise<WriteEnvResult> {
  const entries = Object.entries(updates);
  if (entries.length === 0) {
    return { addedKeys: [], updatedKeys: [] };
  }

  let existingContent: string | null = null;
  try {
    existingContent = await readFile(envPath, 'utf8');
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code !== 'ENOENT') {
      throw err;
    }
  }

  await mkdir(dirname(envPath), { recursive: true });

  if (existingContent === null) {
    const lines = entries.map(
      ([key, value]) => `${key}=${formatEnvValue(value)}`,
    );
    await writeFile(envPath, lines.join('\n') + '\n', 'utf8');
    return {
      addedKeys: entries.map(([key]) => key),
      updatedKeys: [],
    };
  }

  const lineEnding = existingContent.includes('\r\n') ? '\r\n' : '\n';
  const lines = existingContent.split(/\r?\n/);
  const remaining = new Map(entries);
  const updatedKeys: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    const trimmed = line.trim();
    if (trimmed === '' || trimmed.startsWith('#')) {
      continue;
    }

    const match = KEY_LINE_RE.exec(line);
    if (!match || !match[2]) {
      continue;
    }

    const key = match[2];
    if (remaining.has(key)) {
      const prefix = match[1] ?? '';
      const eq = match[3] ?? '=';
      const newVal = remaining.get(key) ?? '';
      lines[i] = `${prefix}${key}${eq}${formatEnvValue(newVal)}`;
      remaining.delete(key);
      updatedKeys.push(key);
    }
  }

  const addedKeys: string[] = [];
  if (remaining.size > 0) {
    // Trim trailing empty lines so we append cleanly
    while (lines.length > 0 && lines[lines.length - 1] === '') {
      lines.pop();
    }
    for (const [key, value] of remaining) {
      lines.push(`${key}=${formatEnvValue(value)}`);
      addedKeys.push(key);
    }
  }

  const output = lines.join(lineEnding).replace(/(?:\r?\n)*$/, '') + lineEnding;
  await writeFile(envPath, output, 'utf8');

  return { addedKeys, updatedKeys };
}
