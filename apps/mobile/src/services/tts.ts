import * as Speech from 'expo-speech';

/**
 * Đọc tiếng Anh bằng giọng TTS của máy (offline nếu máy có giọng tải sẵn). FR-V-02.
 * Giọng và tốc độ do người dùng chọn được truyền vào; mặc định en-US, tốc độ 0.9.
 */

export type TtsOptions = {
  voice?: string | null;
  rate?: number;
  pitch?: number;
  lang?: 'en-US' | 'vi-VN';
};
export type EnglishVoice = { id: string; name: string; language: string; quality: string };

export const DEFAULT_RATE = 0.9;
export const RATES = [0.6, 0.75, 0.9, 1.0] as const;

const HAS_VI = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

/** Phát hiện câu tiếng Việt để chọn ngôn ngữ đọc phù hợp khi gia sư giải thích song ngữ. */
export function detectSpeechLang(text: string): 'vi-VN' | 'en-US' {
  return HAS_VI.test(text) ? 'vi-VN' : 'en-US';
}

/** Đọc `text`; tự nhận diện tiếng Việt/Anh nếu không chỉ định `lang`. */
export function speak(text: string, opts: TtsOptions = {}, onDone?: () => void): void {
  const lang = opts.lang ?? detectSpeechLang(text);
  Speech.stop();
  Speech.speak(text, {
    language: lang,
    voice: lang === 'en-US' ? (opts.voice ?? undefined) : undefined,
    rate: opts.rate ?? DEFAULT_RATE,
    pitch: opts.pitch,
    onDone,
    onStopped: onDone,
    onError: () => onDone?.(),
  });
}

export function stop(): void {
  void Speech.stop();
}

async function loadEnglishVoices(): Promise<EnglishVoice[]> {
  const voices = await Speech.getAvailableVoicesAsync();
  return voices
    .filter((v) => v.language.toLowerCase().startsWith('en'))
    .map((v) => ({ id: v.identifier, name: v.name, language: v.language, quality: v.quality }))
    .sort((a, b) =>
      a.quality === b.quality ? a.id.localeCompare(b.id) : a.quality === 'Enhanced' ? -1 : 1,
    );
}

/** Kết quả đã tải (chỉ giữ khi thành công và có giọng, để máy cài giọng sau vẫn nhận ra). */
let cached: Promise<EnglishVoice[]> | null = null;

/**
 * Các giọng tiếng Anh có trên máy, giọng chất lượng cao lên trước. Lỗi thì trả mảng rỗng.
 * Engine TTS khởi động có thể mất vài giây, nên app gọi hàm này sớm lúc mở (warm-up).
 */
export function listEnglishVoices(): Promise<EnglishVoice[]> {
  if (cached) return cached;
  const p = loadEnglishVoices().then(
    (v) => {
      if (v.length === 0) cached = null;
      return v;
    },
    () => {
      cached = null;
      return [];
    },
  );
  cached = p;
  return p;
}

/** Máy có giọng tiếng Anh không; quá `timeoutMs` thì coi như không (không chặn giao diện). */
export async function hasEnglishVoice(timeoutMs: number): Promise<boolean> {
  const timeout = new Promise<boolean>((resolve) => setTimeout(() => resolve(false), timeoutMs));
  return Promise.race([listEnglishVoices().then((v) => v.length > 0), timeout]);
}
