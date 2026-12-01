import pc from 'picocolors';
import { EnvGuardError, guardEnv } from './index.js';
import type { GuardEnvOptions } from './types.js';

const VERSION = '1.0.0';

function printHelp(): void {
  console.log(`
${pc.bold(pc.cyan('env-guard'))} v${VERSION}
Interactive, self-healing .env synchronizer and pre-flight validator.

${pc.bold('Usage:')}
  npx env-guard [options]

${pc.bold('Options:')}
  --example <path>   Path to .env.example template (default: ".env.example")
  --env <path>       Path to target .env file (default: ".env")
  --ci, --strict     Non-interactive mode; fail with exit code 1 if invalid/missing
  -y, --yes          Auto-fill missing keys that have defaults or @stub values
  --check            Dry-run mode; verify without modifying .env
  --types [path]     Generate TypeScript env.d.ts declarations (default: "env.d.ts")
  --no-warn-extra    Suppress warnings for extra keys in .env
  -h, --help         Show this help message
  -v, --version      Show version number
`);
