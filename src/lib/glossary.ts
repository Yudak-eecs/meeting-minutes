const GLOSSARY_KEY = 'mm_glossary_v1';
const GEM_URL_KEY = 'mm_gem_url_v1';

export const DEFAULT_GLOSSARY_PLACEHOLDER = '王小明、陳經理、智多星';

export function parseGlossaryTerms(raw: string): string[] {
  const seen = new Set<string>();
  const terms: string[] = [];

  for (const line of (raw || '').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    for (const token of trimmed.split(/[、,，;；]+/)) {
      const term = token.trim();
      if (term && !seen.has(term)) {
        seen.add(term);
        terms.push(term);
      }
    }
  }

  return terms;
}

export function loadGlossary(): string {
  try {
    return localStorage.getItem(GLOSSARY_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveGlossary(raw: string): void {
  try {
    localStorage.setItem(GLOSSARY_KEY, raw);
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function normalizeGemUrl(url: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' && parsed.hostname === 'gemini.google.com') {
      return parsed.toString();
    }
  } catch {
    // Invalid URL
  }
  return '';
}

export function loadGemUrl(): string {
  try {
    return normalizeGemUrl(localStorage.getItem(GEM_URL_KEY) ?? '');
  } catch {
    return '';
  }
}

export function saveGemUrl(url: string): string {
  const normalized = normalizeGemUrl(url);
  try {
    if (normalized) {
      localStorage.setItem(GEM_URL_KEY, normalized);
    } else {
      localStorage.removeItem(GEM_URL_KEY);
    }
  } catch {
    // Ignore storage errors
  }
  return normalized;
}
