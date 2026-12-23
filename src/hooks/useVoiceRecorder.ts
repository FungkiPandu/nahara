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

export function useVoiceRecorder(word: PracticeWord, lessonId: string, onSaveAttempt?: (blob: Blob, durationMs: number, aiEvaluated: boolean) => void) {
  const [isRecording, setIsRecording] = useState(false);
  const [liveLevel, setLiveLevel] = useState(0);
  const [outcome, setOutcome] = useState<VoiceAttemptOutcome | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [isComparing, setIsComparing] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const pcmChunksRef = useRef<Float32Array[]>([]);
  const rmsFramesRef = useRef<number[]>([]);
  const autoStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
      processorRef.current.disconnect();
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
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
      onSaveAttempt?.(wavBlob, fluency.voicedDurationMs, false);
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

    onSaveAttempt?.(wavBlob, fluency.voicedDurationMs, evaluated);
  }, [cleanupAudioNodes, onSaveAttempt, word]);

  const startRecording = useCallback(async () => {
    stopActiveAudio();
    setMicError(null);
    setOutcome(null);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setMicError('Browser ini belum mendukung perekaman mikrofon.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      audioCtxRef.current = ctx;

      const source = ctx.createMediaStreamSource(stream);
      const processor = ctx.createScriptProcessor(1024, 1, 1);
      processorRef.current = processor;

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
      processor.connect(ctx.destination);
      setIsRecording(true);

      // Otomatis hentikan setelah 4,2 detik agar orang tua tidak lupa menekan tombol Berhenti
      autoStopTimerRef.current = setTimeout(() => {
        stopRecording();
      }, 4200);
    } catch {
      cleanupAudioNodes();
      setMicError(
        'Izin mikrofon belum diberikan. Anda tetap bisa lanjut belajar dengan menekan mode tanpa mikrofon.'
      );
    }
  }, [cleanupAudioNodes, stopRecording]);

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
    liveLevel,
    outcome,
    micError,
    isComparing,
    startRecording,
    stopRecording,
    playSideBySideComparison,
  };
}
