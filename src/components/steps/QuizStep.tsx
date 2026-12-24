import { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Volume2 } from 'lucide-react';
import { recordLetterMistake } from '../../db/gamificationActions';
import { playArabicAudio } from '../../lib/audioEngine';
import { shuffleArray } from '../../lib/shuffle';
import type { LessonUnit } from '../../types/curriculum';

interface Props {
  unit: LessonUnit;
  onNext: () => void;
}

export function QuizStep({ unit, onNext }: Props) {
  const questions = useMemo(() => {
    return unit.words.slice(0, 3).map((target, idx) => {
      const others = shuffleArray(unit.words.filter((w) => w.id !== target.id));
      const choices = shuffleArray([target, ...others.slice(0, 3)]);
      const brokenPrompt = target.parts
        .map((p) => `${p.letter}${p.harakat}${p.madLetter ?? ''}`)
        .join(' + ');
      return {
        target,
        choices,
        mode: idx % 2 === 0 ? ('broken_to_connected' as const) : ('audio_to_word' as const),
        brokenPrompt,
      };
    });
  }, [unit]);

  const [qIdx, setQIdx] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isCorrectPick, setIsCorrectPick] = useState<boolean | null>(null);

  const current = questions[qIdx];
  if (!current) return null;

  const handleSelect = (choiceId: string) => {
    if (isCorrectPick === true) return;
    setSelectedId(choiceId);
    const chosen = current.choices.find((c) => c.id === choiceId);
    if (chosen) {
      playArabicAudio(chosen.audioSrc, chosen.arabic, 1);
    }

    if (choiceId === current.target.id) {
      setIsCorrectPick(true);
    } else {
      setIsCorrectPick(false);
      recordLetterMistake(current.target.parts.map((p) => p.letter)).catch(() => {});
    }
  };

  const handleAdvance = () => {
    if (qIdx + 1 < questions.length) {
      setQIdx((i) => i + 1);
      setSelectedId(null);
      setIsCorrectPick(null);
    } else {
      onNext();
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl p-5 border border-[var(--nh-border)] bg-[var(--nh-surface)] space-y-4">
        <div className="flex items-center justify-between text-xs text-[var(--nh-muted)]">
          <span>
            Pemantapan {qIdx + 1} dari {questions.length}
          </span>
          <span>Pemanasan sebelum Tantangan Mushaf Polos</span>
        </div>

        {current.mode === 'broken_to_connected' ? (
          <div className="text-center space-y-2 py-2">
            <p className="text-sm font-bold">
              Jika huruf-huruf lepas berikut disambung, manakah tulisan yang benar?
            </p>
            <div
              dir="rtl"
              lang="ar"
              className="font-quran arabic-tile-text py-3 px-4 rounded-xl bg-[var(--nh-surface-alt)] border border-[var(--nh-border)] inline-block"
            >
              {current.brokenPrompt}
            </div>
          </div>
        ) : (
          <div className="text-center space-y-3 py-2">
            <p className="text-sm font-bold">
              Dengarkan suara berikut, lalu pilih tulisan sambung yang cocok:
            </p>
            <button
              type="button"
              onClick={() =>
                playArabicAudio(current.target.audioSrc, current.target.arabic, 1)
              }
              className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[var(--nh-brand)] text-[var(--nh-brand-fg)] text-xs font-bold inline-flex items-center gap-2"
            >
              <Volume2 className="w-5 h-5" />
              Putar Suara Soal
            </button>
          </div>
        )}

        <div dir="rtl" className="grid grid-cols-2 gap-3">
          {current.choices.map((ch) => {
            const picked = selectedId === ch.id;
            const right = ch.id === current.target.id;
            let borderCls = 'border-[var(--nh-border)] bg-[var(--nh-surface-alt)]';
            if (picked && right) {
              borderCls = 'border-[var(--nh-brand)] bg-[var(--nh-brand-soft)]';
            } else if (picked && !right) {
              borderCls = 'border-red-500 bg-red-500/10';
            }
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => handleSelect(ch.id)}
                className={`min-h-[84px] rounded-2xl border-2 p-3 flex items-center justify-center transition-transform active:scale-95 ${borderCls}`}
              >
                <span lang="ar" className="font-quran arabic-tile-text leading-none">
                  {ch.arabic}
                </span>
              </button>
            );
          })}
        </div>

        {isCorrectPick === false && (
          <p className="text-xs text-center text-red-600 dark:text-red-300 font-medium">
            Belum tepat — perhatikan kembali jumlah/letak titik dan harakatnya, lalu pilih lagi.
          </p>
        )}

        {isCorrectPick === true && (
          <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-[var(--nh-brand)]">
            <CheckCircle2 className="w-4 h-4" />
            Tepat sekali! ({current.target.latinFull})
          </div>
        )}
      </div>

      {isCorrectPick === true && (
        <button
          type="button"
          onClick={handleAdvance}
          className="w-full min-h-[50px] rounded-xl bg-[var(--nh-brand)] text-[var(--nh-brand-fg)] font-bold text-sm inline-flex items-center justify-center gap-2 shadow-sm"
        >
          {qIdx + 1 < questions.length
            ? 'Soal Pemantapan Berikutnya'
            : 'Masuk Boss Stage: Tantangan Mushaf Polos'}
          <ArrowRight className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
