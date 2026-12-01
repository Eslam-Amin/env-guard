import type {
  DiffIssue,
  EnvDiffResult,
  EnvValueType,
  ParsedEnvExample,
  ParsedEnvFile,
} from './types.js';

/**
 * Validates a string value against an optional `@type` annotation.
 * Returns an error message string if invalid, or `undefined` if valid.
 */
export function validateEnvValue(
  value: string,
  type?: EnvValueType,
): string | undefined {
  if (!type || type === 'string') {
    return undefined;
  }

  switch (type) {
    case 'number': {
      if (value.trim() === '' || Number.isNaN(Number(value))) {
        return `Expected a valid number, got "${value}"`;
      }
      return undefined;
    }
    case 'boolean': {
      const lower = value.trim().toLowerCase();
      if (!['true', 'false', '1', '0', 'yes', 'no'].includes(lower)) {
        return `Expected a boolean (true/false/1/0/yes/no), got "${value}"`;
      }
      return undefined;
    }
    case 'url': {
      try {
        const parsed = new URL(value.trim());
        if (!parsed.protocol) {
          return `Expected a valid URL with protocol, got "${value}"`;
        }
        return undefined;
      } catch {
        return `Expected a valid URL (e.g. https://example.com), got "${value}"`;
      }
    }
  }
}

