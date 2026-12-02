import { LEVELS, type Level } from '@app/shared';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  AppState,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/button';
import { cardShadow, useColors } from '@/components/theme';
import { Card, OutlineButton, Row } from '@/components/ui';
import { useDb } from '@/db/client';
import {
  getLockScreenPrefs,
  LOCKSCREEN_SOURCES,
  type LockScreenSource,
  setLockScreenPrefs,
} from '@/db/settings';
import {
  createCustomPhrase,
  deleteCustomPhrase,
  listVocabEntries,
  type VocabEntry,
} from '@/features/vocab/repository';
import { useFocusQuery } from '@/lib/use-focus-query';
import {
  buildLockScreenDeck,
  openLockScreenOverlaySettings,
  previewLockScreenVocab,
  setLockScreenVocabEnabled,
  syncLockScreenVocab,
} from '@/services/lockscreen-vocab';
import { useTts } from '@/services/use-tts';

type FilterChip = 'all' | 'custom' | Level;
const FILTERS: { id: FilterChip; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'custom', label: '⭐ Tự thêm' },
  ...LEVELS.map((l) => ({ id: l, label: l })),
];

/**
 * Kho từ vựng & màn hình khóa (WordBit-style):
 * bật/tắt thẻ từ vựng khi bật sáng màn hình, thêm từ riêng, nghe phát âm và lọc theo trình độ.
 */
export default function VocabScreen() {
  const db = useDb();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { speak } = useTts();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterChip>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);
  const [lockPrefs, setLockPrefsState] = useState(() => getLockScreenPrefs(db));
  const [overlayGranted, setOverlayGranted] = useState(false);
  const [supported, setSupported] = useState(Platform.OS === 'android');

  const refreshLockStatus = useCallback(async () => {
    setLockPrefsState(getLockScreenPrefs(db));
    const { getLockScreenStatus } = await import('@/services/lockscreen-vocab');
    const st = await getLockScreenStatus(db);
    setSupported(st.supported);
    setOverlayGranted(st.overlayGranted);
  }, [db]);

  useEffect(() => {
    void refreshLockStatus();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refreshLockStatus();
    });
    return () => sub.remove();
  }, [refreshLockStatus]);

  const data = useFocusQuery(() => {
    const onlyCustom = filter === 'custom';
    const level = filter !== 'all' && filter !== 'custom' ? filter : undefined;
    return {
      entries: listVocabEntries(db, { onlyCustom, level, query }),
      deckCount: buildLockScreenDeck(db, lockPrefs.source).length,
    };
  }, [filter, query, lockPrefs.source, reloadTick]);

  const entries = data?.entries ?? [];
  const deckCount = data?.deckCount ?? 0;

  const toggleLockScreen = async (enabled: boolean) => {
    const res = await setLockScreenVocabEnabled(db, enabled);
    setLockPrefsState(getLockScreenPrefs(db));
    setOverlayGranted(res.overlayGranted);
    if (res.permissionDenied) {
      Alert.alert(
        'Cần quyền thông báo',
        'Hãy bật quyền thông báo cho ứng dụng để hiển thị thẻ từ vựng trên màn hình khóa.',
      );
      return;
    }
    if (enabled && supported && !res.overlayGranted) {
      Alert.alert(
        'Đã bật thẻ thông báo trên màn hình khóa',
        'Nếu muốn thẻ từ vựng bật full màn hình mỗi lần mở sáng máy (như WordBit), bạn hãy cấp thêm quyền "Hiển thị trên ứng dụng khác".',
        [
          { text: 'Để sau', style: 'cancel' },
          { text: 'Cấp quyền ngay', onPress: openLockScreenOverlaySettings },
        ],
      );
    }
  };

  const changeSource = (source: LockScreenSource) => {
    const next = { ...lockPrefs, source };
    setLockScreenPrefs(db, next);
    setLockPrefsState(next);
    void syncLockScreenVocab(db);
  };

  const toggleHideMeaning = () => {
    const next = { ...lockPrefs, hideMeaning: !lockPrefs.hideMeaning };
    setLockScreenPrefs(db, next);
    setLockPrefsState(next);
    void syncLockScreenVocab(db);
  };

  const handleDeleteCustom = (item: VocabEntry) => {
    Alert.alert('Xóa từ này?', `"${item.text}" sẽ bị xóa khỏi danh sách của bạn.`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: () => {
          deleteCustomPhrase(db, item.id);
          setReloadTick((t) => t + 1);
          void syncLockScreenVocab(db);
        },
      },
    ]);
  };

  return (
    <View style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top + 10 }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: c.text }]}>📖 Từ vựng</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => setModalOpen(true)}
          style={[styles.addBtn, { backgroundColor: c.primary }]}
        >
          <Text style={{ color: c.onPrimary, fontWeight: '800', fontSize: 14 }}>＋ Thêm từ</Text>
        </Pressable>
      </View>

      <FlatList
        data={entries}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View style={styles.headerStack}>
            <Card>
              <View style={styles.switchRow}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={[styles.cardTitle, { color: c.text }]}>
                    🔒 Hiện trên màn hình khóa
                  </Text>
                  <Text style={{ color: c.muted, fontSize: 13, marginTop: 2 }}>
                    {lockPrefs.enabled
                      ? `Đang bật · ${deckCount} từ sẵn sàng`
                      : 'Tắt · bật để học từ mỗi lần mở máy'}
                  </Text>
                </View>
                <Switch
                  accessibilityLabel="Bật từ vựng trên màn hình khóa"
                  value={lockPrefs.enabled}
                  onValueChange={(v) => void toggleLockScreen(v)}
                />
              </View>

              {supported && !overlayGranted ? (
                <View style={[styles.tipBox, { backgroundColor: c.accentSoft }]}>
                  <Text style={{ color: c.text, fontSize: 13, lineHeight: 18 }}>
                    Mẹo: Cấp quyền "Hiển thị trên ứng dụng khác" để thẻ từ tự bật lên giữa màn hình
                    khóa khi mở sáng máy.
                  </Text>
                  <Pressable onPress={openLockScreenOverlaySettings}>
                    <Text style={{ color: c.accent, fontWeight: '800', fontSize: 13 }}>
                      Mở cài đặt cấp quyền →
                    </Text>
                  </Pressable>
                </View>
              ) : null}

              <Text style={[styles.subLabel, { color: c.muted }]}>Nguồn từ vựng</Text>
              <Row>
                {LOCKSCREEN_SOURCES.map((s) => (
                  <OutlineButton
                    key={s.id}
                    title={s.label}
                    selected={lockPrefs.source === s.id}
                    onPress={() => changeSource(s.id)}
                  />
                ))}
              </Row>

              <Row>
                <OutlineButton
                  title={lockPrefs.hideMeaning ? '🙈 Ẩn nghĩa: Bật' : '👁 Hiện sẵn nghĩa'}
                  selected={lockPrefs.hideMeaning}
                  onPress={toggleHideMeaning}
                />
                {supported ? (
                  <OutlineButton
                    title="👀 Xem thử màn hình khóa"
                    onPress={() => void previewLockScreenVocab(db)}
                  />
                ) : null}
              </Row>
            </Card>

            <View style={[styles.searchBox, { backgroundColor: c.surface, borderColor: c.border }]}>
              <Text style={{ fontSize: 16 }}>🔍</Text>
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Tìm từ tiếng Anh hoặc nghĩa tiếng Việt..."
                placeholderTextColor={c.muted}
                style={[styles.searchInput, { color: c.text }]}
              />
              {query ? (
                <Pressable onPress={() => setQuery('')}>
                  <Text style={{ color: c.muted, fontWeight: '700' }}>✕</Text>
                </Pressable>
              ) : null}
            </View>

            <Row>
              {FILTERS.map((f) => (
                <OutlineButton
                  key={f.id}
                  title={f.label}
                  selected={filter === f.id}
                  onPress={() => setFilter(f.id)}
                />
              ))}
            </Row>
          </View>
        }
        ListEmptyComponent={
          <View style={[styles.emptyCard, { backgroundColor: c.surface }, cardShadow(c)]}>
            <Text style={{ color: c.muted, textAlign: 'center', lineHeight: 20 }}>
              {filter === 'custom'
                ? 'Bạn chưa tự thêm từ nào · bấm "＋ Thêm từ" để lưu từ riêng nhé!'
                : 'Không tìm thấy từ vựng phù hợp.'}
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <View
            style={[
              styles.itemCard,
              { backgroundColor: c.surface, borderColor: c.border },
              cardShadow(c),
            ]}
          >
            <View style={styles.itemTop}>
              <View
                style={[
                  styles.badge,
                  { backgroundColor: item.isCustom ? c.okSoft : c.primarySoft },
                ]}
              >
                <Text
                  style={{
                    color: item.isCustom ? c.ok : c.primary,
                    fontSize: 11,
                    fontWeight: '800',
                  }}
                >
                  {item.isCustom
                    ? `⭐ Từ của tôi · ${item.level}`
                    : `${item.topicTitle} · ${item.level}`}
                </Text>
              </View>
              <View style={styles.itemActions}>
                <Pressable
                  accessibilityLabel={`Nghe phát âm ${item.text}`}
                  onPress={() => speak(item.text)}
                  style={[styles.iconBtn, { backgroundColor: c.primarySoft }]}
                >
                  <Text style={{ fontSize: 14 }}>🔊</Text>
                </Pressable>
                {item.isCustom ? (
                  <Pressable
                    accessibilityLabel={`Xóa ${item.text}`}
                    onPress={() => handleDeleteCustom(item)}
                    style={[styles.iconBtn, { backgroundColor: c.dangerSoft }]}
                  >
                    <Text style={{ fontSize: 13 }}>🗑</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>

            <Text style={[styles.word, { color: c.text }]}>{item.text}</Text>
            {item.ipa ? (
              <Text style={{ color: c.primary, fontSize: 13, fontWeight: '600' }}>
                [{item.ipa}]
              </Text>
            ) : null}
            <Text style={[styles.meaning, { color: c.text }]}>{item.meaningVi}</Text>
            {item.example ? (
              <Text style={{ color: c.muted, fontSize: 13, fontStyle: 'italic' }}>
                Ví dụ: {item.example}
              </Text>
            ) : null}
          </View>
        )}
      />

      <AddVocabModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreated={() => {
          setModalOpen(false);
          setReloadTick((t) => t + 1);
          void syncLockScreenVocab(db);
        }}
      />
    </View>
  );
}

function AddVocabModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const db = useDb();
  const c = useColors();
  const [text, setText] = useState('');
  const [ipa, setIpa] = useState('');
  const [meaningVi, setMeaningVi] = useState('');
  const [example, setExample] = useState('');
  const [level, setLevel] = useState<Level>('A1');
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    try {
      setError(null);
      createCustomPhrase(db, { text, ipa, meaningVi, example, level }, Date.now());
      setText('');
      setIpa('');
      setMeaningVi('');
      setExample('');
      onCreated();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không lưu được từ vựng');
    }
  };

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.backdrop}
      >
        <View style={[styles.sheet, { backgroundColor: c.surface, borderColor: c.border }]}>
          <View style={styles.sheetHead}>
            <Text style={{ color: c.text, fontSize: 18, fontWeight: '800' }}>
              ✨ Thêm từ vựng mới
            </Text>
            <Pressable onPress={onClose}>
              <Text style={{ color: c.muted, fontSize: 18, fontWeight: '700' }}>✕</Text>
            </Pressable>
          </View>

          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Từ hoặc cụm từ tiếng Anh (vd: take a break)"
            placeholderTextColor={c.muted}
            style={[styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.bg }]}
          />
          <TextInput
            value={meaningVi}
            onChangeText={setMeaningVi}
            placeholder="Nghĩa tiếng Việt (vd: nghỉ giải lao)"
            placeholderTextColor={c.muted}
            style={[styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.bg }]}
          />
          <TextInput
            value={ipa}
            onChangeText={setIpa}
            placeholder="Phiên âm IPA (không bắt buộc)"
            placeholderTextColor={c.muted}
            style={[styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.bg }]}
          />
          <TextInput
            value={example}
            onChangeText={setExample}
            placeholder="Câu ví dụ (không bắt buộc)"
            placeholderTextColor={c.muted}
            style={[styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.bg }]}
          />

          <Row>
            {LEVELS.map((l) => (
              <OutlineButton key={l} title={l} selected={level === l} onPress={() => setLevel(l)} />
            ))}
          </Row>

          {error ? <Text style={{ color: c.danger, fontSize: 13 }}>{error}</Text> : null}

          <Button title="Lưu vào kho từ & màn hình khóa" onPress={submit} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 16 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  title: { fontSize: 22, fontWeight: '800' },
  addBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  listContent: { gap: 10, paddingBottom: 92 },
  headerStack: { gap: 10, marginBottom: 4 },
  switchRow: { flexDirection: 'row', alignItems: 'center' },
  cardTitle: { fontSize: 16, fontWeight: '800' },
  subLabel: { fontSize: 13, fontWeight: '700', marginTop: 4 },
  tipBox: { borderRadius: 12, padding: 10, gap: 6 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchInput: { flex: 1, fontSize: 14, paddingVertical: 2 },
  emptyCard: { borderRadius: 16, padding: 20, marginTop: 8 },
  itemCard: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 4 },
  itemTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  itemActions: { flexDirection: 'row', gap: 6 },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  word: { fontSize: 17, fontWeight: '800', marginTop: 4 },
  meaning: { fontSize: 15, fontWeight: '600', marginTop: 2 },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    padding: 18,
    gap: 10,
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  input: {
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
});
