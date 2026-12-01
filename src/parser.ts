import type {
  EnvExampleVariable,
  EnvValueType,
  ParsedEnvExample,
  ParsedEnvFile,
} from './types.js';

const SECTION_HEADER_RE = /^[-=*\s]*([^#\-=*].*?)[-=\s]*$/;
const ENV_LINE_RE = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/;
const VALID_TYPES = new Set<EnvValueType>(['string', 'number', 'boolean', 'url']);

/**
 * Strips surrounding quotes (single, double, or backtick) and handles
 * inline `#` comments for unquoted values, as well as multiline quoted values.
 */
function parseRawValue(
  initialRest: string,
  lines: string[],
  startIndex: number,
): { value: string; nextIndex: number } {
  const trimmed = initialRest.trimStart();
  if (!trimmed) {
    return { value: '', nextIndex: startIndex };
  }

  const quoteChar = trimmed[0];
  if (quoteChar === '"' || quoteChar === "'" || quoteChar === '`') {
    let accumulated = trimmed.slice(1);
    let idx = startIndex;

    while (true) {
      let escaped = false;
      for (let i = 0; i < accumulated.length; i++) {
        const ch = accumulated[i];
        if (escaped) {
          escaped = false;
          continue;
        }
        if (ch === '\\' && quoteChar === '"') {
          escaped = true;
          continue;
        }
        if (ch === quoteChar) {
          let rawVal = accumulated.slice(0, i);
          if (quoteChar === '"') {
            rawVal = rawVal
              .replace(/\\n/g, '\n')
              .replace(/\\r/g, '\r')
              .replace(/\\t/g, '\t')
              .replace(/\\"/g, '"')
              .replace(/\\\\/g, '\\');
          }
          return { value: rawVal, nextIndex: idx };
        }
      }

      idx++;
      if (idx >= lines.length) {
        // Unterminated quote: return what we have
        return { value: accumulated, nextIndex: idx - 1 };
      }
      accumulated += '\n' + (lines[idx] ?? '');
    }
  }

  // Unquoted value: strip inline comment (# preceded by whitespace or at start)
  let value = trimmed;
  const inlineCommentMatch = /\s+#.*$/.exec(value);
  if (inlineCommentMatch) {
    value = value.slice(0, inlineCommentMatch.index);
  } else if (value.startsWith('#')) {
    value = '';
  }

  return { value: value.trim(), nextIndex: startIndex };
}

interface ParsedAnnotations {
  required?: boolean;
  optional?: boolean;
  secret: boolean;
  stub?: string;
  type?: EnvValueType;
  cleanedLines: string[];
}

function parseAnnotations(commentLines: string[]): ParsedAnnotations {
  let required: boolean | undefined;
  let optional: boolean | undefined;
  let secret = false;
  let stub: string | undefined;
  let type: EnvValueType | undefined;
  const cleanedLines: string[] = [];

  for (const raw of commentLines) {
    let text = raw.replace(/^#+\s?/, '').trim();
    if (!text) continue;

    // Extract inline or standalone annotations
    if (/@required\b/i.test(text)) {
      required = true;
      text = text.replace(/@required\b/gi, '').trim();
    }
    if (/@optional\b/i.test(text)) {
      optional = true;
      text = text.replace(/@optional\b/gi, '').trim();
    }
    if (/@secret\b/i.test(text)) {
      secret = true;
      text = text.replace(/@secret\b/gi, '').trim();
    }

    const stubMatch = /@stub=(?:"([^"]*)"|'([^']*)'|(\S+))/i.exec(text);
    if (stubMatch) {
      stub = stubMatch[1] ?? stubMatch[2] ?? stubMatch[3] ?? '';
      text = text.replace(stubMatch[0], '').trim();
    }

    const typeMatch = /@type=(\S+)/i.exec(text);
    if (typeMatch && typeMatch[1]) {
      const candidate = typeMatch[1].toLowerCase() as EnvValueType;
      if (VALID_TYPES.has(candidate)) {
        type = candidate;
      }
      text = text.replace(typeMatch[0], '').trim();
    }

    // Clean up trailing/leading punctuation left over after stripping tags
    text = text.replace(/^[\s,;|:-]+|[\s,;|:-]+$/g, '').trim();
    if (text) {
      cleanedLines.push(text);
    }
  }

  return { required, optional, secret, stub, type, cleanedLines };
}

function isSectionHeader(line: string): string | undefined {
  const stripped = line.replace(/^#+\s*/, '').trim();
  if (/^[-=*]{2,}.*[-=*]{2,}$/.test(stripped) || /^[-=*]{2,}\s+\S+/.test(stripped)) {
    const match = SECTION_HEADER_RE.exec(stripped);
    return match?.[1]?.trim() || undefined;
  }
  return undefined;
}

/**
 * Parses a `.env.example` file into structured variable definitions,
 * preserving leading comments, inline annotations, defaults, and sections.
 */
export function parseEnvExample(content: string): ParsedEnvExample {
  const normalized = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');

  const variables: EnvExampleVariable[] = [];
  const byKey = new Map<string, EnvExampleVariable>();

  let pendingComments: string[] = [];
  let currentSection: string | undefined;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    const trimmed = line.trim();

    // Blank line resets pending comment block
    if (trimmed === '') {
      pendingComments = [];
      continue;
    }

    // Comment line
    if (trimmed.startsWith('#')) {
      const section = isSectionHeader(trimmed);
      if (section) {
        currentSection = section;
        pendingComments = [];
      } else {
        pendingComments.push(trimmed);
      }
      continue;
    }

    const match = ENV_LINE_RE.exec(trimmed);
    if (!match || !match[1]) {
      pendingComments = [];
      continue;
    }

    const key = match[1];
    const rest = match[2] ?? '';
    const { value, nextIndex } = parseRawValue(rest, lines, i);

    const annotations = parseAnnotations(pendingComments);
    const hasDefault = value !== '';
    const defaultValue = hasDefault ? value : undefined;

    let required: boolean;
    if (annotations.required !== undefined) {
      required = annotations.required;
    } else if (annotations.optional) {
      required = false;
    } else {
      required = !hasDefault;
    }

    const variable: EnvExampleVariable = {
      key,
      defaultValue,
      comment:
        annotations.cleanedLines.length > 0
          ? annotations.cleanedLines.join('\n')
          : undefined,
      rawComments: [...pendingComments],
      required,
      secret: annotations.secret,
      stub: annotations.stub,
      type: annotations.type,
      section: currentSection,
      line: i + 1,
    };

    variables.push(variable);
    byKey.set(key, variable);
    pendingComments = [];
    i = nextIndex;
  }

  return { variables, byKey };
}

/**
 * Parses an existing `.env` file into a key-value map and ordered key list.
 */
export function parseEnvFile(content: string): ParsedEnvFile {
  const normalized = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');

  const values: Record<string, string> = {};
  const keys: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    const trimmed = line.trim();

    if (trimmed === '' || trimmed.startsWith('#')) {
      continue;
    }

    const match = ENV_LINE_RE.exec(trimmed);
    if (!match || !match[1]) {
      continue;
    }

    const key = match[1];
    const rest = match[2] ?? '';
    const { value, nextIndex } = parseRawValue(rest, lines, i);

    if (!(key in values)) {
      keys.push(key);
    }
    values[key] = value;
    i = nextIndex;
  }

  return { values, keys };
}
