import { Dexie, type EntityTable } from 'dexie';
import type {
  ArabicFontScale,
  ColorSchemePreference,
  ThemePalette,
} from '../types/curriculum';

export type LanternLevel = 0 | 1 | 2 | 3;

export interface LessonProgress {
  lessonId: string;
  completed: boolean;
  sealEarned: boolean;
  bestScore: number;
  avgResponseMs: number;
  updatedAt: number;
}

export interface LetterStat {
  letter: string;
  lanternLevel: LanternLevel;
  peekCount: number;
  mistakeCount: number;
  correctCount: number;
  zeroPeekStreak: number;
  lastPracticedAt: number;
}

export interface UnlockedQuranWord {
  wordArabic: string;
  surahName: string;
  ayahNumber: number;
  snippetBefore: string;
  snippetHighlight: string;
  snippetAfter: string;
  translationHint: string;
  audioSrc: string;
  unlockedAt: number;
}

export interface UserProfile {
  key: 'profile';
  streakDays: number;
  lastActiveDate: string;
  monthlyActiveDates: string[];
  graceFreezesRemaining: number;
  lastFreezeResetWeek: string;
  dailyGoalMinutes: 3 | 5 | 10;
  todayExercisesCompleted: number;
  bestNaharaFlowCombo: number;
  badges: string[];
  arabicFontScale: ArabicFontScale;
  palette: ThemePalette;
  colorScheme: ColorSchemePreference;
}

export interface VoiceAttempt {
  id?: number;
  wordArabic: string;
  lessonId: string;
  audioBlob: Blob;
  mimeType: string;
  durationMs: number;
  aiSyncStatus: 'local_only' | 'queued_for_ai' | 'evaluated';
  createdAt: number;
}

export type NaharaDatabase = Dexie & {
  lessonProgress: EntityTable<LessonProgress, 'lessonId'>;
  letterStats: EntityTable<LetterStat, 'letter'>;
  unlockedQuranWords: EntityTable<UnlockedQuranWord, 'wordArabic'>;
  userProfile: EntityTable<UserProfile, 'key'>;
  voiceAttempts: EntityTable<VoiceAttempt, 'id'>;
};

export function createNaharaDb(dbName = 'NaharaDB'): NaharaDatabase {
  const instance = new Dexie(dbName) as NaharaDatabase;
  instance.version(1).stores({
    lessonProgress: 'lessonId, completed, updatedAt',
    letterStats: 'letter, lanternLevel, peekCount, mistakeCount',
    unlockedQuranWords: 'wordArabic, surahName, unlockedAt',
    userProfile: 'key',
    voiceAttempts: '++id, lessonId, wordArabic, aiSyncStatus, createdAt',
  });
  return instance;
}

export const db = createNaharaDb();
