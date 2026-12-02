import type { Level } from '@app/shared';
import { and, asc, desc, eq, isNull, sql } from 'drizzle-orm';
import { phrases, reviewCards, topics } from '@/db/schema';
import type { Db } from '@/db/types';
import { createId } from '@/lib/id';
import { normalizeSearch } from '@/lib/search-text';

export const CUSTOM_TOPIC_ID = '__custom__';

export type Topic = typeof topics.$inferSelect;
export type Phrase = typeof phrases.$inferSelect;
export type TopicWithStats = Topic & { phraseCount: number; learnedCount: number };
export type VocabEntry = Phrase & { topicTitle: string };

export type CreateCustomPhraseInput = {
  text: string;
  meaningVi: string;
  ipa?: string;
  example?: string;
  level?: Level;
};

/** Danh sách chủ đề đang hiển thị, kèm số cụm và số cụm đã học (FR-V-01). */
export function listTopics(db: Db): TopicWithStats[] {
  return db
    .select({
      id: topics.id,
      title: topics.title,
      level: topics.level,
      sortOrder: topics.sortOrder,
      deletedAt: topics.deletedAt,
      phraseCount: sql<number>`count(${phrases.id})`,
      learnedCount: sql<number>`count(${reviewCards.phraseId})`,
    })
    .from(topics)
    .leftJoin(phrases, and(eq(phrases.topicId, topics.id), isNull(phrases.deletedAt)))
    .leftJoin(reviewCards, eq(reviewCards.phraseId, phrases.id))
    .where(isNull(topics.deletedAt))
    .groupBy(topics.id)
    .orderBy(asc(topics.sortOrder), asc(topics.id))
    .all();
}

/** Các cụm đang hiển thị của một chủ đề, theo thứ tự biên soạn. */
export function listPhrasesByTopic(db: Db, topicId: string): Phrase[] {
  return db
    .select()
    .from(phrases)
    .where(and(eq(phrases.topicId, topicId), isNull(phrases.deletedAt)))
    .orderBy(asc(phrases.sortOrder), asc(phrases.id))
    .all();
}

export function getPhrase(db: Db, id: string): Phrase | undefined {
  return db.select().from(phrases).where(eq(phrases.id, id)).get();
}

/** Thêm từ / cụm từ mới do người dùng tự nhập (không bị ghi đè khi seed nội dung). */
export function createCustomPhrase(db: Db, input: CreateCustomPhraseInput, now: number): Phrase {
  const text = input.text.trim();
  const meaningVi = input.meaningVi.trim();
  if (!text) throw new Error('Từ hoặc cụm từ tiếng Anh không được để trống');
  if (!meaningVi) throw new Error('Nghĩa tiếng Việt không được để trống');

  const row: typeof phrases.$inferInsert = {
    id: `cp_${createId(now)}`,
    topicId: CUSTOM_TOPIC_ID,
    text,
    ipa: input.ipa?.trim() || null,
    meaningVi,
    example: input.example?.trim() || null,
    register: 'neutral',
    level: input.level ?? 'A1',
    sortOrder: -now,
    isCustom: true,
    deletedAt: null,
    dialogueId: null,
    lineNo: null,
    speaker: null,
    blank: null,
    noteVi: null,
  };
  db.insert(phrases).values(row).run();
  return row as Phrase;
}

/** Xóa một từ tự thêm (chỉ áp dụng với `isCustom = true`). */
export function deleteCustomPhrase(db: Db, id: string): void {
  db.delete(phrases)
    .where(and(eq(phrases.id, id), eq(phrases.isCustom, true)))
    .run();
}

/** Danh sách toàn bộ từ vựng hợp lệ (ưu tiên từ tự thêm lên đầu), có lọc theo từ khóa và phạm vi. */
export function listVocabEntries(
  db: Db,
  opts: { onlyCustom?: boolean; level?: Level; query?: string } = {},
): VocabEntry[] {
  const rows = db
    .select({
      phrase: phrases,
      topicTitle: topics.title,
    })
    .from(phrases)
    .leftJoin(topics, eq(phrases.topicId, topics.id))
    .where(
      and(
        isNull(phrases.deletedAt),
        opts.onlyCustom ? eq(phrases.isCustom, true) : undefined,
        opts.level ? eq(phrases.level, opts.level) : undefined,
      ),
    )
    .orderBy(desc(phrases.isCustom), asc(phrases.sortOrder), asc(phrases.id))
    .all();

  const entries: VocabEntry[] = rows.map((r) => ({
    ...r.phrase,
    topicTitle: r.phrase.isCustom ? 'Từ của tôi' : (r.topicTitle ?? 'Từ vựng'),
  }));

  const q = normalizeSearch(opts.query ?? '');
  if (!q) return entries;
  return entries.filter((e) => {
    const hay = normalizeSearch(`${e.text} ${e.meaningVi} ${e.example ?? ''} ${e.topicTitle}`);
    return hay.includes(q);
  });
}
