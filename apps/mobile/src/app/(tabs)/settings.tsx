import { LEVELS, type Level } from '@app/shared';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Button } from '@/components/button';
import { Screen, Title } from '@/components/screen';
import { useColors, useThemePreference } from '@/components/theme';
import { Card, OutlineButton, Row } from '@/components/ui';
import { useDb } from '@/db/client';
import { resetAllData } from '@/db/reset';
import {
  getDailyMinutesGoal,
  getDailyNewLimit,
  getLearningGoal,
  getLevel,
  getReminderPrefs,
  getTtsPrefs,
  LEARNING_GOALS,
  type LearningGoal,
  MINUTES_GOAL_CHOICES,
  NEW_LIMIT_CHOICES,
  REMINDER_HOUR_CHOICES,
  type ReminderPrefs,
  SettingKey,
  setReminderPrefs,
  setSetting,
  THEME_MODES,
  type ThemeMode,
} from '@/db/settings';
import { getStats } from '@/features/progress/stats';
import { useFocusQuery } from '@/lib/use-focus-query';
import {
  previewLockScreenVocab,
  stopLockScreenVocabService,
  syncLockScreenVocab,
} from '@/services/lockscreen-vocab';
import { cancelAllReminders, syncReminders } from '@/services/notifications';
import {
  DEFAULT_PITCH,
  DEFAULT_RATE,
  type EnglishVoice,
  listEnglishVoices,
  PITCH_CHOICES,
  pickVoiceForPreset,
  RATES,
  refreshEnglishVoices,
  speak,
  stop,
  VOICE_PRESETS,
  type VoicePreset,
} from '@/services/tts';

/**
 * Hồ sơ & Cài đặt (FR-P-02..04, FR-U-01, FR-U-05):
 * thống kê, trình độ, mục tiêu, giọng Nam/Nữ/vùng miền + engine TTS, sáng/tối, nhắc học, xóa dữ liệu.
 */
export default function ProfileScreen() {
  const db = useDb();
  const c = useColors();
  const theme = useThemePreference();
  const stats = useFocusQuery(() => getStats(db, Date.now()));

  const [level, setLevel] = useState<Level>(() => getLevel(db));
  const [goal, setGoal] = useState<LearningGoal>(() => getLearningGoal(db));
  const [newLimit, setNewLimit] = useState(() => getDailyNewLimit(db));
  const [minutes, setMinutes] = useState(() => getDailyMinutesGoal(db));
  const [reminder, setReminder] = useState(() => getReminderPrefs(db));
  const [ttsPrefs, setTtsPrefs] = useState(() => getTtsPrefs(db));
  const [voices, setVoices] = useState<EnglishVoice[]>([]);
  const [showVoices, setShowVoices] = useState(false);
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    void listEnglishVoices().then(setVoices);
    return () => stop();
  }, []);

  const chooseInt = (key: SettingKey, value: number, set: (v: number) => void) => {
    setSetting(db, key, String(value));
    set(value);
  };

  const chooseLevel = (next: Level) => {
    setSetting(db, SettingKey.level, next);
    setLevel(next);
    void syncLockScreenVocab(db);
  };

  const chooseGoal = (next: LearningGoal) => {
    setSetting(db, SettingKey.learningGoal, next);
    setGoal(next);
  };

  const chooseRate = (rate: number) => {
    setSetting(db, SettingKey.ttsRate, String(rate));
    setTtsPrefs((p) => ({ ...p, rate }));
    void syncLockScreenVocab(db);
    speak('How are you doing today?', { voice: ttsPrefs.voice, rate, pitch: ttsPrefs.pitch });
  };

  const choosePitch = (pitch: number) => {
    setSetting(db, SettingKey.ttsPitch, String(pitch));
    setTtsPrefs((p) => ({ ...p, pitch }));
    void syncLockScreenVocab(db);
    speak('Hello! Nice to meet you.', { voice: ttsPrefs.voice, rate: ttsPrefs.rate, pitch });
  };

  const chooseVoice = (voiceId: string | null) => {
    setSetting(db, SettingKey.ttsVoice, voiceId ?? '');
    setTtsPrefs((p) => ({ ...p, voice: voiceId }));
    speak('Nice to meet you!', { voice: voiceId, rate: ttsPrefs.rate, pitch: ttsPrefs.pitch });
  };

  const applyPreset = (preset: VoicePreset) => {
    const picked = pickVoiceForPreset(voices, preset);
    const voiceId = picked?.id ?? null;
    setSetting(db, SettingKey.ttsVoice, voiceId ?? '');
    setSetting(db, SettingKey.ttsPitch, String(preset.pitch));
    setSetting(db, SettingKey.ttsRate, String(preset.rate));
    setTtsPrefs({ voice: voiceId, pitch: preset.pitch, rate: preset.rate });
    speak('Hi! Let us practice speaking English together.', {
      voice: voiceId,
      pitch: preset.pitch,
      rate: preset.rate,
    });
  };

  const reloadVoices = async () => {
    const list = await refreshEnglishVoices();
    setVoices(list);
  };

  const updateReminder = (next: ReminderPrefs) => {
    setReminderPrefs(db, next);
    setReminder(next);
    void syncReminders(db, { ask: next.enabled }).then((ok) => setDenied(next.enabled && !ok));
  };

  const confirmReset = () => {
    Alert.alert(
      'Xóa toàn bộ dữ liệu học?',
      'Mọi tiến độ ôn tập, ghi chú, chuỗi ngày học và lịch sử AI trên máy sẽ bị xóa.',
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xóa sạch',
          style: 'destructive',
          onPress: () => {
            void cancelAllReminders();
            void stopLockScreenVocabService();
            resetAllData(db);
            theme.setMode('system');
            router.replace('/onboarding');
          },
        },
      ],
    );
  };

  const tiles = stats
    ? [
        { icon: '🔥', value: stats.streak.current, label: 'Ngày liên tiếp', color: c.accent },
        { icon: '⭐', value: stats.mastered, label: 'Câu đã thuộc', color: c.gold },
        { icon: '📚', value: stats.started, label: 'Câu đã học', color: c.primary },
        { icon: '⏱', value: stats.totalMinutes, label: 'Phút đã học', color: c.primary },
      ]
    : [];

  const activeRate = ttsPrefs.rate ?? DEFAULT_RATE;
  const activePitch = ttsPrefs.pitch ?? DEFAULT_PITCH;
  const activeVoiceLabel = voices.find((v) => v.id === ttsPrefs.voice)?.label ?? 'Mặc định của máy';

  return (
    <Screen tab>
      <Title>Hồ sơ ✨</Title>
      {stats ? (
        <View style={styles.grid}>
          {tiles.map((t) => (
            <View key={t.label} style={[styles.tile, { borderColor: c.border }]}>
              <Text style={[styles.tileValue, { color: t.color }]}>
                {t.icon} {t.value}
              </Text>
              <Text style={{ color: c.muted, fontWeight: '600' }}>{t.label}</Text>
            </View>
          ))}
        </View>
      ) : (
        <Card>
          <Text style={{ color: c.muted }}>Đang tải thống kê…</Text>
        </Card>
      )}

      <Text style={[styles.section, { color: c.text }]}>Trình độ & mục tiêu</Text>
      <Card>
        <Text style={[styles.label, { color: c.text }]}>Trình độ</Text>
        <Row>
          {LEVELS.map((lv) => (
            <OutlineButton
              key={lv}
              title={lv}
              selected={level === lv}
              onPress={() => chooseLevel(lv)}
            />
          ))}
        </Row>
        <OutlineButton
          title="🎯 Làm lại bài xếp trình độ"
          onPress={() => router.push({ pathname: '/onboarding', params: { step: 'placement' } })}
        />
        <Text style={[styles.label, { color: c.text, marginTop: 6 }]}>Mục tiêu chính</Text>
        <Row>
          {LEARNING_GOALS.map((g) => (
            <OutlineButton
              key={g.id}
              title={g.label}
              selected={goal === g.id}
              onPress={() => chooseGoal(g.id)}
            />
          ))}
        </Row>
      </Card>

      <Text style={[styles.section, { color: c.text }]}>Mục tiêu mỗi ngày</Text>
      <Card>
        <Text style={[styles.label, { color: c.text }]}>Số phút học</Text>
        <Row>
          {MINUTES_GOAL_CHOICES.map((n) => (
            <OutlineButton
              key={n}
              title={`${n}′`}
              accessibilityLabel={`${n} phút mỗi ngày`}
              selected={minutes === n}
              onPress={() => chooseInt(SettingKey.dailyMinutesGoal, n, setMinutes)}
            />
          ))}
        </Row>
        <Text style={[styles.label, { color: c.text, marginTop: 8 }]}>Câu mới</Text>
        <Row>
          {NEW_LIMIT_CHOICES.map((n) => (
            <OutlineButton
              key={n}
              title={String(n)}
              accessibilityLabel={`${n} câu mới mỗi ngày`}
              selected={newLimit === n}
              onPress={() => chooseInt(SettingKey.dailyNewLimit, n, setNewLimit)}
            />
          ))}
        </Row>
      </Card>

      <Text style={[styles.section, { color: c.text }]}>Giọng đọc & giao diện</Text>
      <Card>
        <Text style={[styles.label, { color: c.text }]}>Chọn nhanh kiểu giọng (Nam / Nữ)</Text>
        <Row>
          {VOICE_PRESETS.map((p) => (
            <OutlineButton
              key={p.id}
              title={p.label}
              selected={Math.abs(activePitch - p.pitch) < 0.03}
              onPress={() => applyPreset(p)}
            />
          ))}
        </Row>

        <Text style={[styles.label, { color: c.text, marginTop: 6 }]}>Cao độ giọng</Text>
        <Row>
          {PITCH_CHOICES.map((p) => (
            <OutlineButton
              key={p.label}
              title={p.label}
              selected={Math.abs(activePitch - p.value) < 0.03}
              onPress={() => choosePitch(p.value)}
            />
          ))}
        </Row>

        <Text style={[styles.label, { color: c.text, marginTop: 6 }]}>Tốc độ đọc</Text>
        <Row>
          {RATES.map((r) => (
            <OutlineButton
              key={r}
              title={`${r}×`}
              selected={Math.abs(activeRate - r) < 0.01}
              onPress={() => chooseRate(r)}
            />
          ))}
        </Row>

        <Text style={[styles.label, { color: c.text, marginTop: 6 }]}>
          Giọng trên máy: {activeVoiceLabel}
        </Text>
        <Row>
          <OutlineButton
            title={showVoices ? 'Ẩn danh sách' : `Tất cả giọng (${voices.length})`}
            onPress={() => setShowVoices((v) => !v)}
          />
          <OutlineButton
            title="🔊 Nghe thử"
            onPress={() =>
              speak('Hello! Nice to meet you.', {
                voice: ttsPrefs.voice,
                rate: ttsPrefs.rate,
                pitch: ttsPrefs.pitch,
              })
            }
          />
        </Row>
        {showVoices ? (
          <View style={{ gap: 8, marginTop: 6 }}>
            <OutlineButton
              title="Mặc định của máy"
              selected={!ttsPrefs.voice}
              onPress={() => chooseVoice(null)}
            />
            {voices.map((v) => (
              <OutlineButton
                key={v.id}
                title={v.label}
                selected={ttsPrefs.voice === v.id}
                onPress={() => chooseVoice(v.id)}
              />
            ))}
            <Text style={{ color: c.muted, fontSize: 12, lineHeight: 18 }}>
              Muốn dùng giọng ngoài Google (Samsung TTS, Sherpa-ONNX…): cài bộ giọng trên Android
              rồi đặt làm Engine TTS mặc định trong Cài đặt máy, sau đó bấm tải lại.
            </Text>
            <Row>
              <OutlineButton
                title="Mở cài đặt TTS máy"
                onPress={() => void Linking.openSettings()}
              />
              <OutlineButton title="↻ Tải lại giọng" onPress={() => void reloadVoices()} />
            </Row>
          </View>
        ) : null}

        <Text style={[styles.label, { color: c.text, marginTop: 8 }]}>Giao diện sáng / tối</Text>
        <Row>
          {THEME_MODES.map((t) => (
            <OutlineButton
              key={t.id}
              title={t.label}
              selected={theme.mode === t.id}
              onPress={() => theme.setMode(t.id as ThemeMode)}
            />
          ))}
        </Row>
      </Card>

      <Text style={[styles.section, { color: c.text }]}>Nhắc học</Text>
      <Card>
        <View style={styles.switchRow}>
          <Text style={[styles.label, { color: c.text, flex: 1 }]}>Nhắc tôi học mỗi ngày</Text>
          <Switch
            accessibilityLabel="Bật nhắc học"
            value={reminder.enabled}
            onValueChange={(enabled) => updateReminder({ ...reminder, enabled })}
          />
        </View>
        {reminder.enabled ? (
          <Row>
            {REMINDER_HOUR_CHOICES.map((h) => (
              <OutlineButton
                key={h}
                title={`${h}h`}
                accessibilityLabel={`Nhắc lúc ${h} giờ`}
                selected={reminder.hour === h && reminder.minute === 0}
                onPress={() => updateReminder({ ...reminder, hour: h, minute: 0 })}
              />
            ))}
          </Row>
        ) : null}
        {denied ? (
          <Text style={{ color: c.danger }}>
            Chưa có quyền gửi thông báo. Hãy bật trong Cài đặt của máy.
          </Text>
        ) : null}
      </Card>

      <Text style={[styles.section, { color: c.text }]}>Từ vựng màn hình khóa</Text>
      <Card>
        <Text style={{ color: c.muted, fontSize: 13, lineHeight: 19 }}>
          Hiển thị thẻ từ vựng khi bật sáng màn hình và tự thêm từ mới bạn muốn học.
        </Text>
        <Row>
          <OutlineButton
            title="📖 Mở kho từ & cài đặt"
            onPress={() => router.push('/(tabs)/vocab')}
          />
          <OutlineButton title="👀 Xem thử ngay" onPress={() => void previewLockScreenVocab(db)} />
        </Row>
      </Card>

      <Text style={[styles.section, { color: c.text }]}>Dữ liệu</Text>
      <Card>
        <Button title="🗑️ Xóa toàn bộ dữ liệu" variant="danger" onPress={confirmReset} />
      </Card>

      <Pressable
        accessibilityLabel="Thông tin phiên bản. Nhấn giữ để mở trang kiểm tra kỹ thuật"
        onLongPress={() => router.push('/dev/spikes')}
      >
        <Text style={{ color: c.muted, textAlign: 'center', marginTop: 12, marginBottom: 60 }}>
          Phiên bản {Constants.expoConfig?.version ?? '?'}
        </Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    width: '48%',
    flexGrow: 1,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderRadius: 16,
    padding: 14,
    gap: 2,
  },
  tileValue: { fontSize: 24, fontWeight: '800' },
  section: { fontSize: 20, fontWeight: '800', marginTop: 6 },
  label: { fontSize: 16, fontWeight: '700' },
  switchRow: { flexDirection: 'row', alignItems: 'center' },
});
