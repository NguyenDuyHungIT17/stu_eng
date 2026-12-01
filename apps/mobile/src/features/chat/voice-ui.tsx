import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '@/components/button';
import { cardShadow, useColors } from '@/components/theme';
import { OutlineButton } from '@/components/ui';
import type { SpeechLang } from '@/services/use-speech-input';
import type { VoiceMode } from './voice-controller';

/** Thông báo quyền riêng tư gọn nhẹ lần đầu dùng AI (FR-U-02, S3b-09). */
export function PrivacyModal({
  visible,
  onAccept,
  onDecline,
}: {
  visible: boolean;
  onAccept: () => void;
  onDecline: () => void;
}) {
  const c = useColors();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDecline}>
      <View style={styles.backdrop}>
        <View style={[styles.dialog, { backgroundColor: c.surface }, cardShadow(c)]}>
          <Text style={[styles.dialogTitle, { color: c.text }]}>🔒 Lưu ý nhỏ trước khi nói</Text>
          <Text style={{ color: c.text, lineHeight: 21 }}>
            • Giọng nói xử lý ngay trên máy (không gửi file ghi âm).{'\n'}• Nội dung chữ gửi tới AI
            bên thứ ba để phản hồi — đừng nhập thông tin cá nhân nhạy cảm nhé.
          </Text>
          <View style={styles.dialogActions}>
            <Button title="Tôi hiểu, bắt đầu" onPress={onAccept} />
            <OutlineButton title="Quay lại" onPress={onDecline} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

/** Giải thích ngắn trước khi xin quyền micro (FR-U-02, S3b-02). */
export function MicRationaleModal({
  visible,
  onAllow,
  onUseTyping,
}: {
  visible: boolean;
  onAllow: () => void;
  onUseTyping: () => void;
}) {
  const c = useColors();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onUseTyping}>
      <View style={styles.backdrop}>
        <View style={[styles.dialog, { backgroundColor: c.surface }, cardShadow(c)]}>
          <Text style={[styles.dialogTitle, { color: c.text }]}>🎙️ Mở micro nhé?</Text>
          <Text style={{ color: c.text, lineHeight: 21 }}>
            Micro giúp bạn nói chuyện trực tiếp với AI (xử lý trên máy). Nếu chưa muốn, bạn vẫn gõ
            chữ bình thường.
          </Text>
          <View style={styles.dialogActions}>
            <Button title="Cho phép micro" onPress={onAllow} />
            <OutlineButton title="Gõ chữ thay thế" onPress={onUseTyping} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

/**
 * Thanh điều khiển giọng nói ↔ gõ chữ gọn, dễ thương (S3b-06..S3b-08):
 * hỗ trợ chuyển nhanh ngôn ngữ nói `en-US` (giao tiếp) ↔ `vi-VN` (hỏi thầy/cô 1-1).
 */
export function VoiceControlBar({
  mode,
  speechLang,
  onChangeSpeechLang,
  interim,
  notice,
  online,
  outOfQuota,
  canSpeak,
  quotaLeft,
  input,
  onChangeInput,
  onSendText,
  onTapMic,
  onStopAi,
  onToggleTyping,
  bottomInset,
}: {
  mode: VoiceMode;
  speechLang: SpeechLang;
  onChangeSpeechLang: (lang: SpeechLang) => void;
  interim: string;
  notice: string | null;
  online: boolean;
  outOfQuota: boolean;
  canSpeak: boolean;
  quotaLeft: number | null;
  input: string;
  onChangeInput: (v: string) => void;
  onSendText: () => void;
  onTapMic: () => void;
  onStopAi: () => void;
  onToggleTyping: () => void;
  bottomInset: number;
}) {
  const c = useColors();
  const busy = mode === 'thinking';
  const disabled = !online || outOfQuota || busy;
  const askingVi = speechLang === 'vi-VN';

  const statusText =
    mode === 'listening'
      ? `${askingVi ? '🇻🇳' : '🎙️'} ${interim || 'Đang nghe…'}`
      : mode === 'thinking'
        ? '💭 AI đang nghĩ…'
        : mode === 'speaking'
          ? '🔊 AI đang nói…'
          : askingVi
            ? 'Hỏi thầy/cô bằng tiếng Việt'
            : 'Chạm mic để nói tiếng Anh';

  return (
    <View
      style={[
        styles.bar,
        { backgroundColor: c.surface, paddingBottom: bottomInset + 8 },
        cardShadow(c),
      ]}
    >
      {!online ? (
        <Text style={{ color: c.accent, textAlign: 'center', fontWeight: '700', fontSize: 13 }}>
          📶 Cần mạng để nói với AI
        </Text>
      ) : null}

      {notice ? (
        <Text style={{ color: c.danger, fontSize: 12, textAlign: 'center' }}>{notice}</Text>
      ) : null}

      {canSpeak && mode !== 'listening' ? (
        <View style={styles.langRow}>
          {[
            { lang: 'en-US' as const, label: '🇬🇧 Nói tiếng Anh' },
            { lang: 'vi-VN' as const, label: '🇻🇳 Hỏi thầy/cô' },
          ].map((opt) => {
            const on = speechLang === opt.lang;
            return (
              <Pressable
                key={opt.lang}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                disabled={busy}
                onPress={() => onChangeSpeechLang(opt.lang)}
                style={[
                  styles.langPill,
                  {
                    backgroundColor: on
                      ? opt.lang === 'vi-VN'
                        ? c.accentSoft
                        : c.primarySoft
                      : c.bg,
                    borderColor: on ? (opt.lang === 'vi-VN' ? c.accent : c.primary) : c.border,
                  },
                ]}
              >
                <Text
                  style={{
                    color: on ? (opt.lang === 'vi-VN' ? c.accent : c.primary) : c.muted,
                    fontSize: 12,
                    fontWeight: '700',
                  }}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {mode === 'typing' ? (
        <View style={styles.inputRow}>
          {canSpeak ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Chuyển sang nói"
              disabled={!online || outOfQuota || busy}
              onPress={onToggleTyping}
              style={[
                styles.round,
                {
                  backgroundColor: c.primarySoft,
                  opacity: !online || outOfQuota || busy ? 0.5 : 1,
                },
              ]}
            >
              <Text style={{ fontSize: 19 }}>🎙️</Text>
            </Pressable>
          ) : null}
          <TextInput
            value={input}
            onChangeText={onChangeInput}
            editable={!disabled}
            placeholder={
              outOfQuota ? 'Hết lượt hôm nay' : 'Nhập tiếng Anh hoặc hỏi bằng tiếng Việt…'
            }
            placeholderTextColor={c.muted}
            multiline
            maxLength={1000}
            style={[styles.input, { color: c.text, backgroundColor: c.bg }]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Gửi"
            disabled={disabled || !input.trim()}
            onPress={onSendText}
            style={[
              styles.round,
              { backgroundColor: c.primary, opacity: disabled || !input.trim() ? 0.4 : 1 },
            ]}
          >
            <Text style={{ color: c.onPrimary, fontSize: 18, fontWeight: '700' }}>➤</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.voiceWrap}>
          <Text
            style={{
              color: mode === 'listening' ? c.text : c.muted,
              fontStyle: mode === 'listening' ? 'italic' : 'normal',
              textAlign: 'center',
              fontSize: 13,
              fontWeight: '600',
            }}
          >
            {statusText}
          </Text>
          <View style={styles.voiceRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Chuyển sang gõ chữ"
              disabled={busy}
              onPress={onToggleTyping}
              style={[styles.sideBtn, { backgroundColor: c.bg, opacity: busy ? 0.5 : 1 }]}
            >
              <Text style={{ color: c.text, fontWeight: '700', fontSize: 13 }}>⌨️ Gõ</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={mode === 'listening' ? 'Dừng nghe' : 'Chạm để nói'}
              disabled={disabled}
              onPress={onTapMic}
              style={[
                styles.bigMic,
                {
                  backgroundColor: mode === 'listening' || askingVi ? c.accent : c.primary,
                  opacity: disabled ? 0.45 : 1,
                },
                cardShadow(c),
              ]}
            >
              <Text style={{ fontSize: 25, color: c.onPrimary }}>
                {mode === 'listening' ? '■' : askingVi ? '🙋' : '🎙️'}
              </Text>
            </Pressable>

            {mode === 'speaking' ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Dừng AI đọc"
                onPress={onStopAi}
                style={[styles.sideBtn, { backgroundColor: c.dangerSoft }]}
              >
                <Text style={{ color: c.danger, fontWeight: '700', fontSize: 13 }}>⏹ Dừng</Text>
              </Pressable>
            ) : (
              <View style={styles.sideSpacer} />
            )}
          </View>
        </View>
      )}

      {quotaLeft !== null && !outOfQuota ? (
        <Text style={{ color: c.muted, fontSize: 11, textAlign: 'center' }}>
          Còn {quotaLeft} lượt hôm nay
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  dialog: { borderRadius: 24, padding: 18, gap: 12 },
  dialogTitle: { fontSize: 18, fontWeight: '800' },
  dialogActions: { gap: 8, marginTop: 4 },
  bar: {
    paddingHorizontal: 12,
    paddingTop: 10,
    gap: 8,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  langRow: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  langPill: {
    borderRadius: 999,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input: {
    flex: 1,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    maxHeight: 110,
  },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceWrap: { gap: 8, alignItems: 'center' },
  voiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 6,
  },
  bigMic: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideBtn: {
    minWidth: 78,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 16,
    alignItems: 'center',
  },
  sideSpacer: { minWidth: 78 },
});
