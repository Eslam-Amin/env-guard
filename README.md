# env-guard

Interactive, self-healing `.env` synchronizer and pre-flight environment validator for **Node.js** and **NestJS** applications.

## Why `env-guard` Instead of a Passive Validator?

Traditional environment validator packages only **read and crash**: when a variable is missing or `.env` hasn't been created yet, they throw an error and exit—leaving every developer on the team to manually copy `.env.example`, hunt through docs or Slack messages, edit `.env` by hand, and restart the app.

`env-guard` turns environment validation into a **self-healing pre-flight workflow**:

1. **Zero-friction onboarding:** Compares `.env.example` against `.env` and creates or updates `.env` automatically.
2. **Context right in the terminal:** Reads `#` comments and lightweight annotations (`@required`, `@optional`, `@secret`, `@stub`, `@type`) directly from `.env.example`—no duplicated schema to keep in sync.
3. **Interactive self-healing:** Prompts the developer in the terminal (with masked `@secret` input, one-keystroke `@stub` values, and `@type` validation), writes safely to `.env` without touching existing comments or values, and reloads `process.env` so the app keeps booting.
4. **Strict in CI/CD:** In non-interactive environments (`CI=true`, `--ci`, or `--strict`), fails fast with a clear, formatted report and exit code `1`.

| Capability | Passive Validator Packages | `env-guard` |
| --- | --- | --- |
| Missing `.env` file | Crashes on startup | Offers to create `.env` from `.env.example` |
| Missing or empty variable | Crashes with error stack | Prompts interactively with `#` comment context |
| Local dev mock/stub values | Manual copy-paste | One-keystroke `@stub` or `--yes` auto-fill |
| Secret input handling | Plaintext manual file editing | Masked terminal input (`@secret`) |
| Safe `.env` updates | None (read-only) | Appends/updates in place without losing comments |
| Hot `process.env` reload | Requires manual app restart | Populates `process.env` immediately so app boots |
| TypeScript `process.env` types | Manual `env.d.ts` maintenance | Auto-generates `env.d.ts` (`--types`) |
| CI/CD enforcement | Fails with exit code `1` | Fails fast with `--ci` / `--strict` (`CI=true`) |

---

## Installation

```bash
npm install env-guard
```

> `@nestjs/common` and `reflect-metadata` are optional `peerDependencies`—plain Node.js users never need to install NestJS.

---

## `.env.example` Annotations

`env-guard` parses standard `.env.example` files and understands lightweight comment annotations placed immediately above a variable:

```dotenv
# --- Server ---
# Port the HTTP server listens on
# @type=number
PORT=3000

# Public base URL
# @type=url @stub=http://localhost:3000
APP_URL=

# --- Secrets ---
# Database connection string
# @required @secret @stub=postgres://postgres:postgres@localhost:5432/app
DATABASE_URL=

# Optional analytics key
# @optional
ANALYTICS_KEY=
```

| Annotation | Behavior |
| --- | --- |
| `@required` | Marks variable as required (empty `KEY=` without `@optional` is also treated as required). |
| `@optional` | Allows an empty value without prompting or failing in CI. |
| `@secret` | Masks terminal input (`***`) when prompting interactively. |
| `@stub=<value>` | Offers a one-keystroke mock/stub value for local development (used by `--yes` or `Enter`). |
| `@type=number\|boolean\|url\|string` | Validates format during interactive prompts, `--check`, and `--ci`. |

---

## CLI Usage

```bash
npx env-guard [options]
```

| Flag | Description |
| --- | --- |
| `--example <path>` | Path to template file (default: `.env.example`) |
| `--env <path>` | Path to target env file (default: `.env`) |
| `--ci`, `--strict` | Non-interactive mode; exits with code `1` and lists missing/invalid keys |
| `-y`, `--yes` | Auto-fill missing keys that have defaults or `@stub` values; fails if a required key has neither |
| `--check` | Dry-run mode; reports status without modifying `.env` |
| `--types [path]` | Generate TypeScript `env.d.ts` augmenting `NodeJS.ProcessEnv` (default: `env.d.ts`) |
| `--no-warn-extra` | Suppress warnings about extra keys in `.env` absent from `.env.example` |

### CI/CD Setup

Add a pre-flight check to your CI pipeline:

```yaml
- name: Validate environment template
  run: npx env-guard --ci --env .env.ci
```

Or run `npx env-guard --check` in `package.json` scripts.

---

## Programmatic Node.js API

Call `guardEnv()` at the very top of your entrypoint (Express, Fastify, Next.js, or custom scripts):

```ts
import { guardEnv } from 'env-guard';

await guardEnv({
  examplePath: '.env.example',
  envPath: '.env',
  strict: process.env.CI === 'true',
  generateTypes: true,
  populateProcessEnv: true,
});
```

Lower-level utilities are also exported for custom workflows:

```ts
import {
  parseEnvExample,
  parseEnvFile,
  diffEnv,
  writeEnvValues,
  generateEnvTypes,
} from 'env-guard';
```

---

## NestJS Integration (`env-guard/nest`)

### Option 1: Pre-bootstrap (Recommended with `@nestjs/config`)

Calling `guardEnv()` before `NestFactory.create()` ensures `.env` exists and `process.env` is populated **before** `ConfigModule.forRoot()` reads it:

```ts
import { NestFactory } from '@nestjs/core';
import { guardEnv } from 'env-guard';
import { AppModule } from './app.module';

async function bootstrap() {
  await guardEnv();
  const app = await NestFactory.create(AppModule);
  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
```

### Option 2: `EnvGuardModule.forRoot()` / `forRootAsync()`

Register `EnvGuardModule` in your root module to run `guardEnv()` during NestJS initialization and inject `EnvGuardService`:

```ts
import { Module } from '@nestjs/common';
import { EnvGuardModule } from 'env-guard/nest';

@Module({
  imports: [
    EnvGuardModule.forRoot({
      isGlobal: true,
      generateTypes: 'src/env.d.ts',
    }),
  ],
})
export class AppModule {}
```

Inject `EnvGuardService` anywhere in your app:

```ts
import { Injectable } from '@nestjs/common';
import { EnvGuardService } from 'env-guard/nest';

@Injectable()
export class AppService {
  constructor(private readonly envGuard: EnvGuardService) {}

  getPort(): string {
    return this.envGuard.getOrThrow('PORT');
  }
}
```
