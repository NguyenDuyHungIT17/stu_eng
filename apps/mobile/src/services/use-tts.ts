import { useEffect, useMemo } from 'react';
import { useDb } from '@/db/client';
import { getTtsPrefs } from '@/db/settings';
import { speak, stop } from './tts';

/** Hàm đọc tiếng Anh/Việt theo giọng, tốc độ và cao độ đã chọn; tự dừng khi rời màn hình. */
export function useTts() {
  const db = useDb();
  const prefs = useMemo(() => getTtsPrefs(db), [db]);
  useEffect(() => () => stop(), []);
  return useMemo(
    () => ({
      speak: (text: string, opts?: { slow?: boolean; pitch?: number }, onDone?: () => void) =>
        speak(
          text,
          {
            voice: prefs.voice,
            rate: opts?.slow ? 0.6 : prefs.rate,
            pitch: opts?.pitch ?? prefs.pitch,
          },
          onDone,
        ),
      stop,
    }),
    [prefs],
  );
}
