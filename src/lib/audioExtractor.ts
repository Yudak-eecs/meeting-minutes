import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';
import { getExtensionLower, stripExtension } from './metadata';

export interface ExtractedAudioResult {
  blob: Blob;
  filename: string;
  method: 'copy' | 'mp3';
}

const CORE_CDN_BASES = [
  'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm',
  'https://unpkg.com/@ffmpeg/core@0.12.10/dist/esm',
] as const;

let cachedFFmpeg: FFmpeg | null = null;
let loadingPromise: Promise<FFmpeg> | null = null;

async function getLoadedFFmpeg(
  onProgress?: (pct: number, status: string) => void,
): Promise<FFmpeg> {
  if (cachedFFmpeg) return cachedFFmpeg;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    const ffmpeg = new FFmpeg();
    let lastErr: unknown = null;

    for (const baseURL of CORE_CDN_BASES) {
      try {
        onProgress?.(8, '首次使用正在載入瀏覽器音訊引擎（約 30 MB，之後會快取）...');
        await ffmpeg.load({
          coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
          wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
        });
        cachedFFmpeg = ffmpeg;
        return ffmpeg;
      } catch (err) {
        lastErr = err;
      }
    }

    loadingPromise = null;
    throw new Error(`無法載入音訊處理引擎（請確認網路連線正常）：${String(lastErr)}`);
  })();

  return loadingPromise;
}

export async function extractAudioFromVideo(
  file: File,
  onProgress?: (pct: number, status: string) => void,
): Promise<ExtractedAudioResult> {
  const ffmpeg = await getLoadedFFmpeg(onProgress);
  const ext = getExtensionLower(file.name) || '.mp4';
  const inputName = `input${ext}`;
  const stem = stripExtension(file.name) || '會議音訊';

  const progressHandler = ({ progress }: { progress: number }) => {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
    const pct = Math.round(20 + clamped * 75);
    onProgress?.(pct, `正在抽出輕量音軌（${pct}%）...`);
  };

  ffmpeg.on('progress', progressHandler);

  try {
    onProgress?.(15, '正在讀取影片檔案...');
    await ffmpeg.writeFile(inputName, await fetchFile(file));

    // Attempt 1: Fast lossless audio stream copy into .m4a (takes ~1-3s for MP4/MOV)
    onProgress?.(20, '正在快速分離音軌（不重編碼）...');
    const copyExit = await ffmpeg.exec([
      '-i',
      inputName,
      '-vn',
      '-c:a',
      'copy',
      '-movflags',
      '+faststart',
      'output.m4a',
    ]);

    if (copyExit === 0) {
      try {
        const data = await ffmpeg.readFile('output.m4a');
        if (data instanceof Uint8Array && data.byteLength > 1024) {
          const bytes = new Uint8Array(data.byteLength);
          bytes.set(data);
          onProgress?.(100, '完成！已無損抽出輕量音檔。');
          return {
            blob: new Blob([bytes], { type: 'audio/mp4' }),
            filename: `${stem}_音訊.m4a`,
            method: 'copy',
          };
        }
      } catch {
        // Fall through to MP3 transcode
      }
    }

    // Attempt 2: Universal speech-optimized MP3 transcode (works for WebM/MKV/exotic codecs)
    onProgress?.(30, '此影片格式需要重新編碼為輕量 MP3 音檔，請稍候...');
    const mp3Exit = await ffmpeg.exec([
      '-i',
      inputName,
      '-vn',
      '-ac',
      '1',
      '-ar',
      '16000',
      '-c:a',
      'libmp3lame',
      '-b:a',
      '32k',
      'output.mp3',
    ]);

    if (mp3Exit !== 0) {
      throw new Error('音軌轉換失敗，這支影片可能沒有音訊軌道。');
    }

    const mp3Data = await ffmpeg.readFile('output.mp3');
    if (!(mp3Data instanceof Uint8Array) || mp3Data.byteLength === 0) {
      throw new Error('轉出的音訊檔案為空，請確認原影片含有聲音。');
    }

    const mp3Bytes = new Uint8Array(mp3Data.byteLength);
    mp3Bytes.set(mp3Data);
    onProgress?.(100, '完成！已轉為輕量 MP3 音檔。');
    return {
      blob: new Blob([mp3Bytes], { type: 'audio/mpeg' }),
      filename: `${stem}_音訊.mp3`,
      method: 'mp3',
    };
  } finally {
    ffmpeg.off('progress', progressHandler);
    for (const f of [inputName, 'output.m4a', 'output.mp3']) {
      try {
        await ffmpeg.deleteFile(f);
      } catch {
        // Ignore missing temp file
      }
    }
  }
}
