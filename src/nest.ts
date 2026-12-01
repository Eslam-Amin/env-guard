import {
  type DynamicModule,
  Inject,
  Injectable,
  Module,
  type ModuleMetadata,
  type Provider,
} from '@nestjs/common';
import { guardEnv } from './index.js';
import type {
  EnvExampleVariable,
  GuardEnvOptions,
  GuardEnvResult,
} from './types.js';

export const ENV_GUARD_OPTIONS = 'ENV_GUARD_OPTIONS';
export const ENV_GUARD_RESULT = 'ENV_GUARD_RESULT';

export interface EnvGuardModuleOptions extends GuardEnvOptions {
  /** Whether the module should be registered globally (default: true) */
  isGlobal?: boolean;
}

export interface EnvGuardModuleAsyncOptions
  extends Pick<ModuleMetadata, 'imports'> {
  /** Whether the module should be registered globally (default: true) */
  isGlobal?: boolean;
  useFactory: (
    ...args: any[]
  ) => Promise<GuardEnvOptions> | GuardEnvOptions;
  inject?: any[];
}

@Injectable()
export class EnvGuardService {
  constructor(
    @Inject(ENV_GUARD_RESULT)
    private readonly result: GuardEnvResult,
  ) {}

  /**
   * Returns a validated environment variable value, or `undefined` if unset.
   */
  get<T = string>(key: string): T | undefined {
    return this.result.values[key] as T | undefined;
  }

  /**
   * Returns a validated environment variable value or throws if missing/empty.
   */
  getOrThrow(key: string): string {
    const val = this.result.values[key];
    if (val === undefined || val === '') {
      throw new Error(`Missing required environment variable: ${key}`);
    }
    return val;
  }

  /**
   * Returns all resolved environment key-value pairs.
   */
  getAll(): Record<string, string> {
    return { ...this.result.values };
  }

  /**
   * Returns the full `GuardEnvResult` produced during module initialization.
   */
  getResult(): GuardEnvResult {
    return this.result;
  }

  /**
   * Returns parsed `.env.example` variable metadata.
   */
  getVariables(): EnvExampleVariable[] {
    return this.result.variables;
  }
}
