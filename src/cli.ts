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
}

interface ParsedCliArgs {
  help: boolean;
  version: boolean;
  options: GuardEnvOptions;
}

export function parseCliArgs(argv: string[]): ParsedCliArgs {
  const options: GuardEnvOptions = {};
  let help = false;
  let version = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg) continue;

    if (arg === '-h' || arg === '--help') {
      help = true;
    } else if (arg === '-v' || arg === '--version') {
      version = true;
    } else if (arg === '--ci' || arg === '--strict') {
      options.strict = true;
    } else if (arg === '-y' || arg === '--yes') {
      options.yes = true;
    } else if (arg === '--check') {
      options.check = true;
    } else if (arg === '--no-warn-extra') {
      options.warnExtra = false;
    } else if (arg === '--example') {
      const next = argv[++i];
      if (!next) throw new EnvGuardError('Missing value for --example');
      options.examplePath = next;
    } else if (arg.startsWith('--example=')) {
      options.examplePath = arg.slice('--example='.length);
    } else if (arg === '--env') {
      const next = argv[++i];
      if (!next) throw new EnvGuardError('Missing value for --env');
      options.envPath = next;
    } else if (arg.startsWith('--env=')) {
      options.envPath = arg.slice('--env='.length);
    } else if (arg === '--types') {
      const next = argv[i + 1];
      if (next && !next.startsWith('-')) {
        options.generateTypes = next;
        i++;
      } else {
        options.generateTypes = true;
      }
    } else if (arg.startsWith('--types=')) {
      options.generateTypes = arg.slice('--types='.length) || true;
    } else {
      throw new EnvGuardError(`Unknown option: ${arg}`);
    }
  }

  return { help, version, options };
}

async function main(): Promise<void> {
  try {
    const { help, version, options } = parseCliArgs(process.argv.slice(2));

    if (help) {
      printHelp();
      return;
    }

    if (version) {
      console.log(VERSION);
      return;
    }

    const result = await guardEnv(options);

    if (options.check) {
      console.log(pc.green('✓ Environment check passed.'));
    } else if (result.healed) {
      const parts: string[] = [];
      if (result.addedKeys.length > 0) {
        parts.push(`added ${result.addedKeys.join(', ')}`);
      }
      if (result.updatedKeys.length > 0) {
        parts.push(`updated ${result.updatedKeys.join(', ')}`);
      }
      console.log(pc.green(`✓ Synced .env (${parts.join('; ')}).`));
    } else {
      console.log(pc.green('✓ Environment is up to date.'));
    }

    if (result.typesGeneratedPath) {
      console.log(
        pc.cyan(`✓ Generated TypeScript declarations at ${result.typesGeneratedPath}`),
      );
    }
  } catch (err) {
    if (err instanceof EnvGuardError) {
      console.error(pc.red(`✖ ${err.message}`));
      process.exit(err.exitCode);
    }
    console.error(pc.red(`✖ Unexpected error: ${(err as Error).message}`));
    process.exit(1);
  }
}

void main();
