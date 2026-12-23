import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Flame, RotateCcw, Volume2 } from 'lucide-react';
import { recordLetterPeek, recordWordZeroPeekRead } from '../../db/gamificationActions';
import { buildConnectedSegments } from '../../lib/arabicConnector';
import { playArabicAudio, speakSyllableFallback } from '../../lib/audioEngine';
import type { LessonUnit } from '../../types/curriculum';

interface Props {
  unit: LessonUnit;
  onNext: () => void;
}

export function TapToPeekStep({ unit, onNext }: Props) {
  const [wordIdx, setWordIdx] = useState(0);
  const [peekedSegIdx, setPeekedSegIdx] = useState<number | null>(null);
  const [peekedThisAttempt, setPeekedThisAttempt] = useState(false);
  const [hadPriorPeekOnWord, setHadPriorPeekOnWord] = useState(false);
  const [flowCombo, setFlowCombo] = useState(0);
  const [earnedWarriorToast, setEarnedWarriorToast] = useState(false);

  const peekTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const word = unit.words[wordIdx] ?? unit.words[0];
  const segments = buildConnectedSegments(word.parts);

  useEffect(() => {
    return () => {
      if (peekTimerRef.current) clearTimeout(peekTimerRef.current);
    };
  }, []);

  const handlePeekSegment = (segIdx: number) => {
    if (peekTimerRef.current) clearTimeout(peekTimerRef.current);
    const seg = segments[segIdx];
    setPeekedSegIdx(segIdx);
    setPeekedThisAttempt(true);
    setHadPriorPeekOnWord(true);
    setFlowCombo(0);

    speakSyllableFallback(seg.isolatedForm, 1);
    recordLetterPeek(seg.baseLetter).catch(() => {});

    peekTimerRef.current = setTimeout(() => {
      setPeekedSegIdx(null);
    }, 1450);
  };

  const handleRetryZeroPeek = () => {
    setPeekedThisAttempt(false);
    setPeekedSegIdx(null);
  };

  const handleConfirmRead = async () => {
    await playArabicAudio(word.audioSrc, word.arabic, 1);

    if (!peekedThisAttempt) {
      const nextCombo = flowCombo + 1;
      setFlowCombo(nextCombo);
      if (hadPriorPeekOnWord) {
        setEarnedWarriorToast(true);
        setTimeout(() => setEarnedWarriorToast(false), 2600);
      }
      await recordWordZeroPeekRead(
        word.parts.map((p) => p.letter),
        hadPriorPeekOnWord,
        nextCombo
      );
    }

    if (wordIdx + 1 < unit.words.length) {
      setWordIdx((i) => i + 1);
      setPeekedThisAttempt(false);
      setHadPriorPeekOnWord(false);
      setPeekedSegIdx(null);
    } else {
      onNext();
    }
  };

  return (
    <div className="space-y-4">
      {/* Meteran Aliran Nahara */}
      <div className="rounded-2xl p-4 border border-[var(--nh-border)] bg-[var(--nh-surface)] flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <div className="text-xs font-bold flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-[var(--nh-brand)]" />
            Meteran Aliran Nahara (Tanpa Mengintip Latin)
          </div>
          <p className="text-xs text-[var(--nh-muted)]">
            Baca dari kanan ke kiri. Ketuk kepingan huruf HANYA jika benar-benar lupa bunyinya.
          </p>
        </div>

        <span
          className={`px-3 py-1 rounded-full text-xs font-bold transition-all ${
            flowCombo > 0
              ? 'bg-[var(--nh-brand)] text-[var(--nh-brand-fg)] scale-105'
              : 'bg-[var(--nh-surface-alt)] text-[var(--nh-muted)]'
          }`}
        >
          {flowCombo > 0 ? `🌊 ${flowCombo}x Mengalir Lancar!` : 'Mulai Aliran'}
        </span>
      </div>

      {earnedWarriorToast && (
        <div className="rounded-xl p-3 bg-[var(--nh-lantern-soft)] border border-[var(--nh-lantern)] text-xs font-bold text-[var(--nh-lantern)] text-center">
          ✦ MasyaAllah! Lencana "Pejuang Nahara" diraih karena gigih mengulang kata sampai lancar tanpa mengintip!
        </div>
      )}

      {/* Kartu Kepingan Tap-to-Peek */}
      <div className="rounded-2xl p-5 border border-[var(--nh-border)] bg-[var(--nh-surface)] space-y-4">
        <div className="flex items-center justify-between text-xs text-[var(--nh-muted)]">
          <span>
            Kata {wordIdx + 1} dari {unit.words.length}
          </span>
          <span>Ketuk kepingan untuk intip bunyi (1,4 detik)</span>
        </div>

        {/* Kata utuh sebagai acuan mata */}
        <div className="text-center pt-1">
          <span dir="rtl" lang="ar" className="font-quran arabic-word-text select-none">
            {word.arabic}
          </span>
        </div>

        {/* Kepingan suku kata interaktif */}
        <div dir="rtl" className="flex flex-wrap items-center justify-center gap-3 py-2">
          {segments.map((seg, i) => {
            const isPeeking = peekedSegIdx === i;
            return (
              <button
                key={seg.index}
                type="button"
                onClick={() => handlePeekSegment(i)}
                className={`min-w-[82px] px-4 py-3 rounded-2xl border-2 transition-all flex flex-col items-center gap-1.5 active:scale-95 ${
                  isPeeking
                    ? 'border-[var(--nh-brand)] bg-[var(--nh-brand-soft)] scale-105'
                    : 'border-[var(--nh-border)] bg-[var(--nh-surface-alt)] hover:border-[var(--nh-brand)]'
                }`}
              >
                <span lang="ar" className="font-quran arabic-tile-text leading-none">
                  {seg.tileDisplay}
                </span>
                {/* Indikator 1 vs 2 ketuk */}
                <span
                  className={`h-1.5 rounded-full ${
                    seg.beats === 2
                      ? 'w-9 bg-[var(--nh-brand)]'
                      : 'w-2 bg-[var(--nh-muted)] opacity-60'
                  }`}
                />
                <span
                  dir="ltr"
                  className={`text-xs font-bold transition-opacity ${
                    isPeeking ? 'opacity-100 text-[var(--nh-brand)]' : 'opacity-0'
                  }`}
                >
                  {seg.latin}
                </span>
              </button>
            );
          })}
        </div>

        <div className="min-h-[28px] text-center text-xs">
          {peekedSegIdx !== null ? (
            <span className="font-bold text-[var(--nh-brand)]">
              Bunyi: "{segments[peekedSegIdx].latin}" ({segments[peekedSegIdx].beats} ketukan)
            </span>
          ) : peekedThisAttempt ? (
            <span className="text-[var(--nh-muted)]">
              Sempat mengintip tadi — yuk coba baca ulang sekali lagi tanpa mengintip!
            </span>
          ) : (
            <span className="text-[var(--nh-muted)]">
              Ucapkan kata di atas dengan tegas sesuai indikator ketukannya.
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 pt-2 border-t border-[var(--nh-border)]">
          <button
            type="button"
            onClick={() => playArabicAudio(word.audioSrc, word.arabic, 1)}
            className="min-h-[46px] px-4 py-2 rounded-xl border border-[var(--nh-border)] bg-[var(--nh-surface-alt)] text-xs font-semibold inline-flex items-center gap-2"
          >
            <Volume2 className="w-4 h-4 text-[var(--nh-brand)]" />
            Cocokkan Suara Contoh
          </button>

          {peekedThisAttempt && (
            <button
              type="button"
              onClick={handleRetryZeroPeek}
              className="min-h-[46px] px-4 py-2 rounded-xl border border-[var(--nh-lantern)] bg-[var(--nh-lantern-soft)] text-[var(--nh-lantern)] text-xs font-bold inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" />
              Ulang Tanpa Intip (+Pejuang)
            </button>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={handleConfirmRead}
        className="w-full min-h-[50px] rounded-xl bg-[var(--nh-brand)] text-[var(--nh-brand-fg)] font-bold text-sm inline-flex items-center justify-center gap-2 shadow-sm"
      >
        {peekedThisAttempt
          ? 'Lanjut ke Kata Berikutnya'
          : 'Sudah Lancar Tanpa Intip — Lanjut!'}
        <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  );
}
