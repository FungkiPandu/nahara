import { useState } from 'react';
import {
  Award,
  BookMarked,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  FastForward,
  Lock,
  Play,
  ShieldAlert,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { LESSONS_MVP1 } from '../data/lessonsMvp1';
import type {
  LessonProgress,
  LetterStat,
  UnlockedQuranWord,
  UserProfile,
} from '../db/database';
import { getWeakLettersForRescue } from '../db/gamificationActions';
import { playArabicAudio } from '../lib/audioEngine';
import type { LessonUnit } from '../types/curriculum';
import { HijaiyahLanternGrid } from './HijaiyahLanternGrid';

interface Props {
  progressList: LessonProgress[];
  letterStats: LetterStat[];
  unlockedWords: UnlockedQuranWord[];
  profile: UserProfile;
  onStartUnit: (unit: LessonUnit, startAtBoss?: boolean) => void;
  onStartRescueQuest: () => void;
}

const BADGE_NAMES: Record<string, string> = {
  pejuang_nahara: '🏅 Pejuang Nahara (Gigih Mengulang)',
  lentera_emas_pertama: '✦ Lentera Emas Pertama',
  pembuka_al_fatihah: '📖 Pembuka Kata Al-Fatihah',
  penakluk_nuhiha: '🌊 Penakluk 3-Mad Nuhiha',
};

export function LearningPath({
  progressList,
  letterStats,
  unlockedWords,
  profile,
  onStartUnit,
  onStartRescueQuest,
}: Props) {
  const [showAllWords, setShowAllWords] = useState(false);

  const progressMap = new Map(progressList.map((p) => [p.lessonId, p]));
  const completedCount = LESSONS_MVP1.filter((u) => progressMap.get(u.id)?.completed).length;
  const nextUnit =
    LESSONS_MVP1.find((u) => !progressMap.get(u.id)?.completed) ??
    LESSONS_MVP1[LESSONS_MVP1.length - 1];

  const weakLetters = getWeakLettersForRescue(letterStats, 4);

  const modules: Array<{ code: '1A' | '1B' | '1C'; heading: string; desc: string }> = [
    {
      code: '1A',
      heading: 'Modul 1A • 28 Huruf Sambung & Disiplin 1 Ketuk',
      desc: 'Mengenal perubahan bentuk huruf berdasarkan keluarga bentuk tanpa bocoran huruf asing.',
    },
    {
      code: '1B',
      heading: 'Modul 1B • Kelincahan 3 Vokal Pendek (a - i - u)',
      desc: 'Melatih transisi Fathah, Kasrah, dan Dhammah tetap tegas 1 ketukan.',
    },
    {
      code: '1C',
      heading: 'Modul 1C • Disiplin Panjang-Pendek (1 vs 2 Ketuk Mad Asli)',
      desc: 'Membedakan huruf pendek 1 ketuk dengan ayunan Mad Thabi\'i 2 ketuk & Fathah Berdiri.',
    },
  ];

  return (
    <div className="space-y-5">
      {/* Kartu Utama Lanjut Belajar */}
      <section className="rounded-2xl p-5 sm:p-6 border border-[var(--nh-brand)] bg-[var(--nh-surface)] shadow-sm space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[var(--nh-brand-soft)] text-[var(--nh-brand)]">
              Progres Fondasi: {completedCount}/12 Unit Lulus
            </span>
            <h1 className="text-xl sm:text-2xl font-bold pt-1">
              {completedCount === 0
                ? 'Mulai Mengalirkan Bacaan Pertama Anda'
                : completedCount === 12
                  ? 'Alhamdulillah, Seluruh 12 Unit Tahap 1 Tuntas!'
                  : `Lanjutkan Unit ${nextUnit.unitNumber}: ${nextUnit.title}`}
            </h1>
            <p className="text-xs sm:text-sm text-[var(--nh-muted)] max-w-xl">
              {nextUnit.subtitle}
            </p>
          </div>

          <div className="rounded-xl px-3.5 py-2.5 bg-[var(--nh-surface-alt)] border border-[var(--nh-border)] text-xs space-y-0.5">
            <div className="font-bold">
              Target Harian: {profile.dailyGoalMinutes} menit
            </div>
            <div className="text-[var(--nh-muted)]">
              Jeda Tenang tersisa: <strong>{profile.graceFreezesRemaining}x</strong> minggu ini
            </div>
            {profile.bestNaharaFlowCombo > 0 && (
              <div className="text-[var(--nh-brand)] font-semibold">
                Rekor Aliran: 🌊 {profile.bestNaharaFlowCombo}x beruntun
              </div>
            )}
          </div>
        </div>

        {profile.badges.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {profile.badges.map((b) => (
              <span
                key={b}
                className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[var(--nh-lantern-soft)] text-[var(--nh-lantern)]"
              >
                {BADGE_NAMES[b] ?? b}
              </span>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => onStartUnit(nextUnit, false)}
          className="w-full sm:w-auto min-h-[52px] px-6 py-3 rounded-xl bg-[var(--nh-brand)] text-[var(--nh-brand-fg)] font-bold text-sm inline-flex items-center justify-center gap-2.5 shadow-sm active:scale-[0.99]"
        >
          <Play className="w-5 h-5" />
          {completedCount === 12
            ? `Ulangi Latihan Unit ${nextUnit.unitNumber}`
            : `Lanjut Belajar Unit ${nextUnit.unitNumber}`}
        </button>
      </section>

      {/* Kartu Misi 90 Detik Huruf Ragu (Dinamis dari Statistik Tap-to-Peek / Salah Kuis) */}
      {weakLetters.length > 0 && (
        <section className="rounded-2xl p-4 sm:p-5 border-2 border-[var(--nh-lantern)] bg-[var(--nh-lantern-soft)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--nh-lantern)] flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4" />
              Misi 90 Detik • Penguatan Huruf yang Masih Ragu
            </div>
            <p className="text-xs text-[var(--nh-fg)]">
              Aplikasi mencatat ada {weakLetters.length} huruf yang sempat diintip/tertukar:{' '}
              <span dir="rtl" lang="ar" className="font-quran text-xl font-bold px-1">
                {weakLetters.map((w) => w.letter).join(' • ')}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onStartRescueQuest}
            className="shrink-0 min-h-[46px] px-4 py-2 rounded-xl bg-[var(--nh-lantern)] text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 shadow-xs"
          >
            <Sparkles className="w-4 h-4" />
            Taklukkan Sekarang
          </button>
        </section>
      )}

      {/* Taman 28 Lentera Hijaiyah */}
      <HijaiyahLanternGrid letterStats={letterStats} />

      {/* Koleksi Kata Asli Al-Qur'an yang Sudah Terbuka */}
      {unlockedWords.length > 0 && (
        <section className="rounded-2xl p-4 sm:p-5 border border-[var(--nh-border)] bg-[var(--nh-surface)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold flex items-center gap-2">
                <BookMarked className="w-4 h-4 text-[var(--nh-brand)]" />
                Koleksi Kata Asli Al-Qur'an Saya ({unlockedWords.length} Kata)
              </h2>
              <p className="text-xs text-[var(--nh-muted)]">
                Kata-kata Al-Qur'an yang sudah resmi Anda baca tanpa bantuan warna maupun Latin.
              </p>
            </div>
            {unlockedWords.length > 4 && (
              <button
                type="button"
                onClick={() => setShowAllWords((v) => !v)}
                className="text-xs font-bold text-[var(--nh-brand)] inline-flex items-center gap-1"
              >
                {showAllWords ? 'Ringkas' : 'Lihat Semua'}
                {showAllWords ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {(showAllWords ? unlockedWords : unlockedWords.slice(0, 4)).map((w) => (
              <button
                key={w.wordArabic}
                type="button"
                onClick={() => playArabicAudio(w.audioSrc, w.wordArabic, 1)}
                className="p-3 rounded-xl border border-[var(--nh-border)] bg-[var(--nh-surface-alt)] hover:border-[var(--nh-brand)] text-center space-y-1 transition-colors"
              >
                <span dir="rtl" lang="ar" className="font-quran text-3xl block leading-snug">
                  {w.wordArabic}
                </span>
                <span className="text-[11px] font-bold text-[var(--nh-brand)] block">
                  {w.surahName}: {w.ayahNumber}
                </span>
                <span className="text-[11px] text-[var(--nh-muted)] flex items-center justify-center gap-1">
                  <Volume2 className="w-3 h-3" /> Putar Qari
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Peta 12 Unit Mikro (Modul 1A, 1B, 1C) */}
      <div className="space-y-5">
        {modules.map((mod) => {
          const units = LESSONS_MVP1.filter((u) => u.moduleCode === mod.code);
          return (
            <section
              key={mod.code}
              className="rounded-2xl p-4 sm:p-5 border border-[var(--nh-border)] bg-[var(--nh-surface)] space-y-3.5"
            >
              <div>
                <h2 className="text-base font-bold">{mod.heading}</h2>
                <p className="text-xs text-[var(--nh-muted)]">{mod.desc}</p>
              </div>

              <div className="space-y-2.5">
                {units.map((unit) => {
                  const prog = progressMap.get(unit.id);
                  const isDone = Boolean(prog?.completed);
                  const isNext = unit.id === nextUnit.id && !isDone;

                  return (
                    <div
                      key={unit.id}
                      className={`rounded-xl p-3.5 border transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isNext
                          ? 'border-2 border-[var(--nh-brand)] bg-[var(--nh-brand-soft)]/40'
                          : isDone
                            ? 'border-[var(--nh-border)] bg-[var(--nh-surface-alt)]/60'
                            : 'border-[var(--nh-border)] bg-[var(--nh-surface)]'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-[var(--nh-surface-alt)] border border-[var(--nh-border)]">
                            Unit {unit.unitNumber}
                          </span>
                          <h3 className="text-sm font-bold">{unit.title}</h3>
                          {isDone && (
                            <span className="inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full bg-[var(--nh-lantern-soft)] text-[var(--nh-lantern)]">
                              <Award className="w-3.5 h-3.5" />
                              Segel {prog?.bestScore}%
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[var(--nh-muted)]">{unit.subtitle}</p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onStartUnit(unit, false)}
                          className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${
                            isDone
                              ? 'border border-[var(--nh-border)] bg-[var(--nh-surface)]'
                              : 'bg-[var(--nh-brand)] text-[var(--nh-brand-fg)]'
                          }`}
                        >
                          {isDone ? (
                            <>
                              <CheckCircle2 className="w-4 h-4 text-[var(--nh-brand)]" />
                              Ulangi
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5" />
                              Belajar
                            </>
                          )}
                        </button>

                        {!isDone && (
                          <button
                            type="button"
                            onClick={() => onStartUnit(unit, true)}
                            title="Sudah menguasai materi ini? Langsung uji Boss Stage untuk loncat unit"
                            className="min-h-[42px] px-3 py-2 rounded-xl border border-[var(--nh-border)] bg-[var(--nh-surface-alt)] text-xs font-semibold inline-flex items-center gap-1 text-[var(--nh-muted)] hover:text-[var(--nh-fg)]"
                          >
                            <FastForward className="w-3.5 h-3.5" />
                            Tes Loncat
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* Pratinjau Roadmap Tahap 2 & Tahap 3 */}
      <section className="rounded-2xl p-4 sm:p-5 border border-dashed border-[var(--nh-border)] bg-[var(--nh-surface-alt)]/60 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold">
          <Compass className="w-4 h-4 text-[var(--nh-brand)]" />
          Peta Perjalanan Nahara Berikutnya
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl p-3.5 bg-[var(--nh-surface)] border border-[var(--nh-border)] space-y-1 opacity-85">
            <div className="font-bold flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[var(--nh-muted)]" />
              Tahap 2 • Tajwid Praktis & Seni Berhenti (Waqaf)
            </div>
            <p className="text-[var(--nh-muted)]">
              10 Unit lanjutan: Tanwin, Sukun & pantulan Qalqalah, Tasydid & tahan dengung, Alif-Lam, Mad 4–6 ketukan, serta penggalan napas ayat panjang.
            </p>
          </div>
          <div className="rounded-xl p-3.5 bg-[var(--nh-surface)] border border-[var(--nh-border)] space-y-1 opacity-85">
            <div className="font-bold flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[var(--nh-muted)]" />
              Tahap 3 • Klinik Al-Fatihah, Juz 'Amma & Mushaf AI
            </div>
            <p className="text-[var(--nh-muted)]">
              Praktik membaca surah utuh dari Al-Fatihah & Juz 'Amma, pengenalan ayat-ayat Gharib, serta pendampingan simak halaman penuh.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
