import { NativeModules, Platform } from 'react-native';
import {
  getLevel,
  getLockScreenPrefs,
  getTtsPrefs,
  type LockScreenSource,
  setLockScreenPrefs,
} from '@/db/settings';
import type { Db } from '@/db/types';
import { createNote } from '@/features/notes/repository';
import { listVocabEntries } from '@/features/vocab/repository';
import { requestPermission } from './notifications';

export type LockScreenDeckItem = {
  id: string;
  text: string;
  ipa: string;
  meaningVi: string;
  example: string;
  level: string;
  topicTitle: string;
};

export type LockScreenStatus = {
  supported: boolean;
  enabled: boolean;
  overlayGranted: boolean;
};

type NativeLockScreenModule = {
  syncWords: (
    wordsJson: string,
    rate: number,
    pitch: number,
    hideMeaning: boolean,
  ) => Promise<boolean>;
  setEnabled: (enabled: boolean) => Promise<boolean>;
  isEnabled: () => Promise<boolean>;
  canDrawOverlays: () => Promise<boolean>;
  openOverlaySettings: () => void;
  showPreview: () => void;
  consumePendingNotes: () => Promise<string>;
};

const MAX_DECK_SIZE = 250;

function getNativeModule(): NativeLockScreenModule | null {
  if (Platform.OS !== 'android') return null;
  const mod = (NativeModules as { LockScreenVocab?: NativeLockScreenModule }).LockScreenVocab;
  return mod ?? null;
}

/** Tạo danh sách thẻ từ vựng đồng bộ lên màn hình khóa theo nguồn người dùng chọn. */
export function buildLockScreenDeck(
  db: Db,
  overrideSource?: LockScreenSource,
): LockScreenDeckItem[] {
  const source = overrideSource ?? getLockScreenPrefs(db).source;
  const userLevel = getLevel(db);
  const all = listVocabEntries(db);

  let ordered = all;
  if (source === 'custom') {
    ordered = all.filter((e) => e.isCustom);
  } else if (source === 'level') {
    ordered = [
      ...all.filter((e) => e.isCustom),
      ...all.filter((e) => !e.isCustom && e.level === userLevel),
    ];
  } else if (source === 'mixed') {
    const custom = all.filter((e) => e.isCustom);
    const sameLevel = all.filter((e) => !e.isCustom && e.level === userLevel);
    const rest = all.filter((e) => !e.isCustom && e.level !== userLevel);
    ordered = [...custom, ...sameLevel, ...rest];
  }

  const seen = new Set<string>();
  const deck: LockScreenDeckItem[] = [];
  for (const item of ordered) {
    const key = item.text.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    deck.push({
      id: item.id,
      text: item.text.trim(),
      ipa: item.ipa?.trim() ?? '',
      meaningVi: item.meaningVi.trim(),
      example: item.example?.trim() ?? '',
      level: item.level,
      topicTitle: item.topicTitle,
    });
    if (deck.length >= MAX_DECK_SIZE) break;
  }
  return deck;
}

export async function syncLockScreenVocab(db: Db): Promise<number> {
  const deck = buildLockScreenDeck(db);
  const native = getNativeModule();
  if (!native) return deck.length;
  const tts = getTtsPrefs(db);
  const prefs = getLockScreenPrefs(db);
  await native.syncWords(
    JSON.stringify(deck),
    tts.rate ?? 1.0,
    tts.pitch ?? 1.0,
    prefs.hideMeaning,
  );
  return deck.length;
}

export async function getLockScreenStatus(db: Db): Promise<LockScreenStatus> {
  const prefs = getLockScreenPrefs(db);
  const native = getNativeModule();
  if (!native) {
    return { supported: false, enabled: prefs.enabled, overlayGranted: false };
  }
  try {
    const [nativeEnabled, overlayGranted] = await Promise.all([
      native.isEnabled(),
      native.canDrawOverlays(),
    ]);
    return { supported: true, enabled: nativeEnabled || prefs.enabled, overlayGranted };
  } catch {
    return { supported: true, enabled: prefs.enabled, overlayGranted: false };
  }
}

export async function setLockScreenVocabEnabled(
  db: Db,
  enabled: boolean,
): Promise<{ enabled: boolean; permissionDenied: boolean; overlayGranted: boolean }> {
  const prefs = getLockScreenPrefs(db);
  const native = getNativeModule();

  if (!enabled) {
    setLockScreenPrefs(db, { ...prefs, enabled: false });
    if (native) await native.setEnabled(false);
    const overlayGranted = native ? await native.canDrawOverlays().catch(() => false) : false;
    return { enabled: false, permissionDenied: false, overlayGranted };
  }

  const notifGranted = Platform.OS === 'android' ? await requestPermission() : true;
  if (!notifGranted) {
    setLockScreenPrefs(db, { ...prefs, enabled: false });
    const overlayGranted = native ? await native.canDrawOverlays().catch(() => false) : false;
    return { enabled: false, permissionDenied: true, overlayGranted };
  }

  setLockScreenPrefs(db, { ...prefs, enabled: true });
  await syncLockScreenVocab(db);
  if (native) await native.setEnabled(true);
  const overlayGranted = native ? await native.canDrawOverlays().catch(() => false) : false;
  return { enabled: true, permissionDenied: false, overlayGranted };
}

export function openLockScreenOverlaySettings(): void {
  getNativeModule()?.openOverlaySettings();
}

export async function previewLockScreenVocab(db: Db): Promise<boolean> {
  const native = getNativeModule();
  if (!native) return false;
  await syncLockScreenVocab(db);
  native.showPreview();
  return true;
}

export async function stopLockScreenVocabService(): Promise<void> {
  const native = getNativeModule();
  if (!native) return;
  await native.setEnabled(false).catch(() => false);
}

/** Nhập các từ người dùng bấm "Lưu Sổ tay" ngay trên màn hình khóa vào SQLite. */
export async function importPendingLockScreenNotes(db: Db, now = Date.now()): Promise<number> {
  const native = getNativeModule();
  if (!native) return 0;
  try {
    const raw = await native.consumePendingNotes();
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return 0;
    let count = 0;
    for (const [idx, item] of parsed.entries()) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const text = typeof obj.text === 'string' ? obj.text.trim() : '';
      const meaningVi = typeof obj.meaningVi === 'string' ? obj.meaningVi.trim() : '';
      if (!text || !meaningVi) continue;
      const ipa = typeof obj.ipa === 'string' && obj.ipa.trim() ? ` [${obj.ipa.trim()}]` : '';
      const example =
        typeof obj.example === 'string' && obj.example.trim()
          ? `\nVí dụ: ${obj.example.trim()}`
          : '';
      const sourceRef = typeof obj.id === 'string' ? obj.id : null;
      createNote(
        db,
        {
          body: `${text}${ipa} — ${meaningVi}${example}`,
          tags: ['từ-vựng', 'màn-hình-khóa'],
          source: 'vocab',
          sourceRef,
        },
        now + idx,
      );
      count += 1;
    }
    return count;
  } catch {
    return 0;
  }
}
