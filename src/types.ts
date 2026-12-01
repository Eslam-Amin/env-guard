export type EnvValueType = 'string' | 'number' | 'boolean' | 'url';

export interface EnvExampleVariable {
  /** Environment variable name (e.g. "PORT", "DATABASE_URL") */
  key: string;
  /** Default value from .env.example if non-empty, otherwise undefined */
  defaultValue?: string;
  /** Human-readable comment text extracted from leading # comments */
  comment?: string;
  /** Raw comment lines immediately preceding this variable */
  rawComments: string[];
  /** Whether this variable is required (empty without @optional, or explicitly @required) */
  required: boolean;
  /** Whether terminal input should be masked (@secret) */
  secret: boolean;
  /** Optional stub value for quick local dev (@stub=<value>) */
  stub?: string;
  /** Optional type validation (@type=number|boolean|url|string) */
  type?: EnvValueType;
  /** Optional section header from preceding # --- Section --- comment */
  section?: string;
  /** 1-based line number in .env.example */
  line: number;
}

export interface ParsedEnvExample {
  variables: EnvExampleVariable[];
  byKey: Map<string, EnvExampleVariable>;
}

export interface ParsedEnvFile {
  values: Record<string, string>;
  keys: string[];
}

export type DiffIssueReason = 'missing' | 'empty_required' | 'invalid_type';

export interface DiffIssue {
  key: string;
  reason: DiffIssueReason;
  variable: EnvExampleVariable;
  currentValue?: string;
  validationError?: string;
}

export interface EnvDiffResult {
  envExists: boolean;
  issues: DiffIssue[];
  extraKeys: string[];
  validKeys: string[];
  isHealthy: boolean;
}

export interface GuardEnvOptions {
  /** Path to .env.example (default: '.env.example') */
  examplePath?: string;
  /** Path to .env (default: '.env') */
  envPath?: string;
  /** Base working directory for relative paths (default: process.cwd()) */
  cwd?: string;
  /** Fail fast without prompting (default: process.env.CI === 'true' || process.env.CI === '1') */
  strict?: boolean;
  /** Auto-fill missing keys that have defaults or @stub values without prompting */
  yes?: boolean;
  /** Dry-run mode: check and report without writing to .env */
  check?: boolean;
  /** Force or disable interactive prompts (defaults to TTY detection when not strict/yes/check) */
  interactive?: boolean;
  /** Populate process.env with resolved .env values (default: true) */
  populateProcessEnv?: boolean;
  /** Overwrite existing keys in process.env when reloading (default: true) */
  overrideProcessEnv?: boolean;
  /** Generate env.d.ts (true -> 'env.d.ts', or custom file path) */
  generateTypes?: boolean | string;
  /** Warn about extra keys in .env not present in .env.example (default: true) */
  warnExtra?: boolean;
  /** Suppress informational console output (default: false) */
  silent?: boolean;
}

export interface GuardEnvResult {
  envPath: string;
  examplePath: string;
  values: Record<string, string>;
  variables: EnvExampleVariable[];
  addedKeys: string[];
  updatedKeys: string[];
  extraKeys: string[];
  typesGeneratedPath?: string;
  healed: boolean;
}
