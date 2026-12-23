import { HIJAIYAH_LETTERS, normalizeToBaseHijaiyah } from '../data/hijaiyah';
import type {
  ArabicFontScale,
  ColorSchemePreference,
  LessonUnit,
  ThemePalette,
} from '../types/curriculum';
import {
  db,
  type LanternLevel,
  type LetterStat,
  type NaharaDatabase,
  type UserProfile,
} from './database';

export function formatLocalDate(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getIsoWeekKey(date = new Date()): string {
  const start = new Date(date.getFullYear(), 0, 1);
  const diffDays = Math.floor((date.getTime() - start.getTime()) / 86400000);
  const week = Math.ceil((diffDays + start.getDay() + 1) / 7);
  return `${date.getFullYear()}-W${String(week).padStart(2, '0')}`;
}

function daysBetween(dateStrA: string, dateStrB: string): number {
  const [y1, m1, d1] = dateStrA.split('-').map(Number);
  const [y2, m2, d2] = dateStrB.split('-').map(Number);
  const t1 = Date.UTC(y1, (m1 || 1) - 1, d1 || 1);
  const t2 = Date.UTC(y2, (m2 || 1) - 1, d2 || 1);
  return Math.round((t2 - t1) / 86400000);
}

export function createDefaultProfile(now = new Date()): UserProfile {
  return {
    key: 'profile',
    streakDays: 0,
    lastActiveDate: '',
    monthlyActiveDates: [],
    graceFreezesRemaining: 2,
    lastFreezeResetWeek: getIsoWeekKey(now),
    dailyGoalMinutes: 5,
    todayExercisesCompleted: 0,
    bestNaharaFlowCombo: 0,
    badges: [],
    arabicFontScale: 'normal',
    palette: 'zamrud',
    colorScheme: 'system',
  };
}

export async function ensureInitialDatabase(targetDb: NaharaDatabase = db): Promise<void> {
  const existingProfile = await targetDb.userProfile.get('profile');
  if (!existingProfile) {
    await targetDb.userProfile.put(createDefaultProfile());
  }

  const count = await targetDb.letterStats.count();
  if (count === 0) {
    const starterSet = new Set(['ب', 'ت', 'ث']);
    const initialLetters: LetterStat[] = HIJAIYAH_LETTERS.map((h) => ({
      letter: h.letter,
      lanternLevel: starterSet.has(h.letter) ? 1 : 0,
      peekCount: 0,
      mistakeCount: 0,
      correctCount: 0,
      zeroPeekStreak: 0,
      lastPracticedAt: 0,
    }));
    await targetDb.letterStats.bulkPut(initialLetters);
  }
}

export async function recordLetterPeek(
  rawLetter: string,
  targetDb: NaharaDatabase = db
): Promise<void> {
  const base = normalizeToBaseHijaiyah(rawLetter);
  const existing = await targetDb.letterStats.get(base);
  const now = Date.now();
  if (!existing) {
    await targetDb.letterStats.put({
      letter: base,
      lanternLevel: 1,
      peekCount: 1,
      mistakeCount: 0,
      correctCount: 0,
      zeroPeekStreak: 0,
      lastPracticedAt: now,
    });
    return;
  }
  await targetDb.letterStats.put({
    ...existing,
    lanternLevel: Math.max(1, existing.lanternLevel) as LanternLevel,
    peekCount: existing.peekCount + 1,
    zeroPeekStreak: 0,
    lastPracticedAt: now,
  });
}

export async function recordLetterMistake(
  rawLetters: string[],
  targetDb: NaharaDatabase = db
): Promise<void> {
  const unique = Array.from(new Set(rawLetters.map(normalizeToBaseHijaiyah)));
  const now = Date.now();
  for (const letter of unique) {
    const existing = await targetDb.letterStats.get(letter);
    if (!existing) continue;
    await targetDb.letterStats.put({
      ...existing,
      lanternLevel: Math.max(1, existing.lanternLevel) as LanternLevel,
      mistakeCount: existing.mistakeCount + 1,
      zeroPeekStreak: 0,
      lastPracticedAt: now,
    });
  }
}

export async function recordWordZeroPeekRead(
  rawLetters: string[],
  hadPriorPeekOnWord: boolean,
  currentFlowCombo: number,
  targetDb: NaharaDatabase = db
): Promise<void> {
  const unique = Array.from(new Set(rawLetters.map(normalizeToBaseHijaiyah)));
  const now = Date.now();
  let earnedGoldenLantern = false;

  for (const letter of unique) {
    const existing = await targetDb.letterStats.get(letter);
    const nextStreak = (existing?.zeroPeekStreak ?? 0) + 1;
    let nextLevel: LanternLevel = Math.max(2, existing?.lanternLevel ?? 0) as LanternLevel;
    if (nextStreak >= 3) {
      nextLevel = 3;
      earnedGoldenLantern = true;
    }

    await targetDb.letterStats.put({
      letter,
      lanternLevel: nextLevel,
      peekCount: existing?.peekCount ?? 0,
      mistakeCount: existing?.mistakeCount ?? 0,
      correctCount: (existing?.correctCount ?? 0) + 1,
      zeroPeekStreak: nextStreak,
      lastPracticedAt: now,
    });
  }

  const profile = (await targetDb.userProfile.get('profile')) ?? createDefaultProfile();
  const badges = new Set(profile.badges);
  if (hadPriorPeekOnWord) {
    badges.add('pejuang_nahara');
  }
  if (earnedGoldenLantern) {
    badges.add('lentera_emas_pertama');
  }

  await targetDb.userProfile.put({
    ...profile,
    bestNaharaFlowCombo: Math.max(profile.bestNaharaFlowCombo, currentFlowCombo),
    badges: Array.from(badges),
  });
}

export async function recordDailyActivity(
  now = new Date(),
  targetDb: NaharaDatabase = db
): Promise<UserProfile> {
  const today = formatLocalDate(now);
  const weekKey = getIsoWeekKey(now);
  const profile = (await targetDb.userProfile.get('profile')) ?? createDefaultProfile(now);

  let freezes =
    profile.lastFreezeResetWeek !== weekKey ? 2 : profile.graceFreezesRemaining;
  let streak = profile.streakDays;
  let todayCount = profile.todayExercisesCompleted;

  if (!profile.lastActiveDate) {
    streak = 1;
    todayCount = 1;
  } else if (profile.lastActiveDate === today) {
    todayCount += 1;
  } else {
    const gap = daysBetween(profile.lastActiveDate, today);
    const missedDays = gap - 1;
    if (gap === 1) {
      streak += 1;
    } else if (missedDays > 0 && missedDays <= freezes) {
      // Jeda Tenang (Grace Freeze) melindungi streak saat pengguna uzur/sakit/sibuk!
      freezes -= missedDays;
      streak += 1;
    } else {
      streak = 1;
    }
    todayCount = 1;
  }

  const activeSet = new Set(profile.monthlyActiveDates);
  activeSet.add(today);

  const updated: UserProfile = {
    ...profile,
    streakDays: streak,
    lastActiveDate: today,
    monthlyActiveDates: Array.from(activeSet).slice(-60),
    graceFreezesRemaining: freezes,
    lastFreezeResetWeek: weekKey,
    todayExercisesCompleted: todayCount,
  };

  await targetDb.userProfile.put(updated);
  return updated;
}

export async function completeUnitBossStage(
  unit: LessonUnit,
  scorePercent: number,
  avgResponseMs: number,
  now = new Date(),
  targetDb: NaharaDatabase = db
): Promise<void> {
  const prev = await targetDb.lessonProgress.get(unit.id);
  await targetDb.lessonProgress.put({
    lessonId: unit.id,
    completed: true,
    sealEarned: true,
    bestScore: Math.max(prev?.bestScore ?? 0, scorePercent),
    avgResponseMs:
      prev?.avgResponseMs && prev.avgResponseMs > 0
        ? Math.min(prev.avgResponseMs, avgResponseMs)
        : avgResponseMs,
    updatedAt: now.getTime(),
  });

  // Nyalakan lentera huruf pada unit ini (dan buka redup huruf unit berikutnya)
  const lettersToPromote = new Set<string>(unit.newLetters);
  unit.words.forEach((w) =>
    w.parts.forEach((p) => lettersToPromote.add(normalizeToBaseHijaiyah(p.letter)))
  );

  for (const letter of lettersToPromote) {
    const stat = await targetDb.letterStats.get(letter);
    const targetLevel: LanternLevel = scorePercent >= 95 ? 3 : 2;
    await targetDb.letterStats.put({
      letter,
      lanternLevel: Math.max(stat?.lanternLevel ?? 0, targetLevel) as LanternLevel,
      peekCount: stat?.peekCount ?? 0,
      mistakeCount: stat?.mistakeCount ?? 0,
      correctCount: (stat?.correctCount ?? 0) + 2,
      zeroPeekStreak: (stat?.zeroPeekStreak ?? 0) + 1,
      lastPracticedAt: now.getTime(),
    });
  }

  // Simpan kata asli Al-Qur'an yang berhasil di-unlock
  for (const qWord of unit.unlockedQuranWords) {
    const existing = await targetDb.unlockedQuranWords.get(qWord.wordArabic);
    if (!existing) {
      await targetDb.unlockedQuranWords.put({
        ...qWord,
        unlockedAt: now.getTime(),
      });
    }
  }

  const updatedProfile = await recordDailyActivity(now, targetDb);
  const badges = new Set(updatedProfile.badges);
  if (unit.unitNumber === 11) badges.add('pembuka_al_fatihah');
  if (unit.unitNumber === 12) badges.add('penakluk_nuhiha');
  if (badges.size !== updatedProfile.badges.length) {
    await targetDb.userProfile.put({ ...updatedProfile, badges: Array.from(badges) });
  }
}

export function getWeakLettersForRescue(stats: LetterStat[], limit = 4): LetterStat[] {
  return stats
    .map((s) => ({
      stat: s,
      doubtScore: s.mistakeCount * 2 + s.peekCount - Math.floor(s.zeroPeekStreak / 2),
    }))
    .filter((item) => item.doubtScore > 0)
    .sort((a, b) => b.doubtScore - a.doubtScore)
    .slice(0, limit)
    .map((item) => item.stat);
}

export async function completeRescueQuest(
  rescuedLetters: string[],
  targetDb: NaharaDatabase = db
): Promise<void> {
  const now = Date.now();
  for (const raw of rescuedLetters) {
    const letter = normalizeToBaseHijaiyah(raw);
    const stat = await targetDb.letterStats.get(letter);
    if (!stat) continue;
    await targetDb.letterStats.put({
      ...stat,
      lanternLevel: Math.max(2, stat.lanternLevel) as LanternLevel,
      peekCount: Math.max(0, stat.peekCount - 2),
      mistakeCount: Math.max(0, stat.mistakeCount - 1),
      correctCount: stat.correctCount + 2,
      zeroPeekStreak: stat.zeroPeekStreak + 2,
      lastPracticedAt: now,
    });
  }
  await recordDailyActivity(new Date(), targetDb);
}

export async function updateDisplayPreferences(
  prefs: Partial<{
    arabicFontScale: ArabicFontScale;
    palette: ThemePalette;
    colorScheme: ColorSchemePreference;
    dailyGoalMinutes: 3 | 5 | 10;
  }>,
  targetDb: NaharaDatabase = db
): Promise<void> {
  const profile = (await targetDb.userProfile.get('profile')) ?? createDefaultProfile();
  const next = { ...profile, ...prefs };
  await targetDb.userProfile.put(next);

  if (typeof document !== 'undefined') {
    if (prefs.palette) {
      document.documentElement.dataset.palette = prefs.palette;
      try {
        localStorage.setItem('nahara-palette', prefs.palette);
      } catch {}
    }
    if (prefs.arabicFontScale) {
      document.documentElement.dataset.arabicScale = prefs.arabicFontScale;
      try {
        localStorage.setItem('nahara-arabic-scale', prefs.arabicFontScale);
      } catch {}
    }
    if (prefs.colorScheme) {
      const meta = document.querySelector('meta[name="color-scheme"]') as HTMLMetaElement | null;
      if (meta) {
        meta.content = prefs.colorScheme === 'system' ? 'light dark' : prefs.colorScheme;
      }
      try {
        if (prefs.colorScheme === 'system') {
          localStorage.removeItem('color-scheme');
        } else {
          localStorage.setItem('color-scheme', prefs.colorScheme);
        }
      } catch {}
    }
  }
}

export async function saveVoiceAttemptRecord(
  lessonId: string,
  wordArabic: string,
  audioBlob: Blob,
  durationMs: number,
  aiEvaluated: boolean,
  targetDb: NaharaDatabase = db
): Promise<void> {
  await targetDb.voiceAttempts.add({
    lessonId,
    wordArabic,
    audioBlob,
    mimeType: audioBlob.type || 'audio/wav',
    durationMs,
    aiSyncStatus: aiEvaluated ? 'evaluated' : 'queued_for_ai',
    createdAt: Date.now(),
  });
}
