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
    lines.push('  • .env file does not exist');
  }
  for (const issue of issues) {
    const detail =
      issue.reason === 'missing'
        ? 'missing from .env'
        : issue.reason === 'empty_required'
          ? 'present in .env but empty (@required)'
          : issue.validationError ?? 'invalid value';
    lines.push(`  • ${issue.key}: ${detail}`);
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
}

/**
 * Synchronizes `.env` against `.env.example`, optionally prompting interactively
 * for missing/invalid variables, writing them safely to `.env`, and populating `process.env`.
 */
export async function guardEnv(
  options: GuardEnvOptions = {},
): Promise<GuardEnvResult> {
  const cwd = options.cwd ?? process.cwd();
  const examplePath = resolve(cwd, options.examplePath ?? '.env.example');
  const envPath = resolve(cwd, options.envPath ?? '.env');

  const isCI = process.env.CI === 'true' || process.env.CI === '1';
  const strict = options.strict ?? isCI;
  const yes = options.yes ?? false;
  const check = options.check ?? false;
  const populateProcessEnv = options.populateProcessEnv ?? true;
  const overrideProcessEnv = options.overrideProcessEnv ?? true;
  const warnExtra = options.warnExtra ?? true;
  const silent = options.silent ?? false;

  const isInteractive =
    options.interactive ??
    (!strict && !yes && !check && Boolean(process.stdin.isTTY && process.stdout.isTTY));

  let exampleContent: string;
  try {
    exampleContent = await readFile(examplePath, 'utf8');
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === 'ENOENT') {
      throw new EnvGuardError(
        `Template file not found: ${examplePath}`,
        [],
        1,
      );
    }
    throw err;
  }

  const parsedExample = parseEnvExample(exampleContent);

  let parsedEnv: ParsedEnvFile | null = null;
  try {
    const envContent = await readFile(envPath, 'utf8');
    parsedEnv = parseEnvFile(envContent);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code !== 'ENOENT') {
      throw err;
    }
  }

  const diff = diffEnv(parsedExample, parsedEnv);

  if (warnExtra && !silent && diff.extraKeys.length > 0) {
    console.warn(
      pc.yellow(
        `[env-guard] Extra keys in .env not in .env.example: ${diff.extraKeys.join(', ')}`,
      ),
    );
  }

  let addedKeys: string[] = [];
  let updatedKeys: string[] = [];
  let healed = false;
  const finalValues: Record<string, string> = { ...(parsedEnv?.values ?? {}) };

  if (!diff.isHealthy) {
    if (check) {
      const report = formatFailureReport(diff.issues, diff.envExists);
      throw new EnvGuardError(
        `Environment check failed:\n${report}`,
        diff.issues,
        1,
      );
    }

    if (yes) {
      const autoUpdates: Record<string, string> = {};
      const unresolved: DiffIssue[] = [];

      for (const issue of diff.issues) {
        const candidate = issue.variable.defaultValue ?? issue.variable.stub;
        if (candidate !== undefined) {
          autoUpdates[issue.key] = candidate;
        } else if (!issue.variable.required) {
          autoUpdates[issue.key] = '';
        } else {
          unresolved.push(issue);
        }
      }

      if (unresolved.length > 0) {
        const report = formatFailureReport(unresolved, diff.envExists);
        throw new EnvGuardError(
          `Cannot auto-fill required variables without defaults or @stub:\n${report}`,
          unresolved,
          1,
        );
      }

      const writeRes = await writeEnvValues(envPath, autoUpdates);
      addedKeys = writeRes.addedKeys;
      updatedKeys = writeRes.updatedKeys;
      Object.assign(finalValues, autoUpdates);
      healed = addedKeys.length > 0 || updatedKeys.length > 0;
    } else if (strict || !isInteractive) {
      const report = formatFailureReport(diff.issues, diff.envExists);
      throw new EnvGuardError(
        `Environment validation failed:\n${report}`,
        diff.issues,
        1,
      );
    } else {
      const prompted = await promptForIssues(diff.issues, diff.envExists);
      const writeRes = await writeEnvValues(envPath, prompted);
      addedKeys = writeRes.addedKeys;
      updatedKeys = writeRes.updatedKeys;
      Object.assign(finalValues, prompted);
      healed = addedKeys.length > 0 || updatedKeys.length > 0;
    }
  }

  if (populateProcessEnv) {
    populateEnv(finalValues, overrideProcessEnv);
  }

  let typesGeneratedPath: string | undefined;
  if (options.generateTypes) {
    const targetTypesPath =
      typeof options.generateTypes === 'string'
        ? resolve(cwd, options.generateTypes)
        : resolve(cwd, 'env.d.ts');
    await generateEnvTypes(parsedExample, targetTypesPath);
    typesGeneratedPath = targetTypesPath;
  }

  return {
    envPath,
    examplePath,
    values: finalValues,
    variables: parsedExample.variables,
    addedKeys,
    updatedKeys,
    extraKeys: diff.extraKeys,
    typesGeneratedPath,
    healed,
  };
}
