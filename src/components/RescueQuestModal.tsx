import { useMemo, useState } from 'react';
import { CheckCircle2, Sparkles, Volume2, X } from 'lucide-react';
import { HIJAIYAH_BY_CHAR, HIJAIYAH_LETTERS } from '../data/hijaiyah';
import type { LetterStat } from '../db/database';
import { completeRescueQuest } from '../db/gamificationActions';
import { playArabicAudio } from '../lib/audioEngine';
import { shuffleArray } from '../lib/shuffle';

interface Props {
  weakLetters: LetterStat[];
  onClose: () => void;
}

export function RescueQuestModal({ weakLetters, onClose }: Props) {
  const questions = useMemo(() => {
    return weakLetters.map((ws) => {
      const target = HIJAIYAH_BY_CHAR.get(ws.letter) ?? HIJAIYAH_LETTERS[0];
      const pool = HIJAIYAH_LETTERS.filter(
        (h) => h.letter !== target.letter && target.confusableWith.includes(h.letter)
      );
      const extras = HIJAIYAH_LETTERS.filter(
        (h) => h.letter !== target.letter && !target.confusableWith.includes(h.letter)
      );
      const distractors = [...pool, ...extras].slice(0, 3);
      const choices = shuffleArray([target, ...distractors]);
      return { target, choices };
    });
  }, [weakLetters]);

  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  if (questions.length === 0) return null;
  const current = questions[idx];

  const handleChoose = async (letter: string) => {
    setPicked(letter);
    const info = HIJAIYAH_BY_CHAR.get(letter);
    if (info) playArabicAudio(info.audioSrc, info.letter, 1);

    if (letter === current.target.letter) {
      setTimeout(async () => {
        if (idx + 1 >= questions.length) {
          await completeRescueQuest(weakLetters.map((w) => w.letter));
          setDone(true);
        } else {
          setPicked(null);
          setIdx((i) => i + 1);
        }
      }, 650);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl p-5 bg-[var(--nh-surface)] border border-[var(--nh-border)] shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[var(--nh-lantern-soft)] text-[var(--nh-lantern)] inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            Misi 90 Detik • Penyelamatan Huruf Ragu
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Misi"
            className="min-w-[40px] min-h-[40px] rounded-xl border border-[var(--nh-border)] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {done ? (
          <div className="text-center py-4 space-y-3">
            <CheckCircle2 className="w-12 h-12 text-[var(--nh-brand)] mx-auto" />
            <h2 className="text-lg font-bold">Lentera Huruf Berhasil Diperkuat!</h2>
            <p className="text-xs text-[var(--nh-muted)]">
              Huruf yang tadinya sering membuat ragu kini makin melekat di ingatan visual Anda.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[46px] rounded-xl bg-[var(--nh-brand)] text-[var(--nh-brand-fg)] font-bold text-sm"
            >
              Selesai & Kembali
            </button>
          </div>
        ) : (
          <>
            <div className="space-y-1">
              <div className="text-xs text-[var(--nh-muted)]">
                Huruf {idx + 1} dari {questions.length}
              </div>
              <h2 className="text-base font-bold">
                Manakah bentuk sambung tengah untuk huruf{' '}
                <span className="text-[var(--nh-brand)]">{current.target.name}</span>?
              </h2>
              <p className="text-xs text-[var(--nh-muted)]">{current.target.makhrajTip}</p>
            </div>

            <button
              type="button"
              onClick={() =>
                playArabicAudio(current.target.audioSrc, current.target.letter, 1)
              }
              className="w-full min-h-[44px] rounded-xl bg-[var(--nh-surface-alt)] border border-[var(--nh-border)] text-xs font-semibold inline-flex items-center justify-center gap-2"
            >
              <Volume2 className="w-4 h-4 text-[var(--nh-brand)]" />
              Putar Suara Huruf {current.target.name}
            </button>

            <div dir="rtl" className="grid grid-cols-2 gap-3">
              {current.choices.map((ch) => {
                const isSelected = picked === ch.letter;
                const isRight = ch.letter === current.target.letter;
                let style = 'border-[var(--nh-border)] bg-[var(--nh-surface)]';
                if (isSelected && isRight) {
                  style = 'border-[var(--nh-brand)] bg-[var(--nh-brand-soft)]';
                } else if (isSelected && !isRight) {
                  style = 'border-red-500 bg-red-500/10';
                }
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => handleChoose(ch.letter)}
                    className={`min-h-[76px] rounded-xl border-2 p-3 flex flex-col items-center justify-center transition-transform active:scale-95 ${style}`}
                  >
                    <span lang="ar" className="font-quran text-4xl leading-none">
                      {ch.forms.medial}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
