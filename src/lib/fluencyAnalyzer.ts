export type FluencyVerdict =
  | 'fluent'
  | 'hesitant_pauses'
  | 'overstretched_vowels'
  | 'rushed_mad'
  | 'too_quiet_or_short';

export interface FluencyAnalysisResult {
  passed: boolean;
  voicedDurationMs: number;
  activeSpanMs: number;
  segmentCount: number;
  maxInternalPauseMs: number;
  expectedMinMs: number;
  expectedMaxMs: number;
  verdict: FluencyVerdict;
  feedbackMessage: string;
}

/**
 * Mesin Lapisan 1 (100% Offline, 0 MB):
 * Menganalisis deretan sampel amplitudo RMS (default tiap 25ms) terhadap rumus ketukan kata (1 vs 2 ketuk).
 * - Memangkas diam di awal & akhir rekaman (onset-offset trimming).
 * - Mengabaikan penutupan konsonan alami (~50-150ms), namun menangkap jeda terbata-bata (> 550ms).
 * - Menangkap kebiasaan menyeret harakat 1 ketukan jadi panjang ("kaaa-taaa-baaa").
 * - Menangkap bacaan Mad 2 ketukan yang terlalu terburu-buru.
 */
export function evaluateSpeechEnvelope(
  rmsFrames: number[],
  beatPattern: Array<1 | 2>,
  frameIntervalMs = 25,
  baseNoiseThreshold = 0.025
): FluencyAnalysisResult {
  const totalBeats = beatPattern.reduce((acc, b) => acc + b, 0);
  const madCount = beatPattern.filter((b) => b === 2).length;
  const allShortVowels = madCount === 0;

  // Hitung jendela durasi wajar dari total ketukan
  const expectedMinMs = madCount > 0 ? totalBeats * 250 : Math.max(360, totalBeats * 180);
  const expectedMaxMs = allShortVowels
    ? Math.max(1250, totalBeats * 560)
    : Math.max(1800, totalBeats * 680);

  if (rmsFrames.length === 0) {
    return {
      passed: false,
      voicedDurationMs: 0,
      activeSpanMs: 0,
      segmentCount: 0,
      maxInternalPauseMs: 0,
      expectedMinMs,
      expectedMaxMs,
      verdict: 'too_quiet_or_short',
      feedbackMessage: 'Suara belum terdengar. Dekatkan mikrofon sedikit lalu ucapkan dengan jelas.',
    };
  }

  // Kalibrasi ambang bising latar dari 10% bingkai terendah (maksimal dibatasi agar tidak memblokir suara lembut)
  const sorted = [...rmsFrames].sort((a, b) => a - b);
  const ambientFloor = sorted[Math.floor(sorted.length * 0.1)] ?? 0;
  const effectiveThreshold = Math.max(baseNoiseThreshold, Math.min(0.08, ambientFloor * 1.9));

  const voicedFlags = rmsFrames.map((v) => v >= effectiveThreshold);
  const onsetIdx = voicedFlags.indexOf(true);
  const offsetIdx = voicedFlags.lastIndexOf(true);

  if (onsetIdx === -1 || offsetIdx === -1) {
    return {
      passed: false,
      voicedDurationMs: 0,
      activeSpanMs: 0,
      segmentCount: 0,
      maxInternalPauseMs: 0,
      expectedMinMs,
      expectedMaxMs,
      verdict: 'too_quiet_or_short',
      feedbackMessage: 'Suara terlalu pelan atau belum terekam. Yuk coba ucapkan sedikit lebih lantang.',
    };
  }

  let voicedFrames = 0;
  let maxSilenceRun = 0;
  let currentSilenceRun = 0;
  let segmentCount = 0;
  let inVoicedSegment = false;

  for (let i = onsetIdx; i <= offsetIdx; i++) {
    if (voicedFlags[i]) {
      voicedFrames++;
      if (!inVoicedSegment) {
        inVoicedSegment = true;
        if (currentSilenceRun * frameIntervalMs >= 175 || segmentCount === 0) {
          segmentCount++;
        }
      }
      if (currentSilenceRun > maxSilenceRun) {
        maxSilenceRun = currentSilenceRun;
      }
      currentSilenceRun = 0;
    } else {
      currentSilenceRun++;
      if (currentSilenceRun * frameIntervalMs >= 175) {
        inVoicedSegment = false;
      }
    }
  }

  const voicedDurationMs = voicedFrames * frameIntervalMs;
  const activeSpanMs = (offsetIdx - onsetIdx + 1) * frameIntervalMs;
  const maxInternalPauseMs = maxSilenceRun * frameIntervalMs;

  if (voicedDurationMs < 260) {
    return {
      passed: false,
      voicedDurationMs,
      activeSpanMs,
      segmentCount,
      maxInternalPauseMs,
      expectedMinMs,
      expectedMaxMs,
      verdict: 'too_quiet_or_short',
      feedbackMessage: 'Rekaman terlalu singkat. Pastikan semua huruf dalam kata sudah terucap utuh.',
    };
  }

  // 1. Deteksi jeda berhenti/terbata-bata di tengah kata (> 550ms)
  if (maxInternalPauseMs > 550) {
    const pauseSec = (maxInternalPauseMs / 1000).toFixed(1).replace('.', ',');
    return {
      passed: false,
      voicedDurationMs,
      activeSpanMs,
      segmentCount,
      maxInternalPauseMs,
      expectedMinMs,
      expectedMaxMs,
      verdict: 'hesitant_pauses',
      feedbackMessage: `Terdeteksi jeda berhenti sekitar ${pauseSec} detik di tengah kata. Yuk sambungkan dalam satu aliran napas tanpa jeda!`,
    };
  }

  // 2. Deteksi menyeret harakat pendek jadi panjang ("kaaa-taaa-baaa")
  if (allShortVowels && activeSpanMs > expectedMaxMs) {
    return {
      passed: false,
      voicedDurationMs,
      activeSpanMs,
      segmentCount,
      maxInternalPauseMs,
      expectedMinMs,
      expectedMaxMs,
      verdict: 'overstretched_vowels',
      feedbackMessage:
        'Hati-hati! Kata ini semuanya 1 ketukan pendek — jangan diseret menjadi panjang sambil memikirkan huruf berikutnya.',
    };
  }

  // 3. Deteksi terburu-buru pada kata yang mengandung Mad 2 ketukan
  if (madCount > 0 && activeSpanMs < expectedMinMs) {
    return {
      passed: false,
      voicedDurationMs,
      activeSpanMs,
      segmentCount,
      maxInternalPauseMs,
      expectedMinMs,
      expectedMaxMs,
      verdict: 'rushed_mad',
      feedbackMessage:
        'Ayunan Mad 2 ketukannya masih terlalu cepat seperti 1 ketukan. Tahan sedikit lebih tenang pada huruf yang bertanda panjang (━━).',
    };
  }

  return {
    passed: true,
    voicedDurationMs,
    activeSpanMs,
    segmentCount,
    maxInternalPauseMs,
    expectedMinMs,
    expectedMaxMs,
    verdict: 'fluent',
    feedbackMessage: 'MasyaAllah, aliran suara mulus tanpa jeda terbata-bata dan durasi ketukannya pas!',
  };
}
