import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Mic,
  RotateCcw,
  ShieldCheck,
  Square,
  Volume2,
} from 'lucide-react';
import {
  completeUnitBossStage,
  recordLetterMistake,
  saveVoiceAttemptRecord,
} from '../../db/gamificationActions';
import { useVoiceRecorder } from '../../hooks/useVoiceRecorder';
import { playArabicAudio, stopActiveAudio } from '../../lib/audioEngine';
import { shuffleArray } from '../../lib/shuffle';
import type { LessonUnit } from '../../types/curriculum';
import { QuranUnlockModal } from '../QuranUnlockModal';

interface Props {
  unit: LessonUnit;
  onFinishUnit: () => void;
}

export function BossStageStep({ unit, onFinishUnit }: Props) {
  const [attemptSeed, setAttemptSeed] = useState(0);
  const challenges = useMemo(
    () =>
      unit.bossChallenges.map((ch) => ({
        ...ch,
        options: shuffleArray(ch.options),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [unit, attemptSeed]
  );

  const [phase, setPhase] = useState<'intro' | 'gauntlet' | 'voice' | 'result'>('intro');
  const [cIdx, setCIdx] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [responseTimes, setResponseTimes] = useState<number[]>([]);
  const [missedTags, setMissedTags] = useState<string[]>([]);
  const [selectedOptId, setSelectedOptId] = useState<string | null>(null);
  const [previewedOptId, setPreviewedOptId] = useState<string | null>(null);
  const [remainingMs, setRemainingMs] = useState(4500);
  const [voicePassed, setVoicePassed] = useState(false);
  const [finalScore, setFinalScore] = useState(0);

  const questionStartRef = useRef<number>(Date.now());
  const currentChallenge = challenges[cIdx];

  const maxTimeForChallenge =
    currentChallenge?.type === 'mushaf_to_audio' ? 7500 : 4500;

  const {
    isRecording,
    isRequestingMic,
    micPermission,
    isStandalonePwa,
    liveLevel,
    outcome,
    micError,
    startRecording,
    stopRecording,
    playSideBySideComparison,
    isComparing,
  } = useVoiceRecorder(unit.bossVoiceWord, unit.id, (blob, dur, aiEval) => {
    saveVoiceAttemptRecord(unit.id, unit.bossVoiceWord.arabic, blob, dur, aiEval).catch(() => {});
  });

  // Countdown timer untuk soal Timed Minimal-Pair
  useEffect(() => {
    if (phase !== 'gauntlet' || !currentChallenge || selectedOptId !== null) return;

    questionStartRef.current = Date.now();
    setRemainingMs(maxTimeForChallenge);

    if (currentChallenge.type === 'audio_to_mushaf') {
      playArabicAudio(currentChallenge.promptAudioSrc, currentChallenge.promptArabic, 1);
    }

    const interval = setInterval(() => {
      const elapsed = Date.now() - questionStartRef.current;
      const left = Math.max(0, maxTimeForChallenge - elapsed);
      setRemainingMs(left);
      if (left <= 0) {
        clearInterval(interval);
        handleAnswer('__timeout__', true);
      }
    }, 100);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, cIdx]);

  // Evaluasi otomatis hasil rekaman suara pada Phase 'voice'
  useEffect(() => {
    if (phase !== 'voice' || !outcome || outcome.aiChecking) return;
    const rhythmOk = outcome.fluency.passed;
    const aiOk = outcome.aiReport ? outcome.aiReport.overallAccurate : true;
    if (rhythmOk && aiOk) {
      setVoicePassed(true);
    }
  }, [outcome, phase]);

  const handleAnswer = (optId: string, isTimeout = false) => {
    if (selectedOptId !== null || !currentChallenge) return;
    stopActiveAudio();
    setSelectedOptId(optId);

    const elapsed = Math.min(maxTimeForChallenge, Date.now() - questionStartRef.current);
    setResponseTimes((prev) => [...prev, elapsed]);

    const chosen = currentChallenge.options.find((o) => o.id === optId);
    const isRight = !isTimeout && Boolean(chosen?.isCorrect);

    if (isRight) {
      setCorrectCount((c) => c + 1);
    } else {
      const tag = isTimeout
        ? `Waktu habis (> ${(maxTimeForChallenge / 1000).toFixed(1)}d) pada ${currentChallenge.promptArabic}`
        : chosen?.confusionTag || `Tertukar pada ${currentChallenge.promptArabic}`;
      setMissedTags((prev) => [...prev, tag]);
      recordLetterMistake(unit.bossVoiceWord.parts.map((p) => p.letter)).catch(() => {});
    }

    setTimeout(() => {
      if (cIdx + 1 < challenges.length) {
        setSelectedOptId(null);
        setPreviewedOptId(null);
        setCIdx((i) => i + 1);
      } else {
        setPhase('voice');
      }
    }, 850);
  };

  const finalizeBossStage = async (didPassVoiceOrSkip: boolean) => {
    const totalPoints = challenges.length + 1;
    const earnedPoints = correctCount + (didPassVoiceOrSkip ? 1 : 0);
    const scorePct = Math.round((earnedPoints / totalPoints) * 100);
    const avgMs =
      responseTimes.length > 0
        ? Math.round(responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length)
        : 2500;

    setFinalScore(scorePct);

    // Standar Kelulusan Objektif (>= 83% alias minimal 5 dari 6 tantangan berhasil!)
    if (scorePct >= 83) {
      await completeUnitBossStage(unit, scorePct, avgMs);
    }
    setPhase('result');
  };

  const resetBossStage = () => {
    setAttemptSeed((s) => s + 1);
    setPhase('gauntlet');
    setCIdx(0);
    setCorrectCount(0);
    setResponseTimes([]);
    setMissedTags([]);
    setSelectedOptId(null);
    setPreviewedOptId(null);
    setVoicePassed(false);
  };

  if (phase === 'intro') {
    return (
      <div className="rounded-2xl p-6 border-2 border-[var(--nh-brand)] bg-[var(--nh-surface)] text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-[var(--nh-brand-soft)] text-[var(--nh-brand)] flex items-center justify-center mx-auto">
          <ShieldCheck className="w-8 h-8" />
        </div>
        <span className="text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-[var(--nh-brand-soft)] text-[var(--nh-brand)]">
          Boss Stage • Tantangan Lepas Roda Bantu
        </span>
        <h2 className="text-xl font-bold">Siap Membaca Tulisan Mushaf Polos?</h2>
        <p className="text-sm text-[var(--nh-muted)] max-w-md mx-auto">
          Warna bantuan batas huruf dan intipan Latin dimatikan. Selesaikan{' '}
          <strong>{challenges.length} uji refleks cepat</strong> + <strong>1 ucap lisan mengalir</strong> (minimal skor 83%) untuk membuka Segel Kelancaran & Kata Asli Al-Qur'an!
        </p>
        <button
          type="button"
          onClick={() => setPhase('gauntlet')}
          className="w-full min-h-[50px] rounded-xl bg-[var(--nh-brand)] text-[var(--nh-brand-fg)] font-bold text-sm shadow-sm"
        >
          Bismillah, Mulai Tantangan!
        </button>
      </div>
    );
  }

  if (phase === 'gauntlet' && currentChallenge) {
    const pctLeft = Math.round((remainingMs / maxTimeForChallenge) * 100);

    return (
      <div className="rounded-2xl p-5 border border-[var(--nh-border)] bg-[var(--nh-surface)] space-y-4">
        <div className="flex items-center justify-between text-xs font-semibold">
          <span>
            Soal {cIdx + 1} / {challenges.length}
          </span>
          <span className="inline-flex items-center gap-1 text-[var(--nh-brand)]">
            <Clock className="w-3.5 h-3.5" />
            {(remainingMs / 1000).toFixed(1)} detik
          </span>
        </div>

        <div className="h-2 rounded-full bg-[var(--nh-surface-alt)] overflow-hidden">
          <div
            className={`h-full transition-all duration-100 ${
              pctLeft < 30 ? 'bg-red-500' : 'bg-[var(--nh-brand)]'
            }`}
            style={{ width: `${pctLeft}%` }}
          />
        </div>

        <p className="text-sm font-bold text-center pt-1">{currentChallenge.instruction}</p>

        {currentChallenge.type === 'audio_to_mushaf' ? (
          <>
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() =>
                  playArabicAudio(
                    currentChallenge.promptAudioSrc,
                    currentChallenge.promptArabic,
                    1
                  )
                }
                className="min-h-[46px] px-4 py-2 rounded-xl bg-[var(--nh-brand)] text-[var(--nh-brand-fg)] text-xs font-bold inline-flex items-center gap-2"
              >
                <Volume2 className="w-4 h-4" />
                Putar Ulang Suara
              </button>
            </div>

            <div dir="rtl" className="grid grid-cols-2 gap-3 pt-1">
              {currentChallenge.options.map((opt) => {
                const isPicked = selectedOptId === opt.id;
                let cls = 'border-[var(--nh-border)] bg-[var(--nh-surface-alt)]';
                if (selectedOptId !== null) {
                  if (opt.isCorrect) cls = 'border-[var(--nh-brand)] bg-[var(--nh-brand-soft)]';
                  else if (isPicked) cls = 'border-red-500 bg-red-500/10';
                }
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleAnswer(opt.id)}
                    className={`min-h-[86px] rounded-2xl border-2 p-3 flex items-center justify-center transition-transform active:scale-95 ${cls}`}
                  >
                    <span lang="ar" className="font-quran arabic-tile-text leading-none">
                      {opt.arabic}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          /* Mushaf-ke-Audio TANPA TEKS LATIN: pengguna harus membaca tulisan Arab di atas lalu mencocokkan suara! */
          <>
            <div className="rounded-2xl py-5 px-4 bg-[var(--nh-surface-alt)] border border-[var(--nh-border)] text-center">
              <span dir="rtl" lang="ar" className="font-quran arabic-word-text select-none">
                {currentChallenge.promptArabic}
              </span>
            </div>

            <div className="space-y-2">
              {currentChallenge.options.map((opt, idx) => {
                const label = `Rekaman Suara ${String.fromCharCode(65 + idx)}`;
                const isPreviewed = previewedOptId === opt.id;
                let cls = 'border-[var(--nh-border)] bg-[var(--nh-surface-alt)]';
                if (selectedOptId !== null) {
                  if (opt.isCorrect) cls = 'border-[var(--nh-brand)] bg-[var(--nh-brand-soft)]';
                  else if (selectedOptId === opt.id) cls = 'border-red-500 bg-red-500/10';
                }
                return (
                  <div
                    key={opt.id}
                    className={`rounded-xl border-2 p-2.5 flex items-center justify-between gap-2 ${cls}`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewedOptId(opt.id);
                        playArabicAudio(opt.audioSrc, opt.arabic, 1);
                      }}
                      className="flex-1 min-h-[42px] px-3 py-1.5 rounded-lg bg-[var(--nh-surface)] border border-[var(--nh-border)] text-xs font-semibold inline-flex items-center gap-2"
                    >
                      <Volume2 className="w-4 h-4 text-[var(--nh-brand)]" />
                      Dengar {label} {isPreviewed ? '• Diputar' : ''}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAnswer(opt.id)}
                      className="min-h-[42px] px-4 py-1.5 rounded-lg bg-[var(--nh-brand)] text-[var(--nh-brand-fg)] text-xs font-bold"
                    >
                      Pilih Ini
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    );
  }

  if (phase === 'voice') {
    return (
      <div className="rounded-2xl p-5 sm:p-6 border border-[var(--nh-border)] bg-[var(--nh-surface)] space-y-4">
        <div className="text-center space-y-1.5">
          <span className="text-xs font-bold px-3 py-1 rounded-full bg-[var(--nh-brand-soft)] text-[var(--nh-brand)]">
            Tahap Akhir Boss Stage • Ucap Lisan Mengalir
          </span>
          <h3 className="text-lg font-bold">Bacakan Kata Ini dalam Satu Aliran Lancar</h3>
          <p className="text-xs text-[var(--nh-muted)]">
            Tanpa warna bantuan & tanpa menyeret harakat pendek:
          </p>
        </div>

        <div className="rounded-2xl py-6 px-4 bg-[var(--nh-surface-alt)] border border-[var(--nh-border)] text-center">
          <span dir="rtl" lang="ar" className="font-quran arabic-word-text select-none">
            {unit.bossVoiceWord.arabic}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          {!isRecording ? (
            <button
              type="button"
              onClick={startRecording}
              disabled={isRequestingMic}
              className="min-h-[50px] px-6 py-2.5 rounded-xl bg-[var(--nh-brand)] text-[var(--nh-brand-fg)] font-bold text-sm inline-flex items-center gap-2 shadow-sm disabled:opacity-60"
            >
              <Mic className="w-5 h-5" />
              {isRequestingMic
                ? 'Meminta Izin Mikrofon...'
                : outcome
                  ? 'Rekam Ulang Bacaan'
                  : 'Tekan & Ucapkan Sekarang'}
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="min-h-[50px] px-6 py-2.5 rounded-xl bg-red-600 text-white font-bold text-sm inline-flex items-center gap-2 animate-pulse"
            >
              <Square className="w-4 h-4" />
              Selesai Bicara ({Math.round(liveLevel * 100)}%)
            </button>
          )}

          {outcome && !isRecording && (
            <button
              type="button"
              onClick={playSideBySideComparison}
              disabled={isComparing}
              className="min-h-[46px] px-4 py-2 rounded-xl border border-[var(--nh-border)] bg-[var(--nh-surface-alt)] text-xs font-semibold inline-flex items-center gap-2"
            >
              <Volume2 className="w-4 h-4 text-[var(--nh-brand)]" />
              {isComparing ? 'Memutar Perbandingan...' : 'Bandingkan dengan Qari'}
            </button>
          )}
        </div>

        {micError ? (
          <div className="text-xs text-center text-[var(--nh-lantern)] space-y-2">
            <p>{micError}</p>
            {isStandalonePwa && (
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-3 py-1.5 rounded-lg bg-[var(--nh-surface)] border border-[var(--nh-lantern)] font-bold text-xs"
              >
                Muat Ulang Aplikasi
              </button>
            )}
          </div>
        ) : micPermission === 'denied' ? (
          <p className="text-xs text-center text-[var(--nh-lantern)]">
            {isStandalonePwa
              ? 'Izin mikrofon sedang diblokir pada aplikasi terpasang. Aktifkan lewat Info Aplikasi/Pengaturan Perangkat → Izin → Mikrofon, lalu muat ulang aplikasi.'
              : 'Izin mikrofon sedang diblokir di browser. Ketuk ikon pengaturan/gembok di samping alamat URL untuk mengizinkan Mikrofon.'}
          </p>
        ) : null}

        {outcome && (
          <div className="space-y-2">
            <div
              className={`rounded-xl p-3.5 border text-xs ${
                outcome.fluency.passed
                  ? 'border-[var(--nh-brand)] bg-[var(--nh-brand-soft)]'
                  : 'border-[var(--nh-lantern)] bg-[var(--nh-lantern-soft)]'
              }`}
            >
              <strong>Aliran Suara:</strong> {outcome.fluency.feedbackMessage}
            </div>

            {outcome.aiChecking && (
              <p className="text-xs text-center text-[var(--nh-muted)] italic">
                Memeriksa ketepatan huruf & harakat...
              </p>
            )}

            {outcome.aiReport && (
              <div className="rounded-xl p-3.5 border border-[var(--nh-border)] bg-[var(--nh-surface-alt)] text-xs space-y-1">
                <div className="font-bold">
                  Simakan Guru AI ({outcome.aiReport.heardArabic}):
                </div>
                <p>{outcome.aiReport.coachFeedbackId}</p>
              </div>
            )}
          </div>
        )}

        <div className="pt-2 border-t border-[var(--nh-border)] flex flex-col sm:flex-row gap-2">
          {voicePassed ? (
            <button
              type="button"
              onClick={() => finalizeBossStage(true)}
              className="w-full min-h-[50px] rounded-xl bg-[var(--nh-brand)] text-[var(--nh-brand-fg)] font-bold text-sm inline-flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-5 h-5" />
              Lihat Hasil Kelulusan Boss Stage
            </button>
          ) : (
            <>
              {outcome && !outcome.aiChecking && (
                <button
                  type="button"
                  onClick={() => finalizeBossStage(false)}
                  className="flex-1 min-h-[46px] rounded-xl border border-[var(--nh-border)] text-xs font-semibold"
                >
                  Kumpulkan Hasil Saat Ini
                </button>
              )}
              <button
                type="button"
                onClick={() => finalizeBossStage(correctCount >= challenges.length)}
                className="flex-1 min-h-[46px] rounded-xl bg-[var(--nh-surface-alt)] border border-[var(--nh-border)] text-xs font-semibold text-[var(--nh-muted)]"
              >
                Sedang di Tempat Umum / Tanpa Mikrofon
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  // Phase: Result
  if (finalScore >= 83) {
    return (
      <QuranUnlockModal
        unit={unit}
        scorePercent={finalScore}
        onContinue={onFinishUnit}
      />
    );
  }

  return (
    <div className="rounded-2xl p-6 border-2 border-[var(--nh-lantern)] bg-[var(--nh-surface)] space-y-4">
      <div className="text-center space-y-2">
        <AlertTriangle className="w-10 h-10 text-[var(--nh-lantern)] mx-auto" />
        <span className="text-xs font-bold px-3 py-1 rounded-full bg-[var(--nh-lantern-soft)] text-[var(--nh-lantern)]">
          Skor Saat Ini: {finalScore}% (Batas Lulus 83%)
        </span>
        <h2 className="text-lg font-bold">Hampir Lulus! Jangan Patah Semangat</h2>
        <p className="text-xs text-[var(--nh-muted)]">
          Dalam belajar Al-Qur'an, setiap usaha mengulang saat masih berat justru bernilai kebaikan berlipat. Berikut titik yang tadi masih mengecoh:
        </p>
      </div>

      {missedTags.length > 0 && (
        <ul className="rounded-xl p-3.5 bg-[var(--nh-surface-alt)] border border-[var(--nh-border)] text-xs space-y-1.5 list-disc list-inside">
          {Array.from(new Set(missedTags)).map((tag) => (
            <li key={tag}>{tag}</li>
          ))}
        </ul>
      )}

      <div className="flex flex-col sm:flex-row gap-2">
        <button
          type="button"
          onClick={resetBossStage}
          className="flex-1 min-h-[48px] rounded-xl bg-[var(--nh-brand)] text-[var(--nh-brand-fg)] font-bold text-sm inline-flex items-center justify-center gap-2"
        >
          <RotateCcw className="w-4 h-4" />
          Coba Lagi Boss Stage
        </button>
        <button
          type="button"
          onClick={onFinishUnit}
          className="min-h-[48px] px-4 rounded-xl border border-[var(--nh-border)] text-xs font-semibold"
        >
          Kembali ke Peta
        </button>
      </div>
    </div>
  );
}
