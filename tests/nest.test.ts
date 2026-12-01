import 'reflect-metadata';
import { Inject, Injectable, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EnvGuardModule, EnvGuardService } from '../src/nest.js';

describe('EnvGuardModule (NestJS)', () => {
  let tempDir: string;
  const savedKeys = ['NEST_PORT', 'NEST_APP_NAME'];

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'env-guard-nest-'));
    await writeFile(
      join(tempDir, '.env.example'),
      `
# @type=number
NEST_PORT=3005
NEST_APP_NAME=my-nest-app
`,
      'utf8',
    );
  });

  afterEach(async () => {
    for (const key of savedKeys) {
      delete process.env[key];
    }
    await rm(tempDir, { recursive: true, force: true });
  });

  it('initializes via forRoot() and injects EnvGuardService', async () => {
    @Injectable()
    class ConsumerService {
      constructor(
        @Inject(EnvGuardService)
        public readonly envGuard: EnvGuardService,
      ) {}
    }

    @Module({
      imports: [
        EnvGuardModule.forRoot({
          cwd: tempDir,
          yes: true,
          silent: true,
        }),
      ],
      providers: [ConsumerService],
    })
    class TestAppModule {}

    const app = await NestFactory.createApplicationContext(TestAppModule, {
      logger: false,
    });

    const consumer = app.get(ConsumerService);
    expect(consumer.envGuard.get('NEST_PORT')).toBe('3005');
    expect(consumer.envGuard.getOrThrow('NEST_APP_NAME')).toBe('my-nest-app');
    expect(process.env.NEST_PORT).toBe('3005');

    await app.close();
  });

  it('initializes via forRootAsync()', async () => {
    @Module({
      imports: [
        EnvGuardModule.forRootAsync({
          useFactory: async () => ({
            cwd: tempDir,
            yes: true,
            silent: true,
          }),
        }),
      ],
    })
    class AsyncTestModule {}

    const app = await NestFactory.createApplicationContext(AsyncTestModule, {
      logger: false,
    });

    const service = app.get(EnvGuardService);
    expect(service.getAll()).toEqual({
      NEST_PORT: '3005',
      NEST_APP_NAME: 'my-nest-app',
    });

    await app.close();
  });
});
