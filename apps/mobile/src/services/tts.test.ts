import * as Speech from 'expo-speech';
import { detectSpeechLang, speak } from './tts';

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
    speak('Thử nói câu này nhé!', { voice: 'en-us-x-sfg', rate: 0.9 });
    expect(Speech.speak).toHaveBeenCalledWith(
      'Thử nói câu này nhé!',
      expect.objectContaining({ language: 'vi-VN', voice: undefined }),
    );

    speak('Good morning!', { voice: 'en-us-x-sfg', rate: 0.9 });
    expect(Speech.speak).toHaveBeenCalledWith(
      'Good morning!',
      expect.objectContaining({ language: 'en-US', voice: 'en-us-x-sfg' }),
    );
  });
});
