import { NativeModules, Platform } from 'react-native';
import { seedContent } from '@/db/seed';
import { SettingKey, setLockScreenPrefs, setSetting } from '@/db/settings';
import { createTestDb } from '@/db/test-db';
import { listNotes } from '@/features/notes/repository';
import { createCustomPhrase } from '@/features/vocab/repository';
import { buildLockScreenDeck, importPendingLockScreenNotes } from './lockscreen-vocab';

function setupDb() {
  const db = createTestDb();
  seedContent(
    db,
    {
      contentVersion: 1,
      topics: [
        { id: 't1', title: 'Giao tiếp', level: 'A1', sortOrder: 1 },
        { id: 't2', title: 'Công việc', level: 'B1', sortOrder: 2 },
      ],
      phrases: [
        { id: 'p1', topicId: 't1', text: 'Good morning', meaningVi: 'Chào buổi sáng', level: 'A1' },
        { id: 'p2', topicId: 't2', text: 'Send an email', meaningVi: 'Gửi email', level: 'B1' },
        { id: 'p3', topicId: 't2', text: 'Good morning', meaningVi: 'Chào buổi sáng', level: 'B1' },
      ],
    },
    0,
  );
  return db;
}

describe('lockscreen-vocab', () => {
  it('buildLockScreenDeck: ưu tiên từ tự thêm, lọc theo nguồn và bỏ trùng', () => {
    const db = setupDb();
    setSetting(db, SettingKey.level, 'B1');
    const custom = createCustomPhrase(
      db,
      { text: 'resilient', ipa: 'rɪˈzɪl.jənt', meaningVi: 'kiên cường', level: 'B2' },
      500,
    );

    const mixed = buildLockScreenDeck(db, 'mixed');
    expect(mixed[0]).toMatchObject({
      id: custom.id,
      text: 'resilient',
      topicTitle: 'Từ của tôi',
    });
    // Trình độ B1 xếp trước A1 và lọc trùng "Good morning"
    expect(mixed.map((d) => d.text)).toEqual(['resilient', 'Send an email', 'Good morning']);

    setLockScreenPrefs(db, { enabled: true, source: 'custom', hideMeaning: false });
    const customOnly = buildLockScreenDeck(db);
    expect(customOnly.map((d) => d.text)).toEqual(['resilient']);
  });

  it('importPendingLockScreenNotes: nhập từ đã bấm lưu trên màn hình khóa vào Sổ tay', async () => {
    const prevOs = Platform.OS;
    (Platform as { OS: string }).OS = 'android';
    const db = createTestDb();
    (NativeModules as Record<string, unknown>).LockScreenVocab = {
      consumePendingNotes: async () =>
        JSON.stringify([
          {
            id: 'cp_1',
            text: 'consistency',
            ipa: 'kənˈsɪs.tən.si',
            meaningVi: 'sự kiên trì',
            example: 'Consistency brings results.',
          },
        ]),
    };

    try {
      const count = await importPendingLockScreenNotes(db, 1000);
      expect(count).toBe(1);
      const saved = listNotes(db);
      expect(saved).toHaveLength(1);
      expect(saved[0]?.body).toContain('consistency [kənˈsɪs.tən.si] — sự kiên trì');
      expect(saved[0]?.tags).toEqual(['từ-vựng', 'màn-hình-khóa']);
    } finally {
      delete (NativeModules as Record<string, unknown>).LockScreenVocab;
      (Platform as { OS: string }).OS = prevOs;
    }
  });
});
