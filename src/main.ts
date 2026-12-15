import './styles.css';
import { extractAudioFromVideo } from './lib/audioExtractor';
import { buildDocxBlob } from './lib/docxBuilder';
import {
  loadGemUrl,
  loadGlossary,
  parseGlossaryTerms,
  saveGemUrl,
  saveGlossary,
} from './lib/glossary';
import { parseMeetingMarkdown, renderPreviewHtml } from './lib/markdown';
import {
  formatFileSize,
  inferMeetingMetadata,
  isVideoFile,
  sanitizeFilename,
  todayTaipeiStr,
} from './lib/metadata';
import { buildGemSystemInstructions, buildMeetingPrompt } from './lib/prompt';

function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el as T;
}

const dropZone = byId<HTMLDivElement>('drop-zone');
const mediaInput = byId<HTMLInputElement>('media-input');
const audioStatusBox = byId<HTMLDivElement>('audio-status-box');
const audioStatusText = byId<HTMLSpanElement>('audio-status-text');
const audioProgress = byId<HTMLProgressElement>('audio-progress');
const reDownloadAudioBtn = byId<HTMLButtonElement>('re-download-audio-btn');

const topicInput = byId<HTMLInputElement>('topic-input');
const dateInput = byId<HTMLInputElement>('date-input');
const glossaryInput = byId<HTMLTextAreaElement>('glossary-input');
const gemUrlInput = byId<HTMLInputElement>('gem-url-input');
const gemInstructionsSource = byId<HTMLPreElement>('gem-instructions-source');
const settingsSavedMsg = byId<HTMLSpanElement>('settings-saved-msg');
const promptOutput = byId<HTMLTextAreaElement>('prompt-output');
const openGeminiLink = byId<HTMLAnchorElement>('open-gemini-link');

const pasteReplyBtn = byId<HTMLButtonElement>('paste-reply-btn');
const clearReplyBtn = byId<HTMLButtonElement>('clear-reply-btn');
const pasteStatus = byId<HTMLSpanElement>('paste-status');
const replyInput = byId<HTMLTextAreaElement>('reply-input');
const downloadDocxBtn = byId<HTMLButtonElement>('download-docx-btn');
const docxStatus = byId<HTMLSpanElement>('docx-status');
const previewArea = byId<HTMLDivElement>('preview-area');

let extractedAudioUrl: string | null = null;
let extractedAudioFilename = 'meeting_audio.m4a';

// Initialize defaults & persisted settings
dateInput.value = todayTaipeiStr();
glossaryInput.value = loadGlossary();
gemUrlInput.value = loadGemUrl();

function refreshPromptAndGem() {
  const glossaryTerms = parseGlossaryTerms(glossaryInput.value);
  const gemUrl = saveGemUrl(gemUrlInput.value);
  const compactForGem = Boolean(gemUrl);

  openGeminiLink.href = gemUrl || 'https://gemini.google.com/app';
  openGeminiLink.textContent = gemUrl ? '🚀 開啟專屬 Gemini Gem' : '🚀 開啟 Gemini 網頁版';

  gemInstructionsSource.textContent = buildGemSystemInstructions(glossaryTerms);
  promptOutput.value = buildMeetingPrompt({
    topic: topicInput.value,
    date: dateInput.value,
    glossaryTerms,
    compactForGem,
  });
}

function refreshPreview() {
  const parsed = parseMeetingMarkdown(
    replyInput.value,
    topicInput.value,
    dateInput.value,
  );
  previewArea.innerHTML = renderPreviewHtml(parsed);
  downloadDocxBtn.disabled = replyInput.value.trim().length === 0;
}

function setAudioStatus(kind: 'ok' | 'warn' | 'err', text: string, showProgress = false, pct = 0) {
  audioStatusBox.hidden = false;
  audioStatusBox.classList.remove('is-warn', 'is-err');
  if (kind === 'warn') audioStatusBox.classList.add('is-warn');
  if (kind === 'err') audioStatusBox.classList.add('is-err');
  audioStatusText.textContent = text;
  audioProgress.hidden = !showProgress;
  audioProgress.value = pct;
}

function triggerDownload(url: string, filename: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
}

async function handleSelectedFile(file: File) {
  const inferred = inferMeetingMetadata(file.name, dateInput.value || todayTaipeiStr());
  dateInput.value = inferred.date;
  if (!topicInput.value.trim() && inferred.topic) {
    topicInput.value = inferred.topic;
  }
  refreshPromptAndGem();
  refreshPreview();

  if (extractedAudioUrl) {
    URL.revokeObjectURL(extractedAudioUrl);
    extractedAudioUrl = null;
  }
  reDownloadAudioBtn.hidden = true;

  if (!isVideoFile(file.name)) {
    setAudioStatus(
      'ok',
      `✅ 已選擇音訊檔「${file.name}」（${formatFileSize(file.size)}），不需轉檔，可直接複製提示詞並上傳至 Gemini！`,
    );
    return;
  }

  try {
    setAudioStatus('warn', `⏳ 正在準備處理影片「${file.name}」（${formatFileSize(file.size)}）...`, true, 5);
    const result = await extractAudioFromVideo(file, (pct, msg) => {
      setAudioStatus('warn', `⏳ ${msg}`, true, pct);
    });

    extractedAudioUrl = URL.createObjectURL(result.blob);
    extractedAudioFilename = result.filename;
    reDownloadAudioBtn.hidden = false;

    const methodLabel = result.method === 'copy' ? '無損抽出音軌' : '轉為輕量 MP3';
    setAudioStatus(
      'ok',
      `✅ 已${methodLabel}！「${result.filename}」（從 ${formatFileSize(file.size)} 瘦身為 ${formatFileSize(result.blob.size)}），已自動下載，請上傳此音檔到 Gemini。`,
      false,
    );
    triggerDownload(extractedAudioUrl, extractedAudioFilename);
  } catch (err) {
    setAudioStatus(
      'err',
      `❌ 音軌轉換失敗：${err instanceof Error ? err.message : String(err)}（若檔案小於 1 小時，也可以直接把原影片丟進 Gemini 網頁版）`,
      false,
    );
  }
}

// Drag & Drop + File Input
mediaInput.addEventListener('change', () => {
  const file = mediaInput.files?.[0];
  if (file) void handleSelectedFile(file);
});

dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.classList.add('is-dragover');
});

dropZone.addEventListener('dragleave', () => {
  dropZone.classList.remove('is-dragover');
});

dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.classList.remove('is-dragover');
  const file = e.dataTransfer?.files?.[0];
  if (file) void handleSelectedFile(file);
});

reDownloadAudioBtn.addEventListener('click', () => {
  if (extractedAudioUrl) {
    triggerDownload(extractedAudioUrl, extractedAudioFilename);
  }
});

// Live form & settings sync
topicInput.addEventListener('input', () => {
  refreshPromptAndGem();
  refreshPreview();
});

dateInput.addEventListener('input', () => {
  refreshPromptAndGem();
  refreshPreview();
});

glossaryInput.addEventListener('input', () => {
  saveGlossary(glossaryInput.value);
  refreshPromptAndGem();
  settingsSavedMsg.textContent = '✅ 已自動儲存常用詞庫';
});

gemUrlInput.addEventListener('input', () => {
  refreshPromptAndGem();
  const raw = gemUrlInput.value.trim();
  if (!raw) {
    settingsSavedMsg.textContent = '已清除專屬 Gem 網址，將開啟標準 Gemini 網頁版';
  } else if (saveGemUrl(raw)) {
    settingsSavedMsg.textContent = '✅ 已儲存專屬 Gem 網址';
  } else {
    settingsSavedMsg.textContent = '⚠️ 請填入完整的 https://gemini.google.com/... 網址';
  }
});

// Copy buttons (Modern Web Guidance: Invoker Commands + fallback + live status)
const copyTimers = new WeakMap<HTMLElement, number>();
let lastCopyAnnouncement = '';

function reportCopy(button: HTMLButtonElement, ok: boolean) {
  const tip = button.nextElementSibling;
  if (!tip) return;
  window.clearTimeout(copyTimers.get(button));
  button.removeAttribute('data-copied');
  button.removeAttribute('data-failed');
  let msg = ok ? '已複製！' : '複製失敗，請手動選取複製';
  if (msg === lastCopyAnnouncement) msg += '\u00A0';
  lastCopyAnnouncement = msg;

  tip.textContent = '';
  void button.offsetWidth;
  button.setAttribute(ok ? 'data-copied' : 'data-failed', '');
  requestAnimationFrame(() => {
    tip.textContent = msg;
  });

  const timerId = window.setTimeout(() => {
    button.removeAttribute('data-copied');
    button.removeAttribute('data-failed');
    tip.textContent = '';
  }, 2200);
  copyTimers.set(button, timerId);
}

function legacyCopy(text: string): boolean {
  const prev = document.activeElement as HTMLElement | null;
  const field = Object.assign(document.createElement('textarea'), { value: text });
  field.setAttribute('readonly', '');
  field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
  document.body.append(field);
  field.select();
  try {
    return document.execCommand('copy');
  } finally {
    field.remove();
    prev?.focus({ preventScroll: true });
  }
}

async function copyTarget(button: HTMLButtonElement, target: HTMLElement) {
  const text =
    target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement
      ? target.value
      : (target.textContent ?? '').trim();
  if (!text) return;

  try {
    await navigator.clipboard.writeText(text);
    reportCopy(button, true);
  } catch {
    reportCopy(button, legacyCopy(text));
  }
}

document.addEventListener(
  'command',
  (event) => {
    const cmdEvent = event as Event & { command?: string; source?: HTMLElement };
    if (
      cmdEvent.command === '--copy' &&
      cmdEvent.source instanceof HTMLButtonElement &&
      cmdEvent.target instanceof HTMLElement
    ) {
      void copyTarget(cmdEvent.source, cmdEvent.target);
    }
  },
  true,
);

if (!('CommandEvent' in window)) {
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented) return;
    const btn = (event.target as HTMLElement | null)?.closest('button[command="--copy"]');
    if (!(btn instanceof HTMLButtonElement)) return;
    const targetId = btn.getAttribute('commandfor');
    const target = targetId ? document.getElementById(targetId) : null;
    if (target) void copyTarget(btn, target);
  });
}

// Step 3: Paste, preview, and download .docx
pasteReplyBtn.addEventListener('click', async () => {
  try {
    const text = await navigator.clipboard.readText();
    if (text.trim()) {
      replyInput.value = text;
      refreshPreview();
      pasteStatus.textContent = '✅ 已貼上並更新下方預覽';
    } else {
      pasteStatus.textContent = '剪貼簿目前是空的，請先到 Gemini 複製回覆。';
    }
  } catch {
    replyInput.focus();
    pasteStatus.textContent = '請直接在下方輸入框按 Ctrl + V（Mac 按 ⌘ + V）貼上即可。';
  }
});

clearReplyBtn.addEventListener('click', () => {
  replyInput.value = '';
  pasteStatus.textContent = '';
  docxStatus.textContent = '';
  refreshPreview();
});

replyInput.addEventListener('input', () => {
  refreshPreview();
});

downloadDocxBtn.addEventListener('click', async () => {
  const parsed = parseMeetingMarkdown(
    replyInput.value,
    topicInput.value,
    dateInput.value,
  );
  downloadDocxBtn.disabled = true;
  docxStatus.textContent = '⏳ 正在產生 Word 會議記錄...';

  try {
    const blob = await buildDocxBlob(parsed);
    const filename = `${sanitizeFilename(parsed.date || todayTaipeiStr())}_${sanitizeFilename(parsed.topic)}_會議記錄.docx`;
    const url = URL.createObjectURL(blob);
    triggerDownload(url, filename);
    window.setTimeout(() => URL.revokeObjectURL(url), 10000);
    docxStatus.textContent = `✅ 已下載「${filename}」`;
  } catch (err) {
    docxStatus.textContent = `❌ 產生 Word 失敗：${err instanceof Error ? err.message : String(err)}`;
  } finally {
    downloadDocxBtn.disabled = replyInput.value.trim().length === 0;
  }
});

// Initial render
refreshPromptAndGem();
refreshPreview();
