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

/**
 * Compares a parsed `.env.example` against a parsed `.env` (or `null` if `.env` does not exist).
 */
export function diffEnv(
  example: ParsedEnvExample,
  env: ParsedEnvFile | null,
): EnvDiffResult {
  const envExists = env !== null;
  const envValues = env?.values ?? {};
  const issues: DiffIssue[] = [];
  const validKeys: string[] = [];

  for (const variable of example.variables) {
    const hasKey = Object.prototype.hasOwnProperty.call(envValues, variable.key);

    if (!hasKey) {
      issues.push({
        key: variable.key,
        reason: 'missing',
        variable,
      });
      continue;
    }

    const currentValue = envValues[variable.key] ?? '';

    if (currentValue === '') {
      if (variable.required) {
        issues.push({
          key: variable.key,
          reason: 'empty_required',
          variable,
          currentValue,
        });
      } else {
        validKeys.push(variable.key);
      }
      continue;
    }

    const validationError = validateEnvValue(currentValue, variable.type);
    if (validationError) {
      issues.push({
        key: variable.key,
        reason: 'invalid_type',
        variable,
        currentValue,
        validationError,
      });
      continue;
    }

    validKeys.push(variable.key);
  }

  const extraKeys = (env?.keys ?? []).filter((key) => !example.byKey.has(key));

  return {
    envExists,
    issues,
    extraKeys,
    validKeys,
    isHealthy: envExists && issues.length === 0,
  };
}
