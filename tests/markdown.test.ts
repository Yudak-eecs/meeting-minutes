import { describe, expect, it } from 'vitest';
import { parseMeetingMarkdown, renderPreviewHtml, splitRichText } from '../src/lib/markdown';

describe('markdown parser & safe HTML preview', () => {
  it('parses fenced markdown with 4 sections and action-item pipe table', () => {
    const raw = `\`\`\`markdown
# 智多星週會 - 會議記錄
日期：2026-12-15

## 一、 會議摘要
本次會議聚焦 **Q1 上線時程**。

## 二、 重點討論事項
- 確認 **API 優化** 完成時間。

## 三、 決議事項
- 通過新版方案。

## 四、 待辦事項
| 負責人 | 任務內容 | 期限 |
| --- | --- | --- |
| 王小明 | 完成壓測 | 2026-12-18 |
| 陳經理 | 確認名單 | 待確認 |
\`\`\``;

    const parsed = parseMeetingMarkdown(raw, '', '');
    expect(parsed.topic).toBe('智多星週會');
    expect(parsed.date).toBe('2026-12-15');

    const tables = parsed.blocks.filter((b) => b.type === 'table');
    expect(tables).toHaveLength(1);
    if (tables[0].type === 'table') {
      expect(tables[0].headers).toEqual(['負責人', '任務內容', '期限']);
      expect(tables[0].rows).toEqual([
        ['王小明', '完成壓測', '2026-12-18'],
        ['陳經理', '確認名單', '待確認'],
      ]);
    }
  });

  it('converts pipe-delimited bullet fallback in 待辦事項 into a table', () => {
    const raw = `## 四、 待辦事項
- 林小姐｜寄出邀請｜明天中午前
`;
    const parsed = parseMeetingMarkdown(raw, '週會', '2026-12-15');
    const tables = parsed.blocks.filter((b) => b.type === 'table');
    expect(tables).toHaveLength(1);
    if (tables[0].type === 'table') {
      expect(tables[0].rows[0]).toEqual(['林小姐', '寄出邀請', '明天中午前']);
    }
  });

  it('splits bold markers and escapes untrusted HTML in preview', () => {
    expect(splitRichText('確認 **重點** 項目')).toEqual([
      { text: '確認 ', bold: false },
      { text: '重點', bold: true },
      { text: ' 項目', bold: false },
    ]);

    const parsed = parseMeetingMarkdown(
      `## 一、 會議摘要\n<script>alert(1)</script>\n\n## 四、 待辦事項\n| 負責人 | 任務內容 | 期限 |\n| --- | --- | --- |\n| A | B | C |`,
      '<img src=x onerror=alert(1)>',
      '2026-12-15',
    );
    const html = renderPreviewHtml(parsed);
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('<table class="preview-table">');
    expect(html).toContain('<th scope="col">負責人</th>');
  });
});
