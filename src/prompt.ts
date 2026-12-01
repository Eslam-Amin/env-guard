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

