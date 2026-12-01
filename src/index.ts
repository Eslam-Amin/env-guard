import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import pc from 'picocolors';
import { diffEnv } from './differ.js';
import { EnvGuardError } from './errors.js';
import { parseEnvExample, parseEnvFile } from './parser.js';
import { promptForIssues } from './prompt.js';
import type {
  DiffIssue,
  GuardEnvOptions,
  GuardEnvResult,
  ParsedEnvFile,
} from './types.js';
import { generateEnvTypes, writeEnvValues } from './writer.js';

export { diffEnv, validateEnvValue } from './differ.js';
export { EnvGuardError } from './errors.js';
export { parseEnvExample, parseEnvFile } from './parser.js';
export { formatEnvValue, generateEnvTypes, writeEnvValues } from './writer.js';
export type {
  DiffIssue,
  DiffIssueReason,
  EnvDiffResult,
  EnvExampleVariable,
  EnvValueType,
  GuardEnvOptions,
  GuardEnvResult,
  ParsedEnvExample,
  ParsedEnvFile,
} from './types.js';

function formatFailureReport(issues: DiffIssue[], envExists: boolean): string {
  const lines: string[] = [];
  if (!envExists) {
    lines.push('  â€¢ .env file does not exist');
  }
  for (const issue of issues) {
    const detail =
      issue.reason === 'missing'
        ? 'missing from .env'
        : issue.reason === 'empty_required'
          ? 'present in .env but empty (@required)'
          : issue.validationError ?? 'invalid value';
    lines.push(`  â€¢ ${issue.key}: ${detail}`);
  }
  return lines.join('\n');
}

function populateEnv(
  values: Record<string, string>,
  override: boolean,
): void {
  for (const [key, value] of Object.entries(values)) {
    if (override || process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
