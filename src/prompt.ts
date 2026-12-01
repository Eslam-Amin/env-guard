import * as p from '@clack/prompts';
import pc from 'picocolors';
import { validateEnvValue } from './differ.js';
import { EnvGuardError } from './errors.js';
import type { DiffIssue } from './types.js';

function formatIssueBadge(issue: DiffIssue): string {
  switch (issue.reason) {
    case 'missing':
      return pc.yellow('missing');
    case 'empty_required':
      return pc.red('empty');
    case 'invalid_type':
      return pc.red(`invalid (${issue.variable.type})`);
  }
}

/**
 * Runs an interactive terminal prompt flow to collect values for missing or invalid
 * environment variables.
 */
export async function promptForIssues(
  issues: DiffIssue[],
  envExists: boolean,
): Promise<Record<string, string>> {
  p.intro(pc.bgCyan(pc.black(' env-guard ')));

  if (!envExists) {
    const shouldCreate = await p.confirm({
      message: `${pc.cyan('.env')} file not found. Create it from ${pc.cyan('.env.example')}?`,
      initialValue: true,
    });

    if (p.isCancel(shouldCreate) || !shouldCreate) {
      p.cancel('Aborted. .env was not created.');
      throw new EnvGuardError('Aborted by user before creating .env.', issues);
    }
  }

  p.log.warn(
    `Found ${pc.bold(String(issues.length))} environment variable${issues.length === 1 ? '' : 's'} needing attention.`,
  );

  const collected: Record<string, string> = {};

  for (const issue of issues) {
    const { variable } = issue;
    const suggested = variable.defaultValue ?? variable.stub;

    const metaTags: string[] = [formatIssueBadge(issue)];
    if (variable.type) metaTags.push(pc.dim(`@${variable.type}`));
    if (variable.secret) metaTags.push(pc.magenta('@secret'));
    if (variable.required) metaTags.push(pc.red('@required'));
    else metaTags.push(pc.dim('@optional'));

    const header = `${pc.bold(pc.cyan(variable.key))} ${pc.dim('[')}${metaTags.join(pc.dim(', '))}${pc.dim(']')}`;
    const hintLines: string[] = [];
    if (variable.comment) {
      hintLines.push(pc.dim(variable.comment));
    }
    if (issue.validationError) {
      hintLines.push(pc.red(`Current value is invalid: ${issue.validationError}`));
    }
    if (suggested !== undefined) {
      const label = variable.defaultValue !== undefined ? 'default' : 'stub';
      const displayVal = variable.secret ? '****' : suggested;
      hintLines.push(pc.dim(`Press Enter to use ${label}: ${pc.green(displayVal)}`));
    }

    if (hintLines.length > 0) {
      p.log.info(`${header}\n${hintLines.join('\n')}`);
    }

    const validator = (input: string): string | undefined => {
      const effective = input === '' && suggested !== undefined ? suggested : input;
      if (effective === '') {
        if (variable.required) {
          return `${variable.key} is required.`;
        }
        return undefined;
      }
      return validateEnvValue(effective, variable.type);
    };

    let answer: string | symbol;

    if (variable.secret) {
      answer = await p.password({
        message: hintLines.length > 0 ? `Enter value for ${variable.key}:` : header,
        validate: validator,
      });
    } else {
      answer = await p.text({
        message: hintLines.length > 0 ? `Enter value for ${variable.key}:` : header,
        placeholder: suggested ?? (variable.required ? 'required' : 'optional'),
        defaultValue: suggested,
        validate: validator,
      });
    }

    if (p.isCancel(answer)) {
      p.cancel('Operation cancelled.');
      throw new EnvGuardError('Interactive prompt cancelled by user.', issues);
    }

    const finalValue =
      answer === '' && suggested !== undefined ? suggested : answer;

    collected[variable.key] = finalValue;
  }

  p.outro(pc.green('Environment synchronized!'));
  return collected;
}
