import type { DiffIssue } from './types.js';

export class EnvGuardError extends Error {
  public readonly issues: DiffIssue[];
  public readonly exitCode: number;

  constructor(message: string, issues: DiffIssue[] = [], exitCode = 1) {
    super(message);
    this.name = 'EnvGuardError';
    this.issues = issues;
    this.exitCode = exitCode;
  }
}
