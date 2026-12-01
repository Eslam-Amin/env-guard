import { describe, expect, it } from 'vitest';
import { parseEnvExample, parseEnvFile } from '../src/parser.js';

describe('parseEnvExample', () => {
  it('parses keys, defaults, and empty required variables', () => {
    const content = `
PORT=3000
STRIPE_KEY=
`;
    const parsed = parseEnvExample(content);
    expect(parsed.variables).toHaveLength(2);

    const port = parsed.byKey.get('PORT');
    expect(port).toMatchObject({
      key: 'PORT',
      defaultValue: '3000',
      required: false,
      secret: false,
    });

    const stripe = parsed.byKey.get('STRIPE_KEY');
    expect(stripe).toMatchObject({
      key: 'STRIPE_KEY',
      defaultValue: undefined,
      required: true,
      secret: false,
    });
  });

  it('extracts leading comments and inline annotations', () => {
    const content = `
# --- Auth ---
# JWT signing secret
# @required @secret @stub=dev-secret-123
JWT_SECRET=

# HTTP server port
# @type=number
PORT=4000

# Optional analytics key
# @optional @type=string
ANALYTICS_KEY=

# Webhook endpoint
# @type=url @stub=http://localhost:3000/webhook
WEBHOOK_URL=

# Enable debug logging
# @type=boolean
DEBUG=false
`;
    const parsed = parseEnvExample(content);
    expect(parsed.variables).toHaveLength(5);

    const jwt = parsed.byKey.get('JWT_SECRET');
    expect(jwt).toMatchObject({
      key: 'JWT_SECRET',
      section: 'Auth',
      comment: 'JWT signing secret',
      required: true,
      secret: true,
      stub: 'dev-secret-123',
    });

    const port = parsed.byKey.get('PORT');
    expect(port).toMatchObject({
      key: 'PORT',
      section: 'Auth',
      comment: 'HTTP server port',
      defaultValue: '4000',
      required: false,
      type: 'number',
    });

    const analytics = parsed.byKey.get('ANALYTICS_KEY');
    expect(analytics).toMatchObject({
      key: 'ANALYTICS_KEY',
      comment: 'Optional analytics key',
      required: false,
      type: 'string',
    });

    const webhook = parsed.byKey.get('WEBHOOK_URL');
    expect(webhook).toMatchObject({
      key: 'WEBHOOK_URL',
      comment: 'Webhook endpoint',
      required: true,
      type: 'url',
      stub: 'http://localhost:3000/webhook',
    });

    const debug = parsed.byKey.get('DEBUG');
    expect(debug).toMatchObject({
      key: 'DEBUG',
      defaultValue: 'false',
      type: 'boolean',
    });
  });

  it('handles # inside quoted strings, = inside values, inline comments, and multiline quotes', () => {
    const content = `
COLOR="#ff00aa"
CONNECTION_STRING=postgres://user:pass@localhost:5432/db?sslmode=disable # local db
SINGLE_QUOTED='hello # world'
MULTILINE="line1
line2"
`;
    const parsed = parseEnvExample(content);

    expect(parsed.byKey.get('COLOR')?.defaultValue).toBe('#ff00aa');
    expect(parsed.byKey.get('CONNECTION_STRING')?.defaultValue).toBe(
      'postgres://user:pass@localhost:5432/db?sslmode=disable',
    );
    expect(parsed.byKey.get('SINGLE_QUOTED')?.defaultValue).toBe('hello # world');
    expect(parsed.byKey.get('MULTILINE')?.defaultValue).toBe('line1\nline2');
  });

  it('resets pending comments on blank lines', () => {
    const content = `
# Orphan comment

PORT=3000
`;
    const parsed = parseEnvExample(content);
    expect(parsed.byKey.get('PORT')?.comment).toBeUndefined();
  });
});

describe('parseEnvFile', () => {
  it('parses existing .env values and preserves key order', () => {
    const content = `
# Existing comment
FOO=bar
export BAZ="qux=123"
EMPTY=
`;
    const parsed = parseEnvFile(content);
    expect(parsed.keys).toEqual(['FOO', 'BAZ', 'EMPTY']);
    expect(parsed.values).toEqual({
      FOO: 'bar',
      BAZ: 'qux=123',
      EMPTY: '',
    });
  });
});
