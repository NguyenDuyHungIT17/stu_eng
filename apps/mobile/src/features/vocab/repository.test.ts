import { reviewCards } from '@/db/schema';
import { seedContent } from '@/db/seed';
import { createTestDb } from '@/db/test-db';
import {
  CUSTOM_TOPIC_ID,
  createCustomPhrase,
  deleteCustomPhrase,
  listPhrasesByTopic,
  listTopics,
  listVocabEntries,
} from './repository';

function setup() {
  const db = createTestDb();
  seedContent(
    db,
    {
      contentVersion: 1,
      topics: [
        { id: 'b-topic', title: 'B', level: 'A2', sortOrder: 2 },
        { id: 'a-topic', title: 'A', level: 'A1', sortOrder: 1 },
        { id: 'empty', title: 'Rỗng', level: 'A1', sortOrder: 3 },
      ],
      phrases: [
        { id: 'p1', topicId: 'a-topic', text: 'one', meaningVi: 'một', level: 'A1' },
        { id: 'p2', topicId: 'a-topic', text: 'two', meaningVi: 'hai', level: 'A1' },
        { id: 'p3', topicId: 'b-topic', text: 'three', meaningVi: 'ba', level: 'A2' },
      ],
    },
    0,
  );
  return db;
}

describe('vocab repository', () => {
  it('listTopics: theo sortOrder, có số cụm và số đã học', () => {
    const db = setup();
    db.insert(reviewCards)
      .values({ phraseId: 'p1', due: 0, fsrsState: '{}', createdAt: 0, updatedAt: 0 })
      .run();
    const t = listTopics(db);
    expect(t.map((x) => [x.id, x.phraseCount, x.learnedCount])).toEqual([
      ['a-topic', 2, 1],
      ['b-topic', 1, 0],
      ['empty', 0, 0],
    ]);
  });

  it('listPhrasesByTopic: theo thứ tự gói, bỏ cụm đã gỡ', () => {
    const db = setup();
    expect(listPhrasesByTopic(db, 'a-topic').map((p) => p.id)).toEqual(['p1', 'p2']);
    seedContent(
      db,
      {
        contentVersion: 2,
        topics: [{ id: 'a-topic', title: 'A', level: 'A1', sortOrder: 1 }],
        phrases: [{ id: 'p2', topicId: 'a-topic', text: 'two', meaningVi: 'hai', level: 'A1' }],
      },
      1,
    );
    expect(listPhrasesByTopic(db, 'a-topic').map((p) => p.id)).toEqual(['p2']);
    expect(listTopics(db).map((x) => x.id)).toEqual(['a-topic']);
  });

  it('tạo, tìm kiếm và xóa từ vựng tự thêm không ảnh hưởng chủ đề gốc', () => {
    const db = setup();
    const added = createCustomPhrase(
      db,
      {
        text: 'deadline',
        ipa: 'ˈded.laɪn',
        meaningVi: 'hạn chót',
        example: 'The deadline is tomorrow.',
        level: 'B1',
      },
      100,
    );
    expect(added.isCustom).toBe(true);
    expect(added.topicId).toBe(CUSTOM_TOPIC_ID);

    // Không làm xuất hiện chủ đề rác trong listTopics
    expect(listTopics(db).map((t) => t.id)).toEqual(['a-topic', 'b-topic', 'empty']);

    const all = listVocabEntries(db);
    expect(all[0]?.id).toBe(added.id);
    expect(listVocabEntries(db, { onlyCustom: true })).toHaveLength(1);
    expect(listVocabEntries(db, { query: 'han chot' }).map((p) => p.id)).toEqual([added.id]);

    // Không xóa nhầm từ đóng gói
    deleteCustomPhrase(db, 'p1');
    expect(listVocabEntries(db).some((p) => p.id === 'p1')).toBe(true);

    // Xóa đúng từ tự thêm
    deleteCustomPhrase(db, added.id);
    expect(listVocabEntries(db, { onlyCustom: true })).toHaveLength(0);
  });
});
