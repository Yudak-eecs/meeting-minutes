export const VIDEO_EXTENSIONS = ['.mp4', '.mov', '.mkv', '.webm', '.avi', '.m4v'] as const;
export const AUDIO_EXTENSIONS = ['.m4a', '.mp3', '.wav', '.aac', '.ogg', '.flac'] as const;
export const ALL_MEDIA_EXTENSIONS = [...VIDEO_EXTENSIONS, ...AUDIO_EXTENSIONS] as const;

const MEET_CODE_RE = /^[a-z]{3}-[a-z]{4}-[a-z]{3}$/i;
const DATE_SEP_RE = /(?<!\d)(20\d{2})[-_/](0[1-9]|1[0-2])[-_/](0[1-9]|[12]\d|3[01])(?!\d)/;
const DATE_COMPACT_RE = /(?<!\d)(20\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])(?!\d)/;
const TIMESTAMP_FRAG_RE =
  /\(?\s*20\d{2}[-_/]?\d{2}[-_/]?\d{2}(?:[T\s_-]+\d{2}[:_]\d{2}(?:[:_]\d{2})?)?(?:\s*GMT[+-]\d+)?\s*\)?/gi;

export function todayTaipeiStr(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export function stripExtension(filename: string): string {
  const base = filename.split(/[/\\]/).pop() ?? filename;
  const dotIdx = base.lastIndexOf('.');
  return dotIdx > 0 ? base.slice(0, dotIdx) : base;
}

export function getExtensionLower(filename: string): string {
  const base = filename.split(/[/\\]/).pop() ?? filename;
  const dotIdx = base.lastIndexOf('.');
  return dotIdx >= 0 ? base.slice(dotIdx).toLowerCase() : '';
}

export function isVideoFile(filename: string): boolean {
  return (VIDEO_EXTENSIONS as readonly string[]).includes(getExtensionLower(filename));
}

export function isAudioFile(filename: string): boolean {
  return (AUDIO_EXTENSIONS as readonly string[]).includes(getExtensionLower(filename));
}

export function inferMeetingMetadata(
  filename: string,
  fallbackDate?: string,
): { topic: string; date: string } {
  const stem = stripExtension(filename).trim();
  let detectedDate = fallbackDate || todayTaipeiStr();

  const match = DATE_SEP_RE.exec(stem) ?? DATE_COMPACT_RE.exec(stem);
  if (match) {
    detectedDate = `${match[1]}-${match[2]}-${match[3]}`;
  }

  const cleaned = stem
    .replace(TIMESTAMP_FRAG_RE, ' ')
    .replace(/^[\s_\-]+|[\s_\-]+$/g, '')
    .replace(/\s{2,}/g, ' ');

  if (!cleaned || MEET_CODE_RE.test(cleaned)) {
    return { topic: '', date: detectedDate };
  }

  return { topic: cleaned, date: detectedDate };
}

export function sanitizeFilename(name: string, fallback = '會議記錄'): string {
  const cleaned = (name || '')
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, ' ')
    .replace(/^[ ._]+|[ ._]+$/g, '');
  return cleaned || fallback;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
