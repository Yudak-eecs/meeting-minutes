export interface RichTextSegment {
  text: string;
  bold: boolean;
}

export type MeetingBlock =
  | { type: 'heading1'; text: string }
  | { type: 'heading2'; text: string }
  | { type: 'bullet'; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'table'; headers: string[]; rows: string[][] };

export interface ParsedMeeting {
  topic: string;
  date: string;
  blocks: MeetingBlock[];
}

export function splitRichText(text: string): RichTextSegment[] {
  const segments: RichTextSegment[] = [];
  const parts = text.split(/(\*\*.*?\*\*)/g);
  for (const part of parts) {
    if (!part) continue;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      segments.push({ text: part.slice(2, -2), bold: true });
    } else {
      segments.push({ text: part, bold: false });
    }
  }
  return segments.length > 0 ? segments : [{ text, bold: false }];
}

function stripCodeFence(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = /^```(?:markdown|md)?\s*\r?\n([\s\S]*?)\r?\n```$/i.exec(trimmed);
  return fenceMatch ? fenceMatch[1] : raw;
}

function parsePipeRow(line: string): string[] {
  let inner = line.trim();
  if (inner.startsWith('|')) inner = inner.slice(1);
  if (inner.endsWith('|')) inner = inner.slice(0, -1);
  return inner.split('|').map((cell) => cell.trim());
}

function isSeparatorRow(cells: string[]): boolean {
  const nonEmpty = cells.filter((c) => c.length > 0);
  return nonEmpty.length > 0 && nonEmpty.every((c) => /^:?-{2,}:?$/.test(c));
}

export function parseMeetingMarkdown(
  rawMarkdown: string,
  fallbackTopic: string,
  fallbackDate: string,
): ParsedMeeting {
  const cleaned = stripCodeFence(rawMarkdown || '');
  const lines = cleaned.split(/\r?\n/);

  let topic = fallbackTopic.trim() || '會議記錄';
  let date = fallbackDate.trim();
  const blocks: MeetingBlock[] = [];

  let inActionSection = false;
  let pendingActionRows: string[][] = [];

  const flushPendingActions = () => {
    if (pendingActionRows.length > 0) {
      blocks.push({
        type: 'table',
        headers: ['負責人', '任務內容', '期限'],
        rows: pendingActionRows,
      });
      pendingActionRows = [];
    }
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) {
      i++;
      continue;
    }

    if (line.startsWith('# ')) {
      const rawTitle = line.slice(2).trim();
      const extracted = rawTitle.replace(/\s*[-－—]\s*會議記錄$/, '').trim();
      if (extracted && !fallbackTopic.trim()) {
        topic = extracted;
      }
      i++;
      continue;
    }

    if (line.startsWith('日期：') || line.startsWith('會議日期：')) {
      const rawDate = line.replace(/^(?:會議)?日期：/, '').trim();
      if (rawDate && !fallbackDate.trim()) {
        date = rawDate;
      }
      i++;
      continue;
    }

    if (line.startsWith('## ')) {
      flushPendingActions();
      const text = line.slice(3).trim();
      inActionSection = text.includes('待辦');
      blocks.push({ type: 'heading1', text });
      i++;
      continue;
    }

    if (line.startsWith('### ')) {
      flushPendingActions();
      blocks.push({ type: 'heading2', text: line.slice(4).trim() });
      i++;
      continue;
    }

    if (line.startsWith('|') && line.slice(1).includes('|')) {
      flushPendingActions();
      const tableRows: string[][] = [];
      while (i < lines.length) {
        const candidate = lines[i].trim();
        if (candidate.startsWith('|') && candidate.slice(1).includes('|')) {
          const parsed = parsePipeRow(candidate);
          if (!isSeparatorRow(parsed)) {
            tableRows.push(parsed);
          }
          i++;
        } else {
          break;
        }
      }
      if (tableRows.length > 0) {
        const headers = tableRows[0];
        const rows = tableRows.length > 1 ? tableRows.slice(1) : [['無', '尚無明確待辦事項', '-']];
        blocks.push({ type: 'table', headers, rows });
      }
      continue;
    }

    if (inActionSection && (line.includes('｜') || line.includes('|'))) {
      const stripped = line.replace(/^[-*•\d.\s]+/, '');
      const parts = stripped.split(/[｜|]/).map((p) => p.trim());
      if (parts.length >= 2) {
        while (parts.length < 3) parts.push('待確認');
        pendingActionRows.push(parts.slice(0, 3));
        i++;
        continue;
      }
    }

    flushPendingActions();

    if (/^[-*•]\s+/.test(line)) {
      blocks.push({ type: 'bullet', text: line.replace(/^[-*•]\s+/, '').trim() });
      i++;
      continue;
    }

    blocks.push({ type: 'paragraph', text: line });
    i++;
  }

  flushPendingActions();

  return { topic, date, blocks };
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderRichHtml(text: string): string {
  return splitRichText(text)
    .map((seg) =>
      seg.bold ? `<strong>${escapeHtml(seg.text)}</strong>` : escapeHtml(seg.text),
    )
    .join('');
}

export function renderPreviewHtml(parsed: ParsedMeeting): string {
  if (parsed.blocks.length === 0) {
    return '<p class="preview-empty">貼上 Gemini 回覆的會議記錄後，這裡會即時顯示美化預覽與待辦事項表格。</p>';
  }

  const parts: string[] = [
    `<div class="preview-doc-header">
      <div class="preview-doc-title">${escapeHtml(parsed.topic)} - 會議記錄</div>
      <div class="preview-doc-date">會議日期：${escapeHtml(parsed.date || '未指定')}</div>
    </div>`,
  ];

  let inList = false;
  let tableCount = 0;

  const closeList = () => {
    if (inList) {
      parts.push('</ul>');
      inList = false;
    }
  };

  for (const block of parsed.blocks) {
    if (block.type === 'bullet') {
      if (!inList) {
        parts.push('<ul class="preview-list">');
        inList = true;
      }
      parts.push(`<li>${renderRichHtml(block.text)}</li>`);
      continue;
    }

    closeList();

    if (block.type === 'heading1') {
      parts.push(`<h3 class="preview-h1">${escapeHtml(block.text)}</h3>`);
    } else if (block.type === 'heading2') {
      parts.push(`<h4 class="preview-h2">${escapeHtml(block.text)}</h4>`);
    } else if (block.type === 'paragraph') {
      parts.push(`<p class="preview-p">${renderRichHtml(block.text)}</p>`);
    } else if (block.type === 'table') {
      tableCount++;
      const captionId = `preview-table-caption-${tableCount}`;
      const colCount = Math.max(block.headers.length, 3);
      const headers = [...block.headers, '備註', '備註', '備註'].slice(0, colCount);

      const headerCells = headers
        .map((h) => `<th scope="col">${escapeHtml(h)}</th>`)
        .join('');

      const bodyRows = block.rows
        .map((row) => {
          const padded = [...row, '', '', ''].slice(0, colCount);
          const tds = padded
            .map(
              (cell, idx) =>
                `<td data-label="${escapeHtml(headers[idx] ?? '')}">${renderRichHtml(cell)}</td>`,
            )
            .join('');
          return `<tr>${tds}</tr>`;
        })
        .join('');

      parts.push(
        `<div tabindex="0" role="region" aria-labelledby="${captionId}" class="table-wrapper">
          <table class="preview-table">
            <caption id="${captionId}" class="visually-hidden">待辦事項清單</caption>
            <thead><tr>${headerCells}</tr></thead>
            <tbody>${bodyRows}</tbody>
          </table>
        </div>`,
      );
    }
  }

  closeList();
  return parts.join('\n');
}
