import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Mic,
  Play,
  Square,
  Volume2,
  AlertCircle,
} from 'lucide-react';
import { saveVoiceAttemptRecord } from '../../db/gamificationActions';
import { useVoiceRecorder } from '../../hooks/useVoiceRecorder';
import { buildConnectedSegments } from '../../lib/arabicConnector';
import { playArabicAudio, playMetronomeTick, stopActiveAudio } from '../../lib/audioEngine';
import type { LessonUnit } from '../../types/curriculum';

interface Props {
  unit: LessonUnit;
  onNext: () => void;
}

export function RhythmDrillStep({ unit, onNext }: Props) {
  const [wordIdx, setWordIdx] = useState(0);
  const [tempoMode, setTempoMode] = useState<'slow' | 'fluent'>('slow');
  const [activeSegIdx, setActiveSegIdx] = useState<number | null>(null);
  const [isPacing, setIsPacing] = useState(false);

  const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const word = unit.words[wordIdx] ?? unit.words[0];
  const segments = buildConnectedSegments(word.parts);
  const baseBeatMs = tempoMode === 'slow' ? 680 : 410;

  const {
    isRecording,
    isRequestingMic,
    micPermission,
    isStandalonePwa,
    liveLevel,
    outcome,
    micError,
    isComparing,
    startRecording,
    stopRecording,
    playSideBySideComparison,
  } = useVoiceRecorder(word, unit.id, (blob, dur, aiEval) => {
    saveVoiceAttemptRecord(unit.id, word.arabic, blob, dur, aiEval).catch(() => {});
  });

  const clearPacingTimers = () => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  };

  useEffect(() => {
    clearPacingTimers();
    setActiveSegIdx(null);
    setIsPacing(false);
    return clearPacingTimers;
  }, [wordIdx, tempoMode]);

  const startRhythmGuide = () => {
    stopActiveAudio();
    clearPacingTimers();
    setIsPacing(true);

    let elapsed = 0;
    segments.forEach((seg, idx) => {
      const t = setTimeout(() => {
        setActiveSegIdx(idx);
        playMetronomeTick(seg.beats);
      }, elapsed);
      timersRef.current.push(t);
      elapsed += seg.beats * baseBeatMs;
    });

    const endTimer = setTimeout(() => {
      setActiveSegIdx(99);
      setIsPacing(false);
      playArabicAudio(word.audioSrc, word.arabic, tempoMode === 'slow' ? 0.75 : 1);
    }, elapsed + 120);
    timersRef.current.push(endTimer);
  };

  return (
    <div className="space-y-4">
      {/* Pilihan Kata & Tempo */}
      <div className="rounded-2xl p-4 sm:p-5 border border-[var(--nh-border)] bg-[var(--nh-surface)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            {unit.words.map((w, idx) => (
              <button
                key={w.id}
                type="button"
                onClick={() => setWordIdx(idx)}
                className={`min-h-[38px] px-3 py-1 rounded-xl text-xs font-semibold border ${
                  idx === wordIdx
                    ? 'bg-[var(--nh-brand)] text-[var(--nh-brand-fg)] border-[var(--nh-brand)]'
                    : 'bg-[var(--nh-surface-alt)] border-[var(--nh-border)]'
                }`}
              >
                {w.arabic}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-xl p-1 bg-[var(--nh-surface-alt)] border border-[var(--nh-border)] text-xs">
            <button
              type="button"
              onClick={() => setTempoMode('slow')}
              className={`px-2.5 py-1 rounded-lg font-semibold ${
                tempoMode === 'slow' ? 'bg-[var(--nh-brand)] text-[var(--nh-brand-fg)]' : ''
              }`}
            >
              Tempo Pemula
            </button>
            <button
              type="button"
              onClick={() => setTempoMode('fluent')}
              className={`px-2.5 py-1 rounded-lg font-semibold ${
                tempoMode === 'fluent' ? 'bg-[var(--nh-brand)] text-[var(--nh-brand-fg)]' : ''
              }`}
            >
              Tempo Lancar
            </button>
          </div>
        </div>

        <p className="text-xs text-[var(--nh-muted)]">
          Ikuti sorotan ketukan dari <strong>kanan ke kiri</strong>: titik <strong>(•)</strong> dibaca tegas 1 ketuk, garis panjang <strong>(━━)</strong> diayun 2 ketuk.
        </p>

        {/* Panggung Ketukan Kanan-ke-Kiri */}
        <div
          dir="rtl"
          className="rounded-2xl py-6 px-4 bg-[var(--nh-surface-alt)] border border-[var(--nh-border)] flex flex-wrap items-end justify-center gap-4"
        >
          {segments.map((seg, idx) => {
            const lit = activeSegIdx === idx || activeSegIdx === 99;
            return (
              <div
                key={seg.index}
                className={`px-4 py-3 rounded-2xl border-2 transition-all flex flex-col items-center gap-2 ${
                  lit
                    ? 'border-[var(--nh-brand)] bg-[var(--nh-surface)] scale-105 shadow-sm'
                    : 'border-[var(--nh-border)] opacity-75'
                }`}
              >
                <span
                  lang="ar"
                  className="font-quran arabic-tile-text leading-none"
                  style={{ color: lit ? 'var(--nh-brand)' : 'var(--nh-fg)' }}
                >
                  {seg.tileDisplay}
                </span>
                <span
                  className={`h-2 rounded-full transition-all ${
                    seg.beats === 2 ? 'w-12' : 'w-2.5'
                  }`}
                  style={{
                    backgroundColor: lit ? 'var(--nh-brand)' : 'var(--nh-muted)',
                  }}
                />
                <span dir="ltr" className="text-[11px] font-semibold text-[var(--nh-muted)]">
                  {seg.beats === 2 ? '2 ketuk' : '1 ketuk'}
                </span>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={startRhythmGuide}
            disabled={isPacing}
            className="min-h-[46px] px-4 py-2 rounded-xl bg-[var(--nh-brand)] text-[var(--nh-brand-fg)] text-xs font-bold inline-flex items-center gap-2 disabled:opacity-60"
          >
            <Play className="w-4 h-4" />
            {isPacing ? 'Mengikuti Ketukan...' : 'Mulai Panduan Ketukan'}
          </button>

          <button
            type="button"
            onClick={() => playArabicAudio(word.audioSrc, word.arabic, 1)}
            className="min-h-[46px] px-4 py-2 rounded-xl border border-[var(--nh-border)] bg-[var(--nh-surface-alt)] text-xs font-semibold inline-flex items-center gap-2"
          >
            <Volume2 className="w-4 h-4 text-[var(--nh-brand)]" />
            Dengar Qari Utuh
          </button>
        </div>
      </div>

      {/* Panel Rekam & Evaluasi Kelancaran Lisan (Zero-Setup Ramah Lansia) */}
      <div className="rounded-2xl p-4 sm:p-5 border border-[var(--nh-border)] bg-[var(--nh-surface)] space-y-3.5">
        <div className="space-y-0.5">
          <h3 className="text-sm font-bold">Uji Lisan: Rekam & Periksa Aliran Bacaan</h3>
          <p className="text-xs text-[var(--nh-muted)]">
            Tekan tombol hijau di bawah, lalu ucapkan <strong>{word.arabic}</strong> dalam satu tarikan tanpa jeda dan tanpa menyeret huruf pendek.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!isRecording ? (
            <button
              type="button"
              onClick={startRecording}
              disabled={isRequestingMic}
              className="min-h-[50px] px-5 py-2.5 rounded-xl bg-[var(--nh-brand)] text-[var(--nh-brand-fg)] font-bold text-sm inline-flex items-center gap-2 shadow-sm active:scale-95 disabled:opacity-60"
            >
              <Mic className="w-5 h-5" />
              {isRequestingMic ? 'Meminta Izin Mikrofon...' : 'Rekam Bacaan Saya'}
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="min-h-[50px] px-5 py-2.5 rounded-xl bg-red-600 text-white font-bold text-sm inline-flex items-center gap-2 animate-pulse"
            >
              <Square className="w-4 h-4" />
              Selesai Bicara (Hentikan)
            </button>
          )}

          {isRecording && (
            <div className="flex-1 min-w-[140px] space-y-1">
              <div className="text-xs font-medium text-[var(--nh-brand)]">
                Mendengarkan suara Anda...
              </div>
              <div className="h-2.5 rounded-full bg-[var(--nh-surface-alt)] overflow-hidden">
                <div
                  className="h-full bg-[var(--nh-brand)] transition-all duration-75"
                  style={{ width: `${Math.max(8, Math.round(liveLevel * 100))}%` }}
                />
              </div>
            </div>
          )}

          {outcome && !isRecording && (
            <button
              type="button"
              onClick={playSideBySideComparison}
              disabled={isComparing}
              className="min-h-[46px] px-4 py-2 rounded-xl border border-[var(--nh-brand)] text-[var(--nh-brand)] text-xs font-bold inline-flex items-center gap-2"
            >
              <Volume2 className="w-4 h-4" />
              {isComparing ? 'Memutar Qari -> Suara Anda...' : 'Bandingkan: Qari -> Suara Saya'}
            </button>
          )}
        </div>

        {micError ? (
          <div className="rounded-xl p-3 bg-[var(--nh-lantern-soft)] border border-[var(--nh-lantern)] text-xs text-[var(--nh-lantern)] space-y-2">
            <p>{micError}</p>
            {isStandalonePwa && (
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-3 py-1.5 rounded-lg bg-[var(--nh-surface)] border border-[var(--nh-lantern)] font-bold text-xs"
              >
                Muat Ulang Aplikasi Setelah Mengubah Izin
              </button>
            )}
          </div>
        ) : micPermission === 'denied' ? (
          <div className="rounded-xl p-3 bg-[var(--nh-lantern-soft)] border border-[var(--nh-lantern)] text-xs text-[var(--nh-lantern)] space-y-2">
            <p>
              {isStandalonePwa
                ? 'Izin mikrofon sedang diblokir pada aplikasi terpasang (dialog izin tidak akan muncul otomatis). Aktifkan lewat Info Aplikasi/Pengaturan Perangkat → Izin → Mikrofon, lalu muat ulang aplikasi.'
                : 'Izin mikrofon sedang diblokir di browser. Ketuk ikon pengaturan/gembok di samping alamat URL untuk mengizinkan Mikrofon, lalu tekan tombol rekam lagi.'}
            </p>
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
        ) : null}

        {/* Hasil Evaluasi Lapisan 1 (Offline DSP) & Lapisan 2 (Gemini Coach jika aktif) */}
        {outcome && (
          <div className="space-y-2.5 pt-1">
            <div
              className={`rounded-xl p-3.5 border text-xs space-y-1 ${
                outcome.fluency.passed
                  ? 'border-[var(--nh-brand)] bg-[var(--nh-brand-soft)]'
                  : 'border-[var(--nh-lantern)] bg-[var(--nh-lantern-soft)]'
              }`}
            >
              <div className="font-bold flex items-center gap-1.5">
                {outcome.fluency.passed ? (
                  <CheckCircle2 className="w-4 h-4 text-[var(--nh-brand)]" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-[var(--nh-lantern)]" />
                )}
                Deteksi Ritme & Aliran Napas:{' '}
                {outcome.fluency.passed ? 'Mengalir Lancar' : 'Perlu Disesuaikan'}
              </div>
              <p>{outcome.fluency.feedbackMessage}</p>
            </div>

            {outcome.aiChecking && (
              <div className="text-xs text-[var(--nh-muted)] italic">
                Guru AI sedang menyimak ketepatan huruf & harakat Anda...
              </div>
            )}

            {outcome.aiReport && (
              <div
                className={`rounded-xl p-3.5 border text-xs space-y-2 ${
                  outcome.aiReport.overallAccurate
                    ? 'border-[var(--nh-brand)] bg-[var(--nh-surface-alt)]'
                    : 'border-[var(--nh-lantern)] bg-[var(--nh-surface-alt)]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold">
                    Simakan Huruf & Harakat:{' '}
                    {outcome.aiReport.overallAccurate ? 'Sudah Tepat!' : 'Ada Saran Perbaikan'}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-[var(--nh-surface)] border border-[var(--nh-border)]">
                    Terdengar: <strong lang="ar" className="font-quran text-base">{outcome.aiReport.heardArabic}</strong> ({outcome.aiReport.heardLatin})
                  </span>
                </div>
                <p className="leading-relaxed">{outcome.aiReport.coachFeedbackId}</p>
              </div>
            )}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={onNext}
        className="w-full min-h-[50px] rounded-xl bg-[var(--nh-brand)] text-[var(--nh-brand-fg)] font-bold text-sm inline-flex items-center justify-center gap-2 shadow-sm"
      >
        Lanjut ke Kuis Pemantapan
        <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  );
}
