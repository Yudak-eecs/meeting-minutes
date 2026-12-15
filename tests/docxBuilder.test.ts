import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { buildDocxBuffer } from '../src/lib/docxBuilder';
import { parseMeetingMarkdown } from '../src/lib/markdown';

describe('docxBuilder XML verification', () => {
  it('generates a valid .docx with 微軟正黑體, bold runs, and 3-column action table', async () => {
    const sampleMd = `# 智多星週會 - 會議記錄
日期：2026-12-15

## 一、 會議摘要
本次會議聚焦於 **Q1 上線時程** 與資源分配。

## 二、 重點討論事項
- 確認 **API 效能優化** 將於週五前完成。

## 三、 決議事項
- 通過新版介面方案。

## 四、 待辦事項
| 負責人 | 任務內容 | 期限 |
| --- | --- | --- |
| 王小明 | 完成效能壓測 | 2026-12-18 |
| 陳經理 | 確認客戶名單 | 待確認 |
`;

    const parsed = parseMeetingMarkdown(sampleMd, '智多星週會', '2026-12-15');
    const buffer = await buildDocxBuffer(parsed);
    expect(buffer.byteLength).toBeGreaterThan(2000);

    const zip = await JSZip.loadAsync(buffer);
    const documentXml = await zip.file('word/document.xml')?.async('string');
    expect(documentXml).toBeTruthy();

    expect(documentXml).toContain('w:eastAsia="微軟正黑體"');
    expect(documentXml).toContain('Q1 上線時程');
    expect(documentXml).not.toContain('**');
    expect(documentXml).toContain('<w:b/>');
    expect(documentXml).toContain('<w:tbl>');
    expect(documentXml).toContain('<w:tblHeader/>');
    expect(documentXml).toContain('<w:cantSplit/>');
    expect(documentXml).toContain('DCE6F1');
    expect(documentXml).toContain('王小明');
    expect(documentXml).toContain('完成效能壓測');
  });
});
