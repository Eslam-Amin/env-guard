import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EnvGuardError, guardEnv } from '../src/index.js';

describe('guardEnv integration', () => {
  let tempDir: string;
  const savedEnvKeys: string[] = [];

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'env-guard-test-'));
  });

  afterEach(async () => {
    for (const key of savedEnvKeys) {
      delete process.env[key];
    }
    savedEnvKeys.length = 0;
    await rm(tempDir, { recursive: true, force: true });
  });

  it('auto-fills defaults and stubs with yes: true and populates process.env', async () => {
    savedEnvKeys.push('EG_PORT', 'EG_TOKEN', 'EG_OPT');

    await writeFile(
      join(tempDir, '.env.example'),
      `
# @type=number
EG_PORT=3000
# @stub=stub-token-123
EG_TOKEN=
# @optional
EG_OPT=
`,
      'utf8',
    );

    const result = await guardEnv({
      cwd: tempDir,
      yes: true,
      generateTypes: true,
    });

    expect(result.healed).toBe(true);
    expect(result.addedKeys).toEqual(['EG_PORT', 'EG_TOKEN', 'EG_OPT']);
    expect(process.env.EG_PORT).toBe('3000');
    expect(process.env.EG_TOKEN).toBe('stub-token-123');
    expect(process.env.EG_OPT).toBe('');

    const envContent = await readFile(join(tempDir, '.env'), 'utf8');
    expect(envContent).toContain('EG_PORT=3000');
    expect(envContent).toContain('EG_TOKEN=stub-token-123');

    const dtsContent = await readFile(join(tempDir, 'env.d.ts'), 'utf8');
    expect(dtsContent).toContain('EG_PORT?: string;');
