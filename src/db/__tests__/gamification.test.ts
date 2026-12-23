import { beforeEach, describe, expect, it } from 'vitest';
import { LESSONS_MVP1 } from '../../data/lessonsMvp1';
import { createNaharaDb, type NaharaDatabase } from '../database';
import {
  completeUnitBossStage,
  ensureInitialDatabase,
  getWeakLettersForRescue,
  recordDailyActivity,
  recordLetterPeek,
  recordWordZeroPeekRead,
} from '../gamificationActions';

describe('Gamifikasi Nahara: 28 Lentera, Huruf Ragu, Kata Qur\'an, & Jeda Tenang', () => {
  let testDb: NaharaDatabase;

  beforeEach(async () => {
    testDb = createNaharaDb(`NaharaTest_${Date.now()}_${Math.random()}`);
    await ensureInitialDatabase(testDb);
  });

  it('menaikkan Lentera ke Emas (level 3) saat 3x Zero-Peek & memberi lencana Pejuang saat bangkit dari peek', async () => {
    await recordLetterPeek('ب', testDb);
    const afterPeek = await testDb.letterStats.get('ب');
    expect(afterPeek?.peekCount).toBe(1);

    await recordWordZeroPeekRead(['ب', 'ت'], true, 1, testDb);
    await recordWordZeroPeekRead(['ب', 'ت'], false, 2, testDb);
    await recordWordZeroPeekRead(['ب', 'ت'], false, 3, testDb);

    const ba = await testDb.letterStats.get('ب');
    expect(ba?.lanternLevel).toBe(3);

    const profile = await testDb.userProfile.get('profile');
    expect(profile?.badges).toContain('pejuang_nahara');
    expect(profile?.badges).toContain('lentera_emas_pertama');
    expect(profile?.bestNaharaFlowCombo).toBe(3);
  });

  it('memilih huruf yang sering di-peek ke dalam daftar Misi 90 Detik Huruf Ragu', async () => {
    await recordLetterPeek('ع', testDb);
    await recordLetterPeek('ع', testDb);
    await recordLetterPeek('خ', testDb);

    const allStats = await testDb.letterStats.toArray();
    const weak = getWeakLettersForRescue(allStats, 3);
    expect(weak.map((w) => w.letter)).toEqual(['ع', 'خ']);
  });

  it('membuka Kata Asli Al-Qur\'an saat lulus Boss Stage & melindungi Streak dengan Jeda Tenang', async () => {
    const unit4 = LESSONS_MVP1[3]; // Unit 4: أَخَذَ & خَرَجَ
    const day1 = new Date('2026-12-20T08:00:00');
    await completeUnitBossStage(unit4, 100, 1800, day1, testDb);

    const unlocked = await testDb.unlockedQuranWords.toArray();
    expect(unlocked.map((u) => u.wordArabic)).toContain('أَخَذَ');

    let profile = await testDb.userProfile.get('profile');
    expect(profile?.streakDays).toBe(1);

    // Absen tanggal 21 Desember (uzur/sibuk 1 hari), aktif lagi tanggal 22 Desember
    const day3 = new Date('2026-12-22T08:00:00');
    profile = await recordDailyActivity(day3, testDb);
    expect(profile.streakDays).toBe(2);
    expect(profile.graceFreezesRemaining).toBe(1);
  });
});
