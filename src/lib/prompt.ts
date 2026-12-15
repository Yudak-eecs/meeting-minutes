export interface PromptOptions {
  topic: string;
  date: string;
  glossaryTerms: string[];
  compactForGem?: boolean;
}

function formatGlossaryHint(terms: string[]): string {
  if (terms.length === 0) return '';
  return `參考詞庫（若聽寫遇到同音詞，請依以下正確寫法校正）：${terms.join('、')}`;
}

export function buildGemSystemInstructions(glossaryTerms: string[]): string {
  const glossaryLine = formatGlossaryHint(glossaryTerms);
  return `你是一位專業、細心的繁體中文會議記錄整理助手。
請仔細聆聽使用者上傳的會議音訊，整理成結構清晰、可直接貼進正式 Word 報告的繁體中文（台灣慣用語）會議記錄。
${glossaryLine ? `\n${glossaryLine}\n` : ''}
重要原則：
1. 僅能依據音訊實際提及的內容整理，**嚴禁捏造未提及的人名、數字、日期或決議**。
2. 重要關鍵字可用 \`**粗體**\` 標註，但不要加入多餘的開場白或結尾寒暄。
3. 請嚴格依照下列四個標題與格式輸出（不需附上完整逐字稿）：

# [會議主題] - 會議記錄
日期：[會議日期]

## 一、 會議摘要
（3～5 句精簡總結本次會議的核心目的與重要結論）

## 二、 重點討論事項
（以 \`- \` 條列式整理各議題的討論脈絡、關鍵數據與各方觀點）

## 三、 決議事項
（以 \`- \` 條列已達成共識的決定；若無明確決議，請寫「- 尚無明確決議」）

## 四、 待辦事項
請務必使用標準 Markdown 表格輸出三欄（未提及負責人或期限請填「待確認」；若完全無待辦事項，請填一列 \`| 無 | 尚無明確待辦事項 | - |\`）：
| 負責人 | 任務內容 | 期限 |
| --- | --- | --- |`;
}

export function buildMeetingPrompt(opts: PromptOptions): string {
  const topic = opts.topic.trim() || '工作會議';
  const date = opts.date.trim() || '未指定日期';
  const glossaryLine = formatGlossaryHint(opts.glossaryTerms);

  if (opts.compactForGem) {
    return [
      `會議主題：${topic}`,
      `會議日期：${date}`,
      glossaryLine,
      '請依據附檔音訊，依照固定四段格式整理這場會議的正式紀錄。',
    ]
      .filter(Boolean)
      .join('\n');
  }

  return `你是一位專業、細心的繁體中文會議記錄整理助手。
請仔細聆聽附檔的會議音訊，並針對「${topic}」（日期：${date}）整理成清楚易讀的繁體中文（台灣慣用語）會議記錄。
${glossaryLine ? `\n${glossaryLine}\n` : ''}
重要原則：
1. 僅能依據音訊實際內容整理，**嚴禁捏造未提及的人名、數字、日期或決議**。
2. 重要關鍵字可用 \`**粗體**\` 標註，請直接輸出會議記錄本文，不要加多餘開場白或結尾寒暄，也不需要附上完整逐字稿。
3. 請嚴格依照下列四個標題與格式輸出：

# ${topic} - 會議記錄
日期：${date}

## 一、 會議摘要
（3～5 句精簡總結本次會議的核心目的與重要結論）

## 二、 重點討論事項
（以 \`- \` 條列式整理各議題的討論脈絡、關鍵數據與各方觀點）

## 三、 決議事項
（以 \`- \` 條列已達成共識的決定；若無明確決議，請寫「- 尚無明確決議」）

## 四、 待辦事項
請務必使用標準 Markdown 表格輸出三欄（未提及負責人或期限請填「待確認」；若完全無待辦事項，請填一列 \`| 無 | 尚無明確待辦事項 | - |\`）：
| 負責人 | 任務內容 | 期限 |
| --- | --- | --- |`;
}
