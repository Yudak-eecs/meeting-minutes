import { describe, expect, it } from 'vitest';
import { normalizeGemUrl, parseGlossaryTerms } from '../src/lib/glossary';
import {
  formatFileSize,
  inferMeetingMetadata,
  isAudioFile,
  isVideoFile,
  sanitizeFilename,
} from '../src/lib/metadata';
import { buildGemSystemInstructions, buildMeetingPrompt } from '../src/lib/prompt';

describe('metadata & glossary helpers', () => {
  it('infers date and empty topic for Google Meet filenames', () => {
    const res = inferMeetingMetadata('qfe-uomq-bgx (2026-12-15 19_22 GMT+8).mp4');
    expect(res.date).toBe('2026-12-15');
    expect(res.topic).toBe('');
  });

  it('infers topic and date from compact date filenames', () => {
    const res = inferMeetingMetadata('20261215_智多星週會.m4a');
    expect(res.date).toBe('2026-12-15');
    expect(res.topic).toBe('智多星週會');
  });

  it('uses fallback date when filename has no date', () => {
    const res = inferMeetingMetadata('專案檢討.mp4', '2026-12-15');
    expect(res.date).toBe('2026-12-15');
    expect(res.topic).toBe('專案檢討');
  });

  it('classifies video vs audio and formats sizes safely', () => {
    expect(isVideoFile('meeting.MP4')).toBe(true);
    expect(isAudioFile('meeting.m4a')).toBe(true);
    expect(formatFileSize(1536)).toBe('1.5 KB');
    expect(sanitizeFilename('Q1/業務:週會*')).toBe('Q1_業務_週會');
  });

  it('parses glossary terms ignoring comments and duplicates', () => {
    const terms = parseGlossaryTerms('# 說明\n王小明、陳經理\n智多星, API\n王小明\n');
    expect(terms).toEqual(['王小明', '陳經理', '智多星', 'API']);
  });

  it('validates gemini.google.com URLs only', () => {
    expect(normalizeGemUrl('https://gemini.google.com/gem/abc123')).toBe(
      'https://gemini.google.com/gem/abc123',
    );
    expect(normalizeGemUrl('https://evil.example.com/phish')).toBe('');
  });

  it('builds compact prompt for Gem vs full prompt for standard Gemini', () => {
    const compact = buildMeetingPrompt({
      topic: '智多星週會',
      date: '2026-12-15',
      glossaryTerms: ['智多星'],
      compactForGem: true,
    });
    expect(compact).toContain('會議主題：智多星週會');
    expect(compact).not.toContain('## 四、 待辦事項');

    const full = buildMeetingPrompt({
      topic: '智多星週會',
      date: '2026-12-15',
      glossaryTerms: ['智多星'],
      compactForGem: false,
    });
    expect(full).toContain('## 四、 待辦事項');
    expect(full).toContain('智多星');

    const sys = buildGemSystemInstructions(['王小明']);
    expect(sys).toContain('王小明');
    expect(sys).toContain('| 負責人 | 任務內容 | 期限 |');
  });
});
