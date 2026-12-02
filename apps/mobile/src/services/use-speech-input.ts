import { useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useCallback, useEffect, useRef, useState } from 'react';
import { isSttAvailable, mapSttError, type StartSttResult, startStt, stopStt } from './stt';

export const isSpeechInputAvailable = isSttAvailable;

export type SpeechLang = 'en-US' | 'vi-VN';

export type SpeechInput = {
  listening: boolean;
  /** Chữ đang nghe được (tạm thời hoặc đã tích lũy). */
  transcript: string;
  /** Kết quả cuối của lượt nói gần nhất; null khi chưa có. */
  final: string | null;
  error: string | null;
  /** True nếu lỗi do chưa có quyền micro hoặc máy không hỗ trợ dịch vụ STT. */
  denied: boolean;
  start: (lang?: SpeechLang, opts?: { manualStop?: boolean }) => Promise<StartSttResult>;
  stop: () => void;
  reset: () => void;
};

/** Ghép phần đã chốt và đoạn đang nhận diện thành chuỗi hiển thị liên tục. */
export function joinTranscript(committed: string, current: string): string {
  return [committed.trim(), current.trim()].filter(Boolean).join(' ');
}

/**
 * Nhận diện giọng nói trên thiết bị.
 * Khi `manualStop = true`: chạm mic để bật → giữ mic xuyên suốt kể cả lúc người dùng
 * ngừng nghĩ (tự nối lại nếu Android dừng giữa chừng) → chỉ chốt `final` khi chạm dừng.
 */
export function useSpeechInput(): SpeechInput {
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [final, setFinal] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [denied, setDenied] = useState(false);

  const manualRef = useRef(false);
  const wantListeningRef = useRef(false);
  const langRef = useRef<SpeechLang>('en-US');
  const committedRef = useRef('');
  const heardRef = useRef('');
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearRestart = useCallback(() => {
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearRestart, [clearRestart]);

  const finalize = useCallback(() => {
    clearRestart();
    wantListeningRef.current = false;
    setListening(false);
    const full = joinTranscript(committedRef.current, heardRef.current);
    committedRef.current = '';
    heardRef.current = '';
    setFinal(full || null);
  }, [clearRestart]);

  useSpeechRecognitionEvent('start', () => setListening(true));

  useSpeechRecognitionEvent('end', () => {
    if (manualRef.current && wantListeningRef.current) {
      // Android hết timeout im lặng khi người dùng đang nghĩ → giữ chữ đã nghe và mở lại mic.
      committedRef.current = joinTranscript(committedRef.current, heardRef.current);
      heardRef.current = '';
      setTranscript(committedRef.current);
      clearRestart();
      restartTimerRef.current = setTimeout(() => {
        if (!wantListeningRef.current) return;
        void startStt(langRef.current, { manualStop: true }).then((res) => {
          if (!res.ok) {
            setError(res.message);
            setDenied(res.denied);
            finalize();
          }
        });
      }, 150);
      return;
    }
    setListening(false);
    const full = joinTranscript(committedRef.current, heardRef.current);
    setFinal((f) => f ?? (full || null));
  });

  useSpeechRecognitionEvent('result', (ev) => {
    const t = ev.results[0]?.transcript ?? '';
    if (manualRef.current) {
      if (ev.isFinal) {
        committedRef.current = joinTranscript(committedRef.current, t);
        heardRef.current = '';
        setTranscript(committedRef.current);
      } else {
        heardRef.current = t;
        setTranscript(joinTranscript(committedRef.current, t));
      }
      return;
    }
    heardRef.current = t;
    setTranscript(t);
    if (ev.isFinal) setFinal(t);
  });

  useSpeechRecognitionEvent('error', (ev) => {
    if (ev.error === 'aborted') return;
    if (
      manualRef.current &&
      wantListeningRef.current &&
      (ev.error === 'no-speech' || ev.error === 'speech-timeout')
    ) {
      // Giữ mic khi người dùng im lặng để suy nghĩ; `end` sẽ tự khởi động lại.
      return;
    }
    const mapped = mapSttError(ev.error);
    clearRestart();
    wantListeningRef.current = false;
    setError(mapped.message);
    setDenied(mapped.fallbackToTyping);
    setListening(false);
  });

  const start = useCallback(
    async (
      lang: SpeechLang = 'en-US',
      opts: { manualStop?: boolean } = {},
    ): Promise<StartSttResult> => {
      clearRestart();
      manualRef.current = Boolean(opts.manualStop);
      wantListeningRef.current = true;
      langRef.current = lang;
      committedRef.current = '';
      heardRef.current = '';
      setError(null);
      setDenied(false);
      setTranscript('');
      setFinal(null);
      const res = await startStt(lang, { manualStop: manualRef.current });
      if (!res.ok) {
        wantListeningRef.current = false;
        setError(res.message);
        setDenied(res.denied);
      }
      return res;
    },
    [clearRestart],
  );

  const stop = useCallback(() => {
    clearRestart();
    wantListeningRef.current = false;
    if (manualRef.current) {
      const full = joinTranscript(committedRef.current, heardRef.current);
      if (!listening && full) {
        finalize();
        return;
      }
    }
    stopStt();
  }, [clearRestart, finalize, listening]);

  const reset = useCallback(() => {
    clearRestart();
    wantListeningRef.current = false;
    committedRef.current = '';
    heardRef.current = '';
    setTranscript('');
    setFinal(null);
    setError(null);
    setDenied(false);
  }, [clearRestart]);

  return { listening, transcript, final, error, denied, start, stop, reset };
}
