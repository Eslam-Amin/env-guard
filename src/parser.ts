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
