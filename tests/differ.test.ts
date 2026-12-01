import { describe, expect, it } from 'vitest';
import { diffEnv, validateEnvValue } from '../src/differ.js';
import { parseEnvExample, parseEnvFile } from '../src/parser.js';

describe('validateEnvValue', () => {
  it('validates number, boolean, url, and string types', () => {
    expect(validateEnvValue('3000', 'number')).toBeUndefined();
    expect(validateEnvValue('abc', 'number')).toBeDefined();

    expect(validateEnvValue('true', 'boolean')).toBeUndefined();
    expect(validateEnvValue('0', 'boolean')).toBeUndefined();
    expect(validateEnvValue('maybe', 'boolean')).toBeDefined();

    expect(validateEnvValue('https://example.com', 'url')).toBeUndefined();
    expect(validateEnvValue('not-a-url', 'url')).toBeDefined();

    expect(validateEnvValue('anything', 'string')).toBeUndefined();
  });
});

describe('diffEnv', () => {
  const example = parseEnvExample(`
# @type=number
PORT=3000
API_KEY=
# @optional
OPTIONAL_FLAG=
`);

  it('reports all keys missing when .env does not exist', () => {
    const diff = diffEnv(example, null);
    expect(diff.envExists).toBe(false);
    expect(diff.isHealthy).toBe(false);
    expect(diff.issues.map((i) => [i.key, i.reason])).toEqual([
      ['PORT', 'missing'],
      ['API_KEY', 'missing'],
      ['OPTIONAL_FLAG', 'missing'],
    ]);
  });

  it('detects empty required keys, invalid types, and extra keys', () => {
    const env = parseEnvFile(`
PORT=not-a-number
API_KEY=
OPTIONAL_FLAG=
LEGACY_TOKEN=abc
`);
    const diff = diffEnv(example, env);
    expect(diff.envExists).toBe(true);
    expect(diff.isHealthy).toBe(false);
    expect(diff.issues.map((i) => [i.key, i.reason])).toEqual([
      ['PORT', 'invalid_type'],
      ['API_KEY', 'empty_required'],
    ]);
    expect(diff.validKeys).toEqual(['OPTIONAL_FLAG']);
    expect(diff.extraKeys).toEqual(['LEGACY_TOKEN']);
  });

  it('returns healthy when all required variables are valid', () => {
    const env = parseEnvFile(`
PORT=8080
API_KEY=secret-123
OPTIONAL_FLAG=
`);
    const diff = diffEnv(example, env);
    expect(diff.isHealthy).toBe(true);
    expect(diff.issues).toEqual([]);
  });
});
