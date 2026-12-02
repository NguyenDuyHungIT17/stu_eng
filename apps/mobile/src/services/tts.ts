import * as Speech from 'expo-speech';

/**
 * Đọc tiếng Anh/Việt bằng TTS trên máy + các preset giọng Nam/Nữ/Anh/Úc theo cao độ & giọng.
 */

export type TtsOptions = {
  voice?: string | null;
  rate?: number;
  pitch?: number;
  lang?: 'en-US' | 'vi-VN';
};
export type EnglishVoice = {
  id: string;
  name: string;
  language: string;
  quality: string;
  label: string;
  isGoogle: boolean;
  isLocal: boolean;
};

export const DEFAULT_RATE = 0.9;
export const DEFAULT_PITCH = 1.0;
export const RATES = [0.6, 0.75, 0.9, 1.0] as const;
export const PITCH_CHOICES = [
  { label: 'Nam trầm', value: 0.78 },
  { label: 'Tự nhiên', value: 1.0 },
  { label: 'Nữ thanh', value: 1.16 },
] as const;

export type VoicePreset = {
  id: string;
  label: string;
  langPrefix: string;
  pitch: number;
  rate: number;
};

/** Các kiểu giọng nhanh (kết hợp giọng vùng miền trên máy + cao độ Nam/Nữ). */
export const VOICE_PRESETS: VoicePreset[] = [
  { id: 'female-us', label: '👩 Cô giáo Mỹ', langPrefix: 'en-us', pitch: 1.12, rate: 0.9 },
  { id: 'male-us', label: '👨 Thầy giáo Mỹ', langPrefix: 'en-us', pitch: 0.78, rate: 0.9 },
  { id: 'uk', label: '🎩 Giọng Anh (UK)', langPrefix: 'en-gb', pitch: 0.96, rate: 0.9 },
  { id: 'au', label: '🐨 Giọng Úc (AU)', langPrefix: 'en-au', pitch: 1.04, rate: 0.92 },
  { id: 'energetic', label: '🌟 Trẻ năng động', langPrefix: 'en', pitch: 1.2, rate: 0.96 },
];

const HAS_VI = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

const REGION_NAME: Record<string, string> = {
  'en-us': 'Mỹ',
  'en-gb': 'Anh',
  'en-au': 'Úc',
  'en-in': 'Ấn Độ',
  'en-ca': 'Canada',
  'en-sg': 'Singapore',
};

/** Đặt nhãn dễ đọc cho giọng TTS từ metadata của Android (tách biệt Google / Engine khác). */
export function describeVoice(v: { identifier: string; name: string; language: string }): {
  label: string;
  isGoogle: boolean;
  isLocal: boolean;
} {
  const id = v.identifier.toLowerCase();
  const langKey = v.language.toLowerCase();
  const region = REGION_NAME[langKey] ?? v.language;
  const isLocal = id.includes('-local') || !id.includes('-network');
  const isGoogle = /^en-[a-z]{2}-x-/.test(id) || id.includes('google');
  const engineTag = isGoogle ? 'Google' : 'Hệ thống/Khác';
  const shortCode = isGoogle
    ? (id
        .split('-x-')[1]
        ?.replace(/-(local|network)$/, '')
        .toUpperCase() ?? v.name)
    : v.name;
  return {
    label: `${region} · ${shortCode} (${engineTag}${isLocal ? ', offline' : ''})`,
    isGoogle,
    isLocal,
  };
}

/** Chọn giọng tốt nhất phù hợp preset (ưu tiên giọng không phải Google hoặc chất lượng cao). */
export function pickVoiceForPreset(
  voices: EnglishVoice[],
  preset: VoicePreset,
  preferNonGoogle = true,
): EnglishVoice | undefined {
  const prefix = preset.langPrefix.toLowerCase();
  const matches = voices.filter((v) => v.language.toLowerCase().startsWith(prefix));
  const pool = matches.length > 0 ? matches : voices;
  if (pool.length === 0) return undefined;
  if (preferNonGoogle) {
    const nonGoogle = pool.find((v) => !v.isGoogle);
    if (nonGoogle) return nonGoogle;
  }
  return pool[0];
}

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
    pitch: opts.pitch ?? DEFAULT_PITCH,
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
    .map((v) => {
      const meta = describeVoice(v);
      return {
        id: v.identifier,
        name: v.name,
        language: v.language,
        quality: v.quality,
        ...meta,
      };
    })
    .sort((a, b) => {
      // Đưa giọng ngoài Google & giọng offline chất lượng cao lên trước.
      if (a.isGoogle !== b.isGoogle) return a.isGoogle ? 1 : -1;
      if (a.isLocal !== b.isLocal) return a.isLocal ? -1 : 1;
      if (a.quality !== b.quality) return a.quality === 'Enhanced' ? -1 : 1;
      return a.id.localeCompare(b.id);
    });
}

let cached: Promise<EnglishVoice[]> | null = null;

/** Các giọng tiếng Anh có trên máy. Lỗi thì trả mảng rỗng. */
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

/** Buộc tải lại danh sách giọng (dùng sau khi người dùng cài thêm giọng trên máy). */
export function refreshEnglishVoices(): Promise<EnglishVoice[]> {
  cached = null;
  return listEnglishVoices();
}

/** Máy có giọng tiếng Anh không; quá `timeoutMs` thì coi như không (không chặn giao diện). */
export async function hasEnglishVoice(timeoutMs: number): Promise<boolean> {
  const timeout = new Promise<boolean>((resolve) => setTimeout(() => resolve(false), timeoutMs));
  return Promise.race([listEnglishVoices().then((v) => v.length > 0), timeout]);
}
