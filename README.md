# env-guard

Interactive, self-healing `.env` synchronizer and pre-flight environment validator for **Node.js** and **NestJS** applications.

## Why `env-guard` alongside Zod?

Passive schema validators (like **Zod**, **Joi**, or **envalid**) simply **crash** your app when an environment variable is missing—leaving every developer on the team to manually hunt through `.env.example`, Slack messages, or wikis to figure out what `STRIPE_WEBHOOK_SECRET` should be.

`env-guard` sits **in front of** your app (and your Zod/ConfigModule schema):

1. Compares `.env.example` against `.env`.
2. Reads the contextual `#` comments and lightweight annotations directly from `.env.example`.
3. **Interactively prompts** the developer in the terminal to fill in missing/invalid keys (with masked input for `@secret`, one-keystroke `@stub` values, and `@type` validation).
4. **Safely writes** new values to `.env` without touching existing comments or values, and reloads them into `process.env` so your app keeps booting.
5. In **CI/CD** (`CI=true` or `--ci` / `--strict`), it fails fast with a clear report and exit code `1`.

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
