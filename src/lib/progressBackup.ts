import {
  db,
  type LessonProgress,
  type LetterStat,
  type NaharaDatabase,
  type UnlockedQuranWord,
  type UserProfile,
} from '../db/database';
import { updateDisplayPreferences } from '../db/gamificationActions';

export interface NaharaBackupPayload {
  app: 'nahara';
  version: 1;
  exportedAt: number;
  lessonProgress: LessonProgress[];
  letterStats: LetterStat[];
  unlockedQuranWords: UnlockedQuranWord[];
  userProfile: UserProfile | null;
}

const CODE_PREFIX = 'NAHARA1';

function fnv1aHex(str: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function encodeUtf8Base64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function decodeUtf8Base64(b64: string): string {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
    return false;
  }
  try {
    const already = await navigator.storage.persisted();
    if (already) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export function detectInAppBrowser(
  ua: string = typeof navigator !== 'undefined' ? navigator.userAgent : ''
): { isInApp: boolean; sourceName: string | null } {
  const patterns: Array<[RegExp, string]> = [
    [/Instagram/i, 'Instagram'],
    [/FBAN|FBAV|FB_IAB/i, 'Facebook'],
    [/WhatsApp/i, 'WhatsApp'],
    [/BytedanceWebview|musical_ly|TikTok/i, 'TikTok'],
    [/Line\//i, 'LINE'],
  ];
  for (const [regex, name] of patterns) {
    if (regex.test(ua)) {
      return { isInApp: true, sourceName: name };
    }
  }
  return { isInApp: false, sourceName: null };
}

export async function buildBackupPayload(
  targetDb: NaharaDatabase = db
): Promise<NaharaBackupPayload> {
  const [lessonProgress, letterStats, unlockedQuranWords, userProfile] = await Promise.all([
    targetDb.lessonProgress.toArray(),
    targetDb.letterStats.toArray(),
    targetDb.unlockedQuranWords.toArray(),
    targetDb.userProfile.get('profile'),
  ]);

  return {
    app: 'nahara',
    version: 1,
    exportedAt: Date.now(),
    lessonProgress,
    letterStats,
    unlockedQuranWords,
    userProfile: userProfile ?? null,
  };
}

/**
 * Menghasilkan Kode Pindah Browser ringkas ber-checksum (contoh: NAHARA1:a3f09c12:eyJhcHAi...)
 * untuk Copy-Paste progres antar browser (misal dari Safari ke ikon PWA iPhone atau pindah HP).
 */
export async function exportProgressCode(targetDb: NaharaDatabase = db): Promise<string> {
  const payload = await buildBackupPayload(targetDb);
  const json = JSON.stringify(payload);
  const checksum = fnv1aHex(json);
  const encoded = encodeUtf8Base64(json);
  return `${CODE_PREFIX}:${checksum}:${encoded}`;
}

export async function importProgressCode(
  rawCode: string,
  targetDb: NaharaDatabase = db
): Promise<{ restoredLessons: number; restoredLanterns: number }> {
  const trimmed = rawCode.trim();
  const parts = trimmed.split(':');
  if (parts.length !== 3 || parts[0] !== CODE_PREFIX) {
    throw new Error('Format Kode Pindah Browser tidak dikenali. Pastikan menyalin kode secara utuh.');
  }
  const [, expectedChecksum, encoded] = parts;
  let json: string;
  try {
    json = decodeUtf8Base64(encoded);
  } catch {
    throw new Error('Kode Pindah Browser terpotong atau rusak.');
  }

  const actualChecksum = fnv1aHex(json);
  if (actualChecksum !== expectedChecksum) {
    throw new Error('Verifikasi keamanan kode gagal (ada huruf kode yang berubah/terhapus).');
  }

  return restoreFromJsonString(json, targetDb);
}

export async function restoreFromJsonString(
  json: string,
  targetDb: NaharaDatabase = db
): Promise<{ restoredLessons: number; restoredLanterns: number }> {
  let parsed: NaharaBackupPayload;
  try {
    parsed = JSON.parse(json) as NaharaBackupPayload;
  } catch {
    throw new Error('File cadangan bukan format JSON yang valid.');
  }

  if (
    !parsed ||
    parsed.app !== 'nahara' ||
    parsed.version !== 1 ||
    !Array.isArray(parsed.lessonProgress) ||
    !Array.isArray(parsed.letterStats) ||
    !Array.isArray(parsed.unlockedQuranWords)
  ) {
    throw new Error('Data cadangan tidak sesuai dengan versi aplikasi Nahara.');
  }

  await targetDb.transaction(
    'rw',
    targetDb.lessonProgress,
    targetDb.letterStats,
    targetDb.unlockedQuranWords,
    targetDb.userProfile,
    async () => {
      await targetDb.lessonProgress.clear();
      if (parsed.lessonProgress.length > 0) {
        await targetDb.lessonProgress.bulkPut(parsed.lessonProgress);
      }

      await targetDb.letterStats.clear();
      if (parsed.letterStats.length > 0) {
        await targetDb.letterStats.bulkPut(parsed.letterStats);
      }

      await targetDb.unlockedQuranWords.clear();
      if (parsed.unlockedQuranWords.length > 0) {
        await targetDb.unlockedQuranWords.bulkPut(parsed.unlockedQuranWords);
      }

      if (parsed.userProfile && parsed.userProfile.key === 'profile') {
        await targetDb.userProfile.put(parsed.userProfile);
      }
    }
  );

  if (parsed.userProfile) {
    await updateDisplayPreferences(
      {
        palette: parsed.userProfile.palette,
        arabicFontScale: parsed.userProfile.arabicFontScale,
        colorScheme: parsed.userProfile.colorScheme,
      },
      targetDb
    );
  }

  const litLanterns = parsed.letterStats.filter((s) => s.lanternLevel >= 2).length;
  const doneLessons = parsed.lessonProgress.filter((l) => l.completed).length;

  return { restoredLessons: doneLessons, restoredLanterns: litLanterns };
}
