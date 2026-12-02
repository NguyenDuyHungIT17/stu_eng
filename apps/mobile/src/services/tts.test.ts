import * as Speech from 'expo-speech';
import { describeVoice, detectSpeechLang, pickVoiceForPreset, speak, VOICE_PRESETS } from './tts';

jest.mock('expo-speech', () => ({
  speak: jest.fn(),
  stop: jest.fn(),
  getAvailableVoicesAsync: jest.fn(async () => []),
}));

describe('services/tts', () => {
  beforeEach(() => jest.clearAllMocks());

  it('nhận diện câu tiếng Việt vs tiếng Anh', () => {
    expect(detectSpeechLang('Nice to meet you!')).toBe('en-US');
    expect(detectSpeechLang('Để nói ý đó, bạn dùng câu này nhé.')).toBe('vi-VN');
  });

  it('đọc câu tiếng Việt dùng vi-VN và không ép voice tiếng Anh', () => {
    speak('Thử nói câu này nhé!', { voice: 'en-us-x-sfg', rate: 0.9, pitch: 0.8 });
    expect(Speech.speak).toHaveBeenCalledWith(
      'Thử nói câu này nhé!',
      expect.objectContaining({ language: 'vi-VN', voice: undefined, pitch: 0.8 }),
    );

    speak('Good morning!', { voice: 'en-us-x-sfg', rate: 0.9 });
    expect(Speech.speak).toHaveBeenCalledWith(
      'Good morning!',
      expect.objectContaining({ language: 'en-US', voice: 'en-us-x-sfg', pitch: 1.0 }),
    );
  });

  it('phân biệt giọng Google và engine khác, chọn giọng cho preset', () => {
    const g = describeVoice({
      identifier: 'en-us-x-sfg-local',
      name: 'en-us-x-sfg-local',
      language: 'en-US',
    });
    expect(g.isGoogle).toBe(true);
    expect(g.isLocal).toBe(true);
    expect(g.label).toContain('Mỹ');

    const other = describeVoice({
      identifier: 'com.samsung.SMT.en-US-female',
      name: 'Samantha',
      language: 'en-US',
    });
    expect(other.isGoogle).toBe(false);

    const voices = [
      { id: 'en-us-x-sfg-local', name: 'g', language: 'en-US', quality: 'Default', ...g },
      {
        id: 'com.samsung.SMT.en-US-female',
        name: 's',
        language: 'en-US',
        quality: 'Enhanced',
        ...other,
      },
    ];
    const usFemale = VOICE_PRESETS[0];
    if (!usFemale) throw new Error('missing preset');
    const picked = pickVoiceForPreset(voices, usFemale);
    expect(picked?.id).toBe('com.samsung.SMT.en-US-female');
  });
});
