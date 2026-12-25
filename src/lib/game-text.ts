export type GameTextPart = { text: string; ruby?: string };

const KNOWN_FORMAT_TAGS = /<\/?(?:align|color|size|unbreak)(?:=[^>]*)?>/gi;
const GENDER_TOKENS = /\{F#([^{}]*)\}\{M#([^{}]*)\}|\{M#([^{}]*)\}\{F#([^{}]*)\}/g;

// Display-layer normalization only: preserves source JSON and validation hashes byte-for-byte.
export function normalizeDisplayText(text: string): string {
  return text
    .replace(KNOWN_FORMAT_TAGS, '')
    .replace(GENDER_TOKENS, (_, f1?: string, m1?: string, m2?: string, f2?: string) => {
      const female = f1 ?? f2 ?? '';
      const male = m1 ?? m2 ?? '';
      if (!male || female === male) return female;
      if (!female) return male;
      return `${female}/${male}`;
    });
}

function normalizeForSearch(text: string): string {
  return text
    .replace(KNOWN_FORMAT_TAGS, '')
    .replace(GENDER_TOKENS, (_, f1?: string, m1?: string, m2?: string, f2?: string) => {
      const female = f1 ?? f2 ?? '';
      const male = m1 ?? m2 ?? '';
      return female === male ? female : `${female} ${male}`;
    });
}

export function parseGameText(text: string): GameTextPart[] {
  const parts: GameTextPart[] = [];
  const pattern = /\{RUBY_B#((?:[^{}]|\{[^{}]*\})*)\}([\s\S]*?)\{RUBY_E#\}/g;
  let offset = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index! > offset) parts.push({ text: text.slice(offset, match.index) });
    // Some annotations contain unresolved game substitutions (e.g. TEXTJOIN).
    // Keep their official base text visible without inventing the annotation.
    parts.push({ text: match[2].trim(), ...(!/[{}]/.test(match[1]) && { ruby: match[1].trim() }) });
    offset = match.index! + match[0].length;
  }
  if (offset < text.length) parts.push({ text: text.slice(offset) });
  return parts;
}

export function searchableGameText(text: string): string {
  const parts = parseGameText(normalizeForSearch(text));
  return [parts.map((part) => part.text).join(''), ...parts.map((part) => part.ruby ?? '')]
    .join(' ')
    .trim();
}
