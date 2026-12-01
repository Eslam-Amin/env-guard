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
