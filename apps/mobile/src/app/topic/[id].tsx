import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { QuickNoteBubble } from '@/components/quick-note-bubble';
import { cardShadow, useColors } from '@/components/theme';
import { Avatar, Badge } from '@/components/ui';
import { useDb } from '@/db/client';
import { LEARNER, speakerColor } from '@/features/dialogue/bubbles';
import { type DialogueSummary, listSections } from '@/features/dialogue/repository';
import { topicIcon } from '@/features/dialogue/topic-icons';
import { useFocusQuery } from '@/lib/use-focus-query';

/** Một chủ đề: danh sách tình huống gọn gàng, không thừa khoảng trống. */
export default function TopicScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDb();
  const c = useColors();
  const topic = useFocusQuery(() => listSections(db).find((s) => s.id === id) ?? null, id);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen options={{ title: topic ? `${topicIcon(topic.id)} ${topic.title}` : '' }} />
      <ScrollView contentContainerStyle={styles.root}>
        {topic ? (
          <>
            <View style={styles.head}>
              <Badge text={topic.level} color={c.primary} />
              <Text style={{ color: c.muted, fontSize: 13 }}>
                {topic.dialogues.length} tình huống
              </Text>
            </View>
            {topic.dialogues.map((d, i) => (
              <Situation key={d.id} d={d} n={i + 1} />
            ))}
          </>
        ) : null}
      </ScrollView>
      <QuickNoteBubble bottom={24} />
    </View>
  );
}

function Situation({ d, n }: { d: DialogueSummary; n: number }) {
  const c = useColors();
  const status = d.done ? '✓ Xong' : d.learned > 0 ? `${d.learned}/${d.keyLines}` : '';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${d.title}${d.done ? ', đã luyện' : ''}`}
      onPress={() => router.push({ pathname: '/dialogue/[id]', params: { id: d.id } })}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: c.surface, opacity: pressed ? 0.85 : 1 },
        cardShadow(c),
      ]}
    >
      <View style={styles.cardTop}>
        <Text style={[styles.num, { color: c.primary, backgroundColor: c.primarySoft }]}>{n}</Text>
        <Text style={[styles.title, { color: c.text }]} numberOfLines={1}>
          {d.title}
        </Text>
        {status ? (
          <Text style={{ color: d.done ? c.ok : c.primary, fontSize: 12, fontWeight: '700' }}>
            {status}
          </Text>
        ) : null}
      </View>
      <Text style={{ color: c.muted, fontSize: 14, lineHeight: 20 }} numberOfLines={2}>
        {d.situationVi}
      </Text>
      <View style={styles.people}>
        <Avatar name={d.speakers.a.name} color={speakerColor(c, 'a')} size={20} />
        <Text style={{ color: c.muted, fontSize: 12 }}>{d.speakers.a.name}</Text>
        <Avatar name={d.speakers.b.name} color={speakerColor(c, LEARNER)} size={20} />
        <Text style={{ color: c.muted, fontSize: 12 }}>{d.speakers.b.name} (bạn)</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { padding: 14, gap: 10, paddingBottom: 88 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  card: { borderRadius: 18, padding: 13, gap: 6 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  num: {
    width: 24,
    height: 24,
    borderRadius: 12,
    textAlign: 'center',
    textAlignVertical: 'center',
    fontWeight: '700',
    fontSize: 13,
    overflow: 'hidden',
  },
  title: { fontSize: 16, fontWeight: '700', flex: 1 },
  people: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
});
