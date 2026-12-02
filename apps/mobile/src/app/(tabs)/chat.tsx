import { scenarios } from '@app/content';
import { LEVELS, type Level, type QuotaResponse, type ScenarioContent } from '@app/shared';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/button';
import { cardShadow, useColors } from '@/components/theme';
import { Badge, OutlineButton } from '@/components/ui';
import { useDb } from '@/db/client';
import { getLevel } from '@/db/settings';
import {
  countFinishedByScenario,
  deleteCustomScenario,
  getOpenSession,
  listCustomScenarios,
  saveCustomScenario,
} from '@/features/chat/repository';
import { resetTimeLabel, useApi, useOnline } from '@/features/chat/use-api';
import { useFocusQuery } from '@/lib/use-focus-query';
import { ApiError, errorMessage } from '@/services/api-client';
import { isSpeechInputAvailable, useSpeechInput } from '@/services/use-speech-input';

const TOPIC_IDEAS = ['⚽ Đá bóng', '🎮 Chơi game', '☕ Quán quen', '🍜 Ẩm thực', '✈️ Du lịch'];

const SCENARIO_ICONS: Record<string, string> = {
  'meet-colleague': '👋',
  'coffee-shop': '☕',
  'ask-directions': '🗺️',
  'restaurant-order': '🍝',
  'hotel-checkin': '🏨',
  'shopping-return': '🛍️',
  'doctor-visit': '🩺',
  'job-interview': '💼',
  'team-standup': '💻',
  'reschedule-meeting': '📅',
};

/** Nói với AI: kịch bản có sẵn + nút tạo hội thoại theo sở thích (FR-A-02, FR-A-07, FR-A-09). */
export default function ChatListScreen() {
  const db = useDb();
  const c = useColors();
  const api = useApi();
  const online = useOnline();
  const insets = useSafeAreaInsets();
  const [quota, setQuota] = useState<QuotaResponse | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [showCreate, setShowCreate] = useState(false);

  const data = useFocusQuery(() => {
    if (online) api.quota().then(setQuota, () => setQuota(null));
    const custom = listCustomScenarios(db);
    const all = [...custom, ...scenarios];
    return {
      customIds: new Set(custom.map((s) => s.id)),
      all,
      finished: countFinishedByScenario(db),
      open: new Set(all.filter((s) => getOpenSession(db, s.id)).map((s) => s.id)),
    };
  }, `${online}|${refresh}`);

  const left = quota ? Math.max(0, quota.chat.limit - quota.chat.used) : null;
  const list = data?.all ?? scenarios;

  const removeCustom = (s: ScenarioContent) => {
    Alert.alert('Xóa hội thoại này?', s.title, [
      { text: 'Giữ lại', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: () => {
          deleteCustomScenario(db, s.id);
          setRefresh((n) => n + 1);
        },
      },
    ]);
  };

  return (
    <ScrollView
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 12 }]}
    >
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: c.text }]}>Nói với AI ✨</Text>
        {!online ? (
          <View style={[styles.pill, { backgroundColor: c.accentSoft }]}>
            <Text style={{ color: c.accent, fontWeight: '700', fontSize: 12 }}>📶 Cần mạng</Text>
          </View>
        ) : left !== null ? (
          <View style={[styles.pill, { backgroundColor: left > 0 ? c.primarySoft : c.dangerSoft }]}>
            <Text
              style={{ color: left > 0 ? c.primary : c.danger, fontWeight: '700', fontSize: 12 }}
            >
              {left > 0
                ? `${left} lượt hôm nay`
                : `Hết · mở lúc ${resetTimeLabel(quota?.resetsAt)}`}
            </Text>
          </View>
        ) : null}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Tạo hội thoại mới theo chủ đề bạn thích"
        onPress={() => setShowCreate(true)}
        style={({ pressed }) => [
          styles.createCard,
          { backgroundColor: c.primarySoft, borderColor: c.primary, opacity: pressed ? 0.85 : 1 },
        ]}
      >
        <Text style={{ fontSize: 24 }}>＋</Text>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: c.primary, fontWeight: '800', fontSize: 16 }}>
            Tạo hội thoại theo ý bạn
          </Text>
          <Text style={{ color: c.muted, fontSize: 13 }}>
            ⚽ Đá bóng, phim ảnh, công việc… nhờ AI tạo ngay
          </Text>
        </View>
      </Pressable>

      {list.length === 0 ? (
        <View style={[styles.card, { backgroundColor: c.surface }, cardShadow(c)]}>
          <Text style={{ color: c.muted, textAlign: 'center' }}>Chưa có hội thoại nào.</Text>
        </View>
      ) : (
        list.map((s) => {
          const isCustom = data?.customIds.has(s.id) ?? false;
          const done = data?.finished[s.id] ?? 0;
          const open = data?.open.has(s.id);
          return (
            <Pressable
              key={s.id}
              accessibilityRole="button"
              accessibilityLabel={`${s.title}. ${s.goalVi}`}
              onPress={() => router.push({ pathname: '/chat/[id]', params: { id: s.id } })}
              style={({ pressed }) => [
                styles.card,
                { backgroundColor: c.surface, opacity: pressed ? 0.85 : 1 },
                cardShadow(c),
              ]}
            >
              <View style={styles.cardTop}>
                <Text style={{ fontSize: 22 }}>
                  {isCustom ? '🌟' : (SCENARIO_ICONS[s.id] ?? '💬')}
                </Text>
                <Text style={[styles.cardTitle, { color: c.text }]} numberOfLines={1}>
                  {s.title}
                </Text>
                <Badge text={s.level} color={c.primary} />
                {isCustom ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Xóa ${s.title}`}
                    hitSlop={8}
                    onPress={() => removeCustom(s)}
                  >
                    <Text style={{ color: c.muted, fontSize: 16, paddingLeft: 4 }}>✕</Text>
                  </Pressable>
                ) : null}
              </View>
              <Text style={{ color: c.muted, fontSize: 14, lineHeight: 20 }} numberOfLines={2}>
                {s.goalVi}
              </Text>
              {open || done > 0 ? (
                <Text style={{ color: open ? c.accent : c.ok, fontSize: 12, fontWeight: '700' }}>
                  {open ? '● Đang dở · chạm để nói tiếp' : `✓ Đã nói ${done} lần`}
                </Text>
              ) : null}
            </Pressable>
          );
        })
      )}

      <CreateScenarioModal
        visible={showCreate}
        online={online}
        defaultLevel={getLevel(db)}
        onClose={() => setShowCreate(false)}
        onCreated={(s) => {
          saveCustomScenario(db, s, Date.now());
          setShowCreate(false);
          setRefresh((n) => n + 1);
          router.push({ pathname: '/chat/[id]', params: { id: s.id } });
        }}
      />
    </ScrollView>
  );
}

function CreateScenarioModal({
  visible,
  online,
  defaultLevel,
  onClose,
  onCreated,
}: {
  visible: boolean;
  online: boolean;
  defaultLevel: Level;
  onClose: () => void;
  onCreated: (s: ScenarioContent) => void;
}) {
  const c = useColors();
  const api = useApi();
  const speech = useSpeechInput();
  const canSpeak = isSpeechInputAvailable();

  const [topic, setTopic] = useState('');
  const [level, setLevel] = useState<Level>(defaultLevel);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (speech.final) {
      setTopic(speech.final);
      speech.reset();
    }
  }, [speech, speech.final]);

  const submit = async () => {
    const clean = topic.trim();
    if (clean.length < 2 || loading) return;
    setLoading(true);
    setErr(null);
    try {
      const created = await api.createScenario({ topic: clean, level });
      setTopic('');
      onCreated(created);
    } catch (e) {
      setErr(errorMessage(e instanceof ApiError ? e.code : 'network'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.dialog, { backgroundColor: c.surface }, cardShadow(c)]}>
          <View style={styles.dialogTop}>
            <Text style={[styles.dialogTitle, { color: c.text }]}>✨ Tạo hội thoại mới</Text>
            <Pressable accessibilityRole="button" onPress={onClose} hitSlop={8}>
              <Text style={{ color: c.muted, fontSize: 18 }}>✕</Text>
            </Pressable>
          </View>

          <View style={styles.ideas}>
            {TOPIC_IDEAS.map((idea) => (
              <Pressable
                key={idea}
                onPress={() => setTopic(idea.replace(/^\S+\s+/, ''))}
                style={[styles.ideaChip, { backgroundColor: c.bg, borderColor: c.border }]}
              >
                <Text style={{ color: c.text, fontSize: 13, fontWeight: '600' }}>{idea}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.inputRow}>
            <TextInput
              value={topic}
              onChangeText={setTopic}
              placeholder="Bạn muốn nói về gì? (vd: Đá bóng)"
              placeholderTextColor={c.muted}
              maxLength={200}
              style={[
                styles.input,
                { color: c.text, backgroundColor: c.bg, borderColor: c.border },
              ]}
            />
            {canSpeak ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Nói chủ đề bằng tiếng Việt"
                onPress={() =>
                  speech.listening
                    ? speech.stop()
                    : void speech.start('vi-VN', { manualStop: true })
                }
                style={[
                  styles.micMini,
                  { backgroundColor: speech.listening ? c.accent : c.primarySoft },
                ]}
              >
                <Text style={{ fontSize: 18 }}>{speech.listening ? '■' : '🎙️'}</Text>
              </Pressable>
            ) : null}
          </View>

          <View style={styles.levelRow}>
            {LEVELS.map((lv) => (
              <OutlineButton
                key={lv}
                title={lv}
                selected={level === lv}
                onPress={() => setLevel(lv)}
              />
            ))}
          </View>

          {!online ? (
            <Text style={{ color: c.accent, fontSize: 13 }}>📶 Cần mạng để AI tạo hội thoại</Text>
          ) : null}
          {err ? <Text style={{ color: c.danger, fontSize: 13 }}>{err}</Text> : null}

          {loading ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                paddingVertical: 12,
              }}
            >
              <ActivityIndicator color={c.primary} />
              <Text style={{ color: c.muted, fontWeight: '600' }}>
                AI đang chuẩn bị tình huống…
              </Text>
            </View>
          ) : (
            <Button
              title="✨ Tạo & nói ngay"
              disabled={!online || topic.trim().length < 2}
              onPress={() => void submit()}
            />
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  content: { padding: 14, gap: 9, paddingBottom: 88 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: { fontSize: 25, fontWeight: '800' },
  pill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  createCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 20,
    borderWidth: 2,
    borderStyle: 'dashed',
    padding: 14,
  },
  card: { borderRadius: 20, padding: 14, gap: 5 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardTitle: { fontSize: 16, fontWeight: '700', flex: 1 },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 18,
  },
  dialog: { borderRadius: 24, padding: 18, gap: 12 },
  dialogTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dialogTitle: { fontSize: 19, fontWeight: '800' },
  ideas: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  ideaChip: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 5 },
  inputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  micMini: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelRow: { flexDirection: 'row', gap: 8 },
});
