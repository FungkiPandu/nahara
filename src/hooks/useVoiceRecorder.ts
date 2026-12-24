import { useState, useRef, useCallback, useEffect } from 'react';
import type { PracticeWord } from '../types/curriculum';
import { getBeatPattern } from '../lib/arabicConnector';
import { evaluateSpeechEnvelope, type FluencyAnalysisResult } from '../lib/fluencyAnalyzer';
import { encodeMonoWav } from '../lib/wavEncoder';
import {
  evaluateWithGeminiCoach,
  type GeminiPronunciationReport,
} from '../lib/geminiRecitationCoach';
import { playArabicAudio, playBlobUrl, stopActiveAudio } from '../lib/audioEngine';

export interface VoiceAttemptOutcome {
  wavBlob: Blob;
  rmsFrames: number[];
  fluency: FluencyAnalysisResult;
  aiReport: GeminiPronunciationReport | null;
  aiChecking: boolean;
}

export type MicPermissionState = 'prompt' | 'granted' | 'denied' | 'unsupported' | 'unknown';

export function detectStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return Boolean(
    nav.standalone === true ||
      window.matchMedia?.('(display-mode: standalone)').matches ||
      window.matchMedia?.('(display-mode: fullscreen)').matches
  );
}

function describeMicError(err: unknown, isPwa: boolean): string {
  const name =
    typeof err === 'object' && err !== null && 'name' in err
      ? String((err as { name?: unknown }).name || '')
      : '';

  if (name === 'MicPermissionTimeout') {
    return isPwa
      ? 'Permintaan izin mikrofon tidak direspons oleh aplikasi terpasang. Coba cek izin Mikrofon di Pengaturan Aplikasi/Perangkat, atau tekan Muat Ulang di bawah.'
      : 'Permintaan izin mikrofon terlalu lama tidak direspons. Periksa pop-up izin di bilah alamat browser lalu coba lagi.';
  }
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    if (isPwa) {
      return 'Izin mikrofon tidak muncul karena sebelumnya ditolak/diblokir di aplikasi terpasang. Aktifkan kembali lewat: Android (tahan ikon Nahara → Info Aplikasi → Izin → Mikrofon), iPhone (Pengaturan → Safari → Mikrofon → Izinkan), atau Desktop (menu ⋮ kanan atas jendela → Info Aplikasi → Mikrofon), lalu muat ulang aplikasi.';
    }
    return 'Izin mikrofon ditolak atau sedang diblokir browser/perangkat. Ketuk ikon pengaturan/gembok di samping alamat situs lalu pilih Izinkan Mikrofon, atau cek izin mikrofon browser di Pengaturan perangkat Anda.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'Perangkat mikrofon tidak terdeteksi. Pastikan mikrofon tersambung dan aktif.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Mikrofon sedang digunakan aplikasi lain atau terkunci oleh sistem. Tutup aplikasi lain lalu coba lagi.';
  }
  if (name === 'SecurityError') {
    return 'Akses mikrofon diblokir oleh kebijakan keamanan browser. Pastikan Anda membuka Nahara langsung di Chrome/Safari (HTTPS).';
  }
  return `Gagal mengaktifkan mikrofon${name ? ` (${name})` : ''}. Anda tetap bisa lanjut belajar dengan mode tanpa mikrofon.`;
}

async function requestMicStreamWithTimeout(
  constraints: MediaStreamConstraints,
  timeoutMs = 12000
): Promise<MediaStream> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    return await Promise.race([
      navigator.mediaDevices.getUserMedia(constraints),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(Object.assign(new Error('timeout'), { name: 'MicPermissionTimeout' }));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function useVoiceRecorder(
  word: PracticeWord,
  lessonId: string,
  onSaveAttempt?: (blob: Blob, durationMs: number, aiEvaluated: boolean) => void
) {
  const [isRecording, setIsRecording] = useState(false);
  const [isRequestingMic, setIsRequestingMic] = useState(false);
  const [micPermission, setMicPermission] = useState<MicPermissionState>('unknown');
  const [liveLevel, setLiveLevel] = useState(0);
  const [outcome, setOutcome] = useState<VoiceAttemptOutcome | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [isComparing, setIsComparing] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const silentGainRef = useRef<GainNode | null>(null);
  const pcmChunksRef = useRef<Float32Array[]>([]);
  const rmsFramesRef = useRef<number[]>([]);
  const autoStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onSaveAttemptRef = useRef(onSaveAttempt);
  onSaveAttemptRef.current = onSaveAttempt;

  // Pantau status izin mikrofon bila Permissions API tersedia
  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setMicPermission('unsupported');
      return;
    }
    if (!navigator.permissions?.query) return;

    let active = true;
    let statusRef: PermissionStatus | null = null;
    navigator.permissions
      .query({ name: 'microphone' as PermissionName })
      .then((status) => {
        if (!active) return;
        statusRef = status;
        setMicPermission(status.state as MicPermissionState);
        status.onchange = () => {
          if (active) setMicPermission(status.state as MicPermissionState);
        };
      })
      .catch(() => {
        // Safari lama tidak mendukung query('microphone') — tetap izinkan getUserMedia langsung
      });

    return () => {
      active = false;
      if (statusRef) statusRef.onchange = null;
    };
  }, []);

  // Reset saat kata berubah
  useEffect(() => {
    setOutcome(null);
    setMicError(null);
    setLiveLevel(0);
  }, [word.id, lessonId]);

  const cleanupAudioNodes = useCallback(() => {
    if (autoStopTimerRef.current) {
      clearTimeout(autoStopTimerRef.current);
      autoStopTimerRef.current = null;
    }
    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {
        // ignore
      }
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }
    if (silentGainRef.current) {
      try {
        silentGainRef.current.disconnect();
      } catch {
        // ignore
      }
      silentGainRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  useEffect(() => cleanupAudioNodes, [cleanupAudioNodes]);

  const stopRecording = useCallback(async () => {
    if (!audioCtxRef.current) {
      setIsRecording(false);
      return;
    }
    const sampleRate = audioCtxRef.current.sampleRate || 44100;
    cleanupAudioNodes();
    setIsRecording(false);
    setLiveLevel(0);

    const chunks = pcmChunksRef.current;
    const totalLen = chunks.reduce((s, c) => s + c.length, 0);
    const merged = new Float32Array(totalLen);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.length;
    }

    const wavBlob = encodeMonoWav(merged, sampleRate, 16000);
    const frames = [...rmsFramesRef.current];
    const fluency = evaluateSpeechEnvelope(frames, getBeatPattern(word.parts), 25);

    const shouldCheckAi = fluency.verdict !== 'too_quiet_or_short';
    setOutcome({
      wavBlob,
      rmsFrames: frames,
      fluency,
      aiReport: null,
      aiChecking: shouldCheckAi,
    });

    if (!shouldCheckAi) {
      onSaveAttemptRef.current?.(wavBlob, fluency.voicedDurationMs, false);
      return;
    }

    const aiRes = await evaluateWithGeminiCoach({
      targetArabic: word.arabic,
      targetLatin: word.latinFull,
      parts: word.parts,
      wavBlob,
    });

    const evaluated = aiRes.status === 'evaluated';
    setOutcome((prev) =>
      prev
        ? {
            ...prev,
            aiReport: evaluated ? aiRes.report : null,
            aiChecking: false,
          }
        : null
    );

    onSaveAttemptRef.current?.(wavBlob, fluency.voicedDurationMs, evaluated);
  }, [cleanupAudioNodes, word]);

  const startRecording = useCallback(async () => {
    if (isRequestingMic || isRecording) return;

    stopActiveAudio();
    setMicError(null);
    setOutcome(null);

    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      setMicError(
        'Mikrofon membutuhkan koneksi aman (HTTPS). Pastikan Anda membuka Nahara lewat tautan https://.'
      );
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setMicPermission('unsupported');
      setMicError(
        'Browser ini belum mendukung akses mikrofon. Coba buka langsung di Chrome atau Safari (bukan browser di dalam aplikasi chat).'
      );
      return;
    }

    setIsRequestingMic(true);
    const isPwa = detectStandalonePwa();

    // Panggil getUserMedia sebagai aksi async PERTAMA langsung di dalam klik pengguna
    // agar dialog izin muncul normal di PWA terpasang (iOS/Android/macOS) tanpa bentrok AudioSession
    try {
      let stream: MediaStream;
      try {
        stream = await requestMicStreamWithTimeout({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      } catch (firstErr) {
        const errName =
          typeof firstErr === 'object' && firstErr !== null && 'name' in firstErr
            ? String((firstErr as { name?: unknown }).name || '')
            : '';
        // Beberapa perangkat/browser menolak constraint audio spesifik — coba ulang dengan { audio: true }
        if (errName === 'OverconstrainedError' || errName === 'TypeError' || errName === 'ConstraintNotSatisfiedError') {
          stream = await requestMicStreamWithTimeout({ audio: true });
        } else {
          throw firstErr;
        }
      }

      streamRef.current = stream;
      setMicPermission('granted');

      const Ctx =
        typeof window !== 'undefined'
          ? window.AudioContext ||
            (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
          : undefined;

      if (!Ctx) throw new Error('AudioContextUnavailable');
      const ctx = new Ctx();
      audioCtxRef.current = ctx;
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      const source = ctx.createMediaStreamSource(stream);
      const processor = ctx.createScriptProcessor(1024, 1, 1);
      const silentGain = ctx.createGain();
      silentGain.gain.value = 0;

      processorRef.current = processor;
      silentGainRef.current = silentGain;

      pcmChunksRef.current = [];
      rmsFramesRef.current = [];

      const samplesPer25Ms = Math.max(256, Math.round(ctx.sampleRate * 0.025));
      let accSq = 0;
      let accCount = 0;

      processor.onaudioprocess = (ev) => {
        const input = ev.inputBuffer.getChannelData(0);
        pcmChunksRef.current.push(new Float32Array(input));

        for (let i = 0; i < input.length; i++) {
          accSq += input[i] * input[i];
          accCount++;
          if (accCount >= samplesPer25Ms) {
            const rms = Math.sqrt(accSq / accCount);
            rmsFramesRef.current.push(rms);
            setLiveLevel(Math.min(1, rms * 4.5));
            accSq = 0;
            accCount = 0;
          }
        }
      };

      source.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(ctx.destination);

      setIsRequestingMic(false);
      setIsRecording(true);

      // Otomatis hentikan setelah 4,2 detik agar orang tua tidak lupa menekan tombol Berhenti
      autoStopTimerRef.current = setTimeout(() => {
        stopRecording();
      }, 4200);
    } catch (err) {
      cleanupAudioNodes();
      setIsRequestingMic(false);
      const errName =
        typeof err === 'object' && err !== null && 'name' in err
          ? String((err as { name?: unknown }).name || '')
          : '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setMicPermission('denied');
      }
      setMicError(describeMicError(err, isPwa));
    }
  }, [cleanupAudioNodes, isRecording, isRequestingMic, stopRecording]);

  const playSideBySideComparison = useCallback(async () => {
    if (!outcome?.wavBlob) return;
    setIsComparing(true);
    try {
      await playArabicAudio(word.audioSrc, word.arabic, 1);
      await new Promise((r) => setTimeout(r, 320));
      await playBlobUrl(outcome.wavBlob);
    } finally {
      setIsComparing(false);
    }
  }, [outcome, word.arabic, word.audioSrc]);

  return {
    isRecording,
    isRequestingMic,
    micPermission,
    isStandalonePwa: detectStandalonePwa(),
    liveLevel,
    outcome,
    micError,
    isComparing,
    startRecording,
    stopRecording,
    playSideBySideComparison,
  };
}
