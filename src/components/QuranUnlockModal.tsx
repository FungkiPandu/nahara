import { Award, ArrowRight, Sparkles, Volume2 } from 'lucide-react';
import type { LessonUnit } from '../types/curriculum';
import { playArabicAudio } from '../lib/audioEngine';

interface Props {
  unit: LessonUnit;
  scorePercent: number;
  onContinue: () => void;
}

export function QuranUnlockModal({ unit, scorePercent, onContinue }: Props) {
  const isFinalUnit = unit.unitNumber === 12;

  return (
    <div className="rounded-2xl p-5 sm:p-6 border-2 border-[var(--nh-lantern)] bg-[var(--nh-surface)] shadow-xl space-y-5">
      <div className="flex flex-col items-center text-center space-y-2">
        <div className="w-14 h-14 rounded-2xl bg-[var(--nh-lantern-soft)] text-[var(--nh-lantern)] flex items-center justify-center">
          <Award className="w-8 h-8" />
        </div>
        <span className="text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-[var(--nh-lantern-soft)] text-[var(--nh-lantern)]">
          Segel Kelancaran Unit {unit.unitNumber} Terbuka • Skor {scorePercent}%
        </span>
        <h2 className="text-xl sm:text-2xl font-bold">
          Alhamdulillah! Kata Asli Al-Qur'an Resmi Anda Kuasai
        </h2>
        <p className="text-sm text-[var(--nh-muted)] max-w-md">
          Anda baru saja membaca kata berikut dengan tulisan Mushaf polos tanpa bantuan warna maupun Latin. Lihat bagaimana kata tersebut hidup di dalam ayat Al-Qur'an:
        </p>
      </div>

      <div className="space-y-3">
        {unit.unlockedQuranWords.map((q) => (
          <div
            key={q.wordArabic}
            className="rounded-xl p-4 border border-[var(--nh-border)] bg-[var(--nh-surface-alt)] space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[var(--nh-surface)] border border-[var(--nh-border)]">
                {q.surahName}: {q.ayahNumber}
              </span>
              <button
                type="button"
                onClick={() => playArabicAudio(q.audioSrc, q.wordArabic, 1)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--nh-brand)] text-[var(--nh-brand-fg)]"
              >
                <Volume2 className="w-3.5 h-3.5" />
                Dengar Qari ({q.wordArabic})
              </button>
            </div>

            <div
              dir="rtl"
              lang="ar"
              className="font-quran text-3xl sm:text-4xl leading-relaxed text-center py-2"
            >
              <span className="opacity-70">{q.snippetBefore}</span>
              <span className="px-2.5 py-0.5 mx-1 rounded-xl bg-[var(--nh-lantern-soft)] text-[var(--nh-lantern)] font-bold border border-[var(--nh-lantern)]">
                {q.snippetHighlight}
              </span>
              <span className="opacity-70">{q.snippetAfter}</span>
            </div>

            <p className="text-xs text-center text-[var(--nh-muted)]">
              Makna kata <strong className="text-[var(--nh-fg)]">{q.wordArabic}</strong>:{' '}
              {q.translationHint}
            </p>
          </div>
        ))}
      </div>

      {isFinalUnit && (
        <div className="rounded-xl p-4 border border-[var(--nh-brand)] bg-[var(--nh-brand-soft)] space-y-1.5">
          <div className="flex items-center gap-2 font-bold text-sm">
            <Sparkles className="w-4 h-4 text-[var(--nh-brand)]" />
            Jembatan Menuju Tahap 2: Tajwid Praktis & Cara Berhenti (Waqaf)
          </div>
          <p className="text-xs leading-relaxed">
            Selamat! Anda telah menuntaskan seluruh 12 Unit Fondasi Nahara (28 huruf sambung, 3 harakat, bentuk spesial, dan disiplin panjang-pendek Mad Asli). Pada <strong>Tahap 2</strong> berikutnya, Anda siap mempelajari cara mematikan huruf (<em>Sukun & Qalqalah</em>), huruf ganda (<em>Tasydid & Dengung</em>), serta aturan berhenti bernapas di ujung ayat (<em>Waqaf</em>).
          </p>
        </div>
      )}

      <button
        type="button"
        onClick={onContinue}
        className="w-full min-h-[50px] rounded-xl bg-[var(--nh-brand)] text-[var(--nh-brand-fg)] font-bold text-sm inline-flex items-center justify-center gap-2 shadow-sm active:scale-[0.99]"
      >
        Kembali ke Peta Belajar Nahara
        <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  );
}
