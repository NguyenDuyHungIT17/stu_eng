import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '@/components/button';
import { cardShadow, useColors } from '@/components/theme';
import { useDb } from '@/db/client';
import { createNote } from '@/features/notes/repository';
import { isSpeechInputAvailable, useSpeechInput } from '@/services/use-speech-input';

const QUICK_TAGS = ['từ-mới', 'mẫu-câu', 'ngữ-pháp'] as const;

/**
 * Bong bóng ghi chú nhanh (nổi ở góc màn hình) để lưu ngay từ vựng/mẫu câu mà không cần
 * chuyển sang tab Sổ tay.
 */
export function QuickNoteBubble({ bottom = 78 }: { bottom?: number }) {
  const db = useDb();
  const c = useColors();
  const speech = useSpeechInput();
  const canSpeak = isSpeechInputAvailable();

  const [open, setOpen] = useState(false);
  const [body, setBody] = useState('');
  const [tag, setTag] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    if (!speech.final) return;
    const text = speech.final.trim();
    speech.reset();
    if (text) setBody((prev) => (prev ? `${prev} ${text}` : text));
  }, [speech, speech.final]);

  const save = () => {
    const clean = body.trim();
    if (!clean) return;
    createNote(db, { body: clean, tags: tag ? [tag] : [], source: 'manual' }, Date.now());
    setBody('');
    setTag(null);
    setOpen(false);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 1800);
  };

  return (
    <>
      {savedToast ? (
        <View style={[styles.toast, { bottom: bottom + 58, backgroundColor: c.okSoft }]}>
          <Text style={{ color: c.ok, fontWeight: '700', fontSize: 12 }}>✓ Đã lưu ghi chú</Text>
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Ghi chú nhanh"
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.fab,
          {
            bottom,
            backgroundColor: c.accent,
            opacity: pressed ? 0.85 : 1,
          },
          cardShadow(c),
        ]}
      >
        <Text style={{ fontSize: 22 }}>📝</Text>
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.dialog, { backgroundColor: c.surface }, cardShadow(c)]}>
            <View style={styles.head}>
              <Text style={[styles.title, { color: c.text }]}>📝 Ghi chú nhanh</Text>
              <Pressable accessibilityRole="button" onPress={() => setOpen(false)} hitSlop={8}>
                <Text style={{ color: c.muted, fontSize: 18 }}>✕</Text>
              </Pressable>
            </View>

            <View style={styles.tagRow}>
              {QUICK_TAGS.map((t) => {
                const on = tag === t;
                return (
                  <Pressable
                    key={t}
                    onPress={() => setTag(on ? null : t)}
                    style={[
                      styles.tagChip,
                      {
                        backgroundColor: on ? c.primarySoft : c.bg,
                        borderColor: on ? c.primary : c.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: on ? c.primary : c.muted,
                        fontSize: 12,
                        fontWeight: '700',
                      }}
                    >
                      #{t}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.inputWrap}>
              <TextInput
                value={body}
                onChangeText={setBody}
                placeholder="Ghi nhanh từ mới, câu hay…"
                placeholderTextColor={c.muted}
                multiline
                autoFocus
                style={[
                  styles.input,
                  { color: c.text, backgroundColor: c.bg, borderColor: c.border },
                ]}
              />
              {canSpeak ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Đọc ghi chú"
                  onPress={() =>
                    speech.listening
                      ? speech.stop()
                      : void speech.start('vi-VN', { manualStop: true })
                  }
                  style={[
                    styles.micBtn,
                    { backgroundColor: speech.listening ? c.accent : c.primarySoft },
                  ]}
                >
                  <Text style={{ fontSize: 17 }}>{speech.listening ? '■' : '🎙️'}</Text>
                </Pressable>
              ) : null}
            </View>

            <Button title="Lưu vào Sổ tay" disabled={!body.trim()} onPress={save} />
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 16,
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
  },
  toast: {
    position: 'absolute',
    right: 16,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    zIndex: 20,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 18,
  },
  dialog: { borderRadius: 22, padding: 16, gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 18, fontWeight: '800' },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tagChip: { borderRadius: 999, borderWidth: 1.5, paddingHorizontal: 10, paddingVertical: 4 },
  inputWrap: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input: {
    flex: 1,
    minHeight: 84,
    maxHeight: 150,
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 12,
    fontSize: 15,
    textAlignVertical: 'top',
  },
  micBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
